"""TrustDTI V1 ChemBERTa + ESM-2 fusion inference.

This module reconstructs the inference path documented in the TrustDTI V1
Colab notebook. The pretrained encoder models are loaded lazily from their
pinned Hugging Face revisions. The small split-specific MLP checkpoints,
scaler statistics and calibration parameters are bundled in models/fusion_v1.

The default split is targetcold for compatibility with the project's existing
classical target-cold predictor. Select another split explicitly when the
intended deployment scenario better matches that evaluation regime.
"""
from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any, Literal

import numpy as np

SplitName = Literal["random", "drugcold", "targetcold", "temporal"]
VALID_AA = set("ACDEFGHIKLMNPQRSTVWYBXZJUO")
SPLITS = ("random", "drugcold", "targetcold", "temporal")

CHEMBERTA_MODEL_ID = "DeepChem/ChemBERTa-77M-MLM"
CHEMBERTA_REVISION = "ed8a5374f2024ec8da53760af91a33fb8f6a15ff"
ESM2_MODEL_ID = "facebook/esm2_t6_8M_UR50D"
ESM2_REVISION = "c731040fcd8d73dceaa04b0a8e6329b345b0f5df"
COMPOUND_DIM = 384
PROTEIN_DIM = 320
FEATURE_DIM = 704
CHEMBERTA_MAX_TOKENS = 512
ESM2_MAX_RESIDUES_PER_CHUNK = 1024


def _default_artifact_dir() -> Path:
    # src/model/fusion_predictor.py -> repository root /models/fusion_v1
    return Path(__file__).resolve().parents[2] / "models" / "fusion_v1"


def _sigmoid(value: float) -> float:
    # Numerically stable scalar sigmoid.
    if value >= 0:
        z = math.exp(-value)
        return 1.0 / (1.0 + z)
    z = math.exp(value)
    return z / (1.0 + z)


def _canonical_conformal_set(p_active: float, threshold: float) -> list[str]:
    """Apply the notebook's classwise split-conformal inclusion rule.

    The stored comparison CSV serializes two-label sets as INACTIVE|ACTIVE.
    """
    labels: list[str] = []
    if p_active <= threshold:
        labels.append("INACTIVE")
    if (1.0 - p_active) <= threshold:
        labels.append("ACTIVE")
    return labels


class FusionDTIPredictor:
    """Run TrustDTI V1 fusion inference for a compound and human protein.

    Parameters
    ----------
    artifact_dir:
        Directory containing the four .pt checkpoints, scalers.json and
        calibration.json. Defaults to <repo>/models/fusion_v1.
    split:
        One of random, drugcold, targetcold or temporal. Defaults to
        targetcold, matching the existing classical predictor's split choice.
    device:
        "auto", "cpu", "cuda", or a valid torch device string.
    protein_sequences_path:
        Optional local Parquet/CSV containing accession and sequence columns.
        Required only when calling predict(accession=...) without providing
        protein_sequence directly.
    local_files_only:
        Pass through to Hugging Face from_pretrained, useful for offline runs
        after the pinned encoder weights have been cached.
    chemberta_batch_size / esm2_batch_size:
        Encoder inference batch sizes. ESM-2 batches sequence chunks.
    """

    def __init__(
        self,
        artifact_dir: str | Path | None = None,
        split: SplitName = "targetcold",
        device: str = "auto",
        protein_sequences_path: str | Path | None = None,
        local_files_only: bool = False,
        esm2_batch_size: int = 8,
    ) -> None:
        self.artifact_dir = Path(artifact_dir) if artifact_dir else _default_artifact_dir()
        self.default_split = self._validate_split(split)
        self.device_request = device
        self.protein_sequences_path = Path(protein_sequences_path) if protein_sequences_path else None
        self.local_files_only = bool(local_files_only)
        self.esm2_batch_size = max(1, int(esm2_batch_size))

        self._torch: Any | None = None
        self._device: Any | None = None
        self._encoder_loaded = False
        self._chemberta_tokenizer: Any | None = None
        self._chemberta_model: Any | None = None
        self._esm2_tokenizer: Any | None = None
        self._esm2_model: Any | None = None
        self._sequence_lookup: dict[str, str] | None = None
        self._split_cache: dict[str, dict[str, Any]] = {}

        self._scaler_data = self._load_scaler_manifest()
        self._calibration_data = self._load_calibration_manifest()

    @staticmethod
    def _validate_split(split: str) -> str:
        if split not in SPLITS:
            raise ValueError(f"split must be one of {SPLITS}; received {split!r}")
        return split

    def _load_scaler_manifest(self) -> dict[str, Any]:
        path = self.artifact_dir / "scalers.json"
        if not path.is_file():
            raise FileNotFoundError(f"Missing fusion scaler manifest: {path}")
        data = json.loads(path.read_text(encoding="utf-8"))
        if data.get("feature_count") != FEATURE_DIM:
            raise ValueError("Fusion scaler manifest has an unexpected feature count")
        if set(data.get("splits", {})) != set(SPLITS):
            raise ValueError("Fusion scaler manifest must contain all four split scalers")
        for split in SPLITS:
            item = data["splits"][split]
            mean = np.asarray(item.get("mean"), dtype=np.float32)
            scale = np.asarray(item.get("scale"), dtype=np.float32)
            if item.get("n_features_in") != FEATURE_DIM or mean.shape != (FEATURE_DIM,) or scale.shape != (FEATURE_DIM,):
                raise ValueError(f"Invalid scaler dimensions for split {split}")
            if not np.isfinite(mean).all() or not np.isfinite(scale).all() or (scale <= 0).any():
                raise ValueError(f"Invalid scaler values for split {split}")
        return data["splits"]

    def _load_calibration_manifest(self) -> dict[str, Any]:
        path = self.artifact_dir / "calibration.json"
        if not path.is_file():
            raise FileNotFoundError(f"Missing fusion calibration manifest: {path}")
        data = json.loads(path.read_text(encoding="utf-8"))
        if set(data) != set(SPLITS):
            raise ValueError("Fusion calibration manifest must contain all four split calibrations")
        for split in SPLITS:
            fusion = data[split].get("Fusion")
            if not fusion:
                raise ValueError(f"Missing Fusion calibration for {split}")
            for key in ("platt_slope", "platt_intercept"):
                if key not in fusion or not np.isfinite(float(fusion[key])):
                    raise ValueError(f"Invalid {key} for {split}")
            threshold = float(fusion.get("conformal", {}).get("threshold", np.nan))
            if not np.isfinite(threshold) or not 0.0 <= threshold <= 1.0:
                raise ValueError(f"Invalid conformal threshold for {split}")
        return data

    def _require_torch(self) -> tuple[Any, Any]:
        if self._torch is None:
            try:
                import torch
                import torch.nn as nn
            except ImportError as exc:
                raise ImportError(
                    "PyTorch is required for TrustDTI fusion inference. Install a PyTorch build "
                    "compatible with this Python version and your CPU/GPU."
                ) from exc
            self._torch = torch
            if self.device_request == "auto":
                self._device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
            else:
                self._device = torch.device(self.device_request)
            if self._device.type == "cuda" and not torch.cuda.is_available():
                raise RuntimeError("CUDA was requested but torch.cuda.is_available() is False")
            return torch, nn
        import torch.nn as nn
        return self._torch, nn

    @property
    def device(self) -> str:
        self._require_torch()
        return str(self._device)

    def _build_network(self) -> Any:
        torch, nn = self._require_torch()

        class TrustDTIFusion(nn.Module):
            def __init__(self) -> None:
                super().__init__()
                self.network = nn.Sequential(
                    nn.Linear(FEATURE_DIM, 256),
                    nn.LayerNorm(256),
                    nn.GELU(),
                    nn.Dropout(0.25),
                    nn.Linear(256, 128),
                    nn.LayerNorm(128),
                    nn.GELU(),
                    nn.Dropout(0.20),
                    nn.Linear(128, 1),
                )

            def forward(self, x: Any) -> Any:
                return self.network(x).squeeze(-1)

        return TrustDTIFusion()

    def _load_split_artifacts(self, split: str) -> dict[str, Any]:
        split = self._validate_split(split)
        if split in self._split_cache:
            return self._split_cache[split]

        torch, _ = self._require_torch()
        checkpoint_path = self.artifact_dir / f"trustdti_fusion_{split}.pt"
        if not checkpoint_path.is_file():
            raise FileNotFoundError(f"Missing fusion checkpoint: {checkpoint_path}")
        try:
            checkpoint = torch.load(checkpoint_path, map_location="cpu", weights_only=True)
        except TypeError:  # Compatibility with PyTorch versions before weights_only.
            checkpoint = torch.load(checkpoint_path, map_location="cpu")

        required = {"state_dict", "input_dim", "architecture", "split", "feature_order", "label_mapping"}
        if not isinstance(checkpoint, dict) or not required.issubset(checkpoint):
            raise ValueError(f"Checkpoint {checkpoint_path.name} has missing metadata")
        if int(checkpoint["input_dim"]) != FEATURE_DIM or checkpoint["architecture"] != "704-256-128-1":
            raise ValueError(f"Unexpected architecture metadata in {checkpoint_path.name}")
        if checkpoint["split"] != split:
            raise ValueError(f"Checkpoint split mismatch: expected {split}, got {checkpoint['split']}")
        if checkpoint["feature_order"] != "ChemBERTa 384 then ESM-2 320":
            raise ValueError("Checkpoint feature order is not the expected ChemBERTa-then-ESM-2 order")
        if checkpoint["label_mapping"] != {"INACTIVE": 0, "ACTIVE": 1}:
            raise ValueError("Unexpected checkpoint label mapping")

        model = self._build_network()
        model.load_state_dict(checkpoint["state_dict"], strict=True)
        model.to(self._device)
        model.eval()

        scaler_item = self._scaler_data[split]
        scaler_mean = np.asarray(scaler_item["mean"], dtype=np.float32)
        scaler_scale = np.asarray(scaler_item["scale"], dtype=np.float32)
        fusion_cal = self._calibration_data[split]["Fusion"]
        loaded = {
            "model": model,
            "scaler_mean": scaler_mean,
            "scaler_scale": scaler_scale,
            "platt_slope": float(fusion_cal["platt_slope"]),
            "platt_intercept": float(fusion_cal["platt_intercept"]),
            "conformal_threshold": float(fusion_cal["conformal"]["threshold"]),
            "checkpoint_metadata": {k: checkpoint.get(k) for k in ("split", "seed", "selected_epochs")},
        }
        self._split_cache[split] = loaded
        return loaded

    def _ensure_encoders(self) -> None:
        if self._encoder_loaded:
            return
        torch, _ = self._require_torch()
        try:
            from transformers import AutoModel, AutoTokenizer
        except ImportError as exc:
            raise ImportError(
                "Hugging Face Transformers is required to encode SMILES and protein sequences. "
                "Install it with `pip install transformers==4.57.6`."
            ) from exc

        common = {"revision": CHEMBERTA_REVISION, "local_files_only": self.local_files_only}
        self._chemberta_tokenizer = AutoTokenizer.from_pretrained(CHEMBERTA_MODEL_ID, **common)
        self._chemberta_model = AutoModel.from_pretrained(
            CHEMBERTA_MODEL_ID,
            torch_dtype=torch.float32,
            **common,
        ).to(self._device)
        self._chemberta_model.eval()

        esm_kwargs = {"revision": ESM2_REVISION, "local_files_only": self.local_files_only}
        self._esm2_tokenizer = AutoTokenizer.from_pretrained(ESM2_MODEL_ID, **esm_kwargs)
        self._esm2_model = AutoModel.from_pretrained(
            ESM2_MODEL_ID,
            torch_dtype=torch.float32,
            **esm_kwargs,
        ).to(self._device)
        self._esm2_model.eval()

        if int(self._chemberta_model.config.hidden_size) != COMPOUND_DIM:
            raise RuntimeError("ChemBERTa hidden dimension differs from the V1 experiment")
        if int(self._esm2_model.config.hidden_size) != PROTEIN_DIM:
            raise RuntimeError("ESM-2 hidden dimension differs from the V1 experiment")
        self._encoder_loaded = True

    def encode_compound(self, smiles: str) -> np.ndarray:
        """Mean-pool ChemBERTa token states, excluding BOS/EOS, as in the notebook."""
        if not isinstance(smiles, str) or not smiles.strip():
            raise ValueError("SMILES must be a non-empty string")
        try:
            from rdkit import Chem
        except ImportError as exc:
            raise ImportError("RDKit is required to validate compound SMILES") from exc
        if Chem.MolFromSmiles(smiles.strip()) is None:
            raise ValueError("Invalid SMILES: RDKit could not parse the supplied structure")
        self._ensure_encoders()
        torch = self._torch
        tokenized = self._chemberta_tokenizer(
            [smiles.strip()],
            padding=True,
            truncation=False,
            return_tensors="pt",
            add_special_tokens=True,
        )
        token_count = int(tokenized["attention_mask"].sum(dim=1).item())
        if token_count > CHEMBERTA_MAX_TOKENS:
            raise ValueError(
                f"SMILES requires {token_count} tokens, exceeding the V1 ChemBERTa limit "
                f"of {CHEMBERTA_MAX_TOKENS}. It will not be silently truncated."
            )
        input_ids = tokenized["input_ids"].to(self._device)
        attention_mask = tokenized["attention_mask"].to(self._device)
        with torch.inference_mode():
            hidden = self._chemberta_model(
                input_ids=input_ids,
                attention_mask=attention_mask,
            ).last_hidden_state.float()
            mask = attention_mask.clone().float()
            mask[:, 0] = 0.0
            last_positions = attention_mask.sum(dim=1) - 1
            rows = torch.arange(len(input_ids), device=self._device)
            mask[rows, last_positions] = 0.0
            mask = mask.unsqueeze(-1)
            pooled = (hidden * mask).sum(dim=1) / mask.sum(dim=1).clamp(min=1.0)
        vector = pooled[0].detach().cpu().numpy().astype(np.float32, copy=False)
        if vector.shape != (COMPOUND_DIM,) or not np.isfinite(vector).all():
            raise RuntimeError("ChemBERTa produced an invalid compound embedding")
        return vector

    def encode_protein(self, sequence: str) -> np.ndarray:
        """Embed all residues using 1,024-aa non-overlapping chunks and weighted pooling."""
        if not isinstance(sequence, str) or not sequence.strip():
            raise ValueError("Protein sequence must be a non-empty string")
        normalized = "".join(sequence.split()).upper()
        invalid = sorted(set(normalized) - VALID_AA)
        if invalid:
            raise ValueError(f"Protein sequence contains unsupported amino-acid symbols: {invalid}")
        if not normalized:
            raise ValueError("Protein sequence is empty after whitespace removal")

        self._ensure_encoders()
        torch = self._torch
        chunks = [
            normalized[start : start + ESM2_MAX_RESIDUES_PER_CHUNK]
            for start in range(0, len(normalized), ESM2_MAX_RESIDUES_PER_CHUNK)
        ]
        chunk_lengths = np.asarray([len(chunk) for chunk in chunks], dtype=np.float64)
        chunk_vectors: list[np.ndarray] = []

        for start in range(0, len(chunks), self.esm2_batch_size):
            batch = chunks[start : start + self.esm2_batch_size]
            tokenized = self._esm2_tokenizer(
                batch,
                padding=True,
                truncation=False,
                return_tensors="pt",
                add_special_tokens=True,
            )
            input_ids = tokenized["input_ids"].to(self._device)
            attention_mask = tokenized["attention_mask"].to(self._device)
            with torch.inference_mode():
                hidden = self._esm2_model(
                    input_ids=input_ids,
                    attention_mask=attention_mask,
                ).last_hidden_state.float()
                mask = attention_mask.clone().float()
                mask[:, 0] = 0.0
                last_positions = attention_mask.sum(dim=1) - 1
                rows = torch.arange(len(input_ids), device=self._device)
                mask[rows, last_positions] = 0.0
                mask = mask.unsqueeze(-1)
                pooled = (hidden * mask).sum(dim=1) / mask.sum(dim=1).clamp(min=1.0)
            vectors = pooled.detach().cpu().numpy().astype(np.float32, copy=False)
            if not np.isfinite(vectors).all():
                raise RuntimeError("ESM-2 produced non-finite chunk embeddings")
            chunk_vectors.extend([row for row in vectors])

        matrix = np.stack(chunk_vectors, axis=0).astype(np.float64)
        # Match the notebook's residue-weighted average across independently
        # embedded chunks. This retains residues but not cross-chunk context.
        protein_vector = np.average(matrix, axis=0, weights=chunk_lengths).astype(np.float32)
        if protein_vector.shape != (PROTEIN_DIM,) or not np.isfinite(protein_vector).all():
            raise RuntimeError("ESM-2 produced an invalid protein embedding")
        return protein_vector

    def _load_sequence_lookup(self) -> dict[str, str]:
        if self._sequence_lookup is not None:
            return self._sequence_lookup
        path = self.protein_sequences_path
        if path is None:
            candidate = Path(__file__).resolve().parents[2] / "data" / "interim" / "uniprot_human_sequences.parquet"
            if candidate.is_file():
                path = candidate
        if path is None or not path.is_file():
            raise FileNotFoundError(
                "A protein sequence is required. Pass protein_sequence=... or configure "
                "protein_sequences_path to data/interim/uniprot_human_sequences.parquet."
            )
        try:
            import pandas as pd
        except ImportError as exc:
            raise ImportError("pandas is required for accession-to-sequence lookup") from exc

        if path.suffix.lower() == ".parquet":
            frame = pd.read_parquet(path, columns=["accession", "sequence"])
        else:
            frame = pd.read_csv(path, usecols=["accession", "sequence"], dtype=str)
        frame = frame.dropna(subset=["accession", "sequence"]).copy()
        frame["accession"] = frame["accession"].astype(str).str.strip()
        frame["sequence"] = frame["sequence"].astype(str).str.replace(r"\s+", "", regex=True).str.upper()
        lookup: dict[str, str] = {}
        for accession, group in frame.groupby("accession", sort=False):
            unique_sequences = group["sequence"].drop_duplicates().tolist()
            if len(unique_sequences) != 1:
                raise ValueError(
                    f"Accession {accession} maps to multiple distinct sequences in {path}; refusing arbitrary selection."
                )
            lookup[str(accession)] = unique_sequences[0]
        self._sequence_lookup = lookup
        return lookup

    def predict_from_embeddings(
        self,
        compound_embedding: np.ndarray,
        protein_embedding: np.ndarray,
        split: SplitName | None = None,
    ) -> dict[str, Any]:
        """Predict from precomputed 384-D ChemBERTa and 320-D ESM-2 vectors."""
        split_name = self._validate_split(split or self.default_split)
        compound = np.asarray(compound_embedding, dtype=np.float32).reshape(-1)
        protein = np.asarray(protein_embedding, dtype=np.float32).reshape(-1)
        if compound.shape != (COMPOUND_DIM,):
            raise ValueError(f"compound_embedding must have shape ({COMPOUND_DIM},)")
        if protein.shape != (PROTEIN_DIM,):
            raise ValueError(f"protein_embedding must have shape ({PROTEIN_DIM},)")
        if not np.isfinite(compound).all() or not np.isfinite(protein).all():
            raise ValueError("Embeddings must contain only finite values")
        features = np.concatenate([compound, protein]).astype(np.float32, copy=False)
        result = self.predict_from_features(features, split=split_name)
        result["compound_embedding_dimension"] = COMPOUND_DIM
        result["protein_embedding_dimension"] = PROTEIN_DIM
        result["compound_encoder"] = CHEMBERTA_MODEL_ID
        result["protein_encoder"] = ESM2_MODEL_ID
        return result

    def predict_from_features(
        self,
        features: np.ndarray,
        split: SplitName | None = None,
    ) -> dict[str, Any]:
        """Run the saved scaler, MLP, Platt map and conformal rule on 704 features."""
        split_name = self._validate_split(split or self.default_split)
        vector = np.asarray(features, dtype=np.float32).reshape(-1)
        if vector.shape != (FEATURE_DIM,):
            raise ValueError(f"features must have shape ({FEATURE_DIM},)")
        if not np.isfinite(vector).all():
            raise ValueError("features must contain only finite values")

        artifacts = self._load_split_artifacts(split_name)
        # Reproduce sklearn StandardScaler.transform for float32 arrays using
        # in-place float32 subtraction/division and the exported float32 stats.
        scaled = vector.reshape(1, -1).copy()
        scaled -= artifacts["scaler_mean"]
        scaled /= artifacts["scaler_scale"]

        torch = self._torch
        tensor = torch.from_numpy(scaled).to(device=self._device, dtype=torch.float32)
        with torch.inference_mode():
            raw_logit = float(artifacts["model"](tensor).detach().cpu().reshape(-1)[0].item())

        probability_active_raw = _sigmoid(raw_logit)
        calibrated_logit = artifacts["platt_slope"] * raw_logit + artifacts["platt_intercept"]
        probability_active = _sigmoid(calibrated_logit)
        probability_inactive = 1.0 - probability_active
        conformal_set = _canonical_conformal_set(probability_active, artifacts["conformal_threshold"])
        predicted_label = "ACTIVE" if probability_active >= 0.5 else "INACTIVE"

        warnings = [
            "Predicted probabilities are model estimates, not proof of a biological interaction.",
            "The V1 fusion benchmark is row-capped and single-run; external or experimental validation has not been established.",
            "Conformal coverage is empirical for the evaluated sample; no formal coverage guarantee is claimed under pair dependence or distribution shift.",
            "Choose the split-specific model to match the intended novelty scenario; the four checkpoints are not an ensemble.",
        ]
        if split_name == "temporal":
            warnings.append(
                "Temporal pilot calibration is weak (ECE_15=0.1824); empirical inactive-class conformal coverage was 0.6798. Use extra caution."
            )

        return {
            "model_family": "ChemBERTa + ESM-2 fusion MLP",
            "model_split": split_name,
            "model_seed": artifacts["checkpoint_metadata"]["seed"],
            "probability_active_raw": probability_active_raw,
            "probability_active": probability_active,
            "probability_inactive": probability_inactive,
            "predicted_label": predicted_label,
            "conformal_set": conformal_set,
            "conformal_set_text": "|".join(conformal_set) if conformal_set else "EMPTY",
            "conformal_set_size": len(conformal_set),
            "calibration_alpha": 0.1,
            "calibration_quantile": artifacts["conformal_threshold"],
            "platt_slope": artifacts["platt_slope"],
            "platt_intercept": artifacts["platt_intercept"],
            "raw_logit": raw_logit,
            "feature_count": FEATURE_DIM,
            "warnings": warnings,
        }

    def predict(
        self,
        smiles: str,
        protein_sequence: str | None = None,
        accession: str | None = None,
        split: SplitName | None = None,
    ) -> dict[str, Any]:
        """End-to-end prediction from SMILES plus sequence or local UniProt accession."""
        if protein_sequence is None:
            if not accession:
                raise ValueError("Provide protein_sequence or accession")
            lookup = self._load_sequence_lookup()
            try:
                protein_sequence = lookup[str(accession).strip()]
            except KeyError as exc:
                raise KeyError(f"Protein accession {accession!r} was not found in the sequence dataset") from exc
        compound_embedding = self.encode_compound(smiles)
        protein_embedding = self.encode_protein(protein_sequence)
        result = self.predict_from_embeddings(compound_embedding, protein_embedding, split=split)
        result["accession"] = str(accession).strip() if accession else None
        result["protein_sequence_length"] = len("".join(protein_sequence.split()))
        result["device"] = self.device
        return result

    def available_splits(self) -> list[str]:
        """Return the split-specific checkpoints distributed with this package."""
        return list(SPLITS)

"""Full-scale TrustDTI Fusion V1.1 inference adapter.

This adapter is intentionally separate from the preserved Week 12 V1 pilot
predictor. It consumes the seed-42 full-cohort artifact contract:
  manifest.json
  fusion_head_<split>.pt
  scaler_<split>.joblib
  calibration_<split>.json
  metrics_<split>.json

The pretrained encoders remain frozen and are loaded lazily from pinned
Hugging Face revisions. The calibration method is temperature scaling followed
by marginal and Mondrian (class-conditional) split-conformal prediction.
"""
from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Sequence

import joblib
import numpy as np
from rdkit import Chem

from src import config

SPLITS = ("random", "drugcold", "targetcold", "temporal")
LABELS = ("INACTIVE", "ACTIVE")
CHEMBERTA_NAME = "DeepChem/ChemBERTa-77M-MLM"
CHEMBERTA_REVISION = "ed8a5374f2024ec8da53760af91a33fb8f6a15ff"
ESM2_NAME = "facebook/esm2_t6_8M_UR50D"
ESM2_REVISION = "c731040fcd8d73dceaa04b0a8e6329b345b0f5df"
COMPOUND_DIM = 384
PROTEIN_DIM = 320
INPUT_DIM = COMPOUND_DIM + PROTEIN_DIM
HIDDEN_DIM = 256
DROPOUT = 0.2
MAX_COMPOUND_TOKENS = 128
PROTEIN_CHUNK_RESIDUES = 1022
VALID_AMINO_ACIDS = set("ACDEFGHIKLMNPQRSTVWYBXZJUO")
MODEL_ID = "fusion-v1-full-20261204T184537Z"
ARTIFACT_DIR = config.ARTIFACT_ROOT / "models" / "fusion_v1_full"


@dataclass(frozen=True)
class FullArtifactStatus:
    available: bool
    missing: tuple[str, ...]
    manifest: dict[str, Any] | None = None


def _require_torch():
    try:
        import torch
    except ImportError as exc:  # pragma: no cover - machine dependent
        raise RuntimeError(
            "Full-scale Fusion V1.1 scoring requires PyTorch. Install a CPU or "
            "CUDA build compatible with this workstation."
        ) from exc
    return torch


def artifact_paths(split: str, artifact_dir: Path = ARTIFACT_DIR) -> dict[str, Path]:
    if split not in SPLITS:
        raise ValueError(f"Unsupported Fusion split: {split}")
    return {
        "manifest": artifact_dir / "manifest.json",
        "head": artifact_dir / f"fusion_head_{split}.pt",
        "scaler": artifact_dir / f"scaler_{split}.joblib",
        "calibration": artifact_dir / f"calibration_{split}.json",
        "metrics": artifact_dir / f"metrics_{split}.json",
    }


def artifact_status(artifact_dir: Path = ARTIFACT_DIR) -> FullArtifactStatus:
    required = [artifact_dir / "manifest.json"]
    for split in SPLITS:
        paths = artifact_paths(split, artifact_dir)
        required.extend(paths[key] for key in ("head", "scaler", "calibration", "metrics"))
    missing = tuple(str(path.relative_to(artifact_dir)) for path in required if not path.is_file())
    manifest = None
    manifest_path = artifact_dir / "manifest.json"
    if manifest_path.is_file():
        try:
            loaded = json.loads(manifest_path.read_text(encoding="utf-8"))
            if not isinstance(loaded, dict):
                raise ValueError("manifest root must be a JSON object")
            manifest = loaded
        except (OSError, json.JSONDecodeError, ValueError):
            missing = tuple(sorted(set(missing) | {"manifest.json (invalid JSON)"}))
    if manifest is not None:
        if manifest.get("model_id") != MODEL_ID:
            missing = tuple(sorted(set(missing) | {"manifest.json (unexpected model_id)"}))
        if manifest.get("artifact_version") != "fusion-v1-full-1":
            missing = tuple(sorted(set(missing) | {"manifest.json (unexpected artifact_version)"}))
        try:
            if int(manifest.get("input_dim", -1)) != INPUT_DIM:
                missing = tuple(sorted(set(missing) | {"manifest.json (unexpected input_dim)"}))
            if int(manifest.get("hidden_dim", -1)) != HIDDEN_DIM:
                missing = tuple(sorted(set(missing) | {"manifest.json (unexpected hidden_dim)"}))
            if not np.isclose(float(manifest.get("dropout", -1)), DROPOUT):
                missing = tuple(sorted(set(missing) | {"manifest.json (unexpected dropout)"}))
        except (TypeError, ValueError):
            missing = tuple(sorted(set(missing) | {"manifest.json (invalid architecture values)"}))
        encoders = manifest.get("encoders") or {}
        if not isinstance(encoders, dict):
            missing = tuple(sorted(set(missing) | {"manifest.json (invalid encoders object)"}))
        else:
            if encoders.get("compound") != CHEMBERTA_NAME or encoders.get("protein") != ESM2_NAME:
                missing = tuple(sorted(set(missing) | {"manifest.json (unexpected encoder names)"}))
            try:
                if int(encoders.get("compound_dim", -1)) != COMPOUND_DIM or int(encoders.get("protein_dim", -1)) != PROTEIN_DIM:
                    missing = tuple(sorted(set(missing) | {"manifest.json (unexpected encoder dimensions)"}))
            except (TypeError, ValueError):
                missing = tuple(sorted(set(missing) | {"manifest.json (invalid encoder dimensions)"}))
    return FullArtifactStatus(available=not missing, missing=missing, manifest=manifest)


def load_json(path: Path) -> dict[str, Any]:
    value = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(value, dict):
        raise ValueError(f"Expected a JSON object in {path.name}")
    return value


def canonicalize_smiles(smiles: object) -> str:
    text = str(smiles or "").strip()
    if not text:
        raise ValueError("SMILES is empty.")
    molecule = Chem.MolFromSmiles(text)
    if molecule is None:
        raise ValueError("SMILES could not be parsed by RDKit.")
    return Chem.MolToSmiles(molecule, canonical=True)


def validate_sequence(sequence: object) -> str:
    text = "".join(str(sequence or "").split()).upper()
    if not text:
        raise ValueError("Protein sequence is empty.")
    invalid = sorted(set(text) - VALID_AMINO_ACIDS)
    if invalid:
        raise ValueError(f"Protein sequence contains invalid residues: {invalid[:8]}")
    return text


def build_head():
    torch = _require_torch()
    nn = torch.nn
    return nn.Sequential(
        nn.Linear(INPUT_DIM, HIDDEN_DIM),
        nn.ReLU(),
        nn.Dropout(DROPOUT),
        nn.Linear(HIDDEN_DIM, 2),
    )


def _mean_pool(hidden, attention_mask, special_tokens_mask):
    torch = _require_torch()
    mask = attention_mask.to(hidden.dtype) * (1.0 - special_tokens_mask.to(hidden.dtype))
    lengths = mask.sum(dim=1).clamp(min=1.0)
    pooled = (hidden * mask.unsqueeze(-1)).sum(dim=1) / lengths.unsqueeze(-1)
    if not torch.isfinite(pooled).all():
        raise RuntimeError("Encoder produced a non-finite embedding.")
    return pooled


def _softmax(logits: np.ndarray) -> np.ndarray:
    values = np.asarray(logits, dtype=np.float64).reshape(-1)
    values = values - values.max()
    exp_values = np.exp(values)
    return exp_values / exp_values.sum()


def _set_label(included: Sequence[bool]) -> str:
    labels = [name for name, keep in zip(LABELS, included) if bool(keep)]
    return "|".join(labels) if labels else "EMPTY"


def conformal_sets(probabilities: Sequence[float], calibration: dict[str, Any]) -> dict[str, Any]:
    probs = np.asarray(probabilities, dtype=float).reshape(-1)
    if probs.shape != (2,) or not np.isfinite(probs).all():
        raise ValueError("probabilities must be a finite length-2 vector")
    marginal_q = float(calibration["marginal"]["quantile"])
    class_q_raw = calibration["mondrian"]["quantiles"]
    if isinstance(class_q_raw, dict):
        class_q_raw = [
            class_q_raw.get("0", class_q_raw.get(0)),
            class_q_raw.get("1", class_q_raw.get(1)),
        ]
    class_q = np.asarray(class_q_raw, dtype=float).reshape(-1)
    if class_q.shape != (2,) or not np.isfinite(class_q).all():
        raise ValueError("class-conditional quantiles must be a finite length-2 vector")
    marginal_included = (1.0 - probs) <= marginal_q + 1e-12
    mondrian_included = (1.0 - probs) <= class_q + 1e-12
    return {
        "marginal_conformal_set_text": _set_label(marginal_included),
        "conformal_set_text": _set_label(mondrian_included),
        "marginal_conformal_set": [
            label for label, keep in zip(LABELS, marginal_included) if bool(keep)
        ],
        "conformal_set": [
            label for label, keep in zip(LABELS, mondrian_included) if bool(keep)
        ],
        "marginal_included": marginal_included.tolist(),
        "class_conditional_included": mondrian_included.tolist(),
        "marginal_quantile": marginal_q,
        "class_conditional_quantiles": class_q.tolist(),
    }


class FusionV1FullEncoder:
    """Frozen ChemBERTa and ESM-2 encoders using the training-time pooling."""

    def __init__(self, device: str | None = None, local_files_only: bool = False):
        torch = _require_torch()
        self.device = torch.device(device or ("cuda" if torch.cuda.is_available() else "cpu"))
        self.local_files_only = bool(local_files_only)
        self._compound_tokenizer = None
        self._compound_model = None
        self._protein_tokenizer = None
        self._protein_model = None

    def _load_compound(self):
        if self._compound_model is None:
            from transformers import AutoModel, AutoTokenizer
            common = {"revision": CHEMBERTA_REVISION, "local_files_only": self.local_files_only}
            self._compound_tokenizer = AutoTokenizer.from_pretrained(CHEMBERTA_NAME, **common)
            self._compound_model = AutoModel.from_pretrained(CHEMBERTA_NAME, **common).to(self.device).eval()
            if int(self._compound_model.config.hidden_size) != COMPOUND_DIM:
                raise RuntimeError("ChemBERTa embedding dimension is not 384.")

    def _load_protein(self):
        if self._protein_model is None:
            from transformers import AutoModel, AutoTokenizer
            common = {"revision": ESM2_REVISION, "local_files_only": self.local_files_only}
            self._protein_tokenizer = AutoTokenizer.from_pretrained(ESM2_NAME, **common)
            self._protein_model = AutoModel.from_pretrained(ESM2_NAME, **common).to(self.device).eval()
            if int(self._protein_model.config.hidden_size) != PROTEIN_DIM:
                raise RuntimeError("ESM-2 embedding dimension is not 320.")

    def encode_compounds(self, smiles: Sequence[str], batch_size: int = 32) -> np.ndarray:
        torch = _require_torch()
        cleaned = [canonicalize_smiles(item) for item in smiles]
        output = np.zeros((len(cleaned), COMPOUND_DIM), dtype=np.float32)
        if not cleaned:
            return output
        self._load_compound()
        for start in range(0, len(cleaned), max(1, int(batch_size))):
            batch = cleaned[start : start + max(1, int(batch_size))]
            encoded = self._compound_tokenizer(
                batch,
                padding=True,
                truncation=True,
                max_length=MAX_COMPOUND_TOKENS,
                return_tensors="pt",
                return_special_tokens_mask=True,
            )
            special = encoded.pop("special_tokens_mask").to(self.device)
            encoded = {key: value.to(self.device) for key, value in encoded.items()}
            with torch.inference_mode():
                hidden = self._compound_model(**encoded).last_hidden_state
            pooled = _mean_pool(hidden, encoded["attention_mask"], special)
            output[start : start + len(batch)] = pooled.detach().cpu().numpy().astype(np.float32)
        return output

    def encode_proteins(self, sequences: Sequence[str], batch_size: int = 4) -> np.ndarray:
        torch = _require_torch()
        cleaned = [validate_sequence(item) for item in sequences]
        output = np.zeros((len(cleaned), PROTEIN_DIM), dtype=np.float32)
        if not cleaned:
            return output
        self._load_protein()
        chunks: list[str] = []
        lengths: list[int] = []
        owners: list[int] = []
        for owner, sequence in enumerate(cleaned):
            for start in range(0, len(sequence), PROTEIN_CHUNK_RESIDUES):
                chunk = sequence[start : start + PROTEIN_CHUNK_RESIDUES]
                chunks.append(chunk)
                lengths.append(len(chunk))
                owners.append(owner)
        chunk_vectors = np.zeros((len(chunks), PROTEIN_DIM), dtype=np.float32)
        batch_size = max(1, int(batch_size))
        for start in range(0, len(chunks), batch_size):
            batch = chunks[start : start + batch_size]
            encoded = self._protein_tokenizer(
                batch,
                padding=True,
                truncation=True,
                max_length=PROTEIN_CHUNK_RESIDUES + 2,
                return_tensors="pt",
                return_special_tokens_mask=True,
            )
            special = encoded.pop("special_tokens_mask").to(self.device)
            encoded = {key: value.to(self.device) for key, value in encoded.items()}
            with torch.inference_mode():
                hidden = self._protein_model(**encoded).last_hidden_state
            pooled = _mean_pool(hidden, encoded["attention_mask"], special)
            chunk_vectors[start : start + len(batch)] = pooled.detach().cpu().numpy().astype(np.float32)

        accum = np.zeros((len(cleaned), PROTEIN_DIM), dtype=np.float64)
        weight_sum = np.zeros(len(cleaned), dtype=np.float64)
        for idx, vector in enumerate(chunk_vectors):
            weight = lengths[idx]
            accum[owners[idx]] += vector.astype(np.float64) * weight
            weight_sum[owners[idx]] += weight
        if np.any(weight_sum <= 0):
            raise RuntimeError("At least one protein generated no ESM-2 chunks.")
        return (accum / weight_sum[:, None]).astype(np.float32)


class FusionV1FullScorer:
    """Score a compound-human-protein pair with a full-cohort split checkpoint."""

    def __init__(
        self,
        split: str,
        artifact_dir: Path = ARTIFACT_DIR,
        device: str | None = None,
        encoder: FusionV1FullEncoder | None = None,
    ):
        if split not in SPLITS:
            raise ValueError(f"Unsupported Fusion split: {split}")
        status = artifact_status(artifact_dir)
        if not status.available:
            raise FileNotFoundError(
                "Full-scale Fusion V1.1 artifacts are incomplete: " + ", ".join(status.missing)
            )
        self.split = split
        self.artifact_dir = Path(artifact_dir)
        self.manifest = load_json(self.artifact_dir / "manifest.json")
        self.calibration = load_json(artifact_paths(split, self.artifact_dir)["calibration"])
        self.temperature = float(self.calibration.get("temperature", 1.0))
        if not np.isfinite(self.temperature) or self.temperature <= 0:
            raise ValueError("Invalid temperature-scaling parameter.")
        self.scaler = joblib.load(artifact_paths(split, self.artifact_dir)["scaler"])
        if int(getattr(self.scaler, "n_features_in_", -1)) != INPUT_DIM:
            raise ValueError("Full-scale Fusion scaler must have exactly 704 features.")
        if not np.isfinite(np.asarray(self.scaler.mean_)).all():
            raise ValueError("Full-scale Fusion scaler mean contains non-finite values.")
        if not np.isfinite(np.asarray(self.scaler.scale_)).all() or (np.asarray(self.scaler.scale_) <= 0).any():
            raise ValueError("Full-scale Fusion scaler scale contains invalid values.")

        torch = _require_torch()
        checkpoint = torch.load(
            artifact_paths(split, self.artifact_dir)["head"],
            map_location="cpu",
            weights_only=True,
        )
        if checkpoint.get("split") != split:
            raise ValueError("Full-scale checkpoint split does not match the requested split.")
        if int(checkpoint.get("input_dim", -1)) != INPUT_DIM or int(checkpoint.get("hidden_dim", -1)) != HIDDEN_DIM:
            raise ValueError("Full-scale checkpoint architecture dimensions do not match 704 -> 256 -> 2.")
        if str(checkpoint.get("model_id")) != str(self.manifest.get("model_id")):
            raise ValueError("Full-scale checkpoint model ID does not match its manifest.")
        self.head = build_head()
        self.head.load_state_dict(checkpoint["state_dict"], strict=True)
        self.head.eval()
        self.device = str(device or ("cuda" if torch.cuda.is_available() else "cpu"))
        self.head.to(self.device)
        self.encoder = encoder or FusionV1FullEncoder(device=self.device)

    def score(self, smiles: str, sequence: str) -> dict[str, Any]:
        cleaned_smiles = canonicalize_smiles(smiles)
        cleaned_sequence = validate_sequence(sequence)
        compound = self.encoder.encode_compounds([cleaned_smiles])
        protein = self.encoder.encode_proteins([cleaned_sequence])
        features = np.concatenate([compound[0], protein[0]]).reshape(1, INPUT_DIM)
        if not np.isfinite(features).all():
            raise ValueError("Encoded pair features contain non-finite values.")
        scaled = self.scaler.transform(features).astype(np.float32)
        if not np.isfinite(scaled).all():
            raise ValueError("Scaled pair features contain non-finite values.")
        torch = _require_torch()
        tensor = torch.from_numpy(scaled).to(self.device)
        with torch.inference_mode():
            logits = self.head(tensor).detach().cpu().numpy()[0]
        probabilities = _softmax(np.asarray(logits, dtype=np.float64) / self.temperature)
        predicted_index = int(np.argmax(probabilities))
        sets = conformal_sets(probabilities, self.calibration)
        return {
            "split": self.split,
            "model_id": str(self.manifest.get("model_id", MODEL_ID)),
            "model_seed": int(self.manifest.get("seed", 42)),
            "smiles": cleaned_smiles,
            "sequence_length": len(cleaned_sequence),
            "p_inactive": float(probabilities[0]),
            "p_active": float(probabilities[1]),
            "predicted_label": LABELS[predicted_index],
            "temperature": self.temperature,
            "calibration_alpha": float(self.calibration.get("alpha", 0.1)),
            "raw_logits": [float(value) for value in np.asarray(logits).reshape(-1)],
            "device": self.device,
            **sets,
        }

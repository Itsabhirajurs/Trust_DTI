from __future__ import annotations

from pathlib import Path
import os

import numpy as np
import pytest

from src.model.fusion_predictor import (
    COMPOUND_DIM,
    FEATURE_DIM,
    PROTEIN_DIM,
    FusionDTIPredictor,
)

ROOT = Path(__file__).resolve().parents[1]
ARTIFACT_ROOT = Path(os.getenv("TRUSTDTI_ARTIFACT_ROOT", str(ROOT))).expanduser().resolve()
ARTIFACT_DIR = ARTIFACT_ROOT / "models" / "fusion_v1"
_REQUIRED_ARTIFACTS = [
    ARTIFACT_DIR / "scalers.json",
    ARTIFACT_DIR / "calibration.json",
    *[
        ARTIFACT_DIR / f"trustdti_fusion_{split}.pt"
        for split in ("random", "drugcold", "targetcold", "temporal")
    ],
]
pytestmark = pytest.mark.skipif(
    not all(path.is_file() for path in _REQUIRED_ARTIFACTS),
    reason="requires the local git-ignored Week 12 Fusion V1 checkpoint bundle",
)


def predictor() -> FusionDTIPredictor:
    return FusionDTIPredictor(artifact_dir=ARTIFACT_DIR, device="cpu")


def test_all_four_checkpoint_artifacts_exist():
    for split in ("random", "drugcold", "targetcold", "temporal"):
        assert (ARTIFACT_DIR / f"trustdti_fusion_{split}.pt").is_file()


def test_scaler_and_calibration_manifests_load():
    model = predictor()
    assert set(model.available_splits()) == {"random", "drugcold", "targetcold", "temporal"}
    for split in model.available_splits():
        assert len(model._scaler_data[split]["mean"]) == FEATURE_DIM
        assert len(model._scaler_data[split]["scale"]) == FEATURE_DIM
        assert "Fusion" in model._calibration_data[split]


def test_predict_from_embeddings_returns_calibrated_structure():
    model = predictor()
    compound = np.zeros(COMPOUND_DIM, dtype=np.float32)
    protein = np.zeros(PROTEIN_DIM, dtype=np.float32)
    result = model.predict_from_embeddings(compound, protein, split="targetcold")

    assert result["model_split"] == "targetcold"
    assert result["feature_count"] == 704
    assert 0.0 <= result["probability_active"] <= 1.0
    assert 0.0 <= result["probability_inactive"] <= 1.0
    assert result["predicted_label"] in {"ACTIVE", "INACTIVE"}
    assert result["conformal_set"] in (
        ["ACTIVE"], ["INACTIVE"], ["INACTIVE", "ACTIVE"], []
    )
    assert result["compound_embedding_dimension"] == 384
    assert result["protein_embedding_dimension"] == 320


@pytest.mark.parametrize("split", ["random", "drugcold", "targetcold", "temporal"])
def test_all_split_models_run_forward(split):
    model = predictor()
    features = np.linspace(-1.0, 1.0, FEATURE_DIM, dtype=np.float32)
    result = model.predict_from_features(features, split=split)
    assert result["model_split"] == split
    assert np.isfinite(result["raw_logit"])
    assert np.isfinite(result["probability_active"])


def test_default_split_is_targetcold():
    assert predictor().default_split == "targetcold"


def test_invalid_split_rejected():
    with pytest.raises(ValueError, match="split must be one of"):
        FusionDTIPredictor(artifact_dir=ARTIFACT_DIR, split="unknown")


def test_invalid_embedding_dimensions_rejected():
    model = predictor()
    with pytest.raises(ValueError, match="compound_embedding must have shape"):
        model.predict_from_embeddings(np.zeros(10), np.zeros(PROTEIN_DIM))
    with pytest.raises(ValueError, match="protein_embedding must have shape"):
        model.predict_from_embeddings(np.zeros(COMPOUND_DIM), np.zeros(10))


def test_nonfinite_features_rejected():
    model = predictor()
    features = np.zeros(FEATURE_DIM, dtype=np.float32)
    features[0] = np.nan
    with pytest.raises(ValueError, match="finite"):
        model.predict_from_features(features)


def test_missing_protein_input_rejected():
    model = predictor()
    with pytest.raises(ValueError, match="Provide protein_sequence or accession"):
        model.predict(smiles="CCO")


def test_invalid_smiles_rejected_before_encoder_download():
    pytest.importorskip("rdkit")
    model = predictor()
    with pytest.raises(ValueError, match="Invalid SMILES"):
        model.encode_compound("not_a_valid_smiles")


def test_invalid_protein_symbols_rejected_before_encoder_download():
    model = predictor()
    with pytest.raises(ValueError, match="unsupported amino-acid symbols"):
        model.encode_protein("MKWV*")

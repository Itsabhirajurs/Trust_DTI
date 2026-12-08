from __future__ import annotations

import json

import pytest

from src.model import fusion_v1_full as full


def _write_bundle(root):
    root.mkdir(parents=True, exist_ok=True)
    manifest = {
        "artifact_version": "fusion-v1-full-1",
        "model_id": full.MODEL_ID,
        "input_dim": full.INPUT_DIM,
        "hidden_dim": full.HIDDEN_DIM,
        "dropout": full.DROPOUT,
        "seed": 42,
        "encoders": {
            "compound": full.CHEMBERTA_NAME,
            "compound_dim": full.COMPOUND_DIM,
            "protein": full.ESM2_NAME,
            "protein_dim": full.PROTEIN_DIM,
        },
    }
    (root / "manifest.json").write_text(json.dumps(manifest), encoding="utf-8")
    for split in full.SPLITS:
        for filename in (
            f"fusion_head_{split}.pt",
            f"scaler_{split}.joblib",
            f"calibration_{split}.json",
            f"metrics_{split}.json",
        ):
            (root / filename).write_bytes(b"test-placeholder")
    return manifest


def test_artifact_status_requires_complete_compatible_bundle(tmp_path):
    status = full.artifact_status(tmp_path)
    assert status.available is False
    assert "manifest.json" in status.missing

    _write_bundle(tmp_path)
    status = full.artifact_status(tmp_path)

    assert status.available is True
    assert status.missing == ()
    assert status.manifest["model_id"] == full.MODEL_ID
    assert status.manifest["seed"] == 42


def test_artifact_status_rejects_incompatible_model_identity(tmp_path):
    manifest = _write_bundle(tmp_path)
    manifest["model_id"] = "different-model"
    (tmp_path / "manifest.json").write_text(json.dumps(manifest), encoding="utf-8")

    status = full.artifact_status(tmp_path)

    assert status.available is False
    assert "manifest.json (unexpected model_id)" in status.missing


def test_artifact_status_rejects_non_object_manifest(tmp_path):
    _write_bundle(tmp_path)
    (tmp_path / "manifest.json").write_text("[]", encoding="utf-8")

    status = full.artifact_status(tmp_path)

    assert status.available is False
    assert "manifest.json (invalid JSON)" in status.missing


def test_temperature_scaled_class_conditional_conformal_sets():
    calibration = {
        "alpha": 0.1,
        "marginal": {"quantile": 0.30},
        "mondrian": {"quantiles": [0.30, 0.30]},
    }

    inactive = full.conformal_sets([0.95, 0.05], calibration)
    assert inactive["conformal_set_text"] == "INACTIVE"
    assert inactive["marginal_conformal_set_text"] == "INACTIVE"

    both = full.conformal_sets([0.50, 0.50], {
        "marginal": {"quantile": 0.60},
        "mondrian": {"quantiles": [0.60, 0.60]},
    })
    assert both["conformal_set_text"] == "INACTIVE|ACTIVE"
    assert both["marginal_conformal_set_text"] == "INACTIVE|ACTIVE"

    empty = full.conformal_sets([0.50, 0.50], {
        "marginal": {"quantile": 0.49},
        "mondrian": {"quantiles": [0.49, 0.49]},
    })
    assert empty["conformal_set_text"] == "EMPTY"
    assert empty["conformal_set"] == []


def test_conformal_sets_accept_class_quantiles_as_json_mapping():
    result = full.conformal_sets(
        [0.90, 0.10],
        {
            "marginal": {"quantile": 0.2},
            "mondrian": {"quantiles": {"0": 0.2, "1": 0.2}},
        },
    )
    assert result["conformal_set_text"] == "INACTIVE"


def test_smiles_and_human_protein_sequence_validation():
    assert full.canonicalize_smiles("OC") == "CO"
    assert full.validate_sequence(" acd efg ") == "ACDEFG"
    with pytest.raises(ValueError):
        full.canonicalize_smiles("not a SMILES")
    with pytest.raises(ValueError):
        full.validate_sequence("ACD*EFG")

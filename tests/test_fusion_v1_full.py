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



def _write_service_bundle(root):
    manifest = _write_bundle(root)
    manifest["created_utc"] = "2026-12-04T18:48:49+00:00"
    manifest["sample_caps"] = {"train": None, "calib": None, "test": None}
    (root / "manifest.json").write_text(json.dumps(manifest), encoding="utf-8")

    metrics = {
        "model_id": full.MODEL_ID,
        "training": {"best_epoch": 38, "epochs_ran": 40},
        "sample_counts": {"train": 100, "calib": 20, "test": 30},
        "test_metrics": {
            "n_test": 30,
            "active_count": 12,
            "inactive_count": 18,
            "accuracy": 0.9,
            "balanced_accuracy": 0.9,
            "precision": 0.9,
            "recall": 0.9,
            "f1": 0.9,
            "roc_auc": 0.95,
            "average_precision": 0.94,
            "brier_score": 0.08,
            "log_loss": 0.2,
            "confusion_matrix_labels_inactive_active": [[17, 1], [2, 10]],
        },
        "conformal": {
            "marginal": {"empirical_coverage_percent": 90.0, "mean_prediction_set_size": 1.0, "empty_set_count": 0, "two_label_set_count": 0},
            "mondrian": {"empirical_coverage_percent": 91.0, "active_coverage_percent": 92.0, "inactive_coverage_percent": 90.0, "mean_prediction_set_size": 1.1, "empty_set_count": 0},
        },
    }
    calibration = {
        "alpha": 0.1,
        "temperature": 1.2,
        "marginal": {"quantile": 0.3},
        "mondrian": {"quantiles": [0.35, 0.25]},
    }
    for split in full.SPLITS:
        (root / f"metrics_{split}.json").write_text(json.dumps(metrics), encoding="utf-8")
        (root / f"calibration_{split}.json").write_text(json.dumps(calibration), encoding="utf-8")
    (root / "seed_variance.json").write_text(json.dumps({
        "note": "Observed spread, not a confidence interval.",
        "experiment_a_full_dataset": {
            "n_seeds": 5,
            "seeds": [1, 2, 3, 4, 5],
            "summary": {"random": {"roc_auc": {"mean": 0.9848, "std": 0.0001}, "mondrian_coverage_percent": {"mean": 90.05, "std": 0.05}}},
        },
        "targetcold_audit": {"reference_test_roc_auc": 0.892},
        "targetcold_disjoint_val_check": {"best_disjoint_val_auc": 0.803},
    }), encoding="utf-8")
    return metrics, calibration


def test_full_fusion_status_and_metrics_expose_seed42_records(monkeypatch, tmp_path):
    from api import services

    _write_service_bundle(tmp_path)
    monkeypatch.setattr(services, "_full_fusion_artifact_dir", lambda: tmp_path)

    status = services._full_fusion_status()
    metrics = services._full_fusion_metrics("random")

    assert status["available"] is True
    assert status["variant"] == "full"
    assert status["model_id"] == full.MODEL_ID
    assert status["seed"] == 42
    assert status["seed_variance"]["n_seeds"] == 5
    assert status["splits_summary"]["random"]["roc_auc"] == 0.95
    assert metrics["metrics"]["calibration"]["method"].startswith("Temperature")
    assert metrics["metrics"]["conformal"]["mondrian"]["quantiles"] == [0.35, 0.25]
    assert metrics["metrics"]["training"]["train_rows"] == 100


def test_full_fusion_score_maps_temperature_and_mondrian_result(monkeypatch):
    from api import services

    class StubScorer:
        def score(self, smiles, sequence):
            return {
                "split": "random",
                "model_id": full.MODEL_ID,
                "model_seed": 42,
                "smiles": "CCO",
                "sequence_length": 6,
                "p_inactive": 0.9,
                "p_active": 0.1,
                "predicted_label": "INACTIVE",
                "temperature": 1.2,
                "calibration_alpha": 0.1,
                "raw_logits": [1.0, -1.0],
                "conformal_set": ["INACTIVE"],
                "conformal_set_text": "INACTIVE",
                "conformal_set_size": 1,
                "marginal_conformal_set": ["INACTIVE"],
                "marginal_conformal_set_text": "INACTIVE",
                "marginal_quantile": 0.3,
                "class_conditional_quantiles": [0.35, 0.25],
                "device": "cpu",
            }

    monkeypatch.setattr(services, "_cached_full_fusion_scorer", lambda split: StubScorer())
    result = services._full_fusion_score("random", "CCO", "ACDEFG", "candidate-1", "test pair")

    assert result["variant"] == "full"
    assert result["model_id"] == full.MODEL_ID
    assert result["p_active"] == 0.1
    assert result["calibration_method"].startswith("Temperature")
    assert result["platt_slope"] is None
    assert result["temperature"] == 1.2
    assert result["conformal_set_text"] == "INACTIVE"



def test_random_split_candidate_can_have_active_marginal_but_empty_mondrian_set():
    # Exact seed-42 random-split calibration quantiles from the supplied package.
    calibration = {
        "alpha": 0.10,
        "marginal": {"quantile": 0.3088864235263359},
        "mondrian": {"quantiles": [0.36410819760774094, 0.24873303591988116]},
    }
    probabilities = [0.2505, 0.7495]

    result = full.conformal_sets(probabilities, calibration)

    assert result["marginal_conformal_set_text"] == "ACTIVE"
    assert result["conformal_set_text"] == "EMPTY"
    assert (1.0 - probabilities[1]) > result["class_conditional_quantiles"][1]
    assert (1.0 - probabilities[1]) <= result["marginal_quantile"]

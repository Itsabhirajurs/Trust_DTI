from __future__ import annotations

import pytest

pytest.importorskip("fastapi")
pytest.importorskip("httpx")

from fastapi.testclient import TestClient

from api.main import app
from src import data_access

# These API tests deliberately exercise the real local Parquet and model
# artifacts. GitHub Actions does not receive those git-ignored files, so keep
# the data-backed suite for the research workstation and use mocked workflow
# unit tests in CI.
pytestmark = pytest.mark.skipif(
    not (
        data_access.NETWORK1.is_file()
        and data_access.NETWORK2.is_file()
        and data_access.CANDIDATES.is_file()
        and data_access.WEEK12_EVIDENCE.is_file()
    ),
    reason="requires local TrustDTI Parquet, candidate and Week 12 artifacts",
)

client = TestClient(app)


def test_health_reports_artifact_presence():
    response = client.get("/api/health")

    assert response.status_code == 200
    body = response.json()
    assert body["data"]["status"] in {"ok", "degraded"}
    assert body["data"]["service"] == "trustdti-api"
    assert body["data"]["artifacts"]
    assert response.headers["X-Request-ID"]


def test_overview_matches_evidence_contract():
    response = client.get("/api/overview")

    assert response.status_code == 200
    data = response.json()["data"]
    keys = {metric["key"] for metric in data["metrics"]}
    assert {"measured_edges", "compounds", "curated_associations", "diseases"} <= keys
    assert [split["split"] for split in data["splits"]] == [
        "random",
        "drugcold",
        "targetcold",
        "temporal",
    ]
    assert data["retrieval"]["adaptive_benefit_claim_supported"] is False
    assert any("annotation" in notice.lower() for notice in data["notices"])
    assert "E:\\" not in response.text


def test_disease_search_finds_known_disease():
    response = client.get("/api/diseases", params={"q": "bilateral breast cancer", "limit": 5})

    assert response.status_code == 200
    data = response.json()["data"]
    assert data["total"] >= 1
    assert data["count"] <= 5
    assert data["items"][0]["disease_id"] == "EFO_0022984"


def test_disease_detail_returns_bounded_associations_and_compounds():
    response = client.get(
        "/api/diseases/EFO_0022984",
        params={"proteins": 2, "compounds": 2, "association_limit": 5},
    )

    assert response.status_code == 200
    data = response.json()["data"]
    assert data["disease"]["disease_id"] == "EFO_0022984"
    assert data["association_total"] >= 1
    assert len(data["associations"]) <= 5
    assert len(data["proteins"]) <= 2
    for protein in data["proteins"]:
        assert len(protein["compounds"]) <= 2
        assert protein["compound_count"] >= len(protein["compounds"])
    coverage = data["coverage"]
    assert coverage["release"] == "26.09"
    assert coverage["input_proteins"] == 2312
    assert coverage["mapped_proteins"] == 2295
    assert coverage["review_proteins"] == 17
    assert coverage["one_to_one_proteins"] == 2170
    assert coverage["one_to_many_total"] == 131
    assert coverage["one_to_many_resolved"] == 125
    assert coverage["one_to_many_unresolved"] == 6
    assert coverage["no_ensembl_mapping"] == 9
    assert coverage["no_open_targets_target"] == 2
    assert coverage["diseases"] == 21268
    assert coverage["target_disease_pairs"] == 1633220


def test_unknown_disease_returns_typed_404():
    response = client.get("/api/diseases/NOT_A_DISEASE")

    assert response.status_code == 404
    body = response.json()
    assert body["error"]["code"] == "disease_not_found"
    assert body["meta"]["request_id"]


def test_candidates_are_label_blind_and_filterable():
    response = client.get("/api/candidates")

    assert response.status_code == 200
    data = response.json()["data"]
    assert data["total"] == 9
    assert data["label_blind"] is True
    assert sum(data["state_counts"].values()) == 9
    assert "label" not in data["items"][0]
    assert isinstance(data["items"][0]["search_terms"], list)

    uncertain = client.get("/api/candidates", params={"state": "UNCERTAIN"}).json()["data"]
    assert uncertain["total"] == 3
    assert {item["conformal_state"] for item in uncertain["items"]} == {"UNCERTAIN"}

    combined = client.get(
        "/api/candidates", params={"state": "UNCERTAIN,INACTIVE_ONLY"}
    ).json()["data"]
    assert combined["total"] == 6


def test_candidate_filter_validation_is_explicit():
    response = client.get("/api/candidates", params={"state": "BOGUS"})

    assert response.status_code == 400
    body = response.json()
    assert body["error"]["code"] == "invalid_filter"
    assert "ACTIVE_ONLY" in body["error"]["details"]["allowed"]


def test_query_validation_uses_error_envelope():
    response = client.get("/api/diseases", params={"limit": 0})

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "validation_error"


def test_local_frontend_origin_is_allowed():
    response = client.get(
        "/api/health", headers={"Origin": "http://localhost:3000"}
    )

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "http://localhost:3000"


def test_router_policy_and_simulation_are_deterministic():
    policy = client.get("/api/router/policy")
    assert policy.status_code == 200
    data = policy.json()["data"]
    assert data["strategies"] == [
        "fixed",
        "uncertainty_only",
        "disease_only",
        "combined",
    ]
    assert data["intents"] == [
        "MECHANISTIC",
        "COUNTER",
        "DISEASE_CONTEXT",
        "GENERAL",
    ]
    assert {item["conformal_set"] for item in data["matrix"]} == {
        "ACTIVE",
        "UNCERTAIN",
        "INACTIVE",
        "EMPTY",
    }
    assert any(
        item["conformal_set"] == "INACTIVE"
        and item["anchor_tier"] == "STRONG"
        and item["policy"] == "STOP"
        for item in data["matrix"]
    )

    simulation = client.get(
        "/api/router/simulate",
        params={"conformal_set": "UNCERTAIN", "anchor_tier": "STRONG", "budget": 5},
    )
    assert simulation.status_code == 200
    body = simulation.json()["data"]
    assert body["policy"] == "CHALLENGE"
    assert body["state"] == "UNCERTAIN"
    assert sum(item["total"] for item in body["allocations"]) == 20
    combined = next(
        item for item in body["allocations"] if item["strategy"] == "combined"
    )
    assert combined["counts"]["COUNTER"] > combined["counts"]["MECHANISTIC"]
    assert any("maximum of 5 per candidate" in note for note in body["notes"])


def test_router_simulation_validation_is_explicit():
    response = client.get(
        "/api/router/simulate",
        params={"conformal_set": "BOGUS", "anchor_tier": "STRONG", "budget": 5},
    )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "validation_error"


def test_model_evidence_exposes_local_reproduction_boundary():
    response = client.get("/api/models/evidence")

    assert response.status_code == 200
    data = response.json()["data"]
    assert data["reporting_week"] == "Week 12"
    assert len(data["splits"]) == 4
    assert data["baseline_splits"] == [
        "random",
        "drugcold",
        "targetcold",
        "temporal",
    ]
    assert data["retrieval"]["adaptive_benefit_claim_supported"] is False
    assert any("preserved Week 12" in note for note in data["notes"])
    assert "E:\\" not in response.text


def test_baseline_metrics_hide_absolute_paths():
    response = client.get("/api/models/baseline/random")

    assert response.status_code == 200
    data = response.json()["data"]
    assert data["split"] == "random"
    assert data["metrics"]["test_metrics"]["roc_auc"] > 0
    assert "output_paths" not in data["metrics"]
    assert "E:\\" not in response.text

    invalid = client.get("/api/models/baseline/not-a-split")
    assert invalid.status_code == 422
    assert invalid.json()["error"]["code"] == "validation_error"


def test_fusion_status_and_metrics_are_readable():
    status = client.get("/api/fusion/status")
    assert status.status_code == 200
    data = status.json()["data"]
    assert data["not_the_original_week12_checkpoint"] is False
    assert "random" in data["splits"]
    assert data["encoders"]["compound"] == "DeepChem/ChemBERTa-77M-MLM"

    metrics = client.get("/api/fusion/metrics/temporal")
    assert metrics.status_code == 200
    assert metrics.json()["data"]["split"] == "temporal"

    invalid = client.get("/api/fusion/metrics/not-a-split")
    assert invalid.status_code == 422


def test_fusion_score_endpoint_uses_week12_v1_contract(monkeypatch):
    from api import services

    class FakePredictor:
        def predict(self, smiles, protein_sequence, split):
            return {
                "model_family": "ChemBERTa + ESM-2 fusion MLP",
                "model_seed": 44,
                "probability_active_raw": 0.72,
                "probability_active": 0.68,
                "probability_inactive": 0.32,
                "predicted_label": "ACTIVE",
                "conformal_set": ["INACTIVE", "ACTIVE"],
                "conformal_set_text": "INACTIVE|ACTIVE",
                "conformal_set_size": 2,
                "calibration_alpha": 0.1,
                "calibration_quantile": 0.7158570927691371,
                "platt_slope": 0.8916379239313916,
                "platt_intercept": -0.03526371649058916,
                "raw_logit": 0.1,
                "feature_count": 704,
                "compound_embedding_dimension": 384,
                "protein_embedding_dimension": 320,
                "compound_encoder": "DeepChem/ChemBERTa-77M-MLM",
                "protein_encoder": "facebook/esm2_t6_8M_UR50D",
                "protein_sequence_length": len(protein_sequence),
                "device": "cpu",
                "warnings": [],
            }

    monkeypatch.setattr(services, "_cached_scorer", lambda split: FakePredictor())
    response = client.post(
        "/api/fusion/score",
        json={"split": "targetcold", "variant": "reproduction", "smiles": "CCO", "sequence": "MKWVTF"},
    )
    assert response.status_code == 200
    data = response.json()["data"]
    assert data["model_id"] == "trustdti-v1-chemberta-esm2-week12"
    assert data["p_active"] == 0.68
    assert data["conformal_set_text"] == "INACTIVE|ACTIVE"
    assert data["calibration_alpha"] == 0.1
    assert "temperature" not in data


def test_full_dataset_fusion_variant_is_reported_unavailable():
    response = client.get("/api/fusion/status", params={"variant": "full"})
    assert response.status_code == 200
    data = response.json()["data"]
    assert data["available"] is False
    assert data["variant"] == "full"
    assert data["missing"]

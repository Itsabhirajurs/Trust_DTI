from __future__ import annotations

from fastapi.testclient import TestClient

from api import workflow
from api.main import app

client = TestClient(app)


def test_disease_specific_candidate_endpoint(monkeypatch):
    monkeypatch.setattr(
        workflow,
        "list_disease_candidates",
        lambda disease_id, limit, offset: {
            "disease": {"disease_id": disease_id, "name": "Test disease", "code": "TEST"},
            "total_pairs": 1,
            "total_proteins": 1,
            "returned": 1,
            "limit": limit,
            "offset": offset,
            "source_partition": "random split held-out pair pool",
            "items": [{"candidate_id": "candidate-1"}],
            "notes": [],
        },
    )

    response = client.get(
        "/api/diseases/EFO_TEST/candidates",
        params={"limit": 20, "offset": 10},
    )

    assert response.status_code == 200
    data = response.json()["data"]
    assert data["disease"]["disease_id"] == "EFO_TEST"
    assert data["limit"] == 20
    assert data["offset"] == 10
    assert data["items"][0]["candidate_id"] == "candidate-1"


def test_disease_candidate_score_endpoint(monkeypatch):
    monkeypatch.setattr(
        workflow,
        "score_disease_candidate",
        lambda disease_id, candidate_id, split, variant="full": {
            "candidate_id": candidate_id,
            "model_id": "fusion-v1-full-20261204T184537Z",
            "split": split,
            "variant": variant,
            "p_active": 0.71,
            "conformal_set_text": "ACTIVE|INACTIVE",
        },
    )

    response = client.post(
        "/api/diseases/EFO_TEST/candidates/candidate-1/score"
    )

    assert response.status_code == 200
    data = response.json()["data"]
    assert data["model_id"] == "fusion-v1-full-20261204T184537Z"
    assert data["split"] == "random"
    assert data["p_active"] == 0.71


def test_live_europe_pmc_endpoint_returns_saved_run_and_override(monkeypatch):
    run = {
        "run_id": "a" * 32,
        "candidate": {"candidate_id": "candidate-1"},
        "records": [],
    }
    captured = {}
    monkeypatch.setattr(
        workflow,
        "run_disease_candidate_retrieval",
        lambda disease_id, candidate_id, budget, override_stop=False, variant="full": (
            captured.update({
                "disease_id": disease_id,
                "candidate_id": candidate_id,
                "budget": budget,
                "override_stop": override_stop,
                "variant": variant,
            }) or run
        ),
    )

    response = client.post(
        "/api/diseases/EFO_TEST/candidates/candidate-1/evidence",
        params={"budget": 4, "override_stop": "true"},
    )

    assert response.status_code == 200
    assert response.json()["data"]["run_id"] == run["run_id"]
    assert captured == {
        "disease_id": "EFO_TEST",
        "candidate_id": "candidate-1",
        "budget": 4,
        "override_stop": True,
        "variant": "full",
    }


def test_evidence_annotation_endpoint_saves_human_label(monkeypatch):
    monkeypatch.setattr(
        workflow,
        "annotate_evidence_record",
        lambda run_id, record_id, direction_label, reviewer_note: {
            "record_id": record_id,
            "annotation_status": "ANNOTATED",
            "direction_label": direction_label,
            "reviewer_note": reviewer_note,
        },
    )

    response = client.post(
        f"/api/evidence-runs/{'b' * 32}/annotations",
        json={
            "record_id": "PMID:123",
            "direction_label": "CONTRADICT",
            "reviewer_note": "The publication reports no interaction.",
        },
    )

    assert response.status_code == 200
    data = response.json()["data"]
    assert data["annotation_status"] == "ANNOTATED"
    assert data["direction_label"] == "CONTRADICT"

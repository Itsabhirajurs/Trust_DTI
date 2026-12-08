from __future__ import annotations

import pandas as pd

from api import workflow
from src.network.router import allocate_intent_budget


def _candidate_frame() -> pd.DataFrame:
    return pd.DataFrame(
        [
            {
                "candidate_id": "candidate-1",
                "diseaseId": "EFO_TEST",
                "disease_name": "test disease",
                "pik": "TEST-INCHIKEY",
                "drug_name": "Test compound",
                "chembl_id": "CHEMBL_TEST",
                "uniprot_accession": "P12345",
                "approved_gene_symbol": "GENE1",
                "targetId": "ENSG000001",
                "target_biotype": "protein_coding",
                "associationScore": 0.8,
                "evidenceCount": 2,
                "currentNovelty": 0.01,
                "anchor_tier": "STRONG",
            }
        ]
    )


def test_list_disease_candidates_returns_disease_specific_pair(monkeypatch):
    monkeypatch.setattr(workflow, "_candidate_frame", lambda disease_id: _candidate_frame())
    monkeypatch.setattr(
        workflow.data_access,
        "load_disease_index",
        lambda: pd.DataFrame(
            [
                {
                    "diseaseId": "EFO_TEST",
                    "disease_name": "test disease",
                    "disease_code": "TEST",
                }
            ]
        ),
    )

    result = workflow.list_disease_candidates("EFO_TEST")

    assert result["disease"]["disease_id"] == "EFO_TEST"
    assert result["total_pairs"] == 1
    assert result["total_proteins"] == 1
    assert result["items"][0]["candidate_id"] == "candidate-1"
    assert result["items"][0]["gene_symbol"] == "GENE1"
    assert result["items"][0]["source_split"] == "random"


def test_disease_candidate_score_uses_fusion_random_checkpoint(monkeypatch):
    monkeypatch.setattr(workflow, "_candidate_frame", lambda disease_id: _candidate_frame())
    captured = {}

    def fake_score(row, split="random", variant="full"):
        captured["split"] = split
        captured["variant"] = variant
        captured["candidate_id"] = row["candidate_id"]
        return {"split": split, "variant": variant, "model_id": "fusion-v1-full", "p_active": 0.75}

    monkeypatch.setattr(workflow, "_score_candidate", fake_score)

    result = workflow.score_disease_candidate("EFO_TEST", "candidate-1")

    assert captured == {"split": "random", "variant": "full", "candidate_id": "candidate-1"}
    assert result["model_id"] == "fusion-v1-full"


def test_live_europe_pmc_run_saves_unannotated_records_and_supports_review(monkeypatch, tmp_path):
    monkeypatch.setattr(workflow, "_candidate_frame", lambda disease_id: _candidate_frame())
    monkeypatch.setattr(workflow, "RUNS_DIR", tmp_path)
    monkeypatch.setattr(
        workflow,
        "_score_candidate",
        lambda row, split="random", variant="full": {
            "split": split,
            "model_id": "fusion-v1-full",
            "p_active": 0.75,
            "conformal_set_text": "ACTIVE",
            "predicted_label": "ACTIVE",
        },
    )
    monkeypatch.setattr(
        workflow.services,
        "_route_payload",
        lambda conformal_set, anchor_tier: {
            "conformal_set": conformal_set,
            "state": "ACTIVE_ONLY",
            "anchor_tier": anchor_tier,
            "policy": "CONFIRM",
            "rationale": "test route",
            "summary": "search for mechanism",
            "tone": "teal",
        },
    )
    monkeypatch.setattr(
        workflow,
        "build_europe_pmc_query",
        lambda intent, candidate: f"query:{intent}:{candidate['gene_symbol']}",
    )

    class FakeClient:
        def __init__(self):
            self.calls = []

        def search(self, query, max_results=10):
            self.calls.append((query, max_results))
            return [
                {
                    "record_id": "PMID:123",
                    "title": "Test paper",
                    "source_url": "https://europepmc.org/article/MED/123",
                    "query": query,
                    "retrieval_intents": [],
                }
            ]

        def close(self):
            pass

    client = FakeClient()
    monkeypatch.setattr(workflow, "EuropePMCClient", lambda: client)

    run = workflow.run_disease_candidate_retrieval("EFO_TEST", "candidate-1", budget=5)

    assert run["model_prediction"]["model_id"] == "fusion-v1-full"
    assert run["routing"]["policy"] == "CONFIRM"
    assert len(client.calls) > 0
    assert run["records"][0]["annotation_status"] == "UNANNOTATED"
    assert run["records"][0]["direction_label"] is None

    annotated = workflow.annotate_evidence_record(
        run["run_id"], "PMID:123", "SUPPORT", "The paper supports the interaction."
    )
    assert annotated["annotation_status"] == "ANNOTATED"
    assert annotated["direction_label"] == "SUPPORT"

    saved = workflow.get_evidence_run(run["run_id"])
    assert saved["records"][0]["direction_label"] == "SUPPORT"
    assert saved["records"][0]["reviewer_note"] == "The paper supports the interaction."


def test_empty_conformal_set_keeps_low_priority_budget(monkeypatch, tmp_path):
    monkeypatch.setattr(workflow, "_candidate_frame", lambda disease_id: _candidate_frame())
    monkeypatch.setattr(workflow, "RUNS_DIR", tmp_path)
    monkeypatch.setattr(
        workflow,
        "_score_candidate",
        lambda row, split="random", variant="full": {
            "split": split,
            "model_id": "fusion-v1-full",
            "p_active": 0.50,
            "conformal_set_text": "EMPTY",
            "predicted_label": "ACTIVE",
        },
    )
    monkeypatch.setattr(
        workflow.services,
        "_route_payload",
        lambda conformal_set, anchor_tier: {
            "conformal_set": conformal_set,
            "state": "UNCERTAIN",
            "anchor_tier": anchor_tier,
            "policy": "LOW_PRIORITY",
            "rationale": "abstain",
            "summary": "low priority",
            "tone": "neutral",
        },
    )
    monkeypatch.setattr(
        workflow,
        "build_europe_pmc_query",
        lambda intent, candidate: f"query:{intent}",
    )

    class EmptyClient:
        def search(self, query, max_results=10):
            return []

        def close(self):
            pass

    monkeypatch.setattr(workflow, "EuropePMCClient", EmptyClient)

    run = workflow.run_disease_candidate_retrieval("EFO_TEST", "candidate-1", budget=5)
    allocation = run["budget"]["intent_allocations"]

    assert run["routing"]["policy"] == "LOW_PRIORITY"
    assert allocation["MECHANISTIC"] == 0
    assert sum(allocation.values()) == 5
    assert allocation["GENERAL"] > 0


def test_empty_conformal_set_intent_weights_do_not_become_challenge():
    allocation = allocate_intent_budget("combined", "EMPTY", "STRONG", 5)

    assert allocation["MECHANISTIC"] == 0
    assert allocation["GENERAL"] > 0
    assert sum(allocation.values()) == 5


def test_safe_text_normalizes_stringified_missing_values():
    assert workflow._safe_text("nan", "unknown") == "unknown"
    assert workflow._safe_text(" NaN ", "unknown") == "unknown"
    assert workflow._safe_text("CHEMBL123", "unknown") == "CHEMBL123"


def test_confident_inactive_stop_can_be_explicitly_overridden_for_counter_search(
    monkeypatch, tmp_path
):
    monkeypatch.setattr(workflow, "_candidate_frame", lambda disease_id: _candidate_frame())
    monkeypatch.setattr(workflow, "RUNS_DIR", tmp_path)
    monkeypatch.setattr(
        workflow,
        "_score_candidate",
        lambda row, split="random", variant="full": {
            "split": split,
            "variant": variant,
            "model_id": "fusion-v1-full",
            "p_active": 0.0661,
            "conformal_set_text": "INACTIVE",
            "predicted_label": "INACTIVE",
        },
    )
    monkeypatch.setattr(
        workflow.services,
        "_route_payload",
        lambda conformal_set, anchor_tier: {
            "conformal_set": conformal_set,
            "state": "INACTIVE_ONLY",
            "anchor_tier": anchor_tier,
            "policy": "STOP",
            "rationale": "confident inactive",
            "summary": "stop",
            "tone": "neutral",
        },
    )
    monkeypatch.setattr(
        workflow,
        "build_europe_pmc_query",
        lambda intent, candidate: f"query:{intent}",
    )

    searched = []

    class FakeClient:
        def search(self, query, max_results=10):
            searched.append((query, max_results))
            return [
                {
                    "record_id": f"PMID:{len(searched)}",
                    "title": "Counter-evidence review",
                    "source_url": "https://europepmc.org/article/MED/123",
                    "query": query,
                    "retrieval_intents": [],
                }
            ]

        def close(self):
            pass

    monkeypatch.setattr(workflow, "EuropePMCClient", FakeClient)

    run = workflow.run_disease_candidate_retrieval(
        "EFO_TEST", "candidate-1", budget=5, override_stop=True
    )

    assert run["routing"]["policy"] == "STOP"
    assert run["routing"]["manual_override"] is True
    assert run["budget"]["strategy"] == "manual_stop_override"
    assert run["budget"]["intent_allocations"] == {
        "MECHANISTIC": 0,
        "COUNTER": 3,
        "DISEASE_CONTEXT": 0,
        "GENERAL": 2,
    }
    assert len(searched) == 2
    assert len(run["records"]) == 2
    assert all(record["annotation_status"] == "UNANNOTATED" for record in run["records"])

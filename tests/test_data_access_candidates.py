from __future__ import annotations

import pandas as pd
import pytest

from src import data_access


def _write_csv(path, row):
    pd.DataFrame([row]).to_csv(path, index=False)


def test_load_candidates_supports_enriched_week10_export(tmp_path, monkeypatch):
    path = tmp_path / "week10_candidates.csv"
    _write_csv(
        path,
        {
            "candidate_id": "cand-01",
            "pik": "AAAAAAAAAAAAAA-BBBBBBBBBB-C",
            "drug_name": "Test compound",
            "drug_name_source": "CHEMBL_EXACT",
            "search_terms": '["Test compound", "TEST-1"]',
            "chembl_id": "CHEMBL1",
            "max_phase": 4,
            "name_match": "exact",
            "uniprot_accession": "P00742",
            "target_id": "ENSG00000000001",
            "gene_symbol": "F2",
            "target_biotype": "protein_coding",
            "disease_id": "EFO_0022984",
            "disease_name": "Example disease",
            "anchor_score": 0.91,
            "evidenceCount": 10,
            "currentNovelty": 0.1,
            "anchor_tier": "STRONG",
            "p_active": 0.72,
            "conformal_set": "INACTIVE|ACTIVE",
            "conformal_state": "UNCERTAIN",
        },
    )
    monkeypatch.setattr(data_access, "CANDIDATES", path)

    result = data_access.load_candidates()

    assert len(result) == 1
    assert result.loc[0, "candidate_id"] == "cand-01"
    assert result.loc[0, "anchor_score"] == pytest.approx(0.91)
    assert result.loc[0, "search_terms"] == '["Test compound", "TEST-1"]'
    assert result.loc[0, "max_phase"] == 4


def test_load_candidates_normalizes_older_compact_export(tmp_path, monkeypatch):
    path = tmp_path / "week10_candidates.csv"
    _write_csv(
        path,
        {
            "candidate_id": "cand-02",
            "pik": "DDDDDDDDDDDDDD-EEEEEEEEEE-F",
            "drug_name": "",
            "drug_name_source": "PUBCHEM_INCHIKEY",
            "uniprot_accession": "P00742",
            "ensembl_gene_id": "ENSG00000000001",
            "approved_gene_symbol": "F2",
            "target_biotype": "protein_coding",
            "diseaseId": "EFO_0022984",
            "disease_name": "Example disease",
            "associationScore": 0.82,
            "evidenceCount": 3,
            "currentNovelty": 0.2,
            "anchor_tier": "STRONG",
            "p_active": 0.61,
            "conformal_set": "ACTIVE|INACTIVE",
            "conformal_state": "UNCERTAIN",
        },
    )
    monkeypatch.setattr(data_access, "CANDIDATES", path)

    result = data_access.load_candidates()

    assert len(result) == 1
    row = result.iloc[0]
    assert row["anchor_score"] == pytest.approx(0.82)
    assert row["target_id"] == "ENSG00000000001"
    assert row["gene_symbol"] == "F2"
    assert row["disease_id"] == "EFO_0022984"
    assert row["search_terms"] == "[]"
    assert row["chembl_id"] == ""
    assert pd.isna(row["max_phase"])


def test_attach_compound_names_preserves_literature_search_terms(monkeypatch):
    monkeypatch.setattr(
        data_access,
        "load_drug_identity",
        lambda db, piks, synonym_types: pd.DataFrame(
            [
                {
                    "pik": "AAAAAAAAAAAAAA-BBBBBBBBBB-C",
                    "chembl_id": "CHEMBL1",
                    "pref_name": "Preferred compound",
                    "max_phase": 4,
                    "synonyms": ["Alias one", "Alias two"],
                    "search_terms": ["Preferred compound", "Alias one", "Alias two"],
                    "name_match": "EXACT",
                }
            ]
        ),
    )

    result = data_access.attach_compound_names(
        pd.DataFrame({"pik": ["AAAAAAAAAAAAAA-BBBBBBBBBB-C"]})
    )

    assert result.loc[0, "compound_name"] == "Preferred compound"
    assert result.loc[0, "compound_chembl_id"] == "CHEMBL1"
    assert result.loc[0, "search_terms"] == [
        "Preferred compound",
        "Alias one",
        "Alias two",
    ]

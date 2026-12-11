"""Disease-aware candidate selection and live Europe PMC evidence workflow.

The candidate pool is restricted to pair rows in the random-split held-out
prediction artifact. The displayed/live probability is then produced by the
preserved Week 12 Fusion V1 checkpoint, never copied from the classical
baseline. Retrieved publications remain UNANNOTATED until a human reviews
them.
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import tempfile
import uuid
from datetime import datetime, timezone
from functools import lru_cache
from pathlib import Path
from typing import Any

import pandas as pd
from fastapi import HTTPException

from api import services
from src import data_access
from src.network.router import allocate_intent_budget, derive_anchor_thresholds, classify_anchor
from src.retrieval.europe_pmc import EuropePMCClient, build_europe_pmc_query

PREDICTIONS_PATH = data_access.BASELINE_DIR / "baseline_predictions_random_morgan_family.csv"
RUNS_DIR = data_access.config.ARTIFACT_ROOT / "outputs" / "live_retrieval"
MAX_CANDIDATE_LIMIT = 200
MAX_RETRIEVAL_BUDGET = 5
VALID_ANNOTATIONS = {"SUPPORT", "CONTRADICT", "UNKNOWN"}



def _safe_text(value: Any, fallback: str = "") -> str:
    """Convert optional pandas scalar values to display/query strings safely."""
    if value is None:
        return fallback
    try:
        if pd.isna(value):
            return fallback
    except (TypeError, ValueError):
        pass
    text = str(value).strip()
    if text.lower() in {"", "nan", "none", "null", "<na>", "nat"}:
        return fallback
    return text


def _candidate_id(disease_id: str, pik: str, accession: str) -> str:
    payload = f"{disease_id}|{pik}|{accession}".encode("utf-8")
    return hashlib.sha256(payload).hexdigest()[:20]


@lru_cache(maxsize=1)
def _anchor_thresholds() -> dict[str, float]:
    if not data_access.NETWORK2.exists():
        raise FileNotFoundError(f"Network 2 is unavailable: {data_access.NETWORK2}")
    scores = pd.read_parquet(data_access.NETWORK2, columns=["associationScore"])[
        "associationScore"
    ]
    numeric = pd.to_numeric(scores, errors="coerce").dropna()
    return derive_anchor_thresholds(numeric.tolist())


@lru_cache(maxsize=1)
def _available_model_inputs() -> tuple[frozenset[str], frozenset[str]]:
    """Cache compound structure and human-sequence identifiers for scoreable pairs."""
    if not data_access.COMPOUNDS.is_file() or not data_access.SEQUENCES.is_file():
        raise HTTPException(
            status_code=503,
            detail={
                "code": "artifact_missing",
                "message": "Local compound structures or human protein sequences are unavailable.",
                "details": {
                    "compounds_available": data_access.COMPOUNDS.is_file(),
                    "sequences_available": data_access.SEQUENCES.is_file(),
                },
            },
        )
    piks = frozenset(
        pd.read_parquet(data_access.COMPOUNDS, columns=["parent_inchikey"])[
            "parent_inchikey"
        ].dropna().astype(str).str.strip()
    )
    accessions = frozenset(
        pd.read_parquet(data_access.SEQUENCES, columns=["accession"])[
            "accession"
        ].dropna().astype(str).str.strip()
    )
    return piks, accessions


@lru_cache(maxsize=32)
def _candidate_frame(disease_id: str) -> pd.DataFrame:
    """Join one disease's curated targets to random-held-out DTI pair inputs."""
    if not PREDICTIONS_PATH.is_file():
        raise HTTPException(
            status_code=503,
            detail={
                "code": "artifact_missing",
                "message": "The random-split held-out prediction artifact is unavailable.",
                "details": {"artifact": PREDICTIONS_PATH.name},
            },
        )

    associations = data_access.load_disease_associations(disease_id)
    if associations.empty:
        return pd.DataFrame()

    required_predictions = {"pik", "accession"}
    header = set(pd.read_csv(PREDICTIONS_PATH, nrows=0).columns)
    if not required_predictions.issubset(header):
        raise HTTPException(
            status_code=503,
            detail={
                "code": "artifact_schema_invalid",
                "message": "The held-out prediction artifact is missing compound/protein join keys.",
                "details": {"missing": sorted(required_predictions - header)},
            },
        )

    # The baseline artifact provides candidate pair keys from its random
    # split prediction export. Its score/label is not shown as Fusion V1.
    # Pair-level overlap with the separate Fusion V1 training subset has not
    # yet been independently audited.
    predictions = pd.read_csv(
        PREDICTIONS_PATH,
        usecols=["pik", "accession"],
        dtype={"pik": "string", "accession": "string"},
    )
    predictions["pik"] = predictions["pik"].astype(str).str.strip()
    predictions["accession"] = predictions["accession"].astype(str).str.strip()
    predictions = predictions.dropna(subset=["pik", "accession"]).drop_duplicates(
        ["pik", "accession"]
    )

    # Retain only pairs that have both local model inputs: a standardised
    # compound SMILES and a mapped human UniProt sequence. This makes every
    # returned candidate genuinely scoreable by the local Fusion V1 service.
    available_piks, available_accessions = _available_model_inputs()
    predictions = predictions.loc[
        predictions["pik"].isin(available_piks)
        & predictions["accession"].isin(available_accessions)
    ].copy()

    merged = predictions.merge(
        associations[
            [
                "diseaseId",
                "disease_name",
                "uniprot_accession",
                "approved_gene_symbol",
                "targetId",
                "target_biotype",
                "associationScore",
                "evidenceCount",
                "currentNovelty",
            ]
        ],
        left_on="accession",
        right_on="uniprot_accession",
        how="inner",
        validate="many_to_many",
    )
    if merged.empty:
        return merged

    merged = merged.drop_duplicates(["diseaseId", "pik", "uniprot_accession"]).copy()
    thresholds = _anchor_thresholds()
    merged["associationScore"] = pd.to_numeric(
        merged["associationScore"], errors="coerce"
    )
    merged["evidenceCount"] = pd.to_numeric(
        merged["evidenceCount"], errors="coerce"
    ).fillna(0)
    merged["currentNovelty"] = pd.to_numeric(
        merged["currentNovelty"], errors="coerce"
    )
    merged["anchor_tier"] = [
        classify_anchor(score, pd.notna(score), thresholds)
        for score in merged["associationScore"]
    ]

    names = data_access.attach_compound_names(
        merged[["pik"]].drop_duplicates().reset_index(drop=True),
        max_compounds=5000,
    )
    merged = merged.merge(
        names[["pik", "compound_name", "compound_chembl_id", "search_terms", "display_name"]],
        on="pik",
        how="left",
        validate="many_to_one",
    )
    merged["candidate_id"] = [
        _candidate_id(disease_id, str(row.pik), str(row.uniprot_accession))
        for row in merged.itertuples(index=False)
    ]
    # Keep the literature query terms separate from the UI fallback. A
    # synthetic "compound <InChIKey>" string is not a searchable paper term.
    merged["drug_name"] = merged["compound_name"].fillna("").astype(str).str.strip()
    merged["chembl_id"] = merged["compound_chembl_id"].fillna("").astype(str)
    missing_name = merged["drug_name"].eq("")
    merged.loc[missing_name, "drug_name"] = merged.loc[missing_name, "chembl_id"]
    merged["search_terms"] = merged["search_terms"].apply(
        lambda value: value if isinstance(value, list) else []
    )
    merged = merged.sort_values(
        ["associationScore", "evidenceCount", "approved_gene_symbol", "pik"],
        ascending=[False, False, True, True],
        kind="mergesort",
    ).reset_index(drop=True)
    return merged


def list_disease_candidates(disease_id: str, limit: int = 100, offset: int = 0) -> dict[str, Any]:
    if limit < 1 or limit > MAX_CANDIDATE_LIMIT:
        raise HTTPException(
            status_code=422,
            detail={
                "code": "validation_error",
                "message": f"limit must be between 1 and {MAX_CANDIDATE_LIMIT}.",
            },
        )
    if offset < 0:
        raise HTTPException(
            status_code=422,
            detail={"code": "validation_error", "message": "offset must be non-negative."},
        )

    frame = _candidate_frame(disease_id)
    disease_index = data_access.load_disease_index()
    disease_rows = disease_index.loc[
        disease_index["diseaseId"].astype(str) == disease_id
    ]
    if disease_rows.empty:
        raise HTTPException(
            status_code=404,
            detail={
                "code": "disease_not_found",
                "message": f"No disease with identifier {disease_id!r} was found.",
                "details": {"disease_id": disease_id},
            },
        )
    disease = disease_rows.iloc[0]
    if frame.empty:
        return {
            "disease": {
                "disease_id": disease_id,
                "name": _safe_text(disease.get("disease_name"), disease_id),
                "code": _safe_text(disease.get("disease_code")),
            },
            "total_pairs": 0,
            "total_proteins": 0,
            "returned": 0,
            "limit": limit,
            "offset": offset,
            "source_partition": "random split held-out pair pool",
            "items": [],
            "notes": [
                "No pairs for this disease were found in the random-split held-out prediction artifact.",
                "This is not evidence that the disease has no compound–protein interactions.",
            ],
        }

    rows = frame.iloc[offset : offset + limit]
    items = []
    for row in rows.itertuples(index=False):
        items.append(
            {
                "candidate_id": str(row.candidate_id),
                "disease_id": disease_id,
                "disease_name": _safe_text(row.disease_name, disease_id),
                "pik": str(row.pik),
                "drug_name": _safe_text(row.drug_name),
                "search_terms": getattr(row, "search_terms", []) if isinstance(getattr(row, "search_terms", []), list) else [],
                "chembl_id": _safe_text(row.chembl_id),
                "uniprot_accession": str(row.uniprot_accession),
                "gene_symbol": _safe_text(getattr(row, "approved_gene_symbol", "")),
                "target_id": _safe_text(getattr(row, "targetId", "")),
                "target_biotype": _safe_text(getattr(row, "target_biotype", "")),
                "anchor_score": float(row.associationScore) if pd.notna(row.associationScore) else None,
                "evidence_count": int(row.evidenceCount) if pd.notna(row.evidenceCount) else 0,
                "current_novelty": float(row.currentNovelty) if pd.notna(row.currentNovelty) else None,
                "anchor_tier": str(row.anchor_tier),
                "source_split": "random",
            }
        )

    return {
        "disease": {
            "disease_id": disease_id,
            "name": _safe_text(disease.get("disease_name"), disease_id),
            "code": _safe_text(disease.get("disease_code")),
        },
        "total_pairs": int(len(frame)),
        "total_proteins": int(frame["uniprot_accession"].nunique()),
        "returned": len(items),
        "limit": limit,
        "offset": offset,
        "source_partition": "random split held-out pair pool",
        "items": items,
        "notes": [
            "Pairs are drawn from the random-split classical-baseline prediction artifact and joined to all direct disease–protein associations for the selected disease.",
            "Only pairs with a local standardised compound SMILES and a mapped human protein sequence are returned.",
            "The historical nine-pair Week 10 retrieval pilot is a separate fixed review sample and is not used as this disease-specific pool.",
            "Fusion V1 is run on demand for the selected pair. No classical-baseline probability is presented as a Fusion V1 prediction.",
            "The source pair pool is the random-split baseline prediction artifact. Pair-level overlap with the separate Fusion V1 training subset has not been independently audited; live Fusion scores are exploratory predictions, not independent test estimates.",
            "Observed Network 1 assay labels are not exposed in this label-blind candidate review.",
        ],
    }


def _find_candidate(disease_id: str, candidate_id: str) -> pd.Series:
    frame = _candidate_frame(disease_id)
    if frame.empty:
        raise HTTPException(
            status_code=404,
            detail={"code": "candidate_not_found", "message": "No eligible candidate was found for this disease."},
        )
    match = frame.loc[frame["candidate_id"].astype(str) == candidate_id]
    if match.empty:
        raise HTTPException(
            status_code=404,
            detail={
                "code": "candidate_not_found",
                "message": "The candidate does not belong to the selected disease's held-out candidate pool.",
                "details": {"disease_id": disease_id, "candidate_id": candidate_id},
            },
        )
    return match.iloc[0]


def _score_candidate(
    row: pd.Series,
    split: str = "random",
    variant: str = "full",
) -> dict[str, Any]:
    if split != "random":
        raise HTTPException(
            status_code=422,
            detail={
                "code": "validation_error",
                "message": "Disease-linked candidates currently come from the random held-out pair pool; use the matching random-split Fusion checkpoint.",
            },
        )
    pik = str(row["pik"])
    accession = str(row["uniprot_accession"])
    smiles = data_access.load_compound_smiles(pik)
    sequence = data_access.load_protein_sequence(accession)
    if not smiles or not sequence:
        raise HTTPException(
            status_code=503,
            detail={
                "code": "candidate_inputs_missing",
                "message": "The local compound SMILES or human protein sequence is unavailable for this candidate.",
                "details": {
                    "candidate_id": str(row["candidate_id"]),
                    "has_smiles": bool(smiles),
                    "has_sequence": bool(sequence),
                },
            },
        )
    display_drug = _safe_text(row.get("drug_name"), _safe_text(row.get("chembl_id"), pik))
    display_target = _safe_text(row.get("approved_gene_symbol"), accession)
    label = f"{display_drug} / {display_target}"
    return services.fusion_score(
        split="random",
        smiles=smiles,
        sequence=sequence,
        candidate_id=str(row["candidate_id"]),
        pair_label=label,
        variant=variant,
    )


def score_disease_candidate(
    disease_id: str,
    candidate_id: str,
    split: str = "random",
    variant: str = "full",
) -> dict[str, Any]:
    row = _find_candidate(disease_id, candidate_id)
    return _score_candidate(row, split=split, variant=variant)


def _atomic_json_write(path: Path, payload: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(
        mode="w",
        encoding="utf-8",
        dir=path.parent,
        prefix=f".{path.stem}-",
        suffix=".tmp",
        delete=False,
    ) as handle:
        json.dump(payload, handle, ensure_ascii=False, indent=2)
        temporary = Path(handle.name)
    os.replace(temporary, path)


def _run_path(run_id: str) -> Path:
    if not re.fullmatch(r"[a-f0-9]{32}", run_id):
        raise HTTPException(
            status_code=404,
            detail={"code": "run_not_found", "message": "Evidence run was not found."},
        )
    return RUNS_DIR / f"{run_id}.json"


def get_evidence_run(run_id: str) -> dict[str, Any]:
    path = _run_path(run_id)
    if not path.is_file():
        raise HTTPException(
            status_code=404,
            detail={"code": "run_not_found", "message": "Evidence run was not found."},
        )
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        raise HTTPException(
            status_code=500,
            detail={"code": "run_read_failed", "message": "The saved evidence run could not be read."},
        ) from exc


def run_disease_candidate_retrieval(
    disease_id: str,
    candidate_id: str,
    budget: int = MAX_RETRIEVAL_BUDGET,
    override_stop: bool = False,
    variant: str = "full",
) -> dict[str, Any]:
    if budget < 0 or budget > MAX_RETRIEVAL_BUDGET:
        raise HTTPException(
            status_code=422,
            detail={
                "code": "validation_error",
                "message": f"budget must be between 0 and {MAX_RETRIEVAL_BUDGET} documents per candidate.",
            },
        )

    row = _find_candidate(disease_id, candidate_id)
    prediction = _score_candidate(row, split="random", variant=variant)
    conformal_set = str(prediction.get("conformal_set_text") or "EMPTY")
    anchor_tier = str(row.get("anchor_tier") or "NONE")
    route = services._route_payload(conformal_set, anchor_tier)

    allocation_set = (
        "EMPTY"
        if conformal_set == "EMPTY"
        else "ACTIVE|INACTIVE"
        if conformal_set in {"UNCERTAIN", ""}
        else conformal_set
    )
    allocations = allocate_intent_budget(
        "combined",
        allocation_set,
        anchor_tier,
        budget,
    )
    override_applied = bool(route["policy"] == "STOP" and override_stop)
    if route["policy"] == "STOP":
        if override_applied:
            # A confident INACTIVE result normally stops retrieval. An explicit
            # reviewer override searches for negative/counter evidence and
            # general context only; it does not change the model prediction
            # or the recorded STOP policy.
            counter_slots = (budget + 1) // 2
            general_slots = budget - counter_slots
            allocations = {
                "MECHANISTIC": 0,
                "COUNTER": counter_slots,
                "DISEASE_CONTEXT": 0,
                "GENERAL": general_slots,
            }
        else:
            allocations = {intent: 0 for intent in allocations}

    candidate = {
        "candidate_id": candidate_id,
        "disease_id": disease_id,
        "drug_name": _safe_text(row.get("drug_name")),
        "search_terms": row.get("search_terms") if isinstance(row.get("search_terms"), list) else [],
        "chembl_id": _safe_text(row.get("chembl_id")),
        "gene_symbol": _safe_text(row.get("approved_gene_symbol"), _safe_text(row.get("uniprot_accession"))),
        "disease_name": _safe_text(row.get("disease_name"), disease_id),
    }

    records_by_id: dict[str, dict[str, Any]] = {}
    failures: list[dict[str, Any]] = []
    queries_run = 0
    client = EuropePMCClient()
    try:
        for intent, slots in allocations.items():
            if slots <= 0:
                continue
            query = None
            try:
                query = build_europe_pmc_query(intent, candidate)
                queries_run += 1
                for article in client.search(query, max_results=slots):
                    record_id = str(article["record_id"])
                    if record_id not in records_by_id:
                        records_by_id[record_id] = {
                            **article,
                            "candidate_id": candidate_id,
                            "disease_id": disease_id,
                            "drug_name": candidate["drug_name"],
                            "gene_symbol": candidate["gene_symbol"],
                            "disease_name": candidate["disease_name"],
                            "retrieval_intents": [intent],
                            "annotation_status": "UNANNOTATED",
                            "direction_label": None,
                            "reviewer_note": None,
                        }
                    elif intent not in records_by_id[record_id]["retrieval_intents"]:
                        records_by_id[record_id]["retrieval_intents"].append(intent)
            except Exception as exc:
                failures.append(
                    {
                        "intent": intent,
                        "query": query,
                        "error_type": type(exc).__name__,
                        "error": str(exc),
                    }
                )
    finally:
        client.close()

    run_id = uuid.uuid4().hex
    records = list(records_by_id.values())
    run = {
        "run_id": run_id,
        "created_at_utc": datetime.now(timezone.utc).isoformat(),
        "candidate": {
            "candidate_id": candidate_id,
            "disease_id": disease_id,
            "disease_name": candidate["disease_name"],
            "drug_name": candidate["drug_name"] or candidate["chembl_id"] or str(row["pik"]),
            "pik": str(row["pik"]),
            "gene_symbol": candidate["gene_symbol"],
            "uniprot_accession": str(row["uniprot_accession"]),
            "anchor_score": float(row["associationScore"]) if pd.notna(row["associationScore"]) else None,
            "anchor_tier": anchor_tier,
        },
        "model_prediction": prediction,
        "model_variant": variant,
        "routing": {
            **route,
            "manual_override": override_applied,
            "override_note": (
                "Reviewer explicitly overrode STOP; search was restricted to counter-evidence and general context."
                if override_applied else None
            ),
        },
        "budget": {
            "requested_cap": budget,
            "strategy": "manual_stop_override" if override_applied else "combined",
            "intent_allocations": allocations,
            "queries_run": queries_run,
            "documents_returned": len(records),
        },
        "records": records,
        "failures": failures,
        "notes": [
            f"Live Europe PMC search was run using the actual {prediction.get('model_id', 'Fusion')} prediction and the combined deterministic router.",
            "Retrieved publications are UNANNOTATED. Search intent does not determine SUPPORT, CONTRADICT or UNKNOWN.",
            "A human reviewer must inspect the publication before applying an evidence-direction label.",
            *(
                ["The automatic STOP policy was explicitly overridden by the reviewer; only counter-evidence and general-context searches were run."]
                if override_applied else []
            ),
            "The saved Fusion V1 checkpoint is a row-capped Week 12 pilot model, not a full-1.9-million-row retrained model.",
        ],
    }
    _atomic_json_write(_run_path(run_id), run)
    return run


def annotate_evidence_record(
    run_id: str,
    record_id: str,
    direction_label: str,
    reviewer_note: str = "",
) -> dict[str, Any]:
    label = str(direction_label).strip().upper()
    if label not in VALID_ANNOTATIONS:
        raise HTTPException(
            status_code=422,
            detail={
                "code": "validation_error",
                "message": f"direction_label must be one of {sorted(VALID_ANNOTATIONS)}.",
            },
        )
    if len(reviewer_note) > 2000:
        raise HTTPException(
            status_code=422,
            detail={"code": "validation_error", "message": "reviewer_note must be 2,000 characters or fewer."},
        )
    run = get_evidence_run(run_id)
    found = None
    for record in run.get("records", []):
        if record.get("record_id") == record_id:
            found = record
            break
    if found is None:
        raise HTTPException(
            status_code=404,
            detail={"code": "record_not_found", "message": "The publication is not part of this evidence run."},
        )

    found["annotation_status"] = "ANNOTATED"
    found["direction_label"] = label
    found["reviewer_note"] = reviewer_note.strip() or None
    found["annotated_at_utc"] = datetime.now(timezone.utc).isoformat()
    _atomic_json_write(_run_path(run_id), run)
    return found

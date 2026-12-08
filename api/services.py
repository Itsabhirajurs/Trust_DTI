"""Read-only data services for the local TrustDTI API.

All logic reuses the shared read-only data helpers. The API does not regenerate
artifacts, open sealed cases or read blinded annotation sheets.
"""

from __future__ import annotations

import ast
import json
import os
from datetime import datetime
from functools import lru_cache
from typing import Iterable

import pandas as pd
from fastapi import HTTPException

from api import API_VERSION
from api.schemas import (
    ArtifactStatus,
    AssociationItem,
    CandidateItem,
    CandidateListData,
    CompoundItem,
    DiseaseDetailData,
    DiseaseSearchData,
    DiseaseSummary,
    HealthData,
    Network2Coverage,
    OverviewData,
    OverviewMetric,
    ProteinCompounds,
    RetrievalPilotSummary,
    SplitMetric,
)
from src.network.router import (
    INTENTS,
    STRATEGIES,
    allocate_intent_budget,
    parse_conformal_state,
    route_prediction_set,
)
from src import data_access

CORE_ARTIFACTS = {
    "Network 1 measured edges": data_access.NETWORK1,
    "Network 2 overall direct": data_access.NETWORK2,
    "Week 10 candidates": data_access.CANDIDATES,
    "Week 12 execution evidence": data_access.WEEK12_EVIDENCE,
}
OPTIONAL_ARTIFACTS = {
    "Open Targets disease metadata": data_access.DISEASE_METADATA,
    "Week 12 Fusion V1 manifest": data_access.FUSION_MANIFEST,
    "Standardized compound structures": data_access.COMPOUNDS,
    "Human protein sequences": data_access.SEQUENCES,
    "ChEMBL 37 SQLite (optional names)": data_access.config.CHEMBL_DB,
}
SPLITS = ("random", "drugcold", "targetcold", "temporal")
VALID_FUSION_VARIANTS = ("reproduction", "full")
VALID_STATES = ("ACTIVE_ONLY", "UNCERTAIN", "INACTIVE_ONLY")
VALID_TIERS = ("STRONG", "MODERATE", "WEAK", "NONE")


def _text(value: object) -> str:
    if value is None or (not isinstance(value, (list, dict)) and pd.isna(value)):
        return ""
    return str(value).strip()


def _float(value: object) -> float | None:
    if value is None or pd.isna(value):
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def _int(value: object) -> int | None:
    number = _float(value)
    return None if number is None else int(number)


def _int_or_zero(value: object) -> int:
    number = _int(value)
    return 0 if number is None else number


def _list(value: object) -> list[str]:
    if isinstance(value, list):
        return [_text(item) for item in value if _text(item)]
    text = _text(value)
    if not text:
        return []
    try:
        parsed = json.loads(text)
    except (TypeError, ValueError):
        try:
            parsed = ast.literal_eval(text)
        except (SyntaxError, ValueError):
            return [text]
    if isinstance(parsed, (list, tuple, set)):
        return [_text(item) for item in parsed if _text(item)]
    return [text]


def _release(evidence: dict | None = None) -> str:
    evidence = evidence if evidence is not None else week12_evidence()
    week = _text(evidence.get("reporting_week"))
    date = _text(evidence.get("reporting_date"))
    if week and date:
        return f"{week} / {date}"
    return week or "local"


def _notices() -> list[str]:
    return [
        "Model metrics are single-run local results; no external validation is claimed.",
        "Disease links are curated Open Targets associations, not causal probabilities.",
        "Compound links are measured Network 1 assay labels, not literature evidence.",
        "Human annotation remains in progress; no adaptive-retrieval benefit is claimed.",
        "Live predictions use the preserved Week 12 ChemBERTa + ESM-2 Fusion V1 checkpoint bundle with split-specific Platt calibration and conformal thresholds.",
        "The four row-capped split checkpoints are separate models, not an ensemble; results are research prioritisation signals, not proof of binding or efficacy.",
    ]


@lru_cache(maxsize=1)
def disease_index() -> pd.DataFrame:
    return data_access.load_disease_index()


@lru_cache(maxsize=1)
def network2_coverage() -> Network2Coverage | None:
    coverage = data_access.load_network2_coverage()
    return Network2Coverage(**coverage) if coverage else None


@lru_cache(maxsize=1)
def candidates_frame() -> pd.DataFrame:
    return data_access.load_candidates()


@lru_cache(maxsize=1)
def week12_evidence() -> dict:
    return data_access.load_week12_evidence()


def release_label() -> str:
    return _release()


def health() -> HealthData:
    artifacts: list[ArtifactStatus] = []
    for name, path in {**CORE_ARTIFACTS, **OPTIONAL_ARTIFACTS}.items():
        rows = data_access.parquet_rows(path) if path.suffix == ".parquet" else None
        artifacts.append(ArtifactStatus(name=name, present=path.exists(), rows=rows))
    core_ok = all(path.exists() for path in CORE_ARTIFACTS.values())
    return HealthData(
        status="ok" if core_ok else "degraded",
        service="trustdti-api",
        version=API_VERSION,
        release=release_label(),
        artifacts=artifacts,
    )


def overview() -> OverviewData:
    evidence = week12_evidence()
    if not evidence:
        raise HTTPException(
            status_code=503,
            detail={
                "code": "artifact_missing",
                "message": "Week 12 execution evidence is missing; overview metrics are unavailable.",
                "details": {"artifact": "week12_execution_evidence"},
            },
        )

    network1 = evidence.get("network1") or {}
    network2 = evidence.get("network2") or {}
    fusion = evidence.get("fusion_v1") or {}
    retrieval = evidence.get("retrieval_pilot") or {}
    annotations = retrieval.get("human_annotations") or {}
    split_data = fusion.get("splits") or {}
    coverage = fusion.get("empirical_coverage_percent") or {}

    metrics = [
        OverviewMetric(
            key="measured_edges",
            label="Measured DTI edges",
            value=_int(network1.get("rows")),
            note="Network 1",
            provenance="measured",
        ),
        OverviewMetric(
            key="compounds",
            label="Compounds",
            value=_int(network1.get("compounds")),
            note="Network 1",
            provenance="measured",
        ),
        OverviewMetric(
            key="proteins",
            label="Proteins",
            value=_int(network1.get("proteins")),
            note="Network 1",
            provenance="measured",
        ),
        OverviewMetric(
            key="curated_associations",
            label="Curated associations",
            value=_int(network2.get("overall_direct_rows")),
            note="Open Targets 26.09",
            provenance="curated",
        ),
        OverviewMetric(
            key="diseases",
            label="Diseases",
            value=_int(network2.get("disease_ids")),
            note="Open Targets 26.09",
            provenance="curated",
        ),
    ]

    splits = [
        SplitMetric(
            split=split,
            baseline_roc_auc=_float((split_data.get(split) or {}).get("baseline_roc_auc")),
            fusion_roc_auc=_float((split_data.get(split) or {}).get("fusion_roc_auc")),
            empirical_coverage_percent=_float(coverage.get(split)),
        )
        for split in SPLITS
    ]

    pilot = None
    if retrieval:
        pilot = RetrievalPilotSummary(
            candidate_count=_int_or_zero(retrieval.get("candidates", retrieval.get("candidate_count"))),
            budget_cap_per_candidate=_int_or_zero(
                retrieval.get("budget_cap_per_candidate")
            ),
            strategy_exposures=_int_or_zero(retrieval.get("strategy_exposures")),
            unique_candidate_publication_pairs=_int_or_zero(
                retrieval.get("unique_candidate_publication_pairs")
            ),
            support=_int_or_zero(annotations.get("SUPPORT")),
            contradict=_int_or_zero(annotations.get("CONTRADICT")),
            unknown=_int_or_zero(annotations.get("UNKNOWN")),
            adaptive_benefit_claim_supported=bool(
                retrieval.get("adaptive_benefit_claim_supported")
            ),
        )

    return OverviewData(
        reporting_week=_text(evidence.get("reporting_week")) or "Week 12",
        reporting_date=_text(evidence.get("reporting_date")) or None,
        metrics=metrics,
        splits=splits,
        retrieval=pilot,
        notices=_notices(),
    )


def search_diseases(query: str = "", limit: int = 20) -> DiseaseSearchData:
    index = disease_index()
    if index.empty:
        raise HTTPException(
            status_code=503,
            detail={
                "code": "artifact_missing",
                "message": "The disease index is unavailable; Network 2 is missing.",
                "details": {"artifact": "network2_overall_direct"},
            },
        )

    text = _text(query)
    if text:
        matches = data_access.search_diseases(index, text, limit=len(index))
    else:
        matches = index
    total = len(matches)
    rows = matches.head(limit)
    items = [
        DiseaseSummary(
            disease_id=_text(row.diseaseId),
            name=_text(row.disease_name) or _text(row.diseaseId),
            code=_text(row.disease_code),
            description=_text(row.disease_description)[:280],
        )
        for row in rows.itertuples(index=False)
    ]
    return DiseaseSearchData(query=text, total=total, count=len(items), items=items)


def disease_detail(
    disease_id: str,
    proteins: int = 6,
    compounds: int = 3,
    association_limit: int = 100,
) -> DiseaseDetailData:
    index = disease_index()
    if index.empty:
        raise HTTPException(
            status_code=503,
            detail={
                "code": "artifact_missing",
                "message": "The disease index is unavailable; Network 2 is missing.",
                "details": {"artifact": "network2_overall_direct"},
            },
        )

    matches = index.loc[index["diseaseId"].astype(str) == disease_id]
    if matches.empty:
        raise HTTPException(
            status_code=404,
            detail={
                "code": "disease_not_found",
                "message": f"No disease with identifier {disease_id!r} was found.",
                "details": {"disease_id": disease_id},
            },
        )
    row = matches.iloc[0]

    associations = data_access.load_disease_associations(disease_id)
    if associations.empty:
        return DiseaseDetailData(
            disease=DiseaseSummary(
                disease_id=_text(row["diseaseId"]),
                name=_text(row["disease_name"]) or _text(row["diseaseId"]),
                code=_text(row["disease_code"]),
                description=_text(row["disease_description"]),
            ),
            curated_proteins=0,
            association_rows=0,
            total_evidence_count=0,
            associations=[],
            association_total=0,
            proteins=[],
            coverage=network2_coverage(),
            notes=[
                "This disease has no rows in the overall-direct association table.",
                *_notices(),
            ],
        )

    scores = pd.to_numeric(associations["associationScore"], errors="coerce")
    evidence_counts = pd.to_numeric(associations["evidenceCount"], errors="coerce")
    max_score = scores.max()
    total_evidence = int(evidence_counts.fillna(0).sum())

    association_items = [
        AssociationItem(
            gene_symbol=_text(item.approved_gene_symbol),
            uniprot_accession=_text(item.uniprot_accession),
            target_id=_text(item.targetId),
            target_biotype=_text(item.target_biotype),
            association_score=_float(item.associationScore),
            evidence_count=_int(item.evidenceCount),
            current_novelty=_float(item.currentNovelty),
        )
        for item in associations.head(association_limit).itertuples(index=False)
    ]

    top = associations.head(proteins)
    accessions = [str(value) for value in top["uniprot_accession"].dropna().tolist()]
    edges = data_access.load_measured_edges(accessions)
    table = data_access.aggregate_compounds(edges)
    table = data_access.attach_compound_names(table)
    counts = (
        table.groupby("accession", dropna=False).size().to_dict() if not table.empty else {}
    )

    protein_items: list[ProteinCompounds] = []
    for protein in top.itertuples(index=False):
        accession = _text(protein.uniprot_accession)
        subset = table.loc[table["accession"].astype(str) == accession].head(compounds)
        protein_items.append(
            ProteinCompounds(
                gene_symbol=_text(protein.approved_gene_symbol),
                uniprot_accession=accession,
                association_score=_float(protein.associationScore),
                evidence_count=_int(protein.evidenceCount),
                compound_count=int(counts.get(accession, 0)),
                compounds=[
                    CompoundItem(
                        pik=_text(item.pik),
                        name=_text(item.compound_name),
                        display_name=_text(item.display_name) or _text(item.pik),
                        n_measurements=_int_or_zero(item.n_measurements),
                        n_active=_int_or_zero(item.n_active),
                        active_fraction=_float(item.active_fraction) or 0.0,
                        median_p=_float(item.median_p),
                        n_exact=_int_or_zero(item.n_exact),
                    )
                    for item in subset.itertuples(index=False)
                ],
            )
        )

    return DiseaseDetailData(
        disease=DiseaseSummary(
            disease_id=_text(row["diseaseId"]),
            name=_text(row["disease_name"]) or _text(row["diseaseId"]),
            code=_text(row["disease_code"]),
            description=_text(row["disease_description"]),
        ),
        curated_proteins=int(associations["uniprot_accession"].nunique()),
        association_rows=len(associations),
        max_association_score=_float(max_score),
        total_evidence_count=total_evidence,
        associations=association_items,
        association_total=len(associations),
        proteins=protein_items,
        coverage=network2_coverage(),
        notes=[
            "Association score is an Open Targets prioritisation signal, not a causal probability.",
            "A measured ACTIVE/INACTIVE label is an observed assay result, not a literature claim.",
            "The graph and tables are a bounded slice, not the complete disease network.",
            *_notices(),
        ],
    )


def _normalise_values(values: Iterable[str] | None, allowed: tuple[str, ...]) -> list[str]:
    output: list[str] = []
    for value in values or []:
        for part in str(value).split(","):
            item = part.strip().upper()
            if item:
                output.append(item)
    invalid = sorted(set(output) - set(allowed))
    if invalid:
        raise HTTPException(
            status_code=400,
            detail={
                "code": "invalid_filter",
                "message": "One or more filter values are not recognised.",
                "details": {"invalid": invalid, "allowed": list(allowed)},
            },
        )
    return sorted(set(output))


def candidate_list(
    states: Iterable[str] | None = None,
    tiers: Iterable[str] | None = None,
) -> CandidateListData:
    frame = candidates_frame()
    if frame.empty:
        raise HTTPException(
            status_code=503,
            detail={
                "code": "artifact_missing",
                "message": "The Week 10 candidate file is missing.",
                "details": {"artifact": "week10_candidates"},
            },
        )

    selected_states = _normalise_values(states, VALID_STATES)
    selected_tiers = _normalise_values(tiers, VALID_TIERS)
    filtered = frame
    if selected_states:
        filtered = filtered.loc[filtered["conformal_state"].isin(selected_states)]
    if selected_tiers:
        filtered = filtered.loc[filtered["anchor_tier"].isin(selected_tiers)]

    items = [
        CandidateItem(
            candidate_id=_text(row.candidate_id),
            pik=_text(row.pik),
            drug_name=_text(row.drug_name),
            drug_name_source=_text(row.drug_name_source),
            search_terms=_list(row.search_terms),
            chembl_id=_text(row.chembl_id),
            max_phase=_float(row.max_phase),
            name_match=_text(row.name_match),
            uniprot_accession=_text(row.uniprot_accession),
            target_id=_text(row.target_id),
            gene_symbol=_text(row.gene_symbol),
            target_biotype=_text(row.target_biotype),
            disease_id=_text(row.disease_id),
            disease_name=_text(row.disease_name),
            anchor_score=_float(row.anchor_score),
            evidence_count=_int(row.evidenceCount),
            current_novelty=_float(row.currentNovelty),
            anchor_tier=_text(row.anchor_tier),
            p_active=_float(row.p_active),
            conformal_set=_text(row.conformal_set),
            conformal_state=_text(row.conformal_state),
        )
        for row in filtered.itertuples(index=False)
    ]

    return CandidateListData(
        total=len(filtered),
        state_counts={
            str(key): int(value)
            for key, value in frame["conformal_state"].value_counts().items()
        },
        tier_counts={
            str(key): int(value)
            for key, value in frame["anchor_tier"].value_counts().items()
        },
        selected_states=selected_states,
        selected_tiers=selected_tiers,
        items=items,
        notes=[
            "The candidate table is label-blind; observed DTI labels and retrieval evidence labels are excluded.",
            "The probability and conformal state are artifact-backed classical-baseline outputs, not Fusion V1 predictions.",
            "A candidate is not evidence that a paper supports the pair.",
            *_notices(),
        ],
    )
def _safe_json(value: object) -> object:
    if isinstance(value, dict):
        return {str(k): _safe_json(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [_safe_json(v) for v in value]
    if isinstance(value, (str, int, float, bool)) or value is None:
        return value
    if isinstance(value, (pd.Timestamp, datetime)):
        return value.isoformat()
    if pd.isna(value):
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return str(value)


_POLICY_META = {
    "CONFIRM": ("teal", "Confident ACTIVE prediction with a strong disease anchor. Look for supporting mechanism."),
    "CONTEXTUALISE": ("teal", "Confident ACTIVE prediction with a moderate anchor. Establish disease context."),
    "INVESTIGATE": ("blue", "Confident ACTIVE prediction but weak or absent disease anchor. Investigate the mechanism."),
    "CHALLENGE": ("amber", "Uncertain prediction with a strong disease anchor. Seek counter-evidence first."),
    "CHALLENGE_CONTEXT": ("amber", "Uncertain prediction with a moderate anchor. Challenge it while retaining disease context."),
    "LOW_PRIORITY": ("neutral", "Uncertain prediction with weak or absent disease context. Spend little retrieval effort."),
    "STOP": ("red", "Confidently INACTIVE prediction set. Skip evidence retrieval for this pair."),
}


def _normalise_set(value: str) -> str:
    text = str(value).strip().upper().replace(" ", "")
    if text in {"ACTIVE|INACTIVE", "INACTIVE|ACTIVE", "UNCERTAIN"}:
        return "UNCERTAIN"
    if text not in {"ACTIVE", "INACTIVE", "EMPTY"}:
        raise HTTPException(
            status_code=422,
            detail={
                "code": "validation_error",
                "message": f"Unsupported conformal_set: {value}",
            },
        )
    return text


def _route_payload(conformal_set: str, anchor_tier: str) -> dict:
    set_norm = _normalise_set(conformal_set)
    if set_norm == "EMPTY":
        state = "UNCERTAIN"
        route = route_prediction_set("ACTIVE|INACTIVE", anchor_tier)
        policy = "LOW_PRIORITY"
        rationale = "Prediction set is empty at this alpha; abstain and keep retrieval low-priority."
    else:
        route = route_prediction_set(
            "ACTIVE|INACTIVE" if set_norm == "UNCERTAIN" else set_norm,
            anchor_tier,
        )
        state = route.conformal_state
        policy = route.policy
        rationale = route.rationale
    tone, summary = _POLICY_META[policy]
    return {
        "conformal_set": set_norm,
        "state": state,
        "anchor_tier": route.anchor_tier,
        "policy": policy,
        "rationale": rationale,
        "summary": summary,
        "tone": tone,
    }


def _router_matrix() -> list[dict]:
    rows = []
    for conformal_set in ("ACTIVE", "UNCERTAIN", "INACTIVE", "EMPTY"):
        for tier in VALID_TIERS:
            rows.append(_route_payload(conformal_set, tier))
    return rows


def router_policy() -> dict:
    return {
        "conformal_sets": [
            {
                "label": "ACTIVE",
                "meaning": "Only ACTIVE survives the class-conditional check; use as a prioritisation signal, not proof.",
            },
            {
                "label": "UNCERTAIN",
                "meaning": "Both classes remain possible; the pair is uncertain at the selected alpha.",
            },
            {
                "label": "INACTIVE",
                "meaning": "Only INACTIVE survives the class-conditional check; keep as a negative control candidate.",
            },
            {
                "label": "EMPTY",
                "meaning": "Neither class survives the check; abstain rather than forcing a label.",
            },
        ],
        "anchor_tiers": list(VALID_TIERS),
        "strategies": list(STRATEGIES),
        "intents": list(INTENTS),
        "matrix": _router_matrix(),
        "notes": [
            "Deterministic preview only. It is not a retriever, ranker, scheduler, or claim of benefit.",
            "Routing uses conformal state and anchor tier only; it never uses labels.",
        ],
    }


def router_simulate(conformal_set: str, anchor_tier: str, budget: int) -> dict:
    set_norm = _normalise_set(conformal_set)
    tier_norm = str(anchor_tier).strip().upper()
    if tier_norm not in VALID_TIERS:
        raise HTTPException(
            status_code=422,
            detail={
                "code": "validation_error",
                "message": f"Unsupported anchor_tier: {anchor_tier}",
            },
        )
    if budget < 0 or budget > 20:
        raise HTTPException(
            status_code=422,
            detail={
                "code": "validation_error",
                "message": "budget must be between 0 and 20.",
            },
        )
    payload = _route_payload(set_norm, tier_norm)
    strategy_set = (
        "EMPTY" if set_norm == "EMPTY"
        else "ACTIVE|INACTIVE" if set_norm == "UNCERTAIN"
        else set_norm
    )
    allocations = []
    for strategy in STRATEGIES:
        counts = allocate_intent_budget(strategy, strategy_set, tier_norm, budget)
        allocations.append(
            {
                "strategy": strategy,
                "label": strategy.replace("_", " ").title(),
                "total": int(sum(counts.values())),
                "counts": {k: int(v) for k, v in counts.items()},
            }
        )
    return {
        **payload,
        "budget": int(budget),
        "allocations": allocations,
        "notes": [
            "Deterministic local preview. No documents are fetched and no ranking is learned.",
            "Budget is capped to the pilot maximum of 5 per candidate in the recorded retrieval workflow.",
        ],
    }


def _strip_paths(obj: object) -> object:
    if isinstance(obj, dict):
        out = {}
        for k, v in obj.items():
            if k in {"output_paths", "model_artifact_gitignored", "path", "source_path"}:
                continue
            if isinstance(v, str) and (":\\" in v or v.startswith("/") or ":/" in v):
                continue
            out[str(k)] = _strip_paths(v)
        return out
    if isinstance(obj, list):
        return [_strip_paths(v) for v in obj]
    return _safe_json(obj)


def baseline_metrics(split: str) -> dict:
    split_norm = str(split).strip().lower()
    if split_norm not in SPLITS:
        raise HTTPException(status_code=422, detail={"code": "validation_error", "message": f"Unsupported split: {split}"})
    try:
        metrics = data_access.load_baseline_metrics(split_norm)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail={"code": "artifact_missing", "message": f"Baseline metrics for split {split_norm!r} are unavailable.", "details": {"split": split_norm}}) from exc
    return {"split": split_norm, "metrics": _strip_paths(metrics)}


def model_evidence() -> dict:
    evidence = week12_evidence()
    if not evidence:
        raise HTTPException(status_code=503, detail={"code": "artifact_missing", "message": "Week 12 execution evidence is missing.", "details": {"artifact": "week12_execution_evidence"}})
    fusion = evidence.get("fusion_v1") or {}
    retrieval = evidence.get("retrieval_pilot") or {}
    network1 = evidence.get("network1") or {}
    network2 = evidence.get("network2") or {}
    split_data = fusion.get("splits") or {}
    coverage = fusion.get("empirical_coverage_percent") or {}
    splits = [
        SplitMetric(
            split=split,
            baseline_roc_auc=_float((split_data.get(split) or {}).get("baseline_roc_auc")),
            fusion_roc_auc=_float((split_data.get(split) or {}).get("fusion_roc_auc")),
            empirical_coverage_percent=_float(coverage.get(split)),
        )
        for split in SPLITS
    ]
    pilot = None
    if retrieval:
        annotations = retrieval.get("human_annotations") or {}
        pilot = RetrievalPilotSummary(
            candidate_count=_int_or_zero(retrieval.get("candidates", retrieval.get("candidate_count"))),
            budget_cap_per_candidate=_int_or_zero(retrieval.get("budget_cap_per_candidate")),
            strategy_exposures=_int_or_zero(retrieval.get("strategy_exposures")),
            unique_candidate_publication_pairs=_int_or_zero(retrieval.get("unique_candidate_publication_pairs")),
            support=_int_or_zero(annotations.get("SUPPORT")),
            contradict=_int_or_zero(annotations.get("CONTRADICT")),
            unknown=_int_or_zero(annotations.get("UNKNOWN")),
            adaptive_benefit_claim_supported=bool(retrieval.get("adaptive_benefit_claim_supported")),
        )
    return {
        "reporting_week": _text(evidence.get("reporting_week")) or "Week 12",
        "reporting_date": _text(evidence.get("reporting_date")) or None,
        "splits": splits,
        "fusion": _strip_paths(fusion),
        "data_scale": {
            "network1_measured_pairs": _int(network1.get("rows")),
            "network1_compounds": _int(network1.get("compounds")),
            "network1_proteins": _int(network1.get("proteins")),
            "network2_overall_direct_associations": _int(network2.get("overall_direct_rows")),
            "network2_diseases": _int(network2.get("disease_ids")),
        },
        "retrieval": pilot,
        "baseline_splits": list(SPLITS),
        "notes": [
            "Fusion V1 metrics are from the preserved Week 12 row-capped pilot checkpoints; no full-dataset retraining result is substituted.",
            "The four split-specific models are separate checkpoints; they are not an ensemble.",
            "No external validation, clinical use, or biological binding claim is established.",
        ],
    }


def _fusion_artifact_dir():
    return data_access.config.ARTIFACT_ROOT / "models" / "fusion_v1"


def _fusion_variant(variant: str) -> str:
    variant_norm = str(variant or "reproduction").strip().lower()
    if variant_norm not in VALID_FUSION_VARIANTS:
        raise HTTPException(status_code=422, detail={"code": "validation_error", "message": f"Unsupported fusion variant: {variant}"})
    return variant_norm


def _load_fusion_json(name: str) -> dict:
    path = _fusion_artifact_dir() / name
    if not path.is_file():
        raise FileNotFoundError(str(path))
    return json.loads(path.read_text(encoding="utf-8"))


def _fusion_manifests() -> tuple[dict, dict, dict]:
    try:
        manifest = _load_fusion_json("artifact_manifest.json")
        summary = _load_fusion_json("training_summary.json")
        calibration = _load_fusion_json("calibration.json")
        scalers = _load_fusion_json("scalers.json")
    except (OSError, ValueError, FileNotFoundError) as exc:
        raise HTTPException(status_code=503, detail={
            "code": "artifact_missing",
            "message": "Week 12 Fusion V1 metadata is incomplete.",
            "details": {"error": str(exc)},
        }) from exc
    return manifest, summary, {"calibration": calibration, "scalers": scalers}


def _week12_split_summary(split: str, summary: dict, calibration: dict) -> dict:
    experiment = (summary.get("experiments") or {}).get(split, {})
    test = experiment.get("test_metrics_uncalibrated") or {}
    fusion_cal = ((calibration.get(split) or {}).get("Fusion") or {})
    calibrated = fusion_cal.get("calibrated_metrics") or {}
    conformal = fusion_cal.get("conformal") or {}
    return {
        "sample_counts": {
            "train": experiment.get("final_train_rows"),
            "calib": experiment.get("calibration_rows"),
            "test": experiment.get("test_rows"),
        },
        "accuracy": test.get("accuracy"),
        "balanced_accuracy": calibrated.get("Balanced_Accuracy", test.get("balanced_accuracy")),
        "roc_auc": calibrated.get("ROC_AUC", test.get("roc_auc")),
        "average_precision": calibrated.get("Average_Precision", test.get("average_precision")),
        "brier_score": calibrated.get("Brier", test.get("brier_score")),
        "ece_15_bins": calibrated.get("ECE_15", test.get("ece_15_bins")),
        "empirical_coverage_percent": 100.0 * float(conformal.get("coverage", 0.0)),
        "active_coverage_percent": 100.0 * float(conformal.get("active_coverage", 0.0)),
        "inactive_coverage_percent": 100.0 * float(conformal.get("inactive_coverage", 0.0)),
        "mean_prediction_set_size": conformal.get("mean_set_size"),
        "empty_set_count": conformal.get("empty_sets"),
        "two_class_set_count": conformal.get("two_class_sets"),
        "model_file": experiment.get("model_file"),
    }


def _full_fusion_artifact_dir():
    return data_access.config.ARTIFACT_ROOT / "models" / "fusion_v1_full"


@lru_cache(maxsize=1)
def _full_fusion_encoder():
    from src.model.fusion_v1_full import FusionV1FullEncoder

    requested = os.getenv("TRUSTDTI_FUSION_DEVICE", "auto").strip().lower()
    device = None if requested in {"", "auto"} else requested
    return FusionV1FullEncoder(device=device)


@lru_cache(maxsize=4)
def _cached_full_fusion_scorer(split: str):
    from src.model.fusion_v1_full import FusionV1FullScorer

    requested = os.getenv("TRUSTDTI_FUSION_DEVICE", "auto").strip().lower()
    device = None if requested in {"", "auto"} else requested
    return FusionV1FullScorer(
        split=split,
        artifact_dir=_full_fusion_artifact_dir(),
        device=device,
        encoder=_full_fusion_encoder(),
    )


def _full_fusion_status() -> dict:
    from src.model.fusion_v1_full import SPLITS, artifact_status

    artifact_dir = _full_fusion_artifact_dir()
    status = artifact_status(artifact_dir)
    manifest = status.manifest or {}
    split_summary: dict[str, dict] = {}
    if status.available:
        for split in SPLITS:
            paths = {
                "metrics": artifact_dir / f"metrics_{split}.json",
                "calibration": artifact_dir / f"calibration_{split}.json",
            }
            try:
                metrics = _safe_json(json.loads(paths["metrics"].read_text(encoding="utf-8")))
                calibration = json.loads(paths["calibration"].read_text(encoding="utf-8"))
            except (OSError, ValueError, json.JSONDecodeError):
                status = type(status)(
                    available=False,
                    missing=tuple(sorted(set(status.missing) | {f"{split} metrics/calibration JSON invalid"})),
                    manifest=status.manifest,
                )
                split_summary = {}
                break
            test = metrics.get("test_metrics") or {}
            counts = metrics.get("sample_counts") or {}
            conformal = metrics.get("conformal") or {}
            marginal = conformal.get("marginal") or {}
            mondrian = conformal.get("mondrian") or {}
            training = metrics.get("training") or {}
            split_summary[split] = {
                "sample_counts": counts,
                "accuracy": _float(test.get("accuracy")),
                "balanced_accuracy": _float(test.get("balanced_accuracy")),
                "roc_auc": _float(test.get("roc_auc")),
                "average_precision": _float(test.get("average_precision")),
                "brier_score": _float(test.get("brier_score")),
                "log_loss": _float(test.get("log_loss")),
                "temperature": _float(calibration.get("temperature")),
                "marginal_coverage_percent": _float(marginal.get("empirical_coverage_percent")),
                "empirical_coverage_percent": _float(mondrian.get("empirical_coverage_percent")),
                "active_coverage_percent": _float(mondrian.get("active_coverage_percent")),
                "inactive_coverage_percent": _float(mondrian.get("inactive_coverage_percent")),
                "mean_prediction_set_size": _float(mondrian.get("mean_prediction_set_size")),
                "empty_set_count": _int(mondrian.get("empty_set_count")),
                "selected_epochs": _int(training.get("best_epoch")),
            }

    seed_variance = None
    seed_variance_path = artifact_dir / "seed_variance.json"
    if seed_variance_path.is_file():
        try:
            seed_data = json.loads(seed_variance_path.read_text(encoding="utf-8"))
            experiment = seed_data.get("experiment_a_full_dataset") or {}
            summary = experiment.get("summary") or {}
            seed_variance = {
                "n_seeds": _int(experiment.get("n_seeds")),
                "seeds": experiment.get("seeds") or [],
                "note": _text(seed_data.get("note")),
                "summary": summary,
                "targetcold_audit": seed_data.get("targetcold_audit") or {},
                "targetcold_disjoint_val_check": seed_data.get("targetcold_disjoint_val_check") or {},
            }
        except (OSError, ValueError, json.JSONDecodeError):
            seed_variance = {"warning": "Seed-variance report JSON is invalid."}

    notes = [
        "Full-cohort seed-42 Fusion V1.1 checkpoint; separate from the preserved Week 12 row-capped pilot.",
        "Four split-specific heads, scalers and calibration artifacts are independent models, not an ensemble.",
        "Metrics are local held-out results and are not external validation.",
        "Temporal Mondrian coverage is materially below the nominal 90% target; temporal conformal sets should not be presented as reliable 90% sets without recalibration.",
        "The target-cold test contains 347 unique unseen proteins. The accompanying diagnostic protein-disjoint validation is much lower than the in-distribution validation score; target-cold generalisation needs cautious interpretation.",
    ]
    return {
        "available": bool(status.available),
        "variant": "full",
        "missing": list(status.missing),
        "model_id": manifest.get("model_id") if status.available else None,
        "artifact_version": manifest.get("artifact_version") if status.available else None,
        "created_utc": manifest.get("created_utc") if status.available else None,
        "description": (
            "Full eligible Network 1 cohort: separate frozen ChemBERTa + ESM-2 "
            "encoders and a 704→256→2 Fusion MLP, with per-split StandardScaler, "
            "temperature scaling and Mondrian conformal calibration."
            if status.available else
            "The full-scale Fusion V1.1 artifact package has not yet been imported into the local artifact workspace."
        ),
        "not_the_original_week12_checkpoint": True,
        "alpha": _float(manifest.get("alpha")),
        "seed": _int(manifest.get("seed")),
        "sample_caps": manifest.get("sample_caps") or {},
        "encoders": {
            "compound": (manifest.get("encoders") or {}).get("compound"),
            "protein": (manifest.get("encoders") or {}).get("protein"),
            "compound_dim": (manifest.get("encoders") or {}).get("compound_dim"),
            "protein_dim": (manifest.get("encoders") or {}).get("protein_dim"),
        },
        "architecture": {
            "input_dim": manifest.get("input_dim"),
            "hidden_dim": manifest.get("hidden_dim"),
            "dropout": manifest.get("dropout"),
        },
        "splits": list(SPLITS),
        "splits_summary": split_summary,
        "seed_variance": seed_variance,
        "notes": notes,
    }


def _full_fusion_metrics(split: str) -> dict:
    from src.model.fusion_v1_full import SPLITS

    split_norm = str(split).strip().lower()
    if split_norm not in SPLITS:
        raise HTTPException(
            status_code=422,
            detail={"code": "validation_error", "message": f"Unsupported split: {split}"},
        )
    artifact_dir = _full_fusion_artifact_dir()
    paths = {
        "metrics": artifact_dir / f"metrics_{split_norm}.json",
        "calibration": artifact_dir / f"calibration_{split_norm}.json",
    }
    try:
        metrics = json.loads(paths["metrics"].read_text(encoding="utf-8"))
        calibration = json.loads(paths["calibration"].read_text(encoding="utf-8"))
    except (OSError, ValueError, json.JSONDecodeError) as exc:
        raise HTTPException(
            status_code=503,
            detail={
                "code": "artifact_missing",
                "message": f"Full-scale Fusion V1.1 metrics for {split_norm} are unavailable.",
                "details": {"split": split_norm, "error": str(exc)},
            },
        ) from exc

    test = metrics.get("test_metrics") or {}
    conformal = metrics.get("conformal") or {}
    marginal = conformal.get("marginal") or {}
    mondrian = conformal.get("mondrian") or {}
    training = metrics.get("training") or {}
    counts = metrics.get("sample_counts") or {}
    return {
        "split": split_norm,
        "metrics": {
            "model_id": metrics.get("model_id", "fusion-v1-full-20261204T184537Z"),
            "model_family": "ChemBERTa + ESM-2 + two-class Fusion MLP",
            "test_metrics": {
                "n_test": _int(test.get("n_test")),
                "active_count": _int(test.get("active_count")),
                "inactive_count": _int(test.get("inactive_count")),
                "accuracy": _float(test.get("accuracy")),
                "balanced_accuracy": _float(test.get("balanced_accuracy")),
                "precision": _float(test.get("precision")),
                "recall": _float(test.get("recall")),
                "f1": _float(test.get("f1")),
                "roc_auc": _float(test.get("roc_auc")),
                "average_precision": _float(test.get("average_precision")),
                "brier_score": _float(test.get("brier_score")),
                "log_loss": _float(test.get("log_loss")),
                "confusion_matrix_labels_inactive_active": test.get("confusion_matrix_labels_inactive_active"),
            },
            "conformal": {
                "marginal": {
                    "empirical_coverage_percent": _float(marginal.get("empirical_coverage_percent")),
                    "mean_prediction_set_size": _float(marginal.get("mean_prediction_set_size")),
                    "empty_set_count": _int(marginal.get("empty_set_count")),
                    "two_class_set_count": _int(marginal.get("two_label_set_count")),
                },
                "classwise_empirical": {
                    "active_coverage_percent": _float(mondrian.get("active_coverage_percent")),
                    "inactive_coverage_percent": _float(mondrian.get("inactive_coverage_percent")),
                    "empirical_coverage_percent": _float(mondrian.get("empirical_coverage_percent")),
                },
                "mondrian": {
                    "mean_prediction_set_size": _float(mondrian.get("mean_prediction_set_size")),
                    "empty_set_count": _int(mondrian.get("empty_set_count")),
                    "quantiles": calibration.get("mondrian", {}).get("quantiles"),
                },
            },
            "training": {
                "train_rows": _int(counts.get("train")),
                "calibration_rows": _int(counts.get("calib")),
                "test_rows": _int(counts.get("test")),
                "selected_epochs": _int(training.get("best_epoch")),
                "epochs_ran": _int(training.get("epochs_ran")),
            },
            "calibration": {
                "method": "Temperature scaling + Mondrian conformal prediction",
                "alpha": _float(calibration.get("alpha")),
                "temperature": _float(calibration.get("temperature")),
                "marginal_quantile": _float((calibration.get("marginal") or {}).get("quantile")),
                "class_conditional_quantiles": (calibration.get("mondrian") or {}).get("quantiles"),
            },
            "provenance_notes": [
                "Full-scale seed-42 model trained on the complete eligible train partition for this split; calibration and test partitions were kept separate.",
                "This is a local reproduction, not the original Week 12 checkpoint and not external validation.",
                "The model uses temperature scaling and Mondrian (class-conditional) conformal prediction, not Platt scaling.",
                "Temporal conformal coverage is materially below nominal 90%; do not interpret temporal sets as reliable 90% sets.",
            ],
        },
    }


def _full_fusion_score(
    split: str,
    smiles: str,
    sequence: str,
    candidate_id: str | None = None,
    pair_label: str | None = None,
) -> dict:
    from src.model.fusion_v1_full import COMPOUND_DIM, MODEL_ID, PROTEIN_DIM

    split_norm = str(split).strip().lower()
    if split_norm not in SPLITS:
        raise HTTPException(status_code=422, detail={"code": "validation_error", "message": f"Unsupported split: {split}"})
    try:
        result = _cached_full_fusion_scorer(split_norm).score(smiles, sequence)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail={"code": "validation_error", "message": str(exc)}) from exc
    except (FileNotFoundError, ImportError, RuntimeError) as exc:
        raise HTTPException(
            status_code=503,
            detail={"code": "full_fusion_dependency_or_artifact_missing", "message": str(exc)},
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail={"code": "full_fusion_scoring_failed", "message": "Full-scale Fusion V1.1 scoring failed.", "details": {"error": str(exc)}},
        ) from exc

    return {
        "split": split_norm,
        "variant": "full",
        "model_id": result["model_id"],
        "model_family": "ChemBERTa + ESM-2 + two-class Fusion MLP",
        "model_seed": result.get("model_seed"),
        "smiles": result["smiles"],
        "sequence_length": result["sequence_length"],
        "p_active_raw": None,
        "p_active": result["p_active"],
        "p_inactive": result["p_inactive"],
        "predicted_label": result["predicted_label"],
        "conformal_set": result["conformal_set"],
        "conformal_set_text": result["conformal_set_text"],
        "conformal_set_size": len(result["conformal_set"]),
        "marginal_conformal_set": result["marginal_conformal_set"],
        "marginal_conformal_set_text": result["marginal_conformal_set_text"],
        "calibration_alpha": result["calibration_alpha"],
        "calibration_quantile": None,
        "platt_slope": None,
        "platt_intercept": None,
        "temperature": result["temperature"],
        "calibration_method": "Temperature scaling + Mondrian conformal prediction",
        "raw_logit": None,
        "raw_logits": result["raw_logits"],
        "feature_count": COMPOUND_DIM + PROTEIN_DIM,
        "compound_embedding_dimension": COMPOUND_DIM,
        "protein_embedding_dimension": PROTEIN_DIM,
        "compound_encoder": "DeepChem/ChemBERTa-77M-MLM",
        "protein_encoder": "facebook/esm2_t6_8M_UR50D",
        "accession": None,
        "device": result["device"],
        "candidate_id": candidate_id,
        "pair_label": pair_label,
        "notes": [
            f"Full-scale seed-42 Fusion V1.1 model ({MODEL_ID}), not the Week 12 pilot.",
            "Temperature scaling and Mondrian class-conditional conformal calibration are used; Platt parameters are not applicable.",
            "The model is a research prioritisation signal, not evidence of binding, efficacy, safety, or causality.",
        ],
    }


def fusion_status(variant: str = "reproduction") -> dict:
    variant_norm = _fusion_variant(variant)
    if variant_norm == "full":
        return _full_fusion_status()
    if variant_norm == "full_unavailable_legacy":
        return {
            "available": False,
            "variant": "full",
            "missing": ["No full-dataset Fusion V1 checkpoint bundle is included in the preserved Week 12 artifacts."],
            "model_id": None,
            "artifact_version": None,
            "created_utc": None,
            "description": "Full-dataset Fusion V1 inference is not available in this workspace.",
            "not_the_original_week12_checkpoint": None,
            "alpha": None,
            "sample_caps": {},
            "encoders": {},
            "splits": [],
            "splits_summary": {},
            "notes": ["The application will not substitute another model or invent full-dataset results."],
        }

    artifact_dir = _fusion_artifact_dir()
    required = [
        "artifact_manifest.json", "training_summary.json", "scalers.json", "calibration.json",
        *[f"trustdti_fusion_{split}.pt" for split in SPLITS],
    ]
    missing = [name for name in required if not (artifact_dir / name).is_file()]
    try:
        manifest, summary, extra = _fusion_manifests()
        calibration = extra["calibration"]
    except HTTPException:
        manifest, summary, calibration = {}, {}, {}
    experiments = summary.get("experiments") or {}
    split_summary = {split: _week12_split_summary(split, summary, calibration) for split in SPLITS if split in experiments}
    encoders = manifest.get("encoders") or {}
    return {
        "available": not missing,
        "variant": "reproduction",
        "missing": missing,
        "model_id": "trustdti-v1-chemberta-esm2-week12",
        "artifact_version": "week12-fusion-v1-2026-11-25",
        "created_utc": manifest.get("created_utc_date"),
        "description": "Preserved Week 12 ChemBERTa + ESM-2 fusion MLP, trained on row-capped pilot samples with split-specific Platt calibration and conformal thresholds.",
        "not_the_original_week12_checkpoint": False,
        "alpha": 0.1,
        "sample_caps": {
            "train": max([int((experiments.get(s) or {}).get("final_train_rows", 0)) for s in SPLITS] or [0]),
            "calib": max([int((experiments.get(s) or {}).get("calibration_rows", 0)) for s in SPLITS] or [0]),
            "test": max([int((experiments.get(s) or {}).get("test_rows", 0)) for s in SPLITS] or [0]),
        },
        "encoders": {
            "compound": (encoders.get("compound") or {}).get("model_id"),
            "protein": (encoders.get("protein") or {}).get("model_id"),
        },
        "splits": list(SPLITS),
        "splits_summary": split_summary,
        "notes": [
            "These are the preserved Week 12 split-specific checkpoints; they are not an ensemble.",
            "Metrics are row-capped, single-run pilot results without external validation.",
            "Temporal calibration is weak; temporal inactive-class coverage was approximately 68.0% on its evaluated test sample.",
        ],
    }


def fusion_metrics(split: str, variant: str = "reproduction") -> dict:
    variant_norm = _fusion_variant(variant)
    if variant_norm == "full":
        return _full_fusion_metrics(split)
    split_norm = str(split).strip().lower()
    if split_norm not in SPLITS:
        raise HTTPException(status_code=422, detail={"code": "validation_error", "message": f"Unsupported split: {split}"})
    if variant_norm == "full":
        raise HTTPException(status_code=503, detail={"code": "artifact_missing", "message": "Full-dataset Fusion V1 metrics are not available."})
    manifest, summary, extra = _fusion_manifests()
    experiment = (summary.get("experiments") or {}).get(split_norm)
    fusion_cal = ((extra["calibration"].get(split_norm) or {}).get("Fusion") or {})
    if not experiment or not fusion_cal:
        raise HTTPException(status_code=503, detail={"code": "artifact_missing", "message": f"Fusion V1 metrics for {split_norm} are unavailable."})
    test = experiment.get("test_metrics_uncalibrated") or {}
    calibrated = fusion_cal.get("calibrated_metrics") or {}
    conformal = fusion_cal.get("conformal") or {}
    metrics = {
        "model_id": "trustdti-v1-chemberta-esm2-week12",
        "split": split_norm,
        "test_metrics": {
            "n_test": experiment.get("test_rows"),
            "accuracy": test.get("accuracy"),
            "balanced_accuracy": calibrated.get("Balanced_Accuracy", test.get("balanced_accuracy")),
            "precision": test.get("precision"),
            "recall": test.get("recall"),
            "f1": test.get("f1"),
            "roc_auc": calibrated.get("ROC_AUC", test.get("roc_auc")),
            "average_precision": calibrated.get("Average_Precision", test.get("average_precision")),
            "brier_score": calibrated.get("Brier", test.get("brier_score")),
            "ece_15_bins": calibrated.get("ECE_15", test.get("ece_15_bins")),
        },
        "conformal": {
            "marginal": {
                "empirical_coverage_percent": 100.0 * float(conformal.get("coverage", 0.0)),
                "mean_prediction_set_size": conformal.get("mean_set_size"),
                "empty_set_count": conformal.get("empty_sets"),
                "two_class_set_count": conformal.get("two_class_sets"),
            },
            "classwise_empirical": {
                "active_coverage_percent": 100.0 * float(conformal.get("active_coverage", 0.0)),
                "inactive_coverage_percent": 100.0 * float(conformal.get("inactive_coverage", 0.0)),
            },
        },
        "training": {
            "train_rows": experiment.get("final_train_rows"),
            "calibration_rows": experiment.get("calibration_rows"),
            "test_rows": experiment.get("test_rows"),
            "selected_epochs": experiment.get("selected_epochs"),
            "inner_validation_method": experiment.get("inner_validation_method"),
        },
        "calibration": {
            "method": "Platt scaling",
            "alpha": 0.1,
            "platt_slope": fusion_cal.get("platt_slope"),
            "platt_intercept": fusion_cal.get("platt_intercept"),
            "conformal_threshold": conformal.get("threshold"),
        },
        "provenance_notes": [
            "Stored metrics are from row-capped Week 12 test samples.",
            "Accuracy is reported from the stored uncalibrated test summary; ranking and probability metrics use the saved calibrated results where available.",
            "Empirical conformal coverage is not a guarantee under distribution shift or pair dependence.",
        ],
    }
    return {"split": split_norm, "metrics": _strip_paths(metrics)}


@lru_cache(maxsize=4)
def _cached_scorer(split: str):
    from src.model.fusion_predictor import FusionDTIPredictor
    return FusionDTIPredictor(
        artifact_dir=_fusion_artifact_dir(),
        split=split,
        device=os.getenv("TRUSTDTI_FUSION_DEVICE", "auto"),
        protein_sequences_path=data_access.SEQUENCES,
    )


def fusion_score(
    split: str,
    smiles: str,
    sequence: str,
    candidate_id: str | None = None,
    pair_label: str | None = None,
    variant: str = "reproduction",
) -> dict:
    variant_norm = _fusion_variant(variant)
    split_norm = str(split).strip().lower()
    if split_norm not in SPLITS:
        raise HTTPException(status_code=422, detail={"code": "validation_error", "message": f"Unsupported split: {split}"})
    if variant_norm == "full":
        return _full_fusion_score(split_norm, smiles, sequence, candidate_id, pair_label)
    try:
        predictor = _cached_scorer(split_norm)
        result = predictor.predict(smiles=smiles, protein_sequence=sequence, split=split_norm)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail={"code": "validation_error", "message": str(exc)}) from exc
    except (FileNotFoundError, ImportError) as exc:
        raise HTTPException(status_code=503, detail={"code": "dependency_or_artifact_missing", "message": str(exc)}) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail={"code": "scoring_failed", "message": "Fusion V1 scoring failed.", "details": {"error": str(exc)}}) from exc
    return {
        "split": split_norm,
        "variant": "reproduction",
        "model_id": "trustdti-v1-chemberta-esm2-week12",
        "model_family": result.get("model_family"),
        "model_seed": result.get("model_seed"),
        "smiles": smiles.strip(),
        "sequence_length": result.get("protein_sequence_length", len("".join(sequence.split()))),
        "p_active_raw": result.get("probability_active_raw"),
        "p_active": result.get("probability_active"),
        "p_inactive": result.get("probability_inactive"),
        "predicted_label": result.get("predicted_label"),
        "conformal_set": result.get("conformal_set", []),
        "conformal_set_text": result.get("conformal_set_text", "EMPTY"),
        "conformal_set_size": result.get("conformal_set_size"),
        "calibration_alpha": result.get("calibration_alpha", 0.1),
        "calibration_quantile": result.get("calibration_quantile"),
        "platt_slope": result.get("platt_slope"),
        "platt_intercept": result.get("platt_intercept"),
        "raw_logit": result.get("raw_logit"),
        "feature_count": result.get("feature_count", 704),
        "compound_embedding_dimension": result.get("compound_embedding_dimension", 384),
        "protein_embedding_dimension": result.get("protein_embedding_dimension", 320),
        "compound_encoder": result.get("compound_encoder"),
        "protein_encoder": result.get("protein_encoder"),
        "accession": result.get("accession"),
        "device": result.get("device"),
        "candidate_id": candidate_id,
        "pair_label": pair_label,
        "notes": list(result.get("warnings", [])) + [
            "This is the preserved Week 12 split-specific Fusion V1 model; the four split checkpoints are not an ensemble.",
            "This output is a research prioritisation signal, not evidence of binding, efficacy, safety, or causality.",
        ],
    }


def _candidate_lookup() -> dict[str, dict]:
    frame = candidates_frame()
    if frame.empty:
        return {}
    out = {}
    for row in frame.itertuples(index=False):
        out[_text(row.candidate_id)] = {k: getattr(row, k) for k in frame.columns}
    return out


def fusion_score_candidate(split: str, candidate_id: str, variant: str = "reproduction") -> dict:
    lookup = _candidate_lookup()
    item = lookup.get(candidate_id)
    if not item:
        raise HTTPException(status_code=404, detail={"code": "candidate_not_found", "message": f"No candidate with id {candidate_id!r} was found.", "details": {"candidate_id": candidate_id}})
    pik = _text(item.get("pik"))
    accession = _text(item.get("uniprot_accession"))
    smiles = data_access.load_compound_smiles(pik) if pik else None
    sequence = data_access.load_protein_sequence(accession) if accession else None
    if not smiles or not sequence:
        raise HTTPException(
            status_code=503,
            detail={
                "code": "candidate_inputs_missing",
                "message": "SMILES/protein sequence for this candidate are not available in local artifacts; scoring is unavailable.",
                "details": {"candidate_id": candidate_id, "has_smiles": bool(smiles), "has_sequence": bool(sequence)},
            },
        )
    label = f"{_text(item.get('drug_name')) or pik} / {_text(item.get('gene_symbol')) or accession}"
    return fusion_score(split, smiles, sequence, candidate_id=candidate_id, pair_label=label, variant=variant)

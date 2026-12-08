"""Typed response contracts for the local TrustDTI API.

The models mirror what the frontend needs to render. They deliberately expose
display-ready values and explicit nulls, never absolute paths, raw tensors or
sealed annotation files.
"""

from __future__ import annotations

from datetime import datetime
from typing import Any, Generic, Literal, TypeVar

from pydantic import BaseModel, Field

T = TypeVar("T")
Provenance = Literal["measured", "curated", "predicted"]


class ApiMeta(BaseModel):
    release: str
    generated_at: datetime
    source: str
    request_id: str | None = None


class Envelope(BaseModel, Generic[T]):
    data: T
    meta: ApiMeta
    warnings: list[str] = Field(default_factory=list)


class ApiErrorBody(BaseModel):
    code: str
    message: str
    details: dict[str, Any] | None = None


class ErrorEnvelope(BaseModel):
    error: ApiErrorBody
    meta: ApiMeta


class ArtifactStatus(BaseModel):
    name: str
    present: bool
    rows: int | None = None


class HealthData(BaseModel):
    status: Literal["ok", "degraded"]
    service: str
    version: str
    release: str
    artifacts: list[ArtifactStatus]


class OverviewMetric(BaseModel):
    key: str
    label: str
    value: int | float | None
    note: str | None = None
    provenance: Provenance


class SplitMetric(BaseModel):
    split: str
    baseline_roc_auc: float | None = None
    fusion_roc_auc: float | None = None
    empirical_coverage_percent: float | None = None


class RetrievalPilotSummary(BaseModel):
    candidate_count: int
    budget_cap_per_candidate: int
    strategy_exposures: int
    unique_candidate_publication_pairs: int
    support: int
    contradict: int
    unknown: int
    adaptive_benefit_claim_supported: bool


class OverviewData(BaseModel):
    reporting_week: str
    reporting_date: str | None = None
    metrics: list[OverviewMetric]
    splits: list[SplitMetric]
    retrieval: RetrievalPilotSummary | None = None
    notices: list[str] = Field(default_factory=list)


class DiseaseSummary(BaseModel):
    disease_id: str
    name: str
    code: str = ""
    description: str = ""


class DiseaseSearchData(BaseModel):
    query: str
    total: int
    count: int
    items: list[DiseaseSummary]


class AssociationItem(BaseModel):
    gene_symbol: str
    uniprot_accession: str
    target_id: str
    target_biotype: str
    association_score: float | None = None
    evidence_count: int | None = None
    current_novelty: float | None = None


class CompoundItem(BaseModel):
    pik: str
    name: str = ""
    display_name: str
    n_measurements: int
    n_active: int
    active_fraction: float
    median_p: float | None = None
    n_exact: int


class ProteinCompounds(BaseModel):
    gene_symbol: str
    uniprot_accession: str
    association_score: float | None = None
    evidence_count: int | None = None
    compound_count: int
    compounds: list[CompoundItem] = Field(default_factory=list)


class Network2Coverage(BaseModel):
    release: str
    input_proteins: int
    mapped_proteins: int
    review_proteins: int
    one_to_one_proteins: int
    one_to_many_total: int
    one_to_many_resolved: int
    one_to_many_unresolved: int
    no_ensembl_mapping: int
    no_open_targets_target: int
    diseases: int
    target_disease_pairs: int


class DiseaseDetailData(BaseModel):
    disease: DiseaseSummary
    curated_proteins: int
    association_rows: int
    max_association_score: float | None = None
    total_evidence_count: int
    associations: list[AssociationItem]
    association_total: int
    proteins: list[ProteinCompounds]
    coverage: Network2Coverage | None = None
    notes: list[str] = Field(default_factory=list)


class CandidateItem(BaseModel):
    candidate_id: str
    pik: str
    drug_name: str
    drug_name_source: str
    search_terms: list[str]
    chembl_id: str
    max_phase: float | None = None
    name_match: str
    uniprot_accession: str
    target_id: str
    gene_symbol: str
    target_biotype: str
    disease_id: str
    disease_name: str
    anchor_score: float | None = None
    evidence_count: int | None = None
    current_novelty: float | None = None
    anchor_tier: str
    p_active: float | None = None
    conformal_set: str
    conformal_state: str


class CandidateListData(BaseModel):
    total: int
    label_blind: bool = True
    state_counts: dict[str, int] = Field(default_factory=dict)
    tier_counts: dict[str, int] = Field(default_factory=dict)
    selected_states: list[str] = Field(default_factory=list)
    selected_tiers: list[str] = Field(default_factory=list)
    items: list[CandidateItem]

    # Local UI convenience, not a scientific claim.
    notes: list[str] = Field(default_factory=list)

class RouterPolicyCell(BaseModel):
    conformal_set: str
    state: str
    anchor_tier: str
    policy: str
    rationale: str
    summary: str
    tone: str


class RouterPolicyData(BaseModel):
    conformal_sets: list[dict[str, str]]
    anchor_tiers: list[str]
    strategies: list[str]
    intents: list[str]
    matrix: list[RouterPolicyCell]
    notes: list[str] = Field(default_factory=list)


class StrategyAllocation(BaseModel):
    strategy: str
    label: str
    total: int
    counts: dict[str, int]


class RouterSimulationData(BaseModel):
    conformal_set: str
    state: str
    anchor_tier: str
    policy: str
    rationale: str
    summary: str
    tone: str
    budget: int
    allocations: list[StrategyAllocation]
    notes: list[str] = Field(default_factory=list)


class BaselineMetricsData(BaseModel):
    split: str
    metrics: dict[str, Any]


class ModelEvidenceData(BaseModel):
    reporting_week: str
    reporting_date: str | None = None
    splits: list[SplitMetric]
    fusion: dict[str, Any]
    data_scale: dict[str, int | None] = Field(default_factory=dict)
    retrieval: RetrievalPilotSummary | None = None
    baseline_splits: list[str]
    notes: list[str] = Field(default_factory=list)


class FusionStatusData(BaseModel):
    available: bool
    variant: str = "reproduction"
    missing: list[str] = Field(default_factory=list)
    model_id: str | None = None
    artifact_version: str | None = None
    created_utc: str | None = None
    description: str | None = None
    not_the_original_week12_checkpoint: bool | None = None
    alpha: float | None = None
    sample_caps: dict[str, int | None] = Field(default_factory=dict)
    seed: int | None = None
    encoders: dict[str, Any] = Field(default_factory=dict)
    architecture: dict[str, Any] = Field(default_factory=dict)
    splits: list[str] = Field(default_factory=list)
    splits_summary: dict[str, Any] = Field(default_factory=dict)
    seed_variance: dict[str, Any] | None = None
    notes: list[str] = Field(default_factory=list)


class FusionMetricsData(BaseModel):
    split: str
    metrics: dict[str, Any]


class FusionScoreRequest(BaseModel):
    split: Literal["random", "drugcold", "targetcold", "temporal"] = "targetcold"
    variant: Literal["reproduction", "full"] = "reproduction"
    smiles: str = Field(min_length=1, max_length=4096)
    sequence: str = Field(min_length=1, max_length=20000)


class FusionScoreCandidateRequest(BaseModel):
    split: Literal["random", "drugcold", "targetcold", "temporal"] = "targetcold"
    variant: Literal["reproduction", "full"] = "reproduction"
    candidate_id: str = Field(min_length=1, max_length=64)


class FusionScoreData(BaseModel):
    split: str
    variant: str = "reproduction"
    model_id: str
    model_family: str
    model_seed: int | None = None
    smiles: str
    sequence_length: int
    p_active_raw: float | None = None
    p_active: float
    p_inactive: float
    predicted_label: str
    conformal_set: list[str]
    conformal_set_text: str
    conformal_set_size: int
    marginal_conformal_set: list[str] | None = None
    marginal_conformal_set_text: str | None = None
    marginal_quantile: float | None = None
    class_conditional_quantiles: list[float] | None = None
    calibration_alpha: float
    calibration_quantile: float | None = None
    calibration_method: str = "Platt scaling"
    temperature: float | None = None
    platt_slope: float | None = None
    platt_intercept: float | None = None
    raw_logits: list[float] | None = None
    raw_logit: float | None = None
    feature_count: int
    compound_embedding_dimension: int
    protein_embedding_dimension: int
    compound_encoder: str
    protein_encoder: str
    accession: str | None = None
    device: str | None = None
    candidate_id: str | None = None
    pair_label: str | None = None
    notes: list[str] = Field(default_factory=list)


class EvidenceAnnotationRequest(BaseModel):
    record_id: str = Field(min_length=1, max_length=128)
    direction_label: Literal["SUPPORT", "CONTRADICT", "UNKNOWN"]
    reviewer_note: str = Field(default="", max_length=2000)

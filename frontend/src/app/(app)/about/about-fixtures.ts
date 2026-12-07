import type {
  ApiMeta,
  FusionStatusData,
  HealthData,
  OverviewData,
} from "@/lib/api/client";

export const aboutMetaFixture: ApiMeta = {
  release: "Week 12 / 2026-11-29",
  generated_at: "2026-12-05T05:05:05Z",
  source: "local curated Parquet artifacts + Week 12 execution evidence",
  request_id: "fixture-about",
};

export const aboutHealthFixture: HealthData = {
  status: "ok",
  service: "trustdti-api",
  version: "0.1.0",
  release: "Week 12 / 2026-11-29",
  artifacts: [
    { name: "Network 1 measured edges", present: true, rows: 1905586 },
    { name: "Network 2 overall direct", present: true, rows: 1633220 },
    { name: "Week 10 candidates", present: true, rows: null },
    { name: "Week 12 execution evidence", present: true, rows: null },
    { name: "Open Targets disease metadata", present: true, rows: 45896 },
    { name: "Fusion V1 reproduction manifest", present: true, rows: null },
    { name: "ChEMBL 37 SQLite", present: true, rows: null },
  ],
};

export const aboutDegradedHealthFixture: HealthData = {
  ...aboutHealthFixture,
  status: "degraded",
  artifacts: [
    ...aboutHealthFixture.artifacts.slice(0, 5),
    {
      name: "Fusion V1 reproduction manifest",
      present: false,
      rows: null,
    },
    ...aboutHealthFixture.artifacts.slice(6),
  ],
};

export const aboutOverviewFixture: OverviewData = {
  reporting_week: "Week 12",
  reporting_date: "2026-11-29",
  metrics: [
    {
      key: "measured_edges",
      label: "Measured DTI edges",
      value: 1905586,
      note: "Network 1",
      provenance: "measured",
    },
    {
      key: "compounds",
      label: "Compounds",
      value: 1006840,
      note: "Network 1",
      provenance: "measured",
    },
    {
      key: "proteins",
      label: "Proteins",
      value: 2312,
      note: "Network 1",
      provenance: "measured",
    },
    {
      key: "curated_associations",
      label: "Curated associations",
      value: 1633220,
      note: "Open Targets 26.09",
      provenance: "curated",
    },
    {
      key: "diseases",
      label: "Diseases",
      value: 21268,
      note: "Open Targets 26.09",
      provenance: "curated",
    },
  ],
  splits: [
    {
      split: "random",
      baseline_roc_auc: 0.8096,
      fusion_roc_auc: 0.8663,
      empirical_coverage_percent: 89.38,
    },
    {
      split: "drugcold",
      baseline_roc_auc: 0.7782,
      fusion_roc_auc: 0.8698,
      empirical_coverage_percent: 88.99,
    },
    {
      split: "targetcold",
      baseline_roc_auc: 0.8002,
      fusion_roc_auc: 0.8343,
      empirical_coverage_percent: 93.35,
    },
    {
      split: "temporal",
      baseline_roc_auc: 0.6108,
      fusion_roc_auc: 0.7084,
      empirical_coverage_percent: 80.72,
    },
  ],
  retrieval: {
    candidate_count: 9,
    budget_cap_per_candidate: 5,
    strategy_exposures: 15,
    unique_candidate_publication_pairs: 8,
    support: 7,
    contradict: 0,
    unknown: 1,
    adaptive_benefit_claim_supported: false,
  },
  notices: [
    "Week 12 model metrics are row-capped, single-run pilot results; no external validation is claimed.",
    "Disease links are curated Open Targets associations, not causal probabilities.",
    "Compound links are measured Network 1 assay labels, not literature evidence.",
    "The Week 11 annotation sheets remain PENDING; no adaptive-retrieval benefit is claimed.",
    "Live Fusion V1 scoring uses a local reproduction; its scores are not the missing original Week 12 checkpoint.",
  ],
};

export const aboutFusionStatusFixture: FusionStatusData = {
  available: true,
  variant: "reproduction",
  missing: [],
  model_id: "fusion-v1-reproduction-20261204T083233Z",
  artifact_version: "fusion-v1-reproduction-1",
  created_utc: "2026-12-04T14:02:39+05:30",
  description:
    "Locally retrained ChemBERTa + ESM-2 fusion reproduction. Row-capped pilot; not external validation.",
  not_the_original_week12_checkpoint: true,
  alpha: 0.1,
  sample_caps: { train: 5000, calib: 1000, test: 2000 },
  encoders: {
    compound: "DeepChem/ChemBERTa-77M-MLM",
    compound_dim: 384,
    protein: "facebook/esm2_t6_8M_UR50D",
    protein_dim: 320,
  },
  splits: ["random", "drugcold", "targetcold", "temporal"],
  notes: [
    "Fusion V1 is a local reproduction trained on a row-capped pilot sample.",
    "Unavailable status is expected when reproduction artifacts are missing.",
  ],
};

export const aboutMissingFusionFixture: FusionStatusData = {
  ...aboutFusionStatusFixture,
  available: false,
  model_id: null,
  missing: ["models/fusion_v1_reproduction/manifest.json"],
};

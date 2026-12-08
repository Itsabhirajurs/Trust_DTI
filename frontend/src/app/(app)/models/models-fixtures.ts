import type {
  ApiMeta,
  BaselineMetricsData,
  FusionStatusData,
  ModelEvidenceData,
} from "@/lib/api/client";

export const modelMetaFixture: ApiMeta = {
  release: "Week 12 / 2026-11-29",
  generated_at: "2026-12-05T00:00:00Z",
  source: "models/week12_execution_evidence.json",
  request_id: "fixture-models",
};

export const modelEvidenceFixture: ModelEvidenceData = {
  reporting_week: "Week 12",
  reporting_date: "2026-11-29",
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
  fusion: {
    compound_encoder: "DeepChem/ChemBERTa-77M-MLM",
    compound_dim: 384,
    compounds_embedded: 28315,
    compounds_available: 28332,
    overlength_excluded: 17,
    protein_encoder: "facebook/esm2_t6_8M_UR50D",
    protein_dim: 320,
    human_proteins_embedded: 1807,
    long_proteins_chunked: 274,
    fusion_feature_dim: 704,
    splits: {
      random: {
        train: 4996,
        calibration: 1000,
        test: 1997,
        baseline_roc_auc: 0.8096,
        fusion_roc_auc: 0.8663,
      },
      drugcold: {
        train: 4999,
        calibration: 1000,
        test: 1999,
        baseline_roc_auc: 0.7782,
        fusion_roc_auc: 0.8698,
      },
      targetcold: {
        train: 4997,
        calibration: 1000,
        test: 1999,
        baseline_roc_auc: 0.8002,
        fusion_roc_auc: 0.8343,
      },
      temporal: {
        train: 4999,
        calibration: 999,
        test: 1997,
        baseline_roc_auc: 0.6108,
        fusion_roc_auc: 0.7084,
      },
    },
    empirical_coverage_percent: {
      random: 89.38,
      drugcold: 88.99,
      targetcold: 93.35,
      temporal: 80.72,
    },
    temporal_active_coverage_percent: 95.19,
    temporal_inactive_coverage_percent: 67.98,
    repeat_seed_runs: false,
    external_validation: false,
  },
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
  baseline_splits: ["random", "drugcold", "targetcold", "temporal"],
  notes: [
    "Fusion V1 metrics are from the preserved Week 12 row-capped pilot checkpoints.",
    "The temporal split shows weaker performance and calibration under distribution shift.",
    "No external validation or clinical claim is made.",
  ],
};

export const fusionStatusFixture: FusionStatusData = {
  available: true,
  variant: "reproduction",
  missing: [],
  model_id: "trustdti-v1-chemberta-esm2-week12",
  artifact_version: "week12-fusion-v1-2026-11-25",
  created_utc: "2026-11-25",
  description:
    "Preserved Week 12 ChemBERTa + ESM-2 Fusion V1 checkpoint. Row-capped pilot; not external validation.",
  not_the_original_week12_checkpoint: true,
  alpha: 0.1,
  sample_caps: {
    train: 5000,
    calib: 1000,
    test: 2000,
  },
  encoders: {
    compound: "DeepChem/ChemBERTa-77M-MLM",
    compound_dim: 384,
    protein: "facebook/esm2_t6_8M_UR50D",
    protein_dim: 320,
  },
  splits: ["random", "drugcold", "targetcold", "temporal"],
  notes: [
    "The four split-specific Week 12 checkpoints are separate models, not an ensemble.",
    "Metrics are row-capped, single-run pilot results without external validation.",
  ],
};

export const fullFusionStatusFixture: FusionStatusData = {
  available: false,
  variant: "full",
  missing: ["No full-dataset Fusion V1 checkpoint bundle is included in the preserved Week 12 artifacts."],
  model_id: null,
  artifact_version: null,
  created_utc: null,
  description: "Full-dataset Fusion V1 inference is unavailable.",
  not_the_original_week12_checkpoint: null,
  alpha: null,
  sample_caps: {},
  encoders: {},
  splits: [],
  splits_summary: {},
  notes: ["No other model is substituted for the preserved Week 12 checkpoint."],
};

export const baselineRandomFixture: BaselineMetricsData = {
  split: "random",
  metrics: {
    project: "TrustDTI",
    baseline:
      "Morgan fingerprints + protein-family one-hot + logistic regression",
    split: "random",
    split_column: "split_random",
    seed: 42,
    sample_caps: { train: 5000, calib: 1000, test: 2000 },
    actual_partition_rows: { train: 5000, calib: 1000, test: 2000 },
    sampled_partition_label_counts: {
      train: { INACTIVE: 3036, ACTIVE: 1964 },
      calib: { INACTIVE: 607, ACTIVE: 393 },
      test: { INACTIVE: 1214, ACTIVE: 786 },
    },
    split_integrity_checks: {
      train_nonempty: true,
      calib_nonempty: true,
      test_nonempty: true,
      unique_compound_protein_pairs: true,
      all_pairs_have_protein_accession: true,
    },
    split_integrity_passed: true,
    features: {
      compound: "RDKit Morgan binary fingerprint, radius=2, bits=2048",
      protein: "family_l1 one-hot; no protein sequence or identity embedding",
      total_sparse_dimension: 2063,
    },
    model: {
      estimator: "sklearn LogisticRegression",
      solver: "liblinear",
      class_weight: "balanced",
      max_iter: 200,
      classification_threshold: 0.5,
    },
    test_metrics: {
      n_test: 2000,
      active_count: 786,
      inactive_count: 1214,
      accuracy: 0.7445,
      balanced_accuracy: 0.736162288148027,
      precision_active: 0.6674786845310596,
      recall_active: 0.6972010178117048,
      f1_active: 0.6820161792159303,
      roc_auc: 0.8103330105512029,
      average_precision: 0.7296423567267122,
      brier_score: 0.18834143948471632,
      expected_calibration_error_15_bins: 0.11042056597817095,
      confusion_matrix_labels_inactive_active: [
        [941, 273],
        [238, 548],
      ],
    },
    conformal_diagnostic: {
      alpha: 0.1,
      calibration_nonconformity_quantile: 0.854692070604915,
      empirical_test_coverage: 0.9005,
      mean_prediction_set_size: 1.421,
      empty_set_count: 0,
      singleton_set_count: 1158,
      two_label_set_count: 842,
      interpretation:
        "Empirical split-conformal-style diagnostic. Formal coverage relies on exchangeability; pair dependence and distribution shift in group/temporal splits may violate assumptions. No coverage guarantee is claimed here.",
    },
    limitations: [
      "This is a classical baseline, not the pretrained embedding fusion model.",
      "Metrics describe stratified row-capped samples unless the caps include each full partition.",
      "Family-only target features limit target-specific biological information.",
      "The prediction-set coverage is empirical and not a formal guarantee under unverified exchangeability.",
    ],
  },
};

export const baselineTemporalFixture: BaselineMetricsData = {
  split: "temporal",
  metrics: {
    ...baselineRandomFixture.metrics,
    split: "temporal",
    split_column: "split_temporal",
    sampled_partition_label_counts: {
      train: { ACTIVE: 3233, INACTIVE: 1767 },
      calib: { ACTIVE: 648, INACTIVE: 352 },
      test: { INACTIVE: 1062, ACTIVE: 938 },
    },
    test_metrics: {
      n_test: 2000,
      active_count: 938,
      inactive_count: 1062,
      accuracy: 0.5725,
      balanced_accuracy: 0.5792215275519095,
      precision_active: 0.5343827671913836,
      recall_active: 0.6876332622601279,
      f1_active: 0.6013986013986014,
      roc_auc: 0.6117013801051241,
      average_precision: 0.5886925074934302,
      brier_score: 0.32934062194908814,
      expected_calibration_error_15_bins: 0.27411145202512355,
      confusion_matrix_labels_inactive_active: [
        [500, 562],
        [293, 645],
      ],
    },
    conformal_diagnostic: {
      alpha: 0.1,
      calibration_nonconformity_quantile: 0.9073644216867555,
      empirical_test_coverage: 0.8335,
      mean_prediction_set_size: 1.5765,
      empty_set_count: 0,
      singleton_set_count: 847,
      two_label_set_count: 1153,
      interpretation:
        "Empirical split-conformal-style diagnostic. Formal coverage relies on exchangeability; pair dependence and distribution shift in group/temporal splits may violate assumptions. No coverage guarantee is claimed here.",
    },
  },
};

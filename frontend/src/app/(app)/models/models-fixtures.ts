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
    "Local reproduction metrics are not original Week 12 checkpoint parity.",
    "Temporal ROC-AUC mismatch is recorded: local reproduction 0.6465 vs recorded 0.7084.",
    "No external validation or clinical claim is made.",
  ],
};

export const fusionStatusFixture: FusionStatusData = {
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
    "Fusion V1 is a local reproduction trained on a row-capped pilot sample.",
    "Unavailable status is expected when reproduction artifacts are missing.",
  ],
};

export const fullFusionStatusFixture: FusionStatusData = {
  available: true,
  variant: "full",
  missing: [],
  model_id: "fusion-v1-full-20261204T184537Z",
  artifact_version: "fusion-v1-full-1",
  created_utc: "2026-12-04T18:48:49+00:00",
  description:
    "Locally trained full-dataset ChemBERTa + ESM-2 fusion model evaluated on random and temporal splits. Not the original research checkpoint and not external validation.",
  not_the_original_week12_checkpoint: true,
  alpha: 0.1,
  sample_caps: {
    train: null,
    calib: null,
    test: null,
  },
  encoders: {
    compound: "DeepChem/ChemBERTa-77M-MLM",
    compound_dim: 384,
    protein: "facebook/esm2_t6_8M_UR50D",
    protein_dim: 320,
  },
  splits: ["random", "drugcold", "targetcold", "temporal"],
  splits_summary: {
    random: {
      sample_counts: { train: 1333906, calib: 285834, test: 285836 },
      accuracy: 0.9397451685581942,
      balanced_accuracy: 0.9432240832790526,
      roc_auc: 0.9850844521021458,
      mondrian_coverage_percent: 90.07192935809346,
    },
    drugcold: {
      sample_counts: { train: 1327910, calib: 303649, test: 274017 },
      accuracy: 0.8846932854530923,
      balanced_accuracy: 0.894213325470514,
      roc_auc: 0.9616731764972599,
      mondrian_coverage_percent: 89.1306013860454,
    },
    targetcold: {
      sample_counts: { train: 1297577, calib: 250019, test: 357980 },
      accuracy: 0.8325101961003408,
      balanced_accuracy: 0.7975837706670073,
      roc_auc: 0.8920398958324951,
      mondrian_coverage_percent: 93.3563327560199,
    },
    temporal: {
      sample_counts: { train: 724910, calib: 127926, test: 392879 },
      accuracy: 0.7183534879695784,
      balanced_accuracy: 0.7234638705124298,
      roc_auc: 0.8030401432646678,
      mondrian_coverage_percent: 70.02028614407998,
    },
  },
  notes: [
    "Full-dataset Fusion V1 model trained on all valid Network 1 pairs (not the original research checkpoint).",
    "Temporal conformal coverage reflects pre-2020 vs. post-2020 distribution shift.",
  ],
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

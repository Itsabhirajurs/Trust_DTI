import type {
  ApiMeta,
  CandidateListData,
  FusionMetricsData,
  FusionScoreData,
  FusionStatusData,
} from "@/lib/api/client";

export const scoringMetaFixture: ApiMeta = {
  release: "Week 12 / 2026-11-29",
  generated_at: "2026-12-05T05:05:05Z",
  source: "local fusion_v1_reproduction scorer + week10 candidate inputs",
  request_id: "fixture-scoring",
};

export const scoringStatusFixture: FusionStatusData = {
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
    protein: "facebook/esm2_t6_8M_UR50D",
  },
  splits: ["random", "drugcold", "targetcold", "temporal"],
  notes: [
    "Fusion V1 is a local reproduction trained on a row-capped pilot sample.",
  ],
};

export const fullScoringStatusFixture: FusionStatusData = {
  available: true,
  variant: "full",
  missing: [],
  model_id: "fusion-v1-full-20261204T184537Z",
  artifact_version: "fusion-v1-reproduction-1",
  created_utc: "2026-12-05T00:18:49+05:30",
  description:
    "Locally trained full-dataset ChemBERTa + ESM-2 fusion model. Not the original Week 12 checkpoint and not external validation.",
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
  notes: [
    "Full-dataset Fusion V1 model trained on all valid Network 1 pairs (not the original Week 12 checkpoint).",
    "Temporal conformal coverage reflects pre-2020 vs. post-2020 distribution shift.",
  ],
};

export const scoringMetricsFixture: FusionMetricsData = {
  split: "random",
  metrics: {
    split: "random",
    model_id: "fusion-v1-reproduction-20261204T083233Z",
    sample_counts: {
      train: 5000,
      calib: 1000,
      test: 2000,
    },
    test_metrics: {
      n_test: 2000,
      inactive_count: 1214,
      active_count: 786,
      roc_auc: 0.8798799837351341,
      average_precision: 0.7769963885936225,
      accuracy: 0.7845,
      balanced_accuracy: 0.8045459880696371,
      brier_score: 0.14614098679189189,
      log_loss: 0.44237308767669925,
    },
    conformal: {
      marginal: {
        quantile: 0.7537507751831165,
        empirical_coverage_percent: 92.35,
        mean_prediction_set_size: 1.3595,
        empty_set_count: 0,
        singleton_set_count: 1281,
        two_label_set_count: 719,
      },
      mondrian: {
        quantiles: [0.7956509453155367, 0.6100252981263523],
        empirical_coverage_percent: 92.4,
        mean_prediction_set_size: 1.328,
        empty_set_count: 0,
        singleton_set_count: 1344,
        two_label_set_count: 656,
      },
    },
  },
};

export const fullScoringMetricsFixture: FusionMetricsData = {
  split: "random",
  metrics: {
    split: "random",
    model_id: "fusion-v1-full-20261204T184537Z",
    sample_counts: {
      train: 1333906,
      calib: 285834,
      test: 285836,
    },
    test_metrics: {
      n_test: 285836,
      inactive_count: 173572,
      active_count: 112264,
      roc_auc: 0.9850844521021458,
      average_precision: 0.9746007417445252,
      accuracy: 0.9397451685581942,
      balanced_accuracy: 0.9432240832790526,
      brier_score: 0.04555318562212617,
      log_loss: 0.1574649641505987,
    },
    conformal: {
      marginal: {
        quantile: 0.3088864235263359,
        empirical_coverage_percent: 90.07157950712997,
        mean_prediction_set_size: 0.9358443303152857,
        empty_set_count: 18338,
        singleton_set_count: 267498,
        two_label_set_count: 0,
      },
      mondrian: {
        quantiles: [0.36410819760774094, 0.24873303591988116],
        empirical_coverage_percent: 90.07192935809346,
        mean_prediction_set_size: 0.9328251165003708,
        empty_set_count: 19201,
        singleton_set_count: 266635,
        two_label_set_count: 0,
      },
    },
  },
};

export const candidateListFixture: CandidateListData = {
  total: 3,
  label_blind: true,
  state_counts: {
    ACTIVE_ONLY: 2,
    UNCERTAIN: 0,
    INACTIVE_ONLY: 1,
  },
  tier_counts: {
    STRONG: 3,
  },
  items: [
    {
      candidate_id: "f8d80715ce1b0b22",
      pik: "AJKIRUJIDFJUKJ-UHFFFAOYSA-N",
      drug_name: "TAUROLIDINE",
      drug_name_source: "CHEMBL_EXACT",
      search_terms: [
        "TAUROLIDINE",
        "Taurolidine component of defencath",
        "Taurolidine component of taurolock",
      ],
      chembl_id: "CHEMBL2105420",
      max_phase: 4,
      name_match: "EXACT",
      uniprot_accession: "P41595",
      target_id: "ENSG00000135914",
      gene_symbol: "HTR2B",
      target_biotype: "protein_coding",
      disease_id: "MONDO_0005090",
      disease_name: "schizophrenia",
      anchor_score: 0.5916291215436453,
      evidence_count: 37,
      current_novelty: 0.0001544476505491,
      anchor_tier: "STRONG",
      p_active: 0.9406911253543844,
      conformal_set: "ACTIVE",
      conformal_state: "ACTIVE_ONLY",
    },
    {
      candidate_id: "57e653da71ec30b3",
      pik: "XUKUURHRXDUEBC-KAYWLYCHSA-N",
      drug_name: "ATORVASTATIN",
      drug_name_source: "CHEMBL_EXACT",
      search_terms: ["ATORVASTATIN", "Lipitor"],
      chembl_id: "CHEMBL1487",
      max_phase: 4,
      name_match: "EXACT",
      uniprot_accession: "P25929",
      target_id: "ENSG00000164128",
      gene_symbol: "NPY1R",
      target_biotype: "protein_coding",
      disease_id: "EFO_0004875",
      disease_name: "mathematical ability",
      anchor_score: 0.4378017301942559,
      evidence_count: 4,
      current_novelty: 0.00001987526546505744,
      anchor_tier: "STRONG",
      p_active: 0.958895793211414,
      conformal_set: "ACTIVE",
      conformal_state: "ACTIVE_ONLY",
    },
    {
      candidate_id: "2fa6d25463938bb8",
      pik: "STQGQHZAVUOBTE-VGBVRHCVSA-N",
      drug_name: "DAUNORUBICIN",
      drug_name_source: "CHEMBL_EXACT",
      search_terms: ["DAUNORUBICIN", "Daunoxome"],
      chembl_id: "CHEMBL178",
      max_phase: 4,
      name_match: "EXACT",
      uniprot_accession: "P41145",
      target_id: "ENSG00000082556",
      gene_symbol: "OPRK1",
      target_biotype: "protein_coding",
      disease_id: "MONDO_0007079",
      disease_name: "alcohol dependence",
      anchor_score: 0.6160901668529362,
      evidence_count: 154,
      current_novelty: 0.0002515477973909,
      anchor_tier: "STRONG",
      p_active: 0.902001632682142,
      conformal_set: "INACTIVE",
      conformal_state: "INACTIVE_ONLY",
    },
  ],
  notes: [
    "Candidate states come from the earlier Week 10 pipeline, not the local reproduction.",
  ],
};

export const candidateScoreFixture: FusionScoreData = {
  split: "random",
  variant: "reproduction",
  model_id: "fusion-v1-reproduction-20261204T083233Z",
  smiles: "O=S1(=O)CCN(CN2CCS(=O)(=O)NC2)CN1",
  sequence_length: 481,
  p_inactive: 0.9224089456255217,
  p_active: 0.07759105437447844,
  predicted_label: "INACTIVE",
  temperature: 1.2128175497055054,
  marginal: "INACTIVE",
  class_conditional: "INACTIVE",
  marginal_included: [true, false],
  class_conditional_included: [true, false],
  marginal_quantile: 0.7537507751831165,
  class_conditional_quantiles: [0.7956509453155367, 0.6100252981263523],
  candidate_id: "f8d80715ce1b0b22",
  pair_label: "TAUROLIDINE / HTR2B",
  notes: [
    "Local reproduction score; not the missing original Week 12 checkpoint.",
    "This is a prioritisation signal, not evidence of activity, efficacy, safety, or causality.",
  ],
};

export const activeScoreFixture: FusionScoreData = {
  ...candidateScoreFixture,
  p_inactive: 0.129,
  p_active: 0.871,
  predicted_label: "ACTIVE",
  marginal: "ACTIVE",
  class_conditional: "ACTIVE",
  marginal_included: [false, true],
  class_conditional_included: [false, true],
  candidate_id: null,
  pair_label: "Custom pair",
};

export const ambiguousScoreFixture: FusionScoreData = {
  ...candidateScoreFixture,
  p_inactive: 0.431,
  p_active: 0.569,
  predicted_label: "ACTIVE",
  marginal: "ACTIVE",
  class_conditional: "ACTIVE|INACTIVE",
  marginal_included: [false, true],
  class_conditional_included: [true, true],
  candidate_id: null,
  pair_label: "Custom pair",
};

export const abstainScoreFixture: FusionScoreData = {
  ...candidateScoreFixture,
  p_inactive: 0.512,
  p_active: 0.488,
  predicted_label: "ACTIVE",
  marginal: "EMPTY",
  class_conditional: "EMPTY",
  marginal_included: [false, false],
  class_conditional_included: [false, false],
  candidate_id: null,
  pair_label: "Custom pair",
};

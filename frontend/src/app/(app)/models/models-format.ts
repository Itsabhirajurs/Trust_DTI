import type {
  BaselineMetricsData,
  FusionStatusData,
  ModelEvidenceData,
} from "@/lib/api/client";

export type ModelSplit = ModelEvidenceData["splits"][number];

export type SplitDefinition = {
  key: string;
  label: string;
  question: string;
  description: string;
  tone: "blue" | "teal" | "purple" | "amber";
};

export const splitDefinitions: SplitDefinition[] = [
  {
    key: "random",
    label: "Random",
    question: "Can the model separate pairs drawn from the same distribution?",
    description: "Seeded hold-out within the observed pair distribution.",
    tone: "blue",
  },
  {
    key: "drugcold",
    label: "Drug-cold",
    question: "Can the model generalise to compounds it has not seen?",
    description: "Held-out drugs, testing unseen-compound behaviour.",
    tone: "teal",
  },
  {
    key: "targetcold",
    label: "Target-cold",
    question: "Can the model generalise to proteins it has not seen?",
    description: "Held-out targets, testing unseen-protein behaviour.",
    tone: "purple",
  },
  {
    key: "temporal",
    label: "Temporal",
    question: "Does the model hold up forward in time?",
    description: "Held-out time period, testing distribution shift.",
    tone: "amber",
  },
];

const numberFormatter = new Intl.NumberFormat("en-GB");
const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export function splitDefinition(split: string): SplitDefinition {
  return (
    splitDefinitions.find((definition) => definition.key === split) ?? {
      key: split,
      label: split,
      question: "What behaviour does this split test?",
      description: "A recorded evaluation split.",
      tone: "blue",
    }
  );
}

export function splitLabel(split: string): string {
  return splitDefinition(split).label;
}

export function findSplit(
  splits: ModelEvidenceData["splits"],
  key: string,
): ModelSplit | undefined {
  return splits.find((split) => split.split === key);
}

export function splitDelta(split: ModelSplit | undefined): number | null {
  if (
    !split ||
    split.baseline_roc_auc == null ||
    split.fusion_roc_auc == null
  ) {
    return null;
  }
  return split.fusion_roc_auc - split.baseline_roc_auc;
}

export function formatCount(value: number | null | undefined): string {
  return value == null || !Number.isFinite(value)
    ? "Unavailable"
    : numberFormatter.format(value);
}

export function formatAuc(value: number | null | undefined): string {
  return value == null || !Number.isFinite(value)
    ? "Not reported"
    : value.toFixed(4);
}

export function formatPercent(value: number | null | undefined): string {
  return value == null || !Number.isFinite(value)
    ? "Not reported"
    : `${value.toFixed(2)}%`;
}

export function formatSigned(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) {
    return "Not reported";
  }
  return `${value > 0 ? "+" : ""}${value.toFixed(4)}`;
}

export function formatReportDate(value: string | null | undefined): string {
  if (!value) {
    return "Date not reported";
  }
  const raw = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? `${value}T00:00:00Z`
    : value;
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? value : dateFormatter.format(date);
}

export function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function finiteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (
    typeof value === "string" &&
    value.trim() !== "" &&
    Number.isFinite(Number(value))
  ) {
    return Number(value);
  }
  return null;
}

export function numberValue(
  record: Record<string, unknown>,
  key: string,
): number | null {
  return finiteNumber(record[key]);
}

export function booleanValue(
  record: Record<string, unknown>,
  key: string,
): boolean | null {
  return typeof record[key] === "boolean" ? record[key] : null;
}

export function stringValue(
  record: Record<string, unknown>,
  key: string,
): string | null {
  return typeof record[key] === "string" && record[key].trim() !== ""
    ? record[key]
    : null;
}

export function stringList(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

export type FusionSplitCounts = {
  train: number | null;
  calibration: number | null;
  test: number | null;
};

export function fusionSplitCounts(
  fusion: Record<string, unknown>,
  split: string,
): FusionSplitCounts {
  const splits = asRecord(fusion.splits);
  const row = asRecord(splits[split]);
  return {
    train: numberValue(row, "train"),
    calibration: numberValue(row, "calibration"),
    test: numberValue(row, "test"),
  };
}

function csvValue(value: unknown): string {
  if (value == null) {
    return "";
  }
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function modelSplitsToCsv(
  splits: ModelEvidenceData["splits"],
  fusion: Record<string, unknown>,
): string {
  const header = [
    "split",
    "label",
    "baseline_roc_auc",
    "fusion_roc_auc",
    "roc_auc_delta",
    "empirical_coverage_percent",
    "train_rows",
    "calibration_rows",
    "test_rows",
  ];
  const body = splits.map((split) => {
    const counts = fusionSplitCounts(fusion, split.split);
    return [
      split.split,
      splitLabel(split.split),
      split.baseline_roc_auc ?? "",
      split.fusion_roc_auc ?? "",
      splitDelta(split)?.toFixed(4) ?? "",
      split.empirical_coverage_percent ?? "",
      counts.train ?? "",
      counts.calibration ?? "",
      counts.test ?? "",
    ]
      .map(csvValue)
      .join(",");
  });
  return [header.join(","), ...body].join("\n");
}

export function fullSplitSummaryToCsv(status: FusionStatusData): string {
  const summary = asRecord(status.splits_summary);
  const order = ["random", "drugcold", "targetcold", "temporal"].filter(
    (key) => key in summary,
  );
  const header = [
    "split",
    "label",
    "test_rows",
    "accuracy",
    "balanced_accuracy",
    "roc_auc",
    "average_precision",
    "brier_score",
    "empirical_coverage_percent",
    "empty_set_count",
  ];
  const body = order.map((key) => {
    const row = asRecord(summary[key]);
    const counts = asRecord(row.sample_counts);
    return [
      key,
      splitLabel(key),
      numberValue(counts, "test") ?? "",
      numberValue(row, "accuracy") ?? "",
      numberValue(row, "balanced_accuracy") ?? "",
      numberValue(row, "roc_auc") ?? "",
      numberValue(row, "average_precision") ?? "",
      numberValue(row, "brier_score") ?? "",
      numberValue(row, "empirical_coverage_percent") ?? "",
      numberValue(row, "empty_set_count") ?? "",
    ]
      .map(csvValue)
      .join(",");
  });
  return [header.join(","), ...body].join("\n");
}

export type BaselineConfusion = {
  trueInactive: number;
  falseActive: number;
  falseInactive: number;
  trueActive: number;
};

export type BaselineTestMetrics = {
  nTest: number | null;
  activeCount: number | null;
  inactiveCount: number | null;
  accuracy: number | null;
  balancedAccuracy: number | null;
  precisionActive: number | null;
  recallActive: number | null;
  f1Active: number | null;
  rocAuc: number | null;
  averagePrecision: number | null;
  brierScore: number | null;
  expectedCalibrationError: number | null;
  confusion: BaselineConfusion | null;
};

function confusionMatrix(value: unknown): BaselineConfusion | null {
  if (!Array.isArray(value) || value.length !== 2) {
    return null;
  }
  const [first, second] = value;
  if (!Array.isArray(first) || !Array.isArray(second) || first.length < 2 || second.length < 2) {
    return null;
  }
  const numbers = [first[0], first[1], second[0], second[1]].map(finiteNumber);
  if (numbers.some((item) => item == null)) {
    return null;
  }
  return {
    trueInactive: numbers[0] as number,
    falseActive: numbers[1] as number,
    falseInactive: numbers[2] as number,
    trueActive: numbers[3] as number,
  };
}

export function baselineTestMetrics(
  metrics: BaselineMetricsData["metrics"],
): BaselineTestMetrics {
  const test = asRecord(metrics.test_metrics);
  return {
    nTest: numberValue(test, "n_test"),
    activeCount: numberValue(test, "active_count"),
    inactiveCount: numberValue(test, "inactive_count"),
    accuracy: numberValue(test, "accuracy"),
    balancedAccuracy: numberValue(test, "balanced_accuracy"),
    precisionActive: numberValue(test, "precision_active"),
    recallActive: numberValue(test, "recall_active"),
    f1Active: numberValue(test, "f1_active"),
    rocAuc: numberValue(test, "roc_auc"),
    averagePrecision: numberValue(test, "average_precision"),
    brierScore: numberValue(test, "brier_score"),
    expectedCalibrationError: numberValue(
      test,
      "expected_calibration_error_15_bins",
    ),
    confusion: confusionMatrix(test.confusion_matrix_labels_inactive_active),
  };
}

export type BaselinePartition = {
  key: string;
  label: string;
  actualRows: number | null;
  sampleCap: number | null;
  inactiveCount: number | null;
  activeCount: number | null;
};

export function baselinePartitions(
  metrics: BaselineMetricsData["metrics"],
): BaselinePartition[] {
  const actual = asRecord(metrics.actual_partition_rows);
  const caps = asRecord(metrics.sample_caps);
  const labels = asRecord(metrics.sampled_partition_label_counts);
  return [
    { key: "train", label: "Training" },
    { key: "calib", label: "Calibration" },
    { key: "test", label: "Test" },
  ].map((partition) => {
    const labelCounts = asRecord(labels[partition.key]);
    return {
      ...partition,
      actualRows: numberValue(actual, partition.key),
      sampleCap: numberValue(caps, partition.key),
      inactiveCount: numberValue(labelCounts, "INACTIVE"),
      activeCount: numberValue(labelCounts, "ACTIVE"),
    };
  });
}

export type BaselineSetup = {
  project: string | null;
  baseline: string | null;
  splitColumn: string | null;
  seed: number | null;
  estimator: string | null;
  solver: string | null;
  classWeight: string | null;
  maxIter: number | null;
  threshold: number | null;
  compoundFeatures: string | null;
  proteinFeatures: string | null;
  featureDimension: number | null;
};

export function baselineSetup(
  metrics: BaselineMetricsData["metrics"],
): BaselineSetup {
  const features = asRecord(metrics.features);
  const model = asRecord(metrics.model);
  return {
    project: stringValue(metrics, "project"),
    baseline: stringValue(metrics, "baseline"),
    splitColumn: stringValue(metrics, "split_column"),
    seed: numberValue(metrics, "seed"),
    estimator: stringValue(model, "estimator"),
    solver: stringValue(model, "solver"),
    classWeight: stringValue(model, "class_weight"),
    maxIter: numberValue(model, "max_iter"),
    threshold: numberValue(model, "classification_threshold"),
    compoundFeatures: stringValue(features, "compound"),
    proteinFeatures: stringValue(features, "protein"),
    featureDimension: numberValue(features, "total_sparse_dimension"),
  };
}

const integrityLabels: Record<string, string> = {
  train_nonempty: "Training partition is non-empty",
  calib_nonempty: "Calibration partition is non-empty",
  test_nonempty: "Test partition is non-empty",
  unique_compound_protein_pairs: "Compound–protein pairs are unique",
  all_pairs_have_protein_accession: "All pairs have a protein accession",
};

export type BaselineIntegrity = {
  passed: boolean | null;
  checks: { key: string; label: string; passed: boolean | null }[];
};

export function baselineIntegrity(
  metrics: BaselineMetricsData["metrics"],
): BaselineIntegrity {
  const checks = asRecord(metrics.split_integrity_checks);
  return {
    passed: booleanValue(metrics, "split_integrity_passed"),
    checks: Object.keys(integrityLabels).map((key) => ({
      key,
      label: integrityLabels[key],
      passed: booleanValue(checks, key),
    })),
  };
}

export type BaselineConformal = {
  alpha: number | null;
  quantile: number | null;
  empiricalCoverage: number | null;
  meanSetSize: number | null;
  emptySetCount: number | null;
  singletonSetCount: number | null;
  twoLabelSetCount: number | null;
  interpretation: string | null;
};

export function baselineConformal(
  metrics: BaselineMetricsData["metrics"],
): BaselineConformal {
  const conformal = asRecord(metrics.conformal_diagnostic);
  return {
    alpha: numberValue(conformal, "alpha"),
    quantile: numberValue(
      conformal,
      "calibration_nonconformity_quantile",
    ),
    empiricalCoverage: numberValue(conformal, "empirical_test_coverage"),
    meanSetSize: numberValue(conformal, "mean_prediction_set_size"),
    emptySetCount: numberValue(conformal, "empty_set_count"),
    singletonSetCount: numberValue(conformal, "singleton_set_count"),
    twoLabelSetCount: numberValue(conformal, "two_label_set_count"),
    interpretation: stringValue(conformal, "interpretation"),
  };
}

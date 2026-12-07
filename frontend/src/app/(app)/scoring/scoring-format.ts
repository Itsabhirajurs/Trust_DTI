import type {
  CandidateListData,
  FusionMetricsData,
  FusionScoreData,
  FusionStatusData,
  FusionVariant,
} from "@/lib/api/client";

export type Candidate = CandidateListData["items"][number];

export type ScoringMode = "candidate" | "custom";

export const DEFAULT_SCORING_VARIANT: FusionVariant = "full";

export const scoringVariants = [
  { key: DEFAULT_SCORING_VARIANT, label: "Full dataset (~1.9M pairs)" },
  { key: "reproduction", label: "5k pilot (row-capped)" },
] as const;

export function isFusionVariant(value: string): value is FusionVariant {
  return value === "reproduction" || value === "full";
}

export function scoringVariantLabel(variant: string): string {
  return (
    scoringVariants.find((item) => item.key === variant)?.label ?? variant
  );
}

export type FusionSplit = (typeof scoringSplits)[number]["key"];

export function isFusionSplit(value: string): value is FusionSplit {
  return scoringSplits.some((definition) => definition.key === value);
}

export type ScoringInput = {
  mode: ScoringMode;
  split: string;
  variant?: FusionVariant;
  candidateId?: string | null;
  smiles?: string;
  sequence?: string;
};

export type ScoringOutcomeTone = "teal" | "amber" | "red" | "neutral";

export type ConformalOutcome = {
  label: string;
  tone: ScoringOutcomeTone;
  description: string;
  isAbstain: boolean;
  isAmbiguous: boolean;
};

export const scoringSplits = [
  {
    key: "random",
    label: "Random",
    description: "Seeded hold-out within the observed pair distribution.",
  },
  {
    key: "drugcold",
    label: "Drug-cold",
    description: "Held-out compounds, testing unseen-drug behaviour.",
  },
  {
    key: "targetcold",
    label: "Target-cold",
    description: "Held-out proteins, testing unseen-target behaviour.",
  },
  {
    key: "temporal",
    label: "Temporal",
    description: "Held-out time period, testing distribution shift.",
  },
] as const;

const numberFormatter = new Intl.NumberFormat("en-GB");

export function scoringSplitLabel(split: string): string {
  return (
    scoringSplits.find((definition) => definition.key === split)?.label ?? split
  );
}

export function scoringKey(input: ScoringInput): string {
  const split = input.split.trim();
  const variant = input.variant ?? DEFAULT_SCORING_VARIANT;
  if (input.mode === "candidate") {
    return JSON.stringify(["candidate", variant, split, input.candidateId ?? ""]);
  }
  return JSON.stringify([
    "custom",
    variant,
    split,
    (input.smiles ?? "").trim(),
    (input.sequence ?? "").trim(),
  ]);
}

export function scoringInputReady(input: ScoringInput): boolean {
  if (input.mode === "candidate") {
    return Boolean(input.candidateId);
  }
  return Boolean(input.smiles?.trim() && input.sequence?.trim());
}

export function conformalOutcome(value: string): ConformalOutcome {
  const set = value.trim().toUpperCase();

  if (set === "EMPTY") {
    return {
      label: "Abstain",
      tone: "red",
      description:
        "Neither class is included at this alpha. Do not force the pair into a label.",
      isAbstain: true,
      isAmbiguous: false,
    };
  }
  if (set === "ACTIVE|INACTIVE" || set === "INACTIVE|ACTIVE") {
    return {
      label: "Both classes",
      tone: "amber",
      description:
        "Both labels remain plausible at this alpha. Treat the pair as uncertain.",
      isAbstain: false,
      isAmbiguous: true,
    };
  }
  if (set === "ACTIVE") {
    return {
      label: "ACTIVE only",
      tone: "teal",
      description:
        "Only the active label is included. This is a model output, not a verdict.",
      isAbstain: false,
      isAmbiguous: false,
    };
  }
  if (set === "INACTIVE") {
    return {
      label: "INACTIVE only",
      tone: "red",
      description:
        "Only the inactive label is included. This is a model output, not evidence of no effect.",
      isAbstain: false,
      isAmbiguous: false,
    };
  }

  return {
    label: value || "Not reported",
    tone: "neutral",
    description: "The conformal set could not be interpreted.",
    isAbstain: false,
    isAmbiguous: false,
  };
}

export function candidateDisplayLabel(candidate: Candidate): string {
  return `${candidate.drug_name} | ${candidate.gene_symbol} | ${candidate.disease_name}`;
}

export function candidateLongLabel(candidate: Candidate): string {
  return `${candidate.drug_name} + ${candidate.gene_symbol} (${candidate.uniprot_accession}) in ${candidate.disease_name}`;
}

export function candidateConformalSet(state: string): string {
  switch (state) {
    case "ACTIVE_ONLY":
      return "ACTIVE";
    case "INACTIVE_ONLY":
      return "INACTIVE";
    case "UNCERTAIN":
      return "ACTIVE|INACTIVE";
    default:
      return state;
  }
}

function normaliseSet(value: string): string {
  return value
    .trim()
    .toUpperCase()
    .split("|")
    .map((item) => item.trim())
    .filter(Boolean)
    .sort()
    .join("|");
}

export function recordedCandidateAgrees(
  state: string,
  classConditional: string,
): boolean {
  return (
    normaliseSet(candidateConformalSet(state)) ===
    normaliseSet(classConditional)
  );
}

export function formatProbability(value: number | null | undefined): string {
  return value == null || !Number.isFinite(value) ? "-" : value.toFixed(3);
}

export function formatFour(value: number | null | undefined): string {
  return value == null || !Number.isFinite(value)
    ? "Not reported"
    : value.toFixed(4);
}

export function formatPercent(value: number | null | undefined): string {
  return value == null || !Number.isFinite(value)
    ? "Not reported"
    : `${value.toFixed(2)}%`;
}

export function formatCount(value: number | null | undefined): string {
  return value == null || !Number.isFinite(value)
    ? "Not reported"
    : numberFormatter.format(value);
}

export function formatTimestamp(value: string | null | undefined): string {
  if (!value) {
    return "Not reported";
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString("en-GB", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "UTC",
      });
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function numberValue(
  record: Record<string, unknown>,
  key: string,
): number | null {
  const value = record[key];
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

function stringValue(
  record: Record<string, unknown>,
  key: string,
): string | null {
  return typeof record[key] === "string" && record[key].trim() !== ""
    ? record[key]
    : null;
}

export type FusionTestSummary = {
  modelId: string | null;
  nTest: number | null;
  rocAuc: number | null;
  averagePrecision: number | null;
  balancedAccuracy: number | null;
  brierScore: number | null;
  logLoss: number | null;
  marginalCoveragePercent: number | null;
  mondrianCoveragePercent: number | null;
  emptySetCount: number | null;
  meanSetSize: number | null;
};

export function fusionTestSummary(
  data: FusionMetricsData | undefined,
): FusionTestSummary {
  const metrics = asRecord(data?.metrics);
  const test = asRecord(metrics.test_metrics);
  const conformal = asRecord(metrics.conformal);
  const marginal = asRecord(conformal.marginal);
  const mondrian = asRecord(conformal.mondrian);

  return {
    modelId: stringValue(metrics, "model_id"),
    nTest: numberValue(test, "n_test"),
    rocAuc: numberValue(test, "roc_auc"),
    averagePrecision: numberValue(test, "average_precision"),
    balancedAccuracy: numberValue(test, "balanced_accuracy"),
    brierScore: numberValue(test, "brier_score"),
    logLoss: numberValue(test, "log_loss"),
    marginalCoveragePercent: numberValue(
      marginal,
      "empirical_coverage_percent",
    ),
    mondrianCoveragePercent: numberValue(
      mondrian,
      "empirical_coverage_percent",
    ),
    emptySetCount:
      numberValue(mondrian, "empty_set_count") ??
      numberValue(marginal, "empty_set_count"),
    meanSetSize:
      numberValue(mondrian, "mean_prediction_set_size") ??
      numberValue(marginal, "mean_prediction_set_size"),
  };
}

export type ScoringProvenance = {
  modelId: string | null;
  metricsModelId: string | null;
  statusModelId: string | null;
  agrees: boolean;
};

export function scoringModelAgreement(
  metrics: FusionMetricsData | undefined,
  status: FusionStatusData | undefined,
): ScoringProvenance {
  const metricsModelId = fusionTestSummary(metrics).modelId;
  const statusModelId = status?.model_id ?? null;
  return {
    modelId: metricsModelId ?? statusModelId,
    metricsModelId,
    statusModelId,
    agrees:
      !metricsModelId || !statusModelId || metricsModelId === statusModelId,
  };
}

export function scoreResultLabel(
  data: FusionScoreData | undefined,
): string {
  return data?.pair_label ?? (data?.candidate_id ? data.candidate_id : "Custom pair");
}

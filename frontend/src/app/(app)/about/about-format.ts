import type {
  FusionStatusData,
  HealthData,
  OverviewData,
} from "@/lib/api/client";

export const annotationState = {
  pairs: 48,
  publications: 47,
  status: "PENDING",
  label: "48 pairs across 47 publications",
} as const;

export type HealthSummary = {
  label: "Healthy" | "Degraded" | "Unavailable" | "Loading";
  tone: "teal" | "amber" | "red" | "neutral";
  detail: string;
};

export type ArtifactSummary = {
  total: number;
  present: number;
  missing: number;
  missingNames: string[];
};

export function healthSummary(
  health: HealthData | null | undefined,
  pending = false,
): HealthSummary {
  if (!health) {
    return pending
      ? {
          label: "Loading",
          tone: "neutral",
          detail: "Waiting for the read-only API",
        }
      : {
          label: "Unavailable",
          tone: "red",
          detail: "The API did not respond",
        };
  }

  return health.status === "ok"
    ? {
        label: "Healthy",
        tone: "teal",
        detail: `${health.service} v${health.version}`,
      }
    : {
        label: "Degraded",
        tone: "amber",
        detail: `${health.service} v${health.version}`,
      };
}

export function artifactSummary(
  health: HealthData | null | undefined,
): ArtifactSummary {
  const artifacts = health?.artifacts ?? [];
  const missingNames = artifacts
    .filter((artifact) => !artifact.present)
    .map((artifact) => artifact.name);

  return {
    total: artifacts.length,
    present: artifacts.length - missingNames.length,
    missing: missingNames.length,
    missingNames,
  };
}

export function fusionSummary(status: FusionStatusData | null | undefined): {
  label: "Available" | "Unavailable" | "Loading";
  tone: "purple" | "red" | "neutral";
  detail: string;
} {
  if (!status) {
    return {
      label: "Loading",
      tone: "neutral",
      detail: "Waiting for the read-only API",
    };
  }
  if (!status.available) {
    const missing = status.missing ?? [];
    return {
      label: "Unavailable",
      tone: "red",
      detail: missing.length
        ? `Missing ${missing.length} artifact(s)`
        : "Artifacts not found",
    };
  }
  return {
    label: "Available",
    tone: "purple",
    detail: status.model_id ?? "Preserved Week 12 model",
  };
}

export function formatGenerated(value: string | null | undefined): string {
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

export function formatRowCount(value: number | null | undefined): string {
  return value == null || !Number.isFinite(value)
    ? "-"
    : new Intl.NumberFormat("en-GB").format(value);
}

export type RetrievalSummary = {
  candidateCount: number | null;
  budgetCap: number | null;
  exposures: number | null;
  uniquePairs: number | null;
  support: number | null;
  contradict: number | null;
  unknown: number | null;
  benefitSupported: boolean;
};

export function retrievalSummary(
  overview: OverviewData | null | undefined,
): RetrievalSummary {
  const retrieval = overview?.retrieval;

  return {
    candidateCount: retrieval?.candidate_count ?? null,
    budgetCap: retrieval?.budget_cap_per_candidate ?? null,
    exposures: retrieval?.strategy_exposures ?? null,
    uniquePairs: retrieval?.unique_candidate_publication_pairs ?? null,
    support: retrieval?.support ?? null,
    contradict: retrieval?.contradict ?? null,
    unknown: retrieval?.unknown ?? null,
    benefitSupported: retrieval?.adaptive_benefit_claim_supported ?? false,
  };
}


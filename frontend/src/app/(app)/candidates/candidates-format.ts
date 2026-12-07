import type { CandidateListData } from "@/lib/api/client";
import {
  getRouteDecision,
  type AnchorTier,
  type ConformalSet,
  type PolicyTone,
} from "@/lib/router-policy";

export type Candidate = CandidateListData["items"][number];

export const candidateStateOrder = [
  "ACTIVE_ONLY",
  "UNCERTAIN",
  "INACTIVE_ONLY",
] as const;

export type CandidateState = (typeof candidateStateOrder)[number];

export const candidateStateTone: Record<
  string,
  "teal" | "amber" | "red" | "neutral"
> = {
  ACTIVE_ONLY: "teal",
  UNCERTAIN: "amber",
  INACTIVE_ONLY: "red",
};

const anchorTiers: AnchorTier[] = ["STRONG", "MODERATE", "WEAK", "NONE"];

export function candidateStateLabel(state: string): string {
  switch (state) {
    case "ACTIVE_ONLY":
      return "ACTIVE only";
    case "INACTIVE_ONLY":
      return "INACTIVE only";
    case "UNCERTAIN":
      return "Uncertain";
    default:
      return state.replaceAll("_", " ").toLowerCase();
  }
}

export function candidateStateSet(state: string): ConformalSet {
  switch (state) {
    case "ACTIVE_ONLY":
      return "ACTIVE";
    case "INACTIVE_ONLY":
      return "INACTIVE";
    default:
      return "UNCERTAIN";
  }
}

export function normaliseAnchorTier(value: string): AnchorTier {
  return anchorTiers.includes(value as AnchorTier)
    ? (value as AnchorTier)
    : "NONE";
}

export function candidatePolicy(candidate: Candidate) {
  return getRouteDecision(
    candidateStateSet(candidate.conformal_state),
    normaliseAnchorTier(candidate.anchor_tier),
  );
}

export function policyTone(tone: PolicyTone) {
  return tone;
}

export function formatNumber(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) {
    return "—";
  }
  return value.toLocaleString("en-US");
}

export function formatProbability(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) {
    return "—";
  }
  return value.toFixed(3);
}

export function formatAnchorScore(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) {
    return "—";
  }
  return value.toFixed(3);
}

export function formatPhase(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) {
    return "—";
  }
  return Number.isInteger(value) ? value.toFixed(0) : value.toFixed(1);
}

export function formatNovelty(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) {
    return "—";
  }
  return value.toFixed(4);
}

export function filterCandidates(
  items: Candidate[],
  {
    query = "",
    states = [],
    tiers = [],
  }: { query?: string; states?: string[]; tiers?: string[] } = {},
): Candidate[] {
  const needle = query.trim().toLowerCase();

  return items.filter((item) => {
    if (states.length > 0 && !states.includes(item.conformal_state)) {
      return false;
    }
    if (tiers.length > 0 && !tiers.includes(item.anchor_tier)) {
      return false;
    }
    if (!needle) {
      return true;
    }
    return [
      item.candidate_id,
      item.drug_name,
      item.chembl_id,
      item.uniprot_accession,
      item.gene_symbol,
      item.disease_id,
      item.disease_name,
      ...item.search_terms,
    ].some((value) => value.toLowerCase().includes(needle));
  });
}

const csvColumns = [
  "candidate_id",
  "drug_name",
  "chembl_id",
  "uniprot_accession",
  "gene_symbol",
  "disease_id",
  "disease_name",
  "conformal_state",
  "conformal_set",
  "anchor_tier",
  "anchor_score",
  "p_active",
  "max_phase",
  "evidence_count",
] as const;

function escapeCsv(value: unknown): string {
  if (value == null) {
    return "";
  }
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function candidatesToCsv(items: Candidate[]): string {
  const header = csvColumns.join(",");
  const rows = items.map((item) =>
    csvColumns.map((column) => escapeCsv(item[column])).join(","),
  );
  return [header, ...rows].join("\n");
}

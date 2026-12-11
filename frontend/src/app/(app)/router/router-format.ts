import type {
  CandidateListData,
  RouterPolicyData,
  RouterSimulationData,
} from "@/lib/api/client";
import {
  getRouteDecision,
  type AnchorTier,
  type ConformalSet,
  type Policy,
  type PolicyTone,
} from "@/lib/router-policy";

export type RouterPolicySet = {
  label: string;
  meaning: string;
};

export type PolicyMatrixRow = {
  set: string;
  meaning: string;
  cells: RouterPolicyData["matrix"];
};

export type RouterCandidateRoute = {
  candidateId: string;
  drugName: string;
  geneSymbol: string;
  diseaseId: string;
  diseaseName: string;
  state: ConformalSet;
  anchor: AnchorTier;
  policy: Policy;
  tone: PolicyTone;
  counts: Record<string, number>;
  total: number;
};

export function policySets(data: RouterPolicyData): RouterPolicySet[] {
  return data.conformal_sets as RouterPolicySet[];
}

export function buildPolicyMatrix(data: RouterPolicyData): PolicyMatrixRow[] {
  const sets = policySets(data);
  return sets.map((set) => {
    const cells = data.anchor_tiers.map((tier) => {
      const cell = data.matrix.find(
        (item) =>
          item.conformal_set === set.label && item.anchor_tier === tier,
      );
      if (!cell) {
        throw new Error(
          `Policy matrix is missing ${set.label} / ${tier}.`,
        );
      }
      return cell;
    });
    return { set: set.label, meaning: set.meaning, cells };
  });
}

export function countPolicies(data: RouterPolicyData): number {
  return new Set(data.matrix.map((cell) => cell.policy)).size;
}

export function normaliseConformalSet(value: string): ConformalSet {
  const normalised = value.trim().toUpperCase().replaceAll("|", "_");
  if (normalised === "ACTIVE" || normalised === "ACTIVE_ONLY") {
    return "ACTIVE";
  }
  if (normalised === "INACTIVE" || normalised === "INACTIVE_ONLY") {
    return "INACTIVE";
  }
  return "UNCERTAIN";
}

export function normaliseAnchorTier(value: string): AnchorTier {
  const normalised = value.trim().toUpperCase();
  if (["STRONG", "MODERATE", "WEAK", "NONE"].includes(normalised)) {
    return normalised as AnchorTier;
  }
  return "NONE";
}

export function allocateIntentBudget(
  weights: Record<string, number>,
  budget: number,
  intents: string[],
): Record<string, number> {
  const safeBudget = Math.max(0, Math.floor(budget));
  const total = Object.values(weights).reduce(
    (sum, weight) => sum + weight,
    0,
  );
  if (total === 0 || safeBudget === 0) {
    return Object.fromEntries(intents.map((intent) => [intent, 0]));
  }

  const raw = Object.fromEntries(
    intents.map((intent) => [
      intent,
      (safeBudget * (weights[intent] ?? 0)) / total,
    ]),
  );
  const allocated = Object.fromEntries(
    intents.map((intent) => [intent, Math.floor(raw[intent] ?? 0)]),
  );
  const remaining =
    safeBudget -
    Object.values(allocated).reduce((sum, count) => sum + count, 0);
  const order = [...intents].sort((a, b) => {
    const remainder = (raw[b] ?? 0) - allocated[b] - ((raw[a] ?? 0) - allocated[a]);
    if (remainder !== 0) {
      return remainder;
    }
    const weight = (weights[b] ?? 0) - (weights[a] ?? 0);
    if (weight !== 0) {
      return weight;
    }
    return intents.indexOf(a) - intents.indexOf(b);
  });

  for (const intent of order.slice(0, remaining)) {
    allocated[intent] += 1;
  }
  return allocated;
}

export function candidateRoutes(
  items: CandidateListData["items"],
  budget: number,
  intents: string[],
): RouterCandidateRoute[] {
  return items.map((candidate) => {
    const decision = getRouteDecision(
      normaliseConformalSet(candidate.conformal_set),
      normaliseAnchorTier(candidate.anchor_tier),
    );
    const counts = allocateIntentBudget(decision.weights, budget, intents);
    return {
      candidateId: candidate.candidate_id,
      drugName: candidate.drug_name,
      geneSymbol: candidate.gene_symbol,
      diseaseId: candidate.disease_id,
      diseaseName: candidate.disease_name,
      state: decision.state,
      anchor: decision.anchor,
      policy: decision.policy,
      tone: decision.tone,
      counts,
      total: Object.values(counts).reduce((sum, count) => sum + count, 0),
    };
  });
}

function escapeCsv(value: unknown): string {
  if (value == null) {
    return "";
  }
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function candidateRoutesToCsv(
  rows: RouterCandidateRoute[],
  intents: string[],
): string {
  const header = [
    "candidate_id",
    "drug_name",
    "gene_symbol",
    "disease_id",
    "disease_name",
    "state",
    "anchor_tier",
    "policy",
    ...intents,
    "total",
  ];
  const body = rows.map((row) =>
    [
      row.candidateId,
      row.drugName,
      row.geneSymbol,
      row.diseaseId,
      row.diseaseName,
      row.state,
      row.anchor,
      row.policy,
      ...intents.map((intent) => row.counts[intent] ?? 0),
      row.total,
    ]
      .map(escapeCsv)
      .join(","),
  );
  return [header.join(","), ...body].join("\n");
}

export function routeBudgetNote(data: RouterSimulationData): string | null {
  return data.notes?.find((note) => note.startsWith("Budget")) ?? null;
}

export type ConformalSet = "ACTIVE" | "UNCERTAIN" | "INACTIVE";
export type AnchorTier = "STRONG" | "MODERATE" | "WEAK" | "NONE";

export type Policy =
  | "CONFIRM"
  | "CONTEXTUALISE"
  | "INVESTIGATE"
  | "CHALLENGE"
  | "CHALLENGE_CONTEXT"
  | "LOW_PRIORITY"
  | "STOP";

export type PolicyTone = "teal" | "blue" | "amber" | "neutral" | "red";

const policyTones = new Set<PolicyTone>([
  "teal",
  "blue",
  "amber",
  "neutral",
  "red",
]);

export function policyTone(tone: string): PolicyTone {
  return policyTones.has(tone as PolicyTone)
    ? (tone as PolicyTone)
    : "neutral";
}

export const policyMeta: Record<
  Policy,
  { tone: PolicyTone; summary: string }
> = {
  CONFIRM: {
    tone: "teal",
    summary:
      "Confident ACTIVE prediction with a strong disease anchor. Look for supporting mechanism.",
  },
  CONTEXTUALISE: {
    tone: "teal",
    summary:
      "Confident ACTIVE prediction with a moderate anchor. Establish disease context.",
  },
  INVESTIGATE: {
    tone: "blue",
    summary:
      "Confident ACTIVE prediction but weak or absent disease anchor. Investigate the mechanism.",
  },
  CHALLENGE: {
    tone: "amber",
    summary:
      "Uncertain prediction with a strong disease anchor. Seek counter-evidence first.",
  },
  CHALLENGE_CONTEXT: {
    tone: "amber",
    summary:
      "Uncertain prediction with a moderate anchor. Challenge it while retaining disease context.",
  },
  LOW_PRIORITY: {
    tone: "neutral",
    summary:
      "Uncertain prediction with weak or absent disease context. Spend little retrieval effort.",
  },
  STOP: {
    tone: "red",
    summary:
      "Confidently INACTIVE prediction set. Skip evidence retrieval for this pair.",
  },
};

export const policyTable: Record<ConformalSet, Record<AnchorTier, Policy>> = {
  ACTIVE: {
    STRONG: "CONFIRM",
    MODERATE: "CONTEXTUALISE",
    WEAK: "INVESTIGATE",
    NONE: "INVESTIGATE",
  },
  UNCERTAIN: {
    STRONG: "CHALLENGE",
    MODERATE: "CHALLENGE_CONTEXT",
    WEAK: "LOW_PRIORITY",
    NONE: "LOW_PRIORITY",
  },
  INACTIVE: {
    STRONG: "STOP",
    MODERATE: "STOP",
    WEAK: "STOP",
    NONE: "STOP",
  },
};

export const intentWeights: Record<Policy, Record<string, number>> = {
  CONFIRM: { MECHANISTIC: 6, COUNTER: 1, DISEASE_CONTEXT: 3, GENERAL: 0 },
  CONTEXTUALISE: { MECHANISTIC: 3, COUNTER: 1, DISEASE_CONTEXT: 6, GENERAL: 0 },
  INVESTIGATE: { MECHANISTIC: 4, COUNTER: 2, DISEASE_CONTEXT: 1, GENERAL: 3 },
  CHALLENGE: { MECHANISTIC: 1, COUNTER: 7, DISEASE_CONTEXT: 2, GENERAL: 0 },
  CHALLENGE_CONTEXT: {
    MECHANISTIC: 1,
    COUNTER: 6,
    DISEASE_CONTEXT: 3,
    GENERAL: 0,
  },
  LOW_PRIORITY: { MECHANISTIC: 0, COUNTER: 2, DISEASE_CONTEXT: 1, GENERAL: 7 },
  STOP: { MECHANISTIC: 0, COUNTER: 0, DISEASE_CONTEXT: 0, GENERAL: 0 },
};

export const setLabels: Record<ConformalSet, string> = {
  ACTIVE: "ACTIVE only (confident active)",
  UNCERTAIN: "ACTIVE | INACTIVE (uncertain)",
  INACTIVE: "INACTIVE only (confident inactive)",
};

export const intentLabels: Record<string, { label: string; tone: string }> = {
  MECHANISTIC: { label: "Mechanistic", tone: "bg-blue" },
  COUNTER: { label: "Counter-evidence", tone: "bg-amber" },
  DISEASE_CONTEXT: { label: "Disease context", tone: "bg-teal" },
  GENERAL: { label: "General", tone: "bg-purple" },
};

export function getRouteDecision(
  conformalSet: ConformalSet,
  anchorTier: AnchorTier,
) {
  const policy = policyTable[conformalSet][anchorTier];
  return {
    state: conformalSet,
    anchor: anchorTier,
    policy,
    ...policyMeta[policy],
    weights: intentWeights[policy],
  };
}

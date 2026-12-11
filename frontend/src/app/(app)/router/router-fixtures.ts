import type { ApiMeta, RouterPolicyData, RouterSimulationData } from "@/lib/api/client";

export const routerMetaFixture: ApiMeta = {
  release: "fixture",
  generated_at: "2026-12-02T00:00:00Z",
  source: "router-fixtures",
  request_id: "fixture-router",
};

const activeSet = {
  label: "ACTIVE",
  meaning:
    "Only ACTIVE survives the class-conditional check; use as a prioritisation signal, not proof.",
};
const uncertainSet = {
  label: "UNCERTAIN",
  meaning:
    "Both classes remain possible; the pair is uncertain at the selected alpha.",
};
const inactiveSet = {
  label: "INACTIVE",
  meaning:
    "Only INACTIVE survives the class-conditional check; keep as a negative control candidate.",
};
const emptySet = {
  label: "EMPTY",
  meaning:
    "Neither class survives the check; abstain rather than forcing a label.",
};

const actives = [
  {
    conformal_set: "ACTIVE",
    state: "ACTIVE_ONLY",
    anchor_tier: "STRONG",
    policy: "CONFIRM",
    rationale: "Confident ACTIVE prediction with a strong disease anchor.",
    summary:
      "Confident ACTIVE prediction with a strong disease anchor. Look for supporting mechanism.",
    tone: "teal",
  },
  {
    conformal_set: "ACTIVE",
    state: "ACTIVE_ONLY",
    anchor_tier: "MODERATE",
    policy: "CONTEXTUALISE",
    rationale: "Confident ACTIVE prediction; establish disease context.",
    summary:
      "Confident ACTIVE prediction with a moderate anchor. Establish disease context.",
    tone: "teal",
  },
  {
    conformal_set: "ACTIVE",
    state: "ACTIVE_ONLY",
    anchor_tier: "WEAK",
    policy: "INVESTIGATE",
    rationale:
      "Confident ACTIVE prediction but weak or absent disease anchor.",
    summary:
      "Confident ACTIVE prediction but weak or absent disease anchor. Investigate the mechanism.",
    tone: "blue",
  },
  {
    conformal_set: "ACTIVE",
    state: "ACTIVE_ONLY",
    anchor_tier: "NONE",
    policy: "INVESTIGATE",
    rationale:
      "Confident ACTIVE prediction but weak or absent disease anchor.",
    summary:
      "Confident ACTIVE prediction but weak or absent disease anchor. Investigate the mechanism.",
    tone: "blue",
  },
];

const uncertain = [
  {
    conformal_set: "UNCERTAIN",
    state: "UNCERTAIN",
    anchor_tier: "STRONG",
    policy: "CHALLENGE",
    rationale:
      "Uncertain prediction with a strong disease anchor; seek counter-evidence first.",
    summary:
      "Uncertain prediction with a strong disease anchor. Seek counter-evidence first.",
    tone: "amber",
  },
  {
    conformal_set: "UNCERTAIN",
    state: "UNCERTAIN",
    anchor_tier: "MODERATE",
    policy: "CHALLENGE_CONTEXT",
    rationale:
      "Uncertain prediction; challenge it while retaining disease context.",
    summary:
      "Uncertain prediction with a moderate anchor. Challenge it while retaining disease context.",
    tone: "amber",
  },
  {
    conformal_set: "UNCERTAIN",
    state: "UNCERTAIN",
    anchor_tier: "WEAK",
    policy: "LOW_PRIORITY",
    rationale: "Uncertain prediction with weak or absent disease context.",
    summary:
      "Uncertain prediction with weak or absent disease context. Spend little retrieval effort.",
    tone: "neutral",
  },
  {
    conformal_set: "UNCERTAIN",
    state: "UNCERTAIN",
    anchor_tier: "NONE",
    policy: "LOW_PRIORITY",
    rationale: "Uncertain prediction with weak or absent disease context.",
    summary:
      "Uncertain prediction with weak or absent disease context. Spend little retrieval effort.",
    tone: "neutral",
  },
];

const inactive = [
  {
    conformal_set: "INACTIVE",
    state: "INACTIVE_ONLY",
    anchor_tier: "STRONG",
    policy: "STOP",
    rationale:
      "The prediction set is confidently INACTIVE; skip evidence retrieval.",
    summary:
      "Confidently INACTIVE prediction set. Skip evidence retrieval for this pair.",
    tone: "red",
  },
  {
    conformal_set: "INACTIVE",
    state: "INACTIVE_ONLY",
    anchor_tier: "MODERATE",
    policy: "STOP",
    rationale:
      "The prediction set is confidently INACTIVE; skip evidence retrieval.",
    summary:
      "Confidently INACTIVE prediction set. Skip evidence retrieval for this pair.",
    tone: "red",
  },
  {
    conformal_set: "INACTIVE",
    state: "INACTIVE_ONLY",
    anchor_tier: "WEAK",
    policy: "STOP",
    rationale:
      "The prediction set is confidently INACTIVE; skip evidence retrieval.",
    summary:
      "Confidently INACTIVE prediction set. Skip evidence retrieval for this pair.",
    tone: "red",
  },
  {
    conformal_set: "INACTIVE",
    state: "INACTIVE_ONLY",
    anchor_tier: "NONE",
    policy: "STOP",
    rationale:
      "The prediction set is confidently INACTIVE; skip evidence retrieval.",
    summary:
      "Confidently INACTIVE prediction set. Skip evidence retrieval for this pair.",
    tone: "red",
  },
];

const empty = [
  {
    conformal_set: "EMPTY",
    state: "UNCERTAIN",
    anchor_tier: "STRONG",
    policy: "LOW_PRIORITY",
    rationale:
      "Prediction set is empty at this alpha; abstain and keep retrieval low-priority.",
    summary:
      "Uncertain prediction with weak or absent disease context. Spend little retrieval effort.",
    tone: "neutral",
  },
  {
    conformal_set: "EMPTY",
    state: "UNCERTAIN",
    anchor_tier: "MODERATE",
    policy: "LOW_PRIORITY",
    rationale:
      "Prediction set is empty at this alpha; abstain and keep retrieval low-priority.",
    summary:
      "Uncertain prediction with weak or absent disease context. Spend little retrieval effort.",
    tone: "neutral",
  },
  {
    conformal_set: "EMPTY",
    state: "UNCERTAIN",
    anchor_tier: "WEAK",
    policy: "LOW_PRIORITY",
    rationale:
      "Prediction set is empty at this alpha; abstain and keep retrieval low-priority.",
    summary:
      "Uncertain prediction with weak or absent disease context. Spend little retrieval effort.",
    tone: "neutral",
  },
  {
    conformal_set: "EMPTY",
    state: "UNCERTAIN",
    anchor_tier: "NONE",
    policy: "LOW_PRIORITY",
    rationale:
      "Prediction set is empty at this alpha; abstain and keep retrieval low-priority.",
    summary:
      "Uncertain prediction with weak or absent disease context. Spend little retrieval effort.",
    tone: "neutral",
  },
];

export const routerPolicyFixture: RouterPolicyData = {
  conformal_sets: [activeSet, uncertainSet, inactiveSet, emptySet],
  anchor_tiers: ["STRONG", "MODERATE", "WEAK", "NONE"],
  strategies: ["fixed", "uncertainty_only", "disease_only", "combined"],
  intents: ["MECHANISTIC", "COUNTER", "DISEASE_CONTEXT", "GENERAL"],
  matrix: [...actives, ...uncertain, ...inactive, ...empty],
  notes: [
    "Deterministic preview only. It is not a retriever, ranker, scheduler, or claim of benefit.",
    "Routing uses conformal state and anchor tier only; it never uses labels.",
  ],
};

export const routerSimulationFixture: RouterSimulationData = {
  conformal_set: "UNCERTAIN",
  state: "UNCERTAIN",
  anchor_tier: "STRONG",
  policy: "CHALLENGE",
  rationale:
    "Uncertain prediction with a strong disease anchor; seek counter-evidence first.",
  summary:
    "Uncertain prediction with a strong disease anchor. Seek counter-evidence first.",
  tone: "amber",
  budget: 5,
  allocations: [
    {
      strategy: "fixed",
      label: "Fixed",
      total: 5,
      counts: {
        MECHANISTIC: 2,
        COUNTER: 2,
        DISEASE_CONTEXT: 1,
        GENERAL: 0,
      },
    },
    {
      strategy: "uncertainty_only",
      label: "Uncertainty Only",
      total: 5,
      counts: {
        MECHANISTIC: 1,
        COUNTER: 4,
        DISEASE_CONTEXT: 0,
        GENERAL: 0,
      },
    },
    {
      strategy: "disease_only",
      label: "Disease Only",
      total: 5,
      counts: {
        MECHANISTIC: 2,
        COUNTER: 0,
        DISEASE_CONTEXT: 3,
        GENERAL: 0,
      },
    },
    {
      strategy: "combined",
      label: "Combined",
      total: 5,
      counts: {
        MECHANISTIC: 0,
        COUNTER: 4,
        DISEASE_CONTEXT: 1,
        GENERAL: 0,
      },
    },
  ],
  notes: [
    "Deterministic local preview. No documents are fetched and no ranking is learned.",
    "Budget is capped to the pilot maximum of 5 per candidate in the real Week 11 workflow.",
  ],
};

export const routerStopSimulationFixture: RouterSimulationData = {
  conformal_set: "INACTIVE",
  state: "INACTIVE_ONLY",
  anchor_tier: "STRONG",
  policy: "STOP",
  rationale:
    "The prediction set is confidently INACTIVE; skip evidence retrieval.",
  summary:
    "Confidently INACTIVE prediction set. Skip evidence retrieval for this pair.",
  tone: "red",
  budget: 5,
  allocations: [
    {
      strategy: "fixed",
      label: "Fixed",
      total: 5,
      counts: {
        MECHANISTIC: 2,
        COUNTER: 2,
        DISEASE_CONTEXT: 1,
        GENERAL: 0,
      },
    },
    {
      strategy: "uncertainty_only",
      label: "Uncertainty Only",
      total: 0,
      counts: {
        MECHANISTIC: 0,
        COUNTER: 0,
        DISEASE_CONTEXT: 0,
        GENERAL: 0,
      },
    },
    {
      strategy: "disease_only",
      label: "Disease Only",
      total: 5,
      counts: {
        MECHANISTIC: 2,
        COUNTER: 0,
        DISEASE_CONTEXT: 3,
        GENERAL: 0,
      },
    },
    {
      strategy: "combined",
      label: "Combined",
      total: 0,
      counts: {
        MECHANISTIC: 0,
        COUNTER: 0,
        DISEASE_CONTEXT: 0,
        GENERAL: 0,
      },
    },
  ],
  notes: [
    "Deterministic local preview. No documents are fetched and no ranking is learned.",
    "Budget is capped to the pilot maximum of 5 per candidate in the real Week 11 workflow.",
  ],
};
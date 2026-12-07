import { describe, expect, it } from "vitest";

import {
  getRouteDecision,
  intentWeights,
  policyMeta,
  policyTable,
  type AnchorTier,
  type ConformalSet,
  type Policy,
} from "./router-policy";

const sets: ConformalSet[] = ["ACTIVE", "UNCERTAIN", "INACTIVE"];
const tiers: AnchorTier[] = ["STRONG", "MODERATE", "WEAK", "NONE"];

describe("router policy", () => {
  it("stops confidently inactive pairs at every anchor tier", () => {
    for (const tier of tiers) {
      expect(policyTable.INACTIVE[tier]).toBe("STOP");
      expect(getRouteDecision("INACTIVE", tier).weights).toEqual({
        MECHANISTIC: 0,
        COUNTER: 0,
        DISEASE_CONTEXT: 0,
        GENERAL: 0,
      });
    }
  });

  it("maps confident active pairs to confirm, contextualise, or investigate", () => {
    expect(policyTable.ACTIVE.STRONG).toBe("CONFIRM");
    expect(policyTable.ACTIVE.MODERATE).toBe("CONTEXTUALISE");
    expect(policyTable.ACTIVE.WEAK).toBe("INVESTIGATE");
    expect(policyTable.ACTIVE.NONE).toBe("INVESTIGATE");
  });

  it("challenges uncertain pairs before spending effort", () => {
    expect(policyTable.UNCERTAIN.STRONG).toBe("CHALLENGE");
    expect(policyTable.UNCERTAIN.MODERATE).toBe("CHALLENGE_CONTEXT");
    expect(policyTable.UNCERTAIN.WEAK).toBe("LOW_PRIORITY");
    expect(policyTable.UNCERTAIN.NONE).toBe("LOW_PRIORITY");
  });

  it("reaches exactly seven policies", () => {
    const policies = new Set<Policy>();
    for (const set of sets) {
      for (const tier of tiers) {
        policies.add(policyTable[set][tier]);
      }
    }
    expect(policies.size).toBe(7);
    expect(Object.keys(policyMeta).sort()).toEqual([...policies].sort());
  });

  it("uses non-negative intent weights", () => {
    for (const weights of Object.values(intentWeights)) {
      for (const weight of Object.values(weights)) {
        expect(weight).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("returns a summary and tone for every decision", () => {
    for (const set of sets) {
      for (const tier of tiers) {
        const decision = getRouteDecision(set, tier);
        expect(decision.summary.length).toBeGreaterThan(0);
        expect(decision.tone).toBeTruthy();
      }
    }
  });
});

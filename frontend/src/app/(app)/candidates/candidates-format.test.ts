import { describe, expect, it } from "vitest";

import { candidateListFixture } from "./candidates-fixtures";
import {
  candidatePolicy,
  candidateStateLabel,
  candidateStateSet,
  candidatesToCsv,
  filterCandidates,
  formatAnchorScore,
  formatNovelty,
  formatNumber,
  formatPhase,
  formatProbability,
} from "./candidates-format";

const items = candidateListFixture.items;

describe("candidate formatting and filtering", () => {
  it("formats values without inventing missing numbers", () => {
    expect(formatNumber(1580)).toBe("1,580");
    expect(formatNumber(null)).toBe("—");
    expect(formatProbability(0.9406911254)).toBe("0.941");
    expect(formatProbability(undefined)).toBe("—");
    expect(formatAnchorScore(0.5916291215)).toBe("0.592");
    expect(formatPhase(4)).toBe("4");
    expect(formatPhase(4.5)).toBe("4.5");
    expect(formatPhase(null)).toBe("—");
    expect(formatNovelty(0.0001544477)).toBe("0.0002");
  });

  it("maps raw conformal states to review labels and sets", () => {
    expect(candidateStateLabel("ACTIVE_ONLY")).toBe("ACTIVE only");
    expect(candidateStateLabel("INACTIVE_ONLY")).toBe("INACTIVE only");
    expect(candidateStateLabel("UNCERTAIN")).toBe("Uncertain");
    expect(candidateStateSet("ACTIVE_ONLY")).toBe("ACTIVE");
    expect(candidateStateSet("INACTIVE_ONLY")).toBe("INACTIVE");
    expect(candidateStateSet("UNCERTAIN")).toBe("UNCERTAIN");
  });

  it("derives the deterministic route policy from state and anchor tier", () => {
    expect(candidatePolicy(items[0]).policy).toBe("CONFIRM");
    expect(candidatePolicy(items[6]).policy).toBe("CHALLENGE");
    expect(candidatePolicy(items[3]).policy).toBe("STOP");
  });

  it("filters by state, anchor tier, and free text", () => {
    expect(filterCandidates(items, { states: ["UNCERTAIN"] })).toHaveLength(3);
    expect(filterCandidates(items, { tiers: ["STRONG"] })).toHaveLength(9);
    expect(filterCandidates(items, { tiers: ["MODERATE"] })).toHaveLength(0);
    expect(
      filterCandidates(items, { query: "xanax" }).map(
        (item) => item.drug_name,
      ),
    ).toEqual(["ALPRAZOLAM"]);
    expect(
      filterCandidates(items, { query: "MONDO_0019180" }).map(
        (item) => item.gene_symbol,
      ),
    ).toEqual(["ACVRL1"]);
    expect(
      filterCandidates(items, {
        states: ["ACTIVE_ONLY"],
        query: "atorvastatin",
      }),
    ).toHaveLength(1);
  });

  it("exports only candidate columns and escapes CSV values", () => {
    const row = { ...items[0], drug_name: 'A, "B"' };
    const csv = candidatesToCsv([row]);
    const lines = csv.split("\n");

    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain("conformal_state");
    expect(lines[0]).not.toContain("label");
    expect(lines[1]).toContain('"A, ""B"""');
    expect(lines[1]).toContain("ACTIVE_ONLY");
  });
});

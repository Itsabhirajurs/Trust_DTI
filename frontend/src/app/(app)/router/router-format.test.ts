import { describe, expect, it } from "vitest";

import { policyTone } from "@/lib/router-policy";

import { candidateListFixture } from "../candidates/candidates-fixtures";
import {
  allocateIntentBudget,
  buildPolicyMatrix,
  candidateRoutes,
  candidateRoutesToCsv,
  countPolicies,
  normaliseConformalSet,
} from "./router-format";
import { routerPolicyFixture } from "./router-fixtures";

const intents = routerPolicyFixture.intents;

describe("router formatting", () => {
  it("builds a complete set-by-tier matrix", () => {
    const matrix = buildPolicyMatrix(routerPolicyFixture);

    expect(matrix).toHaveLength(4);
    expect(matrix.every((row) => row.cells.length === 4)).toBe(true);
    expect(matrix[0].cells[0].policy).toBe("CONFIRM");
    expect(matrix[3].cells[2].policy).toBe("LOW_PRIORITY");
    expect(countPolicies(routerPolicyFixture)).toBe(7);
  });

  it("normalises legacy conformal states", () => {
    expect(normaliseConformalSet("ACTIVE_ONLY")).toBe("ACTIVE");
    expect(normaliseConformalSet("INACTIVE_ONLY")).toBe("INACTIVE");
    expect(normaliseConformalSet("ACTIVE|INACTIVE")).toBe("UNCERTAIN");
    expect(normaliseConformalSet("EMPTY")).toBe("UNCERTAIN");
    expect(policyTone("violet")).toBe("neutral");
  });

  it("allocates the integer budget with largest remainders", () => {
    const counts = allocateIntentBudget(
      { MECHANISTIC: 1, COUNTER: 7, DISEASE_CONTEXT: 2, GENERAL: 0 },
      5,
      intents,
    );

    expect(counts).toEqual({
      MECHANISTIC: 0,
      COUNTER: 4,
      DISEASE_CONTEXT: 1,
      GENERAL: 0,
    });
    expect(Object.values(counts).reduce((sum, value) => sum + value, 0)).toBe(5);
  });

  it("routes all nine candidates through the locked policy", () => {
    const rows = candidateRoutes(candidateListFixture.items, 5, intents);

    expect(rows).toHaveLength(9);
    expect(rows[0]).toMatchObject({
      drugName: "TAUROLIDINE",
      geneSymbol: "HTR2B",
      state: "ACTIVE",
      anchor: "STRONG",
      policy: "CONFIRM",
      tone: "teal",
      total: 5,
    });
    expect(rows[0].counts).toEqual({
      MECHANISTIC: 3,
      COUNTER: 0,
      DISEASE_CONTEXT: 2,
      GENERAL: 0,
    });
  });

  it("exports routes without truth-label columns", () => {
    const rows = candidateRoutes(candidateListFixture.items, 5, intents);
    const csv = candidateRoutesToCsv(rows, intents);
    const [header, ...body] = csv.split("\n");

    expect(header).toContain("policy");
    expect(header).toContain("disease_name");
    expect(header).not.toMatch(/label|truth|target_label/i);
    expect(body).toHaveLength(9);
    expect(body[0]).toContain("TAUROLIDINE");
  });
});

import { describe, expect, it } from "vitest";

import {
  aboutDegradedHealthFixture,
  aboutFusionStatusFixture,
  aboutHealthFixture,
  aboutMissingFusionFixture,
  aboutOverviewFixture,
} from "./about-fixtures";
import {
  annotationState,
  artifactSummary,
  formatGenerated,
  formatRowCount,
  fusionSummary,
  healthSummary,
  retrievalSummary,
} from "./about-format";

describe("about provenance helpers", () => {
  it("summarises a healthy API and its artifacts", () => {
    expect(healthSummary(aboutHealthFixture)).toMatchObject({
      label: "Healthy",
      tone: "teal",
      detail: "trustdti-api v0.1.0",
    });

    expect(artifactSummary(aboutHealthFixture)).toMatchObject({
      total: 7,
      present: 7,
      missing: 0,
      missingNames: [],
    });
  });

  it("marks degraded health and names missing artifacts", () => {
    expect(healthSummary(aboutDegradedHealthFixture)).toMatchObject({
      label: "Degraded",
      tone: "amber",
    });

    expect(artifactSummary(aboutDegradedHealthFixture)).toMatchObject({
      total: 7,
      present: 6,
      missing: 1,
      missingNames: ["Fusion V1 reproduction manifest"],
    });
  });

  it("does not invent health when the API is missing or loading", () => {
    expect(healthSummary(null, true)).toMatchObject({
      label: "Loading",
      tone: "neutral",
    });
    expect(healthSummary(undefined, false)).toMatchObject({
      label: "Unavailable",
      tone: "red",
    });
    expect(artifactSummary(null)).toMatchObject({
      total: 0,
      present: 0,
      missing: 0,
    });
  });

  it("summarises fusion availability without claiming checkpoint parity", () => {
    expect(fusionSummary(aboutFusionStatusFixture)).toMatchObject({
      label: "Available",
      tone: "purple",
      detail: "fusion-v1-reproduction-20261204T083233Z",
    });
    expect(fusionSummary(aboutMissingFusionFixture)).toMatchObject({
      label: "Unavailable",
      tone: "red",
    });
    expect(fusionSummary(null)).toMatchObject({
      label: "Loading",
      tone: "neutral",
    });
  });

  it("reads the initial retrieval pilot separately from the annotation set", () => {
    expect(annotationState).toMatchObject({
      pairs: 48,
      publications: 47,
      status: "PENDING",
    });

    expect(retrievalSummary(aboutOverviewFixture)).toEqual({
      candidateCount: 9,
      budgetCap: 5,
      exposures: 15,
      uniquePairs: 8,
      support: 7,
      contradict: 0,
      unknown: 1,
      benefitSupported: false,
    });

    expect(retrievalSummary(null)).toMatchObject({
      candidateCount: null,
      benefitSupported: false,
    });
  });

  it("formats timestamps and row counts safely", () => {
    expect(formatRowCount(1905586)).toBe("1,905,586");
    expect(formatRowCount(null)).toBe("-");
    expect(formatGenerated("2026-12-05T05:05:05Z")).toContain("2026");
    expect(formatGenerated(null)).toBe("Not reported");
    expect(formatGenerated("not-a-date")).toBe("not-a-date");
  });
});

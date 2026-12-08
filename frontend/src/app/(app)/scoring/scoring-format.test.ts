import { describe, expect, it } from "vitest";

import {
  fullScoringMetricsFixture,
  fullScoringStatusFixture,
  scoringMetricsFixture,
  candidateListFixture,
  scoringStatusFixture,
} from "./scoring-fixtures";
import {
  DEFAULT_SCORING_VARIANT,
  candidateConformalSet,
  candidateLongLabel,
  conformalOutcome,
  formatCount,
  formatFour,
  formatProbability,
  formatTimestamp,
  fusionTestSummary,
  recordedCandidateAgrees,
  scoringInputReady,
  scoringKey,
  scoringModelAgreement,
  scoringSplitLabel,
} from "./scoring-format";

describe("fusion scoring formatting", () => {
  it("keys candidate and custom inputs without collisions", () => {
    const candidate = scoringKey({
      mode: "candidate",
      split: "random",
      candidateId: "candidate-1",
    });
    const sameCandidate = scoringKey({
      mode: "candidate",
      split: "random",
      candidateId: "candidate-1",
      smiles: "ignored",
    });
    const otherSplit = scoringKey({
      mode: "candidate",
      split: "temporal",
      candidateId: "candidate-1",
    });
    const pilotVariant = scoringKey({
      mode: "candidate",
      split: "random",
      candidateId: "candidate-1",
      variant: "reproduction",
    });
    const custom = scoringKey({
      mode: "custom",
      split: "random",
      smiles: " CCO ",
      sequence: " MKT ",
    });
    const sameCustom = scoringKey({
      mode: "custom",
      split: "random",
      smiles: "CCO",
      sequence: "MKT",
    });

    expect(candidate).toBe(sameCandidate);
    expect(candidate).not.toBe(otherSplit);
    expect(candidate).not.toBe(pilotVariant);
    expect(candidate).not.toBe(custom);
    expect(custom).toBe(sameCustom);
  });

  it("decides whether a pair is ready to score", () => {
    expect(
      scoringInputReady({
        mode: "candidate",
        split: "random",
        candidateId: "candidate-1",
      }),
    ).toBe(true);
    expect(
      scoringInputReady({
        mode: "candidate",
        split: "random",
        candidateId: "",
      }),
    ).toBe(false);
    expect(
      scoringInputReady({
        mode: "custom",
        split: "random",
        smiles: "CCO",
        sequence: " ",
      }),
    ).toBe(false);
    expect(
      scoringInputReady({
        mode: "custom",
        split: "random",
        smiles: "CCO",
        sequence: "MKT",
      }),
    ).toBe(true);
  });

  it("maps every conformal set to a readable outcome", () => {
    expect(conformalOutcome("ACTIVE")).toMatchObject({
      label: "ACTIVE only",
      tone: "teal",
      isAbstain: false,
      isAmbiguous: false,
    });
    expect(conformalOutcome("INACTIVE")).toMatchObject({
      label: "INACTIVE only",
      tone: "red",
    });
    expect(conformalOutcome("ACTIVE|INACTIVE")).toMatchObject({
      label: "Both classes",
      tone: "amber",
      isAmbiguous: true,
    });
    expect(conformalOutcome("INACTIVE|ACTIVE")).toMatchObject({
      label: "Both classes",
      isAmbiguous: true,
    });
    expect(conformalOutcome("EMPTY")).toMatchObject({
      label: "Abstain",
      tone: "red",
      isAbstain: true,
    });
    expect(conformalOutcome("")).toMatchObject({
      label: "Not reported",
      tone: "neutral",
    });
  });

  it("compares the recorded candidate state with the live set", () => {
    expect(candidateConformalSet("ACTIVE_ONLY")).toBe("ACTIVE");
    expect(candidateConformalSet("INACTIVE_ONLY")).toBe("INACTIVE");
    expect(candidateConformalSet("UNCERTAIN")).toBe("ACTIVE|INACTIVE");
    expect(recordedCandidateAgrees("ACTIVE_ONLY", "ACTIVE")).toBe(true);
    expect(recordedCandidateAgrees("ACTIVE_ONLY", "INACTIVE")).toBe(false);
    expect(recordedCandidateAgrees("UNCERTAIN", "INACTIVE|ACTIVE")).toBe(true);
    expect(recordedCandidateAgrees("UNCERTAIN", "ACTIVE")).toBe(false);
  });

  it("defaults to the preserved Week 12 model and keeps scorer and metrics provenance aligned", () => {
    expect(DEFAULT_SCORING_VARIANT).toBe("reproduction");

    const provenance = scoringModelAgreement(
      scoringMetricsFixture,
      scoringStatusFixture,
    );
    expect(provenance.modelId).toBe("trustdti-v1-chemberta-esm2-week12");
    expect(provenance.metricsModelId).toBe(provenance.statusModelId);
    expect(provenance.agrees).toBe(true);
    expect(fullScoringStatusFixture.available).toBe(false);
  });

  it("reads local test metrics and conformal diagnostics", () => {
    const summary = fusionTestSummary(scoringMetricsFixture);

    expect(summary.modelId).toBe("trustdti-v1-chemberta-esm2-week12");
    expect(summary.nTest).toBe(1999);
    expect(summary.rocAuc).toBeCloseTo(0.8342582354, 10);
    expect(summary.averagePrecision).toBeCloseTo(0.6844016474, 10);
    expect(summary.marginalCoveragePercent).toBeCloseTo(93.3466733, 6);
    expect(summary.activeCoveragePercent).toBeCloseTo(87.2919818, 6);
    expect(summary.inactiveCoveragePercent).toBeCloseTo(96.3378176, 6);
    expect(summary.emptySetCount).toBe(0);
    expect(summary.meanSetSize).toBeCloseTo(1.4292146, 6);
  });

  it("formats probabilities, counts, timestamps and labels", () => {
    const candidate = candidateListFixture.items[0];

    expect(formatProbability(0.07759105437447844)).toBe("0.078");
    expect(formatProbability(null)).toBe("-");
    expect(formatFour(0.8798799837351341)).toBe("0.8799");
    expect(formatCount(2000)).toBe("2,000");
    expect(formatCount(null)).toBe("Not reported");
    expect(formatTimestamp("2026-12-05T05:05:05Z")).toContain("2026");
    expect(formatTimestamp(null)).toBe("Not reported");
    expect(scoringSplitLabel("drugcold")).toBe("Drug-cold");
    expect(scoringSplitLabel("custom")).toBe("custom");
    expect(candidateLongLabel(candidate)).toContain("TAUROLIDINE");
    expect(scoringStatusFixture.available).toBe(true);
  });
});

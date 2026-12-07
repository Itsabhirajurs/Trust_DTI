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
    const fullVariant = scoringKey({
      mode: "candidate",
      split: "random",
      candidateId: "candidate-1",
      variant: "full",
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
    expect(candidate).toBe(fullVariant);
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

  it("defaults to the full dataset and keeps scorer and metrics provenance aligned", () => {
    expect(DEFAULT_SCORING_VARIANT).toBe("full");

    const provenance = scoringModelAgreement(
      fullScoringMetricsFixture,
      fullScoringStatusFixture,
    );
    expect(provenance.modelId).toBe("fusion-v1-full-20261204T184537Z");
    expect(provenance.metricsModelId).toBe(provenance.statusModelId);
    expect(provenance.agrees).toBe(true);

    const mismatched = scoringModelAgreement(fullScoringMetricsFixture, {
      ...fullScoringStatusFixture,
      model_id: "fusion-v1-reproduction-20261204T083233Z",
    });
    expect(mismatched.agrees).toBe(false);
  });

  it("reads local test metrics and conformal diagnostics", () => {
    const summary = fusionTestSummary(scoringMetricsFixture);

    expect(summary.modelId).toBe("fusion-v1-reproduction-20261204T083233Z");
    expect(summary.nTest).toBe(2000);
    expect(summary.rocAuc).toBeCloseTo(0.8798799837351341, 10);
    expect(summary.averagePrecision).toBeCloseTo(0.7769963885936225, 10);
    expect(summary.mondrianCoveragePercent).toBe(92.4);
    expect(summary.emptySetCount).toBe(0);
    expect(summary.meanSetSize).toBe(1.328);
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

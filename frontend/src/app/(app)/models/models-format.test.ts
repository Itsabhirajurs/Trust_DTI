import { describe, expect, it } from "vitest";

import {
  baselineRandomFixture,
  baselineTemporalFixture,
  modelEvidenceFixture,
} from "./models-fixtures";
import {
  baselineConformal,
  baselineIntegrity,
  baselinePartitions,
  baselineSetup,
  baselineTestMetrics,
  findSplit,
  formatAuc,
  formatPercent,
  formatSigned,
  fusionSplitCounts,
  modelSplitsToCsv,
  splitDelta,
  splitLabel,
} from "./models-format";

describe("model evidence formatting", () => {
  it("labels the four recorded splits", () => {
    expect(splitLabel("random")).toBe("Random");
    expect(splitLabel("drugcold")).toBe("Drug-cold");
    expect(splitLabel("targetcold")).toBe("Target-cold");
    expect(splitLabel("temporal")).toBe("Temporal");
    expect(splitLabel("unknown")).toBe("unknown");
  });

  it("computes split deltas and null-safe formatting", () => {
    const random = findSplit(modelEvidenceFixture.splits, "random");
    const delta = splitDelta(random);

    expect(delta).toBeCloseTo(0.0567, 4);
    expect(formatSigned(delta)).toBe("+0.0567");
    expect(formatSigned(-0.12)).toBe("-0.1200");
    expect(formatAuc(null)).toBe("Not reported");
    expect(formatPercent(89.38)).toBe("89.38%");
  });

  it("reads fusion split counts from the evidence payload", () => {
    expect(fusionSplitCounts(modelEvidenceFixture.fusion, "random")).toEqual({
      train: 4996,
      calibration: 1000,
      test: 1997,
    });
  });

  it("exports recorded split metrics with sample counts", () => {
    const csv = modelSplitsToCsv(
      modelEvidenceFixture.splits,
      modelEvidenceFixture.fusion,
    );
    const [header, first] = csv.split("\n");

    expect(header).toContain("roc_auc_delta");
    expect(header).toContain("test_rows");
    expect(first).toBe(
      "random,Random,0.8096,0.8663,0.0567,89.38,4996,1000,1997",
    );
    expect(csv.split("\n")).toHaveLength(5);
  });

  it("extracts baseline test metrics and confusion counts", () => {
    const metrics = baselineTestMetrics(baselineRandomFixture.metrics);

    expect(metrics.rocAuc).toBeCloseTo(0.8103330105512029, 10);
    expect(metrics.averagePrecision).toBeCloseTo(0.7296423567267122, 10);
    expect(metrics.nTest).toBe(2000);
    expect(metrics.activeCount).toBe(786);
    expect(metrics.inactiveCount).toBe(1214);
    expect(metrics.confusion).toEqual({
      trueInactive: 941,
      falseActive: 273,
      falseInactive: 238,
      trueActive: 548,
    });
  });

  it("extracts partition composition, setup and integrity", () => {
    const partitions = baselinePartitions(baselineRandomFixture.metrics);
    const setup = baselineSetup(baselineRandomFixture.metrics);
    const integrity = baselineIntegrity(baselineRandomFixture.metrics);

    expect(partitions).toHaveLength(3);
    expect(partitions[2]).toMatchObject({
      key: "test",
      label: "Test",
      actualRows: 2000,
      sampleCap: 2000,
      inactiveCount: 1214,
      activeCount: 786,
    });
    expect(setup.seed).toBe(42);
    expect(setup.featureDimension).toBe(2063);
    expect(setup.threshold).toBe(0.5);
    expect(integrity.passed).toBe(true);
    expect(integrity.checks).toHaveLength(5);
    expect(integrity.checks.every((check) => check.passed)).toBe(true);
  });

  it("extracts conformal diagnostics and temporal values", () => {
    const conformal = baselineConformal(baselineTemporalFixture.metrics);

    expect(conformal.alpha).toBe(0.1);
    expect(conformal.empiricalCoverage).toBe(0.8335);
    expect(conformal.meanSetSize).toBe(1.5765);
    expect(conformal.emptySetCount).toBe(0);
    expect(conformal.singletonSetCount).toBe(847);
    expect(conformal.twoLabelSetCount).toBe(1153);
    expect(conformal.interpretation).toContain("No coverage guarantee");
  });
});

import { describe, expect, it } from "vitest";

import {
  formatAuc,
  formatCount,
  formatPercent,
  formatReportDate,
  splitLabel,
} from "./overview-format";

describe("overview formatting", () => {
  it("formats counts with separators and keeps missing values explicit", () => {
    expect(formatCount(1905586)).toBe("1,905,586");
    expect(formatCount(null)).toBe("Unavailable");
  });

  it("formats split metrics without inventing missing values", () => {
    expect(formatAuc(0.8663)).toBe("0.8663");
    expect(formatAuc(null)).toBe("Not reported");
    expect(formatPercent(89.38)).toBe("89.38%");
    expect(formatPercent(undefined)).toBe("Not reported");
  });

  it("formats the reporting date in UTC", () => {
    expect(formatReportDate("2026-11-29")).toBe("29 November 2026");
    expect(formatReportDate(null)).toBe("date not reported");
  });

  it("uses readable split labels and preserves unknown splits", () => {
    expect(splitLabel("temporal")).toBe("Temporal");
    expect(splitLabel("drugcold")).toBe("Drug-cold");
    expect(splitLabel("future_split")).toBe("future_split");
  });
});

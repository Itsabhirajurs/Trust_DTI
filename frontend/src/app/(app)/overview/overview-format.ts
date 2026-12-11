import type { OverviewData } from "@/lib/api/client";

export type OverviewMetric = OverviewData["metrics"][number];

const numberFormatter = new Intl.NumberFormat("en-GB");
const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const splitLabels: Record<string, string> = {
  random: "Random",
  drugcold: "Drug-cold",
  targetcold: "Target-cold",
  temporal: "Temporal",
};

export const provenanceTone: Record<
  OverviewMetric["provenance"],
  "teal" | "blue" | "purple"
> = {
  measured: "teal",
  curated: "blue",
  predicted: "purple",
};

export const provenanceLabel: Record<OverviewMetric["provenance"], string> = {
  measured: "Measured",
  curated: "Curated",
  predicted: "Predicted",
};

export function formatCount(value: number | null | undefined): string {
  return value == null ? "Unavailable" : numberFormatter.format(value);
}

export function formatAuc(value: number | null | undefined): string {
  return value == null ? "Not reported" : value.toFixed(4);
}

export function formatPercent(value: number | null | undefined): string {
  return value == null ? "Not reported" : `${value.toFixed(2)}%`;
}

export function formatReportDate(value: string | null | undefined): string {
  if (!value) {
    return "date not reported";
  }
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? value : dateFormatter.format(date);
}

export function splitLabel(split: string): string {
  return splitLabels[split] ?? split;
}

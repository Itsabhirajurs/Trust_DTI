const INTERNAL_REPLACEMENTS: Array<[RegExp, string]> = [
  [/original research\s+12\s+checkpoint/gi, "original research checkpoint"],
  [/research\s+12\s+checkpoint/gi, "research checkpoint"],
  [/research\s+12/gi, "research checkpoint"],
  [/\bM[0-3]\b/g, "milestone"],
  [/original Week 12 checkpoint/gi, "original research checkpoint"],
  [/Week 12 execution evidence/gi, "evaluation evidence"],
  [/Week 12 model metrics/gi, "Evaluation model metrics"],
  [/Week 12 pilot metrics/gi, "Evaluation pilot metrics"],
  [/Week 12 release/gi, "Evaluation release"],
  [/Recorded Week 12/gi, "Recorded evaluation"],
  [/Week 12/gi, "evaluation release"],
  [/Week 11 annotation sheets/gi, "blinded annotation set"],
  [/Week 11 annotation/gi, "blinded annotation"],
  [/Week 11 cap/gi, "review budget cap"],
  [/Week 11 packages/gi, "blinded packages"],
  [/Week 11/gi, "blinded annotation"],
  [/Week 10 candidate artifact/gi, "candidate set"],
  [/Week 10 candidates/gi, "candidate set"],
  [/Week 10 candidate/gi, "candidate"],
  [/Week 10/gi, "candidate set"],
  [/Local reproduction/g, "Locally retrained model"],
  [/local reproduction/gi, "locally retrained model"],
  [/Local replica/g, "Locally retrained model"],
  [/local replica/gi, "locally retrained model"],
  [/reproduction manifest/gi, "model manifest"],
  [/Fusion V1 reproduction/gi, "Fusion V1 locally retrained model"],
  [/Rebuild · all seven pages live/gi, "Research dashboard"],
  [/Local research prototype · read-only/gi, "Research dashboard · read-only"],
  [/Sign in/gi, "Sign in"],
];

export function publicText(value: string | null | undefined): string {
  if (!value) {
    return "";
  }
  return INTERNAL_REPLACEMENTS.reduce(
    (text, [pattern, replacement]) => text.replace(pattern, replacement),
    value,
  );
}

export function publicReleaseLabel(reportingWeek?: string | null): string {
  if (!reportingWeek) {
    return "Evaluation release";
  }
  return publicText(reportingWeek);
}

export const evaluationScopeLine =
  "Evidence evaluation covers 48 compound–target pairs across 47 publications; blinded annotation is in progress.";

export const modelSource = {
  original: "Original research checkpoint",
  retrained: "Locally retrained model",
} as const;

export const footerDisclaimer =
  "Research use only · Not a clinical decision tool · Human review required.";

export function sourceLabel(source?: string | null): string {
  return publicText(source ?? "").trim();
}

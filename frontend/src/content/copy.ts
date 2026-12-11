export const appCopy = {
  name: "TrustDTI",
  shortName: "TrustDTI",
  tagline: "Evidence-aware drug–target interaction triage",
  description:
    "A research dashboard for comparing measured, curated, and predicted drug–target evidence without hiding uncertainty.",
  release: "ChEMBL 37 · Open Targets 26.09",
  environment: "Research dashboard · read-only",
  version: "Result app - five evidence views live",
} as const;

export type NavItem = {
  href: string;
  label: string;
  shortLabel: string;
  description: string;
};

export const navItems: NavItem[] = [
  {
    href: "/disease",
    label: "Disease explorer",
    shortLabel: "Disease",
    description: "Inspect one disease and its evidence neighbourhood.",
  },
  {
    href: "/candidates",
    label: "Candidate triage",
    shortLabel: "Candidates",
    description: "Compare nine label-blind candidate pairs.",
  },
  {
    href: "/router",
    label: "Evidence router",
    shortLabel: "Router",
    description: "See how provenance selects an analysis path.",
  },
  {
    href: "/models",
    label: "Model evidence",
    shortLabel: "Models",
    description: "Review recorded metrics, splits, and calibration.",
  },
  {
    href: "/scoring",
    label: "Fusion scoring",
    shortLabel: "Scoring",
    description: "Review stored candidate predictions and recorded test metrics.",
  },
];

export const pageCopy = {
  overview: {
    eyebrow: "Release overview",
    title: "Know what the evidence can support",
    description:
      "TrustDTI keeps measured, curated, and predicted signals separate so reviewers can see where a claim comes from and how far it can travel.",
    chips: [],
  },
  disease: {
    title: "Disease explorer",
    description:
      "Search a disease and inspect its curated proteins, measured compounds, and evidence boundaries.",
    chips: [],
  },
  candidates: {
    title: "Candidate triage",
    description:
      "Compare nine label-blind candidate pairs with conformal uncertainty and curated anchor context.",
    chips: [],
  },
  router: {
    title: "Evidence router",
    description:
      "Inspect the deterministic policy that turns uncertainty and anchor strength into an evidence plan.",
    chips: [],
  },
  models: {
    title: "Model evidence",
    description:
      "Review the preserved Week 12 row-capped Fusion V1 model across random, drug-cold, target-cold and temporal evaluations.",
    chips: [],
  },
  scoring: {
    title: "Fusion scoring",
    description:
      "Score a candidate pair with the local Fusion V1 model and read its uncertainty and provenance.",
    chips: [],
  },
  about: {
    eyebrow: "About TrustDTI",
    title: "A dashboard built around boundaries",
    description:
      "TrustDTI is a research dashboard. It shows evidence provenance and uncertainty so that a reviewer can decide what to inspect next.",
    chips: [],
  },
} as const;

export const boundaries = [
  {
    title: "Label-blind by design",
    body: "The dashboard never assigns a positive or negative label to a pair and never adjudicates a disputed interaction. Candidate ordering is not a truth ranking.",
    tone: "blue" as const,
  },
  {
    title: "Measured, curated, predicted",
    body: "Measured links, curated associations, and model predictions stay visually distinct. A prediction cannot be read as a measurement.",
    tone: "teal" as const,
  },
  {
    title: "Uncertainty is part of the result",
    body: "Conformal sets and calibration are shown next to point estimates. An uncertain pair stays visibly uncertain.",
    tone: "amber" as const,
  },
  {
    title: "Provenance before polish",
    body: "Every number carries a source, split, or run identifier. Held-out evaluation cases and blinded packages are not opened by the dashboard.",
    tone: "purple" as const,
  },
] as const;

export const glossary = [
  {
    term: "Measured link",
    definition:
      "A direct experimental observation, such as a binding or activity measurement. Shown in teal.",
  },
  {
    term: "Curated link",
    definition:
      "An association collected from a curated knowledge base. Shown in blue and kept separate from measurements.",
  },
  {
    term: "Predicted link",
    definition:
      "A model output. Shown in purple and never presented as a measured interaction.",
  },
  {
    term: "Uncertain",
    definition:
      "A result whose conformal set or calibration does not support a confident call. Shown in amber.",
  },
  {
    term: "Conformal set",
    definition:
      "A prediction set that can contain zero, one, or both classes. Larger sets mean less certainty.",
  },
  {
    term: "Split-conformal coverage",
    definition:
      "A conformal method that calibrates separately within groups so coverage can be inspected by subgroup.",
  },
  {
    term: "Cold split",
    definition:
      "An evaluation setting where some drugs, targets, or time periods are held out to test generalization.",
  },
  {
    term: "Evidence router",
    definition:
      "A deterministic rule set that selects an evidence view from provenance. It is not a learned policy.",
  },
  {
    term: "Label-blind candidate",
    definition:
      "A pair shown without a ground-truth label. The dashboard supports human review; it does not reveal or create labels.",
  },
] as const;

export type TourStep = {
  title: string;
  body: string;
  href?: string;
  linkLabel?: string;
};

export const tourSteps: TourStep[] = [
  {
    title: "A guided read of the evidence",
    body: "This short tour follows the five result views, not a product pitch. No step hides content or asks you to choose a conclusion. Skip it and reopen it from Guide.",
  },
  {
    title: "Follow one disease",
    body: "The disease explorer keeps curated associations apart from measured compound links so provenance stays visible.",
    href: "/disease",
    linkLabel: "Open disease explorer",
  },
  {
    title: "Compare candidates without labels",
    body: "Candidate triage shows conformal state, probability, and curated anchor together. The order is a review aid, not a truth ranking.",
    href: "/candidates",
    linkLabel: "Open candidate triage",
  },
  {
    title: "See how provenance selects a path",
    body: "The router applies deterministic rules. It is inspectable policy, not a learned decision or an LLM.",
    href: "/router",
    linkLabel: "Open evidence router",
  },
  {
    title: "Read the model in context",
    body: "Model evidence separates splits and shows recorded metrics next to the local replica identity and its limits.",
    href: "/models",
    linkLabel: "Open model evidence",
  },
  {
    title: "Score one pair, then stop at triage",
    body: "Fusion scoring returns a probability and a conformal set. A human reviewer decides what to inspect next; the result app does not adjudicate.",
    href: "/scoring",
    linkLabel: "Open fusion scoring",
  },
];

export const contextHelp = {
  uncertainty: {
    term: "Uncertainty",
    definition:
      "A conformal set can be empty, hold one class, or hold both classes. A wider set means the model is less certain, not that the pair is negative.",
  },
  conformalSet: {
    term: "Conformal state",
    definition:
      "The prediction set for a pair. ACTIVE only and INACTIVE only are confident singleton sets; uncertain means both classes remain possible.",
  },
  anchorTier: {
    term: "Anchor tier",
    definition:
      "A strength band for the curated protein-disease association. It is curated evidence, not a predicted disease association or proof of treatment.",
  },
  provenance: {
    term: "Provenance",
    definition:
      "The source and split behind a number. Measured, curated, and predicted evidence are never merged into one unlabelled score.",
  },
  coldSplit: {
    term: "Cold split",
    definition:
      "An evaluation setting that holds out drugs, targets, or time periods to test a harder kind of generalisation.",
  },
  mondrianConformal: {
    term: "Split-conformal coverage",
    definition:
      "The saved Week 12 Fusion V1 predictor applies one split-specific nonconformity threshold at alpha 0.10. Reported coverage is empirical on its held-out pilot sample, not a guarantee under distribution shift.",
  },
  probability: {
    term: "p(ACTIVE)",
    definition:
      "A class probability from a named model and split. Read it with the conformal state and provenance, never as a confirmed interaction.",
  },
} as const;

export type ContextHelpKey = keyof typeof contextHelp;

export const helpCopy = {
  trigger: "Guide",
  title: "Guide and glossary",
  description:
    "New here? Take the short tour, search a term, or check the keyboard shortcuts. The guide never blocks a page.",
  tourTitle: "Guided tour",
  tourBody:
    "Six short steps follow the result views. You can skip at any point, and the tour will remember where you stopped.",
  startTour: "Start the tour",
  resumeTour: "Resume the tour",
  glossaryTitle: "Glossary",
  searchLabel: "Search glossary",
  searchPlaceholder: "Search a term or definition",
  noResults: "No glossary entries match that search.",
  keyboardTitle: "Keyboard",
  shortcuts: [
    { keys: "?", label: "Open this guide" },
    { keys: "Esc", label: "Close the guide or skip the tour" },
    { keys: "Left / Right", label: "Move between tour steps" },
    { keys: "Tab", label: "Move through controls in order" },
  ],
  boundaryNote:
    "The guide explains the interface. Scientific boundaries are documented on the project website.",
} as const;

export const commonCopy = {
  searchPlaceholder: "Search disease, compound, or pair",
  searchHint: "Search the current release.",
  filters: "Filters",
  reset: "Reset",
  apply: "Apply",
  exportCsv: "Export CSV",
  retry: "Try again",
  loading: "Loading",
  noResults: "No matching records",
  noResultsBody:
    "Adjust the filters or search term. The current release only contains the records shown in the data manifest.",
  readMore: "Read more",
  viewDetails: "View details",
  backToOverview: "Back to overview",
  storybook: "Component gallery",
  boundaryPanel: "Scientific boundaries",
  footerNote:
    "Research use only · Not a clinical decision tool · Human review required.",
} as const;

export const emptyStates = {
  noData: {
    title: "No data loaded",
    body: "Start the read-only API service and refresh. The interface will show a clear error rather than an empty chart.",
  },
  noCandidates: {
    title: "No candidates match",
    body: "Clear one or more filters to see the nine label-blind candidate pairs.",
  },
  noDisease: {
    title: "Choose a disease",
    body: "Search for a disease to inspect its evidence neighbourhood.",
  },
} as const;



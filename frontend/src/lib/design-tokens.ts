export const palette = [
  { name: "Ink", token: "--color-ink", value: "#183153", use: "Primary text, headings" },
  { name: "Blue", token: "--color-blue", value: "#2876b9", use: "Curated evidence, primary actions" },
  { name: "Teal", token: "--color-teal", value: "#159b85", use: "Measured evidence, success" },
  { name: "Amber", token: "--color-amber", value: "#d99235", use: "Uncertainty, caution" },
  { name: "Red", token: "--color-red", value: "#b24a4a", use: "Negative evidence, errors" },
  { name: "Purple", token: "--color-purple", value: "#7856a6", use: "Predictions, model output" },
  { name: "Background", token: "--color-bg", value: "#f2f6fa", use: "App canvas" },
  { name: "Surface", token: "--color-surface", value: "#ffffff", use: "Cards, panels" },
  { name: "Border", token: "--color-border", value: "#d7e0ea", use: "Dividers, card borders" },
  { name: "Muted", token: "--color-muted", value: "#5f6e81", use: "Secondary text" },
] as const;

export const semanticColours = [
  { name: "Measured", value: "#159b85", className: "bg-teal" },
  { name: "Curated", value: "#2876b9", className: "bg-blue" },
  { name: "Predicted", value: "#7856a6", className: "bg-purple" },
  { name: "Uncertain", value: "#d99235", className: "bg-amber" },
  { name: "Negative", value: "#b24a4a", className: "bg-red" },
] as const;

export const typeScale = [
  { name: "Display", size: 40, className: "text-[40px] leading-[1.1]", sample: "TrustDTI" },
  { name: "H1", size: 32, className: "text-[32px] leading-[1.15]", sample: "Evidence overview" },
  { name: "H2", size: 24, className: "text-2xl leading-tight", sample: "Candidate triage" },
  { name: "H3", size: 18, className: "text-lg leading-snug", sample: "Provenance summary" },
  { name: "Body", size: 16, className: "text-base leading-7", sample: "Separate measured, curated, and predicted evidence." },
  { name: "Small", size: 14, className: "text-sm leading-6", sample: "Updated from the local release manifest." },
  { name: "Caption", size: 12, className: "text-xs leading-5", sample: "Pilot results · one run per split" },
] as const;

export const motionTokens = [
  { name: "Micro", duration: 120, use: "Press, hover, focus" },
  { name: "Standard", duration: 180, use: "Menus, tabs, toasts" },
  { name: "Overlay", duration: 240, use: "Dialogs, drawers" },
  { name: "Chart", duration: 320, use: "Chart entrance, page sections" },
  { name: "Count-up", duration: 600, use: "Single metric reveal" },
] as const;

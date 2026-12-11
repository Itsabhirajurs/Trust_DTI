import type { Metadata } from "next";

import { ScoringContent } from "./scoring-content";

export const metadata: Metadata = {
  title: "Fusion scoring",
};

export default function ScoringPage() {
  return <ScoringContent />;
}

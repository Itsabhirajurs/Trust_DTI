import type { Metadata } from "next";

import { CandidatesContent } from "./candidates-content";

export const metadata: Metadata = {
  title: "Candidate triage",
};

export default function CandidatesPage() {
  return <CandidatesContent />;
}

import type { Metadata } from "next";

import { ModelsContent } from "./models-content";

export const metadata: Metadata = {
  title: "Model evidence",
};

export default function ModelsPage() {
  return <ModelsContent />;
}

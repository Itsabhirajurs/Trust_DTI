import type { Metadata } from "next";

import { RouterContent } from "./router-content";

export const metadata: Metadata = {
  title: "Evidence router",
};

export default function RouterPage() {
  return <RouterContent />;
}

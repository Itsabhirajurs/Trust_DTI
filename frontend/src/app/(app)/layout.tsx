// Provenance: D-031. AI-assisted dashboard implementation; human-authored
// scientific modules imported here retain their D-024 headers.
import { AppShell } from "@/components/app-shell";

export default function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <AppShell>{children}</AppShell>;
}

"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronRight,
  Dna,
  FlaskConical,
  LineChart,
  Menu,
  Network,
  Route,
  ShieldCheck,
} from "lucide-react";

import { BrandLockup, BrandMark } from "@/components/brand";
import { GuidedTour } from "@/components/guided-tour";
import { HelpCenter } from "@/components/help-center";
import { RouteAnnouncer } from "@/components/route-announcer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { appCopy, commonCopy, navItems } from "@/content/copy";
import { cn } from "@/lib/utils";

const navIconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  "/disease": Network,
  "/candidates": FlaskConical,
  "/router": Route,
  "/models": LineChart,
  "/scoring": Dna,
};

function navLabelForPath(pathname: string | null) {
  if (!pathname) return appCopy.name;
  const item = navItems.find((entry) => pathname.startsWith(entry.href));
  return item?.label ?? appCopy.name;
}

function NavLinks({
  pathname,
  onNavigate,
}: {
  pathname: string | null;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label="Primary" className="space-y-1">
      {navItems.map((item) => {
        const Icon = navIconMap[item.href] ?? FlaskConical;
        const active = pathname === item.href || pathname?.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group flex items-center gap-3 rounded-md px-3 py-2.5 transition-colors",
              active
                ? "bg-blue-soft text-ink"
                : "text-muted hover:bg-[#f0f5fa] hover:text-ink",
            )}
          >
            <span
              className={cn(
                "flex size-8 shrink-0 items-center justify-center rounded-sm transition-colors",
                active
                  ? "bg-blue text-white shadow-sm"
                  : "bg-[#eef3f8] text-muted group-hover:text-ink",
              )}
            >
              <Icon className="size-4" aria-hidden />
            </span>
            <span className={cn("min-w-0 text-sm font-semibold leading-5", active ? "text-ink" : "text-ink/85")}>
              {item.label}
            </span>
            {active ? (
              <ChevronRight className="ml-auto size-4 shrink-0 text-blue" aria-hidden />
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}

function SidebarContent({
  pathname,
  onNavigate,
}: {
  pathname: string | null;
  onNavigate?: () => void;
}) {
  return (
    <>
      <div className="flex items-center justify-between px-5 py-5">
        <Link
          href="/candidates"
          className="rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue"
          onClick={onNavigate}
        >
          <BrandLockup />
        </Link>
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-4">
        <NavLinks pathname={pathname} onNavigate={onNavigate} />
      </div>

    </>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const label = navLabelForPath(pathname);

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to content
      </a>

      <RouteAnnouncer />

      <div className="min-h-screen lg:pl-[272px]">
        <aside
          aria-label="App sidebar"
          className="fixed inset-y-0 left-0 z-40 hidden w-[272px] flex-col border-r border-border bg-surface/95 backdrop-blur lg:flex"
        >
          <SidebarContent pathname={pathname} />
        </aside>

        <div className="flex min-h-screen min-w-0 flex-col">
          <header className="sticky top-0 z-30 border-b border-border bg-bg/85 backdrop-blur">
            <div className="mx-auto flex h-16 w-full max-w-[1440px] items-center gap-3 px-4 sm:px-6 lg:px-8">
              <Sheet>
                <SheetTrigger asChild>
                  <Button
                    variant="secondary"
                    size="icon"
                    className="lg:hidden"
                    aria-label="Open menu"
                  >
                    <Menu aria-hidden />
                  </Button>
                </SheetTrigger>
                <SheetContent className="p-0">
                  <SheetTitle className="sr-only">TrustDTI menu</SheetTitle>
                  <SheetDescription className="sr-only">
                    Primary navigation and release information.
                  </SheetDescription>
                  <div className="flex h-full flex-col">
                    <SidebarContent pathname={pathname} />
                  </div>
                </SheetContent>
              </Sheet>

              <div className="flex min-w-0 items-center gap-2 lg:hidden">
                <BrandMark size={30} />
              </div>

              <div className="hidden min-w-0 items-center gap-2 sm:flex">
                <span className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
                  TrustDTI
                </span>
                <ChevronRight className="size-3.5 text-muted-soft" aria-hidden />
                <span className="truncate text-sm font-semibold text-ink">
                  {label}
                </span>
              </div>

              <div className="ml-auto flex items-center gap-2">
                <Badge tone="neutral" className="hidden md:inline-flex" dot>
                  {appCopy.release}
                </Badge>
                <HelpCenter />
              </div>
            </div>
          </header>

          <main
            id="main"
            className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
          >
            {children}
          </main>

          <footer className="border-t border-border bg-surface/60">
            <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-2 px-4 py-5 text-xs leading-5 text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
              <p>{appCopy.tagline}</p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <p className="text-muted">{commonCopy.footerNote}</p>
                <a
                  className="inline-flex items-center gap-1.5 font-semibold text-blue underline-offset-4 hover:underline"
                  href="/#about"
                  target="_blank"
                  rel="noreferrer"
                >
                  <ShieldCheck className="size-3.5" aria-hidden />
                  About &amp; scientific boundaries
                </a>
              </div>
            </div>
          </footer>
        </div>
      </div>
      <GuidedTour />
    </>
  );
}



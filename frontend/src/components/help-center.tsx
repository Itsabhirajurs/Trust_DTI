"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  CircleHelp,
  Compass,
  Search,
  ShieldCheck,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { glossary, helpCopy } from "@/content/copy";

import {
  readTourState,
  TOUR_START_EVENT,
  type TourStartDetail,
} from "./guided-tour-state";

function isTypingTarget(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null;
  return Boolean(
    element?.closest("input, textarea, select, [contenteditable='true']"),
  );
}

export function HelpCenter({
  defaultOpen = false,
}: {
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [query, setQuery] = useState("");
  const [resumeStep, setResumeStep] = useState<number | null>(null);
  const pendingTourRef = useRef<boolean | null>(null);

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if (event.key !== "?" || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      if (
        isTypingTarget(event.target) ||
        document.querySelector('[role="dialog"][data-state="open"]')
      ) {
        return;
      }
      event.preventDefault();
      const saved = readTourState();
      setResumeStep(
        saved?.status === "in_progress" ? Math.max(saved.step, 0) : null,
      );
      setOpen(true);
    }

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  const filteredGlossary = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return glossary;
    return glossary.filter(
      (entry) =>
        entry.term.toLowerCase().includes(needle) ||
        entry.definition.toLowerCase().includes(needle),
    );
  }, [query]);

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) return;
    const saved = readTourState();
    setResumeStep(
      saved?.status === "in_progress" ? Math.max(saved.step, 0) : null,
    );
    setQuery("");
  }

  function launchTour(resume: boolean) {
    pendingTourRef.current = resume;
    setOpen(false);
  }

  const canResume = resumeStep !== null && resumeStep > 0;

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetTrigger asChild>
        <Button
          variant="secondary"
          size="sm"
          aria-label="Open guide and glossary"
          aria-keyshortcuts="?"
          title="Guide (?)"
        >
          <CircleHelp aria-hidden />
          <span className="hidden sm:inline">{helpCopy.trigger}</span>
        </Button>
      </SheetTrigger>
      <SheetContent
        side="right"
        className="w-[92%] max-w-md p-0"
        onCloseAutoFocus={(event) => {
          if (pendingTourRef.current === null) return;
          const resume = pendingTourRef.current;
          pendingTourRef.current = null;
          event.preventDefault();
          window.setTimeout(() => {
            window.dispatchEvent(
              new CustomEvent<TourStartDetail>(TOUR_START_EVENT, {
                detail: { resume },
              }),
            );
          }, 0);
        }}
      >
        <div className="border-b border-border px-5 py-5 pr-12">
          <SheetTitle className="flex items-center gap-2 text-lg font-semibold text-ink">
            <BookOpen className="size-4 text-blue" aria-hidden />
            {helpCopy.title}
          </SheetTitle>
          <SheetDescription className="mt-1.5 text-sm leading-6 text-muted">
            {helpCopy.description}
          </SheetDescription>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          <section aria-labelledby="help-tour-title" className="space-y-2">
            <h3
              id="help-tour-title"
              className="text-sm font-semibold text-ink"
            >
              {helpCopy.tourTitle}
            </h3>
            <p className="text-sm leading-6 text-muted">{helpCopy.tourBody}</p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button size="sm" onClick={() => launchTour(false)}>
                <Compass aria-hidden />
                {helpCopy.startTour}
              </Button>
              {canResume ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => launchTour(true)}
                >
                  {helpCopy.resumeTour} - step {resumeStep + 1}
                </Button>
              ) : null}
            </div>
          </section>

          <section aria-labelledby="help-glossary-title" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3
                id="help-glossary-title"
                className="text-sm font-semibold text-ink"
              >
                {helpCopy.glossaryTitle}
              </h3>
              <Badge tone="neutral" size="sm">
                {filteredGlossary.length} terms
              </Badge>
            </div>
            <div>
              <label htmlFor="glossary-search" className="sr-only">
                {helpCopy.searchLabel}
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-soft"
                  aria-hidden
                />
                <Input
                  id="glossary-search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={helpCopy.searchPlaceholder}
                  className="pl-9"
                />
              </div>
            </div>
            {filteredGlossary.length ? (
              <dl className="divide-y divide-border rounded-md border border-border">
                {filteredGlossary.map((entry) => (
                  <div key={entry.term} className="px-3 py-2.5">
                    <dt className="text-sm font-semibold text-ink">
                      {entry.term}
                    </dt>
                    <dd className="mt-1 text-xs leading-5 text-muted">
                      {entry.definition}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="rounded-md border border-border bg-[#fbfdfe] px-3 py-2.5 text-sm text-muted">
                {helpCopy.noResults}
              </p>
            )}
          </section>

          <section aria-labelledby="help-keyboard-title" className="space-y-2">
            <h3
              id="help-keyboard-title"
              className="text-sm font-semibold text-ink"
            >
              {helpCopy.keyboardTitle}
            </h3>
            <ul className="space-y-2">
              {helpCopy.shortcuts.map((shortcut) => (
                <li
                  key={shortcut.keys}
                  className="flex items-center justify-between gap-3 text-sm"
                >
                  <span className="text-muted">{shortcut.label}</span>
                  <kbd className="rounded-sm border border-border bg-[#f7fafc] px-2 py-0.5 text-[11px] font-semibold text-ink">
                    {shortcut.keys}
                  </kbd>
                </li>
              ))}
            </ul>
          </section>

          <p className="flex gap-2 rounded-md border border-border bg-[#fbfdfe] p-3 text-xs leading-5 text-muted">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-teal" aria-hidden />
            {helpCopy.boundaryNote}
          </p>

          <SheetClose asChild>
            <Button variant="secondary" full asChild>
              <a href="/#about" target="_blank" rel="noreferrer">
                Read provenance and boundaries
              </a>
            </Button>
          </SheetClose>
        </div>
      </SheetContent>
    </Sheet>
  );
}

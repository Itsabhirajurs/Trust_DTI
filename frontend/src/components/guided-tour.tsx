"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, ArrowRight, Compass, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { tourSteps } from "@/content/copy";

import {
  readTourState,
  resumeTourStep,
  TOUR_START_EVENT,
  writeTourState,
  type TourStartDetail,
} from "./guided-tour-state";

const TOTAL_STEPS = tourSteps.length;

function stepAnnouncement(step: number): string {
  return `Step ${step + 1} of ${TOTAL_STEPS}: ${tourSteps[step]?.title ?? ""}`;
}

export function GuidedTour() {
  const pathname = usePathname() ?? "";
  const [active, setActive] = useState(false);
  const [step, setStep] = useState(0);
  const [announcement, setAnnouncement] = useState("");
  const [focusRequest, setFocusRequest] = useState(0);
  const cardRef = useRef<HTMLElement>(null);
  const autoTimerRef = useRef<number | null>(null);
  const focusOnOpenRef = useRef(false);

  useEffect(() => {
    const saved = readTourState();
    if (saved) {
      if (saved.status === "in_progress") {
        const next = Math.min(saved.step, TOTAL_STEPS - 1);
        setStep(next);
        setActive(true);
        setAnnouncement(stepAnnouncement(next));
      }
      return;
    }

    autoTimerRef.current = window.setTimeout(() => {
      autoTimerRef.current = null;
      setStep(0);
      setActive(true);
      setAnnouncement(stepAnnouncement(0));
      writeTourState({ status: "in_progress", step: 0 });
    }, 900);

    return () => {
      if (autoTimerRef.current !== null) {
        window.clearTimeout(autoTimerRef.current);
        autoTimerRef.current = null;
      }
    };
  }, [pathname]);

  useEffect(() => {
    function handleStart(event: Event) {
      if (autoTimerRef.current !== null) {
        window.clearTimeout(autoTimerRef.current);
        autoTimerRef.current = null;
      }
      const detail = (event as CustomEvent<TourStartDetail>).detail;
      const saved = readTourState();
      const next = Math.min(
        resumeTourStep(saved, Boolean(detail?.resume)),
        TOTAL_STEPS - 1,
      );
      setStep(next);
      setActive(true);
      focusOnOpenRef.current = true;
      setFocusRequest((value) => value + 1);
      setAnnouncement(stepAnnouncement(next));
      writeTourState({ status: "in_progress", step: next });
    }

    window.addEventListener(TOUR_START_EVENT, handleStart);
    return () => window.removeEventListener(TOUR_START_EVENT, handleStart);
  }, []);

  useEffect(() => {
    if (!active || !focusOnOpenRef.current) return;
    focusOnOpenRef.current = false;
    cardRef.current?.focus();
  }, [active, focusRequest]);

  const goNext = useCallback(() => {
    if (step >= TOTAL_STEPS - 1) {
      setActive(false);
      setAnnouncement("Guided tour complete.");
      writeTourState({ status: "completed", step: TOTAL_STEPS - 1 });
      return;
    }
    const next = step + 1;
    setStep(next);
    setAnnouncement(stepAnnouncement(next));
    writeTourState({ status: "in_progress", step: next });
  }, [step]);

  const goBack = useCallback(() => {
    if (step <= 0) return;
    const next = step - 1;
    setStep(next);
    setAnnouncement(stepAnnouncement(next));
    writeTourState({ status: "in_progress", step: next });
  }, [step]);

  const skip = useCallback(() => {
    setActive(false);
    setAnnouncement("Guided tour dismissed. Reopen it from Guide.");
    writeTourState({ status: "dismissed", step });
  }, [step]);

  useEffect(() => {
    if (!active) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (document.querySelector('[role="dialog"][data-state="open"]')) return;
      const target = event.target as HTMLElement | null;
      if (
        target?.closest(
          "input, textarea, select, [contenteditable='true']",
        )
      ) {
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        goNext();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        goBack();
      } else if (event.key === "Escape") {
        event.preventDefault();
        skip();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [active, goBack, goNext, skip]);

  const current = tourSteps[step] ?? tourSteps[0];
  const progress = ((step + 1) / TOTAL_STEPS) * 100;
  const lastStep = step >= TOTAL_STEPS - 1;

  return (
    <>
      <div aria-live="polite" aria-atomic="true" role="status" className="sr-only">
        {announcement}
      </div>
      {active && current ? (
        <aside
          ref={cardRef}
          tabIndex={-1}
          aria-labelledby="guided-tour-title"
          className="fixed bottom-4 right-4 z-40 w-[calc(100%_-_2rem)] max-w-sm rounded-lg border border-border bg-surface p-4 shadow-overlay outline-none animate-slide-in-right focus-visible:ring-2 focus-visible:ring-blue motion-reduce:animate-none"
        >
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-blue">
              <Compass className="size-3.5" aria-hidden />
              Tour {step + 1} / {TOTAL_STEPS}
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={skip}
              aria-label="Skip guided tour"
            >
              Skip
              <X aria-hidden />
            </Button>
          </div>

          <h2
            id="guided-tour-title"
            className="mt-2 text-base font-semibold leading-snug text-ink"
          >
            {current.title}
          </h2>
          <p className="mt-1.5 text-sm leading-6 text-muted">{current.body}</p>

          {current.href && current.linkLabel ? (
            <Button variant="secondary" size="sm" className="mt-3" asChild>
              <Link href={current.href}>
                {current.linkLabel}
                <ArrowRight aria-hidden />
              </Link>
            </Button>
          ) : null}

          <div
            role="progressbar"
            aria-label="Tour progress"
            aria-valuemin={1}
            aria-valuemax={TOTAL_STEPS}
            aria-valuenow={step + 1}
            className="mt-4 h-1.5 overflow-hidden rounded-full bg-[#e8eff6]"
          >
            <div
              className="h-full rounded-full bg-blue transition-[width] duration-200"
              style={{ width: `${progress}%` }}
            />
          </div>

          <div className="mt-3 flex items-center justify-between gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={goBack}
              disabled={step === 0}
            >
              <ArrowLeft aria-hidden />
              Back
            </Button>
            <div className="flex items-center gap-2">
              <span className="hidden text-[11px] text-muted sm:inline">
                Left / Right keys
              </span>
              <Button size="sm" onClick={goNext}>
                {lastStep ? "Finish" : "Next"}
                {lastStep ? null : <ArrowRight aria-hidden />}
              </Button>
            </div>
          </div>
        </aside>
      ) : null}
    </>
  );
}

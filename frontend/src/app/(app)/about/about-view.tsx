"use client";

import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BookOpen,
  Boxes,
  CheckCircle2,
  ClipboardCheck,
  Cpu,
  Database,
  FileText,
  FlaskConical,
  GitBranch,
  RefreshCw,
  Server,
  ShieldCheck,
  XCircle,
} from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { MetricCard } from "@/components/ui/metric-card";
import { PageHeader, SectionHeader } from "@/components/ui/page-header";
import { SkeletonText } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { boundaries, glossary, pageCopy } from "@/content/copy";
import { publicReleaseLabel } from "@/content/public-labels";
import type {
  ApiMeta,
  FusionStatusData,
  HealthData,
  OverviewData,
} from "@/lib/api/client";

import {
  annotationState,
  artifactSummary,
  formatGenerated,
  formatRowCount,
  fusionSummary,
  healthSummary,
  retrievalSummary,
} from "./about-format";

const canDo = [
  "Show measured, curated, and predicted evidence side by side.",
  "Expose uncertainty through conformal sets and calibration context.",
  "Explain why a deterministic router chose an evidence plan.",
  "Support a human reviewer with provenance-first tables and charts.",
];

const cannotDo = [
  "Assign a positive or negative label to a pair.",
  "Adjudicate a disputed interaction or review held-out evaluation cases.",
  "Turn a prediction into a measured interaction.",
  "Recommend a treatment or claim clinical validity.",
];

const releaseNotes = [
  {
    label: "Build",
    title: "Scientific foundation",
    body: "A shared design system, typed evidence views, read-only data access and tested API contracts.",
  },
  {
    label: "Pages",
    title: "Seven connected views",
    body: "Overview, Disease, Candidates, Router, Models, Scoring and About share one evidence surface.",
  },
  {
    label: "Next",
    title: "Review and handover",
    body: "Browser and accessibility review, reviewer feedback, then a documented handover.",
  },
];

const showAiDisclosure =
  process.env.NEXT_PUBLIC_SHOW_AI_DISCLOSURE === "true";

export function AboutHeader() {
  const copy = pageCopy.about;

  return (
    <PageHeader
      title={copy.title}
      description={copy.description}
      chips={[...copy.chips]}
      actions={
        <>
          <Button asChild>
            <Link href="/overview">
              <Activity aria-hidden />
              Overview
            </Link>
          </Button>
          <Button variant="secondary" asChild>
            <Link href="/models">
              <ShieldCheck aria-hidden />
              Model evidence
            </Link>
          </Button>
        </>
      }
    />
  );
}

export function AboutView({
  health = null,
  healthPending = false,
  healthError = null,
  fusionStatus = null,
  fusionPending = false,
  fusionError = null,
  overview = null,
  overviewPending = false,
  overviewError = null,
  meta = null,
  onRetry,
}: {
  health?: HealthData | null;
  healthPending?: boolean;
  healthError?: unknown;
  fusionStatus?: FusionStatusData | null;
  fusionPending?: boolean;
  fusionError?: unknown;
  overview?: OverviewData | null;
  overviewPending?: boolean;
  overviewError?: unknown;
  meta?: ApiMeta | null;
  onRetry: () => void;
}) {
  const status = healthSummary(health, healthPending);
  const artifacts = artifactSummary(health);
  const fusion = fusionSummary(fusionStatus);
  const retrieval = retrievalSummary(overview);
  const hasError = Boolean(healthError || fusionError || overviewError);

  return (
    <div className="space-y-8">
      <AboutHeader />

      <Alert tone="warning" title="Human annotation is in progress">
        Retrieval evidence annotation remains in progress. {annotationState.label}{" "}
        are not yet adjudicated. The dashboard does not fill that gap, and final
        report result sections stay blocked until a human annotation and
        adjudication pass is complete.
      </Alert>

      <section aria-labelledby="about-status-title" className="space-y-3">
        <SectionHeader
          id="about-status-title"
          title="System status"
          description="Read from the read-only API. If the service is down, the page keeps its static provenance and boundaries instead of inventing values."
          icon={<Activity />}
          actions={
            <Button variant="ghost" size="sm" onClick={onRetry}>
              <RefreshCw aria-hidden />
              Refresh
            </Button>
          }
        />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            label="API service"
            value={healthPending ? "Loading" : status.label}
            note={status.detail}
            icon={Server}
            tone={status.tone}
          />
          <MetricCard
            label="Data release"
            value="ChEMBL 37"
            note="Open Targets 26.09"
            icon={Database}
            tone="blue"
          />
          <MetricCard
            label="Data artifacts"
            value={
              healthPending
                ? "Loading"
                : health
                  ? `${artifacts.present} / ${artifacts.total}`
                  : "Unavailable"
            }
            note={
              healthPending
                ? "Checking the data manifest"
                : health
                  ? artifacts.missing
                    ? `${artifacts.missing} missing`
                    : "All listed artifacts present"
                  : "No health response"
            }
            icon={Boxes}
            tone={
              health && artifacts.missing ? "amber" : health ? "teal" : "red"
            }
          />
          <MetricCard
            label="Week 12 Fusion V1 model"
            value={fusionPending ? "Loading" : fusion.label}
            note={fusion.detail}
            icon={Cpu}
            tone={fusionPending ? "neutral" : fusion.tone}
          />
        </div>
        <p className="text-xs leading-5 text-muted">
          System metadata generated {formatGenerated(meta?.generated_at)}. Release:{" "}
          <span className="font-medium text-ink">
            {publicReleaseLabel(health?.release)}
          </span>
          . The scorer uses the preserved Week 12 model checkpoints. These are row-capped pilot models, not externally validated models.
        </p>
      </section>

      {hasError ? (
        <Alert
          tone="neutral"
          title="Some live metadata could not load"
          action={
            <Button variant="secondary" size="sm" onClick={onRetry}>
              Try again
            </Button>
          }
        >
          <p>
            The page still shows the static provenance, boundaries and glossary.
            No metrics are substituted when the API is unavailable.
          </p>
        </Alert>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="min-w-0 overflow-hidden lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border/80 px-5 py-4">
            <div className="flex items-center gap-2">
              <Boxes className="size-4 text-blue" aria-hidden />
              <h2 className="text-base font-semibold text-ink">
                Artifact health
              </h2>
            </div>
            <Badge
              tone={
                healthPending
                  ? "neutral"
                  : health && !artifacts.missing
                    ? "teal"
                    : "amber"
              }
              size="sm"
              dot
            >
              {healthPending
                ? "Checking"
                : health && !artifacts.missing
                  ? "Complete"
                  : "Needs attention"}
            </Badge>
          </div>
          {healthPending ? (
            <div className="p-5">
              <SkeletonText lines={6} />
            </div>
          ) : health ? (
            <Table>
              <TableCaption className="sr-only">
                Artifact presence and row counts. Missing artifacts are
                shown explicitly and are not replaced with zero.
              </TableCaption>
              <TableHeader>
                <TableRow>
                  <TableHead>Artifact</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Rows</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {health.artifacts.map((artifact) => (
                  <TableRow key={artifact.name}>
                    <TableCell className="font-medium text-ink">
                      {artifact.name}
                    </TableCell>
                    <TableCell>
                      <Badge
                        tone={artifact.present ? "teal" : "amber"}
                        size="sm"
                        dot
                      >
                        {artifact.present ? "Present" : "Missing"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatRowCount(artifact.rows)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="p-5">
              <p className="text-sm leading-6 text-muted">
                The artifact manifest is not available. Start the API and
                refresh.
              </p>
            </div>
          )}
        </Card>

        <Card className="min-w-0 p-5 lg:col-span-5">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="size-4 text-purple" aria-hidden />
            <h2 className="text-base font-semibold text-ink">
              Retrieval pilot
            </h2>
          </div>
          {overviewPending ? (
            <div className="mt-4">
              <SkeletonText lines={6} />
            </div>
          ) : overview ? (
            <>
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex items-center justify-between gap-3 border-b border-border/70 pb-2.5">
                  <dt className="text-muted">Label-blind candidates</dt>
                  <dd className="font-semibold tabular-nums text-ink">
                    {formatRowCount(retrieval.candidateCount)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 border-b border-border/70 pb-2.5">
                  <dt className="text-muted">Document cap</dt>
                  <dd className="font-semibold tabular-nums text-ink">
                    {retrieval.budgetCap ?? "-"} per candidate
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 border-b border-border/70 pb-2.5">
                  <dt className="text-muted">Strategy exposures</dt>
                  <dd className="font-semibold tabular-nums text-ink">
                    {formatRowCount(retrieval.exposures)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 border-b border-border/70 pb-2.5">
                  <dt className="text-muted">Unique reviewed pairs</dt>
                  <dd className="font-semibold tabular-nums text-ink">
                    {formatRowCount(retrieval.uniquePairs)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted">Initial review labels</dt>
                  <dd className="text-right text-xs font-medium text-ink">
                    {retrieval.support ?? "-"} SUPPORT ·{" "}
                    {retrieval.unknown ?? "-"} UNKNOWN ·{" "}
                    {retrieval.contradict ?? "-"} CONTRADICT
                  </dd>
                </div>
              </dl>
              <div className="mt-4 rounded-md border border-border bg-[#f8fbfd] p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-ink">
                    Adaptive benefit claim
                  </p>
                  <Badge
                    tone={
                      retrieval.benefitSupported ? "teal" : "amber"
                    }
                    size="sm"
                    dot
                  >
                    {retrieval.benefitSupported ? "Supported" : "Not supported"}
                  </Badge>
                </div>
                <p className="mt-1.5 text-[11px] leading-5 text-muted">
                  These are exposures, not independent publications. The full{" "}
                  {annotationState.label} are not yet adjudicated and are separate from
                  the eight-pair initial review.
                </p>
              </div>
            </>
          ) : (
            <p className="mt-4 text-sm leading-6 text-muted">
              Retrieval-pilot counts are not available. No substitute numbers are
              shown.
            </p>
          )}
        </Card>
      </div>

      <section className="space-y-3">
        <SectionHeader
          title="Scientific boundaries"
          description="These rules apply to every page. They are stated once, here, and linked from the app shell."
          icon={<ShieldCheck />}
        />
        <div className="grid gap-3 md:grid-cols-2">
          {boundaries.map((boundary) => (
            <Card key={boundary.title} className="p-5">
              <Badge tone={boundary.tone} dot>
                Boundary
              </Badge>
              <h3 className="mt-3 text-base font-semibold">{boundary.title}</h3>
              <p className="mt-1.5 text-sm leading-6 text-muted">
                {boundary.body}
              </p>
            </Card>
          ))}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="min-w-0 p-5 lg:col-span-5 sm:p-6">
          <div className="flex items-center gap-2">
            <Database className="size-4 text-blue" aria-hidden />
            <h2 className="text-base font-semibold">Provenance</h2>
          </div>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex items-start justify-between gap-3 border-b border-border/70 pb-3">
              <dt className="text-muted">Data release</dt>
              <dd className="text-right font-semibold text-ink">
                ChEMBL 37
                <br />
                Open Targets 26.09
              </dd>
            </div>
            <div className="flex items-start justify-between gap-3 border-b border-border/70 pb-3">
              <dt className="text-muted">Annotation set</dt>
              <dd className="text-right font-semibold text-ink">
                {annotationState.label}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-3 border-b border-border/70 pb-3">
              <dt className="text-muted">Retrained model</dt>
              <dd className="max-w-[220px] break-all text-right font-mono text-[11px] leading-5 text-ink">
                {fusionStatus?.model_id ?? "Not reported"}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-3 border-b border-border/70 pb-3">
              <dt className="text-muted">Environment</dt>
              <dd className="text-right font-semibold text-ink">
                Read-only
              </dd>
            </div>
            <div className="flex items-start justify-between gap-3">
              <dt className="text-muted">Report status</dt>
              <dd>
                <Badge tone="neutral" size="sm" dot>
                  Annotation in progress
                </Badge>
              </dd>
            </div>
          </dl>
          <div className="mt-4 flex items-start gap-2 rounded-md border border-border bg-[#f8fbfd] p-3">
            <GitBranch className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
            <p className="text-xs leading-5 text-muted">
              Paths are not exposed in the reviewer interface. Artifacts stay in
              ignored local folders and are referenced by identifier.
            </p>
          </div>
        </Card>

        <div className="min-w-0 grid gap-4 lg:col-span-7 sm:grid-cols-2">
          <Card className="p-5">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="size-4 text-teal" aria-hidden />
              <h2 className="text-base font-semibold">What it does</h2>
            </div>
            <ul className="mt-3 space-y-2.5 text-sm leading-6 text-muted">
              {canDo.map((item) => (
                <li key={item} className="flex gap-2">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-teal" />
                  {item}
                </li>
              ))}
            </ul>
          </Card>
          <Card className="p-5">
            <div className="flex items-center gap-2">
              <XCircle className="size-4 text-red" aria-hidden />
              <h2 className="text-base font-semibold">What it does not do</h2>
            </div>
            <ul className="mt-3 space-y-2.5 text-sm leading-6 text-muted">
              {cannotDo.map((item) => (
                <li key={item} className="flex gap-2">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-red" />
                  {item}
                </li>
              ))}
            </ul>
          </Card>
          <Card className="p-5 sm:col-span-2">
            <div className="flex items-center gap-2">
              <FileText className="size-4 text-blue" aria-hidden />
              <h2 className="text-base font-semibold">Release notes</h2>
            </div>
            <div className="mt-3 space-y-3 text-sm leading-6 text-muted">
              {releaseNotes.map((note) => (
                <div key={note.label} className="flex gap-3">
                  <Badge tone="blue" size="sm">
                    {note.label}
                  </Badge>
                  <p>
                    <span className="font-semibold text-ink">
                      {note.title}.
                    </span>{" "}
                    {note.body}
                  </p>
                </div>
              ))}
            </div>
            <p className="mt-3 border-t border-border/80 pt-3 text-xs leading-5 text-muted">
              The dashboard is read-only. No page opens held-out evaluation
              packages.
              
            </p>
          </Card>
        </div>
      </div>

      {showAiDisclosure ? (
        <section aria-labelledby="about-ai-title" className="space-y-3">
          <SectionHeader
            id="about-ai-title"
            title="AI-assisted development"
            description="How AI tools were used in building this interface."
            icon={<FileText />}
          />
          <Card className="p-5">
            <p className="text-sm leading-6 text-muted">
              Parts of the dashboard code and documentation were drafted with
              AI coding assistants. The research owner reviewed and approved the
              scientific decisions, data handling and reported results. AI tools
              did not label pairs, adjudicate disagreements or generate reported
              study outcomes.
            </p>
          </Card>
        </section>
      ) : null}

      <section className="space-y-3">
        <SectionHeader
          title="Glossary"
          description="Plain-language definitions for the terms used across the dashboard."
          icon={<BookOpen />}
        />
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {glossary.map((term) => (
            <Card key={term.term} className="p-4">
              <h3 className="text-sm font-semibold text-ink">{term.term}</h3>
              <p className="mt-1 text-sm leading-6 text-muted">
                {term.definition}
              </p>
            </Card>
          ))}
        </div>
      </section>

      <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <FlaskConical className="mt-0.5 size-5 shrink-0 text-amber" aria-hidden />
          <div>
            <p className="text-sm font-semibold text-ink">
              The annotation task is still open
            </p>
            <p className="mt-1 text-sm leading-6 text-muted">
              A human reviewer must complete both annotation sheets before
              matched-budget evaluation and final report sections can proceed.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="amber" dot>
            {annotationState.status}
          </Badge>
          <Button variant="secondary" asChild>
            <Link href="/router">
              Review the router
              <ArrowRight aria-hidden />
            </Link>
          </Button>
        </div>
      </Card>
    </div>
  );
}




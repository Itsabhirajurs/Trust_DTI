"use client";

import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Database,
  FileText,
  FlaskConical,
  GitBranch,
  Layers,
  Network,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { ApiErrorState } from "@/components/api-states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { MetricCard } from "@/components/ui/metric-card";
import { PageHeader, SectionHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ProvenanceLegend } from "@/components/wireframe";
import { pageCopy } from "@/content/copy";
import { evaluationScopeLine, publicText } from "@/content/public-labels";
import type { ApiMeta, HealthData, OverviewData } from "@/lib/api/client";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";

import {
  formatAuc,
  formatCount,
  formatPercent,
  provenanceLabel,
  provenanceTone,
  splitLabel,
} from "./overview-format";

const reviewSteps = [
  {
    title: "Inspect provenance",
    body: "Start with measured and curated evidence. Predicted links are labelled and never merged into measurements.",
    icon: Layers,
  },
  {
    title: "Compare candidates",
    body: "Use uncertainty and provenance side by side. Candidate order is a review aid, not a truth ranking.",
    icon: FlaskConical,
  },
  {
    title: "Escalate to review",
    body: "The dashboard stops at triage. A human reviewer decides whether a pair needs deeper investigation.",
    icon: Users,
  },
];

const metricIcons: Record<string, LucideIcon> = {
  measured_edges: GitBranch,
  compounds: FlaskConical,
  proteins: Network,
  curated_associations: Database,
  diseases: FileText,
};

export function OverviewHeader() {
  const copy = pageCopy.overview;

  return (
    <PageHeader
      title={copy.title}
      description={copy.description}
      chips={[...copy.chips]}
      actions={
        <>
          <Button asChild>
            <Link href="/candidates">
              Open candidate triage
              <ArrowRight aria-hidden />
            </Link>
          </Button>
          <Button variant="secondary" asChild>
            <Link href="/about">
              <BookOpen aria-hidden />
              Provenance
            </Link>
          </Button>
        </>
      }
    />
  );
}

export function OverviewView({
  overview,
  health,
  meta,
}: {
  overview: OverviewData;
  health: HealthData;
  meta: ApiMeta;
}) {
  return (
    <div className="space-y-8">
      <OverviewHeader />
      <OverviewSections overview={overview} health={health} meta={meta} />
    </div>
  );
}

export function OverviewSections({
  overview,
  health,
  healthPending = false,
  healthError = null,
  onRetryHealth,
}: {
  overview: OverviewData;
  health?: HealthData | null;
  meta: ApiMeta;
  healthPending?: boolean;
  healthError?: unknown;
  onRetryHealth?: () => void;
}) {
  return (
    <div className="space-y-8">
      <section aria-labelledby="release-metrics-title" className="space-y-3">
        <SectionHeader
          id="release-metrics-title"
          title="Release metrics"
          description="Counts come from the current processed release. Provenance is shown on every card."
          actions={<ProvenanceLegend />}
        />
        <p className="rounded-md border border-border bg-surface px-4 py-3 text-sm leading-6 text-muted">
          {evaluationScopeLine}
        </p>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {overview.metrics.map((metric) => (
            <MetricCard
              key={metric.key}
              label={metric.label}
              value={metric.value == null ? "—" : formatCount(metric.value)}
              note={
                <span className="inline-flex flex-wrap items-center gap-1.5">
                  <Badge
                    tone={provenanceTone[metric.provenance]}
                    size="sm"
                    dot
                  >
                    {provenanceLabel[metric.provenance]}
                  </Badge>
                  <span>{metric.note ?? "Source not recorded"}</span>
                </span>
              }
              icon={metricIcons[metric.key] ?? Database}
              tone={provenanceTone[metric.provenance]}
            />
          ))}
        </div>
      </section>

      <div className="grid gap-4 xl:grid-cols-12">
        <div className="min-w-0 space-y-4 xl:col-span-8">
          <SplitChart splits={overview.splits} />
          <SplitTable splits={overview.splits} />
          <ArtifactTable
            health={health}
            healthPending={healthPending}
            healthError={healthError}
            onRetryHealth={onRetryHealth}
          />
        </div>

        <div className="min-w-0 space-y-4 xl:col-span-4">
          <ReviewPathCard />
          <RetrievalCard retrieval={overview.retrieval} />
        </div>
      </div>

      <NoticesCard notices={overview.notices ?? []} />
    </div>
  );
}

function SplitChart({ splits }: { splits: OverviewData["splits"] }) {
  const reducedMotion = usePrefersReducedMotion();
  const data = splits.map((split) => ({
    label: splitLabel(split.split),
    baseline: split.baseline_roc_auc,
    fusion: split.fusion_roc_auc,
  }));
  const hasData = data.some(
    (split) => split.baseline != null || split.fusion != null,
  );

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/80 px-5 py-4">
        <div>
          <p className="text-sm font-semibold text-ink">Recorded ROC-AUC by split</p>
          <p className="mt-0.5 text-xs leading-5 text-muted">
            Evaluation evidence, one recorded run per split. Both series
            are model outputs, not measurements.
          </p>
        </div>
        <Badge tone="purple" dot>
          Predicted
        </Badge>
      </div>
      <div className="p-5">
        {hasData ? (
          <>
            <div
              role="img"
              aria-label="Grouped bar chart comparing the classical baseline and Fusion V1 ROC-AUC across random, drug-cold, target-cold, and temporal splits."
              className="h-72 w-full"
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data}
                  margin={{ top: 8, right: 8, bottom: 0, left: -18 }}
                  barGap={4}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#d7e0ea"
                  />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: "#5f6e81", fontSize: 12 }}
                    dy={8}
                  />
                  <YAxis
                    domain={[0, 1]}
                    ticks={[0, 0.25, 0.5, 0.75, 1]}
                    tickFormatter={(value) => Number(value).toFixed(2)}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: "#5f6e81", fontSize: 12 }}
                    width={52}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(40, 118, 185, 0.06)" }}
                    formatter={(value) => formatAuc(Number(value))}
                    labelFormatter={(label) => `${String(label)} split`}
                    contentStyle={{
                      borderRadius: 8,
                      borderColor: "#d7e0ea",
                      fontSize: 12,
                    }}
                  />
                  <Bar
                    dataKey="baseline"
                    name="Classical baseline"
                    fill="#2876b9"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={30}
                    isAnimationActive={!reducedMotion}
                    animationDuration={320}
                  />
                  <Bar
                    dataKey="fusion"
                    name="Fusion V1"
                    fill="#7856a6"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={30}
                    isAnimationActive={!reducedMotion}
                    animationDuration={320}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-blue" aria-hidden />
                Classical baseline
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-purple" aria-hidden />
                Fusion V1
              </span>
              <span>Higher ROC-AUC is better.</span>
            </div>
          </>
        ) : (
          <p className="text-sm leading-6 text-muted">
            No split metrics were recorded in this release.
          </p>
        )}
      </div>
    </Card>
  );
}

function SplitTable({ splits }: { splits: OverviewData["splits"] }) {
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/80 px-5 py-4">
        <div>
          <p className="text-sm font-semibold text-ink">Split summary</p>
          <p className="mt-0.5 text-xs leading-5 text-muted">
            The accessible numeric view of the chart above.
          </p>
        </div>
        <Badge tone="neutral" size="sm">
          Recorded evaluation
        </Badge>
      </div>
      <Table>
        <TableCaption className="px-4 pb-4 text-left">
          Evaluation pilot metrics, one recorded run per split. No external
          validation is claimed.
        </TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Split</TableHead>
            <TableHead className="text-right">Baseline ROC-AUC</TableHead>
            <TableHead className="text-right">Fusion V1 ROC-AUC</TableHead>
            <TableHead className="text-right">Empirical coverage</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {splits.map((split) => (
            <TableRow key={split.split}>
              <TableCell className="font-medium text-ink">
                {splitLabel(split.split)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatAuc(split.baseline_roc_auc)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatAuc(split.fusion_roc_auc)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatPercent(split.empirical_coverage_percent)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}

function ArtifactTable({
  health,
  healthPending,
  healthError,
  onRetryHealth,
}: {
  health?: HealthData | null;
  healthPending: boolean;
  healthError: unknown;
  onRetryHealth?: () => void;
}) {
  const statusLabel = health?.status === "ok" ? "Core artifacts present" : "Degraded";
  const statusTone = health?.status === "ok" ? "teal" : "amber";

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/80 px-5 py-4">
        <div>
          <p className="text-sm font-semibold text-ink">Release artifacts</p>
          <p className="mt-0.5 text-xs leading-5 text-muted">
            Presence and row counts only. File paths are never exposed.
          </p>
        </div>
        {health ? (
          <Badge tone={statusTone} size="sm" dot>
            {statusLabel}
          </Badge>
        ) : healthError ? (
          <Badge tone="red" size="sm" dot>
            Unavailable
          </Badge>
        ) : (
          <Badge tone="neutral" size="sm">
            Checking
          </Badge>
        )}
      </div>

      {healthPending ? (
        <div
          role="status"
          aria-live="polite"
          aria-busy="true"
          className="space-y-3 p-5"
        >
          <span className="sr-only">Checking release artifacts</span>
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-4 w-full" />
          ))}
        </div>
      ) : healthError ? (
        <div className="p-4">
          <ApiErrorState error={healthError} onRetry={onRetryHealth} />
        </div>
      ) : health ? (
        <Table>
          <TableCaption className="px-4 pb-4 text-left">
            API health check. A missing optional artifact does not change
            the scientific boundaries of the release.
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
                    tone={artifact.present ? "teal" : "red"}
                    size="sm"
                    dot
                  >
                    {artifact.present ? "Available" : "Missing"}
                  </Badge>
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {artifact.rows == null ? "—" : formatCount(artifact.rows)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <p className="p-5 text-sm leading-6 text-muted">
          Artifact health is not available.
        </p>
      )}
    </Card>
  );
}

function ReviewPathCard() {
  return (
    <Card className="p-5">
      <h2 className="text-base font-semibold text-ink">Review path</h2>
      <p className="mt-1 text-xs leading-5 text-muted">
        A guided sequence for a first pass.
      </p>
      <ol className="mt-4 space-y-4">
        {reviewSteps.map((step, index) => {
          const Icon = step.icon;
          return (
            <li key={step.title} className="flex gap-3">
              <span className="relative flex flex-col items-center">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-blue-soft text-blue">
                  <Icon className="size-4" aria-hidden />
                </span>
                {index < reviewSteps.length - 1 ? (
                  <span className="mt-1 h-full w-px flex-1 bg-border" aria-hidden />
                ) : null}
              </span>
              <div className="pb-1">
                <p className="text-sm font-semibold text-ink">
                  {index + 1}. {step.title}
                </p>
                <p className="mt-0.5 text-xs leading-5 text-muted">
                  {step.body}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
      <Button variant="secondary" full className="mt-2" asChild>
        <Link href="/router">
          See the evidence router
          <ArrowRight aria-hidden />
        </Link>
      </Button>
    </Card>
  );
}

function RetrievalCard({
  retrieval,
}: {
  retrieval: OverviewData["retrieval"];
}) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <GitBranch className="size-4 text-teal" aria-hidden />
          <h2 className="text-base font-semibold">Retrieval pilot</h2>
        </div>
        <Badge tone="amber" size="sm" dot>
          No benefit claim
        </Badge>
      </div>

      {retrieval ? (
        <>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex items-start justify-between gap-3">
              <dt className="text-muted">Candidate rows</dt>
              <dd className="font-semibold tabular-nums text-ink">
                {formatCount(retrieval.candidate_count)}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-3">
              <dt className="text-muted">Strategy exposures</dt>
              <dd className="font-semibold tabular-nums text-ink">
                {formatCount(retrieval.strategy_exposures)}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-3">
              <dt className="text-muted">Candidate–publication pairs</dt>
              <dd className="font-semibold tabular-nums text-ink">
                {formatCount(retrieval.unique_candidate_publication_pairs)}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-3">
              <dt className="text-muted">Recorded annotations</dt>
              <dd className="flex flex-wrap justify-end gap-1.5">
                <Badge tone="teal" size="sm">
                  {retrieval.support} support
                </Badge>
                <Badge tone="red" size="sm">
                  {retrieval.contradict} contradict
                </Badge>
                <Badge tone="amber" size="sm">
                  {retrieval.unknown} unknown
                </Badge>
              </dd>
            </div>
            <div className="flex items-start justify-between gap-3">
              <dt className="text-muted">Adaptive benefit</dt>
              <dd>
                <Badge
                  tone={
                    retrieval.adaptive_benefit_claim_supported ? "teal" : "amber"
                  }
                  size="sm"
                  dot
                >
                  {retrieval.adaptive_benefit_claim_supported
                    ? "Claim supported"
                    : "Not supported"}
                </Badge>
              </dd>
            </div>
          </dl>

          <div className="mt-4 rounded-md border border-border bg-[#f8fbfd] p-3">
            <p className="text-xs leading-5 text-muted">
              These are evaluation counts. The separate blinded annotation set
              remains in progress.
            </p>
          </div>
        </>
      ) : (
        <p className="mt-4 text-sm leading-6 text-muted">
          No retrieval summary was recorded in this release.
        </p>
      )}
    </Card>
  );
}

function NoticesCard({ notices }: { notices: string[] }) {
  return (
    <Card className="p-5">
      <div className="flex items-center gap-2">
        <ShieldCheck className="size-4 text-teal" aria-hidden />
        <h2 className="text-base font-semibold">Read before using these numbers</h2>
      </div>
      {notices.length ? (
        <ul className="mt-3 grid gap-2 text-sm leading-6 text-muted md:grid-cols-2">
          {notices.map((notice) => (
            <li key={notice} className="flex gap-2">
              <span className="mt-2 size-1.5 shrink-0 rounded-full bg-border" aria-hidden />
              <span>{publicText(notice)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm leading-6 text-muted">
          No additional notices were recorded for this release.
        </p>
      )}
    </Card>
  );
}



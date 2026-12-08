"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BrainCircuit,
  CalendarClock,
  CheckCircle2,
  Database,
  Download,
  FlaskConical,
  Gauge,
  Layers,
  ShieldCheck,
  Snowflake,
  Target,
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

import { ApiErrorState, ApiLoadingState } from "@/components/api-states";
import { HelpTip } from "@/components/help-tip";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { MetricCard } from "@/components/ui/metric-card";
import { PageHeader, SectionHeader } from "@/components/ui/page-header";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { contextHelp, pageCopy } from "@/content/copy";
import { publicReleaseLabel, publicText } from "@/content/public-labels";
import type {
  ApiMeta,
  BaselineMetricsData,
  FusionStatusData,
  ModelEvidenceData,
} from "@/lib/api/client";

import {
  asRecord,
  baselineConformal,
  baselineIntegrity,
  baselinePartitions,
  baselineSetup,
  baselineTestMetrics,
  booleanValue,
  formatAuc,
  formatCount,
  formatPercent,
  formatReportDate,
  formatSigned,
  fullSplitSummaryToCsv,
  fusionSplitCounts,
  modelSplitsToCsv,
  numberValue,
  splitDefinitions,
  splitDelta,
  splitLabel,
  stringList,
  stringValue,
} from "./models-format";

const splitIcons = {
  random: FlaskConical,
  drugcold: Snowflake,
  targetcold: Target,
  temporal: CalendarClock,
};

const splitToneClasses: Record<string, string> = {
  blue: "bg-blue-soft text-blue",
  teal: "bg-teal-soft text-teal",
  purple: "bg-purple-soft text-purple",
  amber: "bg-amber-soft text-amber",
};

export function ModelsHeader() {
  const copy = pageCopy.models;

  return (
    <PageHeader
      title={copy.title}
      description={copy.description}
      chips={[...copy.chips]}
      actions={
        <Button asChild>
          <Link href="/scoring">
            Score a pair
            <ArrowRight aria-hidden />
          </Link>
        </Button>
      }
    />
  );
}

export function ModelsView({
  evidence,
  fusionStatus,
  fullFusionStatus,
  fusionStatusPending,
  fusionStatusError,
  onRetryFusionStatus,
  fullFusionStatusPending,
  fullFusionStatusError,
  onRetryFullFusionStatus,
  selectedSplit,
  onSelectedSplitChange,
  baseline,
  baselinePending,
  baselineFetching,
  baselineError,
  onRetryBaseline,
  isFetching,
}: {
  evidence: ModelEvidenceData;
  meta: ApiMeta;
  fusionStatus?: FusionStatusData;
  fullFusionStatus?: FusionStatusData;
  fusionStatusPending: boolean;
  fusionStatusError?: unknown;
  onRetryFusionStatus: () => void;
  fullFusionStatusPending: boolean;
  fullFusionStatusError?: unknown;
  onRetryFullFusionStatus: () => void;
  selectedSplit: string;
  onSelectedSplitChange: (value: string) => void;
  baseline?: BaselineMetricsData;
  baselinePending: boolean;
  baselineFetching: boolean;
  baselineError?: unknown;
  onRetryBaseline: () => void;
  isFetching: boolean;
}) {
  const baselineSplits = evidence.baseline_splits.length
    ? evidence.baseline_splits
    : evidence.splits.map((split) => split.split);

  const pilotSummary = asRecord(fusionStatus?.splits_summary);
  const fullSummary = asRecord(fullFusionStatus?.splits_summary);
  const primarySummary = fullFusionStatus?.available ? fullSummary : pilotSummary;
  const primaryRandom = asRecord(primarySummary.random);
  const primaryTemporal = asRecord(primarySummary.temporal);
  const primaryRandomAccuracy = numberValue(primaryRandom, "accuracy");
  const primaryRandomRoc = numberValue(primaryRandom, "roc_auc");
  const primaryRandomCoverage = numberValue(primaryRandom, "empirical_coverage_percent");
  const primaryTemporalRoc = numberValue(primaryTemporal, "roc_auc");
  const primaryLabel = fullFusionStatus?.available ? "Fusion V1.1 full-cohort" : "Week 12 Fusion V1 pilot";
  const primaryNote = fullFusionStatus?.available ? "Seed-42 held-out result" : "Week 12 row-capped pilot · one run";

  function handleDownloadSplits() {
    if (!evidence.splits.length) {
      return;
    }
    const blob = new Blob([modelSplitsToCsv(evidence.splits, evidence.fusion)], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "evaluation_split_metrics.csv";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-8">
      <ModelsHeader />

      <section
        aria-label="Model metrics"
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        <MetricCard
          label={`${primaryLabel} random ROC-AUC`}
          value={formatAuc(primaryRandomRoc)}
          note={primaryNote}
          icon={Gauge}
          tone="purple"
        />
        <MetricCard
          label={`${primaryLabel} random accuracy`}
          value={formatPercent(
            primaryRandomAccuracy == null ? null : primaryRandomAccuracy * 100,
          )}
          note={fullFusionStatus?.available ? "Full held-out test partition" : "Pilot test sample"}
          icon={FlaskConical}
          tone="blue"
        />
        <MetricCard
          label={`${primaryLabel} random coverage`}
          value={formatPercent(primaryRandomCoverage)}
          note={fullFusionStatus?.available ? "Mondrian class-conditional coverage" : "Empirical marginal coverage"}
          icon={ShieldCheck}
          tone="teal"
        />
        <MetricCard
          label={`${primaryLabel} temporal ROC-AUC`}
          value={formatAuc(primaryTemporalRoc)}
          note={fullFusionStatus?.available ? "Temporal shift stress test" : "Pilot temporal test · one run"}
          icon={CalendarClock}
          tone="amber"
        />
      </section>

      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="blue" dot>
          Model evidence API
        </Badge>
        <span className="text-xs text-muted">
          {publicReleaseLabel(evidence.reporting_week)}
          {evidence.reporting_date
            ? ` · ${formatReportDate(evidence.reporting_date)}`
            : ""}
          {isFetching ? " · refreshing" : ""}
        </span>
      </div>

      <section className="space-y-3" aria-label="Available research dataset scale">
        <SectionHeader
          title="Available research data vs. model training sample"
          description="Network 1 contains the full measured assay cohort. TrustDTI preserves both the row-capped Week 12 pilot and the new full-cohort Fusion V1.1 reproduction."
          icon={<Database />}
        />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <MetricCard label="Network 1 measured pairs" value={formatCount(evidence.data_scale?.network1_measured_pairs)} note="Available measured assay records" icon={FlaskConical} tone="blue" />
          <MetricCard label="Network 1 compounds" value={formatCount(evidence.data_scale?.network1_compounds)} note="Unique compounds in source network" icon={Layers} tone="blue" />
          <MetricCard label="Network 1 proteins" value={formatCount(evidence.data_scale?.network1_proteins)} note="Human target universe" icon={Target} tone="blue" />
          <MetricCard label="Network 2 associations" value={formatCount(evidence.data_scale?.network2_overall_direct_associations)} note="Open Targets overall-direct rows" icon={Database} tone="teal" />
          <MetricCard label="Network 2 diseases" value={formatCount(evidence.data_scale?.network2_diseases)} note="Unique disease identifiers" icon={ShieldCheck} tone="teal" />
        </div>
        <Card className="p-4">
          <p className="text-sm font-semibold text-ink">Why the two model versions have different training sizes</p>
          <p className="mt-1 text-xs leading-5 text-muted">
            Network 1 contains 1,905,586 measured compound–protein pairs. The preserved Week 12 pilot used approximately 5,000 training, 1,000 calibration and 2,000 test rows per split. Fusion V1.1 is a separate local reproduction trained on each split&apos;s complete eligible training partition, with calibration and test partitions kept separate. Ten Network 1 rows were excluded from the full-model cohort because of invalid-valence SMILES. The four split-specific heads are separate models, not an ensemble.
          </p>
        </Card>
      </section>

      <div className="grid gap-4 xl:grid-cols-12">
        <div className="min-w-0 space-y-4 xl:col-span-8">
          {fullFusionStatus?.available ? (
            <section className="space-y-3">
              <SectionHeader
                title="Fusion V1.1 full-cohort evaluation"
                description="Seed-42 checkpoint trained on the complete eligible training partition for each split. Calibration and test partitions remain separate."
                icon={<BrainCircuit />}
              />
              <FullDatasetSplitTable status={fullFusionStatus} />
              <SplitCards summary={fullSummary} badgeLabel="Full-scale · seed 42" />
              <SeedVarianceSummary status={fullFusionStatus} />
            </section>
          ) : (
            <Card className="border-amber/40 p-4">
              <p className="font-semibold text-ink">Full-scale Fusion V1.1 artifacts not imported</p>
              <p className="mt-1 text-xs leading-5 text-muted">
                The GitHub branch contains the V1.1 inference adapter and integration. Import the four local checkpoints, scalers, calibration files and metrics with the supplied PowerShell importer to activate full-scale scoring.
              </p>
            </Card>
          )}

          <div className="space-y-3 pt-2">
            <SectionHeader
              title="Week 12 Fusion V1 pilot by split"
              description="Saved row-capped Week 12 pilot results, retained as a separate comparator."
              icon={<FlaskConical />}
            />
            <SplitChart
              splits={evidence.splits}
              workLabel={publicReleaseLabel(evidence.reporting_week)}
            />
            <SplitTable
              splits={evidence.splits}
              fusion={evidence.fusion}
              workLabel={publicReleaseLabel(evidence.reporting_week)}
              onDownload={handleDownloadSplits}
            />
          </div>
        </div>

        <div className="min-w-0 space-y-4 xl:col-span-4">
          <ModelIdentityCard
            title="Fusion V1.1 full-scale model"
            status={fullFusionStatus}
            pending={fullFusionStatusPending}
            error={fullFusionStatusError}
            onRetry={onRetryFullFusionStatus}
          />
          <ModelIdentityCard
            title="Week 12 Fusion V1 checkpoint"
            status={fusionStatus}
            pending={fusionStatusPending}
            error={fusionStatusError}
            onRetry={onRetryFusionStatus}
          />
          <RunStatusCard evidence={evidence} />
          <InferenceCard />
        </div>
      </div>

      <section className="space-y-3">
        <SectionHeader
          title="Week 12 pilot: four splits, four questions"
          description="The preserved row-capped pilot remains available for comparison with Fusion V1.1."
          icon={<Layers />}
          actions={
            <HelpTip
              term={contextHelp.coldSplit.term}
              definition={contextHelp.coldSplit.definition}
            />
          }
        />
        <SplitCards summary={pilotSummary} badgeLabel="5k pilot" />
      </section>

      <section className="space-y-3">
        <SectionHeader
          title="Classical baseline (original checkpoint)"
          description="Comparator only. Select a split to inspect recorded metrics and calibration."
          icon={<Database />}
        />
        <Tabs value={selectedSplit} onValueChange={onSelectedSplitChange}>
          <TabsList className="flex h-auto w-full flex-wrap justify-start">
            {baselineSplits.map((split) => (
              <TabsTrigger key={split} value={split}>
                {splitLabel(split)}
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent value={selectedSplit}>
            <BaselineDetail
              split={selectedSplit}
              baseline={baseline}
              pending={baselinePending}
              fetching={baselineFetching}
              error={baselineError}
              onRetry={onRetryBaseline}
            />
          </TabsContent>
        </Tabs>
      </section>

      <Card className="p-5">
        <div className="flex items-start gap-3">
          <AlertTriangle
            className="mt-0.5 size-5 shrink-0 text-amber"
            aria-hidden
          />
          <div>
            <h2 className="text-sm font-semibold text-ink">
              Limits and reading notes
            </h2>
            {evidence.notes?.length ? (
              <ul className="mt-2 space-y-1.5 text-sm leading-6 text-muted">
                {evidence.notes.map((note) => (
                  <li key={note}>{publicText(note)}</li>
                ))}
              </ul>
            ) : null}
            <ul className="mt-3 space-y-1.5 border-t border-border/70 pt-3 text-sm leading-6 text-muted">
              <li>
                ROC-AUC compares ranking across inactive and active pairs. It is
                not accuracy and not a clinical claim.
              </li>
              <li>
                Coverage is an empirical diagnostic, not a formal guarantee under
                distribution shift.
              </li>
              <li>
                Cold and temporal splits are stress tests. A lower score is a
                generalisation warning, not proof that a pair is inactive.
              </li>
              <li>
                Numbers come from either the original checkpoint or the locally
                retrained model; the page keeps them separate.
              </li>
            </ul>
          </div>
        </div>
      </Card>
    </div>
  );
}

function SplitChart({
  splits,
  workLabel,
}: {
  splits: ModelEvidenceData["splits"];
  workLabel: string;
}) {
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
          <p className="text-sm font-semibold text-ink">
            Recorded ROC-AUC by split
          </p>
          <p className="mt-0.5 text-xs leading-5 text-muted">
            {workLabel} evidence, one recorded run per split. Both
            series are model outputs, not measurements.
          </p>
        </div>
        <Badge tone="purple" dot>
          Recorded
        </Badge>
      </div>
      <div className="p-5">
        {hasData ? (
          <>
            <div
              role="img"
              aria-label="Grouped bar chart comparing the classical baseline and Fusion V1 recorded ROC-AUC across random, drug-cold, target-cold and temporal splits."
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
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="fusion"
                    name="Fusion V1"
                    fill="#7856a6"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={30}
                    isAnimationActive={false}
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

function SplitTable({
  splits,
  fusion,
  workLabel,
  onDownload,
}: {
  splits: ModelEvidenceData["splits"];
  fusion: Record<string, unknown>;
  workLabel: string;
  onDownload: () => void;
}) {
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/80 px-5 py-4">
        <div>
          <p className="text-sm font-semibold text-ink">Split summary</p>
          <p className="mt-0.5 text-xs leading-5 text-muted">
            The accessible numeric view of the chart above.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={onDownload}
          disabled={!splits.length}
        >
          <Download aria-hidden />
          Export split metrics
        </Button>
      </div>
      <Table>
        <TableCaption className="px-4 pb-4 text-left">
          {workLabel} metrics, one recorded run per split. No external
          validation is claimed.
        </TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Split</TableHead>
            <TableHead className="text-right">Baseline ROC-AUC</TableHead>
            <TableHead className="text-right">Fusion V1 ROC-AUC</TableHead>
            <TableHead className="text-right">Δ ROC-AUC</TableHead>
            <TableHead className="text-right">Coverage</TableHead>
            <TableHead className="text-right">Test rows</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {splits.map((split) => {
            const counts = fusionSplitCounts(fusion, split.split);
            return (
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
                  {formatSigned(splitDelta(split))}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatPercent(split.empirical_coverage_percent)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatCount(counts.test)}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </Card>
  );
}

function FullDatasetSplitTable({ status }: { status: FusionStatusData }) {
  const summary = asRecord(status.splits_summary);
  const splitOrder = ["random", "drugcold", "targetcold", "temporal"].filter(
    (key) => key in summary,
  );
  if (!splitOrder.length) {
    return null;
  }

  function handleDownload() {
    const blob = new Blob([fullSplitSummaryToCsv(status)], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = status.variant === "full" ? "fusion_v1_1_full_split_metrics.csv" : "week12_fusion_v1_split_metrics.csv";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/80 px-5 py-4">
        <div>
          <p className="text-sm font-semibold text-ink">
            {status.variant === "full" ? "Fusion V1.1 full-cohort benchmark" : "Week 12 Fusion V1 pilot benchmark"}
          </p>
          <p className="mt-0.5 text-xs leading-5 text-muted">
            {status.variant === "full"
              ? "Seed-42 full eligible training partitions. Each split is a separate model with its own scaler and calibration."
              : "Original row-capped split checkpoints. Each split is a separate model; metrics are the saved Week 12 pilot results."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="purple" size="sm" dot>
            {status.variant === "full" ? "Full seed 42" : "5k pilot"}
          </Badge>
          <Button variant="secondary" size="sm" onClick={handleDownload}>
            <Download aria-hidden />
            Export
          </Button>
        </div>
      </div>
      <Table>
        <TableCaption className="px-4 pb-4 text-left">
          Model ID: {status.model_id ?? "not reported"}. Coverage is empirical on the held-out test partition and is not a future-data guarantee. {status.variant === "full" ? "Temporal coverage is materially below the nominal 90% target." : ""}
        </TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Split</TableHead>
            <TableHead className="text-right">Train rows</TableHead>
            <TableHead className="text-right">Calibration rows</TableHead>
            <TableHead className="text-right">Test rows</TableHead>
            <TableHead className="text-right">Accuracy</TableHead>
            <TableHead className="text-right">Balanced acc.</TableHead>
            <TableHead className="text-right">ROC-AUC</TableHead>
            <TableHead className="text-right">{status.variant === "full" ? "Mondrian cov." : "Empirical cov."}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {splitOrder.map((splitKey) => {
            const row = asRecord(summary[splitKey]);
            const counts = asRecord(row.sample_counts);
            const acc = numberValue(row, "accuracy");
            const balAcc = numberValue(row, "balanced_accuracy");
            const rocAuc = numberValue(row, "roc_auc");
            const cov = numberValue(row, "empirical_coverage_percent");
            return (
              <TableRow key={splitKey}>
                <TableCell className="font-medium text-ink">
                  {splitLabel(splitKey)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatCount(numberValue(counts, "train"))}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatCount(numberValue(counts, "calib"))}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatCount(numberValue(counts, "test"))}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatPercent(acc == null ? null : acc * 100)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatPercent(balAcc == null ? null : balAcc * 100)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatAuc(rocAuc)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatPercent(cov)}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </Card>
  );
}

function SplitCards({
  summary,
  badgeLabel = "5k pilot",
}: {
  summary: Record<string, unknown>;
  badgeLabel?: string;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {splitDefinitions.map((definition) => {
        const row = asRecord(summary[definition.key]);
        if (!Object.keys(row).length) {
          return null;
        }
        const Icon = splitIcons[definition.key as keyof typeof splitIcons] ?? FlaskConical;
        const counts = asRecord(row.sample_counts);
        const rocAuc = numberValue(row, "roc_auc");
        const accuracy = numberValue(row, "accuracy");
        const balancedAccuracy = numberValue(row, "balanced_accuracy");
        const coverage = numberValue(row, "empirical_coverage_percent");
        return (
          <Card key={definition.key} className="hover-lift p-5">
            <div className="flex items-start justify-between gap-2">
              <span
                className={`flex size-9 items-center justify-center rounded-md ${splitToneClasses[definition.tone]}`}
              >
                <Icon className="size-4" aria-hidden />
              </span>
              <Badge tone="purple" size="sm">
                {badgeLabel}
              </Badge>
            </div>
            <h3 className="mt-3 text-base font-semibold">{definition.label}</h3>
            <p className="mt-1 text-sm leading-6 text-ink">
              {definition.question}
            </p>
            <p className="mt-1.5 text-xs leading-5 text-muted">
              {definition.description}
            </p>
            <dl className="mt-4 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted">ROC-AUC</dt>
                <dd className="font-semibold tabular-nums text-ink">
                  {formatAuc(rocAuc)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted">Accuracy</dt>
                <dd className="font-semibold tabular-nums text-ink">
                  {formatPercent(
                    accuracy == null ? null : accuracy * 100,
                  )}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted">Balanced accuracy</dt>
                <dd className="font-semibold tabular-nums text-ink">
                  {formatPercent(
                    balancedAccuracy == null ? null : balancedAccuracy * 100,
                  )}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted">
                  {badgeLabel.startsWith("Full-scale") ? "Mondrian coverage" : "Empirical marginal coverage"}
                </dt>
                <dd className="font-semibold tabular-nums text-ink">
                  {formatPercent(coverage)}
                </dd>
              </div>
            </dl>
            <p className="mt-3 border-t border-border/80 pt-3 text-[11px] leading-5 text-muted">
              {formatCount(numberValue(counts, "train"))} train ·{" "}
              {formatCount(numberValue(counts, "calib"))} calibration ·{" "}
              {formatCount(numberValue(counts, "test"))} test
            </p>
          </Card>
        );
      })}
    </div>
  );
}

function SeedVarianceSummary({ status }: { status: FusionStatusData }) {
  const seedVariance = asRecord(status.seed_variance);
  const summary = asRecord(seedVariance.summary);
  const audit = asRecord(seedVariance.targetcold_audit);
  const disjoint = asRecord(seedVariance.targetcold_disjoint_val_check);
  const splitOrder = ["random", "drugcold", "targetcold", "temporal"];
  const nSeeds = numberValue(seedVariance, "n_seeds");

  if (!Object.keys(summary).length) {
    return (
      <Card className="p-4">
        <p className="text-sm font-semibold text-ink">Multi-seed variance</p>
        <p className="mt-1 text-xs text-muted">Seed-variance report was not imported with the checkpoint bundle.</p>
      </Card>
    );
  }

  return (
    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-ink">Full-model seed variance</p>
        <Badge tone="blue">{nSeeds ?? "?"} additional seeds</Badge>
      </div>
      <p className="text-xs leading-5 text-muted">
        Mean and sample SD across seeds 1–5. These runs exclude the primary seed-42 checkpoint shown above; the five-seed mean is a stability analysis, not the deployed model&apos;s metric.
      </p>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Split</TableHead>
              <TableHead className="text-right">ROC-AUC mean ± SD</TableHead>
              <TableHead className="text-right">Coverage mean ± SD</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {splitOrder.map((split) => {
              const row = asRecord(summary[split]);
              const roc = asRecord(row.roc_auc);
              const coverage = asRecord(row.mondrian_coverage_percent);
              return (
                <TableRow key={split}>
                  <TableCell className="font-medium text-ink">{splitLabel(split)}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {numberValue(roc, "mean")?.toFixed(4) ?? "—"} ± {numberValue(roc, "std")?.toFixed(4) ?? "—"}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {numberValue(coverage, "mean")?.toFixed(2) ?? "—"}% ± {numberValue(coverage, "std")?.toFixed(2) ?? "—"}%
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      <div className="rounded-md border border-amber/40 bg-amber-soft/30 p-3">
        <p className="text-xs font-semibold text-ink">Generalisation diagnostics</p>
        <p className="mt-1 text-xs leading-5 text-muted">
          Target-cold reference ROC-AUC: {numberValue(audit, "reference_test_roc_auc")?.toFixed(4) ?? "—"}; five-seed mean: {numberValue(audit, "five_seed_test_roc_auc_mean")?.toFixed(4) ?? "—"} (SD {numberValue(audit, "five_seed_test_roc_auc_std")?.toFixed(4) ?? "—"}).
          The diagnostic protein-disjoint validation ROC-AUC is {numberValue(disjoint, "best_disjoint_val_auc")?.toFixed(4) ?? "—"}, materially below the in-distribution validation score ({numberValue(audit, "reference_best_val_auc")?.toFixed(4) ?? "—"}). The target-cold test contains only 347 unique unseen proteins.
        </p>
        <p className="mt-1 text-xs leading-5 text-muted">
          Temporal five-seed mean Mondrian coverage is {numberValue(asRecord(asRecord(summary.temporal).mondrian_coverage_percent), "mean")?.toFixed(2) ?? "—"}%, well below the nominal 90% target. Treat temporal uncertainty sets as unreliable without recalibration.
        </p>
      </div>
    </Card>
  );
}

function ModelIdentityCard({
  title = "Model identity",
  status,
  pending,
  error,
  onRetry,
}: {
  title?: string;
  status?: FusionStatusData;
  pending: boolean;
  error?: unknown;
  onRetry: () => void;
}) {
  if (error) {
    return <ApiErrorState error={error} onRetry={onRetry} />;
  }
  if (pending) {
    return <ApiLoadingState label={`Loading ${title.toLowerCase()}`} rows={3} />;
  }
  if (!status) {
    return (
      <Card className="p-5">
        <h2 className="text-base font-semibold text-ink">{title}</h2>
        <p className="mt-2 text-sm leading-6 text-muted">
          Model status is unavailable.
        </p>
      </Card>
    );
  }

  const encoders = asRecord(status.encoders);
  const caps = asRecord(status.sample_caps);

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-1">
          <h2 className="text-base font-semibold text-ink">{title}</h2>
          <HelpTip
            term={contextHelp.provenance.term}
            definition={contextHelp.provenance.definition}
          />
        </div>
        <Badge tone={status.available ? "teal" : "red"} dot>
          {status.available ? "Available" : "Unavailable"}
        </Badge>
      </div>
      <div className="mt-3 rounded-md border border-border bg-[#f8fbfd] p-3">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
          {status.variant === "full"
            ? "Fusion V1.1 · full-cohort seed 42"
            : "Preserved Week 12 Fusion V1 pilot checkpoint"}
        </p>
        <p className="mt-1 break-all font-mono text-xs leading-5 text-ink">
          {status.model_id ?? "Model ID not reported"}
        </p>
        {status.description ? (
          <p className="mt-2 text-xs leading-5 text-muted">
            {publicText(status.description)}
          </p>
        ) : null}
        <p className="mt-1 text-[11px] leading-5 text-muted">
          {status.artifact_version ?? "Version not reported"}
          {status.created_utc
            ? ` · ${formatReportDate(status.created_utc)}`
            : ""}
        </p>
      </div>
      {status.variant === "full" ? (
        <p className="mt-3 rounded-md border border-amber/25 bg-amber-soft px-3 py-2 text-xs leading-5 text-[#7c521a]">
          This is a locally reproduced full-cohort seed-42 checkpoint, separate from the Week 12 pilot. It is not external validation.
        </p>
      ) : status.not_the_original_week12_checkpoint ? (
        <p className="mt-3 rounded-md border border-amber/25 bg-amber-soft px-3 py-2 text-xs leading-5 text-[#7c521a]">
          This is the preserved Week 12 research checkpoint. It is a row-capped pilot model, not an externally validated model.
        </p>
      ) : null}
      <dl className="mt-3 space-y-2 text-xs">
        <div className="flex items-center justify-between gap-3">
          <dt className="text-muted">Alpha</dt>
          <dd className="font-semibold tabular-nums text-ink">
            {status.alpha ?? "Not reported"}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-muted">{status.variant === "full" ? "Training scope" : "Pilot rows (train / calibration / test)"}</dt>
          <dd className="text-right font-semibold tabular-nums text-ink">
            {status.variant === "full"
              ? "All eligible train rows · no cap"
              : `${formatCount(numberValue(caps, "train"))} / ${formatCount(numberValue(caps, "calib"))} / ${formatCount(numberValue(caps, "test"))}`}
          </dd>
        </div>
        {status.variant === "full" ? (
          <>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted">Primary seed</dt>
              <dd className="font-semibold tabular-nums text-ink">{status.seed ?? "Not reported"}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted">Calibration</dt>
              <dd className="text-right font-semibold text-ink">Temperature + Mondrian</dd>
            </div>
          </>
        ) : null}
        <div className="flex items-center justify-between gap-3">
          <dt className="text-muted">Compound encoder</dt>
          <dd className="max-w-[190px] break-words text-right font-semibold text-ink">
            {stringValue(encoders, "compound") ?? "Not reported"}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-muted">Protein encoder</dt>
          <dd className="max-w-[190px] break-words text-right font-semibold text-ink">
            {stringValue(encoders, "protein") ?? "Not reported"}
          </dd>
        </div>
      </dl>
      {status.notes?.length ? (
        <ul className="mt-3 space-y-1 border-t border-border/80 pt-3 text-[11px] leading-5 text-muted">
          {status.notes.map((note) => (
            <li key={note}>{publicText(note)}</li>
          ))}
        </ul>
      ) : null}
    </Card>
  );
}

function RunStatusCard({ evidence }: { evidence: ModelEvidenceData }) {
  const repeatSeeds = booleanValue(evidence.fusion, "repeat_seed_runs");
  const externalValidation = booleanValue(
    evidence.fusion,
    "external_validation",
  );
  const retrieval = evidence.retrieval;

  return (
    <Card className="p-5">
      <h2 className="text-base font-semibold text-ink">Evaluation status</h2>
      <dl className="mt-4 space-y-3 text-sm">
        <div className="flex items-center justify-between gap-3">
          <dt className="text-muted">Runs per split</dt>
          <dd className="font-semibold text-ink">One</dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-muted">Repeat seeds</dt>
          <dd>
            <Badge tone={repeatSeeds ? "teal" : "amber"} size="sm" dot>
              {repeatSeeds == null ? "Not reported" : repeatSeeds ? "Recorded" : "Not run"}
            </Badge>
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-muted">External validation</dt>
          <dd>
            <Badge
              tone={externalValidation ? "teal" : "amber"}
              size="sm"
              dot
            >
              {externalValidation == null
                ? "Not reported"
                : externalValidation
                  ? "Recorded"
                  : "Not run"}
            </Badge>
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-muted">Final report</dt>
          <dd>
            <Badge tone="neutral" size="sm" dot>
              Annotation in progress
            </Badge>
          </dd>
        </div>
        {retrieval ? (
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted">Retrieval evaluation</dt>
            <dd className="font-semibold text-ink">
              {formatCount(retrieval.unique_candidate_publication_pairs)} pairs
            </dd>
          </div>
        ) : null}
      </dl>
    </Card>
  );
}

function InferenceCard() {
  return (
    <Card className="p-5">
      <h2 className="text-base font-semibold text-ink">What not to infer</h2>
      <ul className="mt-3 space-y-2 text-sm leading-6 text-muted">
        <li>· A high metric is not a clinical recommendation.</li>
        <li>· A low metric does not prove a pair is inactive.</li>
        <li>· Cold splits are stress tests, not deployment guarantees.</li>
        <li>· Pilot evidence is not a final report result.</li>
      </ul>
    </Card>
  );
}

function BaselineDetail({
  split,
  baseline,
  pending,
  fetching,
  error,
  onRetry,
}: {
  split: string;
  baseline?: BaselineMetricsData;
  pending: boolean;
  fetching: boolean;
  error?: unknown;
  onRetry: () => void;
}) {
  const current = baseline?.split === split ? baseline : undefined;

  if (error && !current) {
    return <ApiErrorState error={error} onRetry={onRetry} />;
  }
  if (pending || (!current && !error)) {
    return (
      <ApiLoadingState
        label={`Loading the ${splitLabel(split).toLowerCase()} baseline`}
        rows={6}
      />
    );
  }
  if (!current) {
    return (
      <EmptyState
        title="Baseline metrics unavailable"
        body="The API did not return metrics for this split. The recorded split summary above is still available."
      />
    );
  }

  const test = baselineTestMetrics(current.metrics);
  const partitions = baselinePartitions(current.metrics);
  const setup = baselineSetup(current.metrics);
  const conformal = baselineConformal(current.metrics);
  const integrity = baselineIntegrity(current.metrics);
  const limitations = stringList(current.metrics.limitations);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="blue" dot>
          Baseline artifact
        </Badge>
        <span className="text-xs text-muted">
          {splitLabel(current.split)} split · classical comparator
          {fetching ? " · refreshing" : ""}
        </span>
      </div>

      <div className="grid gap-4 xl:grid-cols-12">
        <div className="min-w-0 space-y-4 xl:col-span-7">
          <Card className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-ink">
                  Baseline test metrics
                </h3>
                <p className="mt-1 text-xs leading-5 text-muted">
                  Recorded test partition metrics for the classical
                  Morgan-fingerprint comparator.
                </p>
              </div>
              <Badge tone="neutral" size="sm">
                {formatCount(test.nTest)} test rows
              </Badge>
            </div>
            <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <BaselineStat
                label="ROC-AUC"
                value={formatAuc(test.rocAuc)}
                note="Ranking quality"
              />
              <BaselineStat
                label="Average precision"
                value={formatAuc(test.averagePrecision)}
                note="Active-class ranking"
              />
              <BaselineStat
                label="Accuracy"
                value={formatPercent(test.accuracy == null ? null : test.accuracy * 100)}
                note="Threshold 0.5"
              />
              <BaselineStat
                label="Balanced accuracy"
                value={formatPercent(
                  test.balancedAccuracy == null
                    ? null
                    : test.balancedAccuracy * 100,
                )}
                note="Class-balanced"
              />
              <BaselineStat
                label="Brier score"
                value={formatAuc(test.brierScore)}
                note="Lower is better"
              />
              <BaselineStat
                label="Calibration error"
                value={formatAuc(test.expectedCalibrationError)}
                note="15-bin ECE"
              />
            </dl>
          </Card>

          <Card className="overflow-hidden">
            <div className="border-b border-border/80 px-5 py-4">
              <h3 className="text-base font-semibold text-ink">
                Baseline confusion matrix
              </h3>
              <p className="mt-1 text-xs leading-5 text-muted">
                Rows are recorded labels, columns are baseline calls.
              </p>
            </div>
            {test.confusion ? (
              <Table>
                <TableCaption className="px-4 pb-4 text-left">
                  The matrix describes one capped test sample. It is not a
                  clinical decision table.
                </TableCaption>
                <TableHeader>
                  <TableRow>
                    <TableHead>Recorded label</TableHead>
                    <TableHead className="text-right">Called inactive</TableHead>
                    <TableHead className="text-right">Called active</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell className="font-medium text-ink">
                      Inactive
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatCount(test.confusion.trueInactive)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatCount(test.confusion.falseActive)}
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="font-medium text-ink">Active</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatCount(test.confusion.falseInactive)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatCount(test.confusion.trueActive)}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            ) : (
              <p className="p-5 text-sm text-muted">
                Confusion matrix not reported for this split.
              </p>
            )}
          </Card>

          <Card className="overflow-hidden">
            <div className="border-b border-border/80 px-5 py-4">
              <h3 className="text-base font-semibold text-ink">
                Sample composition
              </h3>
              <p className="mt-1 text-xs leading-5 text-muted">
                Row caps and recorded class counts for each partition.
              </p>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Partition</TableHead>
                  <TableHead className="text-right">Recorded rows</TableHead>
                  <TableHead className="text-right">Sample cap</TableHead>
                  <TableHead className="text-right">Inactive</TableHead>
                  <TableHead className="text-right">Active</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {partitions.map((partition) => (
                  <TableRow key={partition.key}>
                    <TableCell className="font-medium text-ink">
                      {partition.label}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatCount(partition.actualRows)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatCount(partition.sampleCap)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatCount(partition.inactiveCount)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatCount(partition.activeCount)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </div>

        <div className="min-w-0 space-y-4 xl:col-span-5">
          <Card className="p-5">
            <h3 className="text-base font-semibold text-ink">Model setup</h3>
            <dl className="mt-4 space-y-3 text-sm">
              <SetupRow
                label="Project"
                value={setup.project ?? "Not reported"}
              />
              <SetupRow
                label="Baseline"
                value={setup.baseline ?? "Not reported"}
              />
              <SetupRow
                label="Seed"
                value={formatCount(setup.seed)}
              />
              <SetupRow
                label="Estimator"
                value={setup.estimator ?? "Not reported"}
              />
              <SetupRow
                label="Solver"
                value={setup.solver ?? "Not reported"}
              />
              <SetupRow
                label="Class weight"
                value={setup.classWeight ?? "Not reported"}
              />
              <SetupRow
                label="Decision threshold"
                value={
                  setup.threshold == null
                    ? "Not reported"
                    : setup.threshold.toFixed(2)
                }
              />
              <SetupRow
                label="Feature dimension"
                value={formatCount(setup.featureDimension)}
              />
            </dl>
            <div className="mt-4 space-y-2 border-t border-border/80 pt-4 text-xs leading-5 text-muted">
              <p>
                <span className="font-semibold text-ink">Compound:</span>{" "}
                {setup.compoundFeatures ?? "Not reported"}
              </p>
              <p>
                <span className="font-semibold text-ink">Protein:</span>{" "}
                {setup.proteinFeatures ?? "Not reported"}
              </p>
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="text-base font-semibold text-ink">
              Conformal diagnostic
            </h3>
            <dl className="mt-4 grid grid-cols-2 gap-3">
              <BaselineStat
                label="Alpha"
                value={conformal.alpha ?? "Not reported"}
                note="Target error"
              />
              <BaselineStat
                label="Coverage"
                value={formatPercent(
                  conformal.empiricalCoverage == null
                    ? null
                    : conformal.empiricalCoverage * 100,
                )}
                note="Empirical test"
              />
              <BaselineStat
                label="Mean set size"
                value={
                  conformal.meanSetSize == null
                    ? "Not reported"
                    : conformal.meanSetSize.toFixed(3)
                }
                note="Labels per pair"
              />
              <BaselineStat
                label="Empty sets"
                value={formatCount(conformal.emptySetCount)}
                note="Abstentions"
              />
              <BaselineStat
                label="Singleton sets"
                value={formatCount(conformal.singletonSetCount)}
                note="One label"
              />
              <BaselineStat
                label="Two-label sets"
                value={formatCount(conformal.twoLabelSetCount)}
                note="Both labels"
              />
            </dl>
            {conformal.interpretation ? (
              <p className="mt-4 border-t border-border/80 pt-3 text-xs leading-5 text-muted">
                {conformal.interpretation}
              </p>
            ) : null}
          </Card>

          <Card className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-ink">
                Integrity and limits
              </h3>
              <Badge
                tone={
                  integrity.passed == null
                    ? "neutral"
                    : integrity.passed
                      ? "teal"
                      : "red"
                }
                size="sm"
                dot
              >
                {integrity.passed == null
                  ? "Not reported"
                  : integrity.passed
                    ? "Passed"
                    : "Failed"}
              </Badge>
            </div>
            <ul className="mt-3 space-y-2 text-xs leading-5 text-muted">
              {integrity.checks.map((check) => (
                <li key={check.key} className="flex items-start gap-2">
                  {check.passed ? (
                    <CheckCircle2
                      className="mt-0.5 size-3.5 shrink-0 text-teal"
                      aria-hidden
                    />
                  ) : (
                    <AlertTriangle
                      className="mt-0.5 size-3.5 shrink-0 text-amber"
                      aria-hidden
                    />
                  )}
                  <span>{check.label}</span>
                </li>
              ))}
            </ul>
            {limitations.length ? (
              <div className="mt-4 border-t border-border/80 pt-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Limitations
                </p>
                <ul className="mt-2 space-y-1.5 text-xs leading-5 text-muted">
                  {limitations.map((limitation) => (
                    <li key={limitation}>{limitation}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </Card>
        </div>
      </div>
    </div>
  );
}

function BaselineStat({
  label,
  value,
  note,
}: {
  label: string;
  value: string | number;
  note: string;
}) {
  return (
    <div className="rounded-md border border-border bg-[#f8fbfd] p-3">
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted">
        {label}
      </dt>
      <dd className="mt-1 text-lg font-semibold tabular-nums text-ink">
        {value}
        <span className="mt-0.5 block text-[11px] font-normal leading-4 text-muted">
          {note}
        </span>
      </dd>
    </div>
  );
}

function SetupRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="shrink-0 text-muted">{label}</dt>
      <dd className="max-w-[210px] break-words text-right font-medium text-ink">
        {value}
      </dd>
    </div>
  );
}




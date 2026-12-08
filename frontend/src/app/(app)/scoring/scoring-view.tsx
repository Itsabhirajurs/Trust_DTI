"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Dna,
  Gauge,
  Info,
  Layers,
  MinusCircle,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
  type LucideIcon,
} from "lucide-react";

import { ApiErrorState, ApiLoadingState } from "@/components/api-states";
import { HelpTip } from "@/components/help-tip";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FieldHint, Label, Textarea } from "@/components/ui/input";
import { MetricCard } from "@/components/ui/metric-card";
import { PageHeader, SectionHeader } from "@/components/ui/page-header";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import type {
  ApiMeta,
  CandidateListData,
  FusionMetricsData,
  FusionScoreData,
  FusionStatusData,
} from "@/lib/api/client";
import { candidateStateLabel, candidateStateTone } from "../candidates/candidates-format";

import {
  DEFAULT_SCORING_VARIANT,
  candidateDisplayLabel,
  candidateLongLabel,
  conformalOutcome,
  formatCount,
  formatFour,
  formatProbability,
  formatTimestamp,
  fusionTestSummary,
  recordedCandidateAgrees,
  scoreResultLabel,
  scoringInputReady,
  scoringModelAgreement,
  scoringSplitLabel,
  scoringVariants,
  type Candidate,
  type ScoringMode,
} from "./scoring-format";

export type ScoreEnvelope = {
  data: FusionScoreData;
  meta: ApiMeta;
  warnings?: string[];
};

export type ScoringResult = {
  key: string;
  envelope: ScoreEnvelope;
};

export function ScoringHeader({ available, liveEnabled = true }: { available?: boolean; liveEnabled?: boolean }) {
  const copy = pageCopy.scoring;

  return (
    <PageHeader
      title={copy.title}
      description={copy.description}
      chips={[...copy.chips]}
      actions={
        <Badge tone={available === false ? "red" : "teal"} dot>
          {available === false
            ? "Unavailable"
            : liveEnabled
              ? "Local scorer"
              : "Precomputed"}
        </Badge>
      }
    />
  );
}

export function ScoringView({
  status,
  metrics,
  metricsPending,
  metricsError,
  onRetryMetrics,
  split,
  onSplitChange,
  variant = DEFAULT_SCORING_VARIANT,
  onVariantChange,
  mode,
  onModeChange,
  candidateId,
  onCandidateChange,
  candidates,
  candidatesPending,
  candidatesError,
  onRetryCandidates,
  selectedCandidate,
  smiles,
  sequence,
  onSmilesChange,
  onSequenceChange,
  onScore,
  isScoring,
  scoreError,
  result,
  resultLabel,
  liveEnabled = true,
}: {
  status: FusionStatusData;
  metrics?: FusionMetricsData;
  metricsPending: boolean;
  metricsError?: unknown;
  onRetryMetrics: () => void;
  split: string;
  onSplitChange: (value: string) => void;
  variant?: string;
  onVariantChange?: (value: string) => void;
  mode: ScoringMode;
  onModeChange: (value: ScoringMode) => void;
  candidateId?: string;
  onCandidateChange: (value: string) => void;
  candidates?: CandidateListData;
  candidatesPending: boolean;
  candidatesError?: unknown;
  onRetryCandidates: () => void;
  selectedCandidate?: Candidate;
  smiles: string;
  sequence: string;
  onSmilesChange: (value: string) => void;
  onSequenceChange: (value: string) => void;
  onScore: () => void;
  isScoring: boolean;
  scoreError?: unknown;
  result?: ScoringResult;
  resultLabel?: string;
  liveEnabled?: boolean;
}) {
  if (!status.available) {
    return (
      <ScoringUnavailable
        status={status}
        onSelectPilot={() => onVariantChange?.("reproduction")}
      />
    );
  }

  const summary = fusionTestSummary(metrics);
  const provenance = scoringModelAgreement(metrics, status);
  const metricsUnavailable = Boolean(metricsError);
  const ready = scoringInputReady({
    mode,
    split,
    candidateId: selectedCandidate?.candidate_id,
    smiles,
    sequence,
  });

  return (
    <div className="space-y-8">
      <ScoringHeader available={status.available} liveEnabled={liveEnabled} />

      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-ink">Score a disease-linked candidate</p>
          <p className="mt-1 text-xs leading-5 text-muted">
            The stored-candidate selector on this page uses the historical Week 10 pilot. For the selected disease&apos;s eligible pairs, start in Disease Explorer and launch Fusion V1 from Candidate Triage.
          </p>
        </div>
        <Button asChild variant="secondary">
          <Link href="/disease">Open Disease Explorer</Link>
        </Button>
      </Card>

      <Alert
        tone="warning"
        title={
          liveEnabled
            ? variant === "full"
              ? "Fusion V1.1 · full-cohort checkpoint"
              : "Week 12 Fusion V1 · row-capped pilot"
            : "Precomputed review set"
        }
        icon={ShieldAlert}
      >
        {liveEnabled ? (
          <>
            {variant === "full" ? (
              <>
                <p>
                  Scores and recorded metrics use the full-cohort seed-42 model{" "}
                  <span className="font-mono text-xs">{provenance.modelId ?? "unknown"}</span>.
                  It uses frozen ChemBERTa + ESM-2 encoders, a 704→256→2 MLP,
                  a split-specific StandardScaler, temperature scaling and
                  Mondrian class-conditional conformal prediction.
                </p>
                <p className="mt-2">
                  Each split was trained on its complete eligible training partition.
                  Calibration and test rows remain separate. This is a local
                  reproduction, not the original Week 12 checkpoint or external validation.
                  Temporal conformal coverage is materially below the nominal 90% target.
                </p>
              </>
            ) : (
              <>
                <p>
                  Scores and recorded metrics use the preserved Week 12 ChemBERTa + ESM-2
                  pilot model identified as{" "}
                  <span className="font-mono text-xs">{provenance.modelId ?? "unknown"}</span>.
                  It uses the row-capped training partitions and saved Platt/conformal
                  calibration artifacts. Treat outputs as research prioritisation signals,
                  not verdicts.
                </p>
                <p className="mt-2">
                  Network 1 has 1,905,586 measured pairs, but this pilot used approximately
                  5,000 training, 1,000 calibration and 2,000 test rows per split.
                </p>
              </>
            )}
            {!provenance.agrees ? (
              <p className="mt-1 text-xs font-semibold text-amber">
                Provenance mismatch: metrics report {provenance.metricsModelId ?? "unknown"}
                while the scorer reports {provenance.statusModelId ?? "unknown"}. Do not compare the two.
              </p>
            ) : null}
          </>
        ) : (
          <p>
            This public build shows stored candidate predictions and recorded
            test metrics. Live pair scoring runs in the local build only.
          </p>
        )}
      </Alert>

      <section aria-labelledby="scoring-metrics-title" className="space-y-3">
        <SectionHeader
          id="scoring-metrics-title"
          title="Recorded test metrics"
          description={
            variant === "full"
              ? "Full-cohort held-out test metrics for the selected split. Not external validation."
              : "Recorded metrics for the selected split. These are row-capped pilot results, not external validation."
          }
          actions={
            <>
              <HelpTip
                term={contextHelp.mondrianConformal.term}
                definition={contextHelp.mondrianConformal.definition}
              />
              <Badge tone={metricsUnavailable ? "amber" : "purple"} dot>
                {metricsUnavailable
                  ? "Metrics unavailable"
                  : variant === "full" ? "Fusion V1.1 full cohort" : "Week 12 V1 pilot"}
              </Badge>
            </>
          }
        />
        {metricsUnavailable ? (
          <Alert
            tone="neutral"
            title="Metrics unavailable"
            action={
              <Button variant="secondary" size="sm" onClick={onRetryMetrics}>
                Try again
              </Button>
            }
          >
            The scoring endpoint did not
            return test metrics for this split.
          </Alert>
        ) : null}
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            label={`${scoringSplitLabel(split)} test ROC-AUC`}
            value={
              metricsPending
                ? "Loading"
                : metricsUnavailable
                  ? "Unavailable"
                  : formatFour(summary.rocAuc)
            }
            note={
              variant === "full"
                ? "Full-cohort held-out test partition"
                : "Week 12 row-capped pilot test split"
            }
            icon={Gauge}
            tone="purple"
          />
          <MetricCard
            label="Average precision"
            value={
              metricsPending
                ? "Loading"
                : metricsUnavailable
                  ? "Unavailable"
                  : formatFour(summary.averagePrecision)
            }
            note="Active-class ranking"
            icon={Target}
            tone="blue"
          />
          <MetricCard
            label="Empirical marginal coverage"
            value={
              metricsPending
                ? "Loading"
                : metricsUnavailable
                  ? "Unavailable"
                  : `${summary.marginalCoveragePercent?.toFixed(1) ?? "-"}%`
            }
            note={`Nominal 90% at alpha ${status.alpha?.toFixed(2) ?? "0.10"}`}
            icon={ShieldCheck}
            tone="teal"
          />
          <MetricCard
            label="Empty sets"
            value={
              metricsPending
                ? "Loading"
                : metricsUnavailable
                  ? "Unavailable"
                  : formatCount(summary.emptySetCount)
            }
            note={`${formatCount(summary.nTest)} test rows`}
            icon={Layers}
            tone="amber"
          />
        </div>
        <p className="text-xs leading-5 text-muted">
          Model:{" "}
          <span className="font-mono">
            {provenance.modelId ?? "not reported"}
          </span>
          .{" "}
          {variant === "full"
            ? "Coverage is empirical on the full test split, not a formal guarantee."
            : "Coverage is empirical on the held-out pilot sample, not a formal future-data guarantee."}
        </p>
      </section>

      {liveEnabled ? (
        <div className="grid gap-4 xl:grid-cols-12">
          <PairFormCard
            split={split}
            onSplitChange={onSplitChange}
            variant={variant}
            onVariantChange={onVariantChange}
            mode={mode}
            onModeChange={onModeChange}
            candidateId={candidateId}
            onCandidateChange={onCandidateChange}
            candidates={candidates}
            candidatesPending={candidatesPending}
            candidatesError={candidatesError}
            onRetryCandidates={onRetryCandidates}
            selectedCandidate={selectedCandidate}
            smiles={smiles}
            sequence={sequence}
            onSmilesChange={onSmilesChange}
            onSequenceChange={onSequenceChange}
            onScore={onScore}
            isScoring={isScoring}
            ready={ready}
          />

          <ResultCard
            result={result}
            resultLabel={resultLabel}
            scoreError={scoreError}
            isScoring={isScoring}
            onRetry={onScore}
            selectedCandidate={selectedCandidate}
            alpha={status.alpha ?? null}
            variant={variant}
          />
        </div>
      ) : (
        <PublicScoringPanel
          candidates={candidates}
          candidatesPending={candidatesPending}
          candidatesError={candidatesError}
          onRetryCandidates={onRetryCandidates}
        />
      )}
    </div>
  );
}

function PublicScoringPanel({
  candidates,
  candidatesPending,
  candidatesError,
  onRetryCandidates,
}: {
  candidates?: CandidateListData;
  candidatesPending: boolean;
  candidatesError?: unknown;
  onRetryCandidates: () => void;
}) {
  return (
    <section aria-labelledby="scoring-precomputed-title" className="space-y-3">
      <SectionHeader
        id="scoring-precomputed-title"
        title="Stored candidate predictions"
        description="Stored label-blind candidate predictions from the Week 10 classical-baseline pipeline. Fusion V1 live scoring below is a separate model pipeline."
        icon={<Layers />}
      />

      {candidatesError ? (
        <ApiErrorState error={candidatesError} onRetry={onRetryCandidates} />
      ) : candidatesPending || !candidates ? (
        <ApiLoadingState label="Loading stored candidate predictions" rows={6} />
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableCaption>
              Stored Week 10 baseline predictions. Precomputed for display;
              live pair scoring is available in the local build.
            </TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead>Candidate</TableHead>
                <TableHead>Target</TableHead>
                <TableHead>Anchor</TableHead>
                <TableHead className="text-right">p(ACTIVE)</TableHead>
                <TableHead>Conformal state</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {candidates.items.map((candidate) => (
                <TableRow key={candidate.candidate_id}>
                  <TableCell>
                    <p className="font-medium text-ink">
                      {candidateDisplayLabel(candidate)}
                    </p>
                    <p className="text-xs text-muted">
                      {candidate.candidate_id}
                    </p>
                  </TableCell>
                  <TableCell className="text-muted">
                    {candidate.gene_symbol} · {candidate.uniprot_accession}
                  </TableCell>
                  <TableCell>
                    <Badge tone="neutral" dot>
                      {candidate.anchor_tier}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatProbability(candidate.p_active)}
                  </TableCell>
                  <TableCell>
                    <Badge
                      tone={candidateStateTone[candidate.conformal_state] ?? "neutral"}
                      dot
                    >
                      {candidateStateLabel(candidate.conformal_state)}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </section>
  );
}

function ScoringUnavailable({
  status,
  onSelectPilot,
}: {
  status: FusionStatusData;
  onSelectPilot: () => void;
}) {
  const missing = status.missing?.length
    ? status.missing.join(", ")
    : "fusion artifact manifest";

  return (
    <div className="space-y-8">
      <ScoringHeader available={false} />

      <Alert
        tone="warning"
        title="Fusion V1 model artifacts are missing"
        icon={AlertTriangle}
      >
        Scoring needs the local model package and calibration artifacts. The
        page does not fall back to a recorded score or a fabricated value.
      </Alert>

      <Card className="p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-amber-soft text-amber">
            <ShieldAlert className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-ink">
              Scoring is not available
            </h2>
            <p className="mt-1 text-sm leading-6 text-muted">
              Missing: <span className="font-mono text-xs">{missing}</span>
            </p>
            <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-muted">
              Rebuild the local model
            </p>
            <pre className="mt-2 overflow-x-auto rounded-md border border-border bg-[#f8fbfd] px-3 py-2 text-xs text-ink">
              {status.variant === "full"
                ? "Import the teammate's full-scale Fusion V1.1 checkpoint bundle using scripts/dev/import_fusion_v1_full_package.ps1. The application will not substitute the pilot automatically."
                : "The selected Week 12 pilot artifact bundle is not available in the local artifact workspace."}
            </pre>
            <div className="mt-4 flex flex-wrap gap-2">
              {status.variant === "full" ? (
                <Button variant="secondary" onClick={onSelectPilot}>
                  Use Week 12 pilot model
                </Button>
              ) : null}
              <Button variant="secondary" asChild>
                <Link href="/models">
                  Review recorded evidence
                  <ArrowRight aria-hidden />
                </Link>
              </Button>
              <Button variant="ghost" asChild>
                <Link href="/candidates">Open candidate triage</Link>
              </Button>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}

function PairFormCard({
  split,
  onSplitChange,
  variant = DEFAULT_SCORING_VARIANT,
  onVariantChange,
  mode,
  onModeChange,
  candidateId,
  onCandidateChange,
  candidates,
  candidatesPending,
  candidatesError,
  onRetryCandidates,
  selectedCandidate,
  smiles,
  sequence,
  onSmilesChange,
  onSequenceChange,
  onScore,
  isScoring,
  ready,
}: {
  split: string;
  onSplitChange: (value: string) => void;
  variant?: string;
  onVariantChange?: (value: string) => void;
  mode: ScoringMode;
  onModeChange: (value: ScoringMode) => void;
  candidateId?: string;
  onCandidateChange: (value: string) => void;
  candidates?: CandidateListData;
  candidatesPending: boolean;
  candidatesError?: unknown;
  onRetryCandidates: () => void;
  selectedCandidate?: Candidate;
  smiles: string;
  sequence: string;
  onSmilesChange: (value: string) => void;
  onSequenceChange: (value: string) => void;
  onScore: () => void;
  isScoring: boolean;
  ready: boolean;
}) {
  return (
    <Card className="min-w-0 overflow-hidden xl:col-span-5">
      <div className="border-b border-border/80 px-5 py-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Dna className="size-5 text-blue" aria-hidden />
              <h2 className="text-lg font-semibold text-ink">Pair input</h2>
            </div>
            <p className="mt-1 text-xs leading-5 text-muted">
              Score a historical Week 10 candidate or enter a custom compound–protein pair. Disease-specific candidates are launched from Disease Explorer.
            </p>
          </div>
          <Badge tone="teal" size="sm" dot>
            Ready
          </Badge>
        </div>
      </div>

      <div className="space-y-5 p-5">
        {onVariantChange ? (
          <div className="space-y-1.5">
            <Label htmlFor="scoring-variant">Available model checkpoint</Label>
            <Select value={variant} onValueChange={onVariantChange}>
              <SelectTrigger
                id="scoring-variant"
                aria-describedby="scoring-variant-hint"
                disabled={isScoring}
              >
                <SelectValue placeholder="Choose a model set" />
              </SelectTrigger>
              <SelectContent>
                {scoringVariants.map((item) => (
                  <SelectItem key={item.key} value={item.key}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldHint id="scoring-variant-hint">
              {variant === "full"
                ? "Fusion V1.1 uses all eligible training rows for each split; install its local checkpoint bundle to activate full-scale scoring."
                : "The preserved Week 12 checkpoint is the row-capped pilot. It remains available as a separate comparator."}
            </FieldHint>
          </div>
        ) : null}

        <div className="space-y-1.5">
          <Label htmlFor="scoring-split">Split-specific model</Label>
          <Select value={split} onValueChange={onSplitChange}>
            <SelectTrigger
              id="scoring-split"
              aria-describedby="scoring-split-hint"
              disabled={isScoring}
            >
              <SelectValue placeholder="Choose a split" />
            </SelectTrigger>
            <SelectContent>
              {[
                ["random", "Random"],
                ["drugcold", "Drug-cold"],
                ["targetcold", "Target-cold"],
                ["temporal", "Temporal"],
              ].map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldHint id="scoring-split-hint">
            Each split is a separate model trained for its own evaluation
            regime. Pick the regime that matches the claim you want to inspect.
          </FieldHint>
        </div>

        <Tabs
          value={mode}
          onValueChange={(value) => onModeChange(value as ScoringMode)}
        >
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="candidate">Stored candidate</TabsTrigger>
            <TabsTrigger value="custom">Custom pair</TabsTrigger>
          </TabsList>

          <TabsContent value="candidate" className="space-y-4">
            {candidatesError ? (
              <ApiErrorState
                error={candidatesError}
                onRetry={onRetryCandidates}
              />
            ) : candidatesPending ? (
              <ApiLoadingState label="Loading candidates" rows={2} />
            ) : !candidates?.items.length ? (
              <EmptyState
                title="No candidates found"
                body="The stored candidate artifact is unavailable in this checkout."
                icon={Dna}
              />
            ) : (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="scoring-candidate">Historical Week 10 candidate</Label>
                  <Select
                    value={candidateId ?? selectedCandidate?.candidate_id}
                    onValueChange={onCandidateChange}
                    disabled={isScoring}
                  >
                    <SelectTrigger
                      id="scoring-candidate"
                      aria-describedby="scoring-candidate-hint"
                    >
                      <SelectValue placeholder="Choose a candidate" />
                    </SelectTrigger>
                    <SelectContent>
                      {candidates.items.map((candidate) => (
                        <SelectItem
                          key={candidate.candidate_id}
                          value={candidate.candidate_id}
                        >
                          {candidateDisplayLabel(candidate)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FieldHint id="scoring-candidate-hint">
                    This fixed pilot candidate provides its stored compound SMILES and protein sequence. The observed DTI label stays hidden. For disease-linked candidates, launch from Disease Explorer.
                  </FieldHint>
                </div>

                {selectedCandidate ? (
                  <div className="rounded-md border border-border bg-[#f8fbfd] p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                      Selected candidate
                    </p>
                    <p className="mt-1 text-sm font-semibold leading-6 text-ink">
                      {candidateLongLabel(selectedCandidate)}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <Badge
                        tone={
                          candidateStateTone[
                            selectedCandidate.conformal_state
                          ] ?? "neutral"
                        }
                        size="sm"
                        dot
                      >
                        {candidateStateLabel(
                          selectedCandidate.conformal_state,
                        )}
                      </Badge>
                      <Badge tone="blue" size="sm">
                        {selectedCandidate.anchor_tier} anchor
                      </Badge>
                      <Badge tone="neutral" size="sm">
                        Recorded p(ACTIVE){" "}
                        {formatProbability(selectedCandidate.p_active)}
                      </Badge>
                    </div>
                    <p className="mt-2 text-[11px] leading-5 text-muted">
                      The recorded state comes from the earlier candidate
                      pipeline. The {variant === "full" ? "Fusion V1.1" : "Week 12 Fusion V1"} model may disagree.
                    </p>
                  </div>
                ) : null}
              </>
            )}
          </TabsContent>

          <TabsContent value="custom" className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="scoring-smiles">Compound SMILES</Label>
              <Textarea
                id="scoring-smiles"
                value={smiles}
                onChange={(event) => onSmilesChange(event.target.value)}
                placeholder="e.g. CC(=O)OC1=CC=CC=C1C(=O)O"
                maxLength={4096}
                rows={4}
                className="font-mono text-xs leading-5"
                aria-describedby="scoring-smiles-hint"
                disabled={isScoring}
              />
              <FieldHint id="scoring-smiles-hint">
                {smiles.length.toLocaleString("en-GB")} / 4,096 characters.
                RDKit validates the SMILES before scoring.
              </FieldHint>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="scoring-sequence">Protein sequence</Label>
              <Textarea
                id="scoring-sequence"
                value={sequence}
                onChange={(event) => onSequenceChange(event.target.value)}
                placeholder="One-letter amino-acid sequence"
                maxLength={20000}
                rows={7}
                className="break-all font-mono text-xs leading-5"
                aria-describedby="scoring-sequence-hint"
                disabled={isScoring}
              />
              <FieldHint id="scoring-sequence-hint">
                {sequence.length.toLocaleString("en-GB")} / 20,000 characters.
                Long sequences may be encoded in chunks.
              </FieldHint>
            </div>
          </TabsContent>
        </Tabs>

        <div className="space-y-3 border-t border-border/80 pt-4">
          <div className="flex items-start gap-2 rounded-md border border-border bg-[#f8fbfd] p-3">
            <Info className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
            <p className="text-xs leading-5 text-muted">
              The request is sent to the local API. There is no silent fallback
              and no fabricated score when the model is unavailable.
            </p>
          </div>
          <Button
            full
            onClick={onScore}
            loading={isScoring}
            loadingLabel="Scoring pair"
            disabled={!ready}
          >
            <Sparkles aria-hidden />
            {variant === "full" ? "Score with Fusion V1.1" : "Score with Week 12 Fusion V1"}
          </Button>
          <p className="text-center text-[11px] leading-5 text-muted">
            Not for clinical or regulatory decisions.
          </p>
        </div>
      </div>
    </Card>
  );
}

function ResultCard({
  result,
  resultLabel,
  scoreError,
  isScoring,
  onRetry,
  selectedCandidate,
  alpha,
  variant,
}: {
  result?: ScoringResult;
  resultLabel?: string;
  scoreError?: unknown;
  isScoring: boolean;
  onRetry: () => void;
  selectedCandidate?: Candidate;
  alpha: number | null;
  variant: string;
}) {
  const resultVariant = result?.envelope.data.variant ?? variant;
  const modelDescription =
    resultVariant === "full"
      ? "full-scale Fusion V1.1 model"
      : "preserved Week 12 Fusion V1 pilot model";
  return (
    <Card className="flex min-h-[560px] min-w-0 flex-col overflow-hidden xl:col-span-7">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/80 px-5 py-4">
        <div>
          <h2 className="text-base font-semibold text-ink">Result</h2>
          <p className="mt-0.5 text-xs leading-5 text-muted">
            Probability, conformal set, uncertainty, and provenance.
          </p>
        </div>
        <Badge
          tone={isScoring ? "blue" : result ? "purple" : "neutral"}
          size="sm"
          dot
        >
          {isScoring
            ? "Scoring"
            : result
              ? "Local result"
              : "No score yet"}
        </Badge>
      </div>

      <div className="flex-1 p-5">
        {scoreError ? (
          <ApiErrorState error={scoreError} onRetry={onRetry} />
        ) : isScoring && !result ? (
          <ApiLoadingState
            label="Encoding the pair and scoring with the local model"
            rows={5}
          />
        ) : result ? (
          <ScoreResult
            result={result}
            resultLabel={resultLabel}
            selectedCandidate={selectedCandidate}
            alpha={alpha}
          />
        ) : (
          <EmptyState
            title="Select or enter a pair to score"
            body={variant === "full"
              ? "The result panel will show temperature-scaled probabilities, Mondrian conformal prediction sets and model provenance. A set can be empty or contain both classes."
              : "The result panel will show Platt-calibrated probabilities, the conformal prediction set and model provenance. A set can be empty or contain both classes."}
            icon={Dna}
          />
        )}
      </div>

      <div className="border-t border-border/80 bg-[#fbfdfe] px-5 py-4">
        <div className="flex items-start gap-2">
          <ShieldAlert className="mt-0.5 size-4 shrink-0 text-amber" aria-hidden />
          <p className="text-[11px] leading-5 text-muted">
            This score comes from the {modelDescription}. It is a prioritisation signal, not evidence of
            activity, efficacy, safety, or causality.{" "}
            <Link
              href="/models"
              className="font-semibold text-blue underline-offset-4 hover:underline"
            >
              Compare with recorded evidence
            </Link>
            .
          </p>
        </div>
      </div>
    </Card>
  );
}

function ScoreResult({
  result,
  resultLabel,
  selectedCandidate,
  alpha,
}: {
  result: ScoringResult;
  resultLabel?: string;
  selectedCandidate?: Candidate;
  alpha: number | null;
}) {
  const data = result.envelope.data;
  const outcome = conformalOutcome(data.conformal_set_text);
  const label = scoreResultLabel(data);

  return (
    <div className="space-y-5">
      {outcome.isAbstain ? (
        <Alert tone="danger" title="Abstain · Mondrian set is empty" icon={ShieldAlert}>
          {data.variant === "full" ? (
            <>
              Neither class met its class-conditional threshold at alpha {alpha?.toFixed(2) ?? "0.10"}.
              The separate marginal set is {data.marginal_conformal_set_text ?? "not reported"}.
              The larger probability does not override this abstention; the Evidence Router uses the Mondrian set.
            </>
          ) : (
            <>Neither class is included at alpha {alpha?.toFixed(2) ?? "0.10"}. Do not force this pair into a label.</>
          )}
        </Alert>
      ) : null}
      {outcome.isAmbiguous ? (
        <Alert tone="warning" title="Both classes remain plausible" icon={Info}>
          The conformal set contains both labels. Treat this pair as uncertain
          rather than choosing the higher probability.
        </Alert>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <ScoreStat
          label="P(ACTIVE)"
          value={formatProbability(data.p_active)}
          note={data.calibration_method?.toLowerCase().includes("temperature") ? "Temperature-scaled model probability" : "Platt-calibrated model probability"}
          icon={Target}
          tone="purple"
        />
        <ScoreStat
          label="P(INACTIVE)"
          value={formatProbability(data.p_inactive)}
          note="Complement of P(ACTIVE)"
          icon={MinusCircle}
          tone="blue"
        />
        <ScoreStat
          label="Predicted label"
          value={data.predicted_label}
          note="Argmax probability, not a verdict"
          icon={Sparkles}
          tone="purple"
        />
        <ScoreStat
          label={
            <span className="inline-flex items-center gap-1">
              {data.variant === "full" ? "Mondrian prediction set" : "Conformal prediction set"}
              <HelpTip
                term={contextHelp.uncertainty.term}
                definition={contextHelp.uncertainty.definition}
              />
            </span>
          }
          value={outcome.label}
          note={data.variant === "full"
            ? `Mondrian: ${data.conformal_set_text || "not reported"} · marginal: ${data.marginal_conformal_set_text || "not reported"}`
            : `Prediction set: ${data.conformal_set_text || "not reported"}`}
          icon={outcome.isAbstain ? ShieldAlert : ShieldCheck}
          tone={outcome.tone}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="overflow-hidden rounded-md border border-border">
          <div className="border-b border-border/80 bg-[#f8fbfd] px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">
              Probability table
            </p>
          </div>
          <Table>
            <TableCaption className="sr-only">
              {data.variant === "full"
                ? "Temperature-scaled Fusion V1.1 probabilities for inactive and active. These are not clinical risks."
                : "Platt-calibrated Week 12 pilot probabilities for inactive and active. These are not clinical risks."}
            </TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead>Label</TableHead>
                <TableHead className="text-right">Probability</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell className="font-medium text-ink">INACTIVE</TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatFour(data.p_inactive)}
                </TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-medium text-ink">ACTIVE</TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatFour(data.p_active)}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>

        <div className="rounded-md border border-border p-4">
          <dl className="space-y-2.5 text-sm">
            <DetailRow label="Pair" value={label} />
            <DetailRow label="Calibration" value={data.calibration_method ?? "Platt scaling"} />
            {data.temperature != null ? (
              <>
                <DetailRow label="Temperature" value={data.temperature.toFixed(3)} />
                <DetailRow
                  label="Mondrian quantiles (INACTIVE / ACTIVE)"
                  value={data.class_conditional_quantiles?.map((value) => value.toFixed(3)).join(" / ") ?? "Not reported"}
                />
                <DetailRow
                  label="Marginal quantile"
                  value={data.marginal_quantile?.toFixed(3) ?? "Not reported"}
                />
                <DetailRow
                  label="Marginal conformal set"
                  value={data.marginal_conformal_set_text ?? "Not reported"}
                />
                <DetailRow
                  label="Mondrian conformal set"
                  value={data.conformal_set_text || "Not reported"}
                />
              </>
            ) : (
              <>
                <DetailRow
                  label="Conformal threshold"
                  value={data.calibration_quantile?.toFixed(3) ?? "Not reported"}
                />
                <DetailRow label="Platt slope" value={data.platt_slope?.toFixed(3) ?? "Not reported"} />
                <DetailRow label="Platt intercept" value={data.platt_intercept?.toFixed(3) ?? "Not reported"} />
              </>
            )}
            <DetailRow
              label="Sequence length"
              value={`${formatCount(data.sequence_length)} residues`}
            />
            <DetailRow
              label="Split"
              value={scoringSplitLabel(data.split)}
            />
            <DetailRow
              label="Model"
              value={data.model_id}
              mono
            />
          </dl>
        </div>
      </div>

      {selectedCandidate && data.candidate_id ? (
        <CandidateComparison
          candidate={selectedCandidate}
          data={data}
          outcomeLabel={outcome.label}
          outcomeTone={outcome.tone}
        />
      ) : null}

      {data.notes?.length ? (
        <div className="rounded-md border border-border bg-[#f8fbfd] p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">
            Score notes
          </p>
          <ul className="mt-2 space-y-1.5 text-xs leading-5 text-muted">
            {data.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {result.envelope.warnings?.length ? (
        <Alert tone="warning" title="API warnings">
          <ul className="space-y-1">
            {result.envelope.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </Alert>
      ) : null}

      <p className="border-t border-border/80 pt-3 text-[11px] leading-5 text-muted">
        Source: {result.envelope.meta.source}. Generated{" "}
        {formatTimestamp(result.envelope.meta.generated_at)} UTC. Request{" "}
        <span className="font-mono">
          {result.envelope.meta.request_id ?? "not recorded"}
        </span>
        {resultLabel ? ` for ${resultLabel}` : ""}.
      </p>
    </div>
  );
}

function CandidateComparison({
  candidate,
  data,
  outcomeLabel,
  outcomeTone,
}: {
  candidate: Candidate;
  data: FusionScoreData;
  outcomeLabel: string;
  outcomeTone: "teal" | "amber" | "red" | "neutral";
}) {
  const agrees = recordedCandidateAgrees(
    candidate.conformal_state,
    data.conformal_set_text,
  );

  return (
    <div className="rounded-md border border-border bg-[#f8fbfd] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">
          Stored candidate state vs {data.variant === "full" ? "Fusion V1.1 full-scale score" : "Week 12 Fusion V1 score"}
        </p>
        <Badge tone={agrees ? "blue" : "amber"} size="sm" dot>
          {agrees ? "Sets agree" : "Sets differ"}
        </Badge>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div className="rounded-md border border-border bg-surface p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
            Stored candidate artifact
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <Badge
              tone={candidateStateTone[candidate.conformal_state] ?? "neutral"}
              size="sm"
              dot
            >
              {candidateStateLabel(candidate.conformal_state)}
            </Badge>
            <span className="text-xs text-muted">
              p(ACTIVE) {formatProbability(candidate.p_active)}
            </span>
          </div>
        </div>
        <div className="rounded-md border border-border bg-surface p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
            {data.variant === "full" ? "Fusion V1.1 full-scale score" : "Week 12 Fusion V1 score"}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <Badge tone={outcomeTone} size="sm" dot>
              {outcomeLabel}
            </Badge>
            <span className="text-xs text-muted">
              p(ACTIVE) {formatProbability(data.p_active)}
            </span>
          </div>
        </div>
      </div>
      <p className="mt-3 text-xs leading-5 text-muted">
        {agrees
          ? "The sets agree on this pair. This is not validation, and the two pipelines can disagree elsewhere."
          : `The sets disagree. The stored Week 10 candidate state and the ${data.variant === "full" ? "Fusion V1.1 full-scale" : "Week 12 Fusion V1"} score come from different pipelines; neither output is a confirmed interaction.`}
      </p>
    </div>
  );
}

function ScoreStat({
  label,
  value,
  note,
  icon: Icon,
  tone,
}: {
  label: ReactNode;
  value: string;
  note: string;
  icon: LucideIcon;
  tone: "blue" | "teal" | "amber" | "red" | "purple" | "neutral";
}) {
  const toneClasses: Record<string, string> = {
    blue: "bg-blue-soft text-blue",
    teal: "bg-teal-soft text-teal",
    amber: "bg-amber-soft text-amber",
    red: "bg-red-soft text-red",
    purple: "bg-purple-soft text-purple",
    neutral: "bg-[#eef3f8] text-muted",
  };

  return (
    <div className="rounded-md border border-border bg-[#fbfdfe] p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium text-muted">{label}</p>
        <span
          className={`flex size-7 items-center justify-center rounded-md ${toneClasses[tone]}`}
        >
          <Icon className="size-3.5" aria-hidden />
        </span>
      </div>
      <p className="mt-1.5 break-words text-2xl font-semibold tabular-nums text-ink">
        {value}
      </p>
      <p className="mt-1 text-[11px] leading-5 text-muted">{note}</p>
    </div>
  );
}

function DetailRow({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="shrink-0 text-muted">{label}</dt>
      <dd
        className={`max-w-[220px] break-words text-right font-medium text-ink ${
          mono ? "font-mono text-xs" : ""
        }`}
      >
        {value}
      </dd>
    </div>
  );
}



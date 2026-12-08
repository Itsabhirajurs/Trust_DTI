"use client";

import {
  AlertTriangle,
  Download,
  GitBranch,
  Route,
  SlidersHorizontal,
} from "lucide-react";

import Link from "next/link";
import { ApiErrorState, ApiLoadingState } from "@/components/api-states";
import { RouterSimulator } from "@/components/router-simulator";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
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
import { pageCopy } from "@/content/copy";
import type {
  ApiMeta,
  CandidateListData,
  RouterPolicyData,
  RouterSimulationData,
} from "@/lib/api/client";
import { intentLabels, policyTone } from "@/lib/router-policy";
import type { DiseaseEvidenceRun } from "@/lib/api/client";
import { EvidenceRunPanel } from "./evidence-run-panel";

import {
  buildPolicyMatrix,
  candidateRoutes,
  candidateRoutesToCsv,
  countPolicies,
  policySets,
} from "./router-format";

export function RouterHeader() {
  const copy = pageCopy.router;

  return (
    <PageHeader
      title={copy.title}
      description={copy.description}
      chips={[...copy.chips]}
    />
  );
}

export function RouterView({
  policy,
  meta,
  conformalSet,
  anchorTier,
  budget,
  simulation,
  simulationPending,
  simulationFetching,
  simulationError,
  onConformalSetChange,
  onAnchorTierChange,
  onBudgetChange,
  onRetrySimulation,
  candidates,
  candidatesPending,
  candidatesError,
  onRetryCandidates,
  isFetching,
  showHistoricalPilot,
  evidenceRun,
  evidenceRunPending,
  evidenceRunError,
  onRetryEvidenceRun,
  onAnnotateEvidence,
  isAnnotating,
}: {
  policy: RouterPolicyData;
  meta: ApiMeta;
  conformalSet: string;
  anchorTier: string;
  budget: number;
  simulation?: RouterSimulationData;
  simulationPending: boolean;
  simulationFetching: boolean;
  simulationError?: unknown;
  onConformalSetChange: (value: string) => void;
  onAnchorTierChange: (value: string) => void;
  onBudgetChange: (value: number) => void;
  onRetrySimulation: () => void;
  candidates?: CandidateListData;
  candidatesPending: boolean;
  candidatesError?: unknown;
  onRetryCandidates: () => void;
  isFetching: boolean;
  showHistoricalPilot: boolean;
  evidenceRun?: DiseaseEvidenceRun;
  evidenceRunPending: boolean;
  evidenceRunError?: unknown;
  onRetryEvidenceRun: () => void;
  onAnnotateEvidence: (
    recordId: string,
    directionLabel: "SUPPORT" | "CONTRADICT" | "UNKNOWN",
    reviewerNote: string,
  ) => Promise<void>;
  isAnnotating: boolean;
}) {
  const sets = policySets(policy);
  const matrix = buildPolicyMatrix(policy);
  const routes = candidates
    ? candidateRoutes(candidates.items, budget, policy.intents)
    : [];

  const flow = [
    {
      step: "1",
      title: "Conformal set",
      detail: `${sets.length} prediction sets`,
    },
    {
      step: "2",
      title: "Anchor tier",
      detail: `${policy.anchor_tiers.length} anchor tiers`,
    },
    {
      step: "3",
      title: "Policy",
      detail: `${countPolicies(policy)} fixed policies`,
    },
    {
      step: "4",
      title: "Intent budget",
      detail: `${budget} document slots`,
    },
  ];

  function handleDownload() {
    if (!routes.length) {
      return;
    }
    const blob = new Blob([candidateRoutesToCsv(routes, policy.intents)], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "candidate_routes.csv";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-8">
      <RouterHeader />

      {evidenceRunPending ? (
        <ApiLoadingState label="Loading the saved Europe PMC evidence run" rows={3} />
      ) : evidenceRunError ? (
        <ApiErrorState error={evidenceRunError} onRetry={onRetryEvidenceRun} />
      ) : evidenceRun ? (
        <EvidenceRunPanel
          run={evidenceRun}
          onAnnotate={onAnnotateEvidence}
          isAnnotating={isAnnotating}
        />
      ) : null}

      {!evidenceRun && !evidenceRunPending && !evidenceRunError ? (
        <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-ink">No live evidence run selected</p>
            <p className="mt-1 text-xs leading-5 text-muted">
              This page&apos;s policy matrix and controls are a deterministic preview. To run the pipeline, choose a disease, select a disease-linked candidate, score it with Fusion V1, and retrieve Europe PMC publications.
            </p>
          </div>
          <Button asChild>
            <Link href="/disease">Start from Disease Explorer</Link>
          </Button>
        </Card>
      ) : null}

      <ol className="grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2 xl:grid-cols-4">
        {flow.map((item) => (
          <li key={item.step} className="bg-surface p-4">
            <div className="flex items-start gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-blue-soft text-sm font-semibold text-blue">
                {item.step}
              </span>
              <div>
                <p className="text-sm font-semibold text-ink">{item.title}</p>
                <p className="mt-0.5 text-xs leading-5 text-muted">
                  {item.detail}
                </p>
              </div>
            </div>
          </li>
        ))}
      </ol>

      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="blue" dot>
          Policy API
        </Badge>
        <span className="text-xs text-muted">
          Generated {meta.generated_at.slice(0, 10)}
          {isFetching ? " · refreshing" : ""}
        </span>
      </div>

      <section className="space-y-3">
        <SectionHeader
          title="The locked policy table"
          description="Every combination of prediction set and anchor tier maps to exactly one policy. The current simulation is highlighted."
          icon={<Route />}
        />
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-[220px]">Prediction set</TableHead>
                {policy.anchor_tiers.map((tier) => (
                  <TableHead key={tier}>{tier}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {matrix.map((row) => (
                <TableRow
                  key={row.set}
                  className={
                    row.set === conformalSet ? "bg-blue-soft/30" : undefined
                  }
                >
                  <TableCell>
                    <p className="font-semibold text-ink">{row.set}</p>
                    <p className="max-w-[280px] text-xs leading-5 text-muted">
                      {row.meaning}
                    </p>
                  </TableCell>
                  {row.cells.map((cell) => {
                    const selected =
                      row.set === conformalSet &&
                      cell.anchor_tier === anchorTier;
                    return (
                      <TableCell
                        key={`${row.set}-${cell.anchor_tier}`}
                        className={selected ? "bg-blue-soft" : undefined}
                      >
                        <Badge tone={policyTone(cell.tone)} dot>
                          {cell.policy.replaceAll("_", " ")}
                        </Badge>
                        <span className="sr-only">
                          {selected
                            ? "Currently selected. "
                            : ""}
                          {cell.rationale}
                        </span>
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
            </TableBody>
            <TableCaption className="px-4 pb-4 text-left text-xs">
              Confidently INACTIVE pairs STOP: no retrieval slots are spent. An
              uncertain pair is challenged, but unknown evidence is never turned
              into contradiction.
            </TableCaption>
          </Table>

          {policy.notes?.length ? (
            <div className="border-t border-border bg-[#f8fbfd] px-5 py-3 text-xs leading-5 text-muted">
              <ul className="space-y-1">
                {policy.notes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </Card>
      </section>

      <section className="space-y-3">
        <SectionHeader
          title="Policy simulator · preview"
          description="Explore the deterministic routing rules and intent-budget calculation. This control does not retrieve publications; use the disease-linked workflow above to execute a real Europe PMC search."
          icon={<SlidersHorizontal />}
        />
        <RouterSimulator
          sets={sets}
          tiers={policy.anchor_tiers}
          intents={policy.intents}
          conformalSet={conformalSet}
          anchorTier={anchorTier}
          budget={budget}
          simulation={simulation}
          isPending={simulationPending}
          isFetching={simulationFetching}
          error={simulationError}
          onConformalSetChange={onConformalSetChange}
          onAnchorTierChange={onAnchorTierChange}
          onBudgetChange={onBudgetChange}
          onRetry={onRetrySimulation}
        />
      </section>

      {showHistoricalPilot ? (
      <section className="space-y-3">
        <SectionHeader
          title="Historical Week 10 pilot routes"
          description={`Reference routing for the separate nine-pair pilot at ${budget} document slots. Live disease-specific evidence runs appear above when opened from Candidate Triage.`}
          icon={<GitBranch />}
          actions={
            <Button
              variant="secondary"
              size="sm"
              onClick={handleDownload}
              disabled={!routes.length}
            >
              <Download aria-hidden />
              Export routes
            </Button>
          }
        />

        {candidatesError ? (
          <ApiErrorState
            error={candidatesError}
            onRetry={onRetryCandidates}
          />
        ) : candidatesPending ? (
          <ApiLoadingState label="Loading the candidate routes" rows={4} />
        ) : !candidates || candidates.items.length === 0 ? (
          <EmptyState
            title="No candidate routes"
            body="The candidate artifact is unavailable, so there are no candidate routes to show."
          />
        ) : (
          <Card className="overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-[180px]">Candidate</TableHead>
                  <TableHead className="min-w-[160px]">Disease</TableHead>
                  <TableHead>State</TableHead>
                  <TableHead>Anchor</TableHead>
                  <TableHead>Policy</TableHead>
                  {policy.intents.map((intent) => (
                    <TableHead key={intent} className="text-right">
                      {intentLabels[intent]?.label ?? intent}
                    </TableHead>
                  ))}
                  <TableHead className="text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {routes.map((route) => (
                  <TableRow key={route.candidateId}>
                    <TableCell>
                      <p className="font-semibold text-ink">{route.drugName}</p>
                      <p className="text-xs text-muted">{route.geneSymbol}</p>
                    </TableCell>
                    <TableCell>
                      <a
                        href={`/disease?q=${encodeURIComponent(route.diseaseId)}`}
                        className="text-sm font-medium text-blue underline-offset-2 hover:underline"
                      >
                        {route.diseaseName}
                      </a>
                    </TableCell>
                    <TableCell>
                      <Badge tone="neutral">{route.state}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge tone="blue">{route.anchor}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge tone={route.tone} dot>
                        {route.policy.replaceAll("_", " ")}
                      </Badge>
                    </TableCell>
                    {policy.intents.map((intent) => (
                      <TableCell
                        key={`${route.candidateId}-${intent}`}
                        className="text-right tabular-nums"
                      >
                        {route.counts[intent] ?? 0}
                      </TableCell>
                    ))}
                    <TableCell className="text-right font-semibold tabular-nums text-ink">
                      {route.total}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableCaption className="px-4 pb-4 text-left text-xs">
                Counts are document-slot caps from the combined policy, not
                retrieved-paper counts.
              </TableCaption>
            </Table>
          </Card>
        )}
      </section>
      ) : null}

      <Card className="p-5">
        <div className="flex items-start gap-3">
          <AlertTriangle
            className="mt-0.5 size-5 shrink-0 text-amber"
            aria-hidden
          />
          <div>
            <h2 className="text-sm font-semibold text-ink">Boundaries</h2>
            <p className="mt-1 text-sm leading-6 text-muted">
              The conformal set is a model-confidence signal, not the observed
              interaction label. The anchor tier is curated context, not a
              prediction. Policy is a fixed lookup, and intent counts are
              document-slot caps, not evidence or rankings.
            </p>
            <p className="mt-2 text-sm leading-6 text-muted">
              This page includes a deterministic policy preview. To execute the
              live workflow, select a disease-specific candidate, run Fusion V1,
              then retrieve Europe PMC evidence. The saved run and reviewer
              annotations appear above when opened from Candidate Triage.
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}


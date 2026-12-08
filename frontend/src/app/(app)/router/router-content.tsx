"use client";

import { useEffect, useState } from "react";

import { ApiErrorState, ApiLoadingState } from "@/components/api-states";
import {
  useAnnotateEvidence,
  useCandidates,
  useEvidenceRun,
  useRouterPolicy,
  useRouterSimulation,
} from "@/lib/api/queries";

import { RouterHeader, RouterView } from "./router-view";

const DEFAULT_SET = "UNCERTAIN";
const DEFAULT_TIER = "STRONG";
const DEFAULT_BUDGET = 5;

export function RouterContent() {
  const [conformalSet, setConformalSet] = useState(DEFAULT_SET);
  const [anchorTier, setAnchorTier] = useState(DEFAULT_TIER);
  const [budget, setBudget] = useState(DEFAULT_BUDGET);
  const [runId, setRunId] = useState("");
  const [pilotMode, setPilotMode] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setRunId(params.get("run_id") ?? "");
    setPilotMode(params.get("pilot") === "week10");
  }, []);

  const runQuery = useEvidenceRun(runId);
  const annotationMutation = useAnnotateEvidence();

  async function handleAnnotate(
    recordId: string,
    directionLabel: "SUPPORT" | "CONTRADICT" | "UNKNOWN",
    reviewerNote: string,
  ) {
    if (!runId) return;
    await annotationMutation.mutateAsync({
      runId,
      recordId,
      directionLabel,
      reviewerNote,
    });
    await runQuery.refetch();
  }

  const policyQuery = useRouterPolicy();
  const simulationQuery = useRouterSimulation({
    conformal_set: conformalSet,
    anchor_tier: anchorTier,
    budget,
  });
  const candidatesQuery = useCandidates({}, pilotMode);

  if (policyQuery.isPending) {
    return (
      <div className="space-y-8">
        <RouterHeader />
        <ApiLoadingState label="Loading the router policy" rows={6} />
      </div>
    );
  }

  if (policyQuery.isError) {
    return (
      <div className="space-y-8">
        <RouterHeader />
        <ApiErrorState
          error={policyQuery.error}
          onRetry={() => policyQuery.refetch()}
        />
      </div>
    );
  }

  const envelope = policyQuery.data;
  if (!envelope) {
    return (
      <div className="space-y-8">
        <RouterHeader />
        <ApiLoadingState label="Waiting for the local API" rows={5} />
      </div>
    );
  }

  return (
    <RouterView
      policy={envelope.data}
      meta={envelope.meta}
      conformalSet={conformalSet}
      anchorTier={anchorTier}
      budget={budget}
      simulation={simulationQuery.data?.data}
      simulationPending={simulationQuery.isPending}
      simulationFetching={simulationQuery.isFetching}
      simulationError={simulationQuery.error}
      onConformalSetChange={setConformalSet}
      onAnchorTierChange={setAnchorTier}
      onBudgetChange={(value) =>
        setBudget(Math.min(20, Math.max(0, Math.floor(value))))
      }
      onRetrySimulation={() => simulationQuery.refetch()}
      candidates={candidatesQuery.data?.data}
      candidatesPending={candidatesQuery.isPending}
      candidatesError={candidatesQuery.error}
      onRetryCandidates={() => candidatesQuery.refetch()}
      isFetching={policyQuery.isFetching}
      showHistoricalPilot={pilotMode}
      evidenceRun={runQuery.data?.data}
      evidenceRunPending={Boolean(runId) && runQuery.isPending}
      evidenceRunError={runQuery.error}
      onRetryEvidenceRun={() => runQuery.refetch()}
      onAnnotateEvidence={handleAnnotate}
      isAnnotating={annotationMutation.isPending}
    />
  );
}

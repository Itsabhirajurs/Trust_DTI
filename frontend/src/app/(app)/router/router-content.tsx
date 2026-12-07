"use client";

import { useState } from "react";

import { ApiErrorState, ApiLoadingState } from "@/components/api-states";
import {
  useCandidates,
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

  const policyQuery = useRouterPolicy();
  const simulationQuery = useRouterSimulation({
    conformal_set: conformalSet,
    anchor_tier: anchorTier,
    budget,
  });
  const candidatesQuery = useCandidates();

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
    />
  );
}

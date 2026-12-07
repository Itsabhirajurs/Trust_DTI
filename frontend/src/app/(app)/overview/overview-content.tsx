"use client";

import { ApiErrorState, ApiLoadingState } from "@/components/api-states";
import { useHealth, useOverview } from "@/lib/api/queries";

import { OverviewHeader, OverviewSections } from "./overview-view";

export function OverviewContent() {
  const overviewQuery = useOverview();
  const healthQuery = useHealth();

  if (overviewQuery.isPending) {
    return (
      <div className="space-y-8">
        <OverviewHeader />
        <ApiLoadingState label="Loading the evaluation release" rows={6} />
      </div>
    );
  }

  if (overviewQuery.isError) {
    return (
      <div className="space-y-8">
        <OverviewHeader />
        <ApiErrorState
          error={overviewQuery.error}
          onRetry={() => overviewQuery.refetch()}
        />
      </div>
    );
  }

  const envelope = overviewQuery.data;
  if (!envelope) {
    return (
      <div className="space-y-8">
        <OverviewHeader />
        <ApiLoadingState label="Waiting for the local API" rows={5} />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <OverviewHeader />
      <OverviewSections
        overview={envelope.data}
        meta={envelope.meta}
        health={healthQuery.data?.data ?? null}
        healthPending={healthQuery.isPending}
        healthError={healthQuery.error}
        onRetryHealth={() => healthQuery.refetch()}
      />
    </div>
  );
}

"use client";

import { ApiErrorState, ApiLoadingState } from "@/components/api-states";
import { useCandidates } from "@/lib/api/queries";

import { CandidatesHeader, CandidatesView } from "./candidates-view";

export function CandidatesContent() {
  const candidatesQuery = useCandidates();

  if (candidatesQuery.isPending) {
    return (
      <div className="space-y-8">
        <CandidatesHeader />
        <ApiLoadingState label="Loading the candidate set" rows={6} />
      </div>
    );
  }

  if (candidatesQuery.isError) {
    return (
      <div className="space-y-8">
        <CandidatesHeader />
        <ApiErrorState
          error={candidatesQuery.error}
          onRetry={() => candidatesQuery.refetch()}
        />
      </div>
    );
  }

  if (!candidatesQuery.data) {
    return null;
  }

  return (
    <CandidatesView
      data={candidatesQuery.data.data}
      meta={candidatesQuery.data.meta}
      isFetching={candidatesQuery.isFetching}
    />
  );
}

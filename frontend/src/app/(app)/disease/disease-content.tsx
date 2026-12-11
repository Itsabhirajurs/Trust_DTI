"use client";

import { useEffect, useState } from "react";

import { ApiErrorState, ApiLoadingState } from "@/components/api-states";
import { EmptyState } from "@/components/ui/empty-state";
import { useDisease, useDiseases } from "@/lib/api/queries";

import {
  clearRecentDiseaseSearches,
  readRecentDiseaseSearches,
  rememberDiseaseSearch,
} from "./disease-history";
import {
  DiseaseDetail,
  DiseaseHeader,
  DiseaseSearchPanel,
} from "./disease-view";

const DEFAULT_QUERY = "bilateral breast cancer";

export function DiseaseContent({
  initialQuery,
}: {
  initialQuery?: string;
} = {}) {
  const requestedQuery = initialQuery?.trim();
  const startingQuery = requestedQuery || DEFAULT_QUERY;
  const [query, setQuery] = useState(startingQuery);
  const [submittedQuery, setSubmittedQuery] = useState(startingQuery);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [proteinLimit, setProteinLimit] = useState(6);
  const [compoundLimit, setCompoundLimit] = useState(3);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);

  useEffect(() => {
    const recent = readRecentDiseaseSearches();
    setRecentSearches(recent);
    if (requestedQuery || !recent[0]) {
      return;
    }
    setQuery(recent[0]);
    setSubmittedQuery(recent[0]);
    setSelectedId(null);
  }, [requestedQuery]);

  const searchQuery = useDiseases({ q: submittedQuery, limit: 12 });
  const search = searchQuery.data?.data;
  const results = search?.items ?? [];
  const activeDiseaseId =
    selectedId && results.some((item) => item.disease_id === selectedId)
      ? selectedId
      : results[0]?.disease_id;
  const activeDisease = results.find(
    (item) => item.disease_id === activeDiseaseId,
  );

  const detailQuery = useDisease(activeDiseaseId ?? "", {
    proteins: proteinLimit,
    compounds: compoundLimit,
    association_limit: 50,
  });

  function handleSearch(value: string) {
    const next = value.trim();
    if (!next) {
      return;
    }
    setQuery(next);
    setSubmittedQuery(next);
    setSelectedId(null);
    setRecentSearches(rememberDiseaseSearch(next));
  }

  function handleClearHistory() {
    setRecentSearches(clearRecentDiseaseSearches());
  }

  return (
    <div className="space-y-8">
      <DiseaseHeader />
      <DiseaseSearchPanel
        query={query}
        search={search}
        selectedId={activeDiseaseId}
        isSearching={searchQuery.isFetching}
        error={searchQuery.isError ? searchQuery.error : undefined}
        recentSearches={recentSearches}
        onQueryChange={setQuery}
        onSearch={handleSearch}
        onSelectDisease={setSelectedId}
        onClearHistory={handleClearHistory}
        onRetry={() => searchQuery.refetch()}
      />

      {searchQuery.isError ? null : results.length === 0 ? null : !activeDiseaseId ? (
        <EmptyState
          title="No disease selected"
          body="Search for a disease to inspect its curated proteins and measured compound links."
        />
      ) : detailQuery.isPending ? (
        <ApiLoadingState
          label={`Loading ${activeDisease?.name ?? "the selected disease"}`}
          rows={6}
        />
      ) : detailQuery.isError ? (
        <ApiErrorState
          error={detailQuery.error}
          onRetry={() => detailQuery.refetch()}
        />
      ) : detailQuery.data ? (
        <DiseaseDetail
          detail={detailQuery.data.data}
          meta={detailQuery.data.meta}
          isFetching={detailQuery.isFetching}
          proteinLimit={proteinLimit}
          compoundLimit={compoundLimit}
          onProteinLimitChange={setProteinLimit}
          onCompoundLimitChange={setCompoundLimit}
        />
      ) : null}
    </div>
  );
}

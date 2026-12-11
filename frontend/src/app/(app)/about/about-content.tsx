"use client";

import { useFusionStatus, useHealth, useOverview } from "@/lib/api/queries";

import { AboutView } from "./about-view";

export function AboutContent() {
  const healthQuery = useHealth();
  const fusionQuery = useFusionStatus();
  const overviewQuery = useOverview();

  function handleRetry() {
    void healthQuery.refetch();
    void fusionQuery.refetch();
    void overviewQuery.refetch();
  }

  return (
    <AboutView
      health={healthQuery.data?.data ?? null}
      healthPending={healthQuery.isPending}
      healthError={healthQuery.error}
      meta={healthQuery.data?.meta ?? null}
      fusionStatus={fusionQuery.data?.data ?? null}
      fusionPending={fusionQuery.isPending}
      fusionError={fusionQuery.error}
      overview={overviewQuery.data?.data ?? null}
      overviewPending={overviewQuery.isPending}
      overviewError={overviewQuery.error}
      onRetry={handleRetry}
    />
  );
}

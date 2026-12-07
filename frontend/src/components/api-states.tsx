"use client";

import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton, SkeletonText } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api/client";

export function ApiLoadingState({
  label = "Loading local artifacts",
  rows = 3,
}: {
  label?: string;
  rows?: number;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="space-y-4 rounded-lg border border-border bg-surface p-5"
    >
      <p className="text-sm font-semibold text-ink">{label}</p>
      <Skeleton className="h-8 w-1/3" />
      <SkeletonText lines={rows} />
    </div>
  );
}

export function ApiErrorState({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry?: () => void;
}) {
  if (error instanceof ApiError) {
    return (
      <Alert
        tone="danger"
        title={error.status >= 500 ? "Local artifact unavailable" : "Request failed"}
        action={
          onRetry ? (
            <Button variant="secondary" size="sm" onClick={onRetry}>
              Try again
            </Button>
          ) : undefined
        }
      >
        <p>{error.message}</p>
        <p className="mt-1 text-xs">
          {error.code}
          {error.requestId ? ` · request ${error.requestId}` : ""}
        </p>
      </Alert>
    );
  }

  return (
    <Alert
      tone="danger"
      title="Unexpected client error"
      action={
        onRetry ? (
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Try again
          </Button>
        ) : undefined
      }
    >
      <p>The page could not render this section.</p>
    </Alert>
  );
}

type ApiBoundaryProps = {
  children: React.ReactNode;
  fallback?: (error: unknown, reset: () => void) => React.ReactNode;
};

type ApiBoundaryState = {
  error: unknown;
};

export class ApiBoundary extends React.Component<
  ApiBoundaryProps,
  ApiBoundaryState
> {
  state: ApiBoundaryState = { error: null };

  static getDerivedStateFromError(error: unknown): ApiBoundaryState {
    return { error };
  }

  reset = () => {
    this.setState({ error: null });
  };

  render() {
    if (this.state.error) {
      if (this.props.fallback) {
        return this.props.fallback(this.state.error, this.reset);
      }
      return <ApiErrorState error={this.state.error} onRetry={this.reset} />;
    }
    return this.props.children;
  }
}

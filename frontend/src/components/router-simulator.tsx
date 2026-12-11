"use client";

import { ArrowRight, Route, ShieldCheck } from "lucide-react";

import { ApiErrorState, ApiLoadingState } from "@/components/api-states";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
import type { RouterSimulationData } from "@/lib/api/client";
import { intentLabels, policyTone } from "@/lib/router-policy";

type RouterSet = {
  label: string;
  meaning: string;
};

export function RouterSimulator({
  sets,
  tiers,
  intents,
  conformalSet,
  anchorTier,
  budget,
  simulation,
  isPending,
  isFetching,
  error,
  onConformalSetChange,
  onAnchorTierChange,
  onBudgetChange,
  onRetry,
}: {
  sets: RouterSet[];
  tiers: string[];
  intents: string[];
  conformalSet: string;
  anchorTier: string;
  budget: number;
  simulation?: RouterSimulationData;
  isPending: boolean;
  isFetching: boolean;
  error?: unknown;
  onConformalSetChange: (value: string) => void;
  onAnchorTierChange: (value: string) => void;
  onBudgetChange: (value: number) => void;
  onRetry: () => void;
}) {
  const selectedSet = sets.find((set) => set.label === conformalSet);

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-2 border-b border-border/80 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-ink">Try the router</p>
          <p className="mt-0.5 text-xs leading-5 text-muted">
            Deterministic rules from the live policy API. No search is run.
          </p>
        </div>
        <Badge tone="teal" dot>
          Unit-tested logic
        </Badge>
      </div>

      <div className="grid gap-5 p-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div className="space-y-4">
          <div>
            <label
              htmlFor="router-set"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted"
            >
              Conformal prediction set
            </label>
            <Select value={conformalSet} onValueChange={onConformalSetChange}>
              <SelectTrigger id="router-set">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {sets.map((set) => (
                  <SelectItem key={set.label} value={set.label}>
                    {set.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedSet ? (
              <p className="mt-2 text-xs leading-5 text-muted">
                {selectedSet.meaning}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="router-tier"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted"
            >
              Disease anchor tier
            </label>
            <Select value={anchorTier} onValueChange={onAnchorTierChange}>
              <SelectTrigger id="router-tier">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {tiers.map((tier) => (
                  <SelectItem key={tier} value={tier}>
                    {tier}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <div className="mb-1.5 flex items-baseline justify-between gap-3">
              <label
                htmlFor="router-budget"
                className="text-xs font-semibold uppercase tracking-wide text-muted"
              >
                Documents per candidate
              </label>
              <Badge tone="blue" size="sm">
                {budget} slots
              </Badge>
            </div>
            <input
              id="router-budget"
              type="range"
              min={0}
              max={20}
              step={1}
              value={budget}
              aria-valuetext={`${budget} document slots`}
              onChange={(event) => onBudgetChange(Number(event.target.value))}
              className="h-2 w-full cursor-pointer accent-blue"
            />
            <div className="mt-1 flex justify-between text-[11px] tabular-nums text-muted">
              <span>0</span>
              <span>Review budget cap: 5</span>
              <span>20</span>
            </div>
          </div>

          {simulation ? (
            <div className="space-y-3" aria-live="polite">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="neutral" dot>
                  State {simulation.state}
                </Badge>
                <Badge tone="blue" dot>
                  Anchor {simulation.anchor_tier}
                </Badge>
                <Badge tone={policyTone(simulation.tone)} dot>
                  Policy {simulation.policy}
                </Badge>
                {isFetching ? (
                  <span className="text-xs text-muted">Updating...</span>
                ) : null}
              </div>
              <p className="rounded-md border border-border bg-[#f8fbfd] p-3 text-sm leading-6 text-muted">
                {simulation.rationale}
              </p>
            </div>
          ) : null}
        </div>

        <div className="min-w-0 rounded-md border border-border bg-[#fbfdfe] p-4">
          {error ? (
            <ApiErrorState error={error} onRetry={onRetry} />
          ) : isPending || !simulation ? (
            <ApiLoadingState label="Simulating the router" rows={4} />
          ) : (
            <>
              <div className="flex items-center gap-2">
                <Route className="size-4 text-blue" aria-hidden />
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Budget split by strategy
                </p>
              </div>

              {simulation.policy === "STOP" ? (
                <Alert tone="warning" className="mt-3">
                  The router spends no documents for a confidently INACTIVE set.
                  Fixed and disease-only strategies ignore the model state, so
                  they still allocate slots.
                </Alert>
              ) : null}

              <Table className="mt-3">
                <TableCaption className="mt-2 text-left text-xs">
                  Caps on document slots, not counts of retrieved papers. Combined
                  is the router policy above.
                </TableCaption>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-[150px]">Strategy</TableHead>
                    {intents.map((intent) => (
                      <TableHead key={intent} className="text-right">
                        {intentLabels[intent]?.label ?? intent}
                      </TableHead>
                    ))}
                    <TableHead className="text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {simulation.allocations.map((allocation) => (
                    <TableRow
                      key={allocation.strategy}
                      data-state={
                        allocation.strategy === "combined" ? "selected" : undefined
                      }
                    >
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-ink">
                            {allocation.label}
                          </span>
                          {allocation.strategy === "combined" ? (
                            <Badge tone="blue" size="sm">
                              Router
                            </Badge>
                          ) : null}
                        </div>
                      </TableCell>
                      {intents.map((intent) => (
                        <TableCell
                          key={`${allocation.strategy}-${intent}`}
                          className="text-right tabular-nums"
                        >
                          {allocation.counts[intent] ?? 0}
                        </TableCell>
                      ))}
                      <TableCell className="text-right font-semibold tabular-nums text-ink">
                        {allocation.total}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-5 text-muted">
                <ShieldCheck
                  className="mt-0.5 size-3.5 shrink-0 text-teal"
                  aria-hidden
                />
                Fixed ignores both signals. Uncertainty only and disease only
                each use one signal. Combined uses both.
              </p>

              {simulation.notes?.length ? (
                <ul className="mt-2 space-y-1 text-[11px] leading-5 text-muted">
                  {simulation.notes.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
              ) : null}
            </>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-2 border-t border-border/80 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs leading-5 text-muted">
          Confidently INACTIVE pairs STOP. Unknown evidence is never turned into
          contradiction.
        </p>
        <Button variant="ghost" size="sm" disabled>
          Route details live in the matrix above
          <ArrowRight aria-hidden />
        </Button>
      </div>
    </Card>
  );
}


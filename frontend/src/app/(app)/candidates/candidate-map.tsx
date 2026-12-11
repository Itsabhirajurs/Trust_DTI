"use client";

import {
  CartesianGrid,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

import {
  candidateStateLabel,
  candidateStateTone,
  formatAnchorScore,
  formatProbability,
  type Candidate,
} from "./candidates-format";

const stateColors: Record<string, string> = {
  ACTIVE_ONLY: "#159b85",
  UNCERTAIN: "#d99235",
  INACTIVE_ONLY: "#b24a4a",
};

const stateOrder = ["ACTIVE_ONLY", "UNCERTAIN", "INACTIVE_ONLY"];

type CandidatePoint = {
  x: number;
  y: number;
  candidate: Candidate;
  state: string;
};

function CandidateTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload?: CandidatePoint }>;
}) {
  const point = payload?.[0]?.payload;
  if (!active || !point) {
    return null;
  }
  const candidate = point.candidate;

  return (
    <div className="max-w-xs rounded-md border border-border bg-surface p-3 text-xs shadow-overlay">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-ink">{candidate.drug_name}</p>
          <p className="mt-0.5 text-muted">
            {candidate.gene_symbol} · {candidate.disease_name}
          </p>
        </div>
        <Badge tone={candidateStateTone[candidate.conformal_state]} size="sm" dot>
          {candidateStateLabel(candidate.conformal_state)}
        </Badge>
      </div>
      <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-muted">
        <dt>Classical p(ACTIVE)</dt>
        <dd className="text-right font-medium text-ink tabular-nums">
          {formatProbability(candidate.p_active)}
        </dd>
        <dt>Anchor score</dt>
        <dd className="text-right font-medium text-ink tabular-nums">
          {formatAnchorScore(candidate.anchor_score)}
        </dd>
      </dl>
    </div>
  );
}

export function CandidateMap({ items }: { items: Candidate[] }) {
  const points: CandidatePoint[] = items
    .filter(
      (candidate) =>
        candidate.p_active != null && candidate.anchor_score != null,
    )
    .map((candidate) => ({
      x: candidate.p_active as number,
      y: candidate.anchor_score as number,
      candidate,
      state: candidate.conformal_state,
    }));

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-border/80 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-ink">Candidate map</p>
          <p className="mt-0.5 max-w-xl text-xs leading-5 text-muted">
            Classical baseline p(ACTIVE) against the curated disease anchor.
            Colour encodes conformal state; the table repeats every value.
          </p>
        </div>
        <Badge tone="purple" size="sm" dot>
          Predicted vs curated
        </Badge>
      </div>

      {points.length ? (
        <>
          <div
            role="img"
            aria-label="Scatter plot of classical baseline p(ACTIVE) on the x-axis and curated anchor score on the y-axis. Three clusters show ACTIVE only, uncertain, and INACTIVE only candidates. The table below lists all nine candidates."
            className="h-[320px] w-full px-2 pt-4 sm:px-4"
          >
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart
                margin={{ top: 8, right: 16, bottom: 8, left: 0 }}
              >
                <CartesianGrid stroke="#d7e0ea" strokeDasharray="3 3" />
                <XAxis
                  type="number"
                  dataKey="x"
                  name="Classical p(ACTIVE)"
                  domain={[0, 1]}
                  ticks={[0, 0.25, 0.5, 0.75, 1]}
                  tickFormatter={(value: number) => value.toFixed(2)}
                  tick={{ fill: "#5f6e81", fontSize: 12 }}
                  axisLine={{ stroke: "#d7e0ea" }}
                  tickLine={false}
                  label={{
                    value: "Classical baseline p(ACTIVE)",
                    position: "insideBottom",
                    offset: -2,
                    fill: "#5f6e81",
                    fontSize: 12,
                  }}
                />
                <YAxis
                  type="number"
                  dataKey="y"
                  name="Anchor score"
                  domain={[0, 1]}
                  ticks={[0, 0.25, 0.5, 0.75, 1]}
                  tickFormatter={(value: number) => value.toFixed(2)}
                  tick={{ fill: "#5f6e81", fontSize: 12 }}
                  axisLine={{ stroke: "#d7e0ea" }}
                  tickLine={false}
                  width={48}
                  label={{
                    value: "Curated anchor score",
                    angle: -90,
                    position: "insideLeft",
                    fill: "#5f6e81",
                    fontSize: 12,
                  }}
                />
                <Tooltip
                  cursor={{ strokeDasharray: "3 3", stroke: "#b9c8d8" }}
                  content={<CandidateTooltip />}
                />
                {stateOrder.map((state) => (
                  <Scatter
                    key={state}
                    name={candidateStateLabel(state)}
                    data={points.filter((point) => point.state === state)}
                    fill={stateColors[state]}
                    stroke="#ffffff"
                    strokeWidth={2}
                    isAnimationActive={false}
                  />
                ))}
              </ScatterChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border/80 px-5 py-3 text-xs text-muted">
            {stateOrder.map((state) => (
              <span key={state} className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden
                  className="size-2 rounded-full"
                  style={{ backgroundColor: stateColors[state] }}
                />
                {candidateStateLabel(state)}
              </span>
            ))}
            <span className="ml-auto">Hover a point for pair details.</span>
          </div>
        </>
      ) : (
        <div className="px-5 py-10 text-center text-sm text-muted">
          No candidate has both a baseline probability and an anchor score in
          this view.
        </div>
      )}
    </Card>
  );
}

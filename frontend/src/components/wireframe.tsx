import * as React from "react";
import {
  BarChart3,
  Filter,
  Network,
  Search,
  SlidersHorizontal,
} from "lucide-react";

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
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export function ChartPlaceholder({
  title = "Chart area",
  description = "Wired to the local API in a later milestone.",
  variant = "bar",
  className,
}: {
  title?: string;
  description?: string;
  variant?: "bar" | "line" | "donut";
  className?: string;
}) {
  const bars = [44, 68, 52, 82, 61, 74, 48, 88, 57, 70, 45, 79];

  return (
    <Card className={cn("overflow-hidden", className)}>
      <div className="flex items-start justify-between gap-3 border-b border-border/80 px-5 py-4">
        <div>
          <p className="text-sm font-semibold text-ink">{title}</p>
          <p className="mt-0.5 text-xs leading-5 text-muted">{description}</p>
        </div>
        <Badge tone="neutral" size="sm">
          Illustrative layout
        </Badge>
      </div>
      <div className="p-5">
        {variant === "bar" ? (
          <div
            className="flex h-44 items-end gap-2"
            role="img"
            aria-label="Placeholder bar chart"
          >
            {bars.map((height, index) => (
              <div
                key={index}
                className={cn(
                  "flex-1 rounded-t-sm animate-fade-up",
                  index % 4 === 0
                    ? "bg-blue/75"
                    : index % 4 === 1
                      ? "bg-teal/70"
                      : index % 4 === 2
                        ? "bg-purple/60"
                        : "bg-amber/60",
                )}
                style={{
                  height: `${height}%`,
                  animationDelay: `${index * 18}ms`,
                }}
              />
            ))}
          </div>
        ) : variant === "line" ? (
          <div
            className="relative h-44 overflow-hidden rounded-md border border-border/70 bg-[#fbfdfe]"
            role="img"
            aria-label="Placeholder line chart"
          >
            <svg
              viewBox="0 0 480 176"
              className="h-full w-full"
              preserveAspectRatio="none"
              aria-hidden
            >
              <defs>
                <linearGradient id="lineFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2876b9" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#2876b9" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d="M0 132 C40 120 62 96 96 102 C130 108 150 66 190 74 C230 82 252 48 292 58 C332 68 350 34 390 42 C430 50 452 28 480 32 L480 176 L0 176 Z"
                fill="url(#lineFill)"
              />
              <path
                d="M0 132 C40 120 62 96 96 102 C130 108 150 66 190 74 C230 82 252 48 292 58 C332 68 350 34 390 42 C430 50 452 28 480 32"
                fill="none"
                stroke="#2876b9"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <path
                d="M0 150 C44 144 70 130 110 134 C150 138 176 112 216 118 C256 124 280 100 320 106 C360 112 388 94 424 98 C450 101 466 92 480 90"
                fill="none"
                stroke="#159b85"
                strokeWidth="2"
                strokeDasharray="5 5"
                strokeLinecap="round"
                opacity="0.7"
              />
            </svg>
          </div>
        ) : (
          <div className="flex h-44 items-center justify-center">
            <div
              className="relative size-36 rounded-full animate-fade-in"
              style={{
                background:
                  "conic-gradient(#2876b9 0 38%, #159b85 38% 64%, #7856a6 64% 84%, #d99235 84% 100%)",
              }}
              role="img"
              aria-label="Placeholder donut chart"
            >
              <div className="absolute inset-7 rounded-full bg-surface" />
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-xl font-semibold text-ink">—</span>
                <span className="text-[11px] text-muted">total</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}

export function TableSkeleton({
  rows = 6,
  columns = 4,
  title = "Evidence table",
  description = "Columns and rows follow the data contract.",
  className,
}: {
  rows?: number;
  columns?: number;
  title?: string;
  description?: string;
  className?: string;
}) {
  return (
    <Card className={cn("overflow-hidden", className)}>
      <div className="flex items-start justify-between gap-3 border-b border-border/80 px-5 py-4">
        <div>
          <p className="text-sm font-semibold text-ink">{title}</p>
          <p className="mt-0.5 text-xs leading-5 text-muted">{description}</p>
        </div>
        <Badge tone="neutral" size="sm">
          Placeholder
        </Badge>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-border bg-[#f7fafc]">
              {Array.from({ length: columns }).map((_, index) => (
                <th key={index} className="px-4 py-2.5 text-left">
                  <Skeleton className="h-2.5 w-20" />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: rows }).map((_, row) => (
              <tr key={row} className="border-b border-border/70 last:border-0">
                {Array.from({ length: columns }).map((_, column) => (
                  <td key={column} className="px-4 py-3">
                    <Skeleton
                      className={cn(
                        "h-3",
                        column === 0 ? "w-40" : column === columns - 1 ? "w-16" : "w-24",
                      )}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

export function FilterBar({
  title = "Filters",
  compact = false,
}: {
  title?: string;
  compact?: boolean;
}) {
  return (
    <Card
      className={cn(
        "flex flex-col gap-3 p-4 sm:flex-row sm:items-center",
        compact && "p-3",
      )}
    >
      <div className="relative min-w-0 flex-1">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-soft"
          aria-hidden
        />
        <Input
          aria-label="Search"
          placeholder="Search disease, compound, or pair"
          className="pl-9"
        />
      </div>
      <div className="flex items-center gap-2">
        <Select defaultValue="all">
          <SelectTrigger className="w-[150px]" aria-label="Evidence type">
            <SelectValue placeholder="Evidence type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All evidence</SelectItem>
            <SelectItem value="measured">Measured</SelectItem>
            <SelectItem value="curated">Curated</SelectItem>
            <SelectItem value="predicted">Predicted</SelectItem>
          </SelectContent>
        </Select>
        <Select defaultValue="all">
          <SelectTrigger className="w-[140px]" aria-label="Confidence">
            <SelectValue placeholder="Confidence" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All confidence</SelectItem>
            <SelectItem value="high">High</SelectItem>
            <SelectItem value="medium">Medium</SelectItem>
            <SelectItem value="low">Low or uncertain</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="secondary" size="icon" aria-label="More filters">
          <SlidersHorizontal aria-hidden />
        </Button>
      </div>
      <div className="flex items-center gap-2 sm:hidden">
        <Button variant="secondary" full>
          <Filter aria-hidden />
          {title}
        </Button>
      </div>
    </Card>
  );
}

export function ProvenanceLegend({ className }: { className?: string }) {
  const items = [
    { label: "Measured", className: "bg-teal" },
    { label: "Curated", className: "bg-blue" },
    { label: "Predicted", className: "bg-purple" },
    { label: "Uncertain", className: "bg-amber" },
  ];

  return (
    <div
      className={cn("flex flex-wrap items-center gap-x-4 gap-y-2", className)}
    >
      {items.map((item) => (
        <span
          key={item.label}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted"
        >
          <span className={cn("size-2 rounded-full", item.className)} />
          {item.label}
        </span>
      ))}
    </div>
  );
}

export function GraphPlaceholder({
  title = "Evidence neighbourhood",
  description = "Measured, curated, and predicted links stay visually distinct.",
  className,
}: {
  title?: string;
  description?: string;
  className?: string;
}) {
  return (
    <Card className={cn("overflow-hidden", className)}>
      <div className="flex items-start justify-between gap-3 border-b border-border/80 px-5 py-4">
        <div>
          <p className="text-sm font-semibold text-ink">{title}</p>
          <p className="mt-0.5 text-xs leading-5 text-muted">{description}</p>
        </div>
        <Badge tone="neutral" size="sm">
          Illustrative layout
        </Badge>
      </div>
      <div className="surface-grid relative min-h-[300px] p-4">
        <svg
          viewBox="0 0 640 320"
          className="h-full w-full"
          role="img"
          aria-label="Placeholder evidence network with measured, curated, and predicted links"
        >
          <g stroke="#94a7ba" strokeWidth="1.4" opacity="0.55">
            <path d="M320 160 C250 110 190 88 120 96" fill="none" />
            <path d="M320 160 C390 108 452 84 520 92" fill="none" />
            <path d="M320 160 C260 210 206 240 136 250" fill="none" />
            <path d="M320 160 C382 208 438 238 506 246" fill="none" />
            <path d="M320 160 C320 112 322 76 326 42" fill="none" />
          </g>
          <g stroke="#2876b9" strokeWidth="2" opacity="0.75">
            <path d="M320 160 C276 122 232 104 184 108" fill="none" />
            <path d="M320 160 C366 124 410 108 458 112" fill="none" />
          </g>
          <g stroke="#7856a6" strokeWidth="2" strokeDasharray="6 5" opacity="0.8">
            <path d="M320 160 C286 202 252 224 208 238" fill="none" />
            <path d="M320 160 C356 202 392 224 436 238" fill="none" />
          </g>
          <g stroke="#159b85" strokeWidth="2.4" opacity="0.9">
            <path d="M320 160 C320 128 320 96 320 66" fill="none" />
          </g>

          <g>
            <circle cx="320" cy="160" r="28" fill="#183153" />
            <circle cx="320" cy="160" r="34" fill="none" stroke="#183153" strokeOpacity="0.15" strokeWidth="6" />
            <text x="320" y="164" textAnchor="middle" fontSize="11" fontWeight="700" fill="#ffffff">
              DISEASE
            </text>
          </g>

          <g>
            <circle cx="120" cy="96" r="17" fill="#159b85" />
            <text x="120" y="100" textAnchor="middle" fontSize="8" fontWeight="700" fill="#ffffff">
              M
            </text>
            <circle cx="520" cy="92" r="17" fill="#159b85" />
            <text x="520" y="96" textAnchor="middle" fontSize="8" fontWeight="700" fill="#ffffff">
              M
            </text>
          </g>

          <g>
            <circle cx="184" cy="108" r="14" fill="#2876b9" />
            <circle cx="458" cy="112" r="14" fill="#2876b9" />
            <circle cx="136" cy="250" r="14" fill="#2876b9" />
            <circle cx="506" cy="246" r="14" fill="#2876b9" />
          </g>

          <g>
            <circle cx="208" cy="238" r="14" fill="#7856a6" />
            <circle cx="436" cy="238" r="14" fill="#7856a6" />
            <circle cx="326" cy="42" r="14" fill="#7856a6" />
          </g>
        </svg>
        <div className="absolute inset-x-4 bottom-3 flex items-center justify-between gap-3 rounded-md border border-border/70 bg-surface/90 px-3 py-2 backdrop-blur">
          <ProvenanceLegend />
          <span className="hidden text-[11px] font-medium text-muted sm:inline">
            Placeholder graph
          </span>
        </div>
      </div>
    </Card>
  );
}

export function StatBadgeStrip({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <Badge tone="teal" dot>
        Measured
      </Badge>
      <Badge tone="blue" dot>
        Curated
      </Badge>
      <Badge tone="purple" dot>
        Predicted
      </Badge>
      <Badge tone="amber" dot>
        Uncertain
      </Badge>
      <Badge tone="neutral">
        <Network className="mr-0.5" aria-hidden />
        Local replica
      </Badge>
      <Badge tone="neutral">
        <BarChart3 className="mr-0.5" aria-hidden />
        Pilot evidence
      </Badge>
    </div>
  );
}

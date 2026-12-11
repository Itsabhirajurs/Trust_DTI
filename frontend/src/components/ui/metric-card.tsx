import * as React from "react";
import { ArrowDownRight, ArrowUpRight, Minus, type LucideIcon } from "lucide-react";

import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const toneAccent: Record<string, string> = {
  blue: "bg-blue-soft text-blue",
  teal: "bg-teal-soft text-teal",
  amber: "bg-amber-soft text-amber",
  red: "bg-red-soft text-red",
  purple: "bg-purple-soft text-purple",
  neutral: "bg-[#eef3f8] text-muted",
};

export function MetricCard({
  label,
  value,
  note,
  icon: Icon,
  tone = "neutral",
  trend,
  className,
}: {
  label: string;
  value: React.ReactNode;
  note?: React.ReactNode;
  icon?: LucideIcon;
  tone?: keyof typeof toneAccent;
  trend?: { direction: "up" | "down" | "flat"; label: string };
  className?: string;
}) {
  const TrendIcon =
    trend?.direction === "up"
      ? ArrowUpRight
      : trend?.direction === "down"
        ? ArrowDownRight
        : Minus;

  return (
    <Card
      className={cn(
        "hover-lift flex flex-col justify-between gap-4 p-5",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium leading-5 text-muted">{label}</p>
        {Icon ? (
          <span
            className={cn(
              "flex size-8 items-center justify-center rounded-md",
              toneAccent[tone] ?? toneAccent.neutral,
            )}
          >
            <Icon className="size-4" aria-hidden />
          </span>
        ) : null}
      </div>
      <div>
        <p className="text-[28px] font-semibold leading-none tracking-tight text-ink tabular-nums sm:text-[32px]">
          {value}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
          {note ? (
            <p className="text-xs leading-5 text-muted">{note}</p>
          ) : null}
          {trend ? (
            <span
              className={cn(
                "inline-flex items-center gap-0.5 text-xs font-semibold",
                trend.direction === "up"
                  ? "text-teal"
                  : trend.direction === "down"
                    ? "text-red"
                    : "text-muted",
              )}
            >
              <TrendIcon className="size-3" aria-hidden />
              {trend.label}
            </span>
          ) : null}
        </div>
      </div>
    </Card>
  );
}

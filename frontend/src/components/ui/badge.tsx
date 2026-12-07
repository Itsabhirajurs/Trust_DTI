import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-5 whitespace-nowrap [&_svg]:size-3 [&_svg]:shrink-0",
  {
    variants: {
      tone: {
        neutral: "border-border bg-[#f7fafc] text-muted",
        blue: "border-blue/20 bg-blue-soft text-[#1f629b]",
        teal: "border-teal/20 bg-teal-soft text-[#0f7d6b]",
        amber: "border-amber/25 bg-amber-soft text-[#975f1a]",
        red: "border-red/20 bg-red-soft text-[#973b3b]",
        purple: "border-purple/20 bg-purple-soft text-[#66468f]",
        ink: "border-ink/15 bg-ink text-white",
      },
      size: {
        sm: "px-2 py-0 text-[11px]",
        md: "px-2.5 py-0.5 text-xs",
        lg: "px-3 py-1 text-sm",
      },
    },
    defaultVariants: {
      tone: "neutral",
      size: "md",
    },
  },
);

const dotTone: Record<string, string> = {
  neutral: "bg-muted-soft",
  blue: "bg-blue",
  teal: "bg-teal",
  amber: "bg-amber",
  red: "bg-red",
  purple: "bg-purple",
  ink: "bg-white",
};

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
  dot?: boolean;
}

export function Badge({
  className,
  tone = "neutral",
  size,
  dot = false,
  children,
  ...props
}: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ tone, size }), className)} {...props}>
      {dot ? (
        <span
          aria-hidden
          className={cn("size-1.5 rounded-full", dotTone[tone ?? "neutral"])}
        />
      ) : null}
      {children}
    </span>
  );
}

import * as React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  ShieldAlert,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

const toneStyles: Record<
  string,
  { container: string; icon: string; Icon: LucideIcon }
> = {
  info: {
    container: "border-blue/20 bg-blue-soft text-[#1b4f78]",
    icon: "text-blue",
    Icon: Info,
  },
  success: {
    container: "border-teal/25 bg-teal-soft text-[#0d5f53]",
    icon: "text-teal",
    Icon: CheckCircle2,
  },
  warning: {
    container: "border-amber/30 bg-amber-soft text-[#7c521a]",
    icon: "text-amber",
    Icon: AlertTriangle,
  },
  danger: {
    container: "border-red/20 bg-red-soft text-[#7d3232]",
    icon: "text-red",
    Icon: ShieldAlert,
  },
  neutral: {
    container: "border-border bg-[#f7fafc] text-ink",
    icon: "text-muted",
    Icon: Info,
  },
};

export interface AlertProps extends React.HTMLAttributes<HTMLDivElement> {
  tone?: keyof typeof toneStyles;
  title?: string;
  icon?: LucideIcon;
  action?: React.ReactNode;
}

export function Alert({
  tone = "info",
  title,
  icon,
  action,
  className,
  children,
  ...props
}: AlertProps) {
  const styles = toneStyles[tone] ?? toneStyles.info;
  const Icon = icon ?? styles.Icon;

  return (
    <div
      role="status"
      className={cn(
        "flex gap-3 rounded-md border p-4 text-sm leading-6",
        styles.container,
        className,
      )}
      {...props}
    >
      <Icon className={cn("mt-0.5 size-4 shrink-0", styles.icon)} aria-hidden />
      <div className="min-w-0 flex-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className="text-current/90">{children}</div> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

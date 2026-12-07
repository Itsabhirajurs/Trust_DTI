import * as React from "react";
import { FolderSearch, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

export function EmptyState({
  title,
  body,
  icon: Icon = FolderSearch,
  action,
  className,
}: {
  title: string;
  body?: React.ReactNode;
  icon?: LucideIcon;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border bg-[#f9fbfd] px-6 py-10 text-center",
        className,
      )}
    >
      <span className="flex size-11 items-center justify-center rounded-full bg-blue-soft text-blue">
        <Icon className="size-5" aria-hidden />
      </span>
      <div>
        <p className="text-base font-semibold text-ink">{title}</p>
        {body ? (
          <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-muted">
            {body}
          </p>
        ) : null}
      </div>
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  );
}

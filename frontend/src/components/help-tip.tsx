"use client";

import { CircleHelp } from "lucide-react";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export function HelpTip({
  term,
  definition,
  className,
}: {
  term: string;
  definition: string;
  className?: string;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className={cn(
            "inline-flex size-5 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-[#eaf1f8] hover:text-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue/40",
            className,
          )}
        >
          <CircleHelp className="size-3.5" aria-hidden />
          <span className="sr-only">
            {term}: {definition}
          </span>
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-72 leading-5">
        <span className="font-semibold">{term}.</span> {definition}
      </TooltipContent>
    </Tooltip>
  );
}

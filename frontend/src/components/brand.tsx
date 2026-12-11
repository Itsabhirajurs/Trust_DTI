import Image from "next/image";

import { cn } from "@/lib/utils";

export function BrandMark({
  className,
  size = 40,
}: {
  className?: string;
  size?: number;
}) {
  return (
    <Image
      src="/trustdti-mark.png"
      alt="TrustDTI mark"
      width={size}
      height={size}
      unoptimized
      className={cn("shrink-0 object-contain", className)}
    />
  );
}

export function BrandLockup({
  className,
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <BrandMark size={compact ? 32 : 38} />
      <div className="leading-none">
        <p
          className={cn(
            "font-semibold tracking-tight text-ink",
            compact ? "text-base" : "text-lg",
          )}
        >
          Trust<span className="text-blue">DTI</span>
        </p>
        {!compact ? (
          <p className="mt-1 text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
            Evidence triage
          </p>
        ) : null}
      </div>
    </div>
  );
}

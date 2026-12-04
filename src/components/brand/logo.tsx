import { cn } from "@/lib/utils";

/** BenbyBooth mark: a gold camera with a little holiday sparkle. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={cn("size-8", className)} aria-hidden="true">
      <rect x="15" y="7" width="14" height="8" rx="3" fill="var(--brand)" />
      <rect x="4" y="12" width="40" height="30" rx="9" fill="var(--brand)" />
      <circle cx="24" cy="27" r="9.5" fill="var(--background)" />
      <circle cx="24" cy="27" r="5.5" fill="var(--brand)" />
      <path d="M38 15.5l1.3 2.9 2.9 1.3-2.9 1.3-1.3 2.9-1.3-2.9-2.9-1.3 2.9-1.3z" fill="var(--holly)" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("font-heading text-xl font-bold tracking-tight", className)}>
      Benby<span className="text-brand">Booth</span>
    </span>
  );
}

/** Editorial wordmark for light (ivory) surfaces: the name in serif, "Booth" in burgundy italic. */
export function LogoEditorial({ className }: { className?: string }) {
  return (
    <span className={cn("font-heading text-2xl font-normal tracking-tight text-charcoal", className)}>
      Benby<span className="italic text-burgundy">Booth</span>
    </span>
  );
}

export function Logo({ className, markClassName }: { className?: string; markClassName?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark className={markClassName} />
      <Wordmark />
    </span>
  );
}

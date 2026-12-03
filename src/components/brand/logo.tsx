import { cn } from "@/lib/utils";

/** POTOBOT mark: a camera-bot whose lens is its eye. */
export function LogoMark({ className, title }: { className?: string; title?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={cn("size-8", className)}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <line x1="32" y1="4.5" x2="32" y2="12" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <circle cx="32" cy="4.5" r="3.5" fill="var(--brand)" />
      <rect x="13" y="9" width="15" height="9" rx="3" fill="currentColor" />
      <rect x="5" y="13" width="54" height="45" rx="15" fill="currentColor" />
      <circle cx="32" cy="34" r="14" fill="var(--background)" />
      <circle cx="32" cy="34" r="8.5" fill="currentColor" />
      <circle cx="28.4" cy="30.4" r="2.6" fill="var(--background)" />
      <rect x="45" y="19" width="7" height="4.5" rx="1.5" fill="var(--brand)" />
      <path d="M25 51.5 Q32 55 39 51.5" fill="none" stroke="var(--background)" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("font-heading text-xl font-extrabold tracking-[-0.04em]", className)}>
      POTOBOT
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

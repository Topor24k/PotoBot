import { cn } from "@/lib/utils";

/** A sprig of holly: two leaves and three berries. */
export function Holly({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 40" className={cn("block", className)} aria-hidden="true">
      <path
        d="M32 23 C26 15 17 10 4 12 C8 14.5 6.5 18 9.5 20 C6.5 22 9 25.5 12.5 25.5 C11.5 28.5 15.5 30 17.5 28.5 C21 31 26.5 29 32 23 Z"
        fill="#2f8a4e"
      />
      <path
        d="M32 23 C38 15 47 10 60 12 C56 14.5 57.5 18 54.5 20 C57.5 22 55 25.5 51.5 25.5 C52.5 28.5 48.5 30 46.5 28.5 C43 31 37.5 29 32 23 Z"
        fill="#23733f"
      />
      <path d="M31 22.5 C24 18 15 15.5 8 15.5 M33 22.5 C40 18 49 15.5 56 15.5" stroke="#174f2b" strokeWidth="1.2" strokeLinecap="round" fill="none" />
      <circle cx="32" cy="24" r="5" fill="#d7263d" />
      <circle cx="26.5" cy="29" r="4.5" fill="#c0202f" />
      <circle cx="37.5" cy="29" r="4.5" fill="#e0384a" />
      <circle cx="30.5" cy="22.3" r="1.4" fill="#fff" opacity="0.7" />
      <circle cx="25.2" cy="27.5" r="1.2" fill="#fff" opacity="0.6" />
      <circle cx="36.2" cy="27.5" r="1.2" fill="#fff" opacity="0.6" />
    </svg>
  );
}

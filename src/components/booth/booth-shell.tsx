"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { LogoMark } from "@/components/brand/logo";
import { cn } from "@/lib/utils";

export const BOOTH_STEPS = ["Frame", "Photos", "Pick", "Save"] as const;

/** "Step 2 of 4" as dots with the current step's name. */
export function StepIndicator({ step, className }: { step: number; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center gap-1.5", className)}>
      <ol className="flex items-center gap-1.5" aria-hidden="true">
        {BOOTH_STEPS.map((s, i) => (
          <li
            key={s}
            className={cn(
              "h-1.5 rounded-full transition-all duration-300 motion-reduce:transition-none",
              i + 1 === step ? "w-6 bg-brand" : i + 1 < step ? "w-1.5 bg-brand/60" : "w-1.5 bg-white/25",
            )}
          />
        ))}
      </ol>
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        Step {step} of {BOOTH_STEPS.length}
        <span className="text-foreground"> · {BOOTH_STEPS[step - 1]}</span>
      </p>
    </div>
  );
}

/** Page frame for the phone flow screens (everything except the camera). */
export function BoothShell({
  step,
  back,
  children,
  footer,
  className,
}: {
  step: number;
  /** where the back arrow goes; omit to hide it */
  back?: { href: string; label: string } | { onClick: () => void; label: string };
  children: React.ReactNode;
  /** sticky action bar at the bottom */
  footer?: React.ReactNode;
  className?: string;
}) {
  const backClass =
    "grid size-11 place-items-center rounded-full bg-white/10 text-foreground transition-colors hover:bg-white/20 focus-visible:outline-2";
  return (
    <div className="bg-festive sparkles flex min-h-svh flex-1 flex-col">
      <header className="sticky top-0 z-20 grid grid-cols-[2.75rem_1fr_2.75rem] items-center gap-2 bg-background/70 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur-md">
        <div>
          {back &&
            ("href" in back ? (
              <Link href={back.href} aria-label={back.label} className={backClass}>
                <ArrowLeft aria-hidden="true" className="size-5" />
              </Link>
            ) : (
              <button type="button" onClick={back.onClick} aria-label={back.label} className={backClass}>
                <ArrowLeft aria-hidden="true" className="size-5" />
              </button>
            ))}
        </div>
        <StepIndicator step={step} />
        <div className="flex justify-end">
          <LogoMark className="size-8" />
        </div>
      </header>
      <main id="main" className={cn("mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 pb-6 sm:px-6", className)}>
        {children}
      </main>
      {footer && (
        <div className="sticky bottom-0 z-20 border-t border-white/10 bg-background/85 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-md">
          <div className="mx-auto w-full max-w-5xl">{footer}</div>
        </div>
      )}
    </div>
  );
}

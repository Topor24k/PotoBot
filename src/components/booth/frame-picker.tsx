"use client";

/* eslint-disable @next/next/no-img-element */
import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { type Frame, FRAMES, slotStyle } from "@/lib/booth/frames";
import { useBooth } from "@/lib/booth/store";
import { cn } from "@/lib/utils";
import { BoothShell } from "./booth-shell";
import { useBoothSession } from "./use-booth-session";

/** Frame preview with every photo spot outlined and numbered. */
export function FrameOutline({ frame, className, imgClassName }: { frame: Frame; className?: string; imgClassName?: string }) {
  return (
    <span className={cn("relative block max-w-full", className)}>
      <img src={frame.thumb} alt="" width={frame.width} height={frame.height} className={cn("block h-auto w-auto max-w-full rounded-sm", imgClassName)} />
      {frame.slots.map((slot, i) => (
        <span
          key={i}
          className="absolute grid place-items-center rounded-[3px] border-2 border-dashed border-brand bg-brand/15"
          style={slotStyle(frame, slot)}
          aria-hidden="true"
        >
          <span className="grid size-6 place-items-center rounded-full bg-brand font-mono text-xs font-bold text-brand-foreground shadow">{i + 1}</span>
        </span>
      ))}
    </span>
  );
}

export function FramePicker() {
  const router = useRouter();
  useBoothSession("none");
  const frameId = useBooth((s) => s.frameId);
  const shotCount = useBooth((s) => s.shots.length);
  const chooseFrame = useBooth((s) => s.chooseFrame);
  const [switchTo, setSwitchTo] = useState<Frame | null>(null);

  const go = (frame: Frame) => {
    chooseFrame(frame.id);
    router.push("/booth/camera");
  };

  const pick = (frame: Frame) => {
    if (shotCount > 0 && frameId && frameId !== frame.id) setSwitchTo(frame);
    else go(frame);
  };

  return (
    <BoothShell step={1} back={{ href: "/", label: "Back to the start" }}>
      <div className="pb-4 pt-2 text-center sm:pb-8 sm:pt-6">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Choose your frame</h1>
        <p className="mt-2 text-muted-foreground">Your photos go into the spots outlined in gold.</p>
      </div>

      <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        {FRAMES.map((f) => {
          const current = f.id === frameId;
          return (
            <li key={f.id}>
              <button
                type="button"
                onClick={() => pick(f)}
                aria-label={`${f.name}: ${f.detail}`}
                aria-current={current ? "true" : undefined}
                className={cn(
                  "group flex h-full w-full flex-col items-center gap-3 rounded-2xl border bg-white/[0.04] p-3 text-center transition-colors sm:p-4",
                  "hover:border-brand/70 hover:bg-white/[0.07] focus-visible:outline-2 focus-visible:outline-offset-2",
                  current ? "border-brand ring-1 ring-brand" : "border-white/12",
                )}
              >
                <span className="grid h-[min(24svh,15rem)] w-full place-items-center sm:h-72">
                  <FrameOutline frame={f} imgClassName="max-h-[min(24svh,15rem)] sm:max-h-72" />
                </span>
                <span>
                  <span className="flex items-center justify-center gap-1.5 font-heading text-lg font-bold">
                    {current && <Check aria-hidden="true" className="size-4 text-brand" />}
                    {f.name}
                  </span>
                  <span className="block text-sm text-muted-foreground">{f.detail}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <AlertDialog open={switchTo !== null} onOpenChange={(o) => !o && setSwitchTo(null)}>
        <AlertDialogContent className="border-border bg-card text-foreground">
          <AlertDialogHeader>
            <AlertDialogTitle>Switch to the {switchTo?.name} frame?</AlertDialogTitle>
            <AlertDialogDescription>
              The {shotCount} photo{shotCount === 1 ? "" : "s"} you took for the other frame will be removed, and you&apos;ll take new ones.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep my photos</AlertDialogCancel>
            <AlertDialogAction onClick={() => switchTo && go(switchTo)}>Switch frame</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </BoothShell>
  );
}

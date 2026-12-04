"use client";

/* eslint-disable @next/next/no-img-element */
import { Check, Loader2, RefreshCcw, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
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
import { Button } from "@/components/ui/button";
import { useBooth } from "@/lib/booth/store";
import { cn } from "@/lib/utils";
import { BoothShell } from "./booth-shell";
import { Collage } from "./collage";
import { useBoothSession } from "./use-booth-session";

export function BoothReview() {
  const router = useRouter();
  const { ready, frame } = useBoothSession("shots");
  const shots = useBooth((s) => s.shots);
  const picks = useBooth((s) => s.picks);
  const togglePick = useBooth((s) => s.togglePick);
  const setShots = useBooth((s) => s.setShots);
  const [confirmRetake, setConfirmRetake] = useState(false);

  if (!ready || !frame) {
    return (
      <BoothShell step={3}>
        <div className="m-auto flex items-center gap-2 text-muted-foreground" role="status">
          <Loader2 aria-hidden="true" className="size-5 animate-spin" /> Loading your photos…
        </div>
      </BoothShell>
    );
  }

  const byId = new Map(shots.map((s) => [s.id, s]));
  const slotPhotos = Array.from({ length: frame.count }, (_, i) => byId.get(picks[i] ?? "")?.url ?? null);
  const filled = slotPhotos.filter(Boolean).length;
  const missing = frame.count - filled;
  const choosing = shots.length > frame.count;

  const tap = (id: string) => {
    if (!picks.includes(id) && missing === 0) {
      toast.message("Your frame is full", { id: "frame-full", description: "Tap a picked photo first to take it out, then pick another." });
      return;
    }
    togglePick(id);
  };

  const retakeAll = () => {
    setConfirmRetake(false);
    setShots([]);
    router.push("/booth/camera");
  };

  return (
    <BoothShell
      step={3}
      back={{ href: "/booth/camera", label: "Back to the camera" }}
      footer={
        <div className="grid grid-cols-[auto_1fr] gap-3">
          <Button variant="outline" onClick={() => setConfirmRetake(true)} className="h-12 rounded-full border-white/25 bg-transparent px-5 hover:bg-white/10">
            <RefreshCcw aria-hidden="true" /> Retake all
          </Button>
          <Button
            onClick={() => router.push("/booth/done")}
            disabled={missing > 0}
            className="h-12 rounded-full bg-brand text-base font-semibold text-brand-foreground hover:bg-brand/90"
          >
            {missing > 0 ? (
              `Pick ${missing} more`
            ) : (
              <>
                <Sparkles aria-hidden="true" /> Generate photo
              </>
            )}
          </Button>
        </div>
      }
    >
      <div className="pb-4 pt-2 text-center sm:pb-6 sm:pt-4">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{choosing ? "Pick your best" : "Looking good!"}</h1>
        <p className="mt-1.5 text-muted-foreground">
          {choosing
            ? `Tap ${frame.count} of your ${shots.length} takes to put them in your frame.`
            : "This is your photo. Generate it, or retake all photos."}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2 lg:items-start lg:gap-10">
        <div className="grid h-[44svh] w-full place-items-center [container-type:size] short:h-[70svh] lg:h-[64svh]">
          <Collage
            frame={frame}
            photos={slotPhotos}
            style={{ width: `min(100cqw, calc(100cqh * ${frame.width / frame.height}))` }}
            alt={`Preview of your ${frame.name.toLowerCase()} frame with ${filled} of ${frame.count} photos`}
          />
        </div>

        <section aria-labelledby="takes-title" className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="takes-title" className="font-heading text-xl font-bold">
              Your takes
            </h2>
            <p className="text-sm text-muted-foreground" aria-live="polite">
              <span className={cn("font-semibold", missing === 0 ? "text-success" : "text-foreground")}>
                {filled} of {frame.count}
              </span>{" "}
              picked
            </p>
          </div>
          <ul className="grid grid-cols-3 gap-2 sm:gap-3">
            {shots.map((s, i) => {
              const slot = picks.indexOf(s.id);
              const on = slot >= 0;
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => tap(s.id)}
                    aria-pressed={on}
                    aria-label={`Take ${i + 1}${on ? `, in photo spot ${slot + 1}. Tap to take it out.` : ". Tap to put it in your frame."}`}
                    className={cn(
                      "relative block aspect-square w-full overflow-hidden rounded-xl transition-all focus-visible:outline-2 focus-visible:outline-offset-2",
                      on ? "ring-[3px] ring-brand" : "opacity-75 ring-1 ring-white/15 hover:opacity-100",
                    )}
                  >
                    <img src={s.url} alt="" className="size-full object-cover" />
                    <span
                      className={cn(
                        "absolute left-1.5 top-1.5 grid size-7 place-items-center rounded-full font-mono text-sm font-bold",
                        on ? "bg-brand text-brand-foreground shadow" : "border-2 border-white/80 bg-black/30",
                      )}
                      aria-hidden="true"
                    >
                      {on ? slot + 1 : ""}
                    </span>
                    {on && (
                      <span className="absolute bottom-1.5 right-1.5 grid size-6 place-items-center rounded-full bg-black/60" aria-hidden="true">
                        <Check className="size-3.5 text-brand" />
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
          {choosing && (
            <p className="text-xs text-muted-foreground">The number on a photo is its spot in the frame. Tap a picked photo to take it out.</p>
          )}
        </section>
      </div>

      <AlertDialog open={confirmRetake} onOpenChange={setConfirmRetake}>
        <AlertDialogContent className="border-border bg-card text-foreground">
          <AlertDialogHeader>
            <AlertDialogTitle>Retake all photos?</AlertDialogTitle>
            <AlertDialogDescription>
              Your {shots.length} takes will be removed and the camera opens again. This can&apos;t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep these</AlertDialogCancel>
            <AlertDialogAction onClick={retakeAll}>Retake all</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </BoothShell>
  );
}

"use client";

/* eslint-disable @next/next/no-img-element */
import { ArrowLeft, ArrowRight, Pause, SlidersHorizontal, SwitchCamera, Timer } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { SIDE_PANEL_QUERY, useMediaQuery } from "@/hooks/use-media-query";
import { MAX_TAKES, minTakes } from "@/lib/booth/frames";
import { MAX_PHOTOS, shotsFromFiles } from "@/lib/booth/import-photos";
import { newId, useBooth } from "@/lib/booth/store";
import type { Shot, TimerSeconds } from "@/lib/booth/types";
import { beep, shutterSound, unlockAudio, vibrate } from "@/lib/media";
import { cn } from "@/lib/utils";
import { CameraError, CameraLoading, Countdown, RoundAction, Shutter, TakesPicker, TakeTray, ZoomChips } from "./booth-parts";
import { CameraSettings } from "./camera-settings";
import { useBoothSession } from "./use-booth-session";
import { useCamera } from "./use-camera";

type Status = "idle" | "countdown" | "capturing" | "preview";

class Aborted extends Error {}

const NEXT_TIMER: Record<TimerSeconds, TimerSeconds> = { 5: 7, 7: 10, 10: 5 };

function sleep(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) return reject(new Aborted());
    const t = setTimeout(resolve, ms);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(t);
        reject(new Aborted());
      },
      { once: true },
    );
  });
}

const chip = "inline-flex h-10 items-center gap-1.5 rounded-full bg-white/12 px-3 text-xs font-bold tracking-wide text-white transition-colors hover:bg-white/20";
const iconButton = "grid size-10 place-items-center rounded-full bg-white/12 text-white transition-colors hover:bg-white/20";

export function BoothCamera() {
  const router = useRouter();
  const { frame } = useBoothSession("frame");
  const settings = useBooth((s) => s.settings);
  const setSettings = useBooth((s) => s.setSettings);
  const takes = useBooth((s) => s.takes);
  const setTakes = useBooth((s) => s.setTakes);
  const setShots = useBooth((s) => s.setShots);
  const savedCount = useBooth((s) => s.shots.length);
  const sidePanel = useMediaQuery(SIDE_PANEL_QUERY);
  const coarse = useMediaQuery("(pointer: coarse)");

  const [shooting, setShooting] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [taken, setTaken] = useState<Shot[]>([]);
  const [current, setCurrent] = useState<number | null>(null);
  const [count, setCount] = useState<number | null>(null);
  const [flash, setFlash] = useState(false);
  const [preview, setPreview] = useState<Shot | null>(null);
  const [announce, setAnnounce] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const {
    attach: attachVideo,
    status: cameraStatus,
    start: startCamera,
    capture,
    canSwitch,
    videoCount,
    zoomStops,
    selectZoom,
  } = useCamera({ facing: settings.facing });
  const ready = cameraStatus === "ready";
  const mirrored = settings.mirror && settings.facing === "user";
  // Phones may list their cameras only after permission, so offer the flip button on touch devices.
  const canFlip = canSwitch || (coarse && videoCount !== 1);
  const min = frame ? minTakes(frame) : 2;
  const total = Math.max(min, takes);

  const clearShoot = useCallback(() => {
    setShooting(false);
    setTaken([]);
    setCount(null);
    setPreview(null);
    setFlash(false);
    setStatus("idle");
    setCurrent(null);
  }, []);

  // Next.js keeps this page alive (hidden) after leaving it: come back to a fresh camera, e.g. after "Retake all".
  useLayoutEffect(
    () => () => {
      clearShoot();
      setImporting(false);
      setSettingsOpen(false);
    },
    [clearShoot],
  );

  /* ---------- stop on unmount / when the phone locks or switches apps ---------- */
  useEffect(() => {
    const onHide = () => document.visibilityState === "hidden" && abortRef.current?.abort();
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      abortRef.current?.abort();
    };
  }, []);

  const shootOne = useCallback(
    async (index: number, signal: AbortSignal): Promise<Shot> => {
      const { timer, sound } = useBooth.getState().settings;
      setCurrent(index);
      setStatus("countdown");
      setAnnounce(`Take ${index + 1} of ${total} in ${timer} seconds`);
      for (let s = timer; s >= 1; s--) {
        setCount(s);
        if (sound) beep(s <= 3 ? 988 : 660, s <= 3 ? 0.11 : 0.07);
        if (s <= 3) vibrate(25);
        await sleep(1000, signal);
      }
      setCount(null);
      setStatus("capturing");
      setFlash(true);
      setTimeout(() => setFlash(false), 450);
      if (sound) shutterSound();
      vibrate(60);
      const cap = await capture(mirrored);
      const shot: Shot = { id: newId("shot"), blob: cap.blob, url: URL.createObjectURL(cap.blob), width: cap.width, height: cap.height, takenAt: Date.now() };
      setPreview(shot);
      setStatus("preview");
      setAnnounce(`Captured take ${index + 1}`);
      return shot;
    },
    [capture, mirrored, total],
  );

  const start = async () => {
    if (!ready || !frame || shooting) return;
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    unlockAudio();
    setSettingsOpen(false);
    setShooting(true);
    setTaken([]);
    const done: Shot[] = [];
    try {
      for (let i = 0; i < total; i++) {
        const shot = await shootOne(i, ac.signal);
        done.push(shot);
        setTaken([...done]);
        await sleep(i === total - 1 ? 900 : 1300, ac.signal);
        setPreview(null);
      }
      setShots(done);
      setAnnounce("All takes done. Now pick your best.");
      router.push("/booth/review");
    } catch (err) {
      done.forEach((s) => URL.revokeObjectURL(s.url));
      clearShoot();
      if (err instanceof Aborted) toast.message("Stopped. Tap the shutter to start again.");
      else toast.error("Couldn't take the photo. Please try again.");
    }
  };

  const stop = () => abortRef.current?.abort();

  /** Camera blocked: take the photos from the phone's gallery instead. */
  const importPhotos = async (files: File[]) => {
    if (!frame) return;
    const images = files.filter((f) => !f.type || f.type.startsWith("image/"));
    if (images.length < frame.count) {
      toast.error(`Pick at least ${frame.count} photo${frame.count > 1 ? "s" : ""} for this frame.`);
      return;
    }
    if (images.length > MAX_PHOTOS) toast.message(`Using the first ${MAX_PHOTOS} photos.`);
    setImporting(true);
    try {
      const imported = await shotsFromFiles(images);
      if (imported.length < frame.count) throw new Error("Not enough readable photos");
      setShots(imported);
      router.push("/booth/review");
    } catch {
      toast.error("We couldn't open those photos. Try JPG or PNG files.");
      setImporting(false);
    }
  };

  const flip = () => {
    if (videoCount === 1) {
      toast.message("This phone has only one camera.");
      return;
    }
    const facing = settings.facing === "user" ? "environment" : "user";
    setSettings({ facing });
    setAnnounce(facing === "user" ? "Front camera" : "Back camera");
  };

  const cycleTimer = () => {
    const timer = NEXT_TIMER[settings.timer];
    setSettings({ timer });
    setAnnounce(`Timer ${timer} seconds`);
  };

  // Esc stops a running countdown
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && shooting && stop();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shooting]);

  const progress = Math.min((current ?? 0) + 1, total);

  return (
    <div className="fixed inset-0 flex flex-col bg-black text-foreground short:flex-row">
      <h1 className="sr-only">BenbyBooth camera</h1>
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>

      {/* ---------------- Top bar ---------------- */}
      <header
        className={cn(
          "relative z-20 flex shrink-0 items-center justify-between gap-2 px-3 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] sm:px-5",
          "short:absolute short:left-0 short:right-28 short:top-0 short:bg-gradient-to-b short:from-black/70 short:to-transparent short:pb-6",
        )}
      >
        <div className="flex w-28 justify-start">
          {shooting ? (
            <Button variant="ghost" onClick={stop} className="h-10 rounded-full bg-white/12 px-4 text-white hover:bg-white/20">
              <Pause aria-hidden="true" /> Stop
            </Button>
          ) : (
            <Link href="/booth" aria-label="Back to frames" className={iconButton}>
              <ArrowLeft aria-hidden="true" className="size-5" />
            </Link>
          )}
        </div>

        <div className="flex min-w-0 items-center justify-center gap-2">
          {shooting ? (
            <span className="inline-flex h-9 items-center rounded-full bg-black/50 px-3 font-mono text-sm text-white tabular-nums">
              {String(progress).padStart(2, "0")}
              <span className="text-white/60">/{String(total).padStart(2, "0")}</span>
              <span className="sr-only"> takes</span>
            </span>
          ) : (
            <button type="button" onClick={cycleTimer} aria-label={`Timer: ${settings.timer} seconds. Tap to change.`} title="Timer" className={chip}>
              <Timer aria-hidden="true" className="size-4" />
              {settings.timer}s
            </button>
          )}
        </div>

        <div className="flex w-28 justify-end">
          {!shooting && (
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Camera settings"
              title="Camera settings"
              aria-haspopup="dialog"
              className={iconButton}
            >
              <SlidersHorizontal aria-hidden="true" className="size-5" />
            </button>
          )}
        </div>
      </header>

      {/* ---------------- Square viewfinder ---------------- */}
      <section aria-label="Camera" className="relative grid min-h-0 flex-1 place-items-center overflow-hidden bg-black [container-type:size]">
        <div className="relative aspect-square w-[min(100cqw,100cqh)] overflow-hidden bg-neutral-950">
          <video
            ref={attachVideo}
            playsInline
            muted
            autoPlay
            aria-label="Live camera preview, square like your photos"
            className={cn(
              "absolute inset-0 size-full object-cover transition-opacity duration-500",
              ready ? "opacity-100" : "opacity-0",
              mirrored && "-scale-x-100",
            )}
          />

          {shooting && status === "countdown" && settings.facing === "user" && (
            <p className="pointer-events-none absolute inset-x-0 top-3 z-10 text-center text-sm font-bold uppercase tracking-[0.3em] text-white/90 [text-shadow:0_2px_12px_rgb(0_0_0/0.6)] lg:hidden">
              ↑ Look here ↑
            </p>
          )}

          <Countdown value={count} total={settings.timer} label={`Take ${progress} of ${total}`} />

          {!shooting && ready && <ZoomChips stops={zoomStops} onSelect={selectZoom} className="absolute bottom-3 left-1/2 z-10 -translate-x-1/2" />}

          {flash && <div className="animate-flash pointer-events-none absolute inset-0 z-20 bg-white" />}
        </div>

        {(cameraStatus === "requesting" || cameraStatus === "idle") && <CameraLoading />}
        <CameraError status={cameraStatus} onRetry={() => void startCamera()} onUpload={importPhotos} uploading={importing} maxPhotos={MAX_PHOTOS} />

        <AnimatePresence>
          {preview && (
            <motion.div
              key={preview.id}
              initial={{ opacity: 0, scale: 1.05, rotate: 0 }}
              animate={{ opacity: 1, scale: 0.7, rotate: -3 }}
              exit={{ opacity: 0, y: 220, scale: 0.3, rotate: 8 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-none absolute inset-0 grid place-items-center p-6"
            >
              <div className="rounded-sm bg-[#fbfaf7] p-3 pb-9 shadow-2xl">
                <img src={preview.url} alt="" className="aspect-square max-h-[50cqh] w-auto max-w-full object-cover" />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* ---------------- Controls ---------------- */}
      <footer
        aria-label="Photobooth controls"
        className={cn(
          "relative z-10 flex shrink-0 flex-col items-center gap-3 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3",
          "short:w-28 short:justify-center short:gap-4 short:py-3 short:pl-2 short:pr-[max(0.5rem,env(safe-area-inset-right))]",
        )}
      >
        {shooting ? (
          <TakeTray shots={taken} total={total} current={current} className="scrollbar-none max-w-full overflow-x-auto px-1 py-1 short:hidden" />
        ) : (
          <>
            {savedCount > 0 && (
              <Link
                href="/booth/review"
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white/12 px-4 text-xs font-semibold text-white hover:bg-white/20 short:hidden"
              >
                Back to your {savedCount} takes <ArrowRight aria-hidden="true" className="size-3.5" />
              </Link>
            )}
            {frame && <TakesPicker value={total} min={min} max={MAX_TAKES} onChange={setTakes} className="short:hidden" />}
            {frame && (
              <p className="-mt-1 text-center text-xs text-white/70 short:hidden">
                Best {frame.count} go in your frame
              </p>
            )}
          </>
        )}

        <div className="grid w-full max-w-sm grid-cols-[4rem_1fr_4rem] items-center short:flex short:flex-col-reverse short:gap-5">
          <div className="flex justify-center">
            {frame && !shooting && (
              <Link
                href="/booth"
                aria-label={`Change frame (now ${frame.name})`}
                title="Change frame"
                className="grid size-12 place-items-center overflow-hidden rounded-xl border-2 border-white/70 bg-white/5 transition-colors hover:border-brand"
              >
                <img src={frame.thumb} alt="" className="h-full w-auto object-contain" />
              </Link>
            )}
          </div>
          <div className="flex justify-center">
            <Shutter
              onClick={() => void start()}
              disabled={!ready || !frame || shooting}
              busy={shooting}
              label={shooting ? "Taking photos" : ready ? `Start: ${total} takes, ${settings.timer} second timer` : "Camera is starting"}
            />
          </div>
          <div className="flex justify-center">
            {!shooting && canFlip && (
              <RoundAction
                icon={SwitchCamera}
                hideLabel
                label={settings.facing === "user" ? "Switch to back camera" : "Switch to front camera"}
                onClick={flip}
                className="w-auto"
              />
            )}
          </div>
        </div>
      </footer>

      {/* ---------------- Settings sheet ---------------- */}
      <Sheet open={settingsOpen} onOpenChange={setSettingsOpen}>
        <SheetContent
          side={sidePanel ? "right" : "bottom"}
          className={cn("gap-0 border-border bg-card text-foreground", sidePanel ? "w-[min(24rem,90vw)] sm:max-w-none" : "max-h-[85svh] rounded-t-3xl")}
        >
          {!sidePanel && <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-muted-foreground/40" aria-hidden="true" />}
          <SheetHeader className="px-5 pb-2 pt-4">
            <SheetTitle className="font-heading text-xl font-bold">Camera settings</SheetTitle>
            <SheetDescription>Saved on this phone for next time.</SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2">
            {frame && (
              <CameraSettings
                settings={settings}
                onChange={setSettings}
                takes={total}
                minTakes={min}
                maxTakes={MAX_TAKES}
                frameCount={frame.count}
                onTakes={setTakes}
              />
            )}
            <Button className="mt-6 h-12 w-full rounded-full" onClick={() => setSettingsOpen(false)}>
              Done
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

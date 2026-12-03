"use client";

import { ArrowRight, Clapperboard, Pause, RefreshCcw, RotateCcw, SlidersHorizontal, SwitchCamera, Timer, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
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
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { SIDE_PANEL_QUERY, useMediaQuery } from "@/hooks/use-media-query";
import { revokeShot, useBooth } from "@/lib/booth/store";
import { MAX_PHOTOS, shotsFromFiles } from "@/lib/booth/import-photos";
import type { BoothSettings, Shot, TimerSeconds } from "@/lib/booth/types";
import { beep, isRecordingSupported, shutterSound, unlockAudio, vibrate } from "@/lib/media";
import { boothLayoutId, computeLayout, getLayout } from "@/lib/render/layouts";
import { newId } from "@/lib/render/templates";
import { cn } from "@/lib/utils";
import {
  CameraError,
  CameraLoading,
  Countdown,
  CountPicker,
  FramingGuide,
  LastShotThumb,
  ReviewGrid,
  RoundAction,
  ShotTray,
  Shutter,
  UploadButton,
  ZoomChips,
} from "./booth-parts";
import { SetupPanel } from "./setup-panel";
import { useCamera } from "./use-camera";
import { useClipRecorder } from "./use-clip-recorder";

type Phase = "setup" | "shooting" | "review";
type Status = "idle" | "countdown" | "capturing" | "preview" | "waiting";
type Confirm = "startOver" | "retakeAll" | "leave" | null;

class Aborted extends Error {}

const noopSubscribe = () => () => {};
const NEXT_TIMER: Record<TimerSeconds, TimerSeconds> = { 5: 10, 10: 15, 15: 5 };

/** Free a booth-local photo unless the saved session still uses it. */
function releaseLocal(shot: Shot | null) {
  if (shot && !useBooth.getState().shots.includes(shot)) revokeShot(shot);
}

function sleep(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) return reject(new Aborted());
    const t = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(t);
      reject(new Aborted());
    }, { once: true });
  });
}

/** Small pill button in the top bar (timer, replay). */
function TopChip({
  children,
  onClick,
  label,
  pressed,
  disabled,
}: {
  children: React.ReactNode;
  onClick: () => void;
  label: string;
  pressed?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      className={cn(
        "inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-xs font-bold tracking-wide transition-colors disabled:opacity-40",
        pressed ? "bg-brand text-white" : "bg-white/12 text-white hover:bg-white/20",
      )}
    >
      {children}
    </button>
  );
}

export function Booth() {
  const router = useRouter();
  const hydrate = useBooth((s) => s.hydrate);
  const hydrated = useBooth((s) => s.hydrated);
  const settings = useBooth((s) => s.settings);
  const setSettings = useBooth((s) => s.setSettings);
  const commitShots = useBooth((s) => s.commitShots);
  const sidePanel = useMediaQuery(SIDE_PANEL_QUERY);
  const coarse = useMediaQuery("(pointer: coarse)");
  const canRecord = useSyncExternalStore(noopSubscribe, isRecordingSupported, () => true);

  const [phase, setPhase] = useState<Phase>("setup");
  const [status, setStatus] = useState<Status>("idle");
  const [shots, setShots] = useState<(Shot | null)[]>([]);
  const [current, setCurrent] = useState<number | null>(null);
  const [count, setCount] = useState<number | null>(null);
  const [flash, setFlash] = useState(false);
  const [preview, setPreview] = useState<Shot | null>(null);
  const [announce, setAnnounce] = useState("");
  const [stage, setStage] = useState({ w: 0, h: 0 });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [importing, setImporting] = useState(false);
  const freshRef = useRef(true);
  const abortRef = useRef<AbortController | null>(null);
  const tapRef = useRef<(() => void) | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const shotsRef = useRef<(Shot | null)[]>([]);
  useEffect(() => {
    shotsRef.current = shots;
  }, [shots]);

  const {
    attach: attachVideo,
    stream: cameraStream,
    status: cameraStatus,
    start: startCamera,
    capture,
    canSwitch,
    videoCount,
    dims: videoDims,
    zoomStops,
    selectZoom,
  } = useCamera({ facing: settings.facing, audio: settings.recordReplay && settings.replayAudio });
  const recorder = useClipRecorder(cameraStream, settings.recordReplay);
  const shotCount = phase === "setup" ? settings.count : shots.length || settings.count;
  const mirrored = settings.mirror && settings.facing === "user";
  // Phones may list their cameras only after permission, so offer the flip button on touch devices.
  const canFlip = canSwitch || (coarse && videoCount !== 1);

  /* ---------- hydrate & "retake from studio" entry ---------- */
  useEffect(() => {
    void hydrate().then(() => {
      const st = useBooth.getState();
      if (new URLSearchParams(window.location.search).get("review") === "1" && st.shots.length) {
        freshRef.current = false;
        setShots(st.shots);
        setPhase("review");
      }
    });
  }, [hydrate]);

  /* ---------- stage size for the framing guide ---------- */
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setStage({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /* ---------- stop on unmount / when the tab is hidden ---------- */
  useEffect(() => {
    const onHide = () => document.visibilityState === "hidden" && abortRef.current?.abort();
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      abortRef.current?.abort();
    };
  }, []);

  const guideAspect = useMemo(() => {
    const def = getLayout(boothLayoutId(shotCount, settings.layoutId));
    const slots = computeLayout(def, 34, 18).slots;
    const s = slots[Math.min(current ?? 0, slots.length - 1)];
    return s.w / s.h;
  }, [shotCount, current, settings.layoutId]);

  // Explain the dimmed area for a few seconds whenever the frame shape changes.
  const [hintFor, setHintFor] = useState<number | null>(null);
  const ready = cameraStatus === "ready";
  useEffect(() => {
    if (!ready) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHintFor(guideAspect);
    const t = setTimeout(() => setHintFor(null), 5000);
    return () => clearTimeout(t);
  }, [ready, guideAspect]);

  /* ---------- capture sequence ---------- */
  const shootOne = useCallback(
    async (index: number, total: number, signal: AbortSignal): Promise<Shot> => {
      const { timer, sound } = useBooth.getState().settings;
      setCurrent(index);
      setStatus("countdown");
      setAnnounce(`Photo ${index + 1} of ${total} in ${timer} seconds`);
      const preRoll = Math.min(timer, 5);
      for (let s = timer; s >= 1; s--) {
        setCount(s);
        if (s === preRoll) recorder.startClip();
        if (sound) beep(s <= 3 ? 988 : 660, s <= 3 ? 0.11 : 0.07);
        if (s <= 3) vibrate(25);
        await sleep(1000, signal);
      }
      setCount(null);
      setStatus("capturing");
      recorder.markCapture();
      setFlash(true);
      setTimeout(() => setFlash(false), 450);
      if (sound) shutterSound();
      vibrate(60);
      const cap = await capture(mirrored);
      const clipPromise = recorder.finishClip(700);
      const shot: Shot = {
        id: newId("shot"),
        blob: cap.blob,
        url: URL.createObjectURL(cap.blob),
        width: cap.width,
        height: cap.height,
        takenAt: Date.now(),
        clip: null,
      };
      setPreview(shot);
      setStatus("preview");
      setAnnounce(`Captured photo ${index + 1}`);
      shot.clip = await clipPromise;
      return shot;
    },
    [capture, mirrored, recorder],
  );

  const run = useCallback(
    async (indices: number[], base: (Shot | null)[]) => {
      if (cameraStatus !== "ready") {
        toast.error("The camera isn't ready yet.");
        return;
      }
      abortRef.current?.abort();
      const ac = new AbortController();
      abortRef.current = ac;
      unlockAudio();
      setSettingsOpen(false);
      setPhase("shooting");
      const next = [...base];
      setShots(next);
      try {
        for (let k = 0; k < indices.length; k++) {
          const i = indices[k];
          if (k > 0 && useBooth.getState().settings.mode === "manual") {
            setStatus("waiting");
            setCurrent(i);
            setAnnounce(`Tap the shutter for photo ${i + 1}`);
            await new Promise<void>((resolve, reject) => {
              tapRef.current = resolve;
              ac.signal.addEventListener("abort", () => reject(new Aborted()), { once: true });
            });
            tapRef.current = null;
          }
          const shot = await shootOne(i, next.length, ac.signal);
          releaseLocal(next[i]);
          next[i] = shot;
          setShots([...next]);
          await sleep(k === indices.length - 1 ? 900 : 1400, ac.signal);
          setPreview(null);
        }
        setStatus("idle");
        setCurrent(null);
        setPhase("review");
        setAnnounce("All photos taken. Review your photos.");
      } catch (err) {
        recorder.cancelClip();
        setCount(null);
        setPreview(null);
        setStatus("idle");
        setCurrent(null);
        setShots([...next]);
        setPhase(next.some(Boolean) ? "review" : "setup");
        if (err instanceof Aborted) {
          if (next.some(Boolean)) toast.message("Stopped. Your photos so far are kept.");
        } else toast.error("Couldn't take the photo. Please try again.");
      }
    },
    [cameraStatus, recorder, shootOne],
  );

  const start = () => {
    freshRef.current = true;
    shotsRef.current.forEach(releaseLocal);
    const n = settings.count;
    void run(Array.from({ length: n }, (_, i) => i), Array(n).fill(null));
  };

  const retake = (i: number) => void run([i], shotsRef.current);

  const retakeAll = () => {
    shotsRef.current.forEach(releaseLocal);
    const n = shotsRef.current.length || settings.count;
    void run(Array.from({ length: n }, (_, i) => i), Array(n).fill(null));
  };

  const startOver = () => {
    shotsRef.current.forEach(releaseLocal);
    setShots([]);
    setPhase("setup");
    setAnnounce("Back to camera setup.");
  };

  const cancel = () => abortRef.current?.abort();

  /** Design a strip from photos on the device instead of the camera. */
  const importPhotos = async (files: File[]) => {
    const images = files.filter((f) => !f.type || f.type.startsWith("image/"));
    if (!images.length) {
      toast.error("Those files aren't photos. Pick JPG, PNG or HEIC images.");
      return;
    }
    if (images.length > MAX_PHOTOS) toast.message(`Using the first ${MAX_PHOTOS} photos.`);
    setImporting(true);
    try {
      const imported = await shotsFromFiles(images);
      if (!imported.length) throw new Error("No readable photos");
      setSettings({ count: imported.length });
      commitShots(imported, true);
      router.push("/studio");
    } catch {
      toast.error("We couldn't open those photos. Try JPG or PNG files.");
      setImporting(false);
    }
  };

  const finish = () => {
    const taken = shots.filter(Boolean) as Shot[];
    if (!taken.length) return;
    commitShots(taken, freshRef.current);
    router.push("/studio");
  };

  const flip = () => {
    if (videoCount === 1) {
      toast.message("This device has only one camera.");
      return;
    }
    const facing = settings.facing === "user" ? "environment" : "user";
    setSettings({ facing });
    setAnnounce(facing === "user" ? "Front camera" : "Rear camera");
  };

  const changeSettings = (patch: Partial<BoothSettings>) => {
    // a new photo count resets a layout made for another count
    if (patch.count !== undefined && patch.count !== settings.count && patch.layoutId === undefined) patch = { ...patch, layoutId: null };
    setSettings(patch);
  };

  const toggleReplay = () => {
    const on = !settings.recordReplay;
    setSettings({ recordReplay: on, replayAudio: on ? settings.replayAudio : false });
    if (on) toast.message("Memory Replay is on", { description: "A short clip is recorded before each photo. A red REC light shows while recording." });
    else setAnnounce("Memory Replay off");
  };

  const cycleTimer = () => {
    const timer = NEXT_TIMER[settings.timer];
    setSettings({ timer });
    setAnnounce(`Timer ${timer} seconds`);
  };

  const confirmAction = () => {
    const c = confirm;
    setConfirm(null);
    if (c === "startOver") startOver();
    if (c === "retakeAll") retakeAll();
    if (c === "leave") router.push("/");
  };

  /* ---------- keyboard ---------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || (e.target as HTMLElement)?.getAttribute("role") === "switch") return;
      if (e.key === "Escape" && phase === "shooting") cancel();
      if ((e.key === " " || e.key === "Enter") && status === "waiting") {
        e.preventDefault();
        tapRef.current?.();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, status]);

  const recording = recorder.recording;
  const taken = shots.filter(Boolean) as Shot[];
  const lastShot = [...shots].reverse().find(Boolean) ?? null;
  const progress = Math.min((current ?? taken.length) + (phase === "shooting" ? 1 : 0), shotCount);

  return (
    <div className="dark fixed inset-0 flex flex-col bg-black text-foreground short:flex-row">
      <h1 className="sr-only">POTOBOT photobooth</h1>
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
        <div className="flex w-24 justify-start">
          {phase === "shooting" ? (
            <Button variant="ghost" onClick={cancel} className="h-10 rounded-full bg-white/12 px-4 text-white hover:bg-white/20">
              <Pause aria-hidden="true" /> Stop
            </Button>
          ) : (
            <button
              type="button"
              onClick={() => (phase === "review" && taken.length && freshRef.current ? setConfirm("leave") : router.push("/"))}
              aria-label="Leave the photobooth"
              className="grid size-10 place-items-center rounded-full bg-white/12 text-white hover:bg-white/20"
            >
              <X aria-hidden="true" className="size-5" />
            </button>
          )}
        </div>

        <div className="flex min-w-0 items-center justify-center gap-2">
          {phase === "setup" && (
            <>
              <TopChip onClick={cycleTimer} label={`Timer: ${settings.timer} seconds. Tap to change.`}>
                <Timer aria-hidden="true" className="size-4" />
                {settings.timer}s
              </TopChip>
              <TopChip
                onClick={toggleReplay}
                pressed={settings.recordReplay}
                disabled={!canRecord}
                label={canRecord ? "Memory Replay: record a short clip before each photo" : "Memory Replay isn't supported in this browser"}
              >
                <Clapperboard aria-hidden="true" className="size-4" />
                Replay
              </TopChip>
            </>
          )}
          {phase === "shooting" && (
            <>
              {recording && (
                <span className="inline-flex h-9 items-center gap-2 rounded-full bg-black/50 px-3 text-xs font-bold tracking-widest text-white">
                  <span className="animate-rec size-2.5 rounded-full bg-brand" aria-hidden="true" />
                  REC
                  <span className="sr-only">Recording Memory Replay clip</span>
                </span>
              )}
              <span className="inline-flex h-9 items-center rounded-full bg-black/50 px-3 font-mono text-sm text-white tabular-nums">
                {String(progress).padStart(2, "0")}
                <span className="text-white/50">/{String(shotCount).padStart(2, "0")}</span>
                <span className="sr-only"> photos</span>
              </span>
            </>
          )}
          {phase === "review" && (
            <p className="truncate text-sm font-semibold text-white">
              {taken.length} of {shots.length} photos{shots.some((s) => s?.clip) ? " · Replay recorded" : ""}
            </p>
          )}
        </div>

        <div className="flex w-24 justify-end">
          {phase === "setup" && (
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Camera settings"
              title="Camera settings"
              aria-haspopup="dialog"
              className="grid size-10 place-items-center rounded-full bg-white/12 text-white hover:bg-white/20"
            >
              <SlidersHorizontal aria-hidden="true" className="size-5" />
            </button>
          )}
        </div>
      </header>

      {/* ---------------- Viewfinder ---------------- */}
      <section ref={stageRef} aria-label="Camera" className="relative min-h-0 flex-1 overflow-hidden bg-black">
        <video
          ref={attachVideo}
          playsInline
          muted
          autoPlay
          aria-label="Live camera preview"
          className={cn(
            "absolute inset-0 size-full object-contain transition-opacity duration-500",
            ready && phase !== "review" ? "opacity-100" : "opacity-0",
            mirrored && "-scale-x-100",
          )}
        />

        {phase !== "review" && (cameraStatus === "requesting" || cameraStatus === "idle") && <CameraLoading />}
        <CameraError
          status={phase === "review" ? "ready" : cameraStatus}
          onRetry={() => void startCamera()}
          onUpload={phase === "setup" ? importPhotos : undefined}
          uploading={importing}
          maxPhotos={MAX_PHOTOS}
        />

        <FramingGuide
          stage={stage}
          video={videoDims}
          aspect={guideAspect}
          visible={ready && phase !== "review"}
          hint={phase === "setup" && hintFor === guideAspect ? "Inside the frame goes in your strip" : undefined}
        />

        {/* look-here hint for selfie mode */}
        {phase === "shooting" && status === "countdown" && settings.facing === "user" && (
          <p className="pointer-events-none absolute inset-x-0 top-3 z-10 text-center font-heading text-sm font-extrabold uppercase tracking-[0.3em] text-white/90 [text-shadow:0_2px_12px_rgb(0_0_0/0.6)] lg:hidden">
            ↑ Look here ↑
          </p>
        )}

        <Countdown value={count} total={settings.timer} label={`Photo ${(current ?? 0) + 1} of ${shotCount}`} />

        {status === "waiting" && (
          <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center px-4">
            <p className="rounded-full bg-black/55 px-5 py-2.5 text-center text-sm font-semibold text-white backdrop-blur">
              Strike a pose, then tap the shutter for photo {(current ?? 0) + 1}
            </p>
          </div>
        )}

        {phase === "setup" && ready && <ZoomChips stops={zoomStops} onSelect={selectZoom} className="absolute bottom-3 left-1/2 z-10 -translate-x-1/2" />}

        <AnimatePresence>
          {preview && (
            <motion.div
              key={preview.id}
              initial={{ opacity: 0, scale: 1.08, rotate: 0 }}
              animate={{ opacity: 1, scale: 0.72, rotate: -3 }}
              exit={{ opacity: 0, y: 220, scale: 0.3, rotate: 8 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-none absolute inset-0 grid place-items-center p-6"
            >
              <div className="rounded-sm bg-[#fbfaf7] p-3 pb-10 shadow-2xl">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={preview.url} alt="" className="max-h-[55svh] w-auto max-w-full object-contain" />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {flash && <div className="animate-flash pointer-events-none absolute inset-0 z-20 bg-white" />}

        {phase === "review" && <ReviewGrid shots={shots} count={shots.length} onRetake={retake} busy={!ready} />}
      </section>

      {/* ---------------- Controls ---------------- */}
      <footer
        aria-label="Photobooth controls"
        className={cn(
          "relative z-10 flex shrink-0 flex-col items-center gap-3 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3",
          "short:w-28 short:justify-center short:gap-4 short:py-3 short:pl-2 short:pr-[max(0.5rem,env(safe-area-inset-right))]",
        )}
      >
        {phase === "setup" && <CountPicker value={settings.count} onChange={(n) => changeSettings({ count: n })} className="short:hidden" />}
        {phase === "shooting" && (
          <ShotTray shots={shots} count={shots.length} current={current} className="scrollbar-none max-w-full overflow-x-auto px-1 py-1 short:hidden" />
        )}

        {phase === "review" ? (
          <div className="grid w-full max-w-md grid-cols-[4rem_1fr_4rem] items-end gap-3 short:flex short:max-w-none short:flex-col short:items-center">
            <RoundAction icon={RotateCcw} label="Start over" onClick={() => setConfirm("startOver")} />
            <Button
              onClick={finish}
              disabled={!taken.length}
              className="mb-5 h-14 rounded-full bg-brand text-base font-semibold text-brand-foreground hover:bg-brand/90 short:order-first short:mb-0 short:h-12 short:w-24 short:px-2 short:text-sm"
            >
              <span className="short:hidden">Customize strip</span>
              <span className="hidden short:inline">Design</span>
              <ArrowRight aria-hidden="true" />
            </Button>
            <RoundAction icon={RefreshCcw} label="Retake all" onClick={() => setConfirm("retakeAll")} disabled={!ready} />
          </div>
        ) : (
          <div className="grid w-full max-w-sm grid-cols-[4rem_1fr_4rem] items-center short:flex short:flex-col-reverse short:gap-5">
            <div className="flex justify-center">
              {phase === "setup" ? (
                <UploadButton onFiles={importPhotos} busy={importing} maxPhotos={MAX_PHOTOS} />
              ) : (
                <LastShotThumb shot={lastShot} />
              )}
            </div>
            <div className="flex justify-center">
              {phase === "setup" ? (
                <Shutter
                  onClick={start}
                  disabled={!ready || !hydrated}
                  label={ready ? `Start taking ${settings.count} photo${settings.count > 1 ? "s" : ""}` : "Camera is starting"}
                />
              ) : (
                <Shutter
                  onClick={() => tapRef.current?.()}
                  disabled={status !== "waiting"}
                  busy={status !== "waiting"}
                  label={status === "waiting" ? `Take photo ${(current ?? 0) + 1}` : "Taking photos"}
                />
              )}
            </div>
            <div className="flex justify-center">
              {phase === "setup" && canFlip && (
                <RoundAction
                  icon={SwitchCamera}
                  hideLabel
                  label={settings.facing === "user" ? "Switch to rear camera" : "Switch to front camera"}
                  onClick={flip}
                  className="w-auto"
                />
              )}
            </div>
          </div>
        )}
      </footer>

      {/* ---------------- Settings sheet ---------------- */}
      <Sheet open={settingsOpen} onOpenChange={setSettingsOpen}>
        <SheetContent
          side={sidePanel ? "right" : "bottom"}
          className={cn(
            "dark gap-0 border-border bg-card text-foreground",
            sidePanel ? "w-[min(24rem,90vw)] sm:max-w-none" : "max-h-[82svh] rounded-t-3xl",
          )}
        >
          {!sidePanel && <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-muted-foreground/40" aria-hidden="true" />}
          <SheetHeader className="px-5 pb-2 pt-4">
            <SheetTitle className="font-heading text-xl font-bold">Camera settings</SheetTitle>
            <SheetDescription>Changes are saved for your next session.</SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2">
            <SetupPanel settings={settings} onChange={changeSettings} />
            <Button className="mt-6 h-12 w-full rounded-full" onClick={() => setSettingsOpen(false)}>
              Done
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* ---------------- Confirmations ---------------- */}
      <AlertDialog open={confirm !== null} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent className="dark border-border bg-card text-foreground">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirm === "retakeAll" ? "Retake all photos?" : confirm === "leave" ? "Leave the photobooth?" : "Start over?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm === "retakeAll"
                ? `Your ${taken.length} photo${taken.length === 1 ? "" : "s"} will be replaced by new ones.`
                : `Your ${taken.length} photo${taken.length === 1 ? "" : "s"} from this session will be discarded. This can't be undone.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep photos</AlertDialogCancel>
            <AlertDialogAction onClick={confirmAction}>
              {confirm === "retakeAll" ? "Retake all" : confirm === "leave" ? "Leave" : "Start over"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

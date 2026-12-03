"use client";

import { ArrowRight, Pause, RefreshCcw, RotateCcw, SwitchCamera, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { LogoMark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { revokeShot, useBooth } from "@/lib/booth/store";
import { MAX_PHOTOS, shotsFromFiles } from "@/lib/booth/import-photos";
import type { Shot } from "@/lib/booth/types";
import { beep, shutterSound, unlockAudio, vibrate } from "@/lib/media";
import { computeLayout, DEFAULT_LAYOUT_FOR_COUNT, getLayout } from "@/lib/render/layouts";
import { newId } from "@/lib/render/templates";
import { cn } from "@/lib/utils";
import { CameraError, CameraLoading, Countdown, FramingGuide, ReviewGrid, ShotTray } from "./booth-parts";
import { SetupPanel } from "./setup-panel";
import { useCamera } from "./use-camera";
import { useClipRecorder } from "./use-clip-recorder";

type Phase = "setup" | "shooting" | "review";
type Status = "idle" | "countdown" | "capturing" | "preview" | "waiting";

class Aborted extends Error {}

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

export function Booth() {
  const router = useRouter();
  const hydrate = useBooth((s) => s.hydrate);
  const hydrated = useBooth((s) => s.hydrated);
  const settings = useBooth((s) => s.settings);
  const setSettings = useBooth((s) => s.setSettings);
  const commitShots = useBooth((s) => s.commitShots);

  const [phase, setPhase] = useState<Phase>("setup");
  const [status, setStatus] = useState<Status>("idle");
  const [shots, setShots] = useState<(Shot | null)[]>([]);
  const [current, setCurrent] = useState<number | null>(null);
  const [count, setCount] = useState<number | null>(null);
  const [flash, setFlash] = useState(false);
  const [preview, setPreview] = useState<Shot | null>(null);
  const [announce, setAnnounce] = useState("");
  const [stage, setStage] = useState({ w: 0, h: 0 });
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
    dims: videoDims,
  } = useCamera({ facing: settings.facing, audio: settings.recordReplay && settings.replayAudio });
  const recorder = useClipRecorder(cameraStream, settings.recordReplay);
  const shotCount = phase === "setup" ? settings.count : shots.length || settings.count;
  const mirrored = settings.mirror && settings.facing === "user";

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
    const def = getLayout(DEFAULT_LAYOUT_FOR_COUNT[Math.max(1, Math.min(8, shotCount))]);
    const slots = computeLayout(def, 34, 18).slots;
    const s = slots[Math.min(current ?? 0, slots.length - 1)];
    return s.w / s.h;
  }, [shotCount, current]);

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
        if (!(err instanceof Aborted)) toast.error("Couldn't take the photo. Please try again.");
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

  const cancel = () => abortRef.current?.abort();

  const [importing, setImporting] = useState(false);
  /** Camera unavailable: design a strip from photos on the device instead. */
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

  const shutter = () => {
    if (phase === "setup") return start();
    if (status === "waiting") tapRef.current?.();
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

  const ready = cameraStatus === "ready";
  const recording = recorder.recording;

  return (
    <div className="dark fixed inset-0 flex flex-col bg-background text-foreground lg:flex-row short:flex-row">
      <h1 className="sr-only">POTOBOT photobooth</h1>
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>

      {/* ---------------- Stage ---------------- */}
      <section
        ref={stageRef}
        aria-label="Camera"
        className="relative min-h-0 flex-1 overflow-hidden bg-black lg:m-4 lg:mr-0 lg:rounded-[2rem] short:m-0"
      >
        <video
          ref={attachVideo}
          playsInline
          muted
          autoPlay
          aria-label="Live camera preview"
          className={cn(
            "absolute inset-0 size-full object-cover transition-opacity duration-500",
            ready && phase !== "review" ? "opacity-100" : "opacity-0",
            mirrored && "-scale-x-100",
          )}
        />

        {phase !== "review" && cameraStatus === "requesting" && <CameraLoading />}
        {phase !== "review" && cameraStatus === "idle" && <CameraLoading />}
        <CameraError
          status={phase === "review" ? "ready" : cameraStatus}
          onRetry={() => void startCamera()}
          onUpload={phase === "setup" ? importPhotos : undefined}
          uploading={importing}
          maxPhotos={MAX_PHOTOS}
        />

        <FramingGuide stage={stage} video={videoDims} aspect={guideAspect} visible={ready && phase !== "review"} />

        {/* top bar */}
        <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-2 p-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:p-4">
          {phase === "shooting" ? (
            <Button variant="ghost" onClick={cancel} className="glass-dark h-11 rounded-full px-4 text-white hover:bg-white/10">
              <Pause aria-hidden="true" /> Stop
            </Button>
          ) : (
            <Button asChild variant="ghost" className="glass-dark size-11 rounded-full p-0 text-white hover:bg-white/10">
              <Link href="/" aria-label="Leave the photobooth">
                <X aria-hidden="true" className="size-5" />
              </Link>
            </Button>
          )}
          <div className="flex items-center gap-2">
            {recording && (
              <span className="glass-dark inline-flex h-9 items-center gap-2 rounded-full px-3 text-xs font-bold tracking-widest text-white">
                <span className="animate-rec size-2.5 rounded-full bg-brand" aria-hidden="true" />
                REC
                <span className="sr-only">Recording Memory Replay clip</span>
              </span>
            )}
            {phase !== "review" && (
              <span className="glass-dark inline-flex h-9 items-center rounded-full px-3 font-mono text-sm text-white tabular-nums">
                {String(Math.min((current ?? shots.filter(Boolean).length) + (phase === "shooting" ? 1 : 0), shotCount)).padStart(2, "0")}
                <span className="text-white/50">/{String(shotCount).padStart(2, "0")}</span>
              </span>
            )}
          </div>
          {phase !== "review" && canSwitch ? (
            <Button
              variant="ghost"
              disabled={phase === "shooting"}
              onClick={() => setSettings({ facing: settings.facing === "user" ? "environment" : "user" })}
              className="glass-dark size-11 rounded-full p-0 text-white hover:bg-white/10"
              aria-label={settings.facing === "user" ? "Switch to rear camera" : "Switch to front camera"}
            >
              <SwitchCamera aria-hidden="true" className="size-5" />
            </Button>
          ) : (
            <span className="size-11" aria-hidden="true">
              {phase === "review" && <LogoMark className="size-9 text-white [--background:#0b0b0c]" />}
            </span>
          )}
        </div>

        {/* look-here hint for selfie mode */}
        {phase === "shooting" && status === "countdown" && settings.facing === "user" && (
          <p className="pointer-events-none absolute inset-x-0 top-16 z-10 text-center font-heading text-sm font-extrabold uppercase tracking-[0.3em] text-white/90 [text-shadow:0_2px_12px_rgb(0_0_0/0.6)] lg:hidden">
            ↑ Look here ↑
          </p>
        )}

        <Countdown
          value={count}
          total={settings.timer}
          label={`Photo ${(current ?? 0) + 1} of ${shotCount}`}
        />

        {status === "waiting" && (
          <div className="pointer-events-none absolute inset-x-0 bottom-6 flex justify-center">
            <p className="glass-dark rounded-full px-5 py-2.5 text-sm font-semibold text-white">
              Strike a pose, then tap the shutter for photo {(current ?? 0) + 1}
            </p>
          </div>
        )}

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

        {phase === "review" && (
          <ReviewGrid shots={shots} count={shots.length} onRetake={retake} busy={!ready} />
        )}
      </section>

      {/* ---------------- Controls ---------------- */}
      <aside
        aria-label="Photobooth controls"
        className={cn(
          "relative z-10 flex shrink-0 flex-col gap-4 rounded-t-3xl border-t border-border bg-card px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 sm:px-6",
          "lg:m-4 lg:w-[400px] lg:rounded-[2rem] lg:border lg:p-6",
          "short:m-0 short:max-h-full short:w-[340px] short:overflow-y-auto short:rounded-none short:border-l short:border-t-0",
          phase === "setup" && "max-h-[62svh] overflow-y-auto lg:max-h-none",
        )}
      >
        {phase === "setup" && (
          <>
            <div className="hidden lg:block">
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">New session</p>
              <h2 className="mt-2 font-heading text-3xl font-extrabold">Set up your shots</h2>
            </div>
            <SetupPanel settings={settings} onChange={setSettings} />
            <Button
              onClick={start}
              disabled={!ready || !hydrated}
              className="h-14 shrink-0 rounded-full bg-brand text-base font-semibold text-brand-foreground hover:bg-brand/90 lg:mt-auto"
            >
              <span className="grid size-6 place-items-center rounded-full border-2 border-current" aria-hidden="true">
                <span className="size-2.5 rounded-full bg-current" />
              </span>
              Start taking pictures
            </Button>
          </>
        )}

        {phase === "shooting" && (
          <div className="flex items-center justify-between gap-4 lg:flex-col lg:items-stretch">
            <ShotTray shots={shots} count={shots.length} current={current} className="scrollbar-none min-w-0 overflow-x-auto lg:flex-wrap" />
            <button
              type="button"
              onClick={shutter}
              disabled={status !== "waiting"}
              aria-label={status === "waiting" ? `Take photo ${(current ?? 0) + 1}` : "Capturing"}
              className={cn(
                "relative grid size-[4.5rem] shrink-0 place-items-center rounded-full border-4 border-white transition-transform lg:mx-auto lg:size-24",
                status === "waiting" ? "hover:scale-105 active:scale-95" : "opacity-60",
              )}
            >
              <span className={cn("size-[3.4rem] rounded-full lg:size-[4.6rem]", status === "waiting" ? "bg-brand" : "bg-white/30")} />
            </button>
          </div>
        )}

        {phase === "review" && (
          <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
            <div className="hidden lg:block">
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">Review</p>
              <h2 className="mt-2 font-heading text-3xl font-extrabold">Your shots</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                {shots.filter(Boolean).length} of {shots.length} photos
                {shots.some((s) => s?.clip) ? " · Memory Replay recorded" : ""}
              </p>
            </div>
            <Button onClick={finish} disabled={!shots.some(Boolean)} className="h-14 flex-1 rounded-full bg-brand text-base font-semibold text-brand-foreground hover:bg-brand/90 lg:order-last lg:mt-auto lg:flex-none">
              Customize strip
              <ArrowRight aria-hidden="true" />
            </Button>
            <div className="flex gap-3">
              <Button variant="outline" onClick={retakeAll} disabled={!ready} className="h-12 flex-1 rounded-full">
                <RefreshCcw aria-hidden="true" /> Retake all
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  shotsRef.current.forEach(releaseLocal);
                  setShots([]);
                  setPhase("setup");
                }}
                className="h-12 flex-1 rounded-full"
              >
                <RotateCcw aria-hidden="true" /> New setup
              </Button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}

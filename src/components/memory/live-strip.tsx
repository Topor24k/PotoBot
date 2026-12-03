"use client";

import { Loader2, Pause, Play, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { getFilter } from "@/lib/render/filters";
import {
  captureMoment,
  clipStart,
  ensureSvgFilter,
  FLASH_MS,
  HOLD_MS,
  liveSlots,
  renderLiveOverlay,
  type LiveClip,
} from "@/lib/render/live-strip";
import { coverCrop, geometryFor } from "@/lib/render/render-strip";
import type { Design } from "@/lib/render/types";
import { cn } from "@/lib/utils";

type Stage = "live" | "flash" | "hold";

const pct = (n: number) => `${n * 100}%`;

/**
 * The photo strip with every Memory Replay clip playing in its own photo slot,
 * in the layout the strip was designed with.
 */
export function LiveStrip({
  stripUrl,
  alt,
  design,
  clips,
  mirrored,
  autoPlay,
  className,
}: {
  stripUrl: string;
  alt: string;
  design: Design;
  clips: LiveClip[];
  mirrored: boolean;
  autoPlay: boolean;
  className?: string;
}) {
  const g = useMemo(() => geometryFor(design), [design]);
  const slots = useMemo(() => liveSlots(design, clips), [design, clips]);
  const capture = useMemo(() => captureMoment(slots), [slots]);
  const filter = getFilter(design.filterId);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const videos = useRef<(HTMLVideoElement | null)[]>([]);
  const [meta, setMeta] = useState<Record<number, { w: number; h: number; ready: boolean }>>({});
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [stage, setStage] = useState<Stage>("hold");
  /** bumped to restart the clock from the beginning */
  const [epoch, setEpoch] = useState(0);
  const [svgId, setSvgId] = useState<string | null>(null);
  const tRef = useRef(0);
  const stageRef = useRef<Stage>("hold");
  const started = useRef(false);
  const ready = slots.every((_, i) => meta[i]?.ready);

  /** Read size & readiness from a clip (also covers clips that loaded before hydration). */
  const sync = useCallback((i: number, v: HTMLVideoElement, failedToLoad = false) => {
    setMeta((prev) => {
      const next = { w: v.videoWidth, h: v.videoHeight, ready: failedToLoad || v.readyState >= 2 };
      const cur = prev[i];
      if (cur && cur.w === next.w && cur.h === next.h && cur.ready === next.ready) return prev;
      return { ...prev, [i]: next };
    });
  }, []);

  const go = useCallback((s: Stage) => {
    stageRef.current = s;
    setStage(s);
  }, []);

  // filter + overlay (decorations and stickers drawn above the videos)
  useEffect(() => {
    // the SVG filter lives in the document; its id is only known in the browser
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSvgId(ensureSvgFilter(design.filterId));
    let alive = true;
    void renderLiveOverlay(design, Math.min(1200, g.width * 1.5)).then((c) => {
      const el = overlayRef.current;
      if (!alive || !el) return;
      el.width = c.width;
      el.height = c.height;
      el.getContext("2d")!.drawImage(c, 0, 0);
    });
    return () => {
      alive = false;
    };
  }, [design, g.width]);

  // give slow networks a few seconds, then play what has loaded
  useEffect(() => {
    if (ready) return;
    const t = setTimeout(() => setFailed(true), 9000);
    return () => clearTimeout(t);
  }, [ready]);

  // start once (autoplay is skipped for reduced motion)
  useEffect(() => {
    if (started.current || !(ready || failed)) return;
    started.current = true;
    if (autoPlay) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      go("live");
      setPlaying(true);
    }
  }, [ready, failed, autoPlay, go]);

  // the shared clock
  useEffect(() => {
    if (!playing) {
      videos.current.forEach((v) => v?.pause());
      return;
    }
    let raf = 0;
    let t0 = performance.now() - tRef.current;
    const tick = () => {
      let t = performance.now() - t0;
      if (t >= capture + HOLD_MS) {
        // loop back to the start
        t0 = performance.now();
        t = 0;
        videos.current.forEach((v) => {
          if (!v) return;
          v.pause();
          v.currentTime = 0;
        });
        go("live");
      }
      tRef.current = t;
      slots.forEach((s, i) => {
        const v = videos.current[i];
        if (!v) return;
        const local = (t - clipStart(s, capture)) / 1000;
        if (t >= capture || local < 0) {
          if (!v.paused) v.pause();
          if (local < 0 && v.currentTime > 0.05) v.currentTime = 0;
        } else {
          if (v.paused) void v.play().catch(() => undefined);
          if (Math.abs(v.currentTime - local) > 0.35) v.currentTime = local;
        }
      });
      if (t >= capture && stageRef.current === "live") go("flash");
      if (t >= capture + FLASH_MS && stageRef.current === "flash") go("hold");
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, epoch, capture, slots, go]);

  // pause in the background
  useEffect(() => {
    const onVis = () => document.visibilityState === "hidden" && setPlaying(false);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  const restart = () => {
    tRef.current = 0;
    videos.current.forEach((v) => {
      if (!v) return;
      v.pause();
      v.currentTime = 0;
    });
    go("live");
    setEpoch((e) => e + 1);
    setPlaying(true);
  };

  const toggle = () => {
    if (playing) return setPlaying(false);
    if (stageRef.current === "hold" && tRef.current >= capture) return restart();
    if (stageRef.current === "hold") go("live");
    setPlaying(true);
  };

  return (
    <div className={cn("flex flex-col items-center gap-4", className)}>
      <div
        className="relative w-full max-w-full shadow-[0_40px_80px_-30px_rgba(0,0,0,0.5)]"
        style={{ aspectRatio: `${g.width} / ${g.height}` }}
        role="group"
        aria-roledescription="live photo strip"
        aria-label={`${alt}. ${playing ? "Playing" : "Paused"} Memory Replay.`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={stripUrl} alt="" className="absolute inset-0 size-full rounded-[2px]" />

        {slots.map((s, i) => {
          const d = meta[i]?.w ? meta[i] : null;
          const crop = d ? coverCrop(d.w, d.h, s.rect, s.adjust) : null;
          return (
            <div
              key={s.index}
              className={cn("absolute overflow-hidden transition-opacity duration-300 motion-reduce:transition-none", stage === "live" ? "opacity-100" : "opacity-0")}
              style={{
                left: pct(s.rect.x / g.width),
                top: pct(s.rect.y / g.height),
                width: pct(s.rect.w / g.width),
                height: pct(s.rect.h / g.height),
                borderRadius: `${(s.rect.radius / s.rect.w) * 100}% / ${(s.rect.radius / s.rect.h) * 100}%`,
              }}
              aria-hidden="true"
            >
              <div
                className="absolute"
                style={
                  crop && d
                    ? { left: pct(-crop.sx / crop.sw), top: pct(-crop.sy / crop.sh), width: pct(d.w / crop.sw), height: pct(d.h / crop.sh) }
                    : { inset: 0 }
                }
              >
                <video
                  ref={(el) => {
                    videos.current[i] = el;
                    if (el && el.readyState >= 1) sync(i, el);
                  }}
                  src={s.clip.url}
                  muted
                  playsInline
                  preload="auto"
                  onLoadedMetadata={(e) => sync(i, e.currentTarget)}
                  onLoadedData={(e) => sync(i, e.currentTarget)}
                  onCanPlay={(e) => sync(i, e.currentTarget)}
                  onError={(e) => sync(i, e.currentTarget, true)}
                  className={cn("size-full object-fill", mirrored && "-scale-x-100")}
                  style={svgId ? { filter: `url(#${svgId})` } : undefined}
                />
              </div>
              {filter.vignette ? (
                <div
                  className="absolute inset-0"
                  style={{ background: `radial-gradient(closest-corner, rgba(0,0,0,0) 45%, rgba(0,0,0,${filter.vignette}) 100%)` }}
                />
              ) : null}
            </div>
          );
        })}

        <canvas ref={overlayRef} className={cn("pointer-events-none absolute inset-0 size-full", stage !== "live" && "opacity-0")} aria-hidden="true" />

        {stage === "flash" && <div className="animate-flash pointer-events-none absolute inset-0 bg-white" aria-hidden="true" />}

        {!ready && !failed && (
          <div className="absolute inset-x-0 bottom-3 flex justify-center" role="status">
            <span className="inline-flex items-center gap-2 rounded-full bg-black/65 px-3 py-1.5 text-xs font-semibold text-white">
              <Loader2 aria-hidden="true" className="size-3.5 animate-spin" /> Loading Memory Replay…
            </span>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2">
        <Button variant="outline" className="h-11 rounded-full px-5" onClick={toggle} disabled={!ready && !failed}>
          {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
          {playing ? "Pause" : "Play replay"}
        </Button>
        <Button variant="ghost" size="icon" className="size-11 rounded-full" onClick={restart} disabled={!ready && !failed} aria-label="Play from the start">
          <RotateCcw aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}

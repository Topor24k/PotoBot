"use client";

import { Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type ReplayClip = { url: string; durationMs: number; captureOffsetMs: number; shot: number };

/**
 * Plays the session's clips back to back as one compilation: the countdown
 * footage, a shutter flash at the exact capture moment, then the photo that
 * was taken, before moving on to the next shot.
 */
export function ReplayPlayer({
  clips,
  photoForShot,
  mirrored,
  total,
}: {
  clips: ReplayClip[];
  photoForShot: (shot: number) => string | undefined;
  mirrored: boolean;
  total: number;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [finished, setFinished] = useState(false);
  const [muted, setMuted] = useState(true);
  const [flash, setFlash] = useState(false);
  const [freeze, setFreeze] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const flashed = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clip = clips[index];

  const goTo = useCallback(
    (i: number, autoplay: boolean) => {
      if (timer.current) clearTimeout(timer.current);
      flashed.current = false;
      setFreeze(null);
      setProgress(0);
      setFinished(false);
      setIndex(i);
      setPlaying(autoplay);
    },
    [],
  );

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.load();
    if (playing) void v.play().catch(() => setPlaying(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  function onTime() {
    const v = videoRef.current;
    if (!v || !clip) return;
    const ms = v.currentTime * 1000;
    setProgress(Math.min(1, ms / Math.max(1, clip.durationMs)));
    if (!flashed.current && ms >= clip.captureOffsetMs) {
      flashed.current = true;
      setFlash(true);
      setTimeout(() => setFlash(false), 420);
    }
  }

  function onEnded() {
    setProgress(1);
    const photo = photoForShot(clip.shot);
    const advance = () => {
      setFreeze(null);
      if (index < clips.length - 1) goTo(index + 1, true);
      else {
        setPlaying(false);
        setFinished(true);
      }
    };
    if (photo) {
      setFreeze(photo);
      timer.current = setTimeout(advance, 1500);
    } else advance();
  }

  function toggle() {
    const v = videoRef.current;
    if (!v) return;
    if (finished) return goTo(0, true);
    if (playing) {
      v.pause();
      if (timer.current) clearTimeout(timer.current);
      setPlaying(false);
    } else {
      setPlaying(true);
      if (freeze) {
        timer.current = setTimeout(() => (index < clips.length - 1 ? goTo(index + 1, true) : setFinished(true)), 600);
      } else void v.play().catch(() => setPlaying(false));
    }
  }

  if (!clip) return null;

  return (
    <div className="flex flex-col gap-3">
      <div className="relative aspect-video overflow-hidden rounded-3xl bg-black">
        <video
          ref={videoRef}
          src={clip.url}
          playsInline
          muted={muted}
          preload="auto"
          onTimeUpdate={onTime}
          onEnded={onEnded}
          className={cn("absolute inset-0 size-full object-cover", mirrored && "-scale-x-100")}
          aria-label={`Memory Replay, shot ${clip.shot + 1} of ${total}`}
        />
        {freeze && (
          <div className="absolute inset-0 grid place-items-center bg-black/60 p-6">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={freeze} alt={`Photo ${clip.shot + 1}`} className="max-h-full rotate-[-2deg] rounded-sm bg-white p-2 pb-6 shadow-2xl" />
          </div>
        )}
        {flash && <div className="animate-flash pointer-events-none absolute inset-0 bg-white" />}
        {!playing && !freeze && (
          <button
            type="button"
            onClick={toggle}
            className="absolute inset-0 grid place-items-center bg-black/25 text-white"
            aria-label={finished ? "Replay again" : "Play Memory Replay"}
          >
            <span className="grid size-20 place-items-center rounded-full bg-white/90 text-black shadow-xl">
              {finished ? <RotateCcw aria-hidden="true" className="size-8" /> : <Play aria-hidden="true" className="ml-1 size-8" />}
            </span>
          </button>
        )}
        <span className="absolute left-3 top-3 rounded-full bg-black/55 px-3 py-1 font-mono text-xs text-white">
          SHOT {String(clip.shot + 1).padStart(2, "0")}/{String(total).padStart(2, "0")}
        </span>
      </div>

      <div className="flex items-center gap-3">
        <Button variant="outline" size="icon" className="size-11 shrink-0 rounded-full" onClick={toggle} aria-label={playing ? "Pause" : finished ? "Replay again" : "Play"}>
          {playing ? <Pause aria-hidden="true" /> : finished ? <RotateCcw aria-hidden="true" /> : <Play aria-hidden="true" />}
        </Button>
        <div className="flex flex-1 gap-1.5" aria-hidden="true">
          {clips.map((c, i) => (
            <button
              key={c.url}
              type="button"
              tabIndex={-1}
              onClick={() => goTo(i, true)}
              className="h-2 flex-1 overflow-hidden rounded-full bg-muted"
            >
              <span className="block h-full rounded-full bg-foreground" style={{ width: `${i < index ? 100 : i === index ? progress * 100 : 0}%` }} />
            </button>
          ))}
        </div>
        <Button variant="ghost" size="icon" className="size-11 shrink-0 rounded-full" onClick={() => setMuted((m) => !m)} aria-label={muted ? "Unmute" : "Mute"} aria-pressed={!muted}>
          {muted ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
        </Button>
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Jump to shot">
        {clips.map((c, i) => (
          <button
            key={c.url}
            type="button"
            onClick={() => goTo(i, true)}
            aria-current={i === index}
            className={cn("h-9 rounded-full px-3 font-mono text-xs font-semibold", i === index ? "bg-foreground text-background" : "bg-muted hover:bg-muted/70")}
          >
            Shot {c.shot + 1}
          </button>
        ))}
      </div>
    </div>
  );
}

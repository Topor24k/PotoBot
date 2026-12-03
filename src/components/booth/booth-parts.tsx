"use client";

import { Camera, CameraOff, ImageUp, Loader2, RefreshCw, RotateCcw } from "lucide-react";
import { useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Button } from "@/components/ui/button";
import type { Shot } from "@/lib/booth/types";
import { cn } from "@/lib/utils";
import { cameraErrorMessage, type CameraStatus } from "./use-camera";

/* ---------- Countdown ---------- */
export function Countdown({ value, total, label }: { value: number | null; total: number; label: string }) {
  const reduce = useReducedMotion();
  if (value === null) return null;
  const r = 70;
  const c = 2 * Math.PI * r;
  const progress = value / total;
  return (
    <div className="pointer-events-none absolute inset-0 grid place-items-center">
      <div className="relative grid size-52 place-items-center sm:size-64">
        <svg viewBox="0 0 160 160" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
          <circle cx="80" cy="80" r={r} fill="rgb(0 0 0 / 0.35)" stroke="rgb(255 255 255 / 0.2)" strokeWidth="6" />
          <circle
            cx="80"
            cy="80"
            r={r}
            fill="none"
            stroke="var(--lavender)"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - progress)}
            style={{ transition: reduce ? "none" : "stroke-dashoffset 1s linear" }}
          />
        </svg>
        <AnimatePresence mode="popLayout">
          <motion.span
            key={value}
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 1.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.6 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="font-heading text-[7rem] font-extrabold leading-none text-white tabular-nums [text-shadow:0_6px_30px_rgb(0_0_0/0.5)] sm:text-[9rem]"
          >
            {value}
          </motion.span>
        </AnimatePresence>
      </div>
      <p className="absolute bottom-6 rounded-full bg-black/45 px-4 py-2 text-sm font-semibold text-white backdrop-blur">
        {label}
      </p>
    </div>
  );
}

/* ---------- Framing guide (shows the crop of the default layout) ---------- */
export function FramingGuide({
  stage,
  video,
  aspect,
  visible,
}: {
  stage: { w: number; h: number };
  video: { w: number; h: number };
  aspect: number;
  visible: boolean;
}) {
  if (!visible || !stage.w || !video.w) return null;
  const scale = Math.max(stage.w / video.w, stage.h / video.h);
  const dispW = video.w * scale;
  const dispH = video.h * scale;
  const offX = (stage.w - dispW) / 2;
  const offY = (stage.h - dispH) / 2;
  let cw = video.w;
  let ch = cw / aspect;
  if (ch > video.h) {
    ch = video.h;
    cw = ch * aspect;
  }
  let x = offX + ((video.w - cw) / 2) * scale;
  let y = offY + ((video.h - ch) / 2) * scale;
  let w = cw * scale;
  let h = ch * scale;
  // keep inside the stage with a little breathing room
  const inset = 8;
  const x2 = Math.min(stage.w - inset, x + w);
  const y2 = Math.min(stage.h - inset, y + h);
  x = Math.max(inset, x);
  y = Math.max(inset, y);
  w = x2 - x;
  h = y2 - y;
  const corner = "absolute size-6 border-white";
  return (
    <div
      className="pointer-events-none absolute rounded-xl transition-all duration-300"
      style={{ left: x, top: y, width: w, height: h, boxShadow: "0 0 0 9999px rgb(0 0 0 / 0.38)" }}
      aria-hidden="true"
    >
      <span className={cn(corner, "left-0 top-0 rounded-tl-xl border-l-[3px] border-t-[3px]")} />
      <span className={cn(corner, "right-0 top-0 rounded-tr-xl border-r-[3px] border-t-[3px]")} />
      <span className={cn(corner, "bottom-0 left-0 rounded-bl-xl border-b-[3px] border-l-[3px]")} />
      <span className={cn(corner, "bottom-0 right-0 rounded-br-xl border-b-[3px] border-r-[3px]")} />
    </div>
  );
}

/* ---------- Thumbnail tray ---------- */
export function ShotTray({
  shots,
  count,
  current,
  className,
}: {
  shots: (Shot | null)[];
  count: number;
  current: number | null;
  className?: string;
}) {
  return (
    <ol className={cn("flex items-center gap-2", className)} aria-label="Captured photos">
      {Array.from({ length: count }).map((_, i) => {
        const s = shots[i];
        return (
          <li
            key={i}
            className={cn(
              "relative aspect-[4/3] w-12 shrink-0 overflow-hidden rounded-md border sm:w-14",
              s ? "border-transparent" : "border-dashed border-white/30",
              current === i && "ring-2 ring-lavender ring-offset-2 ring-offset-background",
            )}
          >
            {s ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={s.url} alt={`Photo ${i + 1}`} className="size-full object-cover" />
            ) : (
              <span className="grid size-full place-items-center font-mono text-xs text-white/50">{i + 1}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/* ---------- Camera error ---------- */
export function CameraError({
  status,
  onRetry,
  onUpload,
  uploading = false,
  maxPhotos,
}: {
  status: CameraStatus;
  onRetry: () => void;
  onUpload?: (files: File[]) => void;
  uploading?: boolean;
  maxPhotos: number;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const msg = cameraErrorMessage(status);
  if (!msg) return null;
  return (
    <div className="absolute inset-0 z-[1] flex flex-col overflow-y-auto bg-background px-6 pb-4 pt-16 text-center" role="alert">
      <div className="m-auto max-w-sm">
        <div className="mx-auto hidden size-16 place-items-center rounded-2xl bg-muted sm:grid">
          <CameraOff aria-hidden="true" className="size-7" />
        </div>
        <h2 className="font-heading text-xl font-bold sm:mt-5 sm:text-2xl">
          <CameraOff aria-hidden="true" className="mr-2 inline size-5 align-[-2px] sm:hidden" />
          {msg.title}
        </h2>
        <p className="mt-2 text-sm text-muted-foreground sm:text-base">{msg.body}</p>
        <div className="mt-5 flex flex-col items-center gap-2 sm:mt-6 sm:gap-3">
          {status !== "insecure" && status !== "notfound" && (
            <Button onClick={onRetry} className="h-12 rounded-full px-6">
              <RefreshCw aria-hidden="true" /> Try again
            </Button>
          )}
          {onUpload && (
            <>
              <Button
                variant="ghost"
                className="h-12 rounded-full px-6 text-foreground hover:bg-white/10"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
              >
                {uploading ? <Loader2 aria-hidden="true" className="animate-spin" /> : <ImageUp aria-hidden="true" />}
                {uploading ? "Preparing photos…" : "Use photos from your device"}
              </Button>
              <p className="text-xs text-muted-foreground">Pick up to {maxPhotos} photos to design a strip without the camera.</p>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []);
                  e.target.value = "";
                  if (files.length) onUpload(files);
                }}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function CameraLoading() {
  return (
    <div className="absolute inset-0 grid place-items-center" role="status">
      <div className="flex flex-col items-center gap-3 text-muted-foreground">
        <Camera aria-hidden="true" className="size-8 animate-pulse" />
        <p className="text-sm">Starting camera… allow access if your browser asks.</p>
      </div>
    </div>
  );
}

/* ---------- Review grid ---------- */
export function ReviewGrid({
  shots,
  count,
  onRetake,
  busy,
}: {
  shots: (Shot | null)[];
  count: number;
  onRetake: (i: number) => void;
  busy: boolean;
}) {
  const cols = count <= 1 ? "grid-cols-1 max-w-xl" : count <= 4 ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-4";
  return (
    <div className="absolute inset-0 overflow-y-auto p-4 sm:p-6">
      <div className="mx-auto max-w-4xl">
        <h2 className="font-heading text-2xl font-bold sm:text-3xl">Looking good!</h2>
        <p className="mt-1 text-sm text-muted-foreground">Retake any photo, or continue to design your strip.</p>
        <ul className={cn("mx-auto mt-5 grid gap-3", cols)}>
          {Array.from({ length: count }).map((_, i) => {
            const s = shots[i];
            return (
              <li key={i} className="group relative overflow-hidden rounded-2xl bg-muted">
                {s ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={s.url} alt={`Photo ${i + 1}`} className="aspect-[4/3] w-full object-cover" />
                ) : (
                  <div className="grid aspect-[4/3] w-full place-items-center text-sm text-muted-foreground">Not taken</div>
                )}
                <span className="absolute left-2 top-2 rounded-full bg-black/55 px-2 py-0.5 font-mono text-xs text-white">
                  {String(i + 1).padStart(2, "0")}
                </span>
                {s?.clip && (
                  <span className="absolute right-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-semibold text-white">
                    + replay
                  </span>
                )}
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => onRetake(i)}
                  className="absolute bottom-2 right-2 h-10 rounded-full px-3 shadow-lg"
                >
                  <RotateCcw aria-hidden="true" />
                  {s ? "Retake" : "Take"}
                  <span className="sr-only"> photo {i + 1}</span>
                </Button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

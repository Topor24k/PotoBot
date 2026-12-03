"use client";

import { Camera, CameraOff, ImageUp, Loader2, RefreshCw, RotateCcw } from "lucide-react";
import { useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Button } from "@/components/ui/button";
import type { Shot } from "@/lib/booth/types";
import { cn } from "@/lib/utils";
import { cameraErrorMessage, type CameraStatus, type ZoomStop } from "./use-camera";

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

/* ---------- Framing guide (the part of the camera image that lands in the strip) ---------- */
export function FramingGuide({
  stage,
  video,
  aspect,
  visible,
  hint,
}: {
  stage: { w: number; h: number };
  video: { w: number; h: number };
  aspect: number;
  visible: boolean;
  hint?: string;
}) {
  if (!visible || !stage.w || !video.w) return null;
  // The preview shows the whole camera image (object-contain), like a phone camera app.
  const scale = Math.min(stage.w / video.w, stage.h / video.h);
  const offX = (stage.w - video.w * scale) / 2;
  const offY = (stage.h - video.h * scale) / 2;
  let cw = video.w;
  let ch = cw / aspect;
  if (ch > video.h) {
    ch = video.h;
    cw = ch * aspect;
  }
  const x = offX + ((video.w - cw) / 2) * scale;
  const y = offY + ((video.h - ch) / 2) * scale;
  const w = cw * scale;
  const h = ch * scale;
  const corner = "absolute size-6 border-white";
  return (
    <div
      className="pointer-events-none absolute transition-all duration-300 motion-reduce:transition-none"
      style={{ left: x, top: y, width: w, height: h, boxShadow: "0 0 0 9999px rgb(0 0 0 / 0.42)" }}
      aria-hidden="true"
    >
      <span className={cn(corner, "left-0 top-0 rounded-tl-lg border-l-[3px] border-t-[3px]")} />
      <span className={cn(corner, "right-0 top-0 rounded-tr-lg border-r-[3px] border-t-[3px]")} />
      <span className={cn(corner, "bottom-0 left-0 rounded-bl-lg border-b-[3px] border-l-[3px]")} />
      <span className={cn(corner, "bottom-0 right-0 rounded-br-lg border-b-[3px] border-r-[3px]")} />
      {hint && (
        <span className="absolute inset-x-0 top-2 mx-auto w-max max-w-full truncate rounded-full bg-black/55 short:top-14 px-3 py-1 text-center text-[11px] font-semibold text-white/90">
          {hint}
        </span>
      )}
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

/* ---------- Phone-camera style controls ---------- */

/** Big round shutter button. */
export function Shutter({
  onClick,
  disabled,
  label,
  busy = false,
  className,
}: {
  onClick: () => void;
  disabled?: boolean;
  label: string;
  /** countdown running: shows a muted inner circle */
  busy?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className={cn(
        "group relative grid size-[4.75rem] shrink-0 place-items-center rounded-full border-[5px] border-white transition-transform motion-reduce:transition-none",
        "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-lavender focus-visible:ring-offset-2 focus-visible:ring-offset-black",
        disabled ? "opacity-50" : "hover:scale-105 active:scale-95",
        className,
      )}
    >
      <span
        className={cn(
          "size-[3.6rem] rounded-full transition-all duration-200 motion-reduce:transition-none",
          busy ? "scale-75 bg-white/35" : "bg-brand group-active:scale-90",
        )}
      />
    </button>
  );
}

/** Lens / zoom chips (.5, 1×, 2) floating over the viewfinder. */
export function ZoomChips({ stops, onSelect, className }: { stops: ZoomStop[]; onSelect: (stop: ZoomStop) => void; className?: string }) {
  if (!stops.length) return null;
  return (
    <div role="radiogroup" aria-label="Zoom" className={cn("flex items-center gap-1 rounded-full bg-black/45 p-1 backdrop-blur", className)}>
      {stops.map((s) => (
        <button
          key={s.key}
          type="button"
          role="radio"
          aria-checked={s.active}
          aria-label={s.ariaLabel}
          onClick={() => onSelect(s)}
          className={cn(
            "grid h-9 min-w-9 place-items-center rounded-full px-1.5 font-mono text-xs font-bold tabular-nums transition-colors",
            s.active ? "bg-black/70 text-[#ffd60a]" : "text-white hover:bg-white/10",
          )}
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}

/** Photo-count picker, like the mode carousel above a phone camera's shutter. */
export function CountPicker({ value, onChange, className }: { value: number; onChange: (n: number) => void; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center gap-1", className)}>
      <div role="radiogroup" aria-label="Number of photos" className="flex items-center gap-0.5">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} photo${n > 1 ? "s" : ""}`}
            onClick={() => onChange(n)}
            className={cn(
              "grid size-10 place-items-center rounded-full font-mono text-sm font-bold tabular-nums transition-colors",
              value === n ? "bg-white/15 text-[#ffd60a]" : "text-white/70 hover:text-white",
            )}
          >
            {n}
          </button>
        ))}
      </div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-white/60" aria-hidden="true">
        {value === 1 ? "Photo" : "Photos"}
      </p>
    </div>
  );
}

/** Round icon button with a small caption under it (flip camera, retake…). */
export function RoundAction({
  icon: Icon,
  label,
  onClick,
  disabled,
  hideLabel = false,
  className,
}: {
  icon: typeof Camera;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  hideLabel?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={hideLabel ? label : undefined}
      className={cn("flex w-16 flex-col items-center gap-1 text-white disabled:opacity-40", className)}
    >
      <span className="grid size-12 place-items-center rounded-full bg-white/12 transition-colors hover:bg-white/20">
        <Icon aria-hidden="true" className="size-5" />
      </span>
      {!hideLabel && <span className="text-[11px] font-semibold leading-tight">{label}</span>}
    </button>
  );
}

/** Square "gallery" slot left of the shutter: upload photos from the device. */
export function UploadButton({
  onFiles,
  busy,
  maxPhotos,
  className,
}: {
  onFiles: (files: File[]) => void;
  busy: boolean;
  maxPhotos: number;
  className?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.click()}
        disabled={busy}
        aria-label={`Use photos from your device (up to ${maxPhotos})`}
        title="Use photos from your device"
        className={cn(
          "grid size-12 place-items-center rounded-xl border-2 border-white/80 text-white transition-colors hover:bg-white/10 disabled:opacity-50",
          className,
        )}
      >
        {busy ? <Loader2 aria-hidden="true" className="size-5 animate-spin" /> : <ImageUp aria-hidden="true" className="size-5" />}
      </button>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length) onFiles(files);
        }}
      />
    </>
  );
}

/** Small square thumbnail of the latest photo (left of the shutter while shooting). */
export function LastShotThumb({ shot, className }: { shot: Shot | null | undefined; className?: string }) {
  return (
    <span className={cn("grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl border-2 border-white/30 bg-white/5", className)} aria-hidden="true">
      {shot && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={shot.url} alt="" className="size-full object-cover" />
      )}
    </span>
  );
}

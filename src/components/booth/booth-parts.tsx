"use client";

/* eslint-disable @next/next/no-img-element */
import { Camera, CameraOff, ImageUp, Loader2, RefreshCw } from "lucide-react";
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
      <div className="relative grid size-44 place-items-center sm:size-56">
        <svg viewBox="0 0 160 160" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
          <circle cx="80" cy="80" r={r} fill="rgb(0 0 0 / 0.35)" stroke="rgb(255 255 255 / 0.2)" strokeWidth="6" />
          <circle
            cx="80"
            cy="80"
            r={r}
            fill="none"
            stroke="var(--brand)"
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
            className="font-heading text-[6rem] font-bold leading-none text-white tabular-nums [text-shadow:0_6px_30px_rgb(0_0_0/0.5)] sm:text-[8rem]"
          >
            {value}
          </motion.span>
        </AnimatePresence>
      </div>
      <p className="absolute bottom-4 rounded-full bg-black/55 px-4 py-2 text-sm font-semibold text-white backdrop-blur">{label}</p>
    </div>
  );
}

/* ---------- Takes taken so far ---------- */
export function TakeTray({ shots, total, current, className }: { shots: Shot[]; total: number; current: number | null; className?: string }) {
  return (
    <ol className={cn("flex items-center gap-2", className)} aria-label="Takes">
      {Array.from({ length: total }).map((_, i) => {
        const s = shots[i];
        return (
          <li
            key={i}
            className={cn(
              "relative aspect-square w-11 shrink-0 overflow-hidden rounded-md border sm:w-12",
              s ? "border-transparent" : "border-dashed border-white/30",
              current === i && "ring-2 ring-brand ring-offset-2 ring-offset-black",
            )}
          >
            {s ? (
              <img src={s.url} alt={`Take ${i + 1}`} className="size-full object-cover" />
            ) : (
              <span className="grid size-full place-items-center font-mono text-xs text-white/60">{i + 1}</span>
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
    <div className="absolute inset-0 z-[1] flex flex-col overflow-y-auto bg-background px-6 py-6 text-center" role="alert">
      <div className="m-auto max-w-sm">
        <CameraOff aria-hidden="true" className="mx-auto size-8 text-brand" />
        <h2 className="mt-3 font-heading text-xl font-bold sm:text-2xl">{msg.title}</h2>
        <p className="mt-2 text-sm text-muted-foreground sm:text-base">{msg.body}</p>
        <div className="mt-5 flex flex-col items-center gap-2">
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
                {uploading ? "Preparing photos…" : "Use photos from your phone"}
              </Button>
              <p className="text-xs text-muted-foreground">Pick up to {maxPhotos} photos. They&apos;re cropped square to fit the frame.</p>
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
      <div className="flex flex-col items-center gap-3 px-6 text-center text-muted-foreground">
        <Camera aria-hidden="true" className="size-8 animate-pulse" />
        <p className="text-sm">Starting camera… allow access if your phone asks.</p>
      </div>
    </div>
  );
}

/* ---------- Shutter ---------- */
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
        "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-black",
        disabled ? "opacity-50" : "hover:scale-105 active:scale-95",
        className,
      )}
    >
      <span
        className={cn(
          "size-[3.6rem] rounded-full transition-all duration-200 motion-reduce:transition-none",
          busy ? "scale-75 bg-white/35" : "bg-holly group-active:scale-90",
        )}
      />
    </button>
  );
}

/** Lens / zoom chips (.5, 1×, 2) floating over the viewfinder. */
export function ZoomChips({ stops, onSelect, className }: { stops: ZoomStop[]; onSelect: (stop: ZoomStop) => void; className?: string }) {
  if (!stops.length) return null;
  return (
    <div role="radiogroup" aria-label="Zoom" className={cn("flex items-center gap-1 rounded-full bg-black/50 p-1 backdrop-blur", className)}>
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
            s.active ? "bg-black/70 text-brand" : "text-white hover:bg-white/10",
          )}
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}

/** How many takes to shoot, like the mode carousel above a phone camera's shutter. */
export function TakesPicker({
  value,
  min,
  max,
  onChange,
  className,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
  className?: string;
}) {
  const options = Array.from({ length: max - 1 }, (_, i) => i + 2);
  return (
    <div className={cn("flex flex-col items-center gap-1", className)}>
      <div role="radiogroup" aria-label="Number of takes" className="flex items-center gap-1">
        {options.map((n) => {
          const disabled = n < min;
          return (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={value === n}
              aria-label={`${n} takes${disabled ? ` (this frame needs at least ${min})` : ""}`}
              disabled={disabled}
              onClick={() => onChange(n)}
              className={cn(
                "grid size-11 place-items-center rounded-full font-mono text-sm font-bold tabular-nums transition-colors",
                value === n ? "bg-white/15 text-brand" : "text-white/80 hover:text-white",
                disabled && "text-white/25 line-through hover:text-white/25",
              )}
            >
              {n}
            </button>
          );
        })}
      </div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-white/70" aria-hidden="true">
        Takes
      </p>
    </div>
  );
}

/** Round icon button with an optional caption under it. */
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

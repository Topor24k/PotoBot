"use client";

import { Clapperboard, Info, Mic, Smartphone } from "lucide-react";
import { useId, useState, useSyncExternalStore } from "react";
import { LayoutThumb } from "@/components/strip/layout-thumb";
import { Switch } from "@/components/ui/switch";
import type { BoothSettings, CaptureMode, TimerSeconds } from "@/lib/booth/types";
import { isRecordingSupported } from "@/lib/media";
import { LAYOUTS, type LayoutDef } from "@/lib/render/layouts";
import { cn } from "@/lib/utils";

const noopSubscribe = () => () => {};

function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
  className,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; ariaLabel?: string }[];
  onChange: (v: T) => void;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={className}>
      <p id={id} className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        {label}
      </p>
      <div role="radiogroup" aria-labelledby={id} className="flex gap-1 rounded-full bg-muted p-1">
        {options.map((o) => (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            aria-label={o.ariaLabel}
            onClick={() => onChange(o.value)}
            className={cn(
              "h-10 min-w-0 flex-1 rounded-full px-1 text-sm font-semibold transition-colors sm:px-3",
              value === o.value ? "bg-foreground text-background" : "text-foreground/80 hover:bg-white/5",
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Everything that can be set before shooting. Lives in a sheet so the camera keeps the screen. */
export function SetupPanel({
  settings,
  onChange,
}: {
  settings: BoothSettings;
  onChange: (patch: Partial<BoothSettings>) => void;
}) {
  const [showInfo, setShowInfo] = useState(false);
  const replayId = useId();
  const audioId = useId();
  const soundId = useId();
  const mirrorId = useId();
  const layoutLabel = useId();
  // Server render assumes support; the client corrects it after hydration.
  const canRecord = useSyncExternalStore(noopSubscribe, isRecordingSupported, () => true);
  const layouts = LAYOUTS.filter((l) => l.count === settings.count);
  // null = Auto: the studio picks tall or wide slots to match the photos
  const layoutId = layouts.some((l) => l.id === settings.layoutId) ? settings.layoutId : null;

  return (
    <div className="flex flex-col gap-5">
      <Segmented
        label="Number of photos"
        value={settings.count}
        onChange={(count) => onChange({ count })}
        options={[1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ value: n, label: String(n), ariaLabel: `${n} photo${n > 1 ? "s" : ""}` }))}
      />

      {layouts.length > 1 && (
        <div>
          <p id={layoutLabel} className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Layout
          </p>
          <div role="radiogroup" aria-labelledby={layoutLabel} className="grid grid-cols-2 gap-2">
            <LayoutOption checked={layoutId === null} onSelect={() => onChange({ layoutId: null })} name="Auto" detail="Matches your photos">
              <Smartphone aria-hidden="true" className="size-6" />
            </LayoutOption>
            {layouts.map((l) => (
              <LayoutOption key={l.id} checked={layoutId === l.id} onSelect={() => onChange({ layoutId: l.id })} name={l.name} detail={slotLabel(l)}>
                <LayoutThumb def={l} size={46} />
              </LayoutOption>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Hold your phone upright or sideways: the camera always keeps the whole picture. Auto picks tall or wide photo spots to match,
            and you can change the layout or move each photo later in the studio.
          </p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Segmented<TimerSeconds>
          label="Timer"
          value={settings.timer}
          onChange={(timer) => onChange({ timer })}
          options={[
            { value: 5, label: "5s", ariaLabel: "5 seconds" },
            { value: 10, label: "10s", ariaLabel: "10 seconds" },
            { value: 15, label: "15s", ariaLabel: "15 seconds" },
          ]}
        />
        <Segmented<CaptureMode>
          label="Capture"
          value={settings.mode}
          onChange={(mode) => onChange({ mode })}
          options={[
            { value: "auto", label: "Auto" },
            { value: "manual", label: "Manual" },
          ]}
        />
      </div>
      <p className="-mt-3 text-xs text-muted-foreground">
        {settings.mode === "auto"
          ? "Auto: the next countdown starts by itself after each photo."
          : "Manual: tap the shutter to start the countdown for each photo."}
      </p>

      <div className={cn("rounded-2xl border p-3.5", settings.recordReplay ? "border-brand/60 bg-brand-soft" : "border-border bg-muted/50")}>
        <div className="flex items-center gap-3">
          <Clapperboard aria-hidden="true" className="size-5 shrink-0" />
          <label htmlFor={replayId} className="flex-1 text-sm font-semibold">
            Memory Replay
            <span className="block text-xs font-normal text-muted-foreground">
              {canRecord ? "Record ~5 seconds before each photo" : "Not supported in this browser"}
            </span>
          </label>
          <button
            type="button"
            onClick={() => setShowInfo((v) => !v)}
            aria-expanded={showInfo}
            aria-controls={`${replayId}-info`}
            className="grid size-11 place-items-center rounded-full text-muted-foreground hover:bg-white/5"
          >
            <Info aria-hidden="true" className="size-4" />
            <span className="sr-only">About Memory Replay</span>
          </button>
          <Switch
            id={replayId}
            disabled={!canRecord}
            checked={settings.recordReplay}
            onCheckedChange={(v) => onChange({ recordReplay: v, replayAudio: v ? settings.replayAudio : false })}
          />
        </div>
        {showInfo && (
          <p id={`${replayId}-info`} className="mt-3 text-xs leading-relaxed text-muted-foreground">
            When on, POTOBOT records a short video clip during the last seconds of each countdown and stops right after
            the photo. Nothing is recorded between photos, and a red REC light shows while recording. When someone scans
            your strip&apos;s QR code, the clips play inside your layout. Clips stay on this device unless you save online.
          </p>
        )}
        {settings.recordReplay && (
          <div className="mt-3 flex items-center gap-3 border-t border-border pt-3">
            <Mic aria-hidden="true" className="size-4 shrink-0" />
            <label htmlFor={audioId} className="flex-1 text-sm">
              Include sound <span className="text-xs text-muted-foreground">(asks for microphone)</span>
            </label>
            <Switch id={audioId} checked={settings.replayAudio} onCheckedChange={(v) => onChange({ replayAudio: v })} />
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor={soundId} className="text-sm">
            Beeps &amp; shutter sound
          </label>
          <Switch id={soundId} checked={settings.sound} onCheckedChange={(v) => onChange({ sound: v })} />
        </div>
        <div className="flex items-center justify-between gap-3">
          <label htmlFor={mirrorId} className="text-sm">
            Mirror selfie camera
            {settings.facing !== "user" && <span className="block text-xs text-muted-foreground">Only for the front camera</span>}
          </label>
          <Switch
            id={mirrorId}
            checked={settings.mirror}
            disabled={settings.facing !== "user"}
            onCheckedChange={(v) => onChange({ mirror: v })}
          />
        </div>
      </div>
    </div>
  );
}

function slotLabel(l: LayoutDef) {
  return l.aspect < 1 ? "Tall photos" : l.aspect > 1 ? "Wide photos" : "Square photos";
}

function LayoutOption({
  checked,
  onSelect,
  name,
  detail,
  children,
}: {
  checked: boolean;
  onSelect: () => void;
  name: string;
  detail: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      onClick={onSelect}
      className={cn(
        "flex items-center gap-3 rounded-xl border p-2 text-left transition-colors",
        checked ? "border-foreground bg-foreground/5 ring-1 ring-foreground" : "border-border hover:border-foreground/40",
      )}
    >
      <span className="grid size-12 shrink-0 place-items-center">{children}</span>
      <span className="min-w-0 text-sm font-semibold leading-tight">
        {name}
        <span className="block text-xs font-normal text-muted-foreground">{detail}</span>
      </span>
    </button>
  );
}

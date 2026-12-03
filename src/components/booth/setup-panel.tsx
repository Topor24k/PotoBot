"use client";

import { Clapperboard, Info, Mic } from "lucide-react";
import { useId, useState, useSyncExternalStore } from "react";
import { Switch } from "@/components/ui/switch";
import type { BoothSettings, CaptureMode, TimerSeconds } from "@/lib/booth/types";
import { isRecordingSupported } from "@/lib/media";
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
  options: { value: T; label: string }[];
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
  // Server render assumes support; the client corrects it after hydration.
  const canRecord = useSyncExternalStore(noopSubscribe, isRecordingSupported, () => true);

  return (
    <div className="flex flex-col gap-4">
      <Segmented
        label="Number of photos"
        value={settings.count}
        onChange={(count) => onChange({ count })}
        options={[1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ value: n, label: String(n) }))}
      />
      <div className="grid grid-cols-2 gap-3">
        <Segmented<TimerSeconds>
          label="Timer"
          value={settings.timer}
          onChange={(timer) => onChange({ timer })}
          options={[
            { value: 5, label: "5s" },
            { value: 10, label: "10s" },
            { value: 15, label: "15s" },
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
      <p className="-mt-2 text-xs text-muted-foreground">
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
            className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-white/5"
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
            the photo. Nothing is recorded between photos, and a red REC light shows while recording. Clips stay on
            this device unless you choose to save your strip online.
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

      <div className="flex flex-wrap gap-x-6 gap-y-3">
        <div className="flex items-center gap-2.5">
          <Switch id={soundId} checked={settings.sound} onCheckedChange={(v) => onChange({ sound: v })} />
          <label htmlFor={soundId} className="text-sm">
            Beeps &amp; shutter sound
          </label>
        </div>
        <div className="flex items-center gap-2.5">
          <Switch
            id={mirrorId}
            checked={settings.mirror}
            disabled={settings.facing !== "user"}
            onCheckedChange={(v) => onChange({ mirror: v })}
          />
          <label htmlFor={mirrorId} className="text-sm">
            Mirror selfie camera
          </label>
        </div>
      </div>
    </div>
  );
}

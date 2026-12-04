"use client";

import { useId } from "react";
import { Switch } from "@/components/ui/switch";
import type { BoothSettings, TimerSeconds } from "@/lib/booth/types";
import { TIMER_OPTIONS } from "@/lib/booth/types";
import { cn } from "@/lib/utils";

function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
  hint,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; ariaLabel?: string; disabled?: boolean }[];
  onChange: (v: T) => void;
  hint?: string;
}) {
  const id = useId();
  return (
    <div>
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
            disabled={o.disabled}
            onClick={() => onChange(o.value)}
            className={cn(
              "h-10 min-w-0 flex-1 rounded-full px-1 text-sm font-semibold transition-colors sm:px-3",
              value === o.value ? "bg-brand text-brand-foreground" : "text-foreground/85 hover:bg-white/5",
              o.disabled && "text-foreground/30 line-through hover:bg-transparent",
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
      {hint && <p className="mt-2 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Camera options. Lives in a sheet so the camera keeps the screen. */
export function CameraSettings({
  settings,
  onChange,
  takes,
  minTakes,
  maxTakes,
  frameCount,
  onTakes,
}: {
  settings: BoothSettings;
  onChange: (patch: Partial<BoothSettings>) => void;
  takes: number;
  minTakes: number;
  maxTakes: number;
  frameCount: number;
  onTakes: (n: number) => void;
}) {
  const soundId = useId();
  const mirrorId = useId();
  return (
    <div className="flex flex-col gap-5">
      <Segmented<TimerSeconds>
        label="Timer before each photo"
        value={settings.timer}
        onChange={(timer) => onChange({ timer })}
        options={TIMER_OPTIONS.map((t) => ({ value: t, label: `${t}s`, ariaLabel: `${t} seconds` }))}
      />
      <Segmented<number>
        label="Takes"
        value={takes}
        onChange={onTakes}
        options={Array.from({ length: maxTakes - 1 }, (_, i) => i + 2).map((n) => ({
          value: n,
          label: String(n),
          ariaLabel: `${n} takes`,
          disabled: n < minTakes,
        }))}
        hint={`You'll pick the best ${frameCount} for your frame.${minTakes > 2 ? ` This frame needs at least ${minTakes} takes.` : ""}`}
      />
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
          <Switch id={mirrorId} checked={settings.mirror} disabled={settings.facing !== "user"} onCheckedChange={(v) => onChange({ mirror: v })} />
        </div>
      </div>
    </div>
  );
}

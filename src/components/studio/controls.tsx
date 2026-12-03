"use client";

import { Check } from "lucide-react";
import { useId } from "react";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

export const SWATCHES = [
  "#ffffff", "#f4f2ed", "#efe4d0", "#e7e6e3", "#121212", "#2b2b2b",
  "#d42a24", "#ff6b35", "#ffd166", "#95d5b2", "#4cc9f0", "#14213d",
  "#b9aeff", "#e0c3fc", "#ffe5ec", "#ff4d6d", "#c9184a", "#fca311",
];

export function PanelSection({ title, children, className, action }: { title: string; children: React.ReactNode; className?: string; action?: React.ReactNode }) {
  return (
    <section className={cn("flex flex-col gap-3", className)}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Swatches({
  value,
  onChange,
  label,
  colors = SWATCHES,
}: {
  value: string;
  onChange: (c: string) => void;
  label: string;
  colors?: string[];
}) {
  const id = useId();
  const normalized = value.toLowerCase();
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {colors.map((c) => {
        const active = normalized === c.toLowerCase();
        return (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={c}
            onClick={() => onChange(c)}
            className={cn(
              "relative grid size-9 place-items-center rounded-full border border-black/10 shadow-sm transition-transform hover:scale-110",
              active && "ring-2 ring-foreground ring-offset-2 ring-offset-background",
            )}
            style={{ background: c }}
          >
            {active && <Check aria-hidden="true" className={cn("size-4", isLightHex(c) ? "text-black" : "text-white")} />}
          </button>
        );
      })}
      <label
        htmlFor={id}
        className="relative grid size-9 cursor-pointer place-items-center overflow-hidden rounded-full border border-black/10 shadow-sm"
        style={{ background: "conic-gradient(red, yellow, lime, cyan, blue, magenta, red)" }}
        title="Custom color"
      >
        <span className="sr-only">Custom {label.toLowerCase()}</span>
        <input
          id={id}
          type="color"
          value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#ffffff"}
          onChange={(e) => onChange(e.target.value)}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
        />
      </label>
    </div>
  );
}

export function isLightHex(hex: string) {
  const h = hex.replace("#", "");
  if (h.length < 6) return true;
  const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b > 160;
}

export function SliderRow({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format = (v) => String(Math.round(v)),
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between text-sm">
        <label id={id}>{label}</label>
        <span className="font-mono text-xs tabular-nums text-muted-foreground">{format(value)}</span>
      </div>
      <Slider aria-labelledby={id} value={[value]} min={min} max={max} step={step} onValueChange={([v]) => onChange(v)} className="py-1.5" />
    </div>
  );
}

export function ToggleRow({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-3">
      <label htmlFor={id} className="text-sm">
        {label}
        {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
      </label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

export function ChoiceGrid<T extends string>({
  value,
  options,
  onChange,
  label,
  className,
}: {
  value: T;
  options: { value: T; label: React.ReactNode; ariaLabel?: string }[];
  onChange: (v: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("grid grid-cols-3 gap-2", className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          aria-label={o.ariaLabel}
          onClick={() => onChange(o.value)}
          className={cn(
            "min-h-11 rounded-xl border px-2 py-2 text-sm font-medium transition-colors",
            value === o.value ? "border-foreground bg-foreground text-background" : "border-border bg-card hover:border-foreground/40",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

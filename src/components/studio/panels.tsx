"use client";

import { AlignCenter, AlignLeft, ImagePlus, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { TemplatePreview } from "@/components/strip/template-preview";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { STRIP_FONTS, type StripFontId } from "@/lib/fonts";
import { FILTERS, getFilteredPhoto } from "@/lib/render/filters";
import { computeLayout, LAYOUTS, type LayoutDef } from "@/lib/render/layouts";
import { STICKER_CATEGORIES, STICKERS, stickerDataUrl, type StickerCategory } from "@/lib/render/stickers";
import { designFromTemplate, newId, TEMPLATES } from "@/lib/render/templates";
import type { DateFormat, DecorId, Design, PatternId, PhotoSource, StickerItem } from "@/lib/render/types";
import { cn } from "@/lib/utils";
import { ChoiceGrid, PanelSection, SliderRow, Swatches, ToggleRow } from "./controls";
import type { Selection } from "./studio-canvas";

export type PanelProps = {
  design: Design;
  photos: PhotoSource[];
  update: (fn: (d: Design) => Design) => void;
  selection: Selection;
  setSelection: (s: Selection) => void;
};

/* ---------------- Templates ---------------- */
export function TemplatesPanel({ design, photos, update }: PanelProps) {
  return (
    <div role="radiogroup" aria-label="Templates" className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-3">
      {TEMPLATES.map((t) => {
        const active = design.templateId === t.id;
        return (
          <button
            key={t.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => update((d) => designFromTemplate(t.id, photos.length, d))}
            className={cn(
              "group flex flex-col gap-2 rounded-xl p-1.5 text-left transition-colors",
              active ? "bg-foreground text-background" : "hover:bg-muted",
            )}
          >
            <div className="grid h-28 place-items-center overflow-hidden rounded-lg bg-muted/60 p-1.5">
              <TemplatePreview templateId={t.id} label="" scale={0.16} className="h-full w-auto max-w-full rounded-[2px] bg-transparent shadow-sm" />
            </div>
            <span className="px-1 text-xs font-semibold leading-tight">{t.name}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ---------------- Layout ---------------- */
function LayoutThumb({ def }: { def: LayoutDef }) {
  const g = computeLayout(def, 34, 18);
  const s = 56 / Math.max(g.width, g.height);
  return (
    <div className="relative bg-background shadow-sm ring-1 ring-border" style={{ width: g.width * s, height: g.height * s }} aria-hidden="true">
      {g.slots.map((r, i) => (
        <span key={i} className="absolute rounded-[1px] bg-foreground/70" style={{ left: r.x * s, top: r.y * s, width: r.w * s, height: r.h * s }} />
      ))}
      <span className="absolute bg-foreground/20" style={{ left: g.footer.x * s, top: g.footer.y * s, width: g.footer.w * s * 0.5, height: Math.max(2, g.footer.h * s * 0.25) }} />
    </div>
  );
}

export function LayoutPanel({ design, photos, update }: PanelProps) {
  const available = LAYOUTS.filter((l) => l.count <= photos.length);
  const groups = ["Strips", "Grids", "Feature"] as const;
  return (
    <div className="flex flex-col gap-6">
      {groups.map((group) => {
        const items = available.filter((l) => l.group === group);
        if (!items.length) return null;
        return (
          <PanelSection key={group} title={group}>
            <div role="radiogroup" aria-label={`${group} layouts`} className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2">
              {items.map((l) => {
                const active = design.layoutId === l.id;
                return (
                  <button
                    key={l.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() =>
                      update((d) => ({
                        ...d,
                        layoutId: l.id,
                        slotPhotos: Array.from({ length: l.count }, (_, i) => d.slotPhotos[i] ?? i % photos.length),
                        adjust: {},
                      }))
                    }
                    className={cn(
                      "flex items-center gap-3 rounded-xl border p-2.5 text-left transition-colors",
                      active ? "border-foreground bg-foreground/5 ring-1 ring-foreground" : "border-border hover:border-foreground/40",
                    )}
                  >
                    <span className="grid size-14 shrink-0 place-items-center">
                      <LayoutThumb def={l} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold leading-tight">{l.name}</span>
                      <span className="block text-xs text-muted-foreground">
                        {l.count} photo{l.count > 1 ? "s" : ""} · {l.printLabel}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </PanelSection>
        );
      })}
      {photos.length < 8 && (
        <p className="text-xs text-muted-foreground">
          Layouts for more photos appear when you take more pictures (up to 8).
        </p>
      )}
    </div>
  );
}

/* ---------------- Filters ---------------- */
function FilterThumb({ photo, filterId }: { photo: PhotoSource; filterId: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const f = getFilteredPhoto(photo, filterId, 200);
    const size = 120;
    c.width = size;
    c.height = size;
    const ctx = c.getContext("2d")!;
    const s = Math.min(f.width, f.height);
    ctx.drawImage(f.image, (f.width - s) / 2, (f.height - s) / 2, s, s, 0, 0, size, size);
  }, [photo, filterId]);
  return <canvas ref={ref} className="aspect-square w-full rounded-lg bg-muted" aria-hidden="true" />;
}

export function FiltersPanel({ design, photos, update }: PanelProps) {
  const photo = photos[design.slotPhotos[0] ?? 0] ?? photos[0];
  return (
    <div role="radiogroup" aria-label="Filters" className="grid grid-cols-4 gap-2.5 sm:grid-cols-6 lg:grid-cols-3">
      {FILTERS.map((f) => {
        const active = design.filterId === f.id;
        return (
          <button
            key={f.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => update((d) => ({ ...d, filterId: f.id }))}
            className={cn("flex flex-col gap-1.5 rounded-xl p-1 text-center", active ? "bg-foreground text-background" : "hover:bg-muted")}
          >
            {photo ? <FilterThumb photo={photo} filterId={f.id} /> : <span className="aspect-square w-full rounded-lg bg-muted" />}
            <span className="text-xs font-semibold">{f.name}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ---------------- Colors & frame ---------------- */
const PATTERNS: { value: PatternId; label: string }[] = [
  { value: "none", label: "None" },
  { value: "dots", label: "Dots" },
  { value: "grid", label: "Grid" },
  { value: "stripes", label: "Stripes" },
  { value: "checker", label: "Checker" },
  { value: "hearts", label: "Hearts" },
  { value: "stars", label: "Stars" },
  { value: "confetti", label: "Confetti" },
  { value: "sunburst", label: "Sunburst" },
  { value: "paper", label: "Paper" },
];

const DECORS: { value: DecorId; label: string }[] = [
  { value: "none", label: "None" },
  { value: "sprockets", label: "Film holes" },
  { value: "tape", label: "Tape" },
  { value: "sparkles", label: "Sparkles" },
  { value: "hearts", label: "Hearts" },
  { value: "bunting", label: "Bunting" },
  { value: "goldframe", label: "Gold frame" },
  { value: "caps", label: "Grad caps" },
  { value: "rainbow", label: "Rainbow" },
  { value: "doodles", label: "Doodles" },
];

export function ColorsPanel({ design, update }: PanelProps) {
  const bg = design.background;
  const setBg = (patch: Partial<Design["background"]>) => update((d) => ({ ...d, background: { ...d.background, ...patch } }));
  const setFrame = (patch: Partial<Design["frame"]>) => update((d) => ({ ...d, frame: { ...d.frame, ...patch } }));
  return (
    <div className="flex flex-col gap-7">
      <PanelSection title="Background">
        <Swatches label="Background color" value={bg.color} onChange={(color) => setBg({ color, color2: bg.gradient ? bg.color2 : color })} />
        <ToggleRow label="Gradient" checked={bg.gradient} onChange={(gradient) => setBg({ gradient })} />
        {bg.gradient && <Swatches label="Gradient end color" value={bg.color2} onChange={(color2) => setBg({ color2 })} />}
      </PanelSection>
      <PanelSection title="Pattern">
        <ChoiceGrid label="Background pattern" value={bg.pattern} options={PATTERNS} onChange={(pattern) => setBg({ pattern })} className="grid-cols-5 lg:grid-cols-3" />
        {bg.pattern !== "none" && <Swatches label="Pattern color" value={bg.patternColor} onChange={(patternColor) => setBg({ patternColor })} />}
      </PanelSection>
      <PanelSection title="Photo frame">
        <SliderRow label="Border width" value={design.frame.borderWidth} min={0} max={24} onChange={(borderWidth) => setFrame({ borderWidth })} />
        {design.frame.borderWidth > 0 && <Swatches label="Border color" value={design.frame.borderColor} onChange={(borderColor) => setFrame({ borderColor })} />}
        <SliderRow label="Corner radius" value={design.frame.radius} min={0} max={40} onChange={(radius) => setFrame({ radius })} />
        <ToggleRow label="Drop shadow" checked={design.frame.shadow} onChange={(shadow) => setFrame({ shadow })} />
      </PanelSection>
      <PanelSection title="Decoration">
        <ChoiceGrid label="Decoration" value={design.decor} options={DECORS} onChange={(decor) => update((d) => ({ ...d, decor }))} className="grid-cols-3 sm:grid-cols-5 lg:grid-cols-3" />
        {design.decor !== "none" && <Swatches label="Decoration color" value={design.decorColor} onChange={(decorColor) => update((d) => ({ ...d, decorColor }))} />}
      </PanelSection>
    </div>
  );
}

/* ---------------- Text ---------------- */
const DATE_FORMATS: { value: DateFormat; label: string }[] = [
  { value: "dots", label: "03 · 12 · 26" },
  { value: "numeric", label: "2026.12.03" },
  { value: "short", label: "Dec 3, 2026" },
  { value: "long", label: "December 3" },
];

function FontPicker({ value, onChange }: { value: StripFontId; onChange: (f: StripFontId) => void }) {
  return (
    <div role="radiogroup" aria-label="Font" className="grid grid-cols-2 gap-2">
      {Object.values(STRIP_FONTS).map((f) => (
        <button
          key={f.id}
          type="button"
          role="radio"
          aria-checked={value === f.id}
          onClick={() => onChange(f.id)}
          className={cn(
            "min-h-11 truncate rounded-xl border px-3 text-left text-lg",
            value === f.id ? "border-foreground bg-foreground text-background" : "border-border hover:border-foreground/40",
          )}
          style={{ fontFamily: f.family, fontWeight: f.weight, fontStyle: f.style ?? "normal" }}
        >
          {f.label}
        </button>
      ))}
    </div>
  );
}

export function TextPanel({ design, update, selection, setSelection }: PanelProps) {
  const [newText, setNewText] = useState("");
  const selected = selection?.type === "sticker" ? design.stickers.find((s) => s.id === selection.id && s.kind === "text") : undefined;
  const setCaption = (patch: Partial<Design["caption"]>) => update((d) => ({ ...d, caption: { ...d.caption, ...patch } }));
  const setDate = (patch: Partial<Design["date"]>) => update((d) => ({ ...d, date: { ...d.date, ...patch } }));
  const patchSticker = (patch: Partial<StickerItem>) =>
    selected && update((d) => ({ ...d, stickers: d.stickers.map((s) => (s.id === selected.id ? { ...s, ...patch } : s)) }));

  function addText() {
    const text = newText.trim();
    if (!text) return;
    const item: StickerItem = { id: newId("txt"), kind: "text", text, fontId: design.caption.fontId, color: "#ffffff", x: 0.5, y: 0.25, scale: 0.16, rotation: -4 };
    update((d) => ({ ...d, stickers: [...d.stickers, item] }));
    setSelection({ type: "sticker", id: item.id });
    setNewText("");
  }

  return (
    <div className="flex flex-col gap-7">
      {selected && (
        <PanelSection
          title="Selected text"
          className="rounded-2xl border border-foreground/20 bg-muted/60 p-4"
          action={
            <Button size="sm" variant="ghost" className="h-9" onClick={() => setSelection(null)}>
              Done
            </Button>
          }
        >
          <label className="sr-only" htmlFor="sel-text">Text</label>
          <Input id="sel-text" value={selected.text ?? ""} maxLength={40} onChange={(e) => patchSticker({ text: e.target.value })} className="h-11" />
          <FontPicker value={selected.fontId ?? "modern"} onChange={(fontId) => patchSticker({ fontId })} />
          <Swatches label="Text color" value={selected.color ?? "#ffffff"} onChange={(color) => patchSticker({ color })} />
          <SliderRow label="Size" value={selected.scale * 100} min={5} max={60} onChange={(v) => patchSticker({ scale: v / 100 })} />
          <SliderRow label="Rotation" value={selected.rotation} min={-180} max={180} onChange={(rotation) => patchSticker({ rotation })} format={(v) => `${Math.round(v)}°`} />
          <Button
            variant="destructive"
            className="h-11"
            onClick={() => {
              update((d) => ({ ...d, stickers: d.stickers.filter((s) => s.id !== selected.id) }));
              setSelection(null);
            }}
          >
            <Trash2 aria-hidden="true" /> Remove text
          </Button>
        </PanelSection>
      )}

      <PanelSection title="Caption">
        <label className="sr-only" htmlFor="caption">Caption</label>
        <Input id="caption" value={design.caption.text} maxLength={60} placeholder="Write a caption" onChange={(e) => setCaption({ text: e.target.value })} className="h-11" />
        <FontPicker value={design.caption.fontId} onChange={(fontId) => setCaption({ fontId })} />
        <Swatches label="Caption color" value={design.caption.color} onChange={(color) => setCaption({ color })} />
        <SliderRow label="Size" value={design.caption.size} min={24} max={80} onChange={(size) => setCaption({ size })} />
        <ChoiceGrid
          label="Alignment"
          value={design.caption.align}
          onChange={(align) => setCaption({ align })}
          className="grid-cols-2"
          options={[
            { value: "left", label: <span className="inline-flex items-center gap-2"><AlignLeft aria-hidden="true" className="size-4" /> Left</span> },
            { value: "center", label: <span className="inline-flex items-center gap-2"><AlignCenter aria-hidden="true" className="size-4" /> Center</span> },
          ]}
        />
      </PanelSection>

      <PanelSection title="Date">
        <ToggleRow label="Show date" checked={design.date.show} onChange={(show) => setDate({ show })} />
        {design.date.show && (
          <>
            <ChoiceGrid label="Date format" value={design.date.format} options={DATE_FORMATS} onChange={(format) => setDate({ format })} className="grid-cols-2" />
            <Swatches label="Date color" value={design.date.color} onChange={(color) => setDate({ color })} />
          </>
        )}
      </PanelSection>

      <PanelSection title="Add text anywhere">
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            addText();
          }}
        >
          <label className="sr-only" htmlFor="new-text">New text</label>
          <Input id="new-text" value={newText} maxLength={40} placeholder="e.g. best night ever" onChange={(e) => setNewText(e.target.value)} className="h-11" />
          <Button type="submit" className="h-11 shrink-0" disabled={!newText.trim()}>
            <Plus aria-hidden="true" /> Add
          </Button>
        </form>
        <p className="text-xs text-muted-foreground">Drag text on the preview to place it. Use the round handle to resize and rotate.</p>
      </PanelSection>

      <PanelSection title="Footer">
        <ToggleRow label="QR code" hint="Links to this strip's digital copy after you save" checked={design.showQr} onChange={(showQr) => update((d) => ({ ...d, showQr }))} />
        <ToggleRow label="POTOBOT mark" checked={design.showBrand} onChange={(showBrand) => update((d) => ({ ...d, showBrand }))} />
      </PanelSection>
    </div>
  );
}

/* ---------------- Stickers ---------------- */
export function StickersPanel({ design, update, selection, setSelection }: PanelProps) {
  const [cat, setCat] = useState<StickerCategory>("Love");
  const selected = selection?.type === "sticker" ? design.stickers.find((s) => s.id === selection.id && s.kind === "sticker") : undefined;
  const patch = (p: Partial<StickerItem>) =>
    selected && update((d) => ({ ...d, stickers: d.stickers.map((s) => (s.id === selected.id ? { ...s, ...p } : s)) }));

  function add(stickerId: string) {
    const n = design.stickers.length;
    const item: StickerItem = {
      id: newId("stk"),
      kind: "sticker",
      stickerId,
      x: 0.3 + ((n * 0.17) % 0.4),
      y: 0.2 + ((n * 0.13) % 0.5),
      scale: 0.22,
      rotation: ((n % 5) - 2) * 6,
    };
    update((d) => ({ ...d, stickers: [...d.stickers, item] }));
    setSelection({ type: "sticker", id: item.id });
  }

  return (
    <div className="flex flex-col gap-6">
      {selected && (
        <PanelSection
          title="Selected sticker"
          className="rounded-2xl border border-foreground/20 bg-muted/60 p-4"
          action={
            <Button size="sm" variant="ghost" className="h-9" onClick={() => setSelection(null)}>
              Done
            </Button>
          }
        >
          <SliderRow label="Size" value={selected.scale * 100} min={4} max={100} onChange={(v) => patch({ scale: v / 100 })} />
          <SliderRow label="Rotation" value={selected.rotation} min={-180} max={180} onChange={(rotation) => patch({ rotation })} format={(v) => `${Math.round(v)}°`} />
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="h-11 flex-1"
              onClick={() => {
                const copy = { ...selected, id: newId("stk"), x: Math.min(0.95, selected.x + 0.06), y: Math.min(0.95, selected.y + 0.04) };
                update((d) => ({ ...d, stickers: [...d.stickers, copy] }));
                setSelection({ type: "sticker", id: copy.id });
              }}
            >
              <ImagePlus aria-hidden="true" /> Duplicate
            </Button>
            <Button
              variant="destructive"
              className="h-11 flex-1"
              onClick={() => {
                update((d) => ({ ...d, stickers: d.stickers.filter((s) => s.id !== selected.id) }));
                setSelection(null);
              }}
            >
              <Trash2 aria-hidden="true" /> Remove
            </Button>
          </div>
        </PanelSection>
      )}
      <div role="tablist" aria-label="Sticker categories" className="scrollbar-none -mx-1 flex gap-1.5 overflow-x-auto px-1">
        {STICKER_CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            role="tab"
            aria-selected={cat === c}
            onClick={() => setCat(c)}
            className={cn("h-10 shrink-0 rounded-full px-4 text-sm font-semibold", cat === c ? "bg-foreground text-background" : "bg-muted hover:bg-muted/70")}
          >
            {c}
          </button>
        ))}
      </div>
      <div role="tabpanel" aria-label={`${cat} stickers`} className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-4">
        {STICKERS.filter((s) => s.category === cat).map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => add(s.id)}
            className="grid aspect-square place-items-center rounded-xl bg-muted/60 p-2 transition-transform hover:scale-105 hover:bg-muted active:scale-95"
            aria-label={`Add ${s.name} sticker`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={stickerDataUrl(s.svg)} alt="" className="size-full" draggable={false} />
          </button>
        ))}
      </div>
      {design.stickers.length > 0 && (
        <Button
          variant="ghost"
          className="h-11 self-start"
          onClick={() => {
            update((d) => ({ ...d, stickers: d.stickers.filter((s) => s.kind !== "sticker") }));
            setSelection(null);
          }}
        >
          <Trash2 aria-hidden="true" /> Clear all stickers
        </Button>
      )}
    </div>
  );
}

/* ---------------- Adjust ---------------- */
export function AdjustPanel({ design, photos, update, selection, setSelection }: PanelProps) {
  const slot = selection?.type === "slot" ? selection.index : null;
  const adj = slot !== null ? (design.adjust[slot] ?? { zoom: 1, offsetX: 0, offsetY: 0 }) : null;
  const setAdj = (p: Partial<NonNullable<typeof adj>>) =>
    slot !== null && update((d) => ({ ...d, adjust: { ...d.adjust, [slot]: { ...(d.adjust[slot] ?? { zoom: 1, offsetX: 0, offsetY: 0 }), ...p } } }));
  const slotCount = design.slotPhotos.length;

  return (
    <div className="flex flex-col gap-7">
      <PanelSection title="Spacing">
        <SliderRow label="Outer margin" value={design.padding} min={10} max={80} onChange={(padding) => update((d) => ({ ...d, padding }))} />
        <SliderRow label="Gap between photos" value={design.gap} min={0} max={60} onChange={(gap) => update((d) => ({ ...d, gap }))} />
      </PanelSection>

      <PanelSection title="Photo position">
        <div role="radiogroup" aria-label="Choose a slot to adjust" className="flex flex-wrap gap-2">
          {Array.from({ length: slotCount }).map((_, i) => (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={slot === i}
              onClick={() => setSelection({ type: "slot", index: i })}
              className={cn("h-10 min-w-10 rounded-full px-3 font-mono text-sm font-semibold", slot === i ? "bg-foreground text-background" : "bg-muted hover:bg-muted/70")}
            >
              {i + 1}
            </button>
          ))}
        </div>
        {slot === null || !adj ? (
          <p className="text-sm text-muted-foreground">Tap a photo in the preview (or a number above) to zoom, move or swap it.</p>
        ) : (
          <div className="flex flex-col gap-5 rounded-2xl border border-border bg-muted/40 p-4">
            <SliderRow label="Zoom" value={adj.zoom} min={1} max={3} step={0.01} onChange={(zoom) => setAdj({ zoom })} format={(v) => `${v.toFixed(2)}×`} />
            <SliderRow label="Horizontal" value={adj.offsetX} min={-1} max={1} step={0.01} onChange={(offsetX) => setAdj({ offsetX })} format={(v) => `${Math.round(v * 100)}`} />
            <SliderRow label="Vertical" value={adj.offsetY} min={-1} max={1} step={0.01} onChange={(offsetY) => setAdj({ offsetY })} format={(v) => `${Math.round(v * 100)}`} />
            <div>
              <p className="mb-2 text-sm">Photo in slot {slot + 1}</p>
              <div role="radiogroup" aria-label={`Photo for slot ${slot + 1}`} className="grid grid-cols-4 gap-2">
                {photos.map((p, i) => (
                  <PhotoChoice
                    key={p.id}
                    photo={p}
                    index={i}
                    active={design.slotPhotos[slot] === i}
                    onPick={() => update((d) => ({ ...d, slotPhotos: d.slotPhotos.map((v, k) => (k === slot ? i : v)), adjust: { ...d.adjust, [slot]: { zoom: 1, offsetX: 0, offsetY: 0 } } }))}
                  />
                ))}
              </div>
            </div>
            <Button variant="outline" className="h-11" onClick={() => setAdj({ zoom: 1, offsetX: 0, offsetY: 0 })}>
              <RotateCcw aria-hidden="true" /> Reset position
            </Button>
          </div>
        )}
      </PanelSection>
    </div>
  );
}

function PhotoChoice({ photo, index, active, onPick }: { photo: PhotoSource; index: number; active: boolean; onPick: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    c.width = 120;
    c.height = 90;
    const ctx = c.getContext("2d")!;
    const r = Math.max(120 / photo.width, 90 / photo.height);
    const w = photo.width * r, h = photo.height * r;
    ctx.drawImage(photo.image, (120 - w) / 2, (90 - h) / 2, w, h);
  }, [photo]);
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      aria-label={`Photo ${index + 1}`}
      onClick={onPick}
      className={cn("overflow-hidden rounded-lg", active ? "ring-2 ring-foreground ring-offset-2 ring-offset-background" : "opacity-80 hover:opacity-100")}
    >
      <canvas ref={ref} className="aspect-[4/3] w-full bg-muted" />
    </button>
  );
}

"use client";

import { RotateCw, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { geometryFor, measureTextSticker, renderStrip } from "@/lib/render/render-strip";
import { getSticker } from "@/lib/render/stickers";
import type { Design, PhotoSource, QrSpec, StickerItem } from "@/lib/render/types";
import { cn } from "@/lib/utils";

export type Selection = { type: "slot"; index: number } | { type: "sticker"; id: string } | null;

type Props = {
  design: Design;
  photos: PhotoSource[];
  qr: QrSpec;
  date?: Date;
  selection: Selection;
  onSelect: (s: Selection) => void;
  /** live update during a gesture (no history entry) */
  onLiveChange: (fn: (d: Design) => Design) => void;
  /** call once when a gesture starts, to record undo history */
  onGestureStart: () => void;
  /** remove a sticker (with an Undo option) */
  onRemoveSticker?: (id: string) => void;
  interactive?: boolean;
  className?: string;
};

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export function StudioCanvas({
  design,
  photos,
  qr,
  date,
  selection,
  onSelect,
  onLiveChange,
  onGestureStart,
  onRemoveSticker,
  interactive = true,
  className,
}: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const geometry = useMemo(() => geometryFor(design), [design]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setBox({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fit = box.w && box.h ? Math.min(box.w / geometry.width, box.h / geometry.height) : 0;
  const cssW = geometry.width * fit;
  const cssH = geometry.height * fit;

  /* ---------- coalesced rendering ---------- */
  const latest = useRef({ design, photos, qr, date, fit });
  const busy = useRef(false);
  const dirty = useRef(false);
  useEffect(() => {
    latest.current = { design, photos, qr, date, fit };
    const canvas = canvasRef.current;
    if (!canvas || !fit) return;
    const draw = async () => {
      if (busy.current) {
        dirty.current = true;
        return;
      }
      busy.current = true;
      do {
        dirty.current = false;
        const l = latest.current;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const scale = l.fit * dpr;
        const g = geometryFor(l.design);
        const maxSlot = Math.max(...g.slots.map((s) => Math.max(s.w, s.h))) * scale;
        const photoMaxDim = clamp(Math.ceil((maxSlot * 1.15) / 128) * 128, 384, 1792);
        try {
          await renderStrip(canvas, { design: l.design, photos: l.photos, scale, qr: l.qr, date: l.date, photoMaxDim });
        } catch {
          /* keep last frame */
        }
      } while (dirty.current);
      busy.current = false;
    };
    const raf = requestAnimationFrame(() => void draw());
    return () => cancelAnimationFrame(raf);
  }, [design, photos, qr, date, fit]);

  /* ---------- gestures ---------- */
  const gesture = useRef<
    | { kind: "move"; id: string; startX: number; startY: number; x0: number; y0: number }
    | { kind: "transform"; id: string; cx: number; cy: number; d0: number; a0: number; s0: number; r0: number }
    | { kind: "pan"; index: number; startX: number; startY: number; ox: number; oy: number; zoom: number }
    | null
  >(null);

  function onStickerDown(e: React.PointerEvent, s: StickerItem) {
    if (!interactive) return;
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    onSelect({ type: "sticker", id: s.id });
    onGestureStart();
    gesture.current = { kind: "move", id: s.id, startX: e.clientX, startY: e.clientY, x0: s.x, y0: s.y };
  }

  function onHandleDown(e: React.PointerEvent, s: StickerItem) {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const rect = wrapRef.current!.querySelector("[data-stage]")!.getBoundingClientRect();
    const cx = rect.left + s.x * rect.width;
    const cy = rect.top + s.y * rect.height;
    onGestureStart();
    gesture.current = {
      kind: "transform",
      id: s.id,
      cx,
      cy,
      d0: Math.hypot(e.clientX - cx, e.clientY - cy) || 1,
      a0: Math.atan2(e.clientY - cy, e.clientX - cx),
      s0: s.scale,
      r0: s.rotation,
    };
  }

  function onSlotDown(e: React.PointerEvent, index: number) {
    if (!interactive) return;
    onSelect({ type: "slot", index });
    const adj = design.adjust[index] ?? { zoom: 1, offsetX: 0, offsetY: 0 };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    onGestureStart();
    gesture.current = { kind: "pan", index, startX: e.clientX, startY: e.clientY, ox: adj.offsetX, oy: adj.offsetY, zoom: adj.zoom };
  }

  function onMove(e: React.PointerEvent) {
    const g = gesture.current;
    if (!g || !cssW) return;
    if (g.kind === "move") {
      const nx = clamp(g.x0 + (e.clientX - g.startX) / cssW, 0, 1);
      const ny = clamp(g.y0 + (e.clientY - g.startY) / cssH, 0, 1);
      onLiveChange((d) => ({ ...d, stickers: d.stickers.map((s) => (s.id === g.id ? { ...s, x: nx, y: ny } : s)) }));
    } else if (g.kind === "transform") {
      const d = Math.hypot(e.clientX - g.cx, e.clientY - g.cy);
      const a = Math.atan2(e.clientY - g.cy, e.clientX - g.cx);
      const scale = clamp((g.s0 * d) / g.d0, 0.04, 1.2);
      let rotation = g.r0 + ((a - g.a0) * 180) / Math.PI;
      rotation = ((rotation + 540) % 360) - 180;
      if (Math.abs(rotation) < 4) rotation = 0; // snap upright
      onLiveChange((dd) => ({ ...dd, stickers: dd.stickers.map((s) => (s.id === g.id ? { ...s, scale, rotation } : s)) }));
    } else if (g.kind === "pan") {
      const slot = geometry.slots[g.index];
      if (!slot) return;
      // drag right → reveal left part of the photo (negative offset)
      const sens = 2 / Math.max(0.15, g.zoom - 0.85);
      const dx = ((e.clientX - g.startX) / (slot.w * fit)) * sens;
      const dy = ((e.clientY - g.startY) / (slot.h * fit)) * sens;
      const ox = clamp(g.ox - dx, -1, 1);
      const oy = clamp(g.oy - dy, -1, 1);
      onLiveChange((d) => ({ ...d, adjust: { ...d.adjust, [g.index]: { zoom: g.zoom, offsetX: ox, offsetY: oy } } }));
    }
  }

  function onUp() {
    gesture.current = null;
  }

  function removeSticker(id: string) {
    if (onRemoveSticker) return onRemoveSticker(id);
    onGestureStart();
    onLiveChange((d) => ({ ...d, stickers: d.stickers.filter((x) => x.id !== id) }));
    onSelect(null);
  }

  function onStickerKey(e: React.KeyboardEvent, s: StickerItem) {
    const step = e.shiftKey ? 0.05 : 0.01;
    let patch: Partial<StickerItem> | null = null;
    if (e.key === "ArrowLeft") patch = { x: clamp(s.x - step, 0, 1) };
    if (e.key === "ArrowRight") patch = { x: clamp(s.x + step, 0, 1) };
    if (e.key === "ArrowUp") patch = { y: clamp(s.y - step, 0, 1) };
    if (e.key === "ArrowDown") patch = { y: clamp(s.y + step, 0, 1) };
    if (e.key === "+" || e.key === "=") patch = { scale: clamp(s.scale * 1.08, 0.04, 1.2) };
    if (e.key === "-") patch = { scale: clamp(s.scale / 1.08, 0.04, 1.2) };
    if (e.key === "]") patch = { rotation: s.rotation + 5 };
    if (e.key === "[") patch = { rotation: s.rotation - 5 };
    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      removeSticker(s.id);
      return;
    }
    if (patch) {
      e.preventDefault();
      onGestureStart();
      onLiveChange((d) => ({ ...d, stickers: d.stickers.map((x) => (x.id === s.id ? { ...x, ...patch } : x)) }));
    }
  }

  return (
    <div ref={wrapRef} className={cn("relative grid size-full place-items-center", className)}>
      <div
        data-stage
        className="relative"
        style={{ width: cssW, height: cssH }}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onPointerDown={() => interactive && onSelect(null)}
      >
        <canvas
          ref={canvasRef}
          className="absolute inset-0 size-full rounded-[3px] shadow-[0_30px_60px_-25px_rgba(0,0,0,0.45),0_0_0_1px_rgba(0,0,0,0.04)]"
          role="img"
          aria-label="Photo strip preview"
        />
        {interactive && fit > 0 && (
          <div className="absolute inset-0" style={{ touchAction: "none" }}>
            {geometry.slots.map((s, i) => {
              const active = selection?.type === "slot" && selection.index === i;
              return (
                <button
                  key={i}
                  type="button"
                  aria-label={`Photo slot ${i + 1}${active ? ", selected. Drag to reposition" : ""}`}
                  aria-pressed={active}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onSlotDown(e, i);
                  }}
                  onClick={() => onSelect({ type: "slot", index: i })}
                  className={cn(
                    "absolute rounded-sm outline-none transition-shadow",
                    active ? "cursor-move shadow-[0_0_0_2px_var(--brand),0_0_0_5px_rgb(255_255_255/0.8)]" : "hover:shadow-[0_0_0_2px_rgb(18_18_18/0.35)] focus-visible:shadow-[0_0_0_2px_var(--ring)]",
                  )}
                  style={{ left: s.x * fit, top: s.y * fit, width: s.w * fit, height: s.h * fit }}
                />
              );
            })}
            {design.stickers.map((s) => {
              const W = geometry.width;
              const dims =
                s.kind === "text" ? measureTextSticker(s, W) : { w: s.scale * W, h: s.scale * W };
              const w = dims.w * fit;
              const h = dims.h * fit;
              const active = selection?.type === "sticker" && selection.id === s.id;
              const name = s.kind === "text" ? `Text “${s.text}”` : `${getSticker(s.stickerId ?? "")?.name ?? "Sticker"} sticker`;
              return (
                <div
                  key={s.id}
                  className="absolute"
                  style={{
                    left: s.x * cssW - w / 2,
                    top: s.y * cssH - h / 2,
                    width: w,
                    height: h,
                    transform: `rotate(${s.rotation}deg)`,
                  }}
                >
                  <button
                    type="button"
                    aria-label={`${name}${active ? ", selected. Use arrow keys to move, plus and minus to resize, brackets to rotate, Delete to remove" : ""}`}
                    aria-pressed={active}
                    onPointerDown={(e) => onStickerDown(e, s)}
                    onKeyDown={(e) => onStickerKey(e, s)}
                    onFocus={() => onSelect({ type: "sticker", id: s.id })}
                    className={cn(
                      "absolute inset-0 cursor-grab rounded-md outline-none active:cursor-grabbing",
                      active ? "border-2 border-dashed border-white shadow-[0_0_0_1.5px_rgb(18_18_18/0.7)]" : "focus-visible:border-2 focus-visible:border-dashed focus-visible:border-white",
                    )}
                  />
                  {active && (
                    <>
                      <button
                        type="button"
                        aria-label="Resize and rotate"
                        onPointerDown={(e) => onHandleDown(e, s)}
                        className="absolute -bottom-4 -right-4 grid size-8 cursor-nwse-resize place-items-center rounded-full bg-white text-black shadow-md ring-1 ring-black/15"
                      >
                        <RotateCw aria-hidden="true" className="size-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Delete sticker"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => removeSticker(s.id)}
                        className="absolute -right-4 -top-4 grid size-8 place-items-center rounded-full bg-brand text-white shadow-md"
                      >
                        <Trash2 aria-hidden="true" className="size-4" />
                      </button>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

import { FRAME_DATA } from "./frames.generated";

export type Slot = { x: number; y: number; w: number; h: number };

export type Frame = {
  id: string;
  /** photos the frame holds */
  count: number;
  name: string;
  detail: string;
  /** full-size frame (transparent where photos go) */
  src: string;
  thumb: string;
  width: number;
  height: number;
  /** photo spots in frame pixels, in reading order */
  slots: Slot[];
};

const DETAILS: Record<number, string> = {
  1: "One big shot",
  2: "Two-shot strip",
  3: "Three-shot strip",
  4: "Four-shot grid",
};

export const FRAMES: Frame[] = FRAME_DATA.map((f) => ({
  id: f.id,
  count: f.count,
  name: `${f.count} Photo${f.count > 1 ? "s" : ""}`,
  detail: DETAILS[f.count] ?? `${f.count} shots`,
  src: `/frames/${f.id}.webp`,
  thumb: `/frames/${f.id}-thumb.webp`,
  width: f.width,
  height: f.height,
  slots: f.slots.map((s) => ({ ...s })),
}));

export function getFrame(id: string | null | undefined): Frame | null {
  return FRAMES.find((f) => f.id === id) ?? null;
}

/** Takes people can choose: at least 2, never fewer than the frame's photos, at most 6. */
export const MAX_TAKES = 6;
export const minTakes = (frame: Frame) => Math.max(2, frame.count);
/** One spare take by default, so there's a choice without a long wait. */
export const defaultTakes = (frame: Frame) => Math.min(MAX_TAKES, Math.max(minTakes(frame), frame.count + 1));

/** Groups nearby values (slot edges that line up) and returns each value's group index. */
function clusterIndex(values: number[], tolerance: number) {
  const starts: number[] = [];
  for (const v of [...values].sort((a, b) => a - b)) if (!starts.length || v - starts[starts.length - 1] > tolerance) starts.push(v);
  return values.map((v) => starts.filter((s) => s <= v + tolerance).length - 1);
}

/**
 * The frame's photo arrangement as a simple grid (rows × columns), without the artwork:
 * 1 → 1×1, 2 → 2 rows, 3 → 3 rows, 4 → 2×2. Cells come in slot order.
 */
export function slotGrid(frame: Frame) {
  const tolerance = frame.width * 0.08;
  const cols = clusterIndex(frame.slots.map((s) => s.x), tolerance);
  const rows = clusterIndex(frame.slots.map((s) => s.y), tolerance);
  return {
    cols: Math.max(...cols) + 1,
    rows: Math.max(...rows) + 1,
    cells: frame.slots.map((_, i) => ({ col: cols[i] + 1, row: rows[i] + 1 })),
  };
}

/** Percent box of a slot inside its frame, for CSS layouts. */
export function slotStyle(frame: Frame, slot: Slot) {
  return {
    left: `${(slot.x / frame.width) * 100}%`,
    top: `${(slot.y / frame.height) * 100}%`,
    width: `${(slot.w / frame.width) * 100}%`,
    height: `${(slot.h / frame.height) * 100}%`,
  };
}

import type { Rect } from "./types";

/**
 * Layouts are measured in "design units": 1 unit = 1px at 300 dpi.
 * A classic 2-inch strip is 600 units wide.
 */
export type LayoutDef = {
  id: string;
  name: string;
  count: number;
  group: "Strips" | "Grids" | "Feature";
  width: number;
  cols: number;
  rows: number;
  /** cell width / height */
  aspect: number;
  footer: number;
  kind: "grid" | "feature";
  /** for feature layouts: aspect of the hero cell */
  heroAspect?: number;
  printLabel: string;
};

export const LAYOUTS: LayoutDef[] = [
  { id: "polaroid", name: "Polaroid", count: 1, group: "Feature", width: 1050, cols: 1, rows: 1, aspect: 1, footer: 300, kind: "grid", printLabel: "3.5 × 4.2 in" },
  { id: "single", name: "Portrait", count: 1, group: "Feature", width: 1200, cols: 1, rows: 1, aspect: 3 / 4, footer: 270, kind: "grid", printLabel: "4 × 6 in" },
  { id: "strip-2", name: "Duo strip", count: 2, group: "Strips", width: 600, cols: 1, rows: 2, aspect: 4 / 3, footer: 250, kind: "grid", printLabel: "2 × 3.6 in" },
  { id: "strip-3", name: "Trio strip", count: 3, group: "Strips", width: 600, cols: 1, rows: 3, aspect: 4 / 3, footer: 250, kind: "grid", printLabel: "2 × 5 in" },
  { id: "strip-4", name: "Classic 1×4", count: 4, group: "Strips", width: 600, cols: 1, rows: 4, aspect: 4 / 3, footer: 260, kind: "grid", printLabel: "2 × 6 in" },
  { id: "grid-2x2", name: "Grid 2×2", count: 4, group: "Grids", width: 1200, cols: 2, rows: 2, aspect: 3 / 4, footer: 270, kind: "grid", printLabel: "4 × 6 in" },
  { id: "film-4", name: "Filmstrip 4×1", count: 4, group: "Strips", width: 2400, cols: 4, rows: 1, aspect: 4 / 3, footer: 250, kind: "grid", printLabel: "8 × 2.6 in" },
  { id: "feature-4", name: "Hero + 3", count: 4, group: "Feature", width: 1200, cols: 3, rows: 1, aspect: 1, heroAspect: 4 / 3, footer: 270, kind: "feature", printLabel: "4 × 6 in" },
  { id: "strip-5", name: "Long strip", count: 5, group: "Strips", width: 600, cols: 1, rows: 5, aspect: 4 / 3, footer: 260, kind: "grid", printLabel: "2 × 7.4 in" },
  { id: "feature-5", name: "Hero + 4", count: 5, group: "Feature", width: 1200, cols: 2, rows: 2, aspect: 4 / 3, heroAspect: 4 / 3, footer: 270, kind: "feature", printLabel: "4 × 8 in" },
  { id: "grid-2x3", name: "Grid 2×3", count: 6, group: "Grids", width: 1200, cols: 2, rows: 3, aspect: 1, footer: 270, kind: "grid", printLabel: "4 × 6.5 in" },
  { id: "grid-3x2", name: "Wide 3×2", count: 6, group: "Grids", width: 1800, cols: 3, rows: 2, aspect: 1, footer: 260, kind: "grid", printLabel: "6 × 4.5 in" },
  { id: "feature-7", name: "Hero + 6", count: 7, group: "Feature", width: 1200, cols: 3, rows: 2, aspect: 1, heroAspect: 16 / 10, footer: 270, kind: "feature", printLabel: "4 × 6.6 in" },
  { id: "grid-2x4", name: "Grid 2×4", count: 8, group: "Grids", width: 1200, cols: 2, rows: 4, aspect: 4 / 3, footer: 270, kind: "grid", printLabel: "4 × 6.8 in" },
  { id: "grid-4x2", name: "Wide 4×2", count: 8, group: "Grids", width: 2200, cols: 4, rows: 2, aspect: 3 / 4, footer: 260, kind: "grid", printLabel: "7.3 × 5.5 in" },
];

export const DEFAULT_LAYOUT_FOR_COUNT: Record<number, string> = {
  1: "polaroid",
  2: "strip-2",
  3: "strip-3",
  4: "strip-4",
  5: "feature-5",
  6: "grid-2x3",
  7: "feature-7",
  8: "grid-2x4",
};

export function getLayout(id: string): LayoutDef {
  return LAYOUTS.find((l) => l.id === id) ?? LAYOUTS[4];
}

/** Typical shape (width / height) of a layout's photo slots. */
export function slotShape(def: LayoutDef) {
  const cells = def.kind === "feature" ? def.count - 1 : def.count;
  const hero = def.kind === "feature" ? Math.log(def.heroAspect ?? 4 / 3) : 0;
  return Math.exp((Math.log(def.aspect) * cells + hero) / def.count);
}

/** Overall shape (width / height) of a set of photos, or null when there are none. */
export function photoShape(photos: { width: number; height: number }[]): number | null {
  const sized = photos.filter((p) => p.width > 0 && p.height > 0);
  if (!sized.length) return null;
  return Math.exp(sized.reduce((sum, p) => sum + Math.log(p.width / p.height), 0) / sized.length);
}

/**
 * The strip layout to start with: the one picked in setup if it fits the photo count;
 * otherwise ("Auto") the layout whose slots best match the photos' shape, so photos taken
 * with the phone upright get tall slots and sideways photos get wide ones.
 */
export function boothLayoutId(photoCount: number, picked: string | null | undefined, photoAspect?: number | null): string {
  const n = Math.min(8, Math.max(1, photoCount));
  const def = picked ? LAYOUTS.find((l) => l.id === picked) : undefined;
  if (def && def.count === n) return def.id;
  let best = getLayout(DEFAULT_LAYOUT_FOR_COUNT[n]);
  if (!photoAspect) return best.id;
  const off = (l: LayoutDef) => Math.abs(Math.log(slotShape(l)) - Math.log(photoAspect));
  for (const l of LAYOUTS) if (l.count === n && off(l) < off(best) - 0.01) best = l;
  return best.id;
}

export function layoutsForCount(photoCount: number) {
  return LAYOUTS.filter((l) => l.count <= photoCount);
}

export type LayoutGeometry = {
  width: number;
  height: number;
  slots: Rect[];
  footer: Rect;
  /** multiplier so padding, text and borders scale with the layout size */
  unit: number;
};

export function computeLayout(def: LayoutDef, padding: number, gap: number): LayoutGeometry {
  const unit = Math.min(2, Math.max(1, def.width / 600));
  const pad = padding * unit;
  const g = gap * unit;
  const innerW = def.width - pad * 2;
  const slots: Rect[] = [];
  let y = pad;

  if (def.kind === "feature") {
    const heroH = innerW / (def.heroAspect ?? 4 / 3);
    slots.push({ x: pad, y, w: innerW, h: heroH });
    y += heroH + g;
  }

  const cellW = (innerW - g * (def.cols - 1)) / def.cols;
  const cellH = cellW / def.aspect;
  for (let r = 0; r < def.rows; r++) {
    for (let c = 0; c < def.cols; c++) {
      slots.push({ x: pad + c * (cellW + g), y: y + r * (cellH + g), w: cellW, h: cellH });
    }
  }
  y += def.rows * cellH + (def.rows - 1) * g;

  const footerGap = Math.max(pad * 0.5, 12 * unit);
  const footer: Rect = { x: pad, y: y + footerGap, w: innerW, h: def.footer };
  const height = Math.round(footer.y + footer.h + Math.max(pad * 0.5, 12 * unit));

  return { width: def.width, height, slots: slots.slice(0, def.count), footer, unit };
}

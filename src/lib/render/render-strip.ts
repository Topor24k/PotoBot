import { canvasFont, ensureStripFonts, STRIP_FONTS, type StripFontId } from "@/lib/fonts";
import { drawQr } from "@/lib/qr";
import { drawDecor, drawPattern, roundRect } from "./decor";
import { getFilter, getFilteredPhoto, getGrainTile } from "./filters";
import { computeLayout, getLayout, type LayoutGeometry } from "./layouts";
import { loadStickerImage } from "./stickers";
import type { DateFormat, Design, PhotoAdjust, PhotoSource, QrSpec, Rect, StickerItem } from "./types";

export type RenderOptions = {
  design: Design;
  photos: PhotoSource[];
  /** pixels per design unit */
  scale: number;
  qr: QrSpec;
  date?: Date;
  /** longest side used for filtered photos; Infinity = full resolution */
  photoMaxDim?: number;
  /**
   * "overlay": only what sits on top of the photos (decorations and stickers), clipped to
   * the photo slots, on a transparent canvas. Used to lay Memory Replay video under it.
   */
  layers?: "all" | "overlay";
};

export function geometryFor(design: Design): LayoutGeometry {
  return computeLayout(getLayout(design.layoutId), design.padding, design.gap);
}

export function formatStripDate(d: Date, format: DateFormat) {
  const pad = (n: number) => String(n).padStart(2, "0");
  switch (format) {
    case "long":
      return d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
    case "short":
      return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    case "numeric":
      return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`;
    case "dots":
    default:
      return `${pad(d.getDate())} · ${pad(d.getMonth() + 1)} · ${String(d.getFullYear()).slice(2)}`;
  }
}

/** The source rectangle that fills `box` like object-fit: cover, with the user's zoom & position. */
export function coverCrop(iw: number, ih: number, box: { w: number; h: number }, adj?: PhotoAdjust) {
  const zoom = Math.max(1, adj?.zoom ?? 1);
  const boxRatio = box.w / box.h;
  let sw: number, sh: number;
  if (iw / ih > boxRatio) {
    sh = ih / zoom;
    sw = sh * boxRatio;
  } else {
    sw = iw / zoom;
    sh = sw / boxRatio;
  }
  const maxX = (iw - sw) / 2;
  const maxY = (ih - sh) / 2;
  const sx = maxX + (adj?.offsetX ?? 0) * maxX;
  const sy = maxY + (adj?.offsetY ?? 0) * maxY;
  return { sx, sy, sw, sh };
}

function isLight(hex: string) {
  const h = hex.replace("#", "");
  if (h.length < 6) return true;
  const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b > 160;
}

function fitLines(ctx: CanvasRenderingContext2D, text: string, fontId: StripFontId, size: number, maxW: number) {
  // shrink up to 35%, then wrap into at most 2 lines
  let px = size;
  ctx.font = canvasFont(fontId, px);
  while (ctx.measureText(text).width > maxW && px > size * 0.65) {
    px -= size * 0.05;
    ctx.font = canvasFont(fontId, px);
  }
  if (ctx.measureText(text).width <= maxW) return { lines: [text], px };
  const words = text.split(/\s+/);
  const lines: string[] = [""];
  for (const w of words) {
    const test = lines[lines.length - 1] ? `${lines[lines.length - 1]} ${w}` : w;
    if (ctx.measureText(test).width > maxW && lines[lines.length - 1]) lines.push(w);
    else lines[lines.length - 1] = test;
  }
  if (lines.length > 2) {
    lines.length = 2;
    lines[1] = `${lines[1].replace(/.{0,2}$/, "")}…`;
  }
  return { lines, px };
}

export function textStickerFontSize(s: StickerItem, W: number) {
  return s.scale * W * 0.5;
}

/** Draws the full photo strip. Returns the geometry in design units. */
export async function renderStrip(canvas: HTMLCanvasElement, opts: RenderOptions): Promise<LayoutGeometry> {
  const { design, photos, scale, qr } = opts;
  const g = geometryFor(design);
  const { width: W, height: H, unit } = g;

  const fontIds: StripFontId[] = [design.caption.fontId, "modern"];
  design.stickers.forEach((s) => s.kind === "text" && s.fontId && fontIds.push(s.fontId));
  const [, stickerImages] = await Promise.all([
    ensureStripFonts(fontIds),
    Promise.all(
      design.stickers.map((s) =>
        s.kind === "sticker" && s.stickerId ? (loadStickerImage(s.stickerId)?.catch(() => null) ?? null) : null,
      ),
    ),
  ]);

  const pxW = Math.max(1, Math.round(W * scale));
  const pxH = Math.max(1, Math.round(H * scale));
  if (canvas.width !== pxW) canvas.width = pxW;
  if (canvas.height !== pxH) canvas.height = pxH;
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, pxW, pxH);
  ctx.setTransform(pxW / W, 0, 0, pxH / H, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  if (opts.layers === "overlay") {
    ctx.save();
    ctx.beginPath();
    photoRects(design, g).forEach((r) => ctx.rect(r.x, r.y, r.w, r.h));
    ctx.clip();
    drawDecor(ctx, design.decor, design.decorColor, g, "over");
    drawStickers(ctx, design, W, H, stickerImages);
    ctx.restore();
    return g;
  }

  /* ---------- background ---------- */
  const bg = design.background;
  if (bg.gradient) {
    const grad = ctx.createLinearGradient(0, 0, W * 0.4, H);
    grad.addColorStop(0, bg.color);
    grad.addColorStop(1, bg.color2);
    ctx.fillStyle = grad;
  } else ctx.fillStyle = bg.color;
  ctx.fillRect(0, 0, W, H);
  drawPattern(ctx, bg.pattern, bg.patternColor, W, H, unit);
  drawDecor(ctx, design.decor, design.decorColor, g, "under");

  /* ---------- photos ---------- */
  const filter = getFilter(design.filterId);
  const maxDim = opts.photoMaxDim ?? Infinity;
  const bw = design.frame.borderWidth * unit;
  const radius = design.frame.radius * unit;

  g.slots.forEach((slot, i) => {
    const photo = photos[design.slotPhotos[i] ?? i];
    if (design.frame.shadow || bw > 0) {
      ctx.save();
      if (design.frame.shadow) {
        ctx.shadowColor = "rgba(0,0,0,0.22)";
        ctx.shadowBlur = 14 * unit;
        ctx.shadowOffsetY = 5 * unit;
      }
      ctx.fillStyle = bw > 0 ? design.frame.borderColor : "#000";
      roundRect(ctx, slot.x, slot.y, slot.w, slot.h, radius);
      ctx.fill();
      ctx.restore();
    }
    const inner: Rect = { x: slot.x + bw, y: slot.y + bw, w: slot.w - bw * 2, h: slot.h - bw * 2 };
    const innerR = Math.max(0, radius - bw * 0.6);

    ctx.save();
    roundRect(ctx, inner.x, inner.y, inner.w, inner.h, innerR);
    ctx.clip();
    if (!photo) {
      ctx.fillStyle = isLight(bg.color) ? "#e6e2da" : "#2a2a2e";
      ctx.fillRect(inner.x, inner.y, inner.w, inner.h);
      ctx.fillStyle = isLight(bg.color) ? "#a8a39a" : "#5d5d63";
      ctx.font = canvasFont("modern", Math.min(inner.w, inner.h) * 0.22);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(i + 1), inner.x + inner.w / 2, inner.y + inner.h / 2);
    } else {
      const f = getFilteredPhoto(photo, design.filterId, maxDim);
      const crop = coverCrop(f.width, f.height, inner, design.adjust[i]);
      ctx.drawImage(f.image, crop.sx, crop.sy, crop.sw, crop.sh, inner.x, inner.y, inner.w, inner.h);

      if (filter.grain) {
        ctx.globalAlpha = filter.grain * 0.5;
        ctx.globalCompositeOperation = "overlay";
        const tile = getGrainTile();
        const pattern = ctx.createPattern(tile, "repeat");
        if (pattern) {
          const m = new DOMMatrix().scale(0.6 * unit);
          pattern.setTransform(m);
          ctx.fillStyle = pattern;
          ctx.fillRect(inner.x, inner.y, inner.w, inner.h);
        }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = "source-over";
      }
      if (filter.vignette) {
        const cx = inner.x + inner.w / 2, cy = inner.y + inner.h / 2;
        const rad = Math.hypot(inner.w, inner.h) / 2;
        const v = ctx.createRadialGradient(cx, cy, rad * 0.45, cx, cy, rad);
        v.addColorStop(0, "rgba(0,0,0,0)");
        v.addColorStop(1, `rgba(0,0,0,${filter.vignette})`);
        ctx.fillStyle = v;
        ctx.fillRect(inner.x, inner.y, inner.w, inner.h);
      }
    }
    ctx.restore();
  });

  drawDecor(ctx, design.decor, design.decorColor, g, "over");

  /* ---------- footer: caption, date, QR, brand ---------- */
  const f = g.footer;
  const showQr = design.showQr && qr !== null;
  const qrTile = showQr ? Math.min(f.h * 0.92, f.w * 0.42) : 0;
  const qrGap = showQr ? 18 * unit : 0;
  const textBox: Rect = { x: f.x, y: f.y, w: f.w - qrTile - qrGap, h: f.h };

  if (showQr && qr) {
    const qx = f.x + f.w - qrTile;
    const qy = f.y + (f.h - qrTile) / 2;
    ctx.save();
    ctx.fillStyle = design.qrLight;
    roundRect(ctx, qx, qy, qrTile, qrTile, 10 * unit);
    ctx.fill();
    if (qr.kind === "url") {
      const inset = qrTile * 0.06;
      drawQr(ctx, qr.url, qx + inset, qy + inset, qrTile - inset * 2, design.qrDark, design.qrLight, 1);
    } else {
      ctx.setLineDash([6 * unit, 5 * unit]);
      ctx.lineWidth = 2 * unit;
      ctx.strokeStyle = design.qrDark;
      ctx.globalAlpha = 0.5;
      roundRect(ctx, qx + qrTile * 0.1, qy + qrTile * 0.1, qrTile * 0.8, qrTile * 0.8, 8 * unit);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = design.qrDark;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = canvasFont("modern", qrTile * 0.2);
      ctx.fillText("QR", qx + qrTile / 2, qy + qrTile * 0.46);
      ctx.font = `600 ${qrTile * 0.075}px system-ui, sans-serif`;
      ctx.fillText("added on save", qx + qrTile / 2, qy + qrTile * 0.66);
    }
    ctx.restore();
  }

  const date = opts.date ?? new Date();
  const captionText = design.caption.text.trim();
  const dateText = design.date.show ? formatStripDate(date, design.date.format) : "";
  const centered = design.caption.align === "center";
  const tx = centered ? textBox.x + textBox.w / 2 : textBox.x + 4 * unit;
  ctx.textAlign = centered ? "center" : "left";
  ctx.textBaseline = "alphabetic";

  const capSize = design.caption.size * unit;
  const dateSize = 20 * unit;
  const brandSize = 13 * unit;
  const fit = captionText ? fitLines(ctx, captionText, design.caption.fontId, capSize, textBox.w - 8 * unit) : null;
  const lineH = (fit?.px ?? 0) * 1.12;
  const blockH = (fit ? lineH * fit.lines.length : 0) + (dateText ? dateSize * 1.6 : 0) + (design.showBrand ? brandSize * 2.2 : 0);
  let cy = f.y + (f.h - blockH) / 2;

  if (fit) {
    ctx.fillStyle = design.caption.color;
    ctx.font = canvasFont(design.caption.fontId, fit.px);
    fit.lines.forEach((ln) => {
      cy += lineH;
      ctx.fillText(ln, tx, cy - lineH * 0.18);
    });
  }
  if (dateText) {
    cy += dateSize * 1.6;
    ctx.fillStyle = design.date.color;
    ctx.font = `500 ${dateSize}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
    ctx.fillText(dateText, tx, cy - dateSize * 0.25);
  }
  if (design.showBrand) {
    cy += brandSize * 2.2;
    ctx.fillStyle = design.date.color;
    ctx.globalAlpha = 0.75;
    ctx.font = `800 ${brandSize}px ${STRIP_FONTS.modern.family}`;
    const spaced = "P O T O B O T";
    ctx.fillText(spaced, tx, cy - brandSize * 0.2);
    ctx.globalAlpha = 1;
  }

  drawStickers(ctx, design, W, H, stickerImages);

  return g;
}

/** Inner photo rectangles (inside the frame border), in design units. */
export function photoRects(design: Design, g: LayoutGeometry = geometryFor(design)): (Rect & { radius: number })[] {
  const bw = design.frame.borderWidth * g.unit;
  const radius = design.frame.radius * g.unit;
  return g.slots.map((slot) => ({
    x: slot.x + bw,
    y: slot.y + bw,
    w: slot.w - bw * 2,
    h: slot.h - bw * 2,
    radius: Math.max(0, radius - bw * 0.6),
  }));
}

function drawStickers(
  ctx: CanvasRenderingContext2D,
  design: Design,
  W: number,
  H: number,
  stickerImages: (HTMLImageElement | ImageBitmap | null)[],
) {
  design.stickers.forEach((s, i) => {
    ctx.save();
    ctx.translate(s.x * W, s.y * H);
    ctx.rotate((s.rotation * Math.PI) / 180);
    if (s.kind === "sticker") {
      const img = stickerImages[i];
      if (img) {
        const size = s.scale * W;
        ctx.shadowColor = "rgba(0,0,0,0.18)";
        ctx.shadowBlur = size * 0.05;
        ctx.shadowOffsetY = size * 0.02;
        ctx.drawImage(img, -size / 2, -size / 2, size, size);
      }
    } else if (s.text) {
      const px = textStickerFontSize(s, W);
      const fontId = s.fontId ?? "modern";
      ctx.font = canvasFont(fontId, px);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const color = s.color ?? "#ffffff";
      ctx.lineJoin = "round";
      ctx.lineWidth = px * 0.16;
      ctx.strokeStyle = isLight(color) ? "rgba(18,18,18,0.85)" : "rgba(255,255,255,0.95)";
      ctx.strokeText(s.text, 0, 0);
      ctx.fillStyle = color;
      ctx.fillText(s.text, 0, 0);
    }
    ctx.restore();
  });

}

/** Measure a text sticker's box in design units (for selection handles). */
export function measureTextSticker(s: StickerItem, W: number) {
  if (typeof document === "undefined") return { w: 100, h: 40 };
  const c = document.createElement("canvas").getContext("2d")!;
  const px = textStickerFontSize(s, W);
  c.font = canvasFont(s.fontId ?? "modern", px);
  const w = c.measureText(s.text ?? "").width + px * 0.3;
  return { w, h: px * 1.25 };
}

export type ExportQuality = "standard" | "high" | "ultra";
export const QUALITY_SCALE: Record<ExportQuality, number> = { standard: 1, high: 2, ultra: 3 };

function maxCanvasPixels() {
  if (typeof navigator === "undefined") return 16_000_000;
  const ua = navigator.userAgent;
  const iOS = /iPad|iPhone|iPod/.test(ua) || (ua.includes("Mac") && "ontouchend" in document);
  return iOS ? 16_000_000 : 36_000_000;
}

export function exportScale(design: Design, quality: ExportQuality) {
  const g = geometryFor(design);
  const wanted = QUALITY_SCALE[quality];
  const limit = Math.sqrt(maxCanvasPixels() / (g.width * g.height));
  const scale = Math.min(wanted, limit);
  return { scale, width: Math.round(g.width * scale), height: Math.round(g.height * scale) };
}

export async function renderToBlob(
  opts: Omit<RenderOptions, "scale" | "photoMaxDim"> & { quality: ExportQuality; format: "png" | "jpeg"; jpegQuality?: number },
): Promise<{ blob: Blob; width: number; height: number }> {
  const { scale } = exportScale(opts.design, opts.quality);
  const canvas = document.createElement("canvas");
  await renderStrip(canvas, { ...opts, scale, photoMaxDim: Infinity });
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Could not encode image"))),
      opts.format === "png" ? "image/png" : "image/jpeg",
      opts.format === "jpeg" ? (opts.jpegQuality ?? 0.95) : undefined,
    ),
  );
  const out = { blob, width: canvas.width, height: canvas.height };
  canvas.width = canvas.height = 0; // free memory (iOS)
  return out;
}

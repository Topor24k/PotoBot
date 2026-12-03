"use client";

/**
 * "Live strip": Memory Replay clips playing inside the strip's own layout.
 * Every clip is lined up so all of them reach their shutter moment together;
 * then a flash, and the finished photo strip holds for a moment.
 */

import { baseMime, extForMime, pickRecorderMime } from "@/lib/media";
import { applyMatrix, getFilter, getGrainTile } from "./filters";
import { coverCrop, geometryFor, photoRects, renderStrip } from "./render-strip";
import type { Design, PhotoAdjust, Rect } from "./types";

export type LiveClip = { url: string; shot: number; durationMs: number; captureOffsetMs: number };
export type LiveSlot = { index: number; rect: Rect & { radius: number }; clip: LiveClip; adjust?: PhotoAdjust };

export const FLASH_MS = 450;
export const HOLD_MS = 2200;

/** Slots that have a clip for the photo shown in them. */
export function liveSlots(design: Design, clips: LiveClip[]): LiveSlot[] {
  return photoRects(design).flatMap((rect, i) => {
    const clip = clips.find((c) => c.shot === (design.slotPhotos[i] ?? i));
    return clip ? [{ index: i, rect, clip, adjust: design.adjust[i] }] : [];
  });
}

/** ms on the shared timeline when every clip hits its shutter moment. */
export function captureMoment(slots: LiveSlot[]) {
  return Math.max(0, ...slots.map((s) => s.clip.captureOffsetMs));
}

export function clipStart(slot: LiveSlot, capture: number) {
  return capture - slot.clip.captureOffsetMs;
}

/** Filter as SVG feColorMatrix values (offsets scaled from 0..255 to 0..1), or null for none. */
export function svgFilterValues(filterId: string): string | null {
  const m = getFilter(filterId).matrix;
  if (!m) return null;
  return m.map((v, i) => (i % 5 === 4 ? v / 255 : v)).join(" ");
}

export const svgFilterId = (filterId: string) => `potobot-live-${filterId}`;

/** Adds the SVG filter used by CSS and canvas, once per page. */
export function ensureSvgFilter(filterId: string): string | null {
  const values = svgFilterValues(filterId);
  if (!values || typeof document === "undefined") return null;
  const id = svgFilterId(filterId);
  if (document.getElementById(id)) return id;
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("width", "0");
  svg.setAttribute("height", "0");
  svg.setAttribute("aria-hidden", "true");
  svg.style.position = "absolute";
  const filter = document.createElementNS(ns, "filter");
  filter.id = id;
  filter.setAttribute("color-interpolation-filters", "sRGB");
  const fe = document.createElementNS(ns, "feColorMatrix");
  fe.setAttribute("type", "matrix");
  fe.setAttribute("values", values);
  filter.appendChild(fe);
  svg.appendChild(filter);
  document.body.appendChild(svg);
  return id;
}

/** Renders decorations and stickers that sit on top of the photos (transparent elsewhere). */
export async function renderLiveOverlay(design: Design, widthPx: number): Promise<HTMLCanvasElement> {
  const canvas = document.createElement("canvas");
  const g = geometryFor(design);
  await renderStrip(canvas, { design, photos: [], scale: widthPx / g.width, qr: null, layers: "overlay" });
  return canvas;
}

const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);

function loadVideo(url: string, host: HTMLElement): Promise<HTMLVideoElement> {
  return new Promise((resolve, reject) => {
    const v = document.createElement("video");
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    v.onloadeddata = () => resolve(v);
    v.onerror = () => reject(new Error("A replay clip couldn't be loaded."));
    v.src = url;
    host.appendChild(v);
  });
}

/**
 * Records the live strip into a video file (MP4 where the browser can, else WebM).
 * Runs in real time, about as long as the replay itself.
 */
export async function recordLiveStrip(opts: {
  stripUrl: string;
  design: Design;
  clips: LiveClip[];
  mirrored: boolean;
  onProgress?: (fraction: number) => void;
}): Promise<{ blob: Blob; ext: string }> {
  const { design, mirrored, onProgress } = opts;
  const mime = pickRecorderMime();
  if (mime === null || typeof HTMLCanvasElement.prototype.captureStream !== "function") {
    throw new Error("This browser can't make videos. Try Chrome, Edge or Safari.");
  }

  const g = geometryFor(design);
  const scale = Math.min(2, Math.max(0.5, 1600 / Math.max(g.width, g.height)));
  const W = even(g.width * scale);
  const H = even(g.height * scale);
  const kx = W / g.width;
  const ky = H / g.height;

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden";
  document.body.appendChild(host);
  const objectUrls: string[] = [];

  try {
    const slots = liveSlots(design, opts.clips);
    const [strip, overlay, videos] = await Promise.all([
      fetch(opts.stripUrl).then((r) => {
        if (!r.ok) throw new Error("The photo strip couldn't be loaded.");
        return r.blob();
      }).then((b) => createImageBitmap(b)),
      renderLiveOverlay(design, W),
      // Load clips as blobs so the canvas stays exportable (no cross-origin taint).
      Promise.all(
        slots.map(async (s) => {
          const res = await fetch(s.clip.url);
          if (!res.ok) throw new Error("A replay clip couldn't be loaded.");
          const url = URL.createObjectURL(await res.blob());
          objectUrls.push(url);
          return loadVideo(url, host);
        }),
      ),
    ]);

    const filter = getFilter(design.filterId);
    const svgId = ensureSvgFilter(design.filterId);
    const gpuFilter = Boolean(svgId) && typeof ctx.filter === "string";
    const temp = document.createElement("canvas");
    const tctx = temp.getContext("2d", { willReadFrequently: true })!;
    const grain = filter.grain ? ctx.createPattern(getGrainTile() as CanvasImageSource, "repeat") : null;

    const capture = captureMoment(slots);
    const total = capture + HOLD_MS;

    const drawVideo = (v: HTMLVideoElement, s: LiveSlot) => {
      if (!v.videoWidth) return;
      const x = s.rect.x * kx, y = s.rect.y * ky, w = s.rect.w * kx, h = s.rect.h * ky;
      const crop = coverCrop(v.videoWidth, v.videoHeight, s.rect, s.adjust);
      const sx = mirrored ? v.videoWidth - crop.sx - crop.sw : crop.sx;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, s.rect.radius * kx);
      ctx.clip();
      if (gpuFilter || !filter.matrix) {
        if (gpuFilter) ctx.filter = `url(#${svgId})`;
        if (mirrored) {
          ctx.translate(2 * x + w, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(v, sx, crop.sy, crop.sw, crop.sh, x, y, w, h);
      } else {
        // No canvas filters (older Safari): color-correct a smaller copy by hand.
        const tw = Math.max(1, Math.round(Math.min(w, 480)));
        const th = Math.max(1, Math.round((tw * h) / w));
        if (temp.width !== tw || temp.height !== th) {
          temp.width = tw;
          temp.height = th;
        }
        tctx.setTransform(1, 0, 0, 1, 0, 0);
        if (mirrored) tctx.setTransform(-1, 0, 0, 1, tw, 0);
        tctx.drawImage(v, sx, crop.sy, crop.sw, crop.sh, 0, 0, tw, th);
        const img = tctx.getImageData(0, 0, tw, th);
        applyMatrix(img.data, filter.matrix);
        tctx.putImageData(img, 0, 0);
        ctx.drawImage(temp, x, y, w, h);
      }
      ctx.filter = "none";
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (grain) {
        ctx.globalAlpha = (filter.grain ?? 0) * 0.5;
        ctx.globalCompositeOperation = "overlay";
        ctx.fillStyle = grain;
        ctx.fillRect(x, y, w, h);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = "source-over";
      }
      if (filter.vignette) {
        const cx = x + w / 2, cy = y + h / 2, rad = Math.hypot(w, h) / 2;
        const vg = ctx.createRadialGradient(cx, cy, rad * 0.45, cx, cy, rad);
        vg.addColorStop(0, "rgba(0,0,0,0)");
        vg.addColorStop(1, `rgba(0,0,0,${filter.vignette})`);
        ctx.fillStyle = vg;
        ctx.fillRect(x, y, w, h);
      }
      ctx.restore();
    };

    const drawFrame = (t: number) => {
      ctx.drawImage(strip, 0, 0, W, H);
      if (t < capture) {
        slots.forEach((s, i) => drawVideo(videos[i], s));
        ctx.drawImage(overlay, 0, 0, W, H);
      } else if (t < capture + FLASH_MS) {
        ctx.fillStyle = `rgba(255,255,255,${1 - (t - capture) / FLASH_MS})`;
        slots.forEach((s) => ctx.fillRect(s.rect.x * kx, s.rect.y * ky, s.rect.w * kx, s.rect.h * ky));
      }
    };

    const stream = canvas.captureStream(30);
    const rec = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: 8_000_000 });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const stopped = new Promise<void>((resolve) => (rec.onstop = () => resolve()));

    drawFrame(0);
    rec.start(250);
    const t0 = performance.now();
    await new Promise<void>((resolve) => {
      const tick = () => {
        const t = performance.now() - t0;
        slots.forEach((s, i) => {
          const v = videos[i];
          if (t >= capture) v.pause();
          else if (t >= clipStart(s, capture) && v.paused) void v.play().catch(() => undefined);
        });
        drawFrame(t);
        onProgress?.(Math.min(1, t / total));
        if (t >= total) resolve();
        else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    rec.stop();
    await stopped;
    stream.getTracks().forEach((tr) => tr.stop());
    strip.close();

    const type = baseMime(rec.mimeType || mime || "video/webm");
    return { blob: new Blob(chunks, { type }), ext: extForMime(type) };
  } finally {
    host.remove();
    objectUrls.forEach((u) => URL.revokeObjectURL(u));
    canvas.width = canvas.height = 0;
  }
}

import type { PhotoSource } from "./types";

const PALETTES: [string, string, string][] = [
  ["#ffd6a5", "#ff9f80", "#3d2c2e"],
  ["#cde7ff", "#8fb8ff", "#1e2a44"],
  ["#d8f3dc", "#95d5b2", "#1b4332"],
  ["#ffe5ec", "#ffb3c6", "#5c2a3a"],
  ["#fff1c1", "#ffd166", "#3d3020"],
  ["#e9d8fd", "#b794f4", "#2d1f4a"],
  ["#d0f4f7", "#7fd8e0", "#173f45"],
  ["#ffe8d6", "#ddbea9", "#3f3027"],
];

const cache = new Map<number, PhotoSource>();

/** Illustrated placeholder "photos" (two friends posing) used in previews. */
export function samplePhoto(i: number, w = 640, h = 480): PhotoSource | null {
  if (typeof document === "undefined") return null;
  const key = i * 100000 + w;
  const hit = cache.get(key);
  if (hit) return hit;
  const [bg1, bg2, ink] = PALETTES[i % PALETTES.length];
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, bg1);
  grad.addColorStop(1, bg2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // soft light blob
  const rg = ctx.createRadialGradient(w * 0.3, h * 0.25, 10, w * 0.3, h * 0.25, w * 0.6);
  rg.addColorStop(0, "rgba(255,255,255,0.55)");
  rg.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, w, h);

  const poses = [
    [0.36, 0.64],
    [0.3, 0.7],
    [0.42, 0.6],
    [0.34, 0.66],
  ][i % 4];
  const tilt = [0, 0.12, -0.1, 0.06][i % 4];
  poses.forEach((px, k) => {
    const cx = w * px;
    const headR = h * (k === 0 ? 0.13 : 0.12);
    const headY = h * (0.42 + (k ? 0.03 : 0));
    ctx.save();
    ctx.translate(cx, headY);
    ctx.rotate(k === 0 ? tilt : -tilt);
    // body
    ctx.fillStyle = k === 0 ? "rgba(255,255,255,0.9)" : ink;
    ctx.beginPath();
    ctx.ellipse(0, headR * 3.1, headR * 1.9, headR * 2.1, 0, Math.PI, 0);
    ctx.lineTo(headR * 1.9, h);
    ctx.lineTo(-headR * 1.9, h);
    ctx.closePath();
    ctx.fill();
    // head
    ctx.fillStyle = "#f2c9a0";
    ctx.beginPath();
    ctx.arc(0, 0, headR, 0, Math.PI * 2);
    ctx.fill();
    // hair
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(0, -headR * 0.15, headR * 1.04, Math.PI * 1.05, Math.PI * 1.95);
    ctx.fill();
    // face
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(-headR * 0.35, headR * 0.05, headR * 0.09, 0, Math.PI * 2);
    ctx.arc(headR * 0.35, headR * 0.05, headR * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = headR * 0.08;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(0, headR * 0.3, headR * 0.28, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    // peace sign hand on some poses
    if ((i + k) % 3 === 0) {
      ctx.fillStyle = "#f2c9a0";
      ctx.save();
      ctx.translate(headR * 1.5 * (k ? 1 : -1), headR * 0.6);
      ctx.rotate(k ? 0.3 : -0.3);
      ctx.fillRect(-headR * 0.18, -headR * 0.9, headR * 0.16, headR * 0.8);
      ctx.fillRect(headR * 0.04, -headR * 0.95, headR * 0.16, headR * 0.85);
      ctx.beginPath();
      ctx.arc(0, 0, headR * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  });

  const photo: PhotoSource = { id: `sample-${i}-${w}`, image: c, width: w, height: h };
  cache.set(key, photo);
  return photo;
}

export function samplePhotos(count: number, w = 640, h = 480) {
  return Array.from({ length: count }, (_, i) => samplePhoto(i, w, h)).filter(Boolean) as PhotoSource[];
}

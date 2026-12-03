import QRCode from "qrcode";

export type QrMatrix = { size: number; get: (row: number, col: number) => boolean };

const cache = new Map<string, QrMatrix>();

export function qrMatrix(text: string): QrMatrix {
  const hit = cache.get(text);
  if (hit) return hit;
  const qr = QRCode.create(text, { errorCorrectionLevel: "M" });
  const { size } = qr.modules;
  const m: QrMatrix = { size, get: (r, c) => Boolean(qr.modules.get(r, c)) };
  cache.set(text, m);
  return m;
}

/**
 * Draw a QR code into a square box (x, y, size) on a 2D context.
 * `quiet` is the margin in modules (QR spec recommends 4; 2 works on a light tile).
 */
export function drawQr(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  dark = "#121212",
  light = "#ffffff",
  quiet = 2,
) {
  const m = qrMatrix(text);
  const total = m.size + quiet * 2;
  const cell = size / total;
  ctx.save();
  ctx.fillStyle = light;
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = dark;
  for (let r = 0; r < m.size; r++) {
    for (let c = 0; c < m.size; c++) {
      if (m.get(r, c)) {
        // slight overdraw avoids hairline gaps when scaled
        ctx.fillRect(x + (c + quiet) * cell, y + (r + quiet) * cell, cell + 0.35, cell + 0.35);
      }
    }
  }
  ctx.restore();
}

/** QR as a PNG data URL for <img> use (memory page, export panel). */
export async function qrDataUrl(text: string, size = 512, dark = "#121212", light = "#ffffff") {
  return QRCode.toDataURL(text, {
    errorCorrectionLevel: "M",
    margin: 2,
    width: size,
    color: { dark, light },
  });
}

/** Base URL that QR codes point to. Set NEXT_PUBLIC_SITE_URL in production. */
export function siteUrl() {
  const env = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
  if (env) return env;
  if (typeof window !== "undefined") return window.location.origin;
  return "http://localhost:3000";
}

export function memoryUrl(slug: string) {
  return `${siteUrl()}/m/${slug}?s=qr`;
}

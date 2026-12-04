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

/** Base URL that the kiosk QR points to. Set NEXT_PUBLIC_SITE_URL in production. */
export function siteUrl() {
  const env = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
  if (env) return env;
  if (typeof window !== "undefined") return window.location.origin;
  return "http://localhost:3000";
}

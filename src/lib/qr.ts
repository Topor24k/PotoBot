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

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

/**
 * Base URL the kiosk QR points to: the address the kiosk itself is open on (e.g. https://benbybooth.vercel.app),
 * so a new domain just works. Only when the kiosk runs on this computer (localhost), which phones can't reach,
 * NEXT_PUBLIC_SITE_URL is used instead, e.g. an HTTPS tunnel while testing.
 */
export function siteUrl() {
  if (typeof window !== "undefined" && !LOCAL_HOSTS.has(window.location.hostname)) return window.location.origin;
  const env = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
  if (env) return env;
  return typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
}

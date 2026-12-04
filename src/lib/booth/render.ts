"use client";

import type { Frame } from "./frames";

type Drawable = ImageBitmap | HTMLImageElement;

async function decode(blob: Blob): Promise<Drawable> {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(blob);
    } catch {
      /* fall back to <img> */
    }
  }
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function loadFrame(src: string): Promise<Drawable> {
  const res = await fetch(src);
  if (!res.ok) throw new Error("The frame couldn't be loaded.");
  return decode(await res.blob());
}

const sizeOf = (d: Drawable) => ("naturalWidth" in d ? { w: d.naturalWidth, h: d.naturalHeight } : { w: d.width, h: d.height });

/**
 * Puts the photos into the frame's spots (centered, filling each spot) with the
 * frame on top, and returns the finished JPEG.
 */
export async function renderFramedPhoto(frame: Frame, photos: Blob[]): Promise<Blob> {
  const [art, ...images] = await Promise.all([loadFrame(frame.src), ...photos.map(decode)]);
  const canvas = document.createElement("canvas");
  canvas.width = frame.width;
  canvas.height = frame.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser can't make the photo.");
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = "#0c0e24";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  frame.slots.forEach((slot, i) => {
    const img = images[i];
    if (!img) return;
    const { w, h } = sizeOf(img);
    const scale = Math.max(slot.w / w, slot.h / h);
    const sw = slot.w / scale;
    const sh = slot.h / scale;
    ctx.drawImage(img, (w - sw) / 2, (h - sh) / 2, sw, sh, slot.x, slot.y, slot.w, slot.h);
  });
  ctx.drawImage(art, 0, 0, canvas.width, canvas.height);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
  [art, ...images].forEach((d) => "close" in d && d.close());
  canvas.width = canvas.height = 0;
  if (!blob) throw new Error("This browser couldn't save the photo.");
  return blob;
}

/** e.g. BenbyBooth_2026-12-11_19-42-05.jpg */
export function photoFileName(date = new Date()) {
  const p = (n: number) => String(n).padStart(2, "0");
  const d = `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
  const t = `${p(date.getHours())}-${p(date.getMinutes())}-${p(date.getSeconds())}`;
  return `BenbyBooth_${d}_${t}.jpg`;
}

import { MAX_TAKES } from "./frames";
import { newId } from "./store";
import type { Shot } from "./types";

export const MAX_PHOTOS = MAX_TAKES;
const MAX_SIDE = 1280;

async function decode(file: File): Promise<ImageBitmap | HTMLImageElement> {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    // Older Safari: fall back to an <img> (still respects EXIF orientation)
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

/**
 * Turn picked image files into takes, exactly like camera photos:
 * the middle square, at most 1280px, saved as JPEG.
 */
export async function shotsFromFiles(files: File[]): Promise<Shot[]> {
  const shots: Shot[] = [];
  for (const file of files.slice(0, MAX_PHOTOS)) {
    let source: ImageBitmap | HTMLImageElement;
    try {
      source = await decode(file);
    } catch {
      continue; // unsupported format: skip it
    }
    const sw = "naturalWidth" in source ? source.naturalWidth : source.width;
    const sh = "naturalHeight" in source ? source.naturalHeight : source.height;
    if (!sw || !sh) continue;
    const side = Math.min(sw, sh);
    const out = Math.min(side, MAX_SIDE);
    const canvas = document.createElement("canvas");
    canvas.width = out;
    canvas.height = out;
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source, (sw - side) / 2, (sh - side) / 2, side, side, 0, 0, out, out);
    if ("close" in source) source.close();
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.92));
    canvas.width = canvas.height = 0;
    if (!blob) continue;
    shots.push({ id: newId("shot"), blob, url: URL.createObjectURL(blob), width: out, height: out, takenAt: file.lastModified || Date.now() });
  }
  return shots;
}

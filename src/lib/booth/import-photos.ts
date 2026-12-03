import type { Shot } from "./types";
import { newId } from "@/lib/render/templates";

export const MAX_PHOTOS = 8;
const MAX_EDGE = 2400;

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
 * Turn picked image files into booth shots: oriented, downscaled to a sane
 * size and re-encoded as JPEG so they behave exactly like camera captures.
 */
export async function shotsFromFiles(files: File[]): Promise<Shot[]> {
  const shots: Shot[] = [];
  for (const file of files.slice(0, MAX_PHOTOS)) {
    let source: ImageBitmap | HTMLImageElement;
    try {
      source = await decode(file);
    } catch {
      continue; // unsupported format — skip it
    }
    const sw = "naturalWidth" in source ? source.naturalWidth : source.width;
    const sh = "naturalHeight" in source ? source.naturalHeight : source.height;
    if (!sw || !sh) continue;
    const k = Math.min(1, MAX_EDGE / Math.max(sw, sh));
    const w = Math.round(sw * k);
    const h = Math.round(sh * k);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d")!.drawImage(source, 0, 0, w, h);
    if ("close" in source) source.close();
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.92));
    canvas.width = canvas.height = 0;
    if (!blob) continue;
    shots.push({
      id: newId("shot"),
      blob,
      url: URL.createObjectURL(blob),
      width: w,
      height: h,
      takenAt: file.lastModified || Date.now(),
      clip: null,
    });
  }
  return shots;
}

/**
 * Photo filters implemented as color matrices applied to pixel data, so they
 * look identical in every browser (Safari has no CanvasRenderingContext2D.filter).
 */
type Matrix = number[]; // 4x5, row-major, offsets in 0..255

const IDENTITY: Matrix = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0];

function multiply(a: Matrix, b: Matrix): Matrix {
  // returns a ∘ b (apply b first, then a)
  const out = new Array(20).fill(0);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 5; c++) {
      let sum = c === 4 ? a[r * 5 + 4] : 0;
      for (let k = 0; k < 4; k++) sum += a[r * 5 + k] * b[k * 5 + c];
      out[r * 5 + c] = sum;
    }
  }
  return out;
}

const brightness = (v: number): Matrix => [v, 0, 0, 0, 0, 0, v, 0, 0, 0, 0, 0, v, 0, 0, 0, 0, 0, 1, 0];
const contrast = (v: number): Matrix => {
  const o = 128 * (1 - v);
  return [v, 0, 0, 0, o, 0, v, 0, 0, o, 0, 0, v, 0, o, 0, 0, 0, 1, 0];
};
const saturate = (s: number): Matrix => {
  const lr = 0.2126, lg = 0.7152, lb = 0.0722;
  return [
    lr * (1 - s) + s, lg * (1 - s), lb * (1 - s), 0, 0,
    lr * (1 - s), lg * (1 - s) + s, lb * (1 - s), 0, 0,
    lr * (1 - s), lg * (1 - s), lb * (1 - s) + s, 0, 0,
    0, 0, 0, 1, 0,
  ];
};
const sepia = (amount: number): Matrix => {
  const a = 1 - amount;
  return [
    0.393 + 0.607 * a, 0.769 - 0.769 * a, 0.189 - 0.189 * a, 0, 0,
    0.349 - 0.349 * a, 0.686 + 0.314 * a, 0.168 - 0.168 * a, 0, 0,
    0.272 - 0.272 * a, 0.534 - 0.534 * a, 0.131 + 0.869 * a, 0, 0,
    0, 0, 0, 1, 0,
  ];
};
const offsets = (r: number, g: number, b: number): Matrix => [1, 0, 0, 0, r, 0, 1, 0, 0, g, 0, 0, 1, 0, b, 0, 0, 0, 1, 0];
const temperature = (t: number) => offsets(t, t * 0.2, -t);
const fade = (f: number): Matrix => {
  const s = 1 - f;
  const o = 255 * f * 0.55;
  return [s, 0, 0, 0, o, 0, s, 0, 0, o, 0, 0, s, 0, o, 0, 0, 0, 1, 0];
};
const crossProcess: Matrix = [1.08, 0.04, -0.06, 0, -4, -0.04, 1.06, 0.02, 0, 2, 0.06, -0.08, 0.86, 0, 18, 0, 0, 0, 1, 0];

function compose(...ms: Matrix[]): Matrix {
  return ms.reduce((acc, m) => multiply(m, acc), IDENTITY);
}

export type FilterDef = {
  id: string;
  name: string;
  matrix: Matrix | null;
  grain?: number;
  vignette?: number;
  glow?: number;
};

export const FILTERS: FilterDef[] = [
  { id: "none", name: "Original", matrix: null },
  { id: "bright", name: "Bright", matrix: compose(brightness(1.06), contrast(0.96), saturate(0.92), offsets(4, 4, 8)), glow: 0.12 },
  { id: "vivid", name: "Vivid", matrix: compose(saturate(1.35), contrast(1.08), brightness(1.03)) },
  { id: "warm", name: "Warm", matrix: compose(temperature(16), saturate(1.08), brightness(1.03)) },
  { id: "cool", name: "Cool", matrix: compose(temperature(-16), saturate(0.95), contrast(1.03)) },
  { id: "bw", name: "B&W", matrix: compose(saturate(0), contrast(1.12), brightness(1.02)) },
  { id: "noir", name: "Noir", matrix: compose(saturate(0), contrast(1.45), brightness(0.94)), grain: 0.22, vignette: 0.5 },
  { id: "sepia", name: "Sepia", matrix: compose(sepia(0.85), contrast(1.05)), vignette: 0.2 },
  { id: "vintage", name: "Vintage", matrix: compose(sepia(0.32), saturate(0.82), temperature(9), fade(0.14)), grain: 0.3, vignette: 0.35 },
  { id: "retro", name: "Retro", matrix: compose(crossProcess, contrast(1.12), saturate(1.18), fade(0.05)), vignette: 0.25 },
  { id: "pastel", name: "Pastel", matrix: compose(saturate(0.72), contrast(0.88), brightness(1.07), fade(0.1), offsets(8, 0, 10)) },
  { id: "film", name: "Film", matrix: compose(contrast(1.1), saturate(0.9), temperature(6), fade(0.07)), grain: 0.4, vignette: 0.28 },
  { id: "dreamy", name: "Dreamy", matrix: compose(brightness(1.07), contrast(0.9), saturate(1.1), offsets(6, 0, 6)), glow: 0.38 },
];

export function getFilter(id: string): FilterDef {
  return FILTERS.find((f) => f.id === id) ?? FILTERS[0];
}

export function applyMatrix(data: Uint8ClampedArray, m: Matrix) {
  const [a, b, c, , e, f, g, h, , j, k, l, mm, , o] = m;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], gg = data[i + 1], bb = data[i + 2];
    data[i] = a * r + b * gg + c * bb + e;
    data[i + 1] = f * r + g * gg + h * bb + j;
    data[i + 2] = k * r + l * gg + mm * bb + o;
  }
}

type AnyCanvas = HTMLCanvasElement | OffscreenCanvas;

export function createCanvas(w: number, h: number): AnyCanvas {
  if (typeof document !== "undefined") {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }
  return new OffscreenCanvas(w, h);
}

const cache = new Map<string, AnyCanvas>();
const CACHE_LIMIT = 48;

/**
 * Returns a filtered copy of the photo, downscaled to maxDim (longest side).
 * Results are cached per photo/filter/size.
 */
export function getFilteredPhoto(
  photo: { id: string; image: CanvasImageSource; width: number; height: number },
  filterId: string,
  maxDim: number,
): { image: AnyCanvas; width: number; height: number } {
  const ratio = Math.min(1, maxDim / Math.max(photo.width, photo.height));
  const w = Math.max(1, Math.round(photo.width * ratio));
  const h = Math.max(1, Math.round(photo.height * ratio));
  const key = `${photo.id}|${filterId}|${w}`;
  const hit = cache.get(key);
  if (hit) return { image: hit, width: w, height: h };

  const filter = getFilter(filterId);
  const canvas = createCanvas(w, h);
  const ctx = canvas.getContext("2d", { willReadFrequently: Boolean(filter.matrix) }) as
    | CanvasRenderingContext2D
    | OffscreenCanvasRenderingContext2D;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(photo.image, 0, 0, w, h);

  if (filter.matrix) {
    const img = ctx.getImageData(0, 0, w, h);
    applyMatrix(img.data, filter.matrix);
    ctx.putImageData(img, 0, 0);
  }

  if (filter.glow) {
    // cheap cross-browser blur: downscale then upscale
    const small = createCanvas(Math.max(1, Math.round(w / 14)), Math.max(1, Math.round(h / 14)));
    const sctx = small.getContext("2d") as CanvasRenderingContext2D;
    sctx.imageSmoothingQuality = "high";
    sctx.drawImage(canvas, 0, 0, small.width, small.height);
    ctx.save();
    ctx.globalAlpha = filter.glow;
    ctx.globalCompositeOperation = "screen";
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(small, 0, 0, w, h);
    ctx.restore();
  }

  cache.set(key, canvas);
  if (cache.size > CACHE_LIMIT) {
    const first = cache.keys().next().value;
    if (first) cache.delete(first);
  }
  return { image: canvas, width: w, height: h };
}

export function clearFilterCache(photoId?: string) {
  if (!photoId) return cache.clear();
  for (const key of [...cache.keys()]) if (key.startsWith(`${photoId}|`)) cache.delete(key);
}

let grainTile: AnyCanvas | null = null;
export function getGrainTile(): AnyCanvas {
  if (grainTile) return grainTile;
  const size = 192;
  const c = createCanvas(size, size);
  const ctx = c.getContext("2d") as CanvasRenderingContext2D;
  const img = ctx.createImageData(size, size);
  let seed = 1337;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 128 + (rand() - 0.5) * 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  grainTile = c;
  return c;
}

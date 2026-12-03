import type { StripFontId } from "@/lib/fonts";

export type Rect = { x: number; y: number; w: number; h: number };

export type PatternId =
  | "none"
  | "dots"
  | "grid"
  | "stripes"
  | "checker"
  | "hearts"
  | "stars"
  | "confetti"
  | "sunburst"
  | "paper";

export type DecorId =
  | "none"
  | "sprockets"
  | "confetti"
  | "bunting"
  | "floral"
  | "goldframe"
  | "hearts"
  | "caps"
  | "sparkles"
  | "tape"
  | "rainbow"
  | "doodles";

export type DateFormat = "long" | "short" | "numeric" | "dots";

export type StickerItem = {
  id: string;
  kind: "sticker" | "text";
  /** sticker id from the sticker library (kind = sticker) */
  stickerId?: string;
  /** text content (kind = text) */
  text?: string;
  fontId?: StripFontId;
  color?: string;
  /** center position, 0..1 relative to strip width/height */
  x: number;
  y: number;
  /** size relative to strip width */
  scale: number;
  rotation: number;
};

export type PhotoAdjust = { zoom: number; offsetX: number; offsetY: number };

export type Design = {
  templateId: string;
  layoutId: string;
  filterId: string;
  background: {
    color: string;
    color2: string;
    gradient: boolean;
    pattern: PatternId;
    patternColor: string;
  };
  frame: {
    borderWidth: number; // design units around each photo
    borderColor: string;
    radius: number; // design units
    shadow: boolean;
  };
  padding: number;
  gap: number;
  caption: {
    text: string;
    fontId: StripFontId;
    color: string;
    size: number; // design units
    align: "left" | "center";
  };
  date: { show: boolean; format: DateFormat; color: string };
  decor: DecorId;
  decorColor: string;
  showQr: boolean;
  qrDark: string;
  qrLight: string;
  showBrand: boolean;
  stickers: StickerItem[];
  /** photo index shown in each slot */
  slotPhotos: number[];
  adjust: Record<number, PhotoAdjust>;
};

/** Anything drawable with known pixel size. */
export type PhotoSource = {
  id: string;
  image: CanvasImageSource;
  width: number;
  height: number;
};

export type QrSpec = { kind: "url"; url: string } | { kind: "placeholder" } | null;

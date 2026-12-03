import { DEFAULT_LAYOUT_FOR_COUNT, getLayout } from "./layouts";
import type { Design, StickerItem } from "./types";

type TemplatePreset = Omit<Design, "layoutId" | "slotPhotos" | "adjust" | "stickers" | "templateId"> & {
  stickers?: Omit<StickerItem, "id">[];
};

export type TemplateDef = {
  id: string;
  name: string;
  tagline: string;
  swatch: [string, string, string];
  preset: TemplatePreset;
};

const year = new Date().getFullYear();

const base: TemplatePreset = {
  filterId: "none",
  background: { color: "#ffffff", color2: "#ffffff", gradient: false, pattern: "none", patternColor: "#000000" },
  frame: { borderWidth: 0, borderColor: "#ffffff", radius: 4, shadow: false },
  padding: 34,
  gap: 18,
  caption: { text: "", fontId: "modern", color: "#121212", size: 46, align: "left" },
  date: { show: true, format: "dots", color: "#121212" },
  decor: "none",
  decorColor: "#121212",
  showQr: true,
  qrDark: "#121212",
  qrLight: "#ffffff",
  showBrand: true,
};

function t(id: string, name: string, tagline: string, swatch: [string, string, string], p: Partial<TemplatePreset>): TemplateDef {
  return {
    id,
    name,
    tagline,
    swatch,
    preset: {
      ...base,
      ...p,
      background: { ...base.background, ...p.background },
      frame: { ...base.frame, ...p.frame },
      caption: { ...base.caption, ...p.caption },
      date: { ...base.date, ...p.date },
    },
  };
}

export const TEMPLATES: TemplateDef[] = [
  t("minimal", "Minimalist", "Clean white, all about the photos", ["#ffffff", "#121212", "#e9e6df"], {
    caption: { text: "Every snap tells a story", fontId: "modern", color: "#121212", size: 40, align: "left" },
  }),
  t("studio", "Studio", "Soft grey, Seoul self-studio look", ["#e7e6e3", "#2b2b2b", "#ffffff"], {
    filterId: "bright",
    background: { color: "#e7e6e3", color2: "#e7e6e3", gradient: false, pattern: "none", patternColor: "#000" },
    frame: { borderWidth: 0, borderColor: "#fff", radius: 0, shadow: false },
    caption: { text: "today, us.", fontId: "mono", color: "#2b2b2b", size: 40, align: "left" },
    date: { show: true, format: "numeric", color: "#2b2b2b" },
  }),
  t("vintage", "Vintage", "Paper, tape and faded film", ["#efe4d0", "#4a3b2a", "#fffaf0"], {
    filterId: "vintage",
    background: { color: "#efe4d0", color2: "#e6d7bd", gradient: false, pattern: "paper", patternColor: "#cdb894" },
    frame: { borderWidth: 12, borderColor: "#fffaf0", radius: 0, shadow: true },
    padding: 40,
    caption: { text: "the good old days", fontId: "mono", color: "#4a3b2a", size: 38, align: "left" },
    date: { show: true, format: "long", color: "#6b5841" },
    decor: "tape",
    decorColor: "#e9c46a",
    qrDark: "#3b2f22",
    qrLight: "#fffaf0",
  }),
  t("retro", "Retro", "70s sunburst and groovy script", ["#ff6b35", "#fff4e0", "#ffd166"], {
    filterId: "retro",
    background: { color: "#ff6b35", color2: "#f7931e", gradient: true, pattern: "sunburst", patternColor: "#ffd166" },
    frame: { borderWidth: 10, borderColor: "#fff4e0", radius: 16, shadow: true },
    caption: { text: "Groovy times", fontId: "retro", color: "#fff4e0", size: 48, align: "left" },
    date: { show: true, format: "short", color: "#fff4e0" },
    decor: "rainbow",
    decorColor: "#fff4e0",
  }),
  t("cute", "Cute", "Pink dots, bows and sparkles", ["#ffe5ec", "#ff4d6d", "#ffffff"], {
    filterId: "bright",
    background: { color: "#ffe5ec", color2: "#ffe5ec", gradient: false, pattern: "dots", patternColor: "#ffc2d1" },
    frame: { borderWidth: 9, borderColor: "#ffffff", radius: 24, shadow: false },
    caption: { text: "besties forever", fontId: "cute", color: "#ff4d6d", size: 44, align: "left" },
    date: { show: true, format: "dots", color: "#ff758f" },
    decor: "sparkles",
    decorColor: "#ffffff",
    qrDark: "#c9184a",
    stickers: [{ kind: "sticker", stickerId: "bow", x: 0.12, y: 0.03, scale: 0.2, rotation: -14 }],
  }),
  t("pastel", "Pastel", "Lavender to peach, soft and dreamy", ["#e0c3fc", "#ffd6e0", "#5a4a78"], {
    filterId: "pastel",
    background: { color: "#e0c3fc", color2: "#ffd6e0", gradient: true, pattern: "none", patternColor: "#fff" },
    frame: { borderWidth: 7, borderColor: "#ffffff", radius: 18, shadow: false },
    caption: { text: "soft days", fontId: "serif", color: "#5a4a78", size: 52, align: "left" },
    date: { show: true, format: "long", color: "#6f5f8f" },
    qrDark: "#4a3d66",
  }),
  t("bw", "Black & White", "Film noir with sprocket holes", ["#0d0d0d", "#ffffff", "#5c5c5c"], {
    filterId: "noir",
    background: { color: "#0d0d0d", color2: "#0d0d0d", gradient: false, pattern: "none", patternColor: "#fff" },
    frame: { borderWidth: 0, borderColor: "#fff", radius: 2, shadow: false },
    padding: 58,
    caption: { text: "black & white", fontId: "serif", color: "#ffffff", size: 54, align: "left" },
    date: { show: true, format: "dots", color: "#bdbdbd" },
    decor: "sprockets",
    decorColor: "#f2f2f2",
  }),
  t("y2k", "Y2K", "Checkers, stars and lavender chrome", ["#111111", "#b9aeff", "#ffffff"], {
    filterId: "bw",
    background: { color: "#111111", color2: "#111111", gradient: false, pattern: "checker", patternColor: "#1f1f22" },
    frame: { borderWidth: 6, borderColor: "#ffffff", radius: 8, shadow: false },
    caption: { text: "ICONIC", fontId: "block", color: "#b9aeff", size: 50, align: "left" },
    date: { show: true, format: "numeric", color: "#ffffff" },
    decor: "doodles",
    decorColor: "#b9aeff",
  }),
  t("birthday", "Birthday", "Bunting, confetti and cake", ["#fff3b0", "#e63946", "#2a9d8f"], {
    filterId: "vivid",
    background: { color: "#fff3b0", color2: "#fff3b0", gradient: false, pattern: "confetti", patternColor: "#e63946" },
    frame: { borderWidth: 9, borderColor: "#ffffff", radius: 12, shadow: true },
    padding: 40,
    caption: { text: "Happy birthday!", fontId: "block", color: "#e63946", size: 40, align: "left" },
    date: { show: true, format: "long", color: "#264653" },
    decor: "bunting",
    decorColor: "#e63946",
    stickers: [{ kind: "sticker", stickerId: "partyhat", x: 0.86, y: 0.035, scale: 0.17, rotation: 16 }],
  }),
  t("wedding", "Wedding", "Ivory, gold leaf and script", ["#fbf8f3", "#b08d57", "#ffffff"], {
    filterId: "bright",
    background: { color: "#fbf8f3", color2: "#fbf8f3", gradient: false, pattern: "none", patternColor: "#000" },
    frame: { borderWidth: 3, borderColor: "#c9a96e", radius: 2, shadow: false },
    padding: 46,
    caption: { text: "Happily ever after", fontId: "script", color: "#8a6d3b", size: 44, align: "center" },
    date: { show: true, format: "long", color: "#9c8150" },
    decor: "goldframe",
    decorColor: "#c9a96e",
    qrDark: "#5c4826",
  }),
  t("graduation", "Graduation", "Navy and gold for the class of " + year, ["#14213d", "#fca311", "#ffffff"], {
    filterId: "vivid",
    background: { color: "#14213d", color2: "#1d2d50", gradient: true, pattern: "stars", patternColor: "#fca311" },
    frame: { borderWidth: 6, borderColor: "#fca311", radius: 6, shadow: false },
    caption: { text: `Class of ${year}`, fontId: "block", color: "#fca311", size: 40, align: "left" },
    date: { show: true, format: "long", color: "#e5e5e5" },
    decor: "caps",
    decorColor: "#fca311",
  }),
  t("valentine", "Valentine's", "Hearts on deep rose", ["#c9184a", "#ffccd5", "#ffffff"], {
    filterId: "warm",
    background: { color: "#c9184a", color2: "#a4133c", gradient: true, pattern: "hearts", patternColor: "#ff4d6d" },
    frame: { borderWidth: 9, borderColor: "#fff0f3", radius: 16, shadow: true },
    caption: { text: "Be mine", fontId: "script", color: "#ffffff", size: 56, align: "left" },
    date: { show: true, format: "short", color: "#ffccd5" },
    decor: "hearts",
    decorColor: "#ffccd5",
    qrDark: "#800f2f",
  }),
];

export function getTemplate(id: string): TemplateDef {
  return TEMPLATES.find((tpl) => tpl.id === id) ?? TEMPLATES[0];
}

let stickerSeq = 0;
export function newId(prefix = "s") {
  stickerSeq += 1;
  return `${prefix}_${Date.now().toString(36)}_${stickerSeq}`;
}

/** Build a complete design for a template, keeping layout & photo choices when given. */
export function designFromTemplate(templateId: string, photoCount: number, keep?: Partial<Design>): Design {
  const tpl = getTemplate(templateId);
  const layoutId = keep?.layoutId ?? DEFAULT_LAYOUT_FOR_COUNT[Math.min(8, Math.max(1, photoCount))];
  const layout = getLayout(layoutId);
  const slotPhotos =
    keep?.slotPhotos && keep.slotPhotos.length >= layout.count
      ? keep.slotPhotos
      : Array.from({ length: layout.count }, (_, i) => i % Math.max(1, photoCount));

  const { stickers: presetStickers, ...preset } = tpl.preset;
  const userStickers = (keep?.stickers ?? []).filter((s) => !s.id.startsWith("tpl_"));
  return {
    ...preset,
    background: { ...preset.background },
    frame: { ...preset.frame },
    caption: { ...preset.caption, ...(keep?.caption?.text !== undefined && keep.caption.text !== getTemplate(keep.templateId ?? "").preset.caption.text ? { text: keep.caption.text } : {}) },
    date: { ...preset.date },
    templateId: tpl.id,
    layoutId,
    slotPhotos,
    adjust: keep?.adjust ?? {},
    stickers: [...(presetStickers ?? []).map((s, i) => ({ ...s, id: `tpl_${i}` })), ...userStickers],
  };
}

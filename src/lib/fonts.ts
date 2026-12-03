import {
  Bricolage_Grotesque,
  Bungee,
  Caveat,
  Fredoka,
  Geist,
  Geist_Mono,
  Great_Vibes,
  Instrument_Serif,
  Pacifico,
  Space_Mono,
} from "next/font/google";

/* ---------- UI fonts ---------- */
export const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
export const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
export const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  weight: ["400", "600", "700", "800"],
});
export const instrument = Instrument_Serif({
  variable: "--font-instrument",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
});

/* ---------- Strip fonts (canvas). Not preloaded: fetched only when chosen ---------- */
const caveat = Caveat({ subsets: ["latin"], weight: ["600"], preload: false });
const pacifico = Pacifico({ subsets: ["latin"], weight: "400", preload: false });
const spaceMono = Space_Mono({ subsets: ["latin"], weight: ["400", "700"], preload: false });
const fredoka = Fredoka({ subsets: ["latin"], weight: ["600"], preload: false });
const greatVibes = Great_Vibes({ subsets: ["latin"], weight: "400", preload: false });
const bungee = Bungee({ subsets: ["latin"], weight: "400", preload: false });

export const UI_FONT_VARIABLES = [
  geistSans.variable,
  geistMono.variable,
  bricolage.variable,
  instrument.variable,
].join(" ");

export type StripFontId =
  | "modern"
  | "serif"
  | "hand"
  | "retro"
  | "mono"
  | "cute"
  | "script"
  | "block";

export type StripFont = {
  id: StripFontId;
  label: string;
  family: string;
  weight: number;
  style?: "italic" | "normal";
  /** Visual size multiplier so fonts look balanced at the same size setting */
  sizeAdjust: number;
};

export const STRIP_FONTS: Record<StripFontId, StripFont> = {
  modern: { id: "modern", label: "Modern", family: bricolage.style.fontFamily, weight: 700, sizeAdjust: 1 },
  serif: { id: "serif", label: "Elegant", family: instrument.style.fontFamily, weight: 400, style: "italic", sizeAdjust: 1.2 },
  hand: { id: "hand", label: "Handwritten", family: caveat.style.fontFamily, weight: 600, sizeAdjust: 1.3 },
  retro: { id: "retro", label: "Retro", family: pacifico.style.fontFamily, weight: 400, sizeAdjust: 0.95 },
  mono: { id: "mono", label: "Typewriter", family: spaceMono.style.fontFamily, weight: 700, sizeAdjust: 0.82 },
  cute: { id: "cute", label: "Bubbly", family: fredoka.style.fontFamily, weight: 600, sizeAdjust: 1.05 },
  script: { id: "script", label: "Script", family: greatVibes.style.fontFamily, weight: 400, sizeAdjust: 1.45 },
  block: { id: "block", label: "Block", family: bungee.style.fontFamily, weight: 400, sizeAdjust: 0.8 },
};

export function canvasFont(id: StripFontId, px: number) {
  const f = STRIP_FONTS[id] ?? STRIP_FONTS.modern;
  return `${f.style === "italic" ? "italic " : ""}${f.weight} ${Math.round(px * f.sizeAdjust)}px ${f.family}`;
}

const loaded = new Set<string>();

/** Make sure fonts are downloaded before drawing text on a canvas. */
export async function ensureStripFonts(ids: StripFontId[]) {
  if (typeof document === "undefined" || !document.fonts) return;
  const pending = [...new Set(ids)].filter((id) => !loaded.has(id));
  if (!pending.length) return;
  await Promise.all(
    pending.map(async (id) => {
      try {
        await document.fonts.load(canvasFont(id, 48), "POTOBOT Aa 0123");
        loaded.add(id);
      } catch {
        /* fall back to system font */
      }
    }),
  );
}

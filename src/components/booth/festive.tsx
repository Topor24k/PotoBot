import { cn } from "@/lib/utils";

/*
 * Small festive drawings for the frame picker: sample "guests" in Santa hats that stand in for
 * photos, and holly sprigs. Plain SVG, so they're crisp, light and need no image files.
 */

type Look = { bg: string; skin: string; hair: string; shirt: string; beard?: boolean; long?: boolean };

const LOOKS: Look[] = [
  { bg: "#f4c534", skin: "#f1c7a5", hair: "#6b4226", shirt: "#3b4a73", beard: true },
  { bg: "#f6a9bd", skin: "#f3cfb3", hair: "#c98b3a", shirt: "#d23a3a", long: true },
  { bg: "#8fd6cc", skin: "#d9a27a", hair: "#2b1d16", shirt: "#f4f1ea", long: true },
  { bg: "#f7c59f", skin: "#e8b48f", hair: "#3a2a20", shirt: "#2f7d4f" },
  { bg: "#c7b8f3", skin: "#a86e4b", hair: "#1d1d1d", shirt: "#f2a541" },
  { bg: "#9fd0f5", skin: "#f1c7a5", hair: "#8a5a2b", shirt: "#c0283b", long: true },
  { bg: "#bfe3a5", skin: "#d6996c", hair: "#2b1d16", shirt: "#3b4a73", beard: true },
  { bg: "#f9d9a6", skin: "#f3cfb3", hair: "#3a2a20", shirt: "#7b4bb7" },
];

const INK = "#2b1d16";
const SANTA_RED = "#d7263d";

/** A cheerful guest in a Santa hat, filling a photo spot. `variant` picks the look. */
export function SamplePortrait({ variant, className }: { variant: number; className?: string }) {
  const l = LOOKS[((variant % LOOKS.length) + LOOKS.length) % LOOKS.length];
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={cn("block size-full", className)} aria-hidden="true">
      <rect width="100" height="100" fill={l.bg} />
      <circle cx="50" cy="46" r="36" fill="#fff" opacity="0.2" />
      {l.long && <path d="M31 50 C29 36 38 30 50 30 C62 30 71 36 69 50 L72 74 C64 77 36 77 28 74 Z" fill={l.hair} />}
      {/* shoulders and neck */}
      <path d="M12 100 C14 81 31 72 50 72 C69 72 86 81 88 100 Z" fill={l.shirt} />
      <path d="M44 60 h12 v13 c-4 3 -8 3 -12 0 z" fill={l.skin} />
      {/* head */}
      <ellipse cx="50" cy="50" rx="14" ry="16" fill={l.skin} />
      {l.beard && <path d="M36.5 52 C37.5 66 44 71 50 71 C56 71 62.5 66 63.5 52 C60 60 56 61.5 50 61.5 C44 61.5 40 60 36.5 52 Z" fill={l.hair} />}
      {/* face */}
      <circle cx="44.5" cy="50" r="1.7" fill={INK} />
      <circle cx="55.5" cy="50" r="1.7" fill={INK} />
      <circle cx="41.5" cy="55" r="2.4" fill="#ff7b7b" opacity="0.4" />
      <circle cx="58.5" cy="55" r="2.4" fill="#ff7b7b" opacity="0.4" />
      <path d={l.beard ? "M45.5 57.5 Q50 60.5 54.5 57.5" : "M45 56.5 Q50 61 55 56.5"} stroke={l.beard ? "#fff" : INK} strokeWidth="1.7" strokeLinecap="round" fill="none" />
      {/* Santa hat */}
      <path d="M35.5 39 C37.5 24 48 16 60 17.5 C68 18.5 74 23.5 77 31 L70.5 33 C68.5 29 64.5 27 61.5 28 C64.5 31 65.5 35.5 64.5 39 Z" fill={SANTA_RED} />
      <rect x="33.5" y="36" width="33" height="7.5" rx="3.75" fill="#fff" />
      <circle cx="75.5" cy="32" r="4.6" fill="#fff" />
    </svg>
  );
}

/** A sprig of holly: two leaves and three berries. */
export function Holly({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 40" className={cn("block", className)} aria-hidden="true">
      <path
        d="M32 23 C26 15 17 10 4 12 C8 14.5 6.5 18 9.5 20 C6.5 22 9 25.5 12.5 25.5 C11.5 28.5 15.5 30 17.5 28.5 C21 31 26.5 29 32 23 Z"
        fill="#2f8a4e"
      />
      <path
        d="M32 23 C38 15 47 10 60 12 C56 14.5 57.5 18 54.5 20 C57.5 22 55 25.5 51.5 25.5 C52.5 28.5 48.5 30 46.5 28.5 C43 31 37.5 29 32 23 Z"
        fill="#23733f"
      />
      <path d="M31 22.5 C24 18 15 15.5 8 15.5 M33 22.5 C40 18 49 15.5 56 15.5" stroke="#174f2b" strokeWidth="1.2" strokeLinecap="round" fill="none" />
      <circle cx="32" cy="24" r="5" fill="#d7263d" />
      <circle cx="26.5" cy="29" r="4.5" fill="#c0202f" />
      <circle cx="37.5" cy="29" r="4.5" fill="#e0384a" />
      <circle cx="30.5" cy="22.3" r="1.4" fill="#fff" opacity="0.7" />
      <circle cx="25.2" cy="27.5" r="1.2" fill="#fff" opacity="0.6" />
      <circle cx="36.2" cy="27.5" r="1.2" fill="#fff" opacity="0.6" />
    </svg>
  );
}

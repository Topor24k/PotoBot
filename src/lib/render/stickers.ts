/**
 * Vector sticker library. Every sticker is a 100×100 SVG, so it renders crisp
 * at any export size and identically on screen and on the canvas.
 */
export type StickerDef = { id: string; name: string; category: StickerCategory; svg: string };
export type StickerCategory = "Love" | "Party" | "Cute" | "Words" | "Events" | "Retro";

export const STICKER_CATEGORIES: StickerCategory[] = ["Love", "Party", "Cute", "Words", "Events", "Retro"];

const INK = "#1b1b1f";
const cut = `stroke="#fff" stroke-width="7" stroke-linejoin="round" paint-order="stroke"`;
const line = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
const FONT = `font-family="system-ui,-apple-system,'Segoe UI',Arial,sans-serif" font-weight="900"`;

const wrap = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="512" height="512">${body}</svg>`;

const heartPath = "M50 86 C20 66 8 48 12 32 C16 16 36 12 50 28 C64 12 84 16 88 32 C92 48 80 66 50 86Z";
const starPath = (cx: number, cy: number, r: number, inner = 0.45) => {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const rad = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * inner;
    pts.push(`${(cx + Math.cos(rad) * rr).toFixed(1)},${(cy + Math.sin(rad) * rr).toFixed(1)}`);
  }
  return `M${pts.join("L")}Z`;
};
const sparklePath = (cx: number, cy: number, r: number) =>
  `M${cx} ${cy - r} C${cx + r * 0.12} ${cy - r * 0.12} ${cx + r * 0.12} ${cy - r * 0.12} ${cx + r} ${cy} C${cx + r * 0.12} ${cy + r * 0.12} ${cx + r * 0.12} ${cy + r * 0.12} ${cx} ${cy + r} C${cx - r * 0.12} ${cy + r * 0.12} ${cx - r * 0.12} ${cy + r * 0.12} ${cx - r} ${cy} C${cx - r * 0.12} ${cy - r * 0.12} ${cx - r * 0.12} ${cy - r * 0.12} ${cx} ${cy - r}Z`;

const bubble = (text: string, fill: string, color = "#fff", size = 26) =>
  wrap(
    `<path d="M14 22 Q14 12 24 12 H76 Q86 12 86 22 V62 Q86 72 76 72 H46 L30 88 L33 72 H24 Q14 72 14 62Z" fill="${fill}" ${cut}/>` +
      `<path d="M14 22 Q14 12 24 12 H76 Q86 12 86 22 V62 Q86 72 76 72 H46 L30 88 L33 72 H24 Q14 72 14 62Z" fill="none" ${line}/>` +
      `<text x="50" y="${42 + size * 0.36}" text-anchor="middle" ${FONT} font-size="${size}" fill="${color}">${text}</text>`,
  );

const badge = (text: string, fill: string, color = INK, size = 22) =>
  wrap(
    `<rect x="6" y="30" width="88" height="40" rx="20" fill="${fill}" ${cut}/>` +
      `<rect x="6" y="30" width="88" height="40" rx="20" fill="none" ${line}/>` +
      `<text x="50" y="${50 + size * 0.36}" text-anchor="middle" ${FONT} font-size="${size}" fill="${color}" letter-spacing="1">${text}</text>`,
  );

export const STICKERS: StickerDef[] = [
  // Love
  { id: "heart", name: "Heart", category: "Love", svg: wrap(`<path d="${heartPath}" fill="#ff4d6d" ${cut}/><path d="${heartPath}" fill="none" ${line}/><path d="M28 34 Q30 26 38 25" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".8"/>`) },
  { id: "hearts", name: "Two hearts", category: "Love", svg: wrap(`<g transform="translate(-8 6) scale(.62)"><path d="${heartPath}" fill="#ffb3c6" ${cut}/><path d="${heartPath}" fill="none" ${line}/></g><g transform="translate(38 30) scale(.62)"><path d="${heartPath}" fill="#ff4d6d" ${cut}/><path d="${heartPath}" fill="none" ${line}/></g>`) },
  { id: "letter", name: "Love letter", category: "Love", svg: wrap(`<rect x="12" y="26" width="76" height="52" rx="6" fill="#fff5f7" ${cut}/><rect x="12" y="26" width="76" height="52" rx="6" fill="none" ${line}/><path d="M12 30 L50 58 L88 30" fill="none" ${line}/><g transform="translate(35 40) scale(.3)"><path d="${heartPath}" fill="#ff4d6d" ${line}/></g>`) },
  { id: "lips", name: "Kiss", category: "Love", svg: wrap(`<path d="M10 50 Q26 26 42 36 Q50 30 58 36 Q74 26 90 50 Q74 76 50 76 Q26 76 10 50Z" fill="#e5383b" ${cut}/><path d="M10 50 Q26 26 42 36 Q50 30 58 36 Q74 26 90 50 Q74 76 50 76 Q26 76 10 50Z" fill="none" ${line}/><path d="M12 50 Q50 58 88 50" fill="none" ${line}/>`) },
  // Party
  { id: "star", name: "Star", category: "Party", svg: wrap(`<path d="${starPath(50, 52, 42)}" fill="#ffd60a" ${cut}/><path d="${starPath(50, 52, 42)}" fill="none" ${line}/>`) },
  { id: "sparkles", name: "Sparkles", category: "Party", svg: wrap(`<path d="${sparklePath(40, 56, 32)}" fill="#ffe66d" ${cut}/><path d="${sparklePath(40, 56, 32)}" fill="none" ${line}/><path d="${sparklePath(76, 24, 16)}" fill="#fff" ${cut}/><path d="${sparklePath(76, 24, 16)}" fill="none" ${line}/>`) },
  { id: "balloon", name: "Balloon", category: "Party", svg: wrap(`<path d="M50 70 Q48 84 56 94" fill="none" ${line}/><ellipse cx="50" cy="40" rx="26" ry="31" fill="#4cc9f0" ${cut}/><ellipse cx="50" cy="40" rx="26" ry="31" fill="none" ${line}/><path d="M45 70 L55 70 L50 76Z" fill="#4cc9f0" ${line}/><path d="M36 26 Q40 18 48 17" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".85"/>`) },
  { id: "cake", name: "Cake", category: "Party", svg: wrap(`<rect x="18" y="48" width="64" height="38" rx="6" fill="#ffc8dd" ${cut}/><rect x="18" y="48" width="64" height="38" rx="6" fill="none" ${line}/><path d="M18 60 Q26 68 34 60 Q42 68 50 60 Q58 68 66 60 Q74 68 82 60" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/><rect x="46" y="28" width="8" height="20" rx="2" fill="#bde0fe" ${line}/><path d="M50 14 Q57 22 50 27 Q43 22 50 14Z" fill="#ffb703" ${line}/>`) },
  { id: "partyhat", name: "Party hat", category: "Party", svg: wrap(`<path d="M50 10 L80 84 H20Z" fill="#9b5de5" ${cut}/><path d="M50 10 L80 84 H20Z" fill="none" ${line}/><path d="M38 40 L62 40 M30 60 L70 60" stroke="#fee440" stroke-width="7" stroke-linecap="round"/><circle cx="50" cy="10" r="7" fill="#f15bb5" ${line}/>`) },
  { id: "confetti", name: "Confetti", category: "Party", svg: wrap(`<g ${line}><rect x="14" y="20" width="12" height="20" rx="3" fill="#f15bb5" transform="rotate(-20 20 30)"/><rect x="62" y="12" width="12" height="20" rx="3" fill="#00bbf9" transform="rotate(25 68 22)"/><circle cx="46" cy="48" r="8" fill="#fee440"/><rect x="20" y="62" width="12" height="20" rx="3" fill="#00f5d4" transform="rotate(35 26 72)"/><path d="M64 60 L84 64 L72 80Z" fill="#9b5de5"/></g>`) },
  // Cute
  { id: "bow", name: "Bow", category: "Cute", svg: wrap(`<path d="M50 50 L14 26 Q6 50 14 74Z M50 50 L86 26 Q94 50 86 74Z" fill="#ff8fab" ${cut}/><path d="M50 50 L14 26 Q6 50 14 74Z M50 50 L86 26 Q94 50 86 74Z" fill="none" ${line}/><path d="M44 54 L36 88 M56 54 L64 88" ${line} stroke-width="5"/><circle cx="50" cy="50" r="10" fill="#fb6f92" ${line}/>`) },
  { id: "flower", name: "Flower", category: "Cute", svg: wrap(`<g fill="#ffffff" ${line}>${[0, 72, 144, 216, 288].map((r) => `<ellipse cx="50" cy="26" rx="15" ry="20" transform="rotate(${r} 50 50)"/>`).join("")}</g><circle cx="50" cy="50" r="13" fill="#ffd166" ${line}/>`) },
  { id: "cloud", name: "Cloud", category: "Cute", svg: wrap(`<path d="M24 74 Q8 74 10 58 Q12 44 28 46 Q30 26 50 26 Q68 26 72 42 Q90 40 90 58 Q90 74 74 74Z" fill="#fff" ${cut}/><path d="M24 74 Q8 74 10 58 Q12 44 28 46 Q30 26 50 26 Q68 26 72 42 Q90 40 90 58 Q90 74 74 74Z" fill="none" ${line}/><circle cx="40" cy="56" r="3" fill="${INK}"/><circle cx="60" cy="56" r="3" fill="${INK}"/><path d="M45 63 Q50 67 55 63" fill="none" ${line}/><circle cx="33" cy="62" r="4" fill="#ffafcc"/><circle cx="67" cy="62" r="4" fill="#ffafcc"/>`) },
  { id: "rainbow", name: "Rainbow", category: "Cute", svg: wrap(`<g fill="none" stroke-linecap="round"><path d="M14 74 A36 36 0 0 1 86 74" stroke="#fff" stroke-width="34"/><path d="M14 74 A36 36 0 0 1 86 74" stroke="#ff595e" stroke-width="8"/><path d="M22 74 A28 28 0 0 1 78 74" stroke="#ffca3a" stroke-width="8"/><path d="M30 74 A20 20 0 0 1 70 74" stroke="#8ac926" stroke-width="8"/><path d="M38 74 A12 12 0 0 1 62 74" stroke="#1982c4" stroke-width="8"/></g>`) },
  { id: "smiley", name: "Smiley", category: "Cute", svg: wrap(`<circle cx="50" cy="50" r="38" fill="#ffd60a" ${cut}/><circle cx="50" cy="50" r="38" fill="none" ${line}/><ellipse cx="38" cy="42" rx="4" ry="7" fill="${INK}"/><ellipse cx="62" cy="42" rx="4" ry="7" fill="${INK}"/><path d="M30 58 Q50 78 70 58" fill="none" ${line} stroke-width="4"/>`) },
  { id: "catface", name: "Kitty", category: "Cute", svg: wrap(`<path d="M18 40 L22 12 L42 28 Q50 26 58 28 L78 12 L82 40 Q90 76 50 82 Q10 76 18 40Z" fill="#fff" ${cut}/><path d="M18 40 L22 12 L42 28 Q50 26 58 28 L78 12 L82 40 Q90 76 50 82 Q10 76 18 40Z" fill="none" ${line}/><circle cx="38" cy="50" r="4" fill="${INK}"/><circle cx="62" cy="50" r="4" fill="${INK}"/><path d="M46 60 L50 64 L54 60" fill="none" ${line}/><path d="M10 56 L30 58 M10 66 L30 62 M90 56 L70 58 M90 66 L70 62" ${line} stroke-width="2"/>`) },
  // Words
  { id: "omg", name: "OMG", category: "Words", svg: bubble("OMG!", "#ff006e") },
  { id: "bff", name: "BFF", category: "Words", svg: bubble("BFF", "#3a86ff") },
  { id: "yay", name: "YAY", category: "Words", svg: bubble("YAY!", "#ffbe0b", INK) },
  { id: "love", name: "LOVE", category: "Words", svg: bubble("LOVE", "#ef233c", "#fff", 24) },
  { id: "xoxo", name: "XOXO", category: "Words", svg: badge("XOXO", "#ffc8dd") },
  { id: "cheers", name: "Cheers", category: "Words", svg: badge("CHEERS", "#caffbf", INK, 17) },
  { id: "besties", name: "Besties", category: "Words", svg: badge("BESTIES", "#bdb2ff", INK, 16) },
  // Events
  { id: "gradcap", name: "Grad cap", category: "Events", svg: wrap(`<path d="M50 20 L94 38 L50 56 L6 38Z" fill="${INK}" ${cut}/><path d="M26 46 V64 Q50 78 74 64 V46 L50 56Z" fill="#2b2d42" ${line} stroke="#fff"/><path d="M50 20 L94 38 L50 56 L6 38Z" fill="none" stroke="#fff" stroke-width="2"/><path d="M86 42 V66" stroke="#ffd60a" stroke-width="4"/><circle cx="86" cy="70" r="5" fill="#ffd60a"/>`) },
  { id: "diploma", name: "Diploma", category: "Events", svg: wrap(`<rect x="10" y="38" width="80" height="26" rx="13" fill="#fdf0d5" ${cut}/><rect x="10" y="38" width="80" height="26" rx="13" fill="none" ${line}/><rect x="44" y="34" width="12" height="34" fill="#d62828" ${line}/><path d="M46 68 L42 84 L50 78 L58 84 L54 68" fill="#d62828" ${line}/>`) },
  { id: "rings", name: "Rings", category: "Events", svg: wrap(`<circle cx="38" cy="58" r="22" fill="none" stroke="#fff" stroke-width="16"/><circle cx="62" cy="58" r="22" fill="none" stroke="#fff" stroke-width="16"/><circle cx="38" cy="58" r="22" fill="none" stroke="#e9c46a" stroke-width="7"/><circle cx="62" cy="58" r="22" fill="none" stroke="#e9c46a" stroke-width="7"/><path d="M56 20 L62 12 L68 20 L62 30Z" fill="#bde0fe" ${line}/>`) },
  { id: "champagne", name: "Champagne", category: "Events", svg: wrap(`<g ${cut}><path d="M30 14 H50 L46 46 Q40 54 34 46Z" fill="#ffe8a3"/><path d="M50 18 H70 L66 50 Q60 58 54 50Z" fill="#ffe8a3"/></g><g fill="none" ${line}><path d="M30 14 H50 L46 46 Q40 54 34 46Z"/><path d="M50 18 H70 L66 50 Q60 58 54 50Z"/><path d="M40 52 V82 M30 84 H50 M60 56 V86 M50 88 H70"/></g><circle cx="44" cy="8" r="3" fill="#ffd60a"/><circle cx="60" cy="6" r="2.5" fill="#ffd60a"/>`) },
  { id: "crown", name: "Crown", category: "Events", svg: wrap(`<path d="M12 74 L16 30 L34 50 L50 22 L66 50 L84 30 L88 74Z" fill="#ffd60a" ${cut}/><path d="M12 74 L16 30 L34 50 L50 22 L66 50 L84 30 L88 74Z" fill="none" ${line}/><circle cx="50" cy="60" r="6" fill="#ef233c" ${line}/><circle cx="30" cy="64" r="4" fill="#4cc9f0" ${line}/><circle cx="70" cy="64" r="4" fill="#4cc9f0" ${line}/>`) },
  // Retro
  { id: "camera", name: "Camera", category: "Retro", svg: wrap(`<rect x="10" y="28" width="80" height="54" rx="10" fill="#f4f1de" ${cut}/><rect x="10" y="28" width="80" height="54" rx="10" fill="none" ${line}/><rect x="22" y="20" width="18" height="10" rx="3" fill="${INK}"/><circle cx="50" cy="55" r="17" fill="${INK}"/><circle cx="50" cy="55" r="10" fill="#4a4e69"/><circle cx="46" cy="51" r="3" fill="#fff"/><circle cx="78" cy="38" r="4" fill="#d42a24"/>`) },
  { id: "film", name: "Film", category: "Retro", svg: wrap(`<rect x="6" y="26" width="88" height="48" rx="4" fill="${INK}" ${cut}/><g fill="#fff">${[12, 26, 40, 54, 68, 82].map((x) => `<rect x="${x}" y="30" width="7" height="6" rx="1"/><rect x="${x}" y="64" width="7" height="6" rx="1"/>`).join("")}</g><rect x="14" y="40" width="32" height="20" fill="#ffafcc"/><rect x="54" y="40" width="32" height="20" fill="#a2d2ff"/>`) },
  { id: "shades", name: "Shades", category: "Retro", svg: wrap(`<path d="M6 40 H94 V46 H88 Q86 70 66 68 Q54 66 54 48 H46 Q46 66 34 68 Q14 70 12 46 H6Z" fill="${INK}" ${cut}/><path d="M18 48 Q20 60 32 60" stroke="#ff006e" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M60 48 Q62 60 74 60" stroke="#3a86ff" stroke-width="4" fill="none" stroke-linecap="round"/>`) },
  { id: "bolt", name: "Bolt", category: "Retro", svg: wrap(`<path d="M58 6 L22 56 H46 L38 94 L80 40 H54Z" fill="#ffd60a" ${cut}/><path d="M58 6 L22 56 H46 L38 94 L80 40 H54Z" fill="none" ${line}/>`) },
  { id: "disco", name: "Disco", category: "Retro", svg: wrap(`<circle cx="50" cy="54" r="34" fill="#ced4da" ${cut}/><g stroke="#868e96" stroke-width="2" fill="none"><circle cx="50" cy="54" r="34"/><path d="M16 54 H84 M20 38 H80 M20 70 H80 M50 20 V88 M32 24 Q24 54 32 84 M68 24 Q76 54 68 84"/></g><rect x="36" y="38" width="10" height="10" fill="#fff"/><rect x="58" y="58" width="10" height="10" fill="#e9ecef"/><path d="M50 6 V20" ${line}/><path d="${sparklePath(84, 20, 10)}" fill="#fff" ${line} stroke-width="2"/>`) },
];

export function getSticker(id: string) {
  return STICKERS.find((s) => s.id === id);
}

export function stickerDataUrl(svg: string) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const imageCache = new Map<string, Promise<HTMLImageElement>>();

export function loadStickerImage(id: string): Promise<HTMLImageElement> | null {
  const def = getSticker(id);
  if (!def || typeof Image === "undefined") return null;
  let p = imageCache.get(id);
  if (!p) {
    p = new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = stickerDataUrl(def.svg);
    });
    imageCache.set(id, p);
  }
  return p;
}

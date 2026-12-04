import { Geist, Geist_Mono, Playfair_Display } from "next/font/google";

export const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
export const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
/** Elegant serif for headings, close to the frames' "Paskong Benby" lettering. */
export const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  style: ["normal", "italic"],
});

export const UI_FONT_VARIABLES = [geistSans.variable, geistMono.variable, playfair.variable].join(" ");

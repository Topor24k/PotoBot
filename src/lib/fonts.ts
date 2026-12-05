import { Bebas_Neue, Fredoka, Geist, Geist_Mono, Playfair_Display } from "next/font/google";

export const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
export const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
/** Elegant serif for headings, close to the frames' "Paskong Benby" lettering. */
export const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  style: ["normal", "italic"],
});

/** Tall poster capitals: the "Choose your frame" title. */
export const bebas = Bebas_Neue({ variable: "--font-bebas", subsets: ["latin"], weight: "400" });
/** Round, chunky numbers on the frame cards. */
export const fredoka = Fredoka({ variable: "--font-fredoka", subsets: ["latin"], weight: "700" });

export const UI_FONT_VARIABLES = [geistSans.variable, geistMono.variable, playfair.variable, bebas.variable, fredoka.variable].join(" ");

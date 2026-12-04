import type { Viewport } from "next";
import { Kiosk } from "@/components/home/kiosk";

/** The kiosk is ivory paper, unlike the dark phone flow. */
export const viewport: Viewport = { themeColor: "#f4f0e7", colorScheme: "light" };

export default function HomePage() {
  return <Kiosk />;
}

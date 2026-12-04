import type { Metadata, Viewport } from "next";
import { NetworkStatus } from "@/components/site/network-status";
import { Toaster } from "@/components/ui/sonner";
import { UI_FONT_VARIABLES } from "@/lib/fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "BenbyBooth",
    template: "%s · BenbyBooth",
  },
  description: "Scan, pick a frame, strike a pose. Your BenbyBooth photo is saved to the event album and to your phone.",
  applicationName: "BenbyBooth",
  appleWebApp: { capable: true, title: "BenbyBooth", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#0c0e24",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${UI_FONT_VARIABLES} dark h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-card focus:px-4 focus:py-2 focus:text-foreground focus:shadow-lg"
        >
          Skip to content
        </a>
        {children}
        <Toaster position="top-center" richColors closeButton />
        <NetworkStatus />
      </body>
    </html>
  );
}

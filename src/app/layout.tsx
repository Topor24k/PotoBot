import type { Metadata, Viewport } from "next";
import { NetworkStatus } from "@/components/site/network-status";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { UI_FONT_VARIABLES } from "@/lib/fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "POTOBOT — Every Snap Tells a Story",
    template: "%s · POTOBOT",
  },
  description:
    "A DIY digital photobooth in your browser. Take pictures, design your photo strip, download it, and scan its QR code to relive the moment.",
  applicationName: "POTOBOT",
  appleWebApp: { capable: true, title: "POTOBOT", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f2ed" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0b0c" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${UI_FONT_VARIABLES} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script
          // Hide the pre-hydration splash shell for visitors who already saw it this session.
          dangerouslySetInnerHTML={{
            __html: `try{if(sessionStorage.getItem("potobot:splash")==="1"&&location.search.indexOf("intro=1")<0)document.documentElement.dataset.splash="seen"}catch(e){}`,
          }}
        />
      </head>
      <body className="flex min-h-full flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-card focus:px-4 focus:py-2 focus:text-foreground focus:shadow-lg"
        >
          Skip to content
        </a>
        <TooltipProvider delayDuration={300}>{children}</TooltipProvider>
        <Toaster position="top-center" richColors closeButton />
        <NetworkStatus />
      </body>
    </html>
  );
}

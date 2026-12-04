"use client";

import { Camera, Download, Expand, Frame, Minimize, ScanLine } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { FRAMES } from "@/lib/booth/frames";
import { qrMatrix, siteUrl } from "@/lib/qr";
import { cn } from "@/lib/utils";

const STEPS = [
  { icon: ScanLine, title: "Scan the code", body: "Use your phone camera" },
  { icon: Frame, title: "Pick a frame", body: "1, 2, 3 or 4 photos" },
  { icon: Camera, title: "Strike a pose", body: "Timer counts you down" },
  { icon: Download, title: "Save your photo", body: "To your phone and the album" },
];

const noopSubscribe = () => () => {};

/** QR drawn as one SVG path: crisp at any size, no image request. */
function QrCode({ text, className }: { text: string; className?: string }) {
  const { size, d } = useMemo(() => {
    const m = qrMatrix(text);
    let path = "";
    for (let r = 0; r < m.size; r++) for (let c = 0; c < m.size; c++) if (m.get(r, c)) path += `M${c + 2} ${r + 2}h1v1h-1z`;
    return { size: m.size + 4, d: path };
  }, [text]);
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className={className} shapeRendering="crispEdges" role="img" aria-label={`QR code for ${text}`}>
      <rect width={size} height={size} fill="#ffffff" />
      <path d={d} fill="#0c0e24" />
    </svg>
  );
}

/** Keep the laptop screen on while the kiosk is showing. */
function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    const acquire = async () => {
      try {
        if (document.visibilityState === "visible" && "wakeLock" in navigator) lock = await navigator.wakeLock.request("screen");
      } catch {
        /* not allowed here; the screen may still sleep */
      }
    };
    void acquire();
    const onVis = () => document.visibilityState === "visible" && void acquire();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      void lock?.release().catch(() => undefined);
    };
  }, []);
}

function useFullscreen() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const sync = () => setOn(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  const supported = useSyncExternalStore(noopSubscribe, () => Boolean(document.fullscreenEnabled), () => false);
  const toggle = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen().catch(() => undefined);
  };
  return { on, supported, toggle };
}

/**
 * The event screen: shown on an open laptop. Guests line up and scan the QR,
 * which opens the booth on their own phone.
 */
export function Kiosk() {
  useWakeLock();
  const fullscreen = useFullscreen();
  // The address is only known in the browser when NEXT_PUBLIC_SITE_URL isn't set.
  const boothUrl = useSyncExternalStore(noopSubscribe, () => `${siteUrl()}/booth`, () => null);
  const shortUrl = boothUrl?.replace(/^https?:\/\//, "");

  return (
    <main id="main" className="bg-festive sparkles relative flex min-h-svh flex-1 flex-col overflow-hidden lg:h-svh">
      <header className="flex items-center justify-between px-6 pt-6 lg:px-12 lg:pt-[3svh]">
        <Logo markClassName="size-9 lg:size-11" className="[&>span:last-child]:text-2xl lg:[&>span:last-child]:text-3xl" />
        {fullscreen.supported && (
          <Button
            variant="ghost"
            onClick={fullscreen.toggle}
            className="hidden h-10 rounded-full px-4 text-sm text-muted-foreground hover:bg-white/10 hover:text-foreground lg:inline-flex"
          >
            {fullscreen.on ? <Minimize aria-hidden="true" /> : <Expand aria-hidden="true" />}
            {fullscreen.on ? "Exit full screen" : "Full screen"}
          </Button>
        )}
      </header>

      <div className="mx-auto grid min-h-0 w-full max-w-7xl flex-1 items-center gap-10 px-6 py-8 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16 lg:px-12 lg:py-[2svh]">
        {/* ---------- Message & steps ---------- */}
        <section aria-labelledby="kiosk-title" className="flex flex-col gap-6 lg:gap-[2.4svh]">
          <p className="text-sm font-semibold uppercase tracking-[0.3em] text-brand">Paskong Benby · Photobooth</p>
          <h1 id="kiosk-title" className="text-gold-glow text-5xl font-bold leading-[1.02] tracking-tight sm:text-6xl lg:text-[clamp(3rem,9svh,5rem)]">
            Scan to take your <span className="italic text-brand">photo</span>
          </h1>
          <p className="max-w-xl text-lg text-muted-foreground lg:text-[clamp(1rem,2.5svh,1.3rem)]">
            Open your phone&apos;s camera and point it at the code. Pick a frame, strike a pose, and your photo is saved to your phone and the
            event album.
          </p>

          <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:gap-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-sm lg:p-[1.8svh]">
                <div className="flex items-center gap-2">
                  <span className="grid size-7 place-items-center rounded-full bg-brand font-mono text-xs font-bold text-brand-foreground">
                    {i + 1}
                  </span>
                  <s.icon aria-hidden="true" className="size-5 text-brand" />
                </div>
                <p className="mt-3 font-semibold leading-tight">{s.title}</p>
                <p className="mt-1 text-sm leading-snug text-muted-foreground">{s.body}</p>
              </li>
            ))}
          </ol>

          <div className="hidden items-end gap-3 lg:flex" aria-label="Frames to choose from">
            {FRAMES.map((f, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={f.id}
                src={f.thumb}
                alt={`${f.name} frame`}
                width={f.width}
                height={f.height}
                className="animate-float-y h-[17svh] w-auto rounded-md shadow-[0_18px_40px_-12px_rgb(0_0_0/0.7)]"
                style={{ animationDelay: `${i * -1.6}s`, ["--r" as string]: `${(i - 1.5) * 2}deg` }}
              />
            ))}
          </div>
        </section>

        {/* ---------- QR ---------- */}
        <section aria-labelledby="scan-title" className="flex flex-col items-center">
          <div className="hidden w-full max-w-md flex-col items-center rounded-[2rem] bg-white p-6 text-[#0c0e24] shadow-[0_30px_80px_-20px_rgb(0_0_0/0.8)] ring-4 ring-brand/70 md:flex lg:p-[3svh]">
            <h2 id="scan-title" className="text-center font-heading text-2xl font-bold lg:text-3xl">
              Point your phone camera here
            </h2>
            <div className="mt-[2.4svh] aspect-square w-full max-w-[min(100%,48svh)]">
              {boothUrl ? <QrCode text={boothUrl} className="size-full" /> : <div className="size-full animate-pulse rounded-xl bg-[#e9e7f2]" />}
            </div>
            <p className="mt-4 text-center text-sm font-medium text-[#3d3f5c]">
              No QR scanner? Type <span className="font-mono font-semibold text-[#0c0e24]">{shortUrl ?? "…"}</span>
            </p>
          </div>

          {/* Phones can't scan their own screen: open the booth right here instead. */}
          <div className="flex w-full flex-col items-center gap-3 md:hidden">
            <h2 id="scan-title-phone" className="sr-only">
              On your phone already
            </h2>
            <Button asChild className="h-14 w-full max-w-sm rounded-full text-base font-semibold">
              <Link href="/booth">
                <Camera aria-hidden="true" /> Open the photobooth
              </Link>
            </Button>
            <p className="text-sm text-muted-foreground">You&apos;re on a phone, so there&apos;s nothing to scan.</p>
          </div>
        </section>
      </div>

      <footer className={cn("px-6 pb-6 text-center text-xs text-muted-foreground lg:px-12 lg:pb-[2.5svh]")}>
        December 11, 2026 · Omegrand Buffet &amp; Events Place · Davao City
      </footer>
    </main>
  );
}

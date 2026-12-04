"use client";

/* eslint-disable @next/next/no-img-element */
import { ArrowRight, Expand, Minimize } from "lucide-react";
import Link from "next/link";
import { type CSSProperties, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { LogoEditorial } from "@/components/brand/logo";
import { FRAMES } from "@/lib/booth/frames";
import { qrMatrix, siteUrl } from "@/lib/qr";
import { cn } from "@/lib/utils";

/*
 * Editorial kiosk: ivory paper on the left (headline, steps, the four frames laid out like prints),
 * a burgundy "invitation" panel on the right holding the QR code. Sized in svh so it fills a laptop
 * screen exactly, from 1366×768 up to 1920×1080.
 */

/** Small spaced capitals: event label, section labels, footer labels. */
const LABEL = "font-sans text-[clamp(0.68rem,1.15svh,0.8rem)] font-medium uppercase tracking-[0.28em]";

const STEPS = ["Scan with your phone", "Choose your frame", "Pose for the timer"];

const EVENT = [
  { label: "Date", value: "December 11, 2026" },
  { label: "Venue", value: "Omegrand Buffet & Events Place" },
  { label: "City", value: "Davao City" },
];

/** Width-to-height of all four frames side by side at the same height. */
const FRAMES_RATIO = FRAMES.reduce((sum, f) => sum + f.width / f.height, 0);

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
      <rect width={size} height={size} className="fill-ivory" />
      <path d={d} className="fill-charcoal" />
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
    <main
      id="main"
      className="grid min-h-svh flex-1 bg-ivory text-charcoal [color-scheme:light] lg:h-svh lg:min-h-[42rem] lg:grid-cols-[minmax(0,1fr)_minmax(0,0.66fr)]"
      style={
        {
          "--px": "clamp(1.5rem, 3.6vw, 4.5rem)",
          "--py": "clamp(1.25rem, 3svh, 2.5rem)",
          "--gap": "clamp(0.75rem, 1.4vw, 1.75rem)",
        } as CSSProperties
      }
    >
      {/* ================= Left page: the story ================= */}
      <div className="flex min-h-0 flex-col px-(--px) py-(--py)">
        <header className="flex items-center justify-between gap-6 border-b border-charcoal/15 pb-[clamp(0.75rem,1.8svh,1.25rem)]">
          <LogoEditorial />
          <p className={cn(LABEL, "hidden text-taupe sm:block")}>Benby Group of Companies</p>
        </header>

        <div className="flex min-h-0 flex-1 flex-col gap-[clamp(1.25rem,3svh,2.5rem)] pb-[clamp(1rem,2.4svh,2rem)] pt-[clamp(1.25rem,3.4svh,2.75rem)]">
          <section aria-labelledby="kiosk-title">
            <p className={cn(LABEL, "flex items-center gap-4 text-burgundy")}>
              <span aria-hidden="true" className="h-px w-10 bg-burgundy" />
              Paskong Benby · The Photobooth
            </p>
            {/* headline with the intro set beside it, bottom-aligned, like a magazine opener */}
            <div className="mt-[clamp(0.75rem,2svh,1.5rem)] flex flex-col gap-[clamp(0.9rem,2.2svh,1.5rem)] lg:flex-row lg:items-end lg:justify-between lg:gap-[clamp(2rem,3.5vw,4rem)]">
              <h1
                id="kiosk-title"
                className="shrink-0 font-heading text-[clamp(3.25rem,min(10svh,7vw),8.5rem)] font-normal leading-[0.92] tracking-[-0.02em]"
              >
                Step into
                <br />
                <em className="italic text-burgundy">the frame.</em>
              </h1>
              <p className="max-w-[34ch] text-[clamp(1.05rem,2.2svh,1.4rem)] leading-relaxed text-taupe lg:border-l lg:border-champagne lg:pb-[0.35em] lg:pl-[clamp(1rem,1.6vw,1.75rem)]">
                Scan, choose a frame, and pose. Your photo goes to your phone and the event album.
              </p>
            </div>
          </section>

          {/* Phones can't scan their own screen: open the booth right here instead. */}
          <div className="flex flex-col gap-3 md:hidden">
            <Link
              href="/booth"
              className="inline-flex h-14 items-center justify-center gap-3 rounded-[2px] bg-burgundy px-6 text-base font-medium tracking-wide text-ivory transition-colors hover:bg-burgundy/90 focus-visible:outline-charcoal"
            >
              Open the photobooth <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
            <p className="text-center text-sm text-taupe">You&apos;re on a phone, so there&apos;s nothing to scan.</p>
          </div>

          <ol className="grid gap-4 border-t border-charcoal/15 sm:grid-cols-3 sm:gap-0 sm:[&>li+li]:border-l sm:[&>li+li]:border-charcoal/15 sm:[&>li+li]:pl-[clamp(1rem,1.6vw,1.75rem)]">
            {STEPS.map((step, i) => (
              <li key={step} className="flex items-baseline gap-3 pt-[clamp(0.9rem,2svh,1.25rem)] sm:pr-[clamp(1rem,1.6vw,1.75rem)]">
                <span aria-hidden="true" className="font-heading text-[clamp(1.35rem,2.8svh,1.9rem)] italic leading-none text-burgundy">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="text-[clamp(1rem,2svh,1.25rem)] font-medium">{step}</span>
              </li>
            ))}
          </ol>

          <section aria-labelledby="frames-title" className="flex min-h-0 flex-col lg:min-h-40 lg:flex-1">
            <h2 id="frames-title" className={cn(LABEL, "flex items-center gap-4 text-taupe")}>
              Four frames to choose from
              <span aria-hidden="true" className="h-px flex-1 bg-charcoal/15" />
            </h2>
            <div className="mt-[clamp(0.9rem,2svh,1.5rem)] min-h-0 lg:flex-1 lg:[container-type:size]">
              <ul
                className="flex items-end gap-(--gap) lg:max-w-[calc((100cqh-2.5rem)*var(--ratio)+3*var(--gap))]"
                style={{ "--ratio": FRAMES_RATIO } as CSSProperties}
              >
                {FRAMES.map((f) => (
                  <li key={f.id} style={{ flex: `${f.width / f.height} 1 0%` }} className="min-w-0">
                    {/* the photo holes are see-through: sand shows in them like blank paper */}
                    <img src={f.thumb} alt="" width={f.width} height={f.height} className="block h-auto w-full rounded-[2px] bg-sand shadow-print" />
                    <p className="mt-3 flex items-baseline gap-2 whitespace-nowrap">
                      <span className="font-heading text-[clamp(1.05rem,2svh,1.3rem)] italic leading-none text-burgundy">{f.count}</span>
                      <span className={cn(LABEL, "tracking-[0.2em] text-taupe")}>{f.count === 1 ? "photo" : "photos"}</span>
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </div>

        <footer className="border-t border-charcoal/15 pt-[clamp(0.75rem,1.8svh,1.25rem)]">
          <dl className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-between sm:gap-x-8">
            {EVENT.map((e) => (
              <div key={e.label} className="flex items-baseline gap-3">
                <dt className={cn(LABEL, "text-taupe")}>{e.label}</dt>
                <dd className="font-heading text-[clamp(1rem,2.1svh,1.3rem)]">{e.value}</dd>
              </div>
            ))}
          </dl>
        </footer>
      </div>

      {/* ================= Right page: the invitation with the QR ================= */}
      <section
        aria-labelledby="scan-title"
        className="relative hidden flex-col items-center justify-center bg-burgundy px-(--px) py-[clamp(3.5rem,9svh,6rem)] text-ivory md:flex"
        style={{ "--inset": "clamp(0.9rem, 1.5vw, 1.6rem)" } as CSSProperties}
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-(--inset) border border-champagne/55" />

        {fullscreen.supported && (
          <button
            type="button"
            onClick={fullscreen.toggle}
            className="absolute right-[calc(var(--inset)+0.75rem)] top-[calc(var(--inset)+0.75rem)] hidden items-center gap-2 px-3 py-2 text-[0.7rem] font-medium uppercase tracking-[0.24em] text-ivory/80 transition-colors hover:text-ivory focus-visible:outline-ivory lg:inline-flex"
          >
            {fullscreen.on ? <Minimize aria-hidden="true" className="size-3.5" /> : <Expand aria-hidden="true" className="size-3.5" />}
            {fullscreen.on ? "Exit full screen" : "Full screen"}
          </button>
        )}

        <div className="w-[min(100%,50svh)] bg-ivory p-[7%] outline-1 outline-offset-[-0.6rem] outline-champagne/80">
          <div className="aspect-square w-full">
            {boothUrl ? <QrCode text={boothUrl} className="block size-full" /> : <div className="size-full bg-sand" />}
          </div>
        </div>

        <h2 id="scan-title" className="mt-[clamp(1.5rem,4.4svh,3rem)] text-center font-heading text-[clamp(2.25rem,5.6svh,4.25rem)] font-normal leading-none">
          Scan to <em className="italic text-champagne">begin</em>
        </h2>
        <p className="mt-[clamp(0.75rem,1.8svh,1.1rem)] max-w-[32ch] text-center text-[clamp(0.95rem,1.9svh,1.2rem)] leading-relaxed text-ivory/85">
          Open your phone&apos;s camera, point it at the code, then tap the link that appears.
        </p>

        <div className="mt-[clamp(1.25rem,3.4svh,2.25rem)] w-[min(100%,50svh)]">
          <p className={cn(LABEL, "flex items-center gap-4 text-ivory/80")}>
            <span aria-hidden="true" className="h-px flex-1 bg-champagne/55" />
            No scanner? Type
            <span aria-hidden="true" className="h-px flex-1 bg-champagne/55" />
          </p>
          <p className="mt-2 break-all text-center font-mono text-[clamp(0.95rem,2svh,1.25rem)] text-ivory">{shortUrl ?? "…"}</p>
        </div>
      </section>
    </main>
  );
}

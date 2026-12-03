import { Camera, Download, Palette, ScanLine, Sticker } from "lucide-react";
import Link from "next/link";
import { LogoMark, Wordmark } from "@/components/brand/logo";
import { PAGE_GUTTER } from "@/components/site/page-gutter";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const STEPS = [
  { icon: Camera, title: "Take pictures", body: "1–8 shots, 5/10/15 s timer, auto or manual." },
  { icon: Palette, title: "Customize", body: "Templates, layouts, filters and colors." },
  { icon: Sticker, title: "Make it yours", body: "Captions, dates, stickers and text." },
  { icon: Download, title: "Save & download", body: "High-res PNG or JPG, plus an online copy." },
  { icon: ScanLine, title: "Scan & relive", body: "The QR on your print opens the original." },
];

export function HowItWorks() {
  return (
    <section id="how" className="scroll-mt-20 border-y border-border bg-card py-20 sm:py-24" aria-labelledby="how-title">
      <div className={PAGE_GUTTER}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <h2 id="how-title" className="text-display text-4xl sm:text-6xl">
            How to use POTOBOT
          </h2>
          <p className="max-w-sm text-muted-foreground">Five steps, about two minutes, no sign-up needed to start.</p>
        </div>
        <ol className="mt-12 grid gap-px overflow-hidden rounded-3xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-5">
          {STEPS.map((s, i) => (
            <li key={s.title} className="flex flex-col gap-6 bg-card p-6 sm:p-7">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold tracking-[0.18em] text-muted-foreground">STEP.0{i + 1}</span>
                <s.icon aria-hidden="true" className="size-6 stroke-[1.6]" />
              </div>
              <div>
                <h3 className="font-heading text-xl font-bold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function CtaBand() {
  return (
    <section className={cn("py-20", PAGE_GUTTER)} aria-labelledby="cta-title">
      <div className="relative overflow-hidden rounded-[2rem] bg-brand px-6 py-16 text-center text-brand-foreground sm:py-20">
        <div className="paper-grain absolute inset-0 opacity-50" aria-hidden="true" />
        <h2 id="cta-title" className="text-display extrude-red relative text-5xl sm:text-7xl">
          Ready when you are.
        </h2>
        <p className="relative mx-auto mt-4 max-w-md text-brand-foreground/90">
          Grab your friends, find good light, and press start.
        </p>
        <Button asChild className="relative mt-8 h-14 rounded-full bg-white px-8 text-base font-semibold text-[#121212] hover:bg-white/90">
          <Link href="/booth">
            <Camera aria-hidden="true" className="size-5" />
            Start taking pictures
          </Link>
        </Button>
      </div>
    </section>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div
        className={cn(
          "flex flex-col gap-6 py-10 pb-[max(2.5rem,env(safe-area-inset-bottom))] sm:flex-row sm:items-center sm:justify-between",
          PAGE_GUTTER,
        )}
      >
        <div className="flex items-center gap-3">
          <LogoMark className="size-8" />
          <div>
            <Wordmark className="text-base" />
            <p className="text-sm text-muted-foreground">Every snap tells a story.</p>
          </div>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <Link className="underline-offset-4 hover:underline" href="/booth">
            Photobooth
          </Link>
          <Link className="underline-offset-4 hover:underline" href="/gallery">
            My gallery
          </Link>
          <Link className="underline-offset-4 hover:underline" href="/login">
            Sign in
          </Link>
          <Link className="underline-offset-4 hover:underline" href="/?intro=1">
            Replay intro
          </Link>
        </nav>
      </div>
    </footer>
  );
}

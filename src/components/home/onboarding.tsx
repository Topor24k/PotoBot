"use client";

import { ArrowLeft, ArrowRight, Camera, Download, Palette, QrCode, Sticker } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { LogoMark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const STEPS = [
  {
    icon: Camera,
    title: "Take pictures",
    body: "Use your phone, tablet or laptop camera. Pick 1 to 8 shots and a 5, 10 or 15 second timer.",
    tint: "bg-brand text-brand-foreground",
  },
  {
    icon: Palette,
    title: "Customize",
    body: "Choose a template, layout and filter, then change frame colors and backgrounds.",
    tint: "bg-lavender text-[#1d1640]",
  },
  {
    icon: Sticker,
    title: "Make it yours",
    body: "Add a caption, the date, stickers and your own text anywhere on the strip.",
    tint: "bg-[#ffd166] text-[#3d3020]",
  },
  {
    icon: Download,
    title: "Save & download",
    body: "Download a high-resolution PNG or JPG, or save it to your online gallery.",
    tint: "bg-foreground text-background",
  },
  {
    icon: QrCode,
    title: "Scan & relive",
    body: "Every finished strip gets its own QR code. Scan the printed copy to open the digital version.",
    tint: "bg-[#95d5b2] text-[#1b4332]",
  },
];

export function Onboarding({ onDone }: { onDone: () => void }) {
  const [index, setIndex] = useState(0);
  const [dir, setDir] = useState(1);
  const reduce = useReducedMotion();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const last = index === STEPS.length - 1;

  const go = useCallback(
    (next: number) => {
      if (next < 0 || next >= STEPS.length) return;
      setDir(next > index ? 1 : -1);
      setIndex(next);
    },
    [index],
  );

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, [index]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(index + 1);
      if (e.key === "ArrowLeft") go(index - 1);
      if (e.key === "Escape") onDone();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, index, onDone]);

  const step = STEPS[index];
  const Icon = step.icon;

  return (
    <motion.div
      className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-background"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      initial={reduce ? false : { clipPath: "inset(0 50% 0 50%)" }}
      animate={{ clipPath: "inset(0 0% 0 0%)" }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="paper-grain pointer-events-none absolute inset-0" />
      <div className="relative mx-auto flex w-full max-w-5xl items-center justify-between px-4 pt-[max(1rem,env(safe-area-inset-top))] sm:px-6">
        <div className="flex items-center gap-2">
          <LogoMark className="size-8" />
          <span className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">How it works</span>
        </div>
        <Button variant="ghost" className="h-11 rounded-full px-4" onClick={onDone}>
          Skip
        </Button>
      </div>

      <div className="relative mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center gap-6 px-6 py-4 landscape:flex-row landscape:gap-10 md:flex-row md:gap-16">
        <div className="perspective-near relative grid w-full max-w-[min(19rem,40svh)] shrink-0 place-items-center md:max-w-[min(24rem,52svh)]">
          <AnimatePresence mode="popLayout" custom={dir} initial={false}>
            <motion.div
              key={index}
              custom={dir}
              drag={reduce ? false : "x"}
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.5}
              onDragEnd={(_, info) => {
                if (info.offset.x < -60) go(index + 1);
                else if (info.offset.x > 60) go(index - 1);
              }}
              initial={reduce ? { opacity: 0 } : { opacity: 0, rotateY: dir * 55, x: dir * 80, scale: 0.9 }}
              animate={{ opacity: 1, rotateY: 0, x: 0, scale: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, rotateY: dir * -55, x: dir * -80, scale: 0.9 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="preserve-3d relative aspect-[4/5] w-full cursor-grab touch-pan-y select-none active:cursor-grabbing"
            >
              <div className="absolute inset-0 translate-x-3 translate-y-3 rotate-3 rounded-[2rem] bg-card shadow-sm" />
              <div className={cn("absolute inset-0 flex flex-col justify-between rounded-[2rem] p-7 shadow-xl", step.tint)}>
                <div className="flex items-center justify-between font-mono text-sm font-semibold">
                  <span>STEP.0{index + 1}</span>
                  <span className="opacity-70">0{STEPS.length}</span>
                </div>
                <Icon aria-hidden="true" className="size-[38%] self-center stroke-[1.4]" />
                <div className="flex gap-1.5">
                  {STEPS.map((_, i) => (
                    <span key={i} className={cn("h-1.5 flex-1 rounded-full bg-current", i === index ? "opacity-100" : "opacity-25")} />
                  ))}
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="w-full max-w-md text-center landscape:text-left md:text-left">
          <p className="mb-3 font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground" aria-live="polite">
            Step {index + 1} of {STEPS.length}
          </p>
          <h2
            id="onboarding-title"
            ref={headingRef}
            tabIndex={-1}
            className="text-display text-4xl outline-none short:text-3xl sm:text-5xl"
          >
            {step.title}
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-muted-foreground short:mt-2 short:text-base">{step.body}</p>
        </div>
      </div>

      <div className="relative mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <Button
          variant="outline"
          className="h-12 rounded-full px-5"
          onClick={() => go(index - 1)}
          disabled={index === 0}
          aria-label="Previous step"
        >
          <ArrowLeft aria-hidden="true" />
          <span className="hidden sm:inline">Back</span>
        </Button>
        <div className="flex items-center gap-2" role="tablist" aria-label="Onboarding steps">
          {STEPS.map((s, i) => (
            <button
              key={s.title}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={`Step ${i + 1}: ${s.title}`}
              onClick={() => go(i)}
              className="grid size-6 place-items-center rounded-full"
            >
              <span className={cn("block h-2 rounded-full bg-foreground transition-all", i === index ? "w-6" : "w-2 opacity-25")} />
            </button>
          ))}
        </div>
        {last ? (
          <Button className="h-12 rounded-full bg-brand px-6 text-brand-foreground hover:bg-brand/90" onClick={onDone}>
            Get started
            <ArrowRight aria-hidden="true" />
          </Button>
        ) : (
          <Button className="h-12 rounded-full px-6" onClick={() => go(index + 1)}>
            Next
            <ArrowRight aria-hidden="true" />
          </Button>
        )}
      </div>
    </motion.div>
  );
}

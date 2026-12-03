"use client";

import { ArrowDown, Camera } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import { LogoMark } from "@/components/brand/logo";
import { PAGE_GUTTER } from "@/components/site/page-gutter";
import { CssScene } from "@/components/three/css-scene";
import { Button } from "@/components/ui/button";
import { canUse3D } from "@/lib/perf";
import { cn } from "@/lib/utils";

/** Shown while the WebGL bundle downloads, so the hero never looks empty. */
function SceneLoading() {
  return (
    <div className="absolute inset-0 grid place-items-center" aria-hidden="true">
      <div className="grid size-28 place-items-center rounded-[2rem] bg-foreground shadow-2xl motion-safe:animate-pulse sm:size-36">
        <LogoMark className="size-20 text-background sm:size-24 [--background:var(--foreground)]" />
      </div>
    </div>
  );
}

const BoothScene = dynamic(() => import("@/components/three/booth-scene"), { ssr: false, loading: SceneLoading });

export function Hero() {
  const [mode, setMode] = useState<"3d" | "css" | null>(null);
  const reduce = useReducedMotion();
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMode(canUse3D() ? "3d" : "css");
  }, []);

  const rise = (delay: number) =>
    reduce
      ? {}
      : {
          initial: { opacity: 0, y: 24 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] as const },
        };

  return (
    <section className="relative isolate overflow-hidden" aria-labelledby="hero-title">
      <div className="paper-grain pointer-events-none absolute inset-0 -z-10" />
      <div
        className={cn(
          "grid min-h-[calc(100svh-4rem)] w-full grid-rows-[auto_1fr] items-center gap-4 pb-10 lg:grid-cols-2 lg:grid-rows-1 lg:gap-12 lg:pb-16",
          PAGE_GUTTER,
        )}
      >
        <div className="relative z-10 order-2 max-w-xl lg:order-1 xl:max-w-3xl">
          <motion.h1 {...rise(0)} id="hero-title" className="text-display text-[clamp(3rem,10vw,6.25rem)] lg:text-[clamp(4.5rem,7.5vw,9rem)]">
            Every <span className="font-serif font-normal italic tracking-normal text-brand">snap</span> tells a story.
          </motion.h1>
          <motion.p {...rise(0.08)} className="mt-5 max-w-md text-lg leading-relaxed text-muted-foreground xl:max-w-xl xl:text-xl">
            Take pictures with any camera, design your photo strip, and keep a digital copy. Every strip gets a QR code
            that opens the original, even from the printed copy.
          </motion.p>
          <motion.div {...rise(0.16)} className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button
              asChild
              id="start-cta"
              className="h-14 rounded-full bg-brand px-7 text-base font-semibold text-brand-foreground shadow-[0_10px_30px_-10px_var(--brand)] hover:bg-brand/90"
            >
              <Link href="/booth">
                <Camera aria-hidden="true" className="size-5" />
                Start taking pictures
              </Link>
            </Button>
            <Button asChild variant="outline" className="h-14 rounded-full px-6 text-base">
              <Link href="#how">
                How it works
                <ArrowDown aria-hidden="true" />
              </Link>
            </Button>
          </motion.div>
        </div>

        <div className="relative order-1 -mx-4 h-[42svh] min-h-64 sm:-mx-6 lg:order-2 lg:mx-0 lg:h-[min(80svh,900px)]">
          {mode === null && <SceneLoading />}
          {mode === "3d" && <BoothScene variant="hero" className="absolute inset-0" />}
          {mode === "css" && <CssScene className="absolute inset-0" compact />}
        </div>
      </div>
    </section>
  );
}

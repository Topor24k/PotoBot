"use client";

import { motion } from "motion/react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { LogoMark } from "@/components/brand/logo";
import { CssScene } from "@/components/three/css-scene";
import { canUse3D, prefersReducedMotion } from "@/lib/perf";

const BoothScene = dynamic(() => import("@/components/three/booth-scene"), { ssr: false });

/**
 * Animated splash. A booth "curtain" in POTOBOT red with a 3D camera-bot,
 * floating polaroids and strips. Tap anywhere (or wait) to continue.
 */
export function SplashScreen({ onDone }: { onDone: () => void }) {
  const [mode, setMode] = useState<"3d" | "css" | null>(null);
  const [flash, setFlash] = useState(false);
  const finished = useRef(false);

  useEffect(() => {
    // capability check must run in the browser
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMode(canUse3D() ? "3d" : "css");
  }, []);

  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    if (prefersReducedMotion()) return onDone();
    setFlash(true);
    setTimeout(onDone, 260);
  }, [onDone]);

  // Safety net + CSS mode timing
  useEffect(() => {
    const t = setTimeout(finish, mode === "3d" ? 4200 : 2600);
    return () => clearTimeout(t);
  }, [finish, mode]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " " || e.key === "Escape") finish();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [finish]);

  return (
    <div
      className="fixed inset-0 z-[60] overflow-hidden bg-brand text-white"
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to POTOBOT"
      onClick={finish}
    >
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(120% 80% at 50% 35%, rgba(255,255,255,0.16), transparent 60%), radial-gradient(90% 60% at 50% 110%, rgba(0,0,0,0.35), transparent 70%)",
        }}
      />
      <div className="paper-grain absolute inset-0 opacity-60" />

      {mode === "3d" && <BoothScene variant="splash" onIntroDone={() => setTimeout(finish, 900)} className="absolute inset-0" />}
      {mode === "css" && <CssScene className="absolute inset-0 opacity-90" />}

      <div className="pointer-events-none absolute inset-x-0 top-[58%] flex flex-col items-center px-6 sm:top-[60%]">
        <motion.h1
          initial={{ opacity: 0, y: 30, rotateX: 55, scale: 0.92 }}
          animate={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
          transition={{ duration: 1, delay: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="text-display extrude-red text-[clamp(3.5rem,15vw,9rem)] text-white"
          style={{ transformPerspective: 800 }}
        >
          POTOBOT
        </motion.h1>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, delay: 1.25 }}
        className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 px-6 pb-[max(2rem,env(safe-area-inset-bottom))]"
      >
        <p className="text-center text-base font-medium tracking-wide text-white/95 sm:text-lg">
          <span className="font-heading font-extrabold">POTOBOT</span> — Every{" "}
          <span className="font-serif text-xl italic sm:text-2xl">Snap</span> Tells a Story.
        </p>
        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.2em] text-white/75">
          <span className="animate-rec inline-block size-2 rounded-full bg-white" />
          Tap to start
        </div>
      </motion.div>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          finish();
        }}
        className="absolute right-4 top-[max(1rem,env(safe-area-inset-top))] inline-flex h-11 items-center gap-2 rounded-full bg-white/15 px-4 text-sm font-semibold text-white backdrop-blur hover:bg-white/25"
      >
        Skip
      </button>

      <div className="absolute left-4 top-[max(1rem,env(safe-area-inset-top))] flex items-center gap-2 text-white/90">
        <LogoMark className="size-7 text-white [--background:var(--brand)] [--brand:#fff]" />
      </div>

      {flash && <div className="animate-flash pointer-events-none absolute inset-0 bg-white" />}
    </div>
  );
}

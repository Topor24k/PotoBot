"use client";

import { AnimatePresence } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import { Onboarding } from "./onboarding";
import { SplashScreen } from "./splash-screen";

const SPLASH_KEY = "potobot:splash";
const ONBOARD_KEY = "potobot:onboarded";

/**
 * Splash (once per browser session) → onboarding (first visit only) → home.
 * The server renders the splash shell so first-time visitors never see a flash
 * of the home page; an inline script hides it for returning visitors.
 */
export function HomeExperience() {
  const [phase, setPhase] = useState<"boot" | "splash" | "onboarding" | "home">("boot");

  useEffect(() => {
    let seenSplash = false;
    let onboarded = false;
    try {
      seenSplash = sessionStorage.getItem(SPLASH_KEY) === "1";
      onboarded = localStorage.getItem(ONBOARD_KEY) === "1";
    } catch {
      /* storage blocked */
    }
    const replay = new URLSearchParams(window.location.search).get("intro") === "1";
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPhase(replay || !seenSplash ? "splash" : onboarded ? "home" : "onboarding");
  }, []);

  useEffect(() => {
    document.documentElement.style.overflow = phase === "home" || phase === "boot" ? "" : "hidden";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [phase]);

  const afterSplash = useCallback(() => {
    try {
      sessionStorage.setItem(SPLASH_KEY, "1");
      document.documentElement.dataset.splash = "seen";
    } catch {
      /* ignore */
    }
    let onboarded = false;
    try {
      onboarded = localStorage.getItem(ONBOARD_KEY) === "1";
    } catch {
      /* ignore */
    }
    const replay = new URLSearchParams(window.location.search).get("intro") === "1";
    setPhase(onboarded && !replay ? "home" : "onboarding");
  }, []);

  const afterOnboarding = useCallback(() => {
    try {
      localStorage.setItem(ONBOARD_KEY, "1");
    } catch {
      /* ignore */
    }
    if (window.location.search.includes("intro=1")) window.history.replaceState(null, "", "/");
    setPhase("home");
    requestAnimationFrame(() => document.getElementById("start-cta")?.focus({ preventScroll: true }));
  }, []);

  return (
    <>
      {/* Static shell painted before hydration (hidden for returning visitors) */}
      {phase === "boot" && <div className="splash-shell fixed inset-0 z-[60] bg-brand" aria-hidden="true" />}
      {phase === "splash" && <SplashScreen onDone={afterSplash} />}
      <AnimatePresence>{phase === "onboarding" && <Onboarding key="onboarding" onDone={afterOnboarding} />}</AnimatePresence>
    </>
  );
}

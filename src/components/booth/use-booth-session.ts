"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { getFrame } from "@/lib/booth/frames";
import { useBooth } from "@/lib/booth/store";

/** What a booth screen needs before it can show. */
type Need = "none" | "frame" | "shots" | "picks";

/**
 * Loads the saved session and sends people back to the right step when
 * something is missing (a reload, a shared link, or the browser's back button).
 */
export function useBoothSession(need: Need, { redirect = true }: { redirect?: boolean } = {}) {
  const router = useRouter();
  const hydrate = useBooth((s) => s.hydrate);
  const hydrated = useBooth((s) => s.hydrated);
  const frameId = useBooth((s) => s.frameId);
  const shotCount = useBooth((s) => s.shots.length);
  const picked = useBooth((s) => s.picks.filter(Boolean).length);
  const frame = getFrame(frameId);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  let target: string | null = null;
  if (hydrated && need !== "none") {
    if (!frame) target = "/booth";
    else if ((need === "shots" || need === "picks") && shotCount === 0) target = "/booth/camera";
    else if (need === "picks" && picked < frame.count) target = "/booth/review";
  }
  const go = redirect ? target : null;

  useEffect(() => {
    if (go) router.replace(go);
  }, [go, router]);

  return { ready: hydrated && !go, frame };
}

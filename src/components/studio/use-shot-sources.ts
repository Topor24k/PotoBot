"use client";

import { useEffect, useState } from "react";
import { shotSource } from "@/lib/booth/store";
import type { Shot } from "@/lib/booth/types";
import type { PhotoSource } from "@/lib/render/types";

/** Decodes the session photos into drawable sources for the canvas renderer. */
export function useShotSources(shots: Shot[]) {
  const [sources, setSources] = useState<PhotoSource[]>([]);
  useEffect(() => {
    let active = true;
    Promise.all(shots.map(shotSource))
      .then((s) => active && setSources(s))
      .catch(() => active && setSources([]));
    return () => {
      active = false;
    };
  }, [shots]);
  return sources;
}

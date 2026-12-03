"use client";

import { useCallback, useSyncExternalStore } from "react";

/** Live result of a CSS media query. `serverValue` is used for the server render. */
export function useMediaQuery(query: string, serverValue = false) {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => serverValue,
  );
}

/** Desktop and landscape phones use side panels; portrait phones use bottom sheets. */
export const SIDE_PANEL_QUERY = "(min-width: 1024px), (orientation: landscape) and (max-height: 560px)";

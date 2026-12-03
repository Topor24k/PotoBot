"use client";

import { useEffect, useState } from "react";
import { isSupabaseConfigured, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./config";

let pending: Promise<boolean> | null = null;

/** Asks Supabase Auth (public settings) whether anonymous sign-ins are on. */
function fetchGuestSaving(): Promise<boolean> {
  pending ??= fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_PUBLISHABLE_KEY } })
    .then((r) => (r.ok ? r.json() : null))
    // unknown → assume on; saving still falls back to a sign-in prompt
    .then((j: { external?: { anonymous_users?: boolean } } | null) => j?.external?.anonymous_users !== false)
    .catch(() => true);
  return pending;
}

/** true/false once known, null while checking (or when Supabase isn't configured). */
export function useGuestSaving(): boolean | null {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let alive = true;
    void fetchGuestSaving().then((v) => alive && setEnabled(v));
    return () => {
      alive = false;
    };
  }, []);
  return enabled;
}

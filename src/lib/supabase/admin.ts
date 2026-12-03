import "server-only";

import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "./config";

const SECRET_KEY = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

/**
 * Privileged client used ONLY on the server to sign short-lived storage URLs
 * after an access check has passed. Never import this from client code.
 */
export function getSupabaseAdmin() {
  if (!SUPABASE_URL || !SECRET_KEY) return null;
  return createClient(SUPABASE_URL, SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

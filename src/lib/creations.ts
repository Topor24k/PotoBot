"use client";

import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { BoothSettings, SavedInfo, Shot } from "@/lib/booth/types";
import { baseMime, extForMime } from "@/lib/media";
import { memoryUrl } from "@/lib/qr";
import { renderToBlob } from "@/lib/render/render-strip";
import type { Design, PhotoSource } from "@/lib/render/types";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { STORAGE_BUCKET } from "@/lib/supabase/config";

export class NotConfiguredError extends Error {
  constructor() {
    super("Online saving isn't configured on this server.");
  }
}
export class AuthRequiredError extends Error {}

export type ReplayManifestItem = {
  path: string;
  mime: string;
  duration_ms: number;
  capture_offset_ms: number;
  shot: number;
};

/** Returns the signed-in user, or signs in anonymously so guests can save. */
export async function ensureUser(supabase: SupabaseClient): Promise<User> {
  const { data } = await supabase.auth.getUser();
  if (data.user) return data.user;
  const { data: anon, error } = await supabase.auth.signInAnonymously();
  if (error || !anon.user) {
    // Guest saving needs "Allow anonymous sign-ins" in Supabase Auth.
    console.info("[potobot] anonymous sign-in unavailable:", error?.message);
    throw new AuthRequiredError("Sign in to save your strip online.");
  }
  return anon.user;
}

export type SaveOptions = {
  design: Design;
  shots: Shot[];
  photos: PhotoSource[];
  settings: BoothSettings;
  date: Date;
  visibility: "unlisted" | "private";
  includePhotos: boolean;
  includeReplay: boolean;
  existing?: SavedInfo | null;
  onProgress?: (label: string, pct: number) => void;
};

async function upload(supabase: SupabaseClient, path: string, body: Blob, contentType: string, upsert = false) {
  const { error } = await supabase.storage.from(STORAGE_BUCKET).upload(path, body, {
    contentType,
    upsert,
    cacheControl: "31536000",
  });
  if (error) throw new Error(`Upload failed: ${error.message}`);
}

/**
 * Saves a finished strip online:
 * 1) creates the creation row (gets its permanent slug), 2) renders the
 * high-res strip with the QR for that slug, 3) uploads strip, originals and
 * replay clips to the user's private folder, 4) marks the creation ready.
 */
export async function saveCreation(opts: SaveOptions): Promise<SavedInfo> {
  const supabase = getSupabaseBrowser();
  if (!supabase) throw new NotConfiguredError();
  const progress = opts.onProgress ?? (() => undefined);
  const { design, shots, photos } = opts;

  progress("Preparing", 4);
  const user = await ensureUser(supabase);

  /* ----- update an existing creation (design edited after saving) ----- */
  if (opts.existing) {
    const url = opts.existing.url;
    progress("Rendering high-resolution strip", 20);
    const strip = await renderToBlob({ design, photos, qr: { kind: "url", url }, date: opts.date, quality: "high", format: "png" });
    progress("Uploading", 60);
    const path = `${user.id}/${opts.existing.creationId}/strip.png`;
    await upload(supabase, path, strip.blob, "image/png", true);
    const { error } = await supabase
      .from("creations")
      .update({
        design,
        caption: design.caption.text || null,
        visibility: opts.visibility,
        strip_path: path,
        strip_width: strip.width,
        strip_height: strip.height,
        strip_bytes: strip.blob.size,
      })
      .eq("id", opts.existing.creationId);
    if (error) throw new Error(error.message);
    progress("Done", 100);
    return { ...opts.existing, visibility: opts.visibility, savedAt: Date.now(), designKey: JSON.stringify(design) };
  }

  /* ----- new creation ----- */
  progress("Creating your memory link", 8);
  const { data: session, error: sessionErr } = await supabase
    .from("booth_sessions")
    .insert({
      owner_id: user.id,
      capture_count: Math.min(8, Math.max(1, shots.length)),
      timer_seconds: opts.settings.timer,
      capture_mode: opts.settings.mode,
      facing_mode: opts.settings.facing,
      replay_recorded: shots.some((s) => s.clip),
      started_at: new Date(shots[0]?.takenAt ?? Date.now()).toISOString(),
      finished_at: new Date(shots[shots.length - 1]?.takenAt ?? Date.now()).toISOString(),
    })
    .select("id")
    .single();
  if (sessionErr) throw new Error(sessionErr.message);

  const { data: creation, error: creationErr } = await supabase
    .from("creations")
    .insert({
      owner_id: user.id,
      session_id: session.id,
      caption: design.caption.text || null,
      template_id: design.templateId,
      layout_id: design.layoutId,
      filter_id: design.filterId,
      design,
      visibility: opts.visibility,
      photo_count: shots.length,
      captured_at: opts.date.toISOString(),
      replay_mirrored: opts.settings.mirror && opts.settings.facing === "user",
    })
    .select("id, slug")
    .single();
  if (creationErr) throw new Error(creationErr.message);

  const url = memoryUrl(creation.slug);
  const base = `${user.id}/${creation.id}`;
  const uploaded: string[] = [];

  try {
    progress("Rendering high-resolution strip", 18);
    const strip = await renderToBlob({ design, photos, qr: { kind: "url", url }, date: opts.date, quality: "high", format: "png" });

    progress("Uploading your strip", 34);
    await upload(supabase, `${base}/strip.png`, strip.blob, "image/png");
    uploaded.push(`${base}/strip.png`);

    if (opts.includePhotos) {
      for (let i = 0; i < shots.length; i++) {
        progress(`Uploading original photos (${i + 1}/${shots.length})`, 34 + Math.round((i / shots.length) * 30));
        const path = `${base}/photos/${i}.jpg`;
        await upload(supabase, path, shots[i].blob, "image/jpeg");
        uploaded.push(path);
      }
      const { error } = await supabase.from("photos").insert(
        shots.map((s, i) => ({
          creation_id: creation.id,
          owner_id: user.id,
          position: i,
          storage_path: `${base}/photos/${i}.jpg`,
          width: s.width,
          height: s.height,
          taken_at: new Date(s.takenAt).toISOString(),
        })),
      );
      if (error) throw new Error(error.message);
    }

    const replay: ReplayManifestItem[] = [];
    if (opts.includeReplay) {
      const withClips = shots.map((s, i) => ({ s, i })).filter(({ s }) => s.clip);
      for (let k = 0; k < withClips.length; k++) {
        const { s, i } = withClips[k];
        const clip = s.clip!;
        progress(`Uploading Memory Replay (${k + 1}/${withClips.length})`, 66 + Math.round((k / withClips.length) * 26));
        const mime = baseMime(clip.mime);
        const path = `${base}/replay/${i}.${extForMime(mime)}`;
        await upload(supabase, path, clip.blob, mime);
        uploaded.push(path);
        replay.push({ path, mime, duration_ms: Math.round(clip.durationMs), capture_offset_ms: Math.round(clip.captureOffsetMs), shot: i });
      }
    }

    progress("Finishing", 95);
    const { error: doneErr } = await supabase
      .from("creations")
      .update({
        status: "ready",
        strip_path: `${base}/strip.png`,
        strip_width: strip.width,
        strip_height: strip.height,
        strip_bytes: strip.blob.size,
        has_replay: replay.length > 0,
        replay: replay.length ? replay : null,
      })
      .eq("id", creation.id);
    if (doneErr) throw new Error(doneErr.message);

    progress("Saved", 100);
    return {
      creationId: creation.id,
      slug: creation.slug,
      url,
      savedAt: Date.now(),
      visibility: opts.visibility,
      designKey: JSON.stringify(design),
    };
  } catch (err) {
    // roll back so no half-saved memory is left behind
    if (uploaded.length) await supabase.storage.from(STORAGE_BUCKET).remove(uploaded);
    await supabase.from("creations").delete().eq("id", creation.id);
    throw err;
  }
}

export type CreationRow = {
  id: string;
  slug: string;
  caption: string | null;
  title: string | null;
  template_id: string;
  layout_id: string;
  visibility: "unlisted" | "private";
  status: string;
  strip_path: string | null;
  strip_width: number | null;
  strip_height: number | null;
  photo_count: number;
  has_replay: boolean;
  view_count: number;
  scan_count: number;
  captured_at: string | null;
  created_at: string;
};

export async function deleteCreation(supabase: SupabaseClient, userId: string, creationId: string) {
  const prefix = `${userId}/${creationId}`;
  const paths: string[] = [];
  for (const folder of [prefix, `${prefix}/photos`, `${prefix}/replay`]) {
    const { data } = await supabase.storage.from(STORAGE_BUCKET).list(folder, { limit: 100 });
    data?.filter((f) => f.id).forEach((f) => paths.push(`${folder}/${f.name}`));
  }
  if (paths.length) {
    const { error } = await supabase.storage.from(STORAGE_BUCKET).remove(paths);
    if (error) throw new Error(error.message);
  }
  const { data: row } = await supabase.from("creations").select("session_id").eq("id", creationId).maybeSingle();
  const { error } = await supabase.from("creations").delete().eq("id", creationId);
  if (error) throw new Error(error.message);
  // Remove the booth session too once no other strip points at it (best effort).
  const sessionId = (row as { session_id: string | null } | null)?.session_id;
  if (sessionId) {
    const { count } = await supabase.from("creations").select("id", { count: "exact", head: true }).eq("session_id", sessionId);
    if (count === 0) await supabase.from("booth_sessions").delete().eq("id", sessionId);
  }
}

import "server-only";

import { connection } from "next/server";
import { getTemplate } from "@/lib/render/templates";
import type { Design } from "@/lib/render/types";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { STORAGE_BUCKET } from "@/lib/supabase/config";
import { getSupabaseServer } from "@/lib/supabase/server";

export type MemoryData = {
  slug: string;
  title: string;
  caption: string | null;
  templateName: string;
  capturedAt: string | null;
  createdAt: string;
  photoCount: number;
  viewCount: number;
  scanCount: number;
  allowDownload: boolean;
  visibility: "unlisted" | "private";
  isOwner: boolean;
  strip: { url: string; downloadUrl: string; width: number; height: number } | null;
  photos: { url: string; downloadUrl: string; position: number; width: number | null; height: number | null }[];
  replay: { url: string; mime: string; durationMs: number; captureOffsetMs: number; shot: number }[];
  replayMirrored: boolean;
  /** The strip's design, so Memory Replay can play inside the same layout. */
  design: Design | null;
};

export type MemoryResult =
  | { status: "ok"; data: MemoryData }
  | { status: "private" }
  | { status: "notfound" }
  | { status: "error"; message: string };

type RpcMemory = {
  id?: string;
  private?: boolean;
  slug: string;
  title: string | null;
  caption: string | null;
  template_id: string;
  visibility: "unlisted" | "private";
  allow_download: boolean;
  strip_path: string | null;
  strip_width: number | null;
  strip_height: number | null;
  photo_count: number;
  has_replay: boolean;
  replay: { path: string; mime: string; duration_ms: number; capture_offset_ms: number; shot: number }[] | null;
  replay_mirrored: boolean;
  view_count: number;
  scan_count: number;
  captured_at: string | null;
  created_at: string;
  is_owner: boolean;
  photos: { position: number; path: string; width: number | null; height: number | null }[];
};

const SLUG_RE = /^[A-Za-z0-9_-]{8,32}$/;
const TTL = 60 * 60; // signed URLs last one hour

export async function loadMemory(slug: string): Promise<MemoryResult> {
  // Per-visitor data (session, signed URLs that expire, view counts): never prerender.
  await connection();
  if (!SLUG_RE.test(slug)) return { status: "notfound" };
  const supabase = await getSupabaseServer();
  if (!supabase) return { status: "error", message: "This POTOBOT server isn't connected to storage yet." };

  const { data, error } = await supabase.rpc("get_memory", { p_slug: slug });
  if (error) return { status: "error", message: "We couldn't load this memory right now. Please try again." };
  if (!data) return { status: "notfound" };
  const m = data as RpcMemory;
  if (m.private) return { status: "private" };

  // Access was granted by get_memory(); sign short-lived URLs for its files.
  const signer = getSupabaseAdmin() ?? (m.is_owner ? supabase : null);
  if (!signer) {
    return {
      status: "error",
      message: "This memory exists, but the server can't share its files yet (missing SUPABASE_SECRET_KEY).",
    };
  }
  const bucket = signer.storage.from(STORAGE_BUCKET);

  let strip: MemoryData["strip"] = null;
  if (m.strip_path) {
    const [view, dl] = await Promise.all([
      bucket.createSignedUrl(m.strip_path, TTL),
      bucket.createSignedUrl(m.strip_path, TTL, { download: `potobot-${m.slug}.png` }),
    ]);
    if (view.data && dl.data) {
      strip = { url: view.data.signedUrl, downloadUrl: dl.data.signedUrl, width: m.strip_width ?? 600, height: m.strip_height ?? 1800 };
    }
  }

  const photoPaths = (m.photos ?? []).map((p) => p.path);
  const replayItems = m.has_replay && m.replay ? m.replay : [];
  const [photoView, photoDl, replaySigned] = await Promise.all([
    photoPaths.length ? bucket.createSignedUrls(photoPaths, TTL) : Promise.resolve({ data: [] as { path: string | null; signedUrl: string }[] }),
    photoPaths.length ? bucket.createSignedUrls(photoPaths, TTL, { download: true }) : Promise.resolve({ data: [] as { path: string | null; signedUrl: string }[] }),
    replayItems.length ? bucket.createSignedUrls(replayItems.map((r) => r.path), TTL) : Promise.resolve({ data: [] as { path: string | null; signedUrl: string }[] }),
  ]);

  const photos = (m.photos ?? [])
    .map((p, i) => ({
      position: p.position,
      width: p.width,
      height: p.height,
      url: photoView.data?.[i]?.signedUrl ?? "",
      downloadUrl: photoDl.data?.[i]?.signedUrl ?? "",
    }))
    .filter((p) => p.url);

  // get_memory() already granted access; read the design for the in-layout replay.
  let design: Design | null = null;
  if (m.id) {
    const { data: row } = await signer.from("creations").select("design").eq("id", m.id).maybeSingle();
    const d = (row as { design?: Design } | null)?.design;
    if (d && typeof d.layoutId === "string" && Array.isArray(d.slotPhotos)) design = d;
  }

  const replay = replayItems
    .map((r, i) => ({
      url: replaySigned.data?.[i]?.signedUrl ?? "",
      mime: r.mime,
      durationMs: r.duration_ms,
      captureOffsetMs: r.capture_offset_ms,
      shot: r.shot,
    }))
    .filter((r) => r.url)
    .sort((a, b) => a.shot - b.shot);

  return {
    status: "ok",
    data: {
      slug: m.slug,
      title: m.title || m.caption || `${getTemplate(m.template_id).name} photo strip`,
      caption: m.caption,
      templateName: getTemplate(m.template_id).name,
      capturedAt: m.captured_at,
      createdAt: m.created_at,
      photoCount: m.photo_count,
      viewCount: m.view_count,
      scanCount: m.scan_count,
      allowDownload: m.allow_download,
      visibility: m.visibility,
      isOwner: m.is_owner,
      strip,
      photos,
      replay,
      replayMirrored: m.replay_mirrored,
      design,
    },
  };
}

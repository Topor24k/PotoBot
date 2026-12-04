export type UploadResult = { ok: true; id: string | null } | { ok: false; reason: "not_configured" | "rejected" | "failed" };

/** Send the finished photo to the event album (Google Drive) through our server. */
export async function uploadToAlbum(blob: Blob, fileName: string): Promise<UploadResult> {
  try {
    const res = await fetch("/api/upload", {
      method: "POST",
      headers: { "Content-Type": "image/jpeg", "X-File-Name": fileName },
      body: blob,
    });
    if (res.status === 503) return { ok: false, reason: "not_configured" };
    if (res.status === 413 || res.status === 415) return { ok: false, reason: "rejected" };
    const data = (await res.json().catch(() => null)) as { ok?: boolean; id?: string | null } | null;
    if (res.ok && data?.ok) return { ok: true, id: data.id ?? null };
    return { ok: false, reason: "failed" };
  } catch {
    return { ok: false, reason: "failed" };
  }
}

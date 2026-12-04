/**
 * Saves a finished BenbyBooth photo to the event's Google Drive folder.
 *
 * The phone posts the JPEG here; this route forwards it to the admin's Google Apps
 * Script web app (see google-apps-script/Code.gs), which writes it into the folder.
 * The script URL and its secret stay on the server.
 */

export const maxDuration = 30;

/** Vercel caps request bodies at 4.5 MB; finished photos are about 1–2 MB. */
const MAX_BYTES = 4 * 1024 * 1024;

function safeFileName(raw: string | null) {
  const name = (raw ?? "").replace(/[^\w.-]+/g, "_").slice(0, 80);
  return /\.jpe?g$/i.test(name) ? name : `BenbyBooth_${Date.now()}.jpg`;
}

export async function POST(request: Request) {
  const scriptUrl = process.env.DRIVE_UPLOAD_URL;
  const secret = process.env.DRIVE_UPLOAD_SECRET;
  if (!scriptUrl || !secret) {
    return Response.json({ ok: false, error: "not_configured" }, { status: 503 });
  }

  if (!(request.headers.get("content-type") ?? "").startsWith("image/jpeg")) {
    return Response.json({ ok: false, error: "jpeg_only" }, { status: 415 });
  }
  const bytes = Buffer.from(await request.arrayBuffer());
  if (bytes.length > MAX_BYTES) return Response.json({ ok: false, error: "too_large" }, { status: 413 });
  // JPEG files start with FF D8 FF
  if (bytes.length < 1024 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) {
    return Response.json({ ok: false, error: "not_a_photo" }, { status: 415 });
  }

  try {
    const res = await fetch(scriptUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        secret,
        filename: safeFileName(request.headers.get("x-file-name")),
        mimeType: "image/jpeg",
        data: bytes.toString("base64"),
      }),
      // Apps Script answers with a redirect to the result
      redirect: "follow",
      signal: AbortSignal.timeout(25_000),
    });
    const text = await res.text();
    let data: { ok?: boolean; id?: string; error?: string } | null = null;
    try {
      data = JSON.parse(text);
    } catch {
      /* not JSON: usually a Google sign-in page (deployment not shared with "Anyone") */
    }
    if (!res.ok || !data?.ok) {
      console.error("[upload] Drive script refused the photo:", res.status, data?.error ?? text.slice(0, 160).replace(/\s+/g, " "));
      return Response.json({ ok: false, error: "drive_failed" }, { status: 502 });
    }
    return Response.json({ ok: true, id: data.id ?? null });
  } catch (err) {
    console.error("[upload] Couldn't reach the Drive script:", (err as Error).message);
    return Response.json({ ok: false, error: "drive_unreachable" }, { status: 502 });
  }
}

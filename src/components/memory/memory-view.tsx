"use client";

import { ChevronDown, Clapperboard, Download, FileImage, ImageIcon, Images, Loader2, Lock, WifiOff } from "lucide-react";
import { useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { LogoMark, Wordmark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { useOnline } from "@/hooks/use-online";
import type { MemoryData } from "@/lib/memory";
import { downloadBlob, isRecordingSupported } from "@/lib/media";
import { liveSlots, recordLiveStrip, type LiveClip } from "@/lib/render/live-strip";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { LiveStrip } from "./live-strip";
import { ReplayPlayer } from "./replay-player";

type View = "live" | "photo";

const noopSubscribe = () => () => {};

/** What someone sees after scanning a strip's QR code: view it, and download it. */
export function MemoryView({ data, source }: { data: MemoryData; source: string | null }) {
  const reduce = useReducedMotion();
  const online = useOnline();
  // Dates are formatted in the visitor's own locale & timezone, so only after hydration.
  const hydrated = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const canRecordVideo = useSyncExternalStore(noopSubscribe, isRecordingSupported, () => false);
  const clips: LiveClip[] = useMemo(() => data.replay.map((r) => ({ url: r.url, shot: r.shot, durationMs: r.durationMs, captureOffsetMs: r.captureOffsetMs })), [data.replay]);
  const live = Boolean(data.strip && data.design && clips.length && liveSlots(data.design, clips).length);
  const [view, setView] = useState<View>(live || clips.length ? "live" : "photo");
  const [jpgBusy, setJpgBusy] = useState(false);
  const [videoProgress, setVideoProgress] = useState<number | null>(null);

  useEffect(() => {
    if (source === "qr") window.history.replaceState(null, "", `/m/${data.slug}`);
    // count one view per browser session
    const key = `potobot:viewed:${data.slug}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      /* ignore */
    }
    // Supabase queries are lazy: .then() is what actually sends the request.
    getSupabaseBrowser()
      ?.rpc("register_view", { p_slug: data.slug, p_source: source === "qr" ? "qr" : "link" })
      .then(({ error }) => {
        if (error) console.warn("[potobot] view not counted:", error.message);
      });
  }, [data.slug, source]);

  const date = new Date(data.capturedAt ?? data.createdAt);
  const dateLabel = hydrated ? date.toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" }) : " ";

  async function downloadJpg() {
    if (!data.strip) return;
    setJpgBusy(true);
    try {
      const res = await fetch(data.strip.url);
      const bmp = await createImageBitmap(await res.blob());
      const c = document.createElement("canvas");
      c.width = bmp.width;
      c.height = bmp.height;
      c.getContext("2d")!.drawImage(bmp, 0, 0);
      const blob = await new Promise<Blob>((r, j) => c.toBlob((b) => (b ? r(b) : j(new Error())), "image/jpeg", 0.93));
      downloadBlob(blob, `potobot-${data.slug}.jpg`);
      toast.success("JPG saved to your downloads.");
    } catch {
      toast.error("Couldn't convert to JPG. Try the PNG download.");
    } finally {
      setJpgBusy(false);
    }
  }

  async function downloadVideo() {
    if (!data.strip || !data.design) return;
    setVideoProgress(0);
    try {
      const { blob, ext } = await recordLiveStrip({
        stripUrl: data.strip.url,
        design: data.design,
        clips,
        mirrored: data.replayMirrored,
        onProgress: (f) => setVideoProgress(f),
      });
      downloadBlob(blob, `potobot-${data.slug}-live.${ext}`);
      toast.success("Video saved to your downloads.");
    } catch (err) {
      toast.error(err instanceof Error && err.message ? err.message : "Couldn't make the video. Please try again.");
    } finally {
      setVideoProgress(null);
    }
  }

  const replaySeconds = Math.ceil((Math.max(0, ...clips.map((c) => c.captureOffsetMs)) + 2200) / 1000);
  const hasMotion = live || clips.length > 0;

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="sticky top-0 z-20 border-b border-border bg-background/85 pt-safe backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center px-4 sm:px-6">
          <Link href="/" className="inline-flex items-center gap-2" aria-label="POTOBOT home">
            <LogoMark className="size-8" />
            <Wordmark className="text-lg" />
          </Link>
        </div>
      </header>

      <main id="main" className="mx-auto grid w-full max-w-5xl flex-1 gap-8 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-12 lg:py-10">
        <section aria-labelledby="memory-title" className="min-w-0">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">A POTOBOT memory</p>
          <h1 id="memory-title" className="text-display mt-1 text-3xl sm:text-5xl">
            {data.title}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {dateLabel} · {data.photoCount} photo{data.photoCount === 1 ? "" : "s"}
          </p>
          {data.isOwner && data.visibility === "private" && (
            <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-muted px-3 py-1.5 text-xs font-semibold">
              <Lock aria-hidden="true" className="size-3.5" /> Private: only you can see this page
            </p>
          )}

          {hasMotion && data.strip && (
            <div role="radiogroup" aria-label="View" className="mt-5 inline-flex gap-1 rounded-full bg-muted p-1">
              {(
                [
                  { id: "live", label: live ? "Live strip" : "Replay", icon: Clapperboard },
                  { id: "photo", label: "Photo strip", icon: ImageIcon },
                ] as const
              ).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  role="radio"
                  aria-checked={view === v.id}
                  onClick={() => setView(v.id)}
                  className={cn(
                    "inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors",
                    view === v.id ? "bg-foreground text-background" : "hover:bg-background/60",
                  )}
                >
                  <v.icon aria-hidden="true" className="size-4" /> {v.label}
                </button>
              ))}
            </div>
          )}

          <div className="mt-5 grid place-items-center rounded-[2rem] bg-muted/60 p-4 sm:p-8">
            {!data.strip ? (
              <p className="py-20 text-center text-muted-foreground">The strip image is unavailable right now.</p>
            ) : view === "live" && live && data.design ? (
              <div style={{ width: `min(100%, calc(72svh * ${data.strip.width / data.strip.height}))` }}>
                <LiveStrip
                  stripUrl={data.strip.url}
                  alt={`Photo strip: ${data.title}`}
                  design={data.design}
                  clips={clips}
                  mirrored={data.replayMirrored}
                  autoPlay={!reduce}
                />
              </div>
            ) : view === "live" && clips.length ? (
              <div className="w-full">
                <ReplayPlayer
                  clips={data.replay}
                  mirrored={data.replayMirrored}
                  total={data.photoCount}
                  photoForShot={(shot) => data.photos.find((p) => p.position === shot)?.url}
                />
              </div>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={data.strip.url}
                alt={`Photo strip: ${data.title}`}
                width={data.strip.width}
                height={data.strip.height}
                className="h-auto max-h-[72svh] w-auto max-w-full rounded-[2px] shadow-[0_40px_80px_-30px_rgba(0,0,0,0.5)]"
              />
            )}
          </div>
          {live && view === "live" && (
            <p className="mt-3 text-center text-xs text-muted-foreground">Every photo plays the moments before the click, in the strip&apos;s own layout.</p>
          )}
        </section>

        <aside aria-labelledby="dl-title" className="lg:pt-24">
          <section className="rounded-3xl border border-border bg-card p-5 sm:p-6">
            <h2 id="dl-title" className="font-heading text-xl font-bold">
              Download
            </h2>
            {!data.allowDownload ? (
              <p className="mt-2 text-sm text-muted-foreground">The owner turned off downloads for this memory. You can still view it here.</p>
            ) : (
              <>
                {!online && (
                  <p className="mt-3 flex items-center gap-2 rounded-xl bg-muted px-3 py-2 text-sm" role="status">
                    <WifiOff aria-hidden="true" className="size-4 shrink-0" /> You&apos;re offline. Downloads need internet.
                  </p>
                )}
                <div className="mt-4 flex flex-col gap-2">
                  {live && canRecordVideo && (
                    <Button
                      className="h-12 justify-start rounded-full bg-brand px-5 text-base text-brand-foreground hover:bg-brand/90"
                      onClick={downloadVideo}
                      disabled={videoProgress !== null || !online}
                    >
                      {videoProgress !== null ? <Loader2 aria-hidden="true" className="animate-spin" /> : <Clapperboard aria-hidden="true" />}
                      {videoProgress !== null ? `Making video… ${Math.round(videoProgress * 100)}%` : "Live strip video"}
                    </Button>
                  )}
                  {data.strip && (
                    <Button asChild={online} className="h-12 justify-start rounded-full px-5 text-base" disabled={!online}>
                      {online ? (
                        <a href={data.strip.downloadUrl}>
                          <Download aria-hidden="true" /> Photo strip (PNG)
                        </a>
                      ) : (
                        <span>
                          <Download aria-hidden="true" /> Photo strip (PNG)
                        </span>
                      )}
                    </Button>
                  )}
                  {data.strip && (
                    <Button variant="outline" className="h-12 justify-start rounded-full px-5" onClick={downloadJpg} disabled={jpgBusy || !online}>
                      {jpgBusy ? <Loader2 aria-hidden="true" className="animate-spin" /> : <FileImage aria-hidden="true" />}
                      Photo strip (JPG)
                    </Button>
                  )}
                </div>
                {videoProgress !== null && (
                  <div className="mt-3" role="status">
                    <div className="h-2 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-brand transition-[width]" style={{ width: `${videoProgress * 100}%` }} />
                    </div>
                    <p className="mt-1.5 text-xs text-muted-foreground">Recording the replay in real time (about {replaySeconds} seconds). Keep this page open.</p>
                  </div>
                )}

                {data.photos.length > 0 && (
                  <details className="group mt-5 border-t border-border pt-4">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-lg py-1 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                      <span className="inline-flex items-center gap-2">
                        <Images aria-hidden="true" className="size-4" /> Original photos ({data.photos.length})
                      </span>
                      <ChevronDown aria-hidden="true" className="size-4 transition-transform group-open:rotate-180" />
                    </summary>
                    <ul className="mt-3 grid grid-cols-3 gap-2">
                      {data.photos.map((p) => (
                        <li key={p.position}>
                          <a
                            href={p.downloadUrl}
                            className="group/photo relative block overflow-hidden rounded-xl bg-muted"
                            aria-label={`Download photo ${p.position + 1}`}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={p.url} alt="" loading="lazy" className="aspect-square w-full object-cover" />
                            <span className="absolute bottom-1 right-1 grid size-8 place-items-center rounded-full bg-black/60 text-white">
                              <Download aria-hidden="true" className="size-4" />
                            </span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </>
            )}
          </section>
        </aside>
      </main>

      <footer className="border-t border-border py-5 text-center text-xs text-muted-foreground">
        Made with{" "}
        <Link href="/" className="font-semibold text-foreground underline-offset-4 hover:underline">
          POTOBOT
        </Link>
      </footer>
    </div>
  );
}

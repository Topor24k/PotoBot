"use client";

import { Camera, CalendarDays, Check, Clapperboard, Download, Eye, ImageIcon, Images, Link2, Loader2, Lock, Share2 } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { LogoMark, Wordmark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import type { MemoryData } from "@/lib/memory";
import { downloadBlob } from "@/lib/media";
import { qrDataUrl } from "@/lib/qr";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { ReplayPlayer } from "./replay-player";

type Tab = "strip" | "replay" | "photos";

const noopSubscribe = () => () => {};

export function MemoryView({ data, source }: { data: MemoryData; source: string | null }) {
  const reduce = useReducedMotion();
  const [tab, setTab] = useState<Tab>("strip");
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [jpgBusy, setJpgBusy] = useState(false);
  /** This visit was recorded by register_view (first visit this session, not private). */
  const [counted, setCounted] = useState(false);
  // Dates are formatted in the visitor's own locale & timezone, so only after hydration.
  const hydrated = useSyncExternalStore(noopSubscribe, () => true, () => false);

  useEffect(() => {
    void qrDataUrl(`${window.location.origin}/m/${data.slug}?s=qr`, 360).then(setQr);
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
        else if (data.visibility !== "private") setCounted(true);
      });
  }, [data.slug, data.visibility, source]);

  const views = data.viewCount + (counted ? 1 : 0);
  const scans = data.scanCount + (counted && source === "qr" ? 1 : 0);

  const date = new Date(data.capturedAt ?? data.createdAt);
  const dateLabel = hydrated ? date.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" }) : " ";
  const timeLabel = hydrated ? `at ${date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}` : " ";
  const tabs: { id: Tab; label: string; icon: typeof ImageIcon; show: boolean }[] = [
    { id: "strip", label: "Photo strip", icon: ImageIcon, show: true },
    { id: "replay", label: "Memory Replay", icon: Clapperboard, show: data.replay.length > 0 },
    { id: "photos", label: "Photos", icon: Images, show: data.photos.length > 0 },
  ];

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
    } catch {
      toast.error("Couldn't convert to JPG. Try the PNG download.");
    } finally {
      setJpgBusy(false);
    }
  }

  async function share() {
    const pageUrl = `${window.location.origin}/m/${data.slug}`;
    try {
      if (navigator.share) await navigator.share({ title: data.title, url: pageUrl });
      else {
        await navigator.clipboard.writeText(pageUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      }
    } catch {
      /* cancelled */
    }
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-20 border-b border-border bg-background/85 pt-safe backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="inline-flex items-center gap-2" aria-label="POTOBOT home">
            <LogoMark className="size-8" />
            <Wordmark className="text-lg" />
          </Link>
          <Button asChild className="h-11 rounded-full bg-brand px-4 text-brand-foreground hover:bg-brand/90">
            <Link href="/booth">
              <Camera aria-hidden="true" /> <span className="hidden min-[400px]:inline">Make your own</span>
              <span className="min-[400px]:hidden">Try it</span>
            </Link>
          </Button>
        </div>
      </header>

      <main id="main" className="mx-auto grid w-full max-w-6xl flex-1 gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-12 lg:py-12">
        <div className="min-w-0">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">A POTOBOT memory</p>
          <h1 className="text-display mt-2 text-4xl sm:text-5xl">{data.title}</h1>

          <div role="tablist" aria-label="Memory views" className="scrollbar-none mt-6 flex gap-1.5 overflow-x-auto">
            {tabs
              .filter((t) => t.show)
              .map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  id={`mtab-${t.id}`}
                  aria-selected={tab === t.id}
                  aria-controls={`mpanel-${t.id}`}
                  onClick={() => setTab(t.id)}
                  className={cn(
                    "inline-flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold",
                    tab === t.id ? "bg-foreground text-background" : "bg-muted hover:bg-muted/70",
                  )}
                >
                  <t.icon aria-hidden="true" className="size-4" /> {t.label}
                </button>
              ))}
          </div>

          <div role="tabpanel" id={`mpanel-${tab}`} aria-labelledby={`mtab-${tab}`} className="mt-6">
            {tab === "strip" && (
              <div className="perspective-near grid place-items-center rounded-[2rem] bg-muted/60 p-6 sm:p-10">
                {data.strip ? (
                  <motion.img
                    src={data.strip.url}
                    alt={`Photo strip: ${data.title}`}
                    width={data.strip.width}
                    height={data.strip.height}
                    initial={reduce ? false : { opacity: 0, rotateX: 18, y: 30 }}
                    animate={{ opacity: 1, rotateX: 0, y: 0 }}
                    transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
                    className="h-auto max-h-[75svh] w-auto max-w-full rounded-[2px] shadow-[0_40px_80px_-30px_rgba(0,0,0,0.5)]"
                  />
                ) : (
                  <p className="py-20 text-muted-foreground">The strip image is unavailable.</p>
                )}
              </div>
            )}
            {tab === "replay" && (
              <ReplayPlayer
                clips={data.replay}
                mirrored={data.replayMirrored}
                total={data.photoCount}
                photoForShot={(shot) => data.photos.find((p) => p.position === shot)?.url}
              />
            )}
            {tab === "photos" && (
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {data.photos.map((p) => (
                  <li key={p.position} className="group relative overflow-hidden rounded-2xl bg-muted">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.url} alt={`Original photo ${p.position + 1}`} loading="lazy" className="aspect-[4/3] w-full object-cover" />
                    {data.allowDownload && (
                      <Button asChild size="icon" variant="secondary" className="absolute bottom-2 right-2 size-10 rounded-full shadow-md">
                        <a href={p.downloadUrl} aria-label={`Download photo ${p.position + 1}`}>
                          <Download aria-hidden="true" />
                        </a>
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <aside className="flex flex-col gap-5">
          <section className="rounded-3xl border border-border bg-card p-6" aria-label="Details">
            <dl className="grid gap-4 text-sm">
              <div className="flex items-start gap-3">
                <CalendarDays aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                <div>
                  <dt className="sr-only">Taken</dt>
                  <dd className="font-semibold">{dateLabel}</dd>
                  <dd className="text-muted-foreground">{timeLabel}</dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Images aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                <div>
                  <dt className="sr-only">Photos</dt>
                  <dd>
                    {data.photoCount} photo{data.photoCount === 1 ? "" : "s"} · {data.templateName} template
                  </dd>
                </div>
              </div>
              {data.replay.length > 0 && (
                <div className="flex items-start gap-3">
                  <Clapperboard aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                  <dd>Includes Memory Replay ({data.replay.length} clip{data.replay.length === 1 ? "" : "s"})</dd>
                </div>
              )}
              {views > 0 && (
                <div className="flex items-start gap-3">
                  <Eye aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                  <dd>
                    Viewed {views} time{views === 1 ? "" : "s"}
                    {scans ? ` · ${scans} QR scan${scans === 1 ? "" : "s"}` : ""}
                  </dd>
                </div>
              )}
              {data.isOwner && data.visibility === "private" && (
                <div className="flex items-start gap-3">
                  <Lock aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                  <dd>Private: only you can see this page.</dd>
                </div>
              )}
            </dl>

            {data.allowDownload && data.strip && (
              <div className="mt-6 flex flex-col gap-2">
                <Button asChild className="h-12 rounded-full text-base">
                  <a href={data.strip.downloadUrl}>
                    <Download aria-hidden="true" /> Download original (PNG)
                  </a>
                </Button>
                <Button variant="outline" className="h-12 rounded-full" onClick={downloadJpg} disabled={jpgBusy}>
                  {jpgBusy ? <Loader2 aria-hidden="true" className="animate-spin" /> : <Download aria-hidden="true" />}
                  Download as JPG
                </Button>
              </div>
            )}
            <Button variant="ghost" className="mt-2 h-12 w-full rounded-full" onClick={share}>
              {copied ? <Check aria-hidden="true" /> : <Share2 aria-hidden="true" />}
              {copied ? "Link copied" : "Share this memory"}
            </Button>
          </section>

          {qr && (
            <section className="flex items-center gap-4 rounded-3xl border border-border bg-card p-5" aria-label="QR code">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qr} alt="QR code for this memory" className="size-28 rounded-xl bg-white p-1" />
              <div className="text-sm">
                <p className="font-semibold">Open on another device</p>
                <p className="mt-1 text-muted-foreground">Scan this, or the QR printed on the strip.</p>
                <p className="mt-2 inline-flex items-center gap-1 font-mono text-xs text-muted-foreground">
                  <Link2 aria-hidden="true" className="size-3" /> /m/{data.slug}
                </p>
              </div>
            </section>
          )}
        </aside>
      </main>
    </div>
  );
}

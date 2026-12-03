"use client";

import {
  ArrowLeft,
  Camera,
  Check,
  CloudUpload,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  LogIn,
  Lock,
  Printer,
  QrCode,
  RefreshCw,
  Share2,
  WifiOff,
} from "lucide-react";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { LogoMark } from "@/components/brand/logo";
import { ChoiceGrid, PanelSection, SliderRow, ToggleRow } from "@/components/studio/controls";
import { useShotSources } from "@/components/studio/use-shot-sources";
import { Button } from "@/components/ui/button";
import { useOnline } from "@/hooks/use-online";
import { useBooth } from "@/lib/booth/store";
import { AuthRequiredError, saveCreation } from "@/lib/creations";
import { downloadBlob, formatBytes } from "@/lib/media";
import { qrDataUrl } from "@/lib/qr";
import { exportScale, renderStrip, renderToBlob, type ExportQuality } from "@/lib/render/render-strip";
import { getLayout } from "@/lib/render/layouts";
import type { QrSpec } from "@/lib/render/types";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { useGuestSaving } from "@/lib/supabase/use-guest-saving";
import { useUser } from "@/lib/supabase/use-user";
import { cn } from "@/lib/utils";

type Format = "png" | "jpeg";

function TiltCard({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [7, -7]), { stiffness: 160, damping: 18 });
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-9, 9]), { stiffness: 160, damping: 18 });
  return (
    <div
      className="perspective-near grid size-full place-items-center"
      onPointerMove={(e) => {
        if (reduce || e.pointerType !== "mouse") return;
        const r = e.currentTarget.getBoundingClientRect();
        mx.set((e.clientX - r.left) / r.width - 0.5);
        my.set((e.clientY - r.top) / r.height - 0.5);
      }}
      onPointerLeave={() => {
        mx.set(0);
        my.set(0);
      }}
    >
      <motion.div style={reduce ? undefined : { rotateX: rx, rotateY: ry }} className="preserve-3d">
        {children}
      </motion.div>
    </div>
  );
}

export function ExportView() {
  const router = useRouter();
  const hydrate = useBooth((s) => s.hydrate);
  const hydrated = useBooth((s) => s.hydrated);
  const shots = useBooth((s) => s.shots);
  const design = useBooth((s) => s.design);
  const settings = useBooth((s) => s.settings);
  const saved = useBooth((s) => s.saved);
  const setSaved = useBooth((s) => s.setSaved);
  const resetSession = useBooth((s) => s.resetSession);
  const photos = useShotSources(shots);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [qrState, setQrState] = useState<{ url: string; img: string } | null>(null);
  const [format, setFormat] = useState<Format>("png");
  const [quality, setQuality] = useState<ExportQuality>("high");
  const [jpegQ, setJpegQ] = useState(92);
  const [twoUp, setTwoUp] = useState(false);
  const [busy, setBusy] = useState<"download" | "save" | "share" | null>(null);
  const [progress, setProgress] = useState<{ label: string; pct: number } | null>(null);
  const [visibility, setVisibility] = useState<"unlisted" | "private">(saved?.visibility ?? "unlisted");
  const { user, loading: userLoading, isAnonymous } = useUser();
  const guestSaving = useGuestSaving();
  const online = useOnline();
  /** No session and this project doesn't allow guest saves: send people to sign in first. */
  const needsSignIn = !userLoading && !user && guestSaving === false;
  const [includePhotos, setIncludePhotos] = useState(true);
  const [includeReplay, setIncludeReplay] = useState(true);
  const [copied, setCopied] = useState(false);
  const [printUrl, setPrintUrl] = useState<string | null>(null);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  // The strip may have been deleted since (gallery, another device): drop a dead link.
  const savedId = saved?.creationId;
  useEffect(() => {
    if (!savedId) return;
    const supabase = getSupabaseBrowser();
    if (!supabase) return;
    let alive = true;
    supabase
      .from("creations")
      .select("id")
      .eq("id", savedId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (alive && !error && !data) setSaved(null);
      });
    return () => {
      alive = false;
    };
  }, [savedId, setSaved]);

  const ready = Boolean(design && photos.length && photos.length === shots.length);
  const date = useMemo(() => new Date(shots[0]?.takenAt ?? 0), [shots]);
  const qr: QrSpec = useMemo(() => (saved ? { kind: "url", url: saved.url } : design?.showQr ? { kind: "placeholder" } : null), [saved, design?.showQr]);
  const stale = Boolean(saved && design && saved.designKey !== JSON.stringify(design));
  const hasClips = shots.some((s) => s.clip);
  const isStrip = design ? getLayout(design.layoutId).width === 600 : false;
  const dims = design ? exportScale(design, quality) : null;

  /* preview render */
  useEffect(() => {
    if (!ready || !design) return;
    let active = true;
    let made: string | null = null;
    const canvas = document.createElement("canvas");
    void renderStrip(canvas, { design, photos, scale: 1, qr, date, photoMaxDim: 1600 }).then(() =>
      canvas.toBlob((b) => {
        if (!b || !active) return;
        made = URL.createObjectURL(b);
        setPreviewUrl(made);
      }, "image/png"),
    );
    return () => {
      active = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [ready, design, photos, qr, date]);

  useEffect(() => {
    if (!saved) return;
    const url = saved.url;
    void qrDataUrl(url, 480).then((img) => setQrState({ url, img }));
  }, [saved]);
  const qrImg = saved && qrState?.url === saved.url ? qrState.img : null;

  async function buildFile() {
    if (!design) throw new Error("No design");
    const finalQr: QrSpec = saved ? { kind: "url", url: saved.url } : null;
    const { blob, width, height } = await renderToBlob({
      design,
      photos,
      qr: finalQr,
      date,
      quality,
      format,
      jpegQuality: jpegQ / 100,
    });
    if (!twoUp || !isStrip) return { blob, width, height };
    // 2-up print sheet: two copies side by side with a cut line
    const bmp = await createImageBitmap(blob);
    const gap = Math.round(width * 0.04);
    const sheet = document.createElement("canvas");
    sheet.width = width * 2 + gap;
    sheet.height = height;
    const ctx = sheet.getContext("2d")!;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, sheet.width, sheet.height);
    ctx.drawImage(bmp, 0, 0);
    ctx.drawImage(bmp, width + gap, 0);
    ctx.setLineDash([gap * 0.4, gap * 0.3]);
    ctx.strokeStyle = "#bbbbbb";
    ctx.lineWidth = Math.max(1, gap * 0.06);
    ctx.beginPath();
    ctx.moveTo(width + gap / 2, 0);
    ctx.lineTo(width + gap / 2, height);
    ctx.stroke();
    const out = await new Promise<Blob>((res, rej) =>
      sheet.toBlob((b) => (b ? res(b) : rej(new Error("encode"))), format === "png" ? "image/png" : "image/jpeg", jpegQ / 100),
    );
    return { blob: out, width: sheet.width, height: sheet.height };
  }

  const fileName = () => `potobot-${saved?.slug ?? new Date(date).toISOString().slice(0, 10)}${twoUp && isStrip ? "-print" : ""}.${format === "png" ? "png" : "jpg"}`;

  async function download() {
    setBusy("download");
    try {
      const { blob, width, height } = await buildFile();
      downloadBlob(blob, fileName());
      toast.success(`Downloaded ${width}×${height} ${format.toUpperCase()} (${formatBytes(blob.size)})`);
    } catch {
      toast.error("Couldn't create the image. Try a lower quality.");
    } finally {
      setBusy(null);
    }
  }

  async function share() {
    setBusy("share");
    try {
      const { blob } = await buildFile();
      const file = new File([blob], fileName(), { type: blob.type });
      const data: ShareData = { files: [file], title: "My POTOBOT strip", text: saved ? saved.url : undefined };
      if (navigator.canShare?.(data)) await navigator.share(data);
      else if (saved && navigator.share) await navigator.share({ title: "My POTOBOT strip", url: saved.url });
      else toast.info("Sharing isn't supported here. Use Download instead.");
    } catch (e) {
      if ((e as DOMException)?.name !== "AbortError") toast.error("Couldn't share.");
    } finally {
      setBusy(null);
    }
  }

  async function save() {
    if (!design) return;
    setBusy("save");
    setProgress({ label: "Starting", pct: 0 });
    try {
      const info = await saveCreation({
        design,
        shots,
        photos,
        settings,
        date,
        visibility,
        includePhotos,
        includeReplay: includeReplay && hasClips,
        existing: saved,
        onProgress: (label, pct) => setProgress({ label, pct }),
      });
      setSaved(info);
      toast.success(saved ? "Online copy updated" : "Saved! Your QR code is ready.");
    } catch (err) {
      if (err instanceof AuthRequiredError) {
        toast.error(err.message, { action: { label: "Sign in", onClick: () => router.push("/login?next=/export") } });
      } else toast.error(err instanceof Error ? err.message : "Saving failed. Please try again.");
    } finally {
      setBusy(null);
      setProgress(null);
    }
  }

  async function copyLink() {
    if (!saved) return;
    try {
      await navigator.clipboard.writeText(saved.url.replace("?s=qr", ""));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Couldn't copy the link.");
    }
  }

  async function print() {
    setBusy("download");
    try {
      const { blob } = await buildFile();
      setPrintUrl((old) => {
        if (old) URL.revokeObjectURL(old);
        return URL.createObjectURL(blob);
      });
    } catch {
      toast.error("Couldn't prepare the print.");
      setBusy(null);
    }
  }

  if (hydrated && !shots.length) {
    return (
      <main id="main" className="grid min-h-dvh place-items-center p-6 text-center">
        <div className="max-w-sm">
          <h1 className="font-heading text-3xl font-extrabold">Nothing to export yet</h1>
          <p className="mt-2 text-muted-foreground">Take pictures and design a strip first.</p>
          <Button asChild className="mt-6 h-12 rounded-full bg-brand px-6 text-brand-foreground hover:bg-brand/90">
            <Link href="/booth">
              <Camera aria-hidden="true" /> Start taking pictures
            </Link>
          </Button>
        </div>
      </main>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-2 border-b border-border bg-background/90 px-3 pt-safe backdrop-blur sm:px-5">
        <Button asChild variant="ghost" className="h-11 rounded-full px-3">
          <Link href="/studio">
            <ArrowLeft aria-hidden="true" /> <span>Edit</span>
          </Link>
        </Button>
        <h1 className="font-heading text-lg font-extrabold">Save &amp; download</h1>
        <Link href="/" aria-label="POTOBOT home" className="grid size-11 place-items-center rounded-full">
          <LogoMark className="size-8" />
        </Link>
      </header>

      <main id="main" className="mx-auto grid w-full max-w-7xl flex-1 gap-6 p-4 sm:p-6 lg:grid-cols-[1fr_440px] lg:gap-10">
        {/* preview + QR */}
        <section aria-label="Final preview" className="relative flex min-h-[52svh] flex-col items-center justify-center gap-6 overflow-hidden rounded-[2rem] bg-muted/60 p-6 sm:flex-row sm:p-10 lg:sticky lg:top-24 lg:h-[calc(100dvh-8rem)]">
          <div className="paper-grain pointer-events-none absolute inset-0" />
          <div className="relative flex h-[56svh] max-h-full min-h-0 items-center sm:h-full">
            {previewUrl ? (
              <TiltCard>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt="Your finished photo strip"
                  className="max-h-[56svh] w-auto rounded-[2px] shadow-[0_40px_80px_-30px_rgba(0,0,0,0.55)] sm:max-h-[calc(100dvh-14rem)]"
                />
              </TiltCard>
            ) : (
              <div className="h-[50svh] w-40 animate-pulse rounded bg-muted" role="status" aria-label="Rendering your strip" />
            )}
          </div>
          {saved && qrImg && (
            <motion.figure
              initial={{ opacity: 0, x: 20, rotate: 4 }}
              animate={{ opacity: 1, x: 0, rotate: 2 }}
              className="relative w-40 shrink-0 rounded-2xl bg-white p-3 text-center text-[#121212] shadow-xl sm:w-44"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qrImg} alt={`QR code linking to ${saved.url}`} className="w-full" />
              <figcaption className="mt-1 text-xs font-semibold">Scan to open the digital copy</figcaption>
            </motion.figure>
          )}
        </section>

        {/* actions */}
        <div className="flex flex-col gap-5 pb-10">
          {/* save online */}
          <section className="rounded-3xl border border-border bg-card p-5 sm:p-6" aria-labelledby="save-title">
            <div className="flex items-start gap-3">
              <span className={cn("grid size-11 shrink-0 place-items-center rounded-2xl", saved ? "bg-success text-white" : "bg-brand text-brand-foreground")}>
                {saved ? <Check aria-hidden="true" /> : <QrCode aria-hidden="true" />}
              </span>
              <div>
                <h2 id="save-title" className="font-heading text-xl font-bold">
                  {saved ? "Saved online" : "Save online & get your QR"}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {saved
                    ? "Your strip has a permanent link. The QR code on it opens this memory."
                    : "Creates a permanent link and prints its QR code on your strip."}
                </p>
              </div>
            </div>

            {!isSupabaseConfigured ? (
              <p className="mt-5 rounded-2xl bg-muted p-4 text-sm">
                Online saving isn&apos;t set up on this server yet, so QR codes are unavailable. You can still download your
                strip below.
              </p>
            ) : saved ? (
              <div className="mt-5 flex flex-col gap-3">
                <div className="flex items-center gap-2 rounded-2xl bg-muted p-2 pl-4">
                  <span className="min-w-0 flex-1 truncate font-mono text-sm" title={saved.url}>
                    {saved.url.replace(/^https?:\/\//, "").replace("?s=qr", "")}
                  </span>
                  <Button variant="secondary" className="h-10 shrink-0 rounded-xl" onClick={copyLink}>
                    {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                    {copied ? "Copied" : "Copy"}
                  </Button>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button asChild variant="outline" className="h-11 flex-1 rounded-full">
                    <a href={saved.url.replace("?s=qr", "")} target="_blank" rel="noopener noreferrer">
                      <ExternalLink aria-hidden="true" /> Open memory page
                    </a>
                  </Button>
                  {qrImg && (
                    <Button variant="outline" className="h-11 flex-1 rounded-full" onClick={() => fetch(qrImg).then((r) => r.blob()).then((b) => downloadBlob(b, `potobot-qr-${saved.slug}.png`))}>
                      <QrCode aria-hidden="true" /> Download QR
                    </Button>
                  )}
                </div>
                <p className="flex items-center gap-2 text-xs text-muted-foreground">
                  {saved.visibility === "private" ? <Lock aria-hidden="true" className="size-3.5" /> : <Check aria-hidden="true" className="size-3.5" />}
                  {saved.visibility === "private" ? "Only you can open it (sign-in required)." : "Anyone with the QR code or link can view it. It isn't listed publicly."}
                </p>
                {stale && (
                  <div className="rounded-2xl border border-brand/40 bg-brand-soft p-4 text-sm">
                    <p>You changed the design after saving. Update the online copy so the QR shows the latest version.</p>
                    <Button onClick={save} disabled={busy !== null || !online} className="mt-3 h-11 rounded-full">
                      {busy === "save" ? <Loader2 aria-hidden="true" className="animate-spin" /> : <RefreshCw aria-hidden="true" />}
                      Update online copy
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-5 flex flex-col gap-4">
                <ChoiceGrid
                  label="Who can open it"
                  value={visibility}
                  onChange={setVisibility}
                  className="grid-cols-2"
                  options={[
                    { value: "unlisted", label: "Anyone with the QR" },
                    { value: "private", label: "Only me" },
                  ]}
                />
                <ToggleRow label="Include original photos" hint="Visitors can view and download each photo" checked={includePhotos} onChange={setIncludePhotos} />
                {hasClips && (
                  <ToggleRow
                    label="Include Memory Replay"
                    hint="When the QR is scanned, your clips play inside the strip's layout"
                    checked={includeReplay}
                    onChange={setIncludeReplay}
                  />
                )}
                {!online && (
                  <p className="flex items-start gap-2 rounded-2xl bg-muted p-3 text-sm" role="status">
                    <WifiOff aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                    You&apos;re offline. Connect to the internet to save online and get your QR. You can still download your strip below.
                  </p>
                )}
                {needsSignIn ? (
                  <Button asChild className="h-14 rounded-full bg-brand text-base font-semibold text-brand-foreground hover:bg-brand/90">
                    <Link href="/login?next=/export">
                      <LogIn aria-hidden="true" /> Sign in to save &amp; get QR
                    </Link>
                  </Button>
                ) : (
                  <Button onClick={save} disabled={!ready || busy !== null || !online} className="h-14 rounded-full bg-brand text-base font-semibold text-brand-foreground hover:bg-brand/90">
                    {busy === "save" ? <Loader2 aria-hidden="true" className="animate-spin" /> : <CloudUpload aria-hidden="true" />}
                    Save &amp; generate QR
                  </Button>
                )}
                {progress && (
                  <div role="status" aria-live="polite">
                    <div className="h-2 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-brand transition-all duration-300" style={{ width: `${progress.pct}%` }} />
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">{progress.label}…</p>
                  </div>
                )}
                <p className="text-xs text-muted-foreground">
                  {needsSignIn ? (
                    "Sign in or create a free account to save online. Your photos stay on this device until you do, and you'll come right back here."
                  ) : user && !isAnonymous ? (
                    "Files are stored privately in your account."
                  ) : (
                    <>
                      Files are stored privately. No account needed: guest saves are linked to this browser.{" "}
                      <Link href="/login?next=/export" className="underline underline-offset-2">
                        Sign in
                      </Link>{" "}
                      to keep them across devices.
                    </>
                  )}
                </p>
              </div>
            )}
          </section>

          {/* download */}
          <section className="rounded-3xl border border-border bg-card p-5 sm:p-6" aria-labelledby="dl-title">
            <h2 id="dl-title" className="font-heading text-xl font-bold">
              Download
            </h2>
            <div className="mt-5 flex flex-col gap-5">
              <PanelSection title="Format">
                <ChoiceGrid label="File format" value={format} onChange={setFormat} className="grid-cols-2" options={[{ value: "png", label: "PNG · lossless" }, { value: "jpeg", label: "JPG · smaller" }]} />
              </PanelSection>
              <PanelSection title="Quality">
                <ChoiceGrid
                  label="Image quality"
                  value={quality}
                  onChange={setQuality}
                  options={[
                    { value: "standard", label: "Standard" },
                    { value: "high", label: "High" },
                    { value: "ultra", label: "Ultra" },
                  ]}
                />
                {dims && (
                  <p className="text-xs text-muted-foreground">
                    {dims.width} × {dims.height} px · {Math.round(300 * (dims.scale))} dpi at print size
                  </p>
                )}
              </PanelSection>
              {format === "jpeg" && <SliderRow label="JPG quality" value={jpegQ} min={60} max={100} onChange={setJpegQ} format={(v) => `${Math.round(v)}%`} />}
              {isStrip && <ToggleRow label="Print sheet (2 strips)" hint="Two copies side by side to cut, 4×6 friendly" checked={twoUp} onChange={setTwoUp} />}
              {!saved && design?.showQr && (
                <p className="rounded-2xl bg-muted p-3 text-xs">Save online first to include the QR code in your download.</p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button onClick={download} disabled={!ready || busy !== null} className="h-12 min-w-40 flex-1 rounded-full">
                  {busy === "download" ? <Loader2 aria-hidden="true" className="animate-spin" /> : <Download aria-hidden="true" />}
                  Download {format === "png" ? "PNG" : "JPG"}
                </Button>
                <Button variant="outline" onClick={share} disabled={!ready || busy !== null} className="h-12 rounded-full px-5">
                  <Share2 aria-hidden="true" /> Share
                </Button>
                <Button variant="outline" onClick={print} disabled={!ready || busy !== null} className="h-12 rounded-full px-5">
                  <Printer aria-hidden="true" /> Print
                </Button>
              </div>
            </div>
          </section>

          <Button
            variant="ghost"
            className="h-12 self-center rounded-full px-6"
            onClick={() => {
              resetSession();
              router.push("/booth");
            }}
          >
            <Camera aria-hidden="true" /> Start a new session
          </Button>
        </div>
      </main>

      {/* print-only copy of the strip (exact file that would be downloaded) */}
      {printUrl && (
        <div className="print-area hidden" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={printUrl}
            alt=""
            onLoad={() => {
              setBusy(null);
              window.print();
            }}
          />
        </div>
      )}
    </div>
  );
}

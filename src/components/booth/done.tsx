"use client";

/* eslint-disable @next/next/no-img-element */
import { AlertTriangle, Check, CloudUpload, Download, Loader2, RefreshCw, Share2, WifiOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { LogoMark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { useOnline } from "@/hooks/use-online";
import { photoFileName, renderFramedPhoto } from "@/lib/booth/render";
import { useBooth } from "@/lib/booth/store";
import type { FinalPhoto } from "@/lib/booth/types";
import { uploadToAlbum } from "@/lib/booth/upload";
import { downloadBlob } from "@/lib/media";
import { cn } from "@/lib/utils";
import { BoothShell } from "./booth-shell";
import { Collage } from "./collage";
import { useBoothSession } from "./use-booth-session";

type Upload = "idle" | "uploading" | "retrying" | "offline" | "done" | "unavailable" | "failed";

const noopSubscribe = () => () => {};
const canShareFiles = () => {
  try {
    const probe = new File([new Uint8Array(1)], "probe.jpg", { type: "image/jpeg" });
    return typeof navigator.canShare === "function" && navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
};

/** Where the photo stands with the event album. */
function UploadStatus({ state, onRetry, className }: { state: Upload; onRetry: () => void; className?: string }) {
  const base = "inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-sm font-medium";
  let body: React.ReactNode = null;
  switch (state) {
    case "idle":
    case "uploading":
    case "retrying":
      body = (
        <span className={cn(base, "bg-white/10 text-foreground")}>
          <Loader2 aria-hidden="true" className="size-4 animate-spin" />
          {state === "retrying" ? "Trying again to save to the event album…" : "Saving to the event album…"}
        </span>
      );
      break;
    case "done":
      body = (
        <span className={cn(base, "bg-success/15 text-success")}>
          <Check aria-hidden="true" className="size-4" /> Saved to the event album
        </span>
      );
      break;
    case "offline":
      body = (
        <span className={cn(base, "bg-white/10 text-foreground")}>
          <WifiOff aria-hidden="true" className="size-4" /> No internet. It saves to the album when you&apos;re back online.
        </span>
      );
      break;
    case "failed":
      body = (
        <span className="flex flex-wrap items-center justify-center gap-2">
          <span className={cn(base, "bg-destructive/15 text-destructive")}>
            <AlertTriangle aria-hidden="true" className="size-4" /> Couldn&apos;t save to the event album
          </span>
          <Button variant="outline" onClick={onRetry} className="h-9 rounded-full border-white/25 bg-transparent px-4 text-sm hover:bg-white/10">
            <RefreshCw aria-hidden="true" /> Try again
          </Button>
        </span>
      );
      break;
    case "unavailable":
      body = null; // album not set up: downloading still works, nothing to worry the guest about
      break;
  }
  return (
    <div className={cn("flex justify-center", className)} role="status" aria-live="polite">
      {body}
    </div>
  );
}

/** Identifies one generated photo, so upload states never carry over to a new one. */
const photoKey = (p: FinalPhoto) => `${p.fileName}@${p.createdAt}`;

export function BoothDone() {
  const router = useRouter();
  /** set after downloading: a copy that outlives the session, for the thank-you screen and "Download again" */
  const [kept, setKept] = useState<FinalPhoto | null>(null);
  const phase = kept ? "thanks" : "result";
  const { ready, frame } = useBoothSession("picks", { redirect: phase === "result" });
  const shots = useBooth((s) => s.shots);
  const picks = useBooth((s) => s.picks);
  const result = useBooth((s) => s.result);
  const setResult = useBooth((s) => s.setResult);
  const uploadedId = useBooth((s) => s.uploadedId);
  const markUploaded = useBooth((s) => s.markUploaded);
  const reset = useBooth((s) => s.reset);
  const online = useOnline();
  const shareable = useSyncExternalStore(noopSubscribe, canShareFiles, () => false);
  const [genError, setGenError] = useState(false);
  const [uploads, setUploads] = useState<Record<string, Upload>>({});
  const inFlight = useRef(new Set<string>());
  const photo = kept ?? result;
  const upload: Upload = photo ? (uploads[photoKey(photo)] ?? "idle") : "idle";
  const uploadState: Upload = uploadedId !== null ? "done" : upload;
  const retryUpload = () => photo && setUploads((u) => ({ ...u, [photoKey(photo)]: "idle" }));

  // Next.js keeps this page alive (hidden) after leaving it: the next visit starts on the result, not the thank-you.
  useLayoutEffect(
    () => () => {
      setKept(null);
      setGenError(false);
    },
    [],
  );

  /* ---------- 1. make the photo ---------- */
  useEffect(() => {
    if (!ready || !frame || result || genError) return;
    let alive = true;
    const byId = new Map(shots.map((s) => [s.id, s]));
    const blobs = picks.map((id) => byId.get(id ?? "")?.blob).filter((b): b is Blob => Boolean(b));
    renderFramedPhoto(frame, blobs)
      .then((blob) => {
        if (alive) setResult({ blob, url: URL.createObjectURL(blob), fileName: photoFileName(), createdAt: Date.now() });
      })
      .catch(() => alive && setGenError(true));
    return () => {
      alive = false;
    };
  }, [ready, frame, result, genError, shots, picks, setResult]);

  /* ---------- 2. save it to the event album, by itself ---------- */
  const runUpload = useCallback(
    async (photo: FinalPhoto) => {
      const key = photoKey(photo);
      if (inFlight.current.has(key)) return;
      inFlight.current.add(key);
      const set = (state: Upload) => setUploads((u) => ({ ...u, [key]: state }));
      set("uploading");
      try {
        for (let attempt = 0; ; attempt++) {
          if (!navigator.onLine) return set("offline");
          const res = await uploadToAlbum(photo.blob, photo.fileName);
          if (res.ok) {
            const current = useBooth.getState().result;
            if (current && photoKey(current) === key) markUploaded(res.id ?? "");
            return set("done");
          }
          if (res.reason === "not_configured") return set("unavailable");
          if (res.reason === "rejected" || attempt >= 2) return set("failed");
          set("retrying");
          await new Promise((r) => setTimeout(r, 2500 * (attempt + 1)));
        }
      } finally {
        inFlight.current.delete(key);
      }
    },
    [markUploaded],
  );

  useEffect(() => {
    if (!photo || uploadState === "done") return;
    if (upload === "idle" || (upload === "offline" && online)) void runUpload(photo);
  }, [photo, uploadState, upload, online, runUpload]);

  /* ---------- 3. thank you: forget the session once the album has it ---------- */
  useEffect(() => {
    if (phase === "thanks" && (uploadState === "done" || uploadState === "unavailable")) reset();
  }, [phase, uploadState, reset]);

  useEffect(() => () => void (kept && URL.revokeObjectURL(kept.url)), [kept]);

  const finish = (photo: FinalPhoto) => {
    setKept({ ...photo, url: URL.createObjectURL(photo.blob) });
    window.scrollTo({ top: 0 });
  };

  const download = (photo: FinalPhoto | null, thenFinish: boolean) => {
    if (!photo) return;
    downloadBlob(photo.blob, photo.fileName);
    if (thenFinish) setTimeout(() => finish(photo), 900);
    else toast.success("Downloading your photo");
  };

  const share = async (photo: FinalPhoto | null) => {
    if (!photo) return;
    try {
      await navigator.share({ files: [new File([photo.blob], photo.fileName, { type: "image/jpeg" })], title: "My BenbyBooth photo" });
      finish(photo);
    } catch (err) {
      if ((err as DOMException)?.name !== "AbortError") toast.error("Sharing didn't open. Use Download photo instead.");
    }
  };

  const startOver = () => {
    reset();
    router.push("/booth");
  };

  /* ---------- thank-you screen ---------- */
  if (phase === "thanks") {
    const settled = uploadState === "done" || uploadState === "unavailable";
    return (
      <main id="main" className="bg-festive sparkles flex min-h-svh flex-1 flex-col items-center justify-center gap-6 px-6 py-10 text-center">
        <LogoMark className="size-12" />
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.3em] text-brand">Paskong Benby</p>
          <h1 className="text-gold-glow mt-2 text-5xl font-bold tracking-tight sm:text-6xl">
            Salamat<span className="text-brand">!</span>
          </h1>
          <p className="mx-auto mt-3 max-w-sm text-lg text-muted-foreground">Thank you for celebrating with us. Your photo is on your phone.</p>
        </div>
        {kept && <img src={kept.url} alt="Your BenbyBooth photo" className="max-h-[32svh] w-auto rounded-md shadow-[0_20px_50px_-15px_rgb(0_0_0/0.8)]" />}
        <UploadStatus state={uploadState} onRetry={retryUpload} />
        <p className="text-sm text-muted-foreground">
          {settled ? "You can close this page now." : "Please keep this page open until your photo is saved to the album."}
        </p>
        <div className="flex flex-col items-center gap-2">
          <Button variant="ghost" onClick={() => download(kept, false)} className="h-11 rounded-full px-5 text-sm hover:bg-white/10">
            <Download aria-hidden="true" /> Didn&apos;t save? Download again
          </Button>
          <Button variant="outline" onClick={startOver} className="h-11 rounded-full border-white/25 bg-transparent px-5 hover:bg-white/10">
            Take another photo
          </Button>
        </div>
      </main>
    );
  }

  /* ---------- your photo ---------- */
  const making = !result && !genError;
  return (
    <BoothShell
      step={4}
      back={{ href: "/booth/review", label: "Back to picking photos" }}
      footer={
        <div className="flex flex-col gap-2 sm:flex-row-reverse">
          <Button
            onClick={() => download(result, true)}
            disabled={!result}
            className="h-13 flex-1 rounded-full bg-brand text-base font-semibold text-brand-foreground hover:bg-brand/90"
          >
            <Download aria-hidden="true" /> Download photo
          </Button>
          {shareable && (
            <Button
              variant="outline"
              onClick={() => void share(result)}
              disabled={!result}
              className="h-12 rounded-full border-white/25 bg-transparent px-5 hover:bg-white/10 sm:h-13"
            >
              <Share2 aria-hidden="true" /> Save to Photos or share
            </Button>
          )}
        </div>
      }
    >
      <div className="pb-4 pt-2 text-center sm:pt-4">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{making ? "Making your photo…" : genError ? "Something went wrong" : "Your photo is ready!"}</h1>
        {result && <p className="mt-1.5 text-muted-foreground">Download it to keep it on your phone.</p>}
      </div>

      {result && <UploadStatus state={uploadState} onRetry={retryUpload} className="pb-4" />}

      <div className="relative mx-auto grid h-[52svh] w-full place-items-center [container-type:size] short:h-[70svh] lg:h-[58svh]">
        {result ? (
          <img
            src={result.url}
            alt={`Your BenbyBooth photo in the ${frame?.name.toLowerCase() ?? ""} frame`}
            width={frame?.width}
            height={frame?.height}
            className="h-auto max-h-[100cqh] w-auto max-w-[100cqw] rounded-md shadow-[0_24px_60px_-20px_rgb(0_0_0/0.85)]"
          />
        ) : frame ? (
          <>
            <Collage
              frame={frame}
              photos={picks.map((id) => shots.find((s) => s.id === id)?.url ?? null)}
              style={{ width: `min(100cqw, calc(100cqh * ${frame.width / frame.height}))` }}
              className={cn(making && "opacity-60")}
              alt="Your photo, being made"
            />
            {making && (
              <div className="absolute inset-0 grid place-items-center" role="status">
                <span className="inline-flex items-center gap-2 rounded-full bg-black/70 px-4 py-2 text-sm font-semibold">
                  <CloudUpload aria-hidden="true" className="size-4 animate-pulse" /> Putting it together…
                </span>
              </div>
            )}
          </>
        ) : null}
      </div>

      {genError && (
        <div className="mt-4 flex flex-col items-center gap-3 text-center" role="alert">
          <p className="max-w-sm text-sm text-muted-foreground">Your phone couldn&apos;t make the photo. Your takes are safe, so you can try again.</p>
          <Button onClick={() => setGenError(false)} className="h-11 rounded-full px-5">
            <RefreshCw aria-hidden="true" /> Try again
          </Button>
        </div>
      )}
    </BoothShell>
  );
}

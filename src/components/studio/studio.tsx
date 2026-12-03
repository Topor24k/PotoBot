"use client";

import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Eye,
  LayoutGrid,
  Palette,
  Redo2,
  SlidersHorizontal,
  Sparkles,
  Sticker,
  Type,
  Undo2,
  Wand2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useBooth } from "@/lib/booth/store";
import { renderStrip } from "@/lib/render/render-strip";
import { designFromTemplate } from "@/lib/render/templates";
import type { Design, QrSpec } from "@/lib/render/types";
import { cn } from "@/lib/utils";
import { AdjustPanel, ColorsPanel, FiltersPanel, LayoutPanel, StickersPanel, TemplatesPanel, TextPanel, type PanelProps } from "./panels";
import { StudioCanvas, type Selection } from "./studio-canvas";
import { useShotSources } from "./use-shot-sources";

const TABS = [
  { id: "templates", label: "Templates", icon: Wand2, Panel: TemplatesPanel },
  { id: "layout", label: "Layout", icon: LayoutGrid, Panel: LayoutPanel },
  { id: "filters", label: "Filters", icon: Sparkles, Panel: FiltersPanel },
  { id: "colors", label: "Colors", icon: Palette, Panel: ColorsPanel },
  { id: "text", label: "Text", icon: Type, Panel: TextPanel },
  { id: "stickers", label: "Stickers", icon: Sticker, Panel: StickersPanel },
  { id: "adjust", label: "Adjust", icon: SlidersHorizontal, Panel: AdjustPanel },
] as const;
type TabId = (typeof TABS)[number]["id"];

const PLACEHOLDER_QR: QrSpec = { kind: "placeholder" };

/** Groups rapid edits (slider drags, typing) into one undo step. */
const historyClock = { last: 0 };

export function Studio() {
  const router = useRouter();
  const hydrate = useBooth((s) => s.hydrate);
  const hydrated = useBooth((s) => s.hydrated);
  const shots = useBooth((s) => s.shots);
  const design = useBooth((s) => s.design);
  const setDesign = useBooth((s) => s.setDesign);
  const saved = useBooth((s) => s.saved);
  const photos = useShotSources(shots);

  const [tab, setTab] = useState<TabId>("templates");
  const [selection, setSelection] = useState<Selection>(null);
  const [past, setPast] = useState<Design[]>([]);
  const [future, setFuture] = useState<Design[]>([]);
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    void hydrate().then(() => {
      const st = useBooth.getState();
      if (!st.shots.length || st.design) return;
      st.setDesign(designFromTemplate("minimal", st.shots.length));
    });
  }, [hydrate]);

  const pushHistory = useCallback((force = false) => {
    const current = useBooth.getState().design;
    if (!current) return;
    const now = Date.now();
    if (!force && now - historyClock.last < 700) return;
    historyClock.last = now;
    setPast((p) => [...p.slice(-40), current]);
    setFuture([]);
  }, []);

  const update = useCallback(
    (fn: (d: Design) => Design) => {
      pushHistory();
      setDesign(fn);
    },
    [pushHistory, setDesign],
  );

  const undo = useCallback(() => {
    if (!past.length) return;
    const prev = past[past.length - 1];
    const cur = useBooth.getState().design;
    setPast(past.slice(0, -1));
    if (cur) setFuture([cur, ...future]);
    setDesign(prev);
    historyClock.last = 0;
  }, [past, future, setDesign]);

  const redo = useCallback(() => {
    if (!future.length) return;
    const next = future[0];
    const cur = useBooth.getState().design;
    setFuture(future.slice(1));
    if (cur) setPast([...past, cur]);
    setDesign(next);
    historyClock.last = 0;
  }, [past, future, setDesign]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod || (e.target as HTMLElement)?.tagName === "INPUT") return;
      if (e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if (e.key.toLowerCase() === "y" || (e.key.toLowerCase() === "z" && e.shiftKey)) {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo]);

  const select = useCallback((s: Selection) => {
    setSelection(s);
    if (!s) return;
    if (s.type === "slot") setTab("adjust");
    if (s.type === "sticker") {
      const item = useBooth.getState().design?.stickers.find((x) => x.id === s.id);
      setTab(item?.kind === "text" ? "text" : "stickers");
    }
  }, []);

  const qr: QrSpec = useMemo(() => (saved ? { kind: "url", url: saved.url } : PLACEHOLDER_QR), [saved]);
  const sessionDate = useMemo(() => new Date(shots[0]?.takenAt ?? 0), [shots]);

  if (hydrated && !shots.length) {
    return (
      <main id="main" className="grid min-h-dvh place-items-center bg-background p-6 text-center">
        <div className="max-w-sm">
          <div className="mx-auto grid size-16 place-items-center rounded-2xl bg-muted">
            <Camera aria-hidden="true" className="size-7" />
          </div>
          <h1 className="mt-5 font-heading text-3xl font-extrabold">No photos yet</h1>
          <p className="mt-2 text-muted-foreground">Take some pictures first, then come back to design your strip.</p>
          <Button asChild className="mt-6 h-12 rounded-full bg-brand px-6 text-brand-foreground hover:bg-brand/90">
            <Link href="/booth">
              <Camera aria-hidden="true" /> Start taking pictures
            </Link>
          </Button>
        </div>
      </main>
    );
  }

  const ready = Boolean(design && photos.length === shots.length && photos.length);
  const active = TABS.find((t) => t.id === tab)!;
  const panelProps: PanelProps | null = design ? { design, photos, update, selection, setSelection: select } : null;

  return (
    <div className="flex h-dvh flex-col bg-background">
      {/* header */}
      <header className="z-20 flex h-16 shrink-0 items-center justify-between gap-2 border-b border-border bg-background/90 px-3 pt-safe backdrop-blur sm:px-5">
        <div className="flex items-center gap-1">
          <Button asChild variant="ghost" className="h-11 rounded-full px-3">
            <Link href="/booth?review=1">
              <ArrowLeft aria-hidden="true" />
              <span className="hidden sm:inline">Retake photos</span>
              <span className="sr-only sm:hidden">Back to photos</span>
            </Link>
          </Button>
        </div>
        <h1 className="font-heading text-lg font-extrabold">Studio</h1>
        <div className="flex items-center gap-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon" className="size-11 rounded-full" onClick={undo} disabled={!past.length} aria-label="Undo">
                <Undo2 aria-hidden="true" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Undo (Ctrl+Z)</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon" className="hidden size-11 rounded-full sm:inline-flex" onClick={redo} disabled={!future.length} aria-label="Redo">
                <Redo2 aria-hidden="true" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Redo (Ctrl+Y)</TooltipContent>
          </Tooltip>
          <Button variant="outline" className="hidden h-11 rounded-full px-4 sm:inline-flex" onClick={() => setPreviewOpen(true)} disabled={!ready}>
            <Eye aria-hidden="true" /> Preview
          </Button>
          <Button
            className="h-11 rounded-full bg-brand px-4 text-brand-foreground hover:bg-brand/90"
            disabled={!ready}
            onClick={() => router.push("/export")}
          >
            Finish <ArrowRight aria-hidden="true" />
          </Button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* preview */}
        <main id="main" className="relative min-h-0 flex-1 bg-muted/60">
          <div className="paper-grain pointer-events-none absolute inset-0" />
          {ready && design ? (
            <StudioCanvas
              design={design}
              photos={photos}
              qr={qr}
              date={sessionDate}
              selection={selection}
              onSelect={select}
              onGestureStart={() => pushHistory(true)}
              onLiveChange={(fn) => setDesign(fn)}
              className="p-4 sm:p-8"
            />
          ) : (
            <div className="grid size-full place-items-center" role="status">
              <div className="h-[70%] w-40 animate-pulse rounded bg-muted" />
              <span className="sr-only">Loading your photos…</span>
            </div>
          )}
          <Button
            variant="secondary"
            className="absolute bottom-3 right-3 h-11 rounded-full shadow-md sm:hidden"
            onClick={() => setPreviewOpen(true)}
            disabled={!ready}
          >
            <Eye aria-hidden="true" /> Preview
          </Button>
        </main>

        {/* tools */}
        <aside aria-label="Design tools" className="flex shrink-0 flex-col border-t border-border bg-card lg:w-[420px] lg:flex-row-reverse lg:border-l lg:border-t-0">
          <div
            role="tabpanel"
            id={`panel-${tab}`}
            aria-labelledby={`tab-${tab}`}
            className="max-h-[38svh] min-h-[38svh] overflow-y-auto overscroll-contain p-4 sm:p-5 lg:max-h-none lg:min-h-0 lg:flex-1"
          >
            <h2 className="mb-4 font-heading text-xl font-bold">{active.label}</h2>
            {panelProps ? <active.Panel {...panelProps} /> : null}
          </div>
          <div
            role="tablist"
            aria-label="Tools"
            aria-orientation="horizontal"
            className="scrollbar-none flex shrink-0 gap-1 overflow-x-auto border-t border-border px-2 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:flex-col lg:overflow-visible lg:border-r lg:border-t-0 lg:px-2 lg:py-3"
          >
            {TABS.map((t) => (
              <button
                key={t.id}
                id={`tab-${t.id}`}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                aria-controls={`panel-${t.id}`}
                onClick={() => setTab(t.id)}
                className={cn(
                  "flex min-w-[4.25rem] flex-1 flex-col items-center gap-1 rounded-xl px-2 py-2 text-[11px] font-semibold transition-colors lg:w-[4.5rem] lg:flex-none",
                  tab === t.id ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <t.icon aria-hidden="true" className="size-5" />
                {t.label}
              </button>
            ))}
          </div>
        </aside>
      </div>

      <PreviewDialog open={previewOpen} onOpenChange={setPreviewOpen} design={design} photos={photos} qr={qr} date={sessionDate} onFinish={() => router.push("/export")} />
    </div>
  );
}

function PreviewDialog({
  open,
  onOpenChange,
  design,
  photos,
  qr,
  date,
  onFinish,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  design: Design | null;
  photos: PanelProps["photos"];
  qr: QrSpec;
  date: Date;
  onFinish: () => void;
}) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!open || !design) return;
    let active = true;
    let made: string | null = null;
    const canvas = document.createElement("canvas");
    void renderStrip(canvas, { design, photos, scale: 1, qr, date, photoMaxDim: 1600 }).then(() =>
      canvas.toBlob((b) => {
        if (!b || !active) return;
        made = URL.createObjectURL(b);
        setUrl(made);
      }, "image/png"),
    );
    return () => {
      active = false;
      if (made) URL.revokeObjectURL(made);
      setUrl(null);
    };
  }, [open, design, photos, qr, date]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[94dvh] w-[min(92vw,720px)] max-w-none overflow-y-auto sm:max-w-none">
        <DialogTitle>Preview</DialogTitle>
        <DialogDescription>This is how your finished strip will look. The QR code is added when you save.</DialogDescription>
        <div className="perspective-near grid place-items-center rounded-xl bg-muted/60 p-4 sm:p-8">
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={url}
              alt="Finished photo strip preview"
              className="max-h-[66dvh] w-auto rounded-[2px] shadow-[0_40px_80px_-30px_rgba(0,0,0,0.5)] transition-transform duration-500 hover:[transform:rotateY(-8deg)_rotateX(4deg)] motion-reduce:transition-none"
            />
          ) : (
            <div className="h-[50dvh] w-40 animate-pulse rounded bg-muted" role="status" aria-label="Rendering preview" />
          )}
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" className="h-11 rounded-full px-5" onClick={() => onOpenChange(false)}>
            Keep editing
          </Button>
          <Button className="h-11 rounded-full bg-brand px-5 text-brand-foreground hover:bg-brand/90" onClick={onFinish}>
            Looks good <ArrowRight aria-hidden="true" />
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

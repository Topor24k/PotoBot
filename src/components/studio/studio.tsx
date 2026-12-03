"use client";

import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  Eye,
  LayoutGrid,
  Palette,
  Redo2,
  SlidersHorizontal,
  Sparkles,
  Sticker,
  Trash2,
  Type,
  Undo2,
  Wand2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { SIDE_PANEL_QUERY, useMediaQuery } from "@/hooks/use-media-query";
import { useBooth } from "@/lib/booth/store";
import { boothLayoutId, photoShape } from "@/lib/render/layouts";
import { renderStrip } from "@/lib/render/render-strip";
import { getSticker } from "@/lib/render/stickers";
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
  // Desktop and landscape phones keep the tools docked; portrait phones open them as a sheet.
  const docked = useMediaQuery(SIDE_PANEL_QUERY);

  const [tab, setTab] = useState<TabId>("templates");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [selection, setSelection] = useState<Selection>(null);
  const [past, setPast] = useState<Design[]>([]);
  const [future, setFuture] = useState<Design[]>([]);
  const [previewOpen, setPreviewOpen] = useState(false);
  const toolsOpen = docked || sheetOpen;

  useEffect(() => {
    void hydrate().then(() => {
      const st = useBooth.getState();
      if (!st.shots.length || st.design) return;
      st.setDesign(designFromTemplate("minimal", st.shots.length, { layoutId: boothLayoutId(st.shots.length, st.settings.layoutId, photoShape(st.shots)) }));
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

  /** A bigger change (template, layout, removing things): its own undo step plus an Undo toast. */
  const commit = useCallback(
    (fn: (d: Design) => Design, message: string) => {
      const before = useBooth.getState().design;
      if (!before) return;
      pushHistory(true);
      setDesign(fn);
      toast(message, {
        id: "studio-undo",
        duration: 5000,
        action: {
          label: "Undo",
          onClick: () => {
            pushHistory(true);
            setDesign(before);
            historyClock.last = 0;
          },
        },
      });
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
      if (e.key === "Escape" && sheetOpen && !docked) {
        setSheetOpen(false);
        return;
      }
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
  }, [undo, redo, sheetOpen, docked]);

  const select = useCallback((s: Selection) => {
    setSelection(s);
    if (!s) return;
    if (s.type === "slot") setTab("adjust");
    if (s.type === "sticker") {
      const item = useBooth.getState().design?.stickers.find((x) => x.id === s.id);
      setTab(item?.kind === "text" ? "text" : "stickers");
    }
  }, []);

  const removeSticker = useCallback(
    (id: string) => {
      const item = useBooth.getState().design?.stickers.find((s) => s.id === id);
      if (!item) return;
      commit((d) => ({ ...d, stickers: d.stickers.filter((s) => s.id !== id) }), item.kind === "text" ? "Text removed" : "Sticker removed");
      setSelection(null);
    },
    [commit],
  );

  const openTab = (id: TabId) => {
    if (!docked && sheetOpen && tab === id) setSheetOpen(false);
    else {
      setTab(id);
      setSheetOpen(true);
    }
  };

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
  const panelProps: PanelProps | null = design
    ? { design, photos, update, commit, removeSticker, selection, setSelection: select }
    : null;
  const selectedSticker = selection?.type === "sticker" ? design?.stickers.find((s) => s.id === selection.id) : undefined;

  return (
    <div className="flex h-dvh flex-col bg-background">
      {/* header */}
      <header className="z-20 flex h-14 shrink-0 items-center justify-between gap-1 border-b border-border bg-background/90 px-2 pt-safe backdrop-blur sm:h-16 sm:px-5">
        <Button asChild variant="ghost" className="h-11 rounded-full px-3">
          <Link href="/booth?review=1">
            <ArrowLeft aria-hidden="true" />
            <span className="hidden sm:inline">Retake photos</span>
            <span className="sr-only sm:hidden">Back to photos</span>
          </Link>
        </Button>
        <h1 className="sr-only font-heading text-lg font-extrabold sm:not-sr-only">Studio</h1>
        <div className="flex items-center gap-0.5 sm:gap-1">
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
              <Button variant="ghost" size="icon" className="size-11 rounded-full" onClick={redo} disabled={!future.length} aria-label="Redo">
                <Redo2 aria-hidden="true" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Redo (Ctrl+Y)</TooltipContent>
          </Tooltip>
          <Button
            variant="ghost"
            className="size-11 rounded-full p-0 sm:w-auto sm:border sm:border-border sm:px-4"
            onClick={() => setPreviewOpen(true)}
            disabled={!ready}
            aria-label="Preview"
          >
            <Eye aria-hidden="true" /> <span className="hidden sm:inline">Preview</span>
          </Button>
          <Button
            className="ml-1 h-11 rounded-full bg-brand px-4 text-brand-foreground hover:bg-brand/90"
            disabled={!ready}
            onClick={() => router.push("/export")}
          >
            Finish <ArrowRight aria-hidden="true" />
          </Button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row short:flex-row">
        {/* preview: the strip gets the whole screen until a tool is opened */}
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
              onRemoveSticker={removeSticker}
              className="p-4 sm:p-8"
            />
          ) : (
            <div className="grid size-full place-items-center" role="status">
              <div className="h-[70%] w-40 animate-pulse rounded bg-muted" />
              <span className="sr-only">Loading your photos…</span>
            </div>
          )}

          {/* what's selected, when the tools are tucked away */}
          {!toolsOpen && selection && (
            <div className="absolute inset-x-0 bottom-3 flex justify-center px-3">
              <div className="flex items-center gap-1 rounded-full border border-border bg-card/95 p-1 pl-4 shadow-lg backdrop-blur" role="group" aria-label="Selection">
                <span className="max-w-36 truncate text-sm font-semibold">
                  {selection.type === "slot"
                    ? `Photo ${selection.index + 1}`
                    : selectedSticker?.kind === "text"
                      ? `“${selectedSticker.text}”`
                      : `${getSticker(selectedSticker?.stickerId ?? "")?.name ?? "Sticker"}`}
                </span>
                <Button size="sm" className="h-10 rounded-full px-4" onClick={() => setSheetOpen(true)}>
                  {selection.type === "slot" ? "Adjust" : "Edit"}
                </Button>
                {selection.type === "sticker" && (
                  <Button size="icon" variant="ghost" className="size-10 rounded-full" onClick={() => removeSticker(selection.id)} aria-label="Remove">
                    <Trash2 aria-hidden="true" />
                  </Button>
                )}
                <Button size="icon" variant="ghost" className="size-10 rounded-full" onClick={() => setSelection(null)} aria-label="Deselect">
                  <X aria-hidden="true" />
                </Button>
              </div>
            </div>
          )}
        </main>

        {/* tools */}
        <aside
          aria-label="Design tools"
          className="flex shrink-0 flex-col border-t border-border bg-card lg:w-[420px] lg:flex-row-reverse lg:border-l lg:border-t-0 short:w-[22rem] short:flex-row-reverse short:border-l short:border-t-0"
        >
          {/* slide-up sheet on phones, always open when docked */}
          <div
            className={cn(
              "grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none lg:flex lg:min-h-0 lg:flex-1 short:flex short:min-h-0 short:flex-1",
              sheetOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
            )}
          >
            <div className="min-h-0 overflow-hidden lg:flex lg:flex-1 lg:flex-col short:flex short:flex-1 short:flex-col">
              <section
                role="tabpanel"
                id={`panel-${tab}`}
                aria-labelledby={`tab-${tab}`}
                inert={!toolsOpen}
                className="flex h-[min(44svh,24rem)] flex-col lg:h-auto lg:min-h-0 lg:flex-1 short:h-auto short:min-h-0 short:flex-1"
              >
                <SheetGrip title={active.label} onClose={() => setSheetOpen(false)} />
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4 sm:px-5 lg:p-5 short:p-4">
                  <h2 className="mb-4 hidden font-heading text-xl font-bold lg:block short:block">{active.label}</h2>
                  {panelProps ? <active.Panel {...panelProps} /> : null}
                </div>
              </section>
            </div>
          </div>
          <div
            role="tablist"
            aria-label="Tools"
            aria-orientation="horizontal"
            className="scrollbar-none flex shrink-0 gap-0.5 overflow-x-auto border-t border-border px-1 py-2 sm:gap-1 sm:px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:flex-col lg:overflow-visible lg:border-r lg:border-t-0 lg:px-2 lg:py-3 short:flex-col short:overflow-y-auto short:border-r short:border-t-0 short:px-1.5 short:py-2"
          >
            {TABS.map((t) => {
              const on = tab === t.id && toolsOpen;
              return (
                <button
                  key={t.id}
                  id={`tab-${t.id}`}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  aria-controls={`panel-${t.id}`}
                  aria-expanded={docked ? undefined : on}
                  onClick={() => openTab(t.id)}
                  className={cn(
                    "flex min-w-12 flex-1 flex-col items-center gap-1 rounded-xl px-0.5 py-2 text-[10px] font-semibold transition-colors sm:min-w-[4.25rem] sm:px-2 sm:text-[11px] lg:w-[4.5rem] lg:flex-none short:w-16 short:min-w-0 short:flex-none short:py-1.5",
                    on ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <t.icon aria-hidden="true" className="size-5" />
                  {t.label}
                </button>
              );
            })}
          </div>
        </aside>
      </div>

      <PreviewDialog open={previewOpen} onOpenChange={setPreviewOpen} design={design} photos={photos} qr={qr} date={sessionDate} onFinish={() => router.push("/export")} />
    </div>
  );
}

/** Sheet header on phones: drag the grip down (or tap Done) to tuck the tools away. */
function SheetGrip({ title, onClose }: { title: string; onClose: () => void }) {
  const start = useRef<number | null>(null);
  return (
    <div
      className="flex shrink-0 touch-none flex-col items-center px-4 pb-2 pt-2 lg:hidden short:hidden"
      onPointerDown={(e) => {
        start.current = e.clientY;
      }}
      onPointerUp={(e) => {
        if (start.current !== null && e.clientY - start.current > 48) onClose();
        start.current = null;
      }}
      onPointerCancel={() => {
        start.current = null;
      }}
    >
      <span className="h-1.5 w-10 rounded-full bg-muted-foreground/40" aria-hidden="true" />
      <div className="mt-1.5 flex w-full items-center justify-between">
        <h2 className="font-heading text-lg font-bold">{title}</h2>
        <Button variant="ghost" className="h-10 rounded-full px-3" onClick={onClose}>
          <Check aria-hidden="true" /> Done
        </Button>
      </div>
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

"use client";

import { Camera, Check, Clapperboard, Copy, Download, Eye, Globe, Images, Loader2, Lock, MoreHorizontal, Trash2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { PAGE_GUTTER } from "@/components/site/page-gutter";
import { useOnline } from "@/hooks/use-online";
import { SiteHeader } from "@/components/site/site-header";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { useBooth } from "@/lib/booth/store";
import { deleteCreation, type CreationRow } from "@/lib/creations";
import { siteUrl } from "@/lib/qr";
import { getTemplate } from "@/lib/render/templates";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { STORAGE_BUCKET } from "@/lib/supabase/config";
import { useUser } from "@/lib/supabase/use-user";
import { cn } from "@/lib/utils";

/** Cards fill the row: as many ~15rem columns as fit (2 on phones). */
const GRID = "grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] sm:gap-x-6";

type Item = CreationRow & { thumb?: string };

export function Gallery() {
  const { user, loading, configured, isAnonymous } = useUser();
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const supabase = getSupabaseBrowser();
    if (!supabase || !user) return;
    setError(null);
    const { data, error } = await supabase
      .from("creations")
      .select("id, slug, caption, title, template_id, layout_id, visibility, status, strip_path, strip_width, strip_height, photo_count, has_replay, view_count, scan_count, captured_at, created_at")
      .eq("status", "ready")
      .order("created_at", { ascending: false })
      .limit(120);
    if (error) {
      setError(error.message);
      setItems([]);
      return;
    }
    const rows = (data ?? []) as Item[];
    const paths = rows.map((r) => r.strip_path).filter(Boolean) as string[];
    if (paths.length) {
      const { data: signed } = await supabase.storage.from(STORAGE_BUCKET).createSignedUrls(paths, 60 * 60);
      const map = new Map(signed?.map((s) => [s.path, s.signedUrl]) ?? []);
      rows.forEach((r) => (r.thumb = r.strip_path ? map.get(r.strip_path) ?? undefined : undefined));
    }
    setItems(rows);
  }, [user]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!loading && user) void load();
  }, [loading, user, load]);

  // reload by itself when the connection comes back after a failed load
  const online = useOnline();
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (online && error && user) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [online]);

  async function setVisibility(item: Item, visibility: Item["visibility"]) {
    const supabase = getSupabaseBrowser();
    if (!supabase) return;
    const { error } = await supabase.from("creations").update({ visibility }).eq("id", item.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    setItems((list) => list?.map((x) => (x.id === item.id ? { ...x, visibility } : x)) ?? null);
    toast.success(visibility === "private" ? "Now only you can open it" : "Anyone with the QR can open it");
  }

  async function remove(item: Item) {
    const supabase = getSupabaseBrowser();
    if (!supabase || !user) return;
    try {
      await deleteCreation(supabase, user.id, item.id);
      setItems((list) => list?.filter((x) => x.id !== item.id) ?? null);
      // If the current booth session was this strip, forget its (now dead) link.
      await useBooth.getState().hydrate();
      if (useBooth.getState().saved?.creationId === item.id) useBooth.getState().setSaved(null);
      toast.success("Deleted. Its QR code no longer opens anything.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't delete.");
    }
  }

  async function download(item: Item) {
    const supabase = getSupabaseBrowser();
    if (!supabase || !item.strip_path) return;
    const { data, error } = await supabase.storage
      .from(STORAGE_BUCKET)
      .createSignedUrl(item.strip_path, 120, { download: `potobot-${item.slug}.png` });
    if (error || !data) {
      toast.error("Couldn't prepare the download.");
      return;
    }
    window.location.href = data.signedUrl;
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader wide className="bg-background/80 backdrop-blur-md" />
      <main id="main" className={cn("w-full flex-1 pb-16 pt-6 lg:pt-10", PAGE_GUTTER)}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">My gallery</p>
            <h1 className="text-display mt-2 text-5xl sm:text-6xl">Your memories</h1>
          </div>
          <Button asChild className="h-12 rounded-full bg-brand px-6 text-brand-foreground hover:bg-brand/90">
            <Link href="/booth">
              <Camera aria-hidden="true" /> New session
            </Link>
          </Button>
        </div>

        {isAnonymous && (
          <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm">
              <strong>You&apos;re saving as a guest on this device.</strong> Add your email to keep these strips and open
              them anywhere.
            </p>
            <Button asChild variant="outline" className="h-11 shrink-0 rounded-full">
              <Link href="/login?upgrade=1&next=/gallery">Keep my creations</Link>
            </Button>
          </div>
        )}

        <div className="mt-8">
          {!configured ? (
            <EmptyState title="Online gallery isn't set up" body="This server has no Supabase project connected. Strips you download stay on your device." />
          ) : loading || (user && items === null) ? (
            <ul className={GRID} aria-label="Loading">
              {Array.from({ length: 6 }).map((_, i) => (
                <li key={i} className="flex flex-col gap-3">
                  <Skeleton className="aspect-[3/4] w-full rounded-3xl" />
                  <Skeleton className="h-4 w-2/3 rounded-full" />
                  <Skeleton className="h-3 w-1/2 rounded-full" />
                </li>
              ))}
            </ul>
          ) : !user ? (
            <EmptyState
              title="Sign in to see your gallery"
              body="Strips you save online appear here with their QR links and Memory Replays."
              action={
                <Button asChild className="h-12 rounded-full px-6">
                  <Link href="/login?next=/gallery">Sign in</Link>
                </Button>
              }
            />
          ) : error ? (
            <EmptyState
              title={online ? "Couldn't load your gallery" : "You're offline"}
              body={
                online
                  ? "Something went wrong while loading your strips. Your saved strips are safe. Please try again."
                  : "Your gallery needs internet. It will load again as soon as you're back online."
              }
              action={
                <Button onClick={() => void load()} disabled={!online} className="h-12 rounded-full px-6">
                  Try again
                </Button>
              }
            />
          ) : items && items.length === 0 ? (
            <EmptyState
              title="No saved strips yet"
              body="Finish a strip and tap “Save & generate QR”. It will show up here."
              action={
                <Button asChild className="h-12 rounded-full bg-brand px-6 text-brand-foreground hover:bg-brand/90">
                  <Link href="/booth">
                    <Camera aria-hidden="true" /> Start taking pictures
                  </Link>
                </Button>
              }
            />
          ) : (
            <ul className={GRID}>
              {items?.map((item) => (
                <GalleryCard key={item.id} item={item} onVisibility={setVisibility} onDelete={remove} onDownload={download} />
              ))}
            </ul>
          )}
        </div>
      </main>
    </div>
  );
}

function GalleryCard({
  item,
  onVisibility,
  onDelete,
  onDownload,
}: {
  item: Item;
  onVisibility: (i: Item, v: Item["visibility"]) => Promise<void>;
  onDelete: (i: Item) => Promise<void>;
  onDownload: (i: Item) => Promise<void>;
}) {
  const [copied, setCopied] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const link = `${siteUrl()}/m/${item.slug}`;
  const date = new Date(item.captured_at ?? item.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  const name = item.caption || `${getTemplate(item.template_id).name} strip`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error("Couldn't copy the link.");
    }
  };

  return (
    <li className="flex min-w-0 flex-col">
      <Link
        href={`/m/${item.slug}`}
        aria-label={`Open ${name}`}
        className="group relative block aspect-[3/4] overflow-hidden rounded-3xl bg-muted/70 transition-colors hover:bg-muted"
      >
        {item.thumb ? (
          // Whole strip always visible: contain it inside the tile, shadow follows the image.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.thumb}
            alt=""
            loading="lazy"
            className="absolute inset-0 size-full object-contain p-4 drop-shadow-[0_12px_18px_rgba(0,0,0,0.22)] transition-transform duration-300 group-hover:-translate-y-1 group-hover:rotate-[-1deg] motion-reduce:transition-none sm:p-6"
          />
        ) : (
          <Images aria-hidden="true" className="absolute inset-0 m-auto size-8 text-muted-foreground" />
        )}
      </Link>

      <div className="mt-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="truncate font-semibold sm:text-base">{name}</h2>
          <p className="text-xs text-muted-foreground sm:text-sm">
            {date} · {item.photo_count} photo{item.photo_count === 1 ? "" : "s"}
          </p>
        </div>
        <span
          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs font-medium"
          title={`${item.view_count} views, ${item.scan_count} QR scans`}
        >
          <Eye aria-hidden="true" className="size-3" /> {item.view_count}
          <span className="sr-only">views</span>
        </span>
      </div>

      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="inline-flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
          {item.visibility === "private" ? (
            <>
              <Lock aria-hidden="true" className="size-3 shrink-0" /> <span className="truncate">Only me</span>
            </>
          ) : (
            <>
              <Globe aria-hidden="true" className="size-3 shrink-0" />{" "}
              <span className="truncate" title="Anyone with the QR code or link can open it">
                <span className="sm:hidden">QR link</span>
                <span className="hidden sm:inline">Anyone with QR</span>
              </span>
            </>
          )}
          {item.has_replay && (
            <>
              <span aria-hidden="true">·</span>
              <Clapperboard aria-hidden="true" className="size-3 shrink-0" /> <span className="sr-only">Has</span> Replay
            </>
          )}
        </span>

        <div className="flex shrink-0 items-center">
          <Button variant="ghost" size="icon" className="size-9 rounded-full" aria-label={copied ? "Link copied" : `Copy link to ${name}`} onClick={copyLink}>
            {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          </Button>
          <Button variant="ghost" size="icon" className="hidden size-9 rounded-full min-[400px]:inline-flex" aria-label={`Download ${name}`} onClick={() => void onDownload(item)}>
            <Download aria-hidden="true" />
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="size-9 rounded-full" aria-label={`More actions for ${name}`}>
                {deleting ? <Loader2 aria-hidden="true" className="animate-spin" /> : <MoreHorizontal aria-hidden="true" />}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem className="min-h-10 min-[400px]:hidden" onSelect={() => void onDownload(item)}>
                <Download aria-hidden="true" /> Download PNG
              </DropdownMenuItem>
              <DropdownMenuItem
                className="min-h-10"
                onSelect={() => void onVisibility(item, item.visibility === "private" ? "unlisted" : "private")}
              >
                {item.visibility === "private" ? (
                  <>
                    <Globe aria-hidden="true" /> Allow anyone with the QR
                  </>
                ) : (
                  <>
                    <Lock aria-hidden="true" /> Make it private
                  </>
                )}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" className="min-h-10" onSelect={() => setConfirmOpen(true)}>
                <Trash2 aria-hidden="true" /> Delete…
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this memory?</AlertDialogTitle>
            <AlertDialogDescription>
              The strip, its original photos and any Memory Replay are permanently deleted. Printed QR codes for it will
              stop working. This can&apos;t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={async () => {
                setDeleting(true);
                await onDelete(item);
                setDeleting(false);
              }}
            >
              Delete permanently
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </li>
  );
}

function EmptyState({ title, body, action }: { title: string; body: string; action?: React.ReactNode }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center rounded-3xl border border-dashed border-border px-6 py-16 text-center">
      <Images aria-hidden="true" className="size-10 text-muted-foreground" />
      <h2 className="mt-4 font-heading text-2xl font-bold">{title}</h2>
      <p className="mt-2 text-muted-foreground">{body}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

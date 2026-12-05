"use client";

import { Camera, Check } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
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
import { type Frame, FRAMES, slotGrid } from "@/lib/booth/frames";
import { useBooth } from "@/lib/booth/store";
import { cn } from "@/lib/utils";
import { BoothShell } from "./booth-shell";
import { Holly } from "./festive";
import { useBoothSession } from "./use-booth-session";

const PORTRAITS = [
  "/portraits/portrait-09.jpg",
  "/portraits/portrait-01.jpg",
  "/portraits/portrait-02.jpg",
  "/portraits/portrait-03.jpg",
  "/portraits/portrait-04.jpg",
  "/portraits/portrait-05.jpg",
  "/portraits/portrait-06.jpg",
  "/portraits/portrait-07.jpg",
  "/portraits/portrait-08.jpg",
];

const PHOTO_MATS = ["#f0c536", "#e890a8", "#c2e6df", "#d8c8f2", "#efb875", "#9fd8ee", "#efcbd5", "#a9d8a4", "#f5d992"];

/** Where the holly sits on each card (by position in the list), like decorations hung on the cards. */
const HOLLY: Record<number, string> = {
  0: "-top-5 left-1/2 w-16 -translate-x-1/2",
  1: "-bottom-4 -right-3 w-12 -rotate-[25deg]",
  3: "-top-5 -left-4 w-14 rotate-[20deg]",
};

/**
 * One frame as a numbered card: only its photo arrangement, filled with sample guests.
 * The frame's own design stays hidden until the photo is made.
 */
function FrameCard({ frame, index, current, onPick }: { frame: Frame; index: number; current: boolean; onPick: () => void }) {
  const grid = slotGrid(frame);
  const numberRight = index % 2 === 1;
  return (
    <button
      type="button"
      onClick={onPick}
      aria-label={`${frame.name}: ${frame.detail}`}
      aria-current={current ? "true" : undefined}
      className={cn(
        "ice-card relative block w-full rounded-lg px-3 pb-3 pt-11 transition-transform duration-150 motion-safe:hover:-translate-y-0.5 motion-safe:active:translate-y-0",
        // the coloured back layer uses box-shadow, so "selected" and focus use outlines
        current && "outline-3 outline-offset-3 outline-brand",
        "focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-white",
        index < 2 ? "layer-holly" : "layer-pine",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "sticker-number pointer-events-none absolute -top-5 font-rounded text-[clamp(2.75rem,7svh,3.75rem)] leading-none",
          numberRight ? "right-3" : "left-3",
        )}
      >
        {frame.count}
      </span>

      {/* the photo spots, sized to fit the card and keep their arrangement */}
      <span className="relative block h-[clamp(8.5rem,23svh,15rem)] [container-type:size]">
        <span
          className="absolute left-1/2 top-1/2 grid -translate-x-1/2 -translate-y-1/2 gap-1.5"
          style={{
            width: `min(78cqw, calc(78cqh * ${grid.cols / grid.rows}))`,
            aspectRatio: `${grid.cols} / ${grid.rows}`,
            gridTemplateColumns: `repeat(${grid.cols}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${grid.rows}, minmax(0, 1fr))`,
          }}
        >
          {grid.cells.map((cell, j) => (
            <span
              key={j}
              style={{ gridColumn: cell.col, gridRow: cell.row, backgroundColor: PHOTO_MATS[(index * 3 + j) % PHOTO_MATS.length] }}
              className="overflow-hidden rounded-[5px] p-1.5 shadow-[0_2px_6px_rgb(21_55_127/0.35)]"
            >
              <span className="relative block size-full overflow-hidden rounded-[2px]">
                <Image
                  src={PORTRAITS[(index * 3 + j) % PORTRAITS.length]}
                  alt=""
                  aria-hidden="true"
                  fill
                  sizes="(max-width: 640px) 24vw, 140px"
                  loading={index === 0 && j === 0 ? "eager" : "lazy"}
                  className="object-cover"
                />
              </span>
            </span>
          ))}
        </span>
      </span>

      {HOLLY[index] && <Holly className={cn("pointer-events-none absolute drop-shadow-[0_2px_2px_rgb(0_0_0/0.35)]", HOLLY[index])} />}

      {current && (
        <span className="absolute -bottom-3 left-1/2 grid size-7 -translate-x-1/2 place-items-center rounded-full bg-brand text-brand-foreground shadow">
          <Check aria-hidden="true" className="size-4" strokeWidth={3} />
        </span>
      )}
    </button>
  );
}

export function FramePicker() {
  const router = useRouter();
  useBoothSession("none");
  const frameId = useBooth((s) => s.frameId);
  const shotCount = useBooth((s) => s.shots.length);
  const chooseFrame = useBooth((s) => s.chooseFrame);
  const [switchTo, setSwitchTo] = useState<Frame | null>(null);

  const go = (frame: Frame) => {
    chooseFrame(frame.id);
    router.push("/booth/camera");
  };

  const pick = (frame: Frame) => {
    if (shotCount > 0 && frameId && frameId !== frame.id) setSwitchTo(frame);
    else go(frame);
  };

  return (
    <BoothShell step={1} back={{ href: "/", label: "Back to the start" }}>
      <div className="pb-7 pt-1 text-center sm:pb-9 sm:pt-4">
        <h1 className="font-poster text-[3rem] font-normal uppercase leading-[0.9] tracking-[0.05em] text-white [text-shadow:0_4px_0_rgb(0_0_0/0.35)] sm:text-[clamp(2.9rem,8.4svh,4.75rem)]">
          Choose your
          <span className="flex items-center justify-center gap-[0.18em] sm:ml-[0.25em] sm:inline-flex">
            frame
            <Camera aria-hidden="true" strokeWidth={2.25} className="-mt-[0.1em] size-[0.78em] rotate-12 drop-shadow-[0_4px_0_rgb(0_0_0/0.35)]" />
          </span>
        </h1>
        <p className="mt-2 text-sm text-muted-foreground sm:text-base">Tap how many photos you want.</p>
      </div>

      {/* staggered 2×2, like the reference: wide card beside a narrow one, then the other way round */}
      <ul className="mx-auto grid w-full max-w-xl grid-cols-5 gap-x-3 gap-y-8 px-1 sm:gap-x-5 sm:gap-y-10">
        {FRAMES.map((f, i) => {
          const g = slotGrid(f);
          return (
            <li key={f.id} className={g.cols / g.rows >= 1 ? "col-span-3" : "col-span-2"}>
              <FrameCard frame={f} index={i} current={f.id === frameId} onPick={() => pick(f)} />
            </li>
          );
        })}
      </ul>

      <AlertDialog open={switchTo !== null} onOpenChange={(o) => !o && setSwitchTo(null)}>
        <AlertDialogContent className="border-border bg-card text-foreground">
          <AlertDialogHeader>
            <AlertDialogTitle>Switch to the {switchTo?.name} frame?</AlertDialogTitle>
            <AlertDialogDescription>
              The {shotCount} photo{shotCount === 1 ? "" : "s"} you took for the other frame will be removed, and you&apos;ll take new ones.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep my photos</AlertDialogCancel>
            <AlertDialogAction onClick={() => switchTo && go(switchTo)}>Switch frame</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </BoothShell>
  );
}

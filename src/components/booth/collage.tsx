/* eslint-disable @next/next/no-img-element */
import { ImagePlus } from "lucide-react";
import { type Frame, slotStyle } from "@/lib/booth/frames";
import { cn } from "@/lib/utils";

/**
 * Live preview of the finished photo: photos sit in the frame's spots (centered,
 * filling the spot, exactly like the generated file) with the frame on top.
 */
export function Collage({
  frame,
  photos,
  className,
  emptyLabel = "Pick a photo",
  alt,
  style,
}: {
  frame: Frame;
  /** photo URL per spot, in order (null = empty spot) */
  photos: (string | null)[];
  className?: string;
  emptyLabel?: string;
  alt: string;
  style?: React.CSSProperties;
}) {
  return (
    <div
      role="img"
      aria-label={alt}
      className={cn("@container relative overflow-hidden rounded-md bg-[#0c0e24] shadow-[0_24px_60px_-20px_rgb(0_0_0/0.85)]", className)}
      style={{ aspectRatio: `${frame.width} / ${frame.height}`, ...style }}
    >
      {frame.slots.map((slot, i) => {
        const url = photos[i];
        return (
          <div key={i} className="absolute overflow-hidden" style={slotStyle(frame, slot)}>
            {url ? (
              <img src={url} alt="" className="size-full object-cover" />
            ) : (
              <div className="grid size-full place-items-center bg-white/[0.06]">
                <span className="flex flex-col items-center gap-1 px-2 text-center text-[clamp(0.55rem,2.4cqw,0.8rem)] font-semibold text-white/80">
                  <ImagePlus aria-hidden="true" className="size-[clamp(0.9rem,4cqw,1.5rem)]" />
                  {emptyLabel}
                </span>
              </div>
            )}
          </div>
        );
      })}
      <img src={frame.src} alt="" className="pointer-events-none absolute inset-0 size-full" />
    </div>
  );
}

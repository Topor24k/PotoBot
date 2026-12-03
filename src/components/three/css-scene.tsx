"use client";

import { useEffect, useState } from "react";
import { LogoMark } from "@/components/brand/logo";
import { samplePhoto } from "@/lib/render/sample-photos";
import { cn } from "@/lib/utils";

/**
 * Lightweight CSS-3D stand-in for the WebGL scene (reduced motion,
 * low-power devices, or no WebGL). Motion is CSS-only and disabled
 * entirely under prefers-reduced-motion.
 */
export function CssScene({ className, compact = false }: { className?: string; compact?: boolean }) {
  const [imgs, setImgs] = useState<string[]>([]);
  useEffect(() => {
    const urls = [0, 3, 5, 1].map((i) => {
      const p = samplePhoto(i, 320, 320);
      return p ? (p.image as HTMLCanvasElement).toDataURL("image/jpeg", 0.8) : "";
    });
    // generated once in the browser (canvas needed)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setImgs(urls);
  }, []);

  const cards = [
    { cls: "left-[6%] top-[14%] [--r:-10deg]", delay: "0s", img: imgs[0] },
    { cls: "right-[8%] top-[10%] [--r:9deg]", delay: "-1.5s", img: imgs[1] },
    { cls: "left-[12%] bottom-[10%] [--r:7deg]", delay: "-3s", img: imgs[2] },
    { cls: "right-[10%] bottom-[14%] [--r:-8deg]", delay: "-4.2s", img: imgs[3] },
  ];

  return (
    <div className={cn("pointer-events-none relative perspective-near", className)} aria-hidden="true">
      {cards.map((c, i) => (
        <div
          key={i}
          className={cn(
            "animate-float-y absolute w-[22%] max-w-36 rounded-sm bg-[#fbfaf7] p-[3%] pb-[9%] shadow-xl",
            compact && i > 1 && "hidden sm:block",
            c.cls,
          )}
          style={{ animationDelay: c.delay, transform: `rotate(var(--r))` }}
        >
          {c.img ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={c.img} alt="" className="aspect-square w-full object-cover" />
          ) : (
            <div className="aspect-square w-full bg-muted" />
          )}
        </div>
      ))}
      <div className="absolute inset-0 grid place-items-center">
        <div className="animate-float-y grid size-32 place-items-center rounded-[2rem] bg-foreground text-background shadow-2xl sm:size-40 [--r:-4deg]">
          <LogoMark className="size-20 text-background sm:size-24 [--background:var(--foreground)]" />
        </div>
      </div>
    </div>
  );
}

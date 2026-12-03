"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { siteUrl } from "@/lib/qr";
import { geometryFor, renderStrip } from "@/lib/render/render-strip";
import { samplePhotos } from "@/lib/render/sample-photos";
import { designFromTemplate } from "@/lib/render/templates";
import { cn } from "@/lib/utils";

/** Renders a template with illustrated sample photos, lazily when scrolled into view. */
export function TemplatePreview({
  templateId,
  layoutId = "strip-4",
  className,
  scale = 0.5,
  label,
}: {
  templateId: string;
  layoutId?: string;
  className?: string;
  scale?: number;
  label: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const size = useMemo(() => {
    const g = geometryFor(designFromTemplate(templateId, 8, { layoutId }));
    return { w: Math.round(g.width * scale), h: Math.round(g.height * scale) };
  }, [templateId, layoutId, scale]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let cancelled = false;
    const draw = () => {
      const design = designFromTemplate(templateId, 8, { layoutId });
      const photos = samplePhotos(8, 480, 360);
      void renderStrip(canvas, { design, photos, scale, qr: { kind: "url", url: siteUrl() }, photoMaxDim: 480 }).then(
        () => !cancelled && setReady(true),
      );
    };
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          io.disconnect();
          const idle = (window as Window & { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback;
          if (idle) idle(draw);
          else setTimeout(draw, 30);
        }
      },
      { rootMargin: "200px" },
    );
    io.observe(canvas);
    return () => {
      cancelled = true;
      io.disconnect();
    };
  }, [templateId, layoutId, scale]);

  return (
    <canvas
      ref={ref}
      width={size.w}
      height={size.h}
      role="img"
      aria-label={label}
      className={cn("h-auto w-full bg-muted transition-opacity duration-500", ready ? "opacity-100" : "opacity-0", className)}
    />
  );
}

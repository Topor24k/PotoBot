import { computeLayout, type LayoutDef } from "@/lib/render/layouts";
import { cn } from "@/lib/utils";

/** Tiny schematic of a strip layout: photo slots plus the caption area. */
export function LayoutThumb({ def, size = 56, className }: { def: LayoutDef; size?: number; className?: string }) {
  const g = computeLayout(def, 34, 18);
  const s = size / Math.max(g.width, g.height);
  return (
    <div
      className={cn("relative bg-background shadow-sm ring-1 ring-border", className)}
      style={{ width: g.width * s, height: g.height * s }}
      aria-hidden="true"
    >
      {g.slots.map((r, i) => (
        <span key={i} className="absolute rounded-[1px] bg-foreground/70" style={{ left: r.x * s, top: r.y * s, width: r.w * s, height: r.h * s }} />
      ))}
      <span
        className="absolute bg-foreground/20"
        style={{ left: g.footer.x * s, top: g.footer.y * s, width: g.footer.w * s * 0.5, height: Math.max(2, g.footer.h * s * 0.25) }}
      />
    </div>
  );
}

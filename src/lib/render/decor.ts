import type { LayoutGeometry } from "./layouts";
import type { DecorId, PatternId } from "./types";

type Ctx = CanvasRenderingContext2D;

function rng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

export function heartPathAt(ctx: Ctx, cx: number, cy: number, size: number) {
  const s = size / 100;
  ctx.beginPath();
  ctx.moveTo(cx, cy + 36 * s);
  ctx.bezierCurveTo(cx - 30 * s, cy + 16 * s, cx - 42 * s, cy - 2 * s, cx - 38 * s, cy - 18 * s);
  ctx.bezierCurveTo(cx - 34 * s, cy - 34 * s, cx - 14 * s, cy - 38 * s, cx, cy - 22 * s);
  ctx.bezierCurveTo(cx + 14 * s, cy - 38 * s, cx + 34 * s, cy - 34 * s, cx + 38 * s, cy - 18 * s);
  ctx.bezierCurveTo(cx + 42 * s, cy - 2 * s, cx + 30 * s, cy + 16 * s, cx, cy + 36 * s);
  ctx.closePath();
}

export function starPathAt(ctx: Ctx, cx: number, cy: number, r: number, inner = 0.45, points = 5) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = (Math.PI / points) * i - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * inner;
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

export function sparkleAt(ctx: Ctx, cx: number, cy: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.quadraticCurveTo(cx + r * 0.15, cy - r * 0.15, cx + r, cy);
  ctx.quadraticCurveTo(cx + r * 0.15, cy + r * 0.15, cx, cy + r);
  ctx.quadraticCurveTo(cx - r * 0.15, cy + r * 0.15, cx - r, cy);
  ctx.quadraticCurveTo(cx - r * 0.15, cy - r * 0.15, cx, cy - r);
  ctx.closePath();
}

/** Background pattern over the whole strip (in design units; ctx is pre-scaled). */
export function drawPattern(ctx: Ctx, pattern: PatternId, color: string, W: number, H: number, unit: number) {
  if (pattern === "none") return;
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  const r = rng(7);
  switch (pattern) {
    case "dots": {
      const step = 34 * unit;
      for (let y = step / 2, row = 0; y < H; y += step, row++) {
        for (let x = (row % 2 ? step : step / 2); x < W; x += step) {
          ctx.beginPath();
          ctx.arc(x, y, 5.5 * unit, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case "grid": {
      const step = 30 * unit;
      ctx.lineWidth = 1.4 * unit;
      ctx.globalAlpha = 0.6;
      for (let x = 0; x < W; x += step) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = 0; y < H; y += step) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      break;
    }
    case "stripes": {
      const step = 28 * unit;
      ctx.lineWidth = 10 * unit;
      for (let x = -H; x < W + H; x += step) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + H, H); ctx.stroke(); }
      break;
    }
    case "checker": {
      const step = 30 * unit;
      for (let y = 0, row = 0; y < H; y += step, row++) {
        for (let x = (row % 2) * step; x < W; x += step * 2) ctx.fillRect(x, y, step, step);
      }
      break;
    }
    case "hearts": {
      const step = 70 * unit;
      ctx.globalAlpha = 0.55;
      for (let y = step / 2, row = 0; y < H + step; y += step * 0.8, row++) {
        for (let x = row % 2 ? 0 : step / 2; x < W + step; x += step) {
          heartPathAt(ctx, x, y, 30 * unit);
          ctx.fill();
        }
      }
      break;
    }
    case "stars": {
      ctx.globalAlpha = 0.5;
      const count = Math.round((W * H) / (9000 * unit * unit));
      for (let i = 0; i < count; i++) {
        const big = r() > 0.85;
        starPathAt(ctx, r() * W, r() * H, (big ? 9 : 4) * unit);
        ctx.fill();
      }
      break;
    }
    case "confetti": {
      const palette = [color, "#2a9d8f", "#f4a261", "#8338ec", "#3a86ff"];
      const count = Math.round((W * H) / (4200 * unit * unit));
      for (let i = 0; i < count; i++) {
        ctx.save();
        ctx.fillStyle = palette[i % palette.length];
        ctx.translate(r() * W, r() * H);
        ctx.rotate(r() * Math.PI);
        if (i % 3 === 0) { ctx.beginPath(); ctx.arc(0, 0, 4.5 * unit, 0, Math.PI * 2); ctx.fill(); }
        else ctx.fillRect(-7 * unit, -2.6 * unit, 14 * unit, 5.2 * unit);
        ctx.restore();
      }
      break;
    }
    case "sunburst": {
      const cx = W / 2, cy = H * 1.02;
      const rays = 28;
      const len = Math.hypot(W, H) * 1.2;
      ctx.globalAlpha = 0.35;
      for (let i = 0; i < rays; i += 2) {
        const a1 = Math.PI + (Math.PI / rays) * i;
        const a2 = Math.PI + (Math.PI / rays) * (i + 1);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a1) * len, cy + Math.sin(a1) * len);
        ctx.lineTo(cx + Math.cos(a2) * len, cy + Math.sin(a2) * len);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case "paper": {
      ctx.globalAlpha = 0.22;
      const count = Math.round((W * H) / (600 * unit * unit));
      for (let i = 0; i < count; i++) ctx.fillRect(r() * W, r() * H, 1.6 * unit, 1.6 * unit);
      ctx.globalAlpha = 0.12;
      ctx.lineWidth = 1 * unit;
      for (let i = 0; i < count / 12; i++) {
        const x = r() * W, y = r() * H;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (r() - 0.5) * 30 * unit, y + (r() - 0.5) * 10 * unit); ctx.stroke();
      }
      break;
    }
  }
  ctx.restore();
}

/** Template flourishes. Drawn after photos (tape, sparkles) or before (frame) depending on id. */
export function drawDecor(ctx: Ctx, decor: DecorId, color: string, g: LayoutGeometry, phase: "under" | "over") {
  if (decor === "none") return;
  const { width: W, height: H, unit, slots } = g;
  const r = rng(42);
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;

  if (phase === "under") {
    if (decor === "sprockets") {
      const pad = slots[0]?.x ?? 40;
      const hw = Math.min(pad * 0.42, 18 * unit);
      const hh = hw * 0.72;
      const step = hh * 2.4;
      for (let y = step * 0.5; y < H - hh; y += step) {
        roundRect(ctx, pad * 0.5 - hw / 2, y, hw, hh, hh * 0.25); ctx.fill();
        roundRect(ctx, W - pad * 0.5 - hw / 2, y, hw, hh, hh * 0.25); ctx.fill();
      }
    }
    if (decor === "goldframe") {
      const inset = (slots[0]?.x ?? 40) * 0.42;
      ctx.lineWidth = 2.4 * unit;
      ctx.strokeRect(inset, inset, W - inset * 2, H - inset * 2);
      ctx.lineWidth = 1 * unit;
      ctx.strokeRect(inset + 6 * unit, inset + 6 * unit, W - (inset + 6 * unit) * 2, H - (inset + 6 * unit) * 2);
    }
    if (decor === "rainbow") {
      const colors = ["#ef476f", "#ffd166", "#06d6a0", "#118ab2"];
      const band = 9 * unit;
      ctx.globalAlpha = 0.95;
      colors.forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.fillRect(0, H - band * (colors.length - i), W, band);
      });
    }
    ctx.restore();
    return;
  }

  // phase === "over"
  switch (decor) {
    case "tape": {
      slots.forEach((s, i) => {
        ctx.save();
        const tw = Math.min(s.w * 0.36, 150 * unit);
        const th = tw * 0.3;
        ctx.translate(s.x + s.w * (i % 2 ? 0.78 : 0.22), s.y + 2 * unit);
        ctx.rotate(((i % 2 ? 1 : -1) * (6 + r() * 6) * Math.PI) / 180);
        ctx.globalAlpha = 0.78;
        ctx.fillStyle = color;
        ctx.fillRect(-tw / 2, -th / 2, tw, th);
        ctx.globalAlpha = 0.25;
        ctx.fillStyle = "#ffffff";
        for (let x = -tw / 2; x < tw / 2; x += 10 * unit) ctx.fillRect(x, -th / 2, 4 * unit, th);
        ctx.restore();
      });
      break;
    }
    case "sparkles": {
      const n = 10 + slots.length * 2;
      for (let i = 0; i < n; i++) {
        const s = slots[i % slots.length];
        const onLeft = i % 2 === 0;
        const x = onLeft ? s.x + r() * 18 * unit - 8 * unit : s.x + s.w - r() * 18 * unit + 8 * unit;
        const y = s.y + r() * s.h;
        ctx.globalAlpha = 0.9;
        sparkleAt(ctx, x, y, (6 + r() * 12) * unit);
        ctx.fill();
      }
      break;
    }
    case "bunting": {
      const colors = [color, "#2a9d8f", "#f4a261", "#3a86ff", "#ffbe0b"];
      const flags = Math.max(5, Math.round(W / (60 * unit)));
      const fw = W / flags;
      const sag = 12 * unit;
      ctx.lineWidth = 2 * unit;
      ctx.strokeStyle = "#264653";
      ctx.beginPath();
      ctx.moveTo(0, 6 * unit);
      ctx.quadraticCurveTo(W / 2, 6 * unit + sag * 2, W, 6 * unit);
      ctx.stroke();
      for (let i = 0; i < flags; i++) {
        const x0 = i * fw + fw * 0.08;
        const x1 = (i + 1) * fw - fw * 0.08;
        const t0 = x0 / W, t1 = x1 / W;
        const y0 = 6 * unit + sag * 4 * t0 * (1 - t0);
        const y1 = 6 * unit + sag * 4 * t1 * (1 - t1);
        ctx.fillStyle = colors[i % colors.length];
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.lineTo((x0 + x1) / 2, (y0 + y1) / 2 + fw * 0.7);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case "goldframe": {
      // leaf sprigs at the top corners
      const sprig = (x: number, y: number, flip: number) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(flip * unit, unit);
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(30, 10, 60, 4); ctx.stroke();
        for (let i = 0; i < 5; i++) {
          const lx = 10 + i * 11;
          ctx.beginPath();
          ctx.ellipse(lx, 4 - (i % 2 ? -6 : 6), 6, 2.6, (i % 2 ? 0.6 : -0.6), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      };
      const fx = g.footer.x, fy = g.footer.y + 8 * unit;
      sprig(W / 2 - 14 * unit, fy, -1);
      sprig(W / 2 + 14 * unit, fy, 1);
      void fx;
      break;
    }
    case "hearts": {
      const n = 6 + slots.length * 2;
      for (let i = 0; i < n; i++) {
        const s = slots[i % slots.length];
        const corner = i % 4;
        const x = corner % 2 === 0 ? s.x + 4 * unit : s.x + s.w - 4 * unit;
        const y = corner < 2 ? s.y + 4 * unit : s.y + s.h - 4 * unit;
        ctx.globalAlpha = 0.95;
        heartPathAt(ctx, x + (r() - 0.5) * 16 * unit, y + (r() - 0.5) * 16 * unit, (14 + r() * 14) * unit);
        ctx.fill();
      }
      break;
    }
    case "caps": {
      const cap = (x: number, y: number, s: number, rot: number) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rot);
        ctx.fillStyle = "#0b0b0b";
        ctx.beginPath(); ctx.moveTo(0, -s * 0.35); ctx.lineTo(s, 0); ctx.lineTo(0, s * 0.35); ctx.lineTo(-s, 0); ctx.closePath(); ctx.fill();
        ctx.fillRect(-s * 0.5, 0, s, s * 0.45);
        ctx.strokeStyle = color; ctx.lineWidth = s * 0.08;
        ctx.beginPath(); ctx.moveTo(s * 0.8, 0.05 * s); ctx.lineTo(s * 0.8, s * 0.6); ctx.stroke();
        ctx.fillStyle = color; ctx.beginPath(); ctx.arc(s * 0.8, s * 0.66, s * 0.1, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      };
      for (let i = 0; i < Math.min(slots.length, 4); i++) {
        const s = slots[i];
        cap(s.x + s.w - 10 * unit, s.y + 10 * unit, 26 * unit, 0.3);
      }
      for (let i = 0; i < 14; i++) {
        starPathAt(ctx, r() * W, g.footer.y + r() * g.footer.h, (3 + r() * 6) * unit);
        ctx.fill();
      }
      break;
    }
    case "doodles": {
      ctx.lineWidth = 3 * unit;
      ctx.lineCap = "round";
      slots.forEach((s, i) => {
        const x = i % 2 ? s.x + s.w - 6 * unit : s.x + 6 * unit;
        const y = i % 2 ? s.y + s.h - 6 * unit : s.y + 6 * unit;
        starPathAt(ctx, x, y, 22 * unit, 0.42, 4);
        ctx.fill();
        ctx.save();
        ctx.fillStyle = "#ffffff";
        sparkleAt(ctx, x + (i % 2 ? -34 : 34) * unit, y + (i % 2 ? -20 : 20) * unit, 9 * unit);
        ctx.fill();
        ctx.restore();
      });
      break;
    }
  }
  ctx.restore();
}

export function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

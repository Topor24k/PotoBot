"use client";

import { Camera } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/** Thumb-reach start button on phones once the hero CTA scrolls away. */
export function StickyCta() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const target = document.getElementById("start-cta");
    if (!target) return;
    const io = new IntersectionObserver(([e]) => setShow(!e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(target);
    return () => io.disconnect();
  }, []);
  return (
    <div
      className={cn(
        "fixed inset-x-0 bottom-0 z-30 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] transition-transform duration-300 md:hidden motion-reduce:transition-none",
        show ? "translate-y-0" : "pointer-events-none translate-y-[140%]",
      )}
    >
      <Link
        href="/booth"
        tabIndex={show ? 0 : -1}
        aria-hidden={!show}
        className="flex h-14 items-center justify-center gap-2 rounded-full bg-brand font-semibold text-brand-foreground shadow-[0_12px_30px_-8px_rgba(0,0,0,0.45)]"
      >
        <Camera aria-hidden="true" className="size-5" />
        Start taking pictures
      </Link>
    </div>
  );
}

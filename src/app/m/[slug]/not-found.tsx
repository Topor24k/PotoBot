import Link from "next/link";
import { LogoMark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";

export default function MemoryNotFound() {
  return (
    <main id="main" className="grid min-h-dvh flex-1 place-items-center p-6 text-center">
      <div className="max-w-sm">
        <div className="mx-auto grid size-16 place-items-center rounded-2xl bg-muted">
          <LogoMark className="size-9" />
        </div>
        <h1 className="mt-5 font-heading text-3xl font-extrabold">Memory not found</h1>
        <p className="mt-2 text-muted-foreground">
          This QR code or link doesn&apos;t match a saved strip. It may have been deleted by its owner.
        </p>
        <Button asChild className="mt-6 h-12 rounded-full bg-brand px-6 text-brand-foreground hover:bg-brand/90">
          <Link href="/booth">Make your own strip</Link>
        </Button>
      </div>
    </main>
  );
}

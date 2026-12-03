import { Lock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LogoMark } from "@/components/brand/logo";
import { MemoryView } from "@/components/memory/memory-view";
import { Button } from "@/components/ui/button";
import { loadMemory } from "@/lib/memory";

export const metadata: Metadata = {
  title: "A POTOBOT memory",
  description: "A photo strip made with POTOBOT. View and download the digital copy.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function MemoryPage({ params, searchParams }: PageProps<"/m/[slug]">) {
  return (
    <Suspense fallback={<MemorySkeleton />}>
      <MemoryContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function MemoryContent({ params, searchParams }: Pick<PageProps<"/m/[slug]">, "params" | "searchParams">) {
  const { slug } = await params;
  const sp = await searchParams;
  const source = typeof sp.s === "string" ? sp.s : null;
  const result = await loadMemory(slug);

  if (result.status === "notfound") notFound();
  if (result.status === "private") {
    return (
      <Message
        icon={<Lock aria-hidden="true" className="size-7" />}
        title="This memory is private"
        body="Its owner made it visible only to themselves. If it's yours, sign in to view it."
        action={
          <Button asChild className="h-12 rounded-full px-6">
            <Link href={`/login?next=/m/${slug}`}>Sign in</Link>
          </Button>
        }
      />
    );
  }
  if (result.status === "error") {
    return <Message icon={<LogoMark className="size-9" />} title="Can't show this memory right now" body={result.message} />;
  }
  return <MemoryView data={result.data} source={source} />;
}

function Message({ icon, title, body, action }: { icon: React.ReactNode; title: string; body: string; action?: React.ReactNode }) {
  return (
    <main id="main" className="grid min-h-dvh flex-1 place-items-center p-6 text-center">
      <div className="max-w-sm">
        <div className="mx-auto grid size-16 place-items-center rounded-2xl bg-muted">{icon}</div>
        <h1 className="mt-5 font-heading text-3xl font-extrabold">{title}</h1>
        <p className="mt-2 text-muted-foreground">{body}</p>
        <div className="mt-6 flex flex-col items-center gap-3">
          {action}
          <Button asChild variant="ghost" className="h-11 rounded-full px-5">
            <Link href="/">Go to POTOBOT</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}

function MemorySkeleton() {
  return (
    <main id="main" className="mx-auto grid w-full max-w-6xl flex-1 gap-8 px-4 py-24 sm:px-6 lg:grid-cols-[1fr_380px]" aria-busy="true">
      <div className="grid h-[70svh] place-items-center rounded-[2rem] bg-muted/60">
        <div className="h-[80%] w-40 animate-pulse rounded bg-muted" />
      </div>
      <div className="h-80 animate-pulse rounded-3xl bg-muted/60" />
      <span className="sr-only" role="status">
        Loading memory…
      </span>
    </main>
  );
}

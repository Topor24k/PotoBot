"use client";

import { Images, LogIn, LogOut, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogoMark, Wordmark } from "@/components/brand/logo";
import { PAGE_GUTTER } from "@/components/site/page-gutter";
import { Button } from "@/components/ui/button";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { useUser } from "@/lib/supabase/use-user";
import { cn } from "@/lib/utils";

export function SiteHeader({
  className,
  links = true,
  wide = false,
}: {
  className?: string;
  links?: boolean;
  /** Edge-to-edge layout (landing page) instead of the centred 7xl container. */
  wide?: boolean;
}) {
  const { user, isAnonymous, configured } = useUser();
  const router = useRouter();
  const signedIn = Boolean(user && !isAnonymous);

  async function signOut() {
    await getSupabaseBrowser()?.auth.signOut();
    router.refresh();
  }

  return (
    <header className={cn("sticky top-0 z-40 pt-safe", className)}>
      <div className={cn("flex h-16 items-center justify-between gap-3", wide ? PAGE_GUTTER : "mx-auto max-w-7xl px-4 sm:px-6")}>
        <Link href="/" className="inline-flex items-center gap-2 rounded-lg" aria-label="POTOBOT home">
          <LogoMark className="size-8" />
          <Wordmark className="hidden text-lg min-[380px]:inline" />
        </Link>
        <nav aria-label="Main" className="flex items-center gap-1 sm:gap-2">
          {links && (
            <Button asChild variant="ghost" className="hidden h-11 rounded-full px-4 md:inline-flex">
              <Link href="/#how">How it works</Link>
            </Button>
          )}
          <Button asChild variant="ghost" className="h-11 rounded-full px-3 sm:px-4">
            <Link href="/gallery">
              <Images aria-hidden="true" />
              <span>Gallery</span>
            </Link>
          </Button>
          {configured &&
            (signedIn ? (
              <Button variant="outline" className="h-11 rounded-full px-3 sm:px-4" onClick={signOut}>
                <UserRound aria-hidden="true" className="sm:hidden" />
                <LogOut aria-hidden="true" className="hidden sm:block" />
                <span className="sr-only sm:not-sr-only">Sign out</span>
              </Button>
            ) : (
              <Button asChild variant="outline" className="h-11 rounded-full px-3 sm:px-4">
                <Link href="/login">
                  <LogIn aria-hidden="true" />
                  <span className="sr-only sm:not-sr-only">Sign in</span>
                </Link>
              </Button>
            ))}
        </nav>
      </div>
    </header>
  );
}

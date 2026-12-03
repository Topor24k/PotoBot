"use client";

import { ArrowLeft, Loader2, MailCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { LogoMark, Wordmark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { useUser } from "@/lib/supabase/use-user";
import { cn } from "@/lib/utils";

type Mode = "signin" | "signup" | "magic";

export function LoginForm() {
  const router = useRouter();
  const { user, isAnonymous, configured } = useUser();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const [next, setNext] = useState("/gallery");
  const emailId = useId();
  const pwId = useId();
  const errId = useId();

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const n = p.get("next");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (n && n.startsWith("/") && !n.startsWith("//")) setNext(n);
    const e = p.get("error");
    if (e) setError(e === "config" ? "Sign-in isn't configured on this server." : e);
    if (p.get("upgrade") === "1") setMode("signup");
  }, []);

  const redirectTo = () => `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const supabase = getSupabaseBrowser();
    if (!supabase) return;
    setError(null);
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Enter a valid email address, like name@example.com.");
    if (mode !== "magic" && !(mode === "signup" && isAnonymous) && password.length < 8)
      return setError("Use a password with at least 8 characters.");
    setBusy(true);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.push(next);
        router.refresh();
      } else if (mode === "magic") {
        const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo() } });
        if (error) throw error;
        setSent(email);
      } else if (isAnonymous) {
        // Upgrade the guest account so creations saved on this device are kept.
        const { error } = await supabase.auth.updateUser({ email }, { emailRedirectTo: redirectTo() });
        if (error) throw error;
        setSent(email);
      } else {
        const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: redirectTo() } });
        if (error) throw error;
        if (data.session) {
          router.push(next);
          router.refresh();
        } else setSent(email);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const titles: Record<Mode, string> = {
    signin: "Welcome back",
    signup: isAnonymous ? "Keep your creations" : "Create your account",
    magic: "Email me a sign-in link",
  };

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 py-6">
      <div className="flex items-center justify-between">
        <Button asChild variant="ghost" className="h-11 rounded-full px-3">
          <Link href="/">
            <ArrowLeft aria-hidden="true" /> Home
          </Link>
        </Button>
        <span className="inline-flex items-center gap-2">
          <LogoMark className="size-7" />
          <Wordmark className="text-base" />
        </span>
      </div>

      <main id="main" className="flex flex-1 flex-col justify-center py-10">
        {!configured ? (
          <div className="rounded-3xl border border-border bg-card p-6">
            <h1 className="font-heading text-2xl font-bold">Accounts aren&apos;t set up yet</h1>
            <p className="mt-2 text-muted-foreground">
              This POTOBOT server has no Supabase project connected. You can still take pictures and download strips.
            </p>
          </div>
        ) : sent ? (
          <div className="rounded-3xl border border-border bg-card p-6 text-center" role="status">
            <MailCheck aria-hidden="true" className="mx-auto size-10" />
            <h1 className="mt-4 font-heading text-2xl font-bold">Check your email</h1>
            <p className="mt-2 text-muted-foreground">
              We sent a link to <strong className="text-foreground">{sent}</strong>. Open it on this device to finish.
            </p>
            <Button variant="ghost" className="mt-4 h-11" onClick={() => setSent(null)}>
              Use a different email
            </Button>
          </div>
        ) : (
          <>
            <h1 className="text-display text-4xl">{titles[mode]}</h1>
            <p className="mt-3 text-muted-foreground">
              {mode === "signup" && isAnonymous
                ? "Add your email to keep the strips you saved as a guest and open your gallery on any device."
                : "Your gallery keeps every strip you save, with its QR link and Memory Replay."}
            </p>
            {user && !isAnonymous && (
              <p className="mt-4 rounded-2xl bg-muted p-3 text-sm">
                You&apos;re signed in as <strong>{user.email}</strong>.{" "}
                <Link href="/gallery" className="underline underline-offset-2">
                  Go to your gallery
                </Link>
              </p>
            )}

            <div role="tablist" aria-label="Sign-in options" className="mt-8 flex gap-1 rounded-full bg-muted p-1">
              {(["signin", "signup"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={mode === m}
                  onClick={() => {
                    setMode(m);
                    setError(null);
                  }}
                  className={cn("h-10 flex-1 rounded-full text-sm font-semibold", mode === m ? "bg-foreground text-background" : "hover:bg-background/60")}
                >
                  {m === "signin" ? "Sign in" : "Create account"}
                </button>
              ))}
            </div>

            <form onSubmit={submit} noValidate className="mt-6 flex flex-col gap-4">
              <div className="grid gap-1.5">
                <Label htmlFor={emailId}>Email</Label>
                <Input
                  id={emailId}
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? errId : undefined}
                  className="h-12 border-input"
                />
              </div>
              {mode !== "magic" && !(mode === "signup" && isAnonymous) && (
                <div className="grid gap-1.5">
                  <Label htmlFor={pwId}>Password</Label>
                  <Input
                    id={pwId}
                    type="password"
                    autoComplete={mode === "signin" ? "current-password" : "new-password"}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? errId : undefined}
                    className="h-12 border-input"
                  />
                  {mode === "signup" && <p className="text-xs text-muted-foreground">At least 8 characters.</p>}
                </div>
              )}
              {error && (
                <p id={errId} role="alert" className="rounded-xl bg-brand-soft px-3 py-2 text-sm text-destructive">
                  {error}
                </p>
              )}
              <Button type="submit" disabled={busy} className="h-12 rounded-full text-base">
                {busy && <Loader2 aria-hidden="true" className="animate-spin" />}
                {mode === "signin" ? "Sign in" : mode === "magic" ? "Send link" : isAnonymous ? "Send confirmation link" : "Create account"}
              </Button>
            </form>
            <Button
              variant="link"
              className="mt-3 h-11 self-center"
              onClick={() => {
                setMode(mode === "magic" ? "signin" : "magic");
                setError(null);
              }}
            >
              {mode === "magic" ? "Use a password instead" : "Email me a sign-in link instead"}
            </Button>
            {isAnonymous && mode === "signin" && (
              <p className="mt-4 text-center text-xs text-muted-foreground">
                Signing in to a different account hides strips you saved as a guest on this device. Use “Create
                account” to keep them.
              </p>
            )}
          </>
        )}
      </main>
    </div>
  );
}

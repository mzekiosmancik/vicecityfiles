"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { usePathname } from "next/navigation";
import { Loader2, Mail, MailCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SITE } from "@/lib/constants";
import type { OAuthProviderId } from "@/lib/account/types";

interface SignInDialogProps {
  open: boolean;
  reason?: string;
  providers: Record<OAuthProviderId, boolean>;
  onClose: () => void;
}

/** One step for both sign-up and sign-in: an email link, or Google / Discord. */
export function SignInDialog({ open, reason, providers, onClose }: SignInDialogProps) {
  const titleId = useId();
  const pathname = usePathname();
  const inputRef = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setState("idle");
    setError(null);
    const t = setTimeout(() => inputRef.current?.focus(), 50);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  // Return to where the visitor was (the map keeps its ?loc / ?cats state).
  const next = typeof window === "undefined" ? pathname : window.location.pathname + window.location.search;

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setState("sending");
    setError(null);
    try {
      const res = await fetch("/api/account/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, next, company: form.get("company") }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Couldn't send the link. Please try again.");
      setState("sent");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't send the link. Please try again.");
      setState("idle");
    }
  }

  const social = (Object.keys(providers) as OAuthProviderId[]).filter((p) => providers[p]);

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-vice-black/70 p-4 backdrop-blur-sm sm:items-center">
      <button type="button" aria-label="Close" className="absolute inset-0 cursor-default" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="glass-strong relative w-full max-w-sm rounded-xl p-6 shadow-neon-purple"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 rounded-md p-1.5 text-muted-foreground hover:text-foreground"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>

        <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-neon-blue">{SITE.name}</p>
        <h2 id={titleId} className="mt-1 font-display text-xl font-bold uppercase tracking-wide">
          {state === "sent" ? "Check your email" : "Sign in or join"}
        </h2>

        {state === "sent" ? (
          <div className="mt-4 space-y-4 text-sm">
            <MailCheck className="h-10 w-10 text-neon-green" aria-hidden="true" />
            <p>
              We sent a sign-in link to <strong className="break-all">{email}</strong>. It works once and expires in
              15 minutes.
            </p>
            <p className="text-muted-foreground">No email? Check spam, or try again in a minute.</p>
            <Button variant="ghost" size="sm" onClick={() => setState("idle")}>
              Use a different email
            </Button>
          </div>
        ) : (
          <>
            <p className="mt-2 text-sm text-muted-foreground">
              {reason ?? "Save your map progress and pick it up on any device."} No password needed.
            </p>

            {social.length > 0 && (
              <div className="mt-5 grid gap-2">
                {social.map((p) => (
                  <a
                    key={p}
                    href={`/api/account/oauth/${p}?next=${encodeURIComponent(next)}`}
                    className="flex h-11 items-center justify-center gap-3 rounded-md border border-white/15 bg-white/5 text-sm font-semibold transition-colors hover:border-white/30 hover:bg-white/10"
                  >
                    {p === "google" ? <GoogleMark /> : <DiscordMark />}
                    Continue with {p === "google" ? "Google" : "Discord"}
                  </a>
                ))}
                <div className="my-2 flex items-center gap-3 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  <span className="h-px flex-1 bg-white/10" /> or <span className="h-px flex-1 bg-white/10" />
                </div>
              </div>
            )}

            <form onSubmit={submit} className={social.length ? "grid gap-3" : "mt-5 grid gap-3"}>
              <label className="grid gap-1.5 text-sm">
                <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Email</span>
                <input
                  ref={inputRef}
                  type="email"
                  required
                  autoComplete="email"
                  inputMode="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="h-11 rounded-md border border-white/15 bg-vice-black/60 px-3 text-sm outline-none focus:border-neon-blue"
                />
              </label>
              {/* Honeypot for bots; hidden from people and screen readers. */}
              <input type="text" name="company" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
              <Button type="submit" disabled={state === "sending"} className="h-11">
                {state === "sending" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
                Email me a sign-in link
              </Button>
            </form>

            <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
              New here? The same link creates your free account. By continuing you agree to our{" "}
              <a href="/account#privacy" className="underline hover:text-foreground">
                account privacy notice
              </a>
              .
            </p>
          </>
        )}
      </div>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

function DiscordMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <path
        fill="#5865F2"
        d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.6 1.3a18.4 18.4 0 0 0-5.5 0L8.6 3a19.7 19.7 0 0 0-4.9 1.5C.6 9.1-.3 13.6.1 18.1a19.9 19.9 0 0 0 6 3l1.3-2.1a12.9 12.9 0 0 1-2-1l.5-.4a14.2 14.2 0 0 0 12.2 0l.5.4c-.6.4-1.3.7-2 1l1.3 2.1a19.8 19.8 0 0 0 6-3c.5-5.2-.9-9.7-3.6-13.7zM8 15.4c-1.2 0-2.2-1.1-2.2-2.4S6.8 10.6 8 10.6s2.2 1.1 2.2 2.4-1 2.4-2.2 2.4zm8 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4z"
      />
    </svg>
  );
}

"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Check, Download, Loader2, LogOut, Map as MapIcon, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAccount } from "@/providers/account-provider";
import { DISPLAY_NAME_MAX, DISPLAY_NAME_MIN, type MapProgressResponse } from "@/lib/account/types";

const ERRORS: Record<string, string> = {
  link_invalid: "That sign-in link is invalid, expired or already used. Request a new one below.",
  unavailable: "Accounts are unavailable right now. Please try again in a few minutes.",
  provider_unavailable: "That sign-in option isn't available yet. Use the email link instead.",
  cancelled: "Sign-in was cancelled.",
  oauth_state: "Sign-in timed out or was opened in another browser. Please try again.",
  oauth_failed: "Couldn't finish signing in. Please try again or use the email link.",
  email_unverified: "That account has no verified email address. Verify it there first, or use the email link.",
  staff_account: "Staff accounts sign in through WordPress, not here.",
};

const MAP_SLUG = "leonida";

export function AccountPanel() {
  const { status, user, openSignIn, signOut, setUser } = useAccount();
  const params = useSearchParams();
  const error = params.get("error");

  const [name, setName] = useState("");
  const [nameState, setNameState] = useState<"idle" | "saving" | "saved">("idle");
  const [nameError, setNameError] = useState<string | null>(null);
  const [foundCount, setFoundCount] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (user) setName(user.displayName);
  }, [user]);

  useEffect(() => {
    if (status !== "signed-in") return;
    fetch(`/api/account/progress/${MAP_SLUG}`, { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<MapProgressResponse>) : null))
      .then((d) => setFoundCount(d ? d.found.length : null))
      .catch(() => setFoundCount(null));
  }, [status]);

  async function saveName(e: FormEvent) {
    e.preventDefault();
    setNameState("saving");
    setNameError(null);
    const res = await fetch("/api/account/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ displayName: name }),
    });
    const data = (await res.json().catch(() => ({}))) as { user?: typeof user; error?: string };
    if (res.ok && data.user) {
      setUser(data.user);
      setNameState("saved");
      setTimeout(() => setNameState("idle"), 2000);
    } else {
      setNameError(data.error || "Couldn't save your name.");
      setNameState("idle");
    }
  }

  async function deleteAccount() {
    if (!window.confirm("Delete your account and all saved map progress? This can't be undone.")) return;
    setDeleting(true);
    const res = await fetch("/api/account/me", { method: "DELETE" });
    if (res.ok) {
      await signOut();
      window.location.assign("/");
    } else {
      setDeleting(false);
      window.alert("Couldn't delete your account. Please try again.");
    }
  }

  return (
    <>
      <p className="evidence-tag mb-3">Case File // Your Account</p>
      <h1 className="font-display text-3xl font-extrabold uppercase tracking-tight sm:text-4xl">
        <span className="gradient-text">{user ? "Your account" : "Sign in"}</span>
      </h1>

      {error && ERRORS[error] && (
        <p role="alert" className="mt-6 rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm">
          {ERRORS[error]}
        </p>
      )}

      {status === "loading" && <Loader2 className="mt-10 h-6 w-6 animate-spin text-muted-foreground" />}

      {status === "signed-out" && (
        <section className="glass mt-8 rounded-xl p-6">
          <p className="text-muted-foreground">
            A free account saves your interactive map progress, so it follows you between your phone and PC. No
            password: we email you a sign-in link, or use Google or Discord.
          </p>
          <Button className="mt-6" onClick={() => openSignIn()}>
            Sign in or create account
          </Button>
        </section>
      )}

      {status === "signed-in" && user && (
        <div className="mt-8 grid gap-6">
          <section className="glass rounded-xl p-6">
            <h2 className="font-display text-lg font-bold uppercase tracking-wide">Profile</h2>
            <form onSubmit={saveName} className="mt-4 grid gap-3">
              <label className="grid gap-1.5 text-sm">
                <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  Display name (public)
                </span>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  minLength={DISPLAY_NAME_MIN}
                  maxLength={DISPLAY_NAME_MAX}
                  required
                  className="h-11 rounded-md border border-white/15 bg-vice-black/60 px-3 outline-none focus:border-neon-blue"
                />
              </label>
              {nameError && <p className="text-sm text-destructive">{nameError}</p>}
              <div className="flex items-center gap-3">
                <Button type="submit" size="sm" disabled={nameState === "saving" || name.trim() === user.displayName}>
                  {nameState === "saving" ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  {nameState === "saved" ? <Check className="h-4 w-4" /> : null}
                  {nameState === "saved" ? "Saved" : "Save name"}
                </Button>
              </div>
            </form>
            <dl className="mt-6 grid gap-2 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Email</dt>
                <dd className="truncate">{user.email}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Sign-in methods</dt>
                <dd>{["Email link", ...user.providers.map((p) => (p === "google" ? "Google" : "Discord"))].join(", ")}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Member since</dt>
                <dd>{new Date(user.createdAt).toLocaleDateString()}</dd>
              </div>
            </dl>
          </section>

          <section className="glass rounded-xl p-6">
            <h2 className="font-display text-lg font-bold uppercase tracking-wide">Map progress</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {foundCount === null
                ? "Loading…"
                : `${foundCount} marker${foundCount === 1 ? "" : "s"} found on the Leonida map, synced to your account.`}
            </p>
            <Button asChild variant="outline-blue" size="sm" className="mt-4">
              <Link href="/map">
                <MapIcon className="h-4 w-4" /> Open the map
              </Link>
            </Button>
          </section>

          <section id="privacy" className="glass rounded-xl p-6">
            <h2 className="font-display text-lg font-bold uppercase tracking-wide">Your data</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              We store your email, display name, linked Google/Discord account ids, and which map markers you&apos;ve
              found. Nothing is shared or sold. One strictly necessary cookie keeps you signed in for 30 days.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Button asChild variant="ghost" size="sm">
                <a href="/api/account/export" download>
                  <Download className="h-4 w-4" /> Export my data
                </a>
              </Button>
              <Button variant="ghost" size="sm" onClick={() => void signOut()}>
                <LogOut className="h-4 w-4" /> Sign out
              </Button>
              <Button variant="destructive" size="sm" onClick={deleteAccount} disabled={deleting}>
                {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                Delete account
              </Button>
            </div>
          </section>
        </div>
      )}

      {status === "signed-out" && (
        <section id="privacy" className="mt-6 text-sm text-muted-foreground">
          <h2 className="font-semibold text-foreground">Account privacy</h2>
          <p className="mt-2">
            An account stores your email, display name, linked Google/Discord account ids, and which map markers
            you&apos;ve found. Nothing is shared or sold. You can export or delete it all from this page at any time.
          </p>
        </section>
      )}
    </>
  );
}

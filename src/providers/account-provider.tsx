"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { SignInDialog } from "@/features/account/sign-in-dialog";
import type { AccountMeResponse, AccountUser, OAuthProviderId } from "@/lib/account/types";

type Status = "loading" | "signed-in" | "signed-out";

interface AccountContextValue {
  status: Status;
  user: AccountUser | null;
  providers: Record<OAuthProviderId, boolean>;
  /** Opens the sign-in dialog. `reason` is shown as its subtitle. */
  openSignIn: (reason?: string) => void;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
  setUser: (user: AccountUser) => void;
}

const AccountContext = createContext<AccountContextValue | null>(null);

/** Local copies of synced data that must not leak to the next person using this browser. */
const SYNCED_STORAGE_PREFIXES = ["vcf-map:"];

export function AccountProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>("loading");
  const [user, setUserState] = useState<AccountUser | null>(null);
  const [providers, setProviders] = useState<Record<OAuthProviderId, boolean>>({ google: false, discord: false });
  const [dialog, setDialog] = useState<{ open: boolean; reason?: string }>({ open: false });
  const [toast, setToast] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/account/me", { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as AccountMeResponse;
      setProviders(data.providers);
      setUserState(data.user);
      setStatus(data.user ? "signed-in" : "signed-out");
    } catch {
      setUserState(null);
      setStatus("signed-out");
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Coming back from an email link or Google/Discord: tidy the URL and say hello.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("account") !== "signed_in") return;
    url.searchParams.delete("account");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    setToast("You're signed in.");
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const signOut = useCallback(async () => {
    await fetch("/api/account/signout", { method: "POST" }).catch(() => undefined);
    try {
      for (let i = window.localStorage.length - 1; i >= 0; i--) {
        const key = window.localStorage.key(i);
        if (key && SYNCED_STORAGE_PREFIXES.some((p) => key.startsWith(p))) window.localStorage.removeItem(key);
      }
    } catch {
      /* storage blocked */
    }
    setUserState(null);
    setStatus("signed-out");
    setToast("Signed out. Your progress is saved in your account.");
  }, []);

  const openSignIn = useCallback((reason?: string) => setDialog({ open: true, reason }), []);

  const setUser = useCallback((next: AccountUser) => {
    setUserState(next);
    setStatus("signed-in");
  }, []);

  const value = useMemo(
    () => ({ status, user, providers, openSignIn, signOut, refresh, setUser }),
    [status, user, providers, openSignIn, signOut, refresh, setUser],
  );

  return (
    <AccountContext.Provider value={value}>
      {children}
      <SignInDialog
        open={dialog.open}
        reason={dialog.reason}
        providers={providers}
        onClose={() => setDialog({ open: false })}
      />
      {toast && (
        <div
          role="status"
          className="glass-strong fixed bottom-6 left-1/2 z-[70] -translate-x-1/2 rounded-lg px-4 py-3 text-sm shadow-neon-blue"
        >
          {toast}
        </div>
      )}
    </AccountContext.Provider>
  );
}

export function useAccount(): AccountContextValue {
  const ctx = useContext(AccountContext);
  if (!ctx) throw new Error("useAccount must be used inside <AccountProvider>");
  return ctx;
}

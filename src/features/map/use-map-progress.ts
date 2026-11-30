"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { progressKey } from "@/lib/map-data";
import { useAccount } from "@/providers/account-provider";
import type { MapProgressResponse } from "@/lib/account/types";

interface StoredProgress {
  found?: string[];
  hideFound?: boolean;
  /** Changes not yet confirmed by the server (signed in only). */
  pending?: { add: string[]; remove: string[] };
  /** Account this copy mirrors; absent for progress made while signed out. */
  owner?: number;
}

export type SyncState = "local" | "syncing" | "synced" | "offline";

const FLUSH_DELAY_MS = 1200;

/**
 * Found markers and the "hide found" preference.
 *
 * Signed out: kept in this browser only (localStorage).
 * Signed in: localStorage is a mirror of the account. On sign-in, markers found in this browser are
 * merged (union) into the account; after that every change is applied immediately on screen and sent
 * to the server in small batches. Unsent changes survive reloads and retry when back online.
 *
 * Storage can be unavailable (private mode, blocked site data); the map then works without saving.
 */
export function useMapProgress(mapSlug: string) {
  const key = progressKey(mapSlug);
  const { status, user } = useAccount();
  const signedIn = status === "signed-in";
  const userId = user?.id ?? null;

  const [found, setFound] = useState<Set<string>>(() => new Set());
  const [hideFound, setHideFoundState] = useState(false);
  const [syncState, setSyncState] = useState<SyncState>("local");
  const [mergedCount, setMergedCount] = useState(0);

  const pending = useRef({ add: new Set<string>(), remove: new Set<string>() });
  const flushTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const foundRef = useRef(found);
  const hideRef = useRef(hideFound);
  const ownerRef = useRef<number | null>(null);
  foundRef.current = found;
  hideRef.current = hideFound;

  const persist = useCallback(() => {
    try {
      window.localStorage.setItem(
        key,
        JSON.stringify({
          found: [...foundRef.current],
          hideFound: hideRef.current,
          pending: { add: [...pending.current.add], remove: [...pending.current.remove] },
          owner: ownerRef.current ?? undefined,
          updatedAt: Date.now(),
        }),
      );
    } catch {
      /* storage blocked: progress lasts for this visit only */
    }
  }, [key]);

  // Load this browser's copy.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return;
      const data = JSON.parse(raw) as StoredProgress;
      if (Array.isArray(data.found)) setFound(new Set(data.found.map(String)));
      if (typeof data.hideFound === "boolean") setHideFoundState(data.hideFound);
      ownerRef.current = typeof data.owner === "number" ? data.owner : null;
      if (data.pending) {
        pending.current = { add: new Set(data.pending.add ?? []), remove: new Set(data.pending.remove ?? []) };
      }
    } catch {
      /* unreadable or blocked storage: start empty */
    }
  }, [key]);

  const flush = useCallback(
    async (opts?: { keepalive?: boolean }) => {
      if (flushTimer.current) {
        clearTimeout(flushTimer.current);
        flushTimer.current = null;
      }
      const add = [...pending.current.add];
      const remove = [...pending.current.remove];
      if (!add.length && !remove.length) return;

      setSyncState("syncing");
      try {
        const res = await fetch(`/api/account/progress/${mapSlug}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ add, remove }),
          keepalive: opts?.keepalive,
        });
        if (!res.ok) throw new Error(String(res.status));
        // Only clear what was sent; changes made while the request was in flight stay queued.
        add.forEach((id) => pending.current.add.delete(id));
        remove.forEach((id) => pending.current.remove.delete(id));
        persist();
        setSyncState(pending.current.add.size || pending.current.remove.size ? "syncing" : "synced");
      } catch {
        setSyncState("offline");
      }
    },
    [mapSlug, persist],
  );

  const scheduleFlush = useCallback(() => {
    if (flushTimer.current) clearTimeout(flushTimer.current);
    flushTimer.current = setTimeout(() => void flush(), FLUSH_DELAY_MS);
  }, [flush]);

  // Sign-in: merge this browser's markers into the account, then mirror the account.
  useEffect(() => {
    if (status === "loading") return;
    if (!signedIn || userId === null) {
      pending.current = { add: new Set(), remove: new Set() };
      ownerRef.current = null;
      setSyncState("local");
      return;
    }

    let cancelled = false;
    (async () => {
      setSyncState("syncing");
      try {
        const res = await fetch(`/api/account/progress/${mapSlug}`, { cache: "no-store" });
        if (!res.ok) throw new Error(String(res.status));
        const server = new Set(((await res.json()) as MapProgressResponse).found);
        if (cancelled) return;

        // A copy made while signed out (or by another account) is merged into this account. A copy
        // that already mirrors this account only replays its unsent changes: the server wins, so a
        // marker un-ticked on another device doesn't come back from this browser's stale copy.
        const local = foundRef.current;
        const fromSignedOut = ownerRef.current !== userId;
        if (ownerRef.current !== null && ownerRef.current !== userId) {
          pending.current = { add: new Set(), remove: new Set() }; // another account's queue
        }
        const candidates = fromSignedOut ? [...local] : [...pending.current.add];
        const toAdd = candidates.filter((id) => !server.has(id));
        toAdd.forEach((id) => pending.current.add.add(id));
        const merged = new Set([...server, ...toAdd]);
        pending.current.remove.forEach((id) => merged.delete(id));
        ownerRef.current = userId;

        setFound(merged);
        foundRef.current = merged;
        persist();
        if (fromSignedOut && toAdd.length) setMergedCount(toAdd.length);
        if (pending.current.add.size || pending.current.remove.size) await flush();
        else setSyncState("synced");
      } catch {
        if (!cancelled) setSyncState("offline");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [status, signedIn, userId, mapSlug, persist, flush]);

  // Send queued changes before the tab closes, and retry when the connection comes back.
  useEffect(() => {
    if (!signedIn) return;
    const onHide = () => {
      if (document.visibilityState === "hidden") void flush({ keepalive: true });
    };
    const onOnline = () => void flush();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("online", onOnline);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("online", onOnline);
    };
  }, [signedIn, flush]);

  const toggleFound = useCallback(
    (id: string) => {
      const next = new Set(foundRef.current);
      const nowFound = !next.has(id);
      if (nowFound) next.add(id);
      else next.delete(id);
      setFound(next);
      foundRef.current = next;

      if (signedIn) {
        const { add, remove } = pending.current;
        if (nowFound) {
          remove.delete(id);
          add.add(id);
        } else {
          add.delete(id);
          remove.add(id);
        }
        scheduleFlush();
      }
      persist();
    },
    [signedIn, persist, scheduleFlush],
  );

  const setHideFound = useCallback(
    (value: boolean) => {
      setHideFoundState(value);
      hideRef.current = value;
      persist();
    },
    [persist],
  );

  const resetProgress = useCallback(async () => {
    const empty = new Set<string>();
    setFound(empty);
    foundRef.current = empty;
    pending.current = { add: new Set(), remove: new Set() };
    persist();
    if (signedIn) {
      setSyncState("syncing");
      const res = await fetch(`/api/account/progress/${mapSlug}`, { method: "DELETE" }).catch(() => null);
      setSyncState(res?.ok ? "synced" : "offline");
    }
  }, [signedIn, mapSlug, persist]);

  const dismissMerged = useCallback(() => setMergedCount(0), []);

  return { found, toggleFound, hideFound, setHideFound, resetProgress, syncState, mergedCount, dismissMerged };
}

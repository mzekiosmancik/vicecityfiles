"use client";

import { useCallback, useEffect, useState } from "react";
import { progressKey } from "@/lib/map-data";

interface StoredProgress {
  found?: string[];
  hideFound?: boolean;
}

/**
 * Found markers and the "hide found" preference, kept in this browser only (no account needed).
 * Storage can be unavailable (private mode, blocked site data); the map then works without saving.
 */
export function useMapProgress(mapSlug: string) {
  const key = progressKey(mapSlug);
  const [found, setFound] = useState<Set<string>>(() => new Set());
  const [hideFound, setHideFoundState] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return;
      const data = JSON.parse(raw) as StoredProgress;
      if (Array.isArray(data.found)) setFound(new Set(data.found.map(String)));
      if (typeof data.hideFound === "boolean") setHideFoundState(data.hideFound);
    } catch {
      /* unreadable or blocked storage: start empty */
    }
  }, [key]);

  const save = useCallback(
    (nextFound: Set<string>, nextHide: boolean) => {
      try {
        window.localStorage.setItem(
          key,
          JSON.stringify({ found: [...nextFound], hideFound: nextHide, updatedAt: Date.now() }),
        );
      } catch {
        /* storage blocked: progress lasts for this visit only */
      }
    },
    [key],
  );

  const toggleFound = useCallback(
    (id: string) => {
      setFound((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        save(next, hideFound);
        return next;
      });
    },
    [save, hideFound],
  );

  const setHideFound = useCallback(
    (value: boolean) => {
      setHideFoundState(value);
      save(found, value);
    },
    [save, found],
  );

  const resetProgress = useCallback(() => {
    const empty = new Set<string>();
    setFound(empty);
    save(empty, hideFound);
  }, [save, hideFound]);

  return { found, toggleFound, hideFound, setHideFound, resetProgress };
}

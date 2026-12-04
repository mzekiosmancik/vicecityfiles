"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Search, SlidersHorizontal, X } from "lucide-react";
import { SITE } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { defaultVisibleCategoryIds, URL_KEYS, type MapDataset } from "@/lib/map-data";
import { MapSidebar } from "@/features/map/map-sidebar";
import { LocationPanel } from "@/features/map/location-panel";
import { useMapProgress } from "@/features/map/use-map-progress";

// MapLibre is browser-only and heavy: load it only on the map page, after hydration.
const MapCanvas = dynamic(() => import("@/features/map/map-canvas"), {
  ssr: false,
  loading: () => (
    <div className="absolute inset-0 flex items-center justify-center">
      <span className="animate-pulse font-mono text-xs uppercase tracking-[0.3em] text-neon-blue">Loading map…</span>
    </div>
  ),
});

export function MapExplorer({ data }: { data: MapDataset }) {
  const defaults = useMemo(() => defaultVisibleCategoryIds(data.categories), [data.categories]);
  const catBySlug = useMemo(() => new Map(data.categories.map((c) => [c.slug, c])), [data.categories]);
  const catById = useMemo(() => new Map(data.categories.map((c) => [c.id, c])), [data.categories]);

  const [visible, setVisible] = useState<Set<string>>(() => new Set(defaults));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focusToken, setFocusToken] = useState(0);
  const [query, setQuery] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [editMode, setEditMode] = useState(false);
  const urlLoaded = useRef(false);

  const { found, toggleFound, hideFound, setHideFound, resetProgress, syncState, mergedCount, dismissMerged } =
    useMapProgress(data.art.slug);

  const selected = selectedId ? data.locations.find((l) => l.id === selectedId) ?? null : null;

  /* ── URL → state (once) ── */
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    let nextVisible = new Set(defaults);
    const cats = params.get(URL_KEYS.categories);
    if (cats !== null) {
      nextVisible = new Set(
        cats
          .split(",")
          .map((slug) => catBySlug.get(slug.trim())?.id)
          .filter((id): id is string => Boolean(id)),
      );
    }
    const locParam = params.get(URL_KEYS.location);
    const loc = locParam ? data.locations.find((l) => l.slug === locParam || l.id === locParam) : undefined;
    if (loc) {
      nextVisible.add(loc.categoryId);
      setSelectedId(loc.id);
      setFocusToken((t) => t + 1);
    }
    setVisible(nextVisible);
    setEditMode(params.get("edit") === "1");
    urlLoaded.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ── state → URL (shareable views) ── */
  useEffect(() => {
    if (!urlLoaded.current) return;
    const params = new URLSearchParams(window.location.search);
    if (selected) params.set(URL_KEYS.location, selected.slug);
    else params.delete(URL_KEYS.location);

    const sameAsDefault = visible.size === defaults.length && defaults.every((id) => visible.has(id));
    if (sameAsDefault) params.delete(URL_KEYS.categories);
    else
      params.set(
        URL_KEYS.categories,
        data.categories
          .filter((c) => visible.has(c.id))
          .map((c) => c.slug)
          .join(","),
      );

    const qs = params.toString().replace(/%2C/g, ",");
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`);
  }, [selected, visible, defaults, data.categories]);

  /* ── Esc closes the open marker / drawer ── */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (drawerOpen) setDrawerOpen(false);
      else setSelectedId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  const toggleCategory = useCallback((id: string) => {
    setVisible((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const setCategories = useCallback((ids: string[], show: boolean) => {
    setVisible((prev) => {
      const next = new Set(prev);
      for (const id of ids) {
        if (show) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  }, []);

  const pick = useCallback(
    (id: string) => {
      const loc = data.locations.find((l) => l.id === id);
      if (!loc) return;
      setVisible((prev) => (prev.has(loc.categoryId) ? prev : new Set(prev).add(loc.categoryId)));
      setSelectedId(id);
      setFocusToken((t) => t + 1);
      setDrawerOpen(false);
    },
    [data.locations],
  );

  const sidebarProps = {
    data,
    visible,
    found,
    hideFound,
    query,
    onQuery: setQuery,
    onToggleCategory: toggleCategory,
    onSetCategories: setCategories,
    onShowAll: () => setVisible(new Set(data.categories.map((c) => c.id))),
    onHideAll: () => setVisible(new Set()),
    onHideFound: setHideFound,
    onResetProgress: () => void resetProgress(),
    onPick: pick,
    syncState,
    mergedCount,
    onDismissMerged: dismissMerged,
  };

  const shareUrl = selected
    ? `${typeof window !== "undefined" ? window.location.origin : SITE.url}/map?${URL_KEYS.location}=${selected.slug}`
    : "";

  return (
    <div className="absolute inset-0">
      <MapCanvas
        data={data}
        visible={visible}
        found={found}
        hideFound={hideFound}
        selectedId={selectedId}
        focusToken={focusToken}
        onSelect={(id) => {
          setSelectedId(id);
          // Phones: the bottom sheet covers the lower half, so bring the tapped marker above it.
          if (id && window.innerWidth < 1024) setFocusToken((t) => t + 1);
        }}
        editMode={editMode}
      />

      {/* ── Desktop sidebar ── */}
      <aside
        className={cn(
          "glass-strong absolute bottom-3 left-3 top-3 z-20 hidden w-[340px] overflow-hidden rounded-xl border border-white/10 shadow-2xl transition-transform duration-300 lg:block",
          !sidebarOpen && "-translate-x-[calc(100%+0.75rem)]",
        )}
        aria-label="Map filters"
      >
        <MapSidebar {...sidebarProps} />
      </aside>
      <button
        type="button"
        onClick={() => setSidebarOpen((v) => !v)}
        aria-label={sidebarOpen ? "Collapse filters" : "Expand filters"}
        className={cn(
          "glass-strong absolute top-6 z-20 hidden h-10 w-6 items-center justify-center rounded-r-md border border-l-0 border-white/10 text-muted-foreground transition-[left] duration-300 hover:text-neon-blue lg:flex",
          sidebarOpen ? "left-[352px]" : "left-0",
        )}
      >
        {sidebarOpen ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
      </button>

      {/* ── Mobile: toolbar + drawer ── */}
      <div className="absolute inset-x-3 top-3 z-20 flex gap-2 lg:hidden">
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="glass-strong flex h-11 flex-1 items-center gap-2 rounded-lg border border-white/10 px-3 text-left text-sm text-muted-foreground"
        >
          <Search className="h-4 w-4 shrink-0" />
          <span className="truncate">Search {data.art.title}…</span>
        </button>
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Filters"
          className="glass-strong flex h-11 items-center gap-1.5 rounded-lg border border-white/10 px-3 font-mono text-[11px] uppercase tracking-widest text-neon-blue"
        >
          <SlidersHorizontal className="h-4 w-4" />
          {visible.size}/{data.categories.length}
        </button>
      </div>
      {drawerOpen && (
        <div className="absolute inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Map filters">
          <button
            type="button"
            className="absolute inset-0 bg-vice-black/60 backdrop-blur-[2px]"
            aria-label="Close filters"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="glass-strong absolute inset-x-0 bottom-0 top-[12%] overflow-hidden rounded-t-2xl border-t border-white/10 shadow-2xl">
            <div className="absolute left-1/2 top-2 h-1 w-10 -translate-x-1/2 rounded-full bg-white/20" />
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close filters"
              className="absolute right-3 top-3 z-10 rounded-full p-1.5 text-muted-foreground hover:text-neon-pink"
            >
              <X className="h-5 w-5" />
            </button>
            <MapSidebar {...sidebarProps} />
          </div>
        </div>
      )}

      {/* ── Selected marker ── */}
      {selected && (
        <div
          className={cn(
            "glass-strong absolute z-30 overflow-hidden border border-white/10 shadow-2xl",
            "inset-x-0 bottom-0 max-h-[62%] rounded-t-2xl",
            "lg:inset-x-auto lg:bottom-auto lg:right-3 lg:top-3 lg:max-h-[calc(100%-1.5rem)] lg:w-[380px] lg:rounded-xl",
          )}
        >
          <LocationPanel
            location={selected}
            category={catById.get(selected.categoryId)}
            found={found.has(selected.id)}
            onToggleFound={() => toggleFound(selected.id)}
            onClose={() => setSelectedId(null)}
            shareUrl={shareUrl}
          />
        </div>
      )}
    </div>
  );
}

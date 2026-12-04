"use client";

import { useMemo, useState } from "react";
import { ChevronDown, Cloud, CloudOff, Eye, EyeOff, Loader2, RotateCcw, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { MapCategory, MapDataset, MapLocation, MapSection } from "@/lib/map-data";
import { mapIcon } from "@/features/map/map-icons";
import type { SyncState } from "@/features/map/use-map-progress";
import { useAccount } from "@/providers/account-provider";

const SECTION_TITLES: Record<MapSection, string> = {
  locations: "Locations",
  collectibles: "Collectibles",
  activities: "Activities",
};

export function CategoryBadge({ category, size = "md" }: { category: MapCategory; size?: "sm" | "md" }) {
  const Icon = mapIcon(category.icon);
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full ring-2 ring-vice-black/80",
        size === "sm" ? "h-5 w-5" : "h-7 w-7",
      )}
      style={{ backgroundColor: category.color }}
      aria-hidden="true"
    >
      <Icon className={size === "sm" ? "h-3 w-3" : "h-3.5 w-3.5"} color="#0b0a12" strokeWidth={2.4} />
    </span>
  );
}

interface MapSidebarProps {
  data: MapDataset;
  visible: Set<string>;
  found: Set<string>;
  hideFound: boolean;
  query: string;
  onQuery: (q: string) => void;
  onToggleCategory: (id: string) => void;
  onSetCategories: (ids: string[], show: boolean) => void;
  onShowAll: () => void;
  onHideAll: () => void;
  onHideFound: (v: boolean) => void;
  onResetProgress: () => void;
  onPick: (id: string) => void;
  syncState: SyncState;
  mergedCount: number;
  onDismissMerged: () => void;
}

export function MapSidebar({
  data,
  visible,
  found,
  hideFound,
  query,
  onQuery,
  onToggleCategory,
  onSetCategories,
  onShowAll,
  onHideAll,
  onHideFound,
  onResetProgress,
  onPick,
  syncState,
  mergedCount,
  onDismissMerged,
}: MapSidebarProps) {
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());

  const stats = useMemo(() => {
    const total = new Map<string, number>();
    const done = new Map<string, number>();
    for (const l of data.locations) {
      total.set(l.categoryId, (total.get(l.categoryId) ?? 0) + 1);
      if (found.has(l.id)) done.set(l.categoryId, (done.get(l.categoryId) ?? 0) + 1);
    }
    return { total, done };
  }, [data.locations, found]);

  const trackable = useMemo(() => {
    const ids = new Set(data.categories.filter((c) => c.trackable).map((c) => c.id));
    const items = data.locations.filter((l) => ids.has(l.categoryId));
    return { total: items.length, found: items.filter((l) => found.has(l.id)).length };
  }, [data, found]);

  const catById = useMemo(() => new Map(data.categories.map((c) => [c.id, c])), [data.categories]);

  const results = useMemo<MapLocation[]>(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    return data.locations
      .filter((l) =>
        [l.title, l.description, l.region?.title, catById.get(l.categoryId)?.title]
          .filter(Boolean)
          .some((s) => s!.toLowerCase().includes(q)),
      )
      .slice(0, 40);
  }, [query, data.locations, catById]);

  const sections = useMemo(() => {
    const order: MapSection[] = ["locations", "collectibles", "activities"];
    return order
      .map((section) => ({
        section,
        groups: data.groups
          .filter((g) => g.section === section)
          .sort((a, b) => a.order - b.order)
          .map((g) => ({
            group: g,
            // Categories without pins yet (stunt jumps, cards…) stay in WordPress but off the public map.
            categories: data.categories
              .filter((c) => c.groupId === g.id && (stats.total.get(c.id) ?? 0) > 0)
              .sort((a, b) => a.order - b.order),
          }))
          .filter((g) => g.categories.length),
      }))
      .filter((s) => s.groups.length);
  }, [data.groups, data.categories, stats]);

  const pct = trackable.total ? Math.round((trackable.found / trackable.total) * 100) : 0;

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="border-b border-white/10 p-4">
        <p className="evidence-tag">Field Map // {data.art.title}</p>
        <h1 className="mt-1 font-display text-2xl font-black uppercase tracking-tight">
          <span className="gradient-text">{data.art.title}</span> Map
        </h1>
        {data.sample && (
          <p className="mt-2 rounded-md border border-neon-yellow/25 bg-neon-yellow/5 px-2.5 py-1.5 font-mono text-[10px] uppercase leading-relaxed tracking-wider text-neon-yellow/90">
            Preview — sample markers
          </p>
        )}

        {/* Search */}
        <div className="relative mt-4">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            inputMode="search"
            enterKeyHint="search"
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder="Search locations…"
            aria-label="Search locations"
            className="h-10 w-full rounded-md border border-white/10 bg-vice-black/60 pl-9 pr-9 text-sm placeholder:text-muted-foreground focus:border-neon-blue/60 focus:outline-none focus:ring-1 focus:ring-neon-blue/40"
          />
          {query && (
            <button
              type="button"
              onClick={() => onQuery("")}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {query.trim().length >= 2 ? (
          /* Search results */
          <div className="p-2">
            <p className="px-2 py-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              {results.length ? `${results.length} result${results.length === 1 ? "" : "s"}` : "No matches"}
            </p>
            <ul>
              {results.map((l) => {
                const cat = catById.get(l.categoryId);
                return (
                  <li key={l.id}>
                    <button
                      type="button"
                      onClick={() => onPick(l.id)}
                      className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left transition-colors hover:bg-white/5"
                    >
                      {cat && <CategoryBadge category={cat} size="sm" />}
                      <span className="min-w-0 flex-1">
                        <span className={cn("block truncate text-sm", found.has(l.id) && "text-muted-foreground line-through")}>
                          {l.title}
                        </span>
                        <span className="block truncate font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                          {[cat?.title, l.region?.title].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : (
          <>
            {/* Progress + bulk controls */}
            <div className="space-y-3 border-b border-white/10 p-4">
              {trackable.total > 0 && (
                <div>
                  <div className="flex items-baseline justify-between font-mono text-[11px] uppercase tracking-widest">
                    <span className="text-muted-foreground">Collectibles found</span>
                    <span className="text-neon-pink">
                      {trackable.found}/{trackable.total}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full bg-vice-sunset transition-all" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              )}
              {trackable.total > 0 && (
                <SyncStatus syncState={syncState} mergedCount={mergedCount} onDismissMerged={onDismissMerged} />
              )}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onShowAll}
                  className="inline-flex items-center justify-center gap-1.5 rounded-md border border-white/10 bg-white/5 py-2 font-mono text-[11px] uppercase tracking-widest transition-colors hover:border-neon-blue/50 hover:text-neon-blue"
                >
                  <Eye className="h-3.5 w-3.5" /> Show all
                </button>
                <button
                  type="button"
                  onClick={onHideAll}
                  className="inline-flex items-center justify-center gap-1.5 rounded-md border border-white/10 bg-white/5 py-2 font-mono text-[11px] uppercase tracking-widest transition-colors hover:border-neon-pink/50 hover:text-neon-pink"
                >
                  <EyeOff className="h-3.5 w-3.5" /> Hide all
                </button>
              </div>
              {trackable.total > 0 && (
                <div className="flex items-center justify-between gap-3">
                  <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={hideFound}
                      onChange={(e) => onHideFound(e.target.checked)}
                      className="h-4 w-4 accent-[#ff2d95]"
                    />
                    Hide found
                  </label>
                  {trackable.found > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm("Clear all found markers on this map?")) onResetProgress();
                      }}
                      className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground hover:text-neon-pink"
                    >
                      <RotateCcw className="h-3 w-3" /> Reset
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Category filters */}
            <div className="p-2 pb-6">
              {sections.map(({ section, groups }) => (
                <section key={section} className="mt-2">
                  <h2 className="px-2 pb-1 pt-3 font-display text-xs font-bold uppercase tracking-[0.2em] text-neon-blue">
                    {SECTION_TITLES[section]}
                  </h2>
                  {groups.map(({ group, categories }) => {
                    const isCollapsed = collapsed.has(group.id);
                    const ids = categories.map((c) => c.id);
                    const allOn = ids.every((id) => visible.has(id));
                    return (
                      <div key={group.id} className="mb-1">
                        <div className="flex items-center gap-1 px-1">
                          <button
                            type="button"
                            onClick={() =>
                              setCollapsed((prev) => {
                                const next = new Set(prev);
                                if (next.has(group.id)) next.delete(group.id);
                                else next.add(group.id);
                                return next;
                              })
                            }
                            aria-expanded={!isCollapsed}
                            className="flex flex-1 items-center gap-1.5 rounded px-1 py-1.5 text-left font-mono text-[11px] uppercase tracking-widest text-muted-foreground hover:text-foreground"
                          >
                            <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", isCollapsed && "-rotate-90")} />
                            {group.title}
                          </button>
                          <button
                            type="button"
                            onClick={() => onSetCategories(ids, !allOn)}
                            className="rounded px-2 py-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground hover:text-neon-blue"
                          >
                            {allOn ? "Hide" : "Show"}
                          </button>
                        </div>
                        {!isCollapsed && (
                          <ul>
                            {categories.map((cat) => {
                              const on = visible.has(cat.id);
                              const total = stats.total.get(cat.id) ?? 0;
                              const done = stats.done.get(cat.id) ?? 0;
                              return (
                                <li key={cat.id}>
                                  <button
                                    type="button"
                                    onClick={() => onToggleCategory(cat.id)}
                                    aria-pressed={on}
                                    title={categoryHint(cat)}
                                    className={cn(
                                      "flex w-full items-center gap-3 rounded-md px-2 py-1.5 text-left transition-all hover:bg-white/5",
                                      !on && "opacity-40 grayscale",
                                    )}
                                  >
                                    <CategoryBadge category={cat} />
                                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{cat.title}</span>
                                    <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground">
                                      {cat.trackable ? (
                                        <>
                                          <span className={done === total && total > 0 ? "text-neon-green" : "text-neon-pink"}>
                                            {done}
                                          </span>
                                          /{total}
                                        </>
                                      ) : (
                                        total
                                      )}
                                    </span>
                                  </button>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </section>
              ))}
              <a
                href="#regions"
                className="mt-4 block px-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground hover:text-neon-blue"
              >
                Region index ↓
              </a>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/** Where progress is saved: this browser only (with a sign-in nudge) or the account. */
function SyncStatus({
  syncState,
  mergedCount,
  onDismissMerged,
}: {
  syncState: SyncState;
  mergedCount: number;
  onDismissMerged: () => void;
}) {
  const { status, openSignIn } = useAccount();
  if (status === "loading") return null;

  if (status === "signed-out") {
    return (
      <button
        type="button"
        onClick={() => openSignIn("Sign in to save your found markers and pick up on any device.")}
        className="flex w-full items-center gap-2 rounded-md border border-dashed border-neon-blue/40 px-3 py-2 text-left text-xs text-muted-foreground transition-colors hover:border-neon-blue hover:text-foreground"
      >
        <CloudOff className="h-3.5 w-3.5 shrink-0 text-neon-blue" />
        <span>
          Saved in this browser only. <span className="text-neon-blue underline">Sign in to sync</span>
        </span>
      </button>
    );
  }

  return (
    <div className="space-y-2">
      {mergedCount > 0 && (
        <div className="flex items-start justify-between gap-2 rounded-md bg-neon-green/10 px-3 py-2 text-xs text-neon-green">
          <span>
            Added {mergedCount} marker{mergedCount === 1 ? "" : "s"} from this browser to your account.
          </span>
          <button type="button" onClick={onDismissMerged} aria-label="Dismiss" className="shrink-0 hover:text-foreground">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
        {syncState === "syncing" ? (
          <Loader2 className="h-3 w-3 animate-spin" />
        ) : syncState === "offline" ? (
          <CloudOff className="h-3 w-3 text-neon-yellow" />
        ) : (
          <Cloud className="h-3 w-3 text-neon-green" />
        )}
        {syncState === "offline" ? "Offline — will sync when back" : syncState === "syncing" ? "Syncing…" : "Synced to your account"}
      </p>
    </div>
  );
}

/** Hover text: the category's note plus how many the game has and how many 100% needs. */
function categoryHint(cat: MapCategory): string | undefined {
  const counts = cat.total
    ? `In game: ${cat.total}${cat.needed && cat.needed !== cat.total ? ` (100% needs ${cat.needed})` : ""}`
    : undefined;
  return [cat.info, counts].filter(Boolean).join("\n") || undefined;
}

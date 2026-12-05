/*
 * Interactive map data model. Shapes mirror the WordPress setup:
 *   - Map Categories taxonomy (`map_category`, ACF group `mapcategoryfields`): a parent term is a
 *     group ("Collectibles"), its children are the categories shown on the map ("Safes").
 *   - Map Locations post type (`map_location`, ACF group `maplocationfields`).
 * Positions are pixels on the full-size map art, so the data doesn't depend on the map library.
 */

export type MapSection = "locations" | "collectibles" | "activities";
export type MapStatus = "confirmed" | "likely" | "rumor";

export interface MapArt {
  slug: string;
  title: string;
  /** Full-size art in pixels. Location x/y are measured on this. */
  width: number;
  height: number;
  /** Whole art as one image: used when there are no tiles, and as a small preview. */
  imageUrl: string;
  /**
   * Raster tile pyramid cut from the art by scripts/map/make-tiles.mjs (`{z}/{x}/{y}` template).
   * Preferred over imageUrl: phones can't hold a single image this large as a GPU texture.
   */
  tiles?: { url: string; minZoom: number; maxZoom: number };
  /**
   * Geographic box of a standard Web Mercator tile pyramid (XYZ tiles at their real z/x/y).
   * When set, the art is placed exactly there and x/y are pixels of the full art spanning it,
   * with y following the Mercator projection. Without it the art sits in a 1° box around 0,0.
   */
  bounds?: { west: number; south: number; east: number; north: number };
  /** Colour drawn where there is no art (open sea and skipped tiles). */
  background?: string;
}

export interface MapGroup {
  id: string;
  title: string;
  section: MapSection;
  order: number;
}

export interface MapCategory {
  id: string;
  slug: string;
  title: string;
  groupId: string;
  /** Icon key, see MAP_ICONS. */
  icon: string;
  color: string;
  order: number;
  /** Shown when the map first opens. */
  visible: boolean;
  /** Collectibles: gets "Mark as found" and progress counts. */
  trackable: boolean;
  info?: string;
  /** How many the game has, and how many 100% completion asks for (not the number of pins). */
  total?: number;
  needed?: number;
}

export interface MapLocation {
  id: string;
  slug: string;
  title: string;
  categoryId: string;
  x: number;
  y: number;
  description?: string;
  image?: { url: string; alt: string };
  region?: { slug: string; title: string };
  status: MapStatus;
  spoiler?: boolean;
  videoUrl?: string;
  credit?: string;
  /** The pin sits on its town or district, not the exact spot yet. */
  approximate?: boolean;
  /** Wiki entry this pin is for, as `category/slug`: the panel links to it and the wiki page lists the pin. */
  wiki?: string;
  /** Link to the matching wiki entry or article. */
  link?: { href: string; label: string };
}

export interface MapRegionLabel {
  slug: string;
  title: string;
  x: number;
  y: number;
}

export interface MapDataset {
  art: MapArt;
  groups: MapGroup[];
  categories: MapCategory[];
  locations: MapLocation[];
  regions: MapRegionLabel[];
  /** True while the map runs on built-in sample markers instead of WordPress data. */
  sample: boolean;
}

/* ── Geometry ─────────────────────────────────────────
 * Art with `bounds` is a real XYZ tile pyramid and is placed where its tiles say it is.
 * Other art is placed in a small box around lat/lng 0, where Web Mercator is effectively flat,
 * so standard web-map tooling works on a plain image. The longer side spans 1 degree.
 */

type ArtGeometry = Pick<MapArt, "width" | "height" | "bounds">;

/** Web Mercator y for a latitude in degrees (radians-based, unscaled). */
const mercY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
const latFromMercY = (y: number) => (Math.atan(Math.sinh(y)) * 180) / Math.PI;

export function artBounds(art: ArtGeometry) {
  if (art.bounds) return { ...art.bounds };
  const long = Math.max(art.width, art.height);
  const halfW = art.width / long / 2;
  const halfH = art.height / long / 2;
  return { west: -halfW, east: halfW, north: halfH, south: -halfH };
}

export function toLngLat(art: ArtGeometry, x: number, y: number): [number, number] {
  const b = artBounds(art);
  if (art.bounds) {
    const top = mercY(b.north);
    const bottom = mercY(b.south);
    return [b.west + (x / art.width) * (b.east - b.west), latFromMercY(top - (y / art.height) * (top - bottom))];
  }
  return [b.west + (x / art.width) * (b.east - b.west), b.north - (y / art.height) * (b.north - b.south)];
}

export function fromLngLat(art: ArtGeometry, lng: number, lat: number): { x: number; y: number } {
  const b = artBounds(art);
  if (art.bounds) {
    const top = mercY(b.north);
    const bottom = mercY(b.south);
    return {
      x: Math.round(((lng - b.west) / (b.east - b.west)) * art.width),
      y: Math.round(((top - mercY(lat)) / (top - bottom)) * art.height),
    };
  }
  return {
    x: Math.round(((lng - b.west) / (b.east - b.west)) * art.width),
    y: Math.round(((b.north - lat) / (b.north - b.south)) * art.height),
  };
}

/* ── URL state ────────────────────────────────────────
 * ?loc=<location slug>  opens a marker
 * ?cats=a,b             visible categories (omitted when they match the defaults)
 */

export const URL_KEYS = { location: "loc", categories: "cats" } as const;

export function defaultVisibleCategoryIds(categories: MapCategory[]): string[] {
  return categories.filter((c) => c.visible).map((c) => c.id);
}

/* ── Progress (stored per browser) ───────────────────── */

export const progressKey = (mapSlug: string) => `vcf-map:v1:${mapSlug}`;

/**
 * Map pins for a wiki entry: pins whose `wiki` field points at it, plus pins titled exactly like
 * the entry (so "Grotti Cheetah" pins show on the Grotti Cheetah page without extra setup).
 */
export function pinsForWikiEntry(
  locations: MapLocation[],
  entry: { category: string; slug: string; title: string },
): MapLocation[] {
  const path = `${entry.category}/${entry.slug}`;
  const title = entry.title.trim().toLowerCase();
  return locations.filter((l) => l.wiki === path || (!l.wiki && l.title.trim().toLowerCase() === title));
}

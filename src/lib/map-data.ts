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
 * The art is placed in a small box around lat/lng 0, where Web Mercator is effectively flat,
 * so standard web-map tooling works on a plain image. The longer side spans 1 degree.
 */

export function artBounds(art: Pick<MapArt, "width" | "height">) {
  const long = Math.max(art.width, art.height);
  const halfW = art.width / long / 2;
  const halfH = art.height / long / 2;
  return { west: -halfW, east: halfW, north: halfH, south: -halfH };
}

export function toLngLat(art: Pick<MapArt, "width" | "height">, x: number, y: number): [number, number] {
  const b = artBounds(art);
  return [b.west + (x / art.width) * (b.east - b.west), b.north - (y / art.height) * (b.north - b.south)];
}

export function fromLngLat(art: Pick<MapArt, "width" | "height">, lng: number, lat: number): { x: number; y: number } {
  const b = artBounds(art);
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

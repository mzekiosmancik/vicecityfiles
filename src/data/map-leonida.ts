import type { MapCategory, MapDataset, MapGroup, MapLocation, MapRegionLabel } from "@/lib/map-data";
import { SAMPLE_MAP } from "@/data/map-sample";
import raw from "./map-leonida.json";

/*
 * Built-in Leonida dataset, generated from scripts/map/leonida-seed.mjs (public sources, our own
 * words; see docs/leonida-locations-research.md). The map uses it until WordPress has map data,
 * and it is also what the WordPress importer loads. Editor-only notes (photo references, capture
 * tips) are stripped here so they never reach the browser.
 */

type RawLocation = MapLocation & { editor?: unknown };

export const LEONIDA_MAP: MapDataset = {
  art: SAMPLE_MAP.art,
  groups: raw.groups as MapGroup[],
  categories: raw.categories as MapCategory[],
  locations: (raw.locations as RawLocation[]).map(({ editor: _editor, ...location }) => location),
  regions: raw.regions as MapRegionLabel[],
  sample: false,
};

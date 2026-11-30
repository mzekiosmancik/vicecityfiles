import type { MapCategory, MapDataset, MapGroup, MapLocation, MapRegionLabel } from "@/lib/map-data";

/*
 * Sample markers for designing the map before WordPress data exists. The places are named on
 * the official Leonida map, but the descriptions are placeholders. The page shows a
 * "sample markers" notice whenever this dataset is in use.
 *
 * Art: our own neon redraw of Leonida (public/map/tiles/leonida/v1, preview public/map/leonida.webp),
 * traced from a private reference poster that is never published. See scripts/map/README.md.
 * Positions are given in pixels of a 1461×2000 copy of that reference (easy to read off the source
 * image), then scaled to the 5775×7900 original and shifted by the crop to the inside of its frame.
 */

const SOURCE_SCALE = { x: 5775 / 1461, y: 7900 / 2000 };
const CROP = { left: 202, top: 202 };
export const MAP_ART_WIDTH = 5372;
export const MAP_ART_HEIGHT = 7502;
const toArt = ([x, y]: [number, number]) => ({
  x: Math.round(x * SOURCE_SCALE.x) - CROP.left,
  y: Math.round(y * SOURCE_SCALE.y) - CROP.top,
});

const groups: MapGroup[] = [
  { id: "places", title: "Places", section: "locations", order: 1 },
  { id: "services", title: "Services", section: "locations", order: 2 },
  { id: "collectibles", title: "Collectibles", section: "collectibles", order: 3 },
  { id: "activities", title: "Activities", section: "activities", order: 4 },
];

const categories: MapCategory[] = [
  { id: "landmarks", slug: "landmarks", title: "Landmarks", groupId: "places", icon: "landmark", color: "#00e5ff", order: 1, visible: true, trackable: false },
  { id: "beaches", slug: "beaches", title: "Beaches", groupId: "places", icon: "beach", color: "#ffe14d", order: 2, visible: true, trackable: false },
  { id: "transport", slug: "airports-docks", title: "Airports & Docks", groupId: "places", icon: "airport", color: "#a855f7", order: 3, visible: true, trackable: false },
  { id: "stores", slug: "stores", title: "Stores", groupId: "services", icon: "store", color: "#ff7849", order: 1, visible: true, trackable: false },
  { id: "fuel", slug: "gas-stations", title: "Gas Stations", groupId: "services", icon: "fuel", color: "#39ff88", order: 2, visible: false, trackable: false, info: "Hidden by default to keep the map clean." },
  { id: "packages", slug: "hidden-packages", title: "Hidden Packages", groupId: "collectibles", icon: "collectible", color: "#ff2d95", order: 1, visible: true, trackable: true, info: "Mark each one as found to track your progress." },
  { id: "stunts", slug: "stunt-jumps", title: "Stunt Jumps", groupId: "collectibles", icon: "stunt", color: "#ffe14d", order: 2, visible: true, trackable: true },
  { id: "races", slug: "street-races", title: "Street Races", groupId: "activities", icon: "race", color: "#00e5ff", order: 1, visible: true, trackable: false },
  { id: "missions", slug: "story-missions", title: "Story Missions", groupId: "activities", icon: "mission", color: "#ff4d4d", order: 2, visible: true, trackable: false },
];

const VC = { slug: "vice-city", title: "Vice City" };
const KEYS = { slug: "leonida-keys", title: "Leonida Keys" };
const GR = { slug: "grassrivers", title: "Grassrivers" };
const AMB = { slug: "ambrosia", title: "Ambrosia" };
const PG = { slug: "port-gellhorn", title: "Port Gellhorn" };
const MK = { slug: "mount-kalaga-national-park", title: "Mount Kalaga National Park" };

type Seed = Omit<MapLocation, "x" | "y" | "slug" | "status"> & { at: [number, number]; status?: MapLocation["status"] };

const seeds: Seed[] = [
  // Places
  { id: "s1", title: "Downtown Vice City", categoryId: "landmarks", at: [1030, 1052], region: VC, status: "likely", description: "Sample marker. The downtown towers — the kind of spot this layer will point you to.", image: { url: "/images/hero-gta6.jpg", alt: "Vice City skyline at sunset" }, link: { href: "/wiki/locations/vice-city", label: "Vice City file" } },
  { id: "s2", title: "Little Cuba", categoryId: "landmarks", at: [948, 1080], region: VC, description: "Sample marker." },
  { id: "s3", title: "Lake Leonida", categoryId: "landmarks", at: [884, 600], region: GR, status: "rumor", description: "Sample marker." },
  { id: "s4", title: "Mount Kalaga National Park", categoryId: "landmarks", at: [700, 470], region: MK, description: "Sample marker." },
  { id: "s5", title: "Port Gellhorn", categoryId: "landmarks", at: [440, 680], region: PG, description: "Sample marker." },
  { id: "s6", title: "Ocean Beach", categoryId: "beaches", at: [1268, 1028], region: VC, description: "Sample marker. Wide sandy beach on the eastern shore.", image: { url: "/images/hero-gta6.jpg", alt: "Beach at sunset" } },
  { id: "s7", title: "Vinewood Beach", categoryId: "beaches", at: [1160, 690], region: GR, description: "Sample marker." },
  { id: "s8", title: "Washington Beach", categoryId: "beaches", at: [1270, 910], region: VC, description: "Sample marker." },
  { id: "s9", title: "Vice City International Airport", categoryId: "transport", at: [810, 1112], region: VC, description: "Sample marker. VCIA." },
  { id: "s10", title: "Port Vice City", categoryId: "transport", at: [1190, 1128], region: VC, description: "Sample marker." },
  { id: "s11", title: "Mile Zero Air Station", categoryId: "transport", at: [380, 1712], region: KEYS, description: "Sample marker." },
  // Services
  { id: "s12", title: "Corner Store — Crosstown", categoryId: "stores", at: [1018, 975], region: VC, description: "Sample marker." },
  { id: "s13", title: "Evergreen Mall", categoryId: "stores", at: [1055, 678], region: GR, description: "Sample marker." },
  { id: "s14", title: "Bait & Tackle — Key Lento", categoryId: "stores", at: [860, 1650], region: KEYS, description: "Sample marker." },
  { id: "s15", title: "Highway Gas — Route 35", categoryId: "fuel", at: [804, 820], region: AMB, description: "Sample marker. This layer starts hidden." },
  { id: "s16", title: "Hamlet Gas", categoryId: "fuel", at: [850, 1350], region: GR, description: "Sample marker. This layer starts hidden." },
  // Collectibles
  { id: "s17", title: "Hidden Package #1", categoryId: "packages", at: [1088, 1065], region: VC, description: "Sample collectible. Behind a dumpster in a back alley." },
  { id: "s18", title: "Hidden Package #2", categoryId: "packages", at: [1150, 1020], region: VC, description: "Sample collectible. Under a pier.", spoiler: true },
  { id: "s19", title: "Hidden Package #3", categoryId: "packages", at: [705, 925], region: GR, description: "Sample collectible. On an airboat dock in Buckskin Swamp." },
  { id: "s20", title: "Hidden Package #4", categoryId: "packages", at: [790, 660], region: AMB, description: "Sample collectible." },
  { id: "s21", title: "Hidden Package #5", categoryId: "packages", at: [360, 580], region: PG, description: "Sample collectible. Draper Island." },
  { id: "s22", title: "Hidden Package #6", categoryId: "packages", at: [660, 1745], region: KEYS, description: "Sample collectible. Maroon Key." },
  { id: "s23", title: "Overpass Jump", categoryId: "stunts", at: [920, 1035], region: VC, description: "Sample stunt jump." },
  { id: "s24", title: "Quarry Ramp", categoryId: "stunts", at: [640, 1145], region: GR, description: "Sample stunt jump. Breakwater Quarry." },
  { id: "s25", title: "Canyon Gap", categoryId: "stunts", at: [575, 610], region: MK, description: "Sample stunt jump. Manifest Canyon." },
  // Activities
  { id: "s26", title: "Ambrosia Raceway", categoryId: "races", at: [800, 600], region: AMB, description: "Sample race start." },
  { id: "s27", title: "Gellhorn Raceway", categoryId: "races", at: [420, 880], region: PG, description: "Sample race start." },
  { id: "s28", title: "Opening Job", categoryId: "missions", at: [980, 1040], region: VC, status: "confirmed", description: "Sample mission start.", videoUrl: "https://www.youtube.com/watch?v=QdBZY2fkU-0" },
  { id: "s29", title: "Back Roads", categoryId: "missions", at: [560, 440], region: MK, description: "Sample mission start." },
];

const slugify = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const locations: MapLocation[] = seeds.map(({ at, status, ...rest }) => ({
  ...rest,
  slug: slugify(rest.title),
  status: status ?? "confirmed",
  ...toArt(at),
}));

// The art carries no text, so town names are drawn as map labels (counties left out: they crowd the overview).
const labelSeeds: [string, number, number][] = [
  ["Vice City", 978, 1040],
  ["Vice Beach", 1248, 979],
  ["Port Gellhorn", 443, 715],
  ["Ambrosia", 813, 715],
  ["Millport", 963, 460],
  ["Capri", 423, 1055],
  ["Grassrivers", 659, 1325],
  ["Hamlet", 819, 1371],
  ["Key Lento", 831, 1665],
  ["Mile Zero", 404, 1738],
];
const regions: MapRegionLabel[] = labelSeeds.map(([title, x, y]) => ({ slug: slugify(title), title, ...toArt([x, y]) }));

export const SAMPLE_MAP: MapDataset = {
  art: {
    slug: "leonida",
    title: "Leonida",
    width: MAP_ART_WIDTH,
    height: MAP_ART_HEIGHT,
    imageUrl: "/map/leonida.webp",
    tiles: { url: "/map/tiles/leonida/v1/{z}/{x}/{y}.webp", minZoom: 8, maxZoom: 13 },
    background: "#07131f",
  },
  groups,
  categories,
  locations,
  regions,
  sample: true,
};

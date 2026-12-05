#!/usr/bin/env node
/**
 * Build src/data/map-leonida.json from a pin export CSV (one row per pin).
 *
 *   node scripts/map/import-pins-csv.mjs path/to/map-pins.csv
 *
 * CSV columns: title, slug, category, x, y, map, region, status, spoiler, photo, video_url,
 * source_credit, description (other columns are ignored). x/y are pixels of the 16384×16384
 * zoom-14 image of the day tiles (public/map/tiles/leonida/day), the same space as LEONIDA_DAY_ART.
 *
 * Every CSV category must be listed in CATEGORY_MAP below (group, icon, colour). New categories in a
 * later export fail the build so they get a proper group instead of a random one.
 * Then send the JSON to WordPress: node scripts/map/import-wp.mjs --send
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const OUT = path.join(root, "src/data/map-leonida.json");
const ART = { width: 16384, height: 16384 };

const csvPath = process.argv[2];
if (!csvPath) {
  console.error("usage: node scripts/map/import-pins-csv.mjs path/to/map-pins.csv");
  process.exit(1);
}

/* ── Groups ─────────────────────────────────────────── */

const GROUPS = [
  { id: "sights", title: "Landmarks", section: "locations" },
  { id: "transport", title: "Getting Around", section: "locations" },
  { id: "services", title: "Services", section: "locations" },
  { id: "food", title: "Food & Drink", section: "locations" },
  { id: "shops", title: "Shops", section: "locations" },
  { id: "clothing", title: "Clothing", section: "locations" },
  { id: "properties", title: "Garages & Vehicles", section: "locations" },
  { id: "activities", title: "Activities", section: "activities" },
  { id: "races", title: "Races", section: "activities" },
  { id: "stunts", title: "Stunts", section: "activities" },
  { id: "robberies", title: "Robberies & Hideouts", section: "activities" },
  { id: "collectibles", title: "Collectibles", section: "collectibles" },
  { id: "series", title: "Series Collectibles", section: "collectibles" },
  { id: "teams", title: "Sports Teams", section: "collectibles" },
  { id: "junk", title: "Scavenging", section: "collectibles" },
].map((g, i) => ({ ...g, order: i + 1 }));

const GROUP_COLOR = {
  sights: "#00e5ff",
  transport: "#a855f7",
  services: "#39ff88",
  food: "#ff7849",
  shops: "#ffb020",
  clothing: "#f472b6",
  properties: "#60a5fa",
  activities: "#22d3ee",
  races: "#facc15",
  stunts: "#ffe14d",
  robberies: "#ff4d4d",
  collectibles: "#ff2d95",
  series: "#c084fc",
  teams: "#34d399",
  junk: "#94a3b8",
};

/*
 * CSV category → [group, icon, options]. Options: v = shown when the map opens, t = trackable
 * ("Mark as found" + progress), c = override colour. Keep the visible set small: there are 4,000+ pins.
 */
const CATEGORY_MAP = {
  // Landmarks
  Landmark: ["sights", "landmark", { v: 1 }],
  Sculpture: ["sights", "star"],
  "1010 Mural": ["sights", "photo"],
  "Peewee Billboard": ["sights", "scan"],
  Shipwreck: ["sights", "anchor"],
  "Golf Course": ["sights", "flag"],
  "Mini-Golf Course": ["sights", "flag"],
  // Getting around
  "Bus Stop": ["transport", "car"],
  "Train Station": ["transport", "pin"],
  "Ferry Terminal": ["transport", "boat"],
  "Rental Vehicle": ["transport", "car"],
  "Electric Charger": ["transport", "fuel", { c: "#4ade80" }],
  "Gas Station": ["transport", "fuel", { v: 1 }],
  // Services
  ATM: ["services", "atm"],
  Bank: ["services", "bank"],
  "Payday Loans": ["services", "money"],
  "Pawn Shop": ["services", "money"],
  "Ammu-Nation": ["services", "weapon", { v: 1, c: "#ff4d4d" }],
  "Shooting Range": ["services", "target"],
  "Mod Shop": ["services", "wrench", { v: 1 }],
  "Pay 'N' Spray": ["services", "wrench"],
  "Car Wash": ["services", "water"],
  Gym: ["services", "gym"],
  "Hair & Beauty": ["services", "salon"],
  Tattoos: ["services", "tattoo"],
  // Food & drink
  Bar: ["food", "bar"],
  Club: ["food", "club"],
  "Cafes & Takeout": ["food", "cafe"],
  "Fast Food": ["food", "food"],
  "Street Food": ["food", "food"],
  Delights: ["food", "food"],
  // Shops
  "Convenience Store": ["shops", "store"],
  "Liquor Store": ["shops", "bar"],
  Electronics: ["shops", "store"],
  "High-End Jewelry Store": ["shops", "gem"],
  "Low-End Jewelry Store": ["shops", "gem"],
  "Souvenir & Swimwear": ["shops", "beach"],
  // Clothing
  "Casual & Street": ["clothing", "clothing"],
  Footwear: ["clothing", "trail"],
  Formal: ["clothing", "clothing"],
  Sportswear: ["clothing", "clothing"],
  Thrift: ["clothing", "clothing"],
  "Unique Clothing": ["clothing", "clothing", { t: 1 }],
  // Garages & vehicles
  "Purchasable Garage": ["properties", "garage"],
  Garage: ["properties", "garage"],
  "Standout Vehicle": ["properties", "car", { t: 1 }],
  "Moses Vehicle": ["properties", "car", { t: 1 }],
  "Randy Vehicle": ["properties", "car", { t: 1 }],
  "Wyman's Untowables": ["properties", "car", { t: 1 }],
  // Activities
  "Arcade Machine": ["activities", "arcade"],
  "Basketball Hoop": ["activities", "hoop"],
  "Pool Table": ["activities", "hoop"],
  "Fishing Hotspot": ["activities", "boat"],
  "Meditation Spot": ["activities", "sparkle"],
  "Book Swap": ["activities", "book"],
  "Top Fun Drones": ["activities", "drone", { t: 1 }],
  "Kitty Litter Lab": ["activities", "danger"],
  Contact: ["activities", "mission", { v: 1 }],
  "B.A.M. Backyard Wrestling": ["activities", "trophy", { t: 1 }],
  // Races
  "Racing Introduction": ["races", "race"],
  "Racing Challenge": ["races", "race"],
  "Animal Crackers": ["races", "race"],
  "Hit 'n' Run VC": ["races", "race"],
  "Ambrosia Raceway": ["races", "race"],
  "Gellhorn Raceway": ["races", "race"],
  "Hamlet Boone Speedway": ["races", "race"],
  "Thrillbilly Mud Club": ["races", "race"],
  // Stunts
  "Stunt Jump": ["stunts", "stunt", { v: 1, t: 1 }],
  "Base Jump": ["stunts", "parachute", { t: 1 }],
  "Knife Flight": ["stunts", "plane", { t: 1 }],
  "Under the Bridge": ["stunts", "jump", { t: 1 }],
  // Robberies & hideouts
  "ATM (Towable)": ["robberies", "robbery"],
  "Big Bank": ["robberies", "bank"],
  Safe: ["robberies", "safe", { v: 1, t: 1 }],
  Criminals: ["robberies", "gang"],
  "Final Chapter": ["robberies", "gang"],
  Kingfishers: ["robberies", "gang"],
  "Kolt & Associates": ["robberies", "gang"],
  "La Polilla Negra": ["robberies", "gang"],
  M7: ["robberies", "gang"],
  "PTT Youngin$": ["robberies", "gang"],
  San4San: ["robberies", "gang"],
  "The Guardia Brothers": ["robberies", "gang"],
  // Collectibles
  Meteorite: ["collectibles", "sparkle", { t: 1 }],
  "Cocaine Flamingo": ["collectibles", "collectible", { v: 1, t: 1 }],
  "Gold Doubloon": ["collectibles", "money", { t: 1 }],
  "Kenton's Treasure": ["collectibles", "treasure", { t: 1 }],
  "Underwater Discoveries": ["collectibles", "water", { t: 1 }],
  Curiosity: ["collectibles", "scan", { t: 1 }],
  Watch: ["collectibles", "gem", { t: 1 }],
  "Magazine, Book, or Comic": ["collectibles", "book", { t: 1 }],
  "Unique Weapon Variant": ["collectibles", "weapon", { t: 1 }],
  "Unique Playlist": ["collectibles", "music", { t: 1 }],
  "NoFlusher Tag": ["collectibles", "tattoo", { t: 1 }],
  "Jason's Magazine Style": ["collectibles", "clothing", { t: 1 }],
  "Lucia's Magazine Style": ["collectibles", "clothing", { t: 1 }],
  "Magazine Tattoo": ["collectibles", "tattoo", { t: 1 }],
  // Series collectibles
  "Jack of Hearts": ["series", "cards", { t: 1 }],
  "Ed Universe": ["series", "cards", { t: 1 }],
  "Legends of Ratface": ["series", "cards", { t: 1 }],
  Nine1Nine: ["series", "cards", { t: 1 }],
  "Right Wing: America's Hero": ["series", "cards", { t: 1 }],
  "America's Next Top Hooker": ["series", "cards", { t: 1 }],
  // Sports teams
  "Vice City Club de Futbol": ["teams", "trophy", { t: 1 }],
  "Vice City Flamingos": ["teams", "trophy", { t: 1 }],
  "Vice City Manatees": ["teams", "trophy", { t: 1 }],
  "Vice City Narcos": ["teams", "trophy", { t: 1 }],
  "Liberty City Penetrators": ["teams", "trophy", { t: 1 }],
  "Liberty City Swingers": ["teams", "trophy", { t: 1 }],
  "Liberty City Wrath": ["teams", "trophy", { t: 1 }],
  "Los Santos Corkers": ["teams", "trophy", { t: 1 }],
  "Los Santos Panic": ["teams", "trophy", { t: 1 }],
  "Los Santos Pounders": ["teams", "trophy", { t: 1 }],
  // Scavenging
  Armchair: ["junk", "house", { t: 1 }],
  Bucket: ["junk", "package", { t: 1 }],
  Chair: ["junk", "house", { t: 1 }],
  Cone: ["junk", "package", { t: 1 }],
  Container: ["junk", "package", { t: 1 }],
  Fridge: ["junk", "package", { t: 1 }],
  Mattress: ["junk", "house", { t: 1 }],
  Pallet: ["junk", "package", { t: 1 }],
  TV: ["junk", "film", { t: 1 }],
  Tire: ["junk", "car", { t: 1 }],
  Wheel: ["junk", "car", { t: 1 }],
};

/* Region slugs whose plain title-casing is wrong. */
const REGION_TITLES = {
  vcia: "VCIA",
  "vcia-terminals": "VCIA Terminals",
  "port-vc": "Port VC",
  "mount-hailes-country-club": "Mount Hailes Country Club",
};

/* Big areas labelled on the map, placed at the middle of their pins. */
const LABELLED_REGIONS = [
  "vice-city",
  "port-gellhorn",
  "ambrosia",
  "grassrivers",
  "kalaga-national-park",
  "key-lento",
  "hamlet",
  "tequesta",
  "mariana-county",
  "east-lummox-county",
  "abismo-key",
  "featherstone-islands",
];

/* ── CSV ────────────────────────────────────────────── */

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') field += '"', i++;
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") row.push(field), (field = "");
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field), rows.push(row), (row = []), (field = "");
    } else field += ch;
  }
  if (field || row.length) row.push(field), rows.push(row);
  const [head, ...body] = rows.filter((r) => r.some((f) => f.trim()));
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? "").trim()])));
}

const slugify = (s) =>
  s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const titleCase = (slug) => REGION_TITLES[slug] ?? slug.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");

const rows = parseCsv(fs.readFileSync(csvPath, "utf8"));
const errors = [];

/* ── Categories ─────────────────────────────────────── */

const csvCategories = [...new Set(rows.map((r) => r.category))];
for (const name of csvCategories) if (!CATEGORY_MAP[name]) errors.push(`category not in CATEGORY_MAP: "${name}"`);

const pinCount = new Map();
for (const r of rows) pinCount.set(r.category, (pinCount.get(r.category) ?? 0) + 1);

const groupOrder = new Map(GROUPS.map((g) => [g.id, g.order]));
const categories = Object.entries(CATEGORY_MAP)
  .filter(([name]) => pinCount.has(name))
  .sort(([a, [ga]], [b, [gb]]) => groupOrder.get(ga) - groupOrder.get(gb) || a.localeCompare(b))
  .map(([name, [groupId, icon, o = {}]], i) => ({
    id: slugify(name),
    slug: slugify(name),
    title: name,
    groupId,
    icon,
    color: o.c ?? GROUP_COLOR[groupId],
    order: i + 1,
    visible: Boolean(o.v),
    trackable: Boolean(o.t),
    // The export is the full set, so for collectibles the pin count is the in-game total.
    ...(o.t ? { total: pinCount.get(name) } : {}),
  }));
const catId = new Map(categories.map((c) => [c.title, c.id]));

/* ── Locations ──────────────────────────────────────── */

const seenSlugs = new Set();
const locations = [];
for (const r of rows) {
  const x = Math.round(Number(r.x));
  const y = Math.round(Number(r.y));
  if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x > ART.width || y > ART.height) {
    errors.push(`${r.slug}: position ${r.x},${r.y} is off the map`);
    continue;
  }
  if (r.map && r.map !== "leonida") continue;
  let slug = r.slug || slugify(r.title);
  if (seenSlugs.has(slug)) errors.push(`duplicate slug ${slug}`);
  seenSlugs.add(slug);
  const status = ["confirmed", "likely", "rumor"].includes(r.status) ? r.status : "confirmed";
  locations.push({
    id: slug,
    slug,
    title: r.title,
    categoryId: catId.get(r.category),
    x,
    y,
    status,
    ...(r.description ? { description: r.description } : {}),
    ...(r.region ? { region: { slug: r.region, title: titleCase(r.region) } } : {}),
    ...(r.spoiler === "1" ? { spoiler: true } : {}),
    ...(r.video_url ? { videoUrl: r.video_url } : {}),
    ...(r.source_credit ? { credit: r.source_credit } : {}),
  });
}

/* ── Region labels ──────────────────────────────────── */

const median = (a) => {
  const s = [...a].sort((p, q) => p - q);
  return s[Math.floor(s.length / 2)];
};
const regions = LABELLED_REGIONS.map((slug) => {
  const pins = locations.filter((l) => l.region?.slug === slug);
  if (!pins.length) {
    errors.push(`labelled region ${slug} has no pins`);
    return null;
  }
  return { slug, title: titleCase(slug), x: median(pins.map((p) => p.x)), y: median(pins.map((p) => p.y)) };
}).filter(Boolean);

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}

const out = {
  $comment: "Generated by scripts/map/import-pins-csv.mjs from the pin export CSV. Positions are pixels of the 16384×16384 zoom-14 day map.",
  groups: GROUPS,
  categories,
  locations,
  regions,
};
fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + "\n");
console.log(`${GROUPS.length} groups, ${categories.length} categories, ${locations.length} locations, ${regions.length} region labels → ${path.relative(root, OUT)}`);

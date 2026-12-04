/**
 * Leonida map seed: the hand-maintained source for src/data/map-leonida.json and the WordPress import.
 *
 *   node scripts/map/build-dataset.mjs   → regenerates src/data/map-leonida.json
 *
 * Where things are comes from docs/leonida-locations-research.md (public sources, written in our own
 * words; no Map Genie data). Positions are ANCHORS: the centre of a place-name label on the official
 * Leonida poster, in poster pixels (5775×7900, map-source/), read with macOS Vision OCR. The build
 * script shifts them into art pixels (minus the 202 px frame crop) and fans out pins that share an anchor.
 *
 * A pin marked `approx: true` sits on its town or district label, not on the exact building: verify
 * it in game, drag it to the right spot in WordPress, then untick "Approximate position".
 * `photo` and `tip` are reference links and capture notes for editors. Those images belong to
 * Rockstar or third parties and are NOT for publishing: take our own in-game screenshots.
 */

/* ── Regions (shown as region on each pin) ───────────── */
export const REGIONS = {
  vc: { slug: "vice-city", title: "Vice City" },
  keys: { slug: "leonida-keys", title: "Leonida Keys" },
  gr: { slug: "grassrivers", title: "Grassrivers" },
  pg: { slug: "port-gellhorn", title: "Port Gellhorn" },
  amb: { slug: "ambrosia", title: "Ambrosia" },
  mk: { slug: "mount-kalaga-national-park", title: "Mount Kalaga National Park" },
  kelly: { slug: "kelly-county", title: "Kelly County" },
  leonard: { slug: "leonard-county", title: "Leonard County" },
  lummox: { slug: "lummox-county", title: "Lummox County" },
  mariana: { slug: "mariana-county", title: "Mariana County" },
  vicedale: { slug: "vice-dale-county", title: "Vice-Dale County" },
};

/* ── Anchors: [x, y, region] in poster pixels ────────── */
export const ANCHORS = {
  // Big region labels
  "vice-city": [3866, 4110, "vc"],
  "leonida-keys": [3492, 6012, "keys"],
  grassrivers: [2603, 5235, "gr"],
  "port-gellhorn": [1756, 2820, "pg"],
  ambrosia: [3206, 2824, "amb"],
  "mount-kalaga": [2876, 1790, "mk"],

  // Towns and places
  hamlet: [3238, 5412, "vicedale"],
  "key-lento": [3320, 6578, "keys"],
  southwind: [1898, 6744, "keys"],
  "watson-bay": [2494, 5560, "mariana"],
  capri: [1664, 4171, "kelly"],
  gellhorn: [2034, 3531, "pg"],
  belville: [3798, 3129, "leonard"],
  frogswater: [2562, 2712, "kelly"],
  "emerald-springs": [2656, 3320, "kelly"],
  "buckskin-swamp": [2772, 3738, "kelly"],
  "waning-sands": [4270, 2554, "leonard"],
  "vinewood-beach": [4554, 2646, "leonard"],
  "sabal-palms": [4064, 2550, "leonard"],
  "little-hardin-island": [4471, 1962, "leonard"],
  millport: [3808, 1823, "lummox"],
  "millport-basin": [4274, 1800, "lummox"],
  grayson: [2210, 1730, "lummox"],
  bonanza: [2779, 1126, "lummox"],
  moreau: [2978, 1310, "lummox"],
  belpoint: [1018, 4334, "kelly"],
  "big-pine": [2272, 4919, "mariana"],
  "bobcat-key": [1898, 5068, "mariana"],
  "west-vice-dale": [2630, 4230, "vicedale"],

  // Vice City districts
  downtown: [4036, 4226, "vc"],
  "little-cuba": [3828, 4210, "vc"],
  crosstown: [4028, 3921, "vc"],
  "la-perle": [3924, 3670, "vc"],
  stockyard: [4176, 3553, "vc"],
  "decor-district": [4192, 3425, "vc"],
  bayside: [4150, 3730, "vc"],
  rockridge: [3770, 3931, "vc"],
  balsero: [3383, 3947, "vc"],
  salton: [3588, 4272, "vc"],
  bluegrass: [3238, 4996, "vc"],
  tequesta: [3889, 4702, "vc"],
  "tequesta-retreat": [4207, 4680, "vc"],
  "port-vice-city": [4650, 4392, "vc"],
  "peacock-bay": [3838, 5050, "vc"],
  southside: [3604, 5130, "vc"],

  // Vice Beach and the bay
  "vice-beach": [4909, 3866, "vc"],
  "ocean-beach": [4964, 4128, "vc"],
  "washington-beach": [4958, 3515, "vc"],
  "rialto-islands": [4430, 3668, "vc"],
  "starfish-island": [4536, 4060, "vc"],
  "dalton-island": [4992, 4697, "vc"],
  "waxman-island": [4460, 4210, "vc"],
  "washington-island": [4791, 3423, "vc"],
  "penmarch-isle": [4611, 3496, "vc"],
  "oldby-island": [4828, 3610, "vc"],
  "casanova-island": [4540, 3730, "vc"],
  "catalan-island": [4316, 3782, "vc"],
  "vespucci-island": [4474, 3844, "vc"],
  "leaf-links": [4475, 3300, "vc"],
  "gloriana-key": [4600, 4938, "vc"],
  "catalan-key": [4206, 5074, "vc"],
  "catalan-bay": [4794, 4564, "vc"],

  // Islands, bays and water
  "shoeless-keys": [3492, 5990, "keys"],
  "corsair-key": [3880, 5835, "keys"],
  "abismo-key": [2600, 7046, "keys"],
  "maroon-key": [2606, 6792, "keys"],
  "permit-keys": [2102, 6663, "keys"],
  "goose-key": [1608, 6686, "keys"],
  "riquezas-keys": [1262, 6552, "keys"],
  "draper-island": [1422, 2374, "kelly"],
  "draper-bay": [1465, 2722, "kelly"],
  "wild-hog-point": [1422, 3077, "kelly"],
  "borrachero-sound": [1306, 3238, "kelly"],
  sandbars: [826, 3197, "kelly"],
  "crude-islands": [1120, 3455, "kelly"],
  "featherstone-islands": [2196, 1240, "lummox"],
  "zephyr-islands": [1466, 2016, "lummox"],
  "hyde-island": [3340, 913, "lummox"],
  "saint-attaway-islands": [3052, 1045, "lummox"],
  "frampton-islands": [3716, 1160, "lummox"],
  "okchiloha-bay": [2520, 1024, "lummox"],
  "partridge-bay": [3644, 928, "lummox"],
  "san-malo-bay": [1912, 1695, "lummox"],
  "lake-leonida": [3492, 2478, "leonard"],
  "tola-bay": [1991, 4967, "mariana"],
  "leonida-bay": [2200, 6008, "mariana"],
  "wetman-bay": [2629, 5940, "mariana"],
  "peregrine-bay": [3640, 5812, "vicedale"],
  "capri-sound": [1257, 4002, "kelly"],
  "tortoise-lake": [1800, 4110, "kelly"],
  "three-toe-lake": [2768, 4389, "vicedale"],
  "cottonmouth-lake": [2947, 6053, "gr"],
  "lake-tallaloko": [3640, 1618, "lummox"],
  "pelican-valley": [3013, 5783, "gr"],
  "pelican-river": [2710, 5519, "gr"],
  "nehrling-river": [2220, 4378, "kelly"],
  "moreau-river": [3280, 1150, "lummox"],
  "burial-creek": [2070, 3730, "kelly"],

  // Landmarks and venues named on the poster
  vcia: [3266, 4530, "vc"],
  "henry-j-edwards-airport": [2100, 5197, "mariana"],
  "wild-hog-airfield": [1536, 2972, "kelly"],
  "mile-zero-air-station": [1600, 6870, "keys"],
  "leonida-state-prison": [2326, 3636, "kelly"],
  "hamlet-correctional": [3181, 5309, "vicedale"],
  "sahara-arena": [4166, 4073, "vc"],
  "fleeca-field": [3670, 3851, "vc"],
  "courtland-park": [4128, 4959, "vc"],
  oceanarium: [4258, 4846, "vc"],
  "tisha-wocka": [3195, 3958, "vc"],
  "evergreen-mall": [4156, 2728, "leonard"],
  "allied-crystal": [3166, 2947, "amb"],
  "tuckers-citrus-farms": [2734, 3020, "kelly"],
  "howe-dairy": [2520, 2975, "kelly"],
  "red-apple-orchard": [2060, 2295, "kelly"],
  "ambrosia-rodeo": [3050, 2611, "amb"],
  "macalister-gold-mine": [2717, 1339, "lummox"],
  "breakwater-quarry": [2502, 4606, "mariana"],
  "manifest-canyon": [2255, 2330, "kelly"],
  "mount-hailes": [3836, 2160, "leonard"],
  "richard-barebone": [4130, 2096, "leonard"],
  "tallaloko-resort": [3483, 1453, "lummox"],
  "sahara-data-center": [2659, 4902, "mariana"],
  "th-power-station": [3635, 5618, "vicedale"],
  "paradise-rv-park": [2715, 5365, "gr"],
  cellerica: [3768, 3218, "leonard"],
  "thrillbilly-mud-club": [2773, 2480, "kelly"],
  "ambrosia-raceway-park": [3117, 2420, "amb"],
  "boone-speedway": [3162, 5513, "vicedale"],
  "gellhorn-raceway": [1733, 3438, "pg"],
};

/* ── Groups and categories ───────────────────────────── */
export const GROUPS = [
  { id: "places", title: "Places", section: "locations", order: 1 },
  { id: "sights", title: "Landmarks", section: "locations", order: 2 },
  { id: "services", title: "Services", section: "locations", order: 3 },
  { id: "properties", title: "Homes & Vehicles", section: "locations", order: 4 },
  { id: "activities", title: "Activities", section: "activities", order: 5 },
  { id: "stunts", title: "Stunts", section: "activities", order: 6 },
  { id: "robberies", title: "Robberies", section: "activities", order: 7 },
  { id: "characters", title: "Side Characters", section: "activities", order: 8 },
  { id: "gangs", title: "Gangs", section: "activities", order: 9 },
  { id: "collectibles", title: "Collectibles", section: "collectibles", order: 10 },
  { id: "secrets", title: "Secrets & Easter Eggs", section: "collectibles", order: 11 },
];

/*
 * [id, title, group, icon, color, visibleByDefault, trackable, info, counts]
 *   counts: { total, needed } = how many the game has and how many 100% completion asks for,
 *   from the post-launch guides in docs/leonida-locations-research.md (check against the in-game
 *   Progress menu). Not the number of pins: a category can have a total long before its pins are placed.
 *   Categories with no pins yet are imported into WordPress but hidden on the public map.
 */
export const CATEGORIES = [
  ["towns", "Towns", "places", "building", "#00e5ff", true, false],
  ["vice-city-districts", "Vice City Districts", "places", "building", "#ff2d95", true, false],
  ["vice-beach", "Vice Beach & Bay Islands", "places", "beach", "#ffe14d", true, false],
  ["islands-water", "Islands, Keys & Water", "places", "water", "#38bdf8", false, false],

  ["airports", "Airports & Airfields", "sights", "airport", "#a855f7", true, false],
  ["landmarks", "Notable Places", "sights", "landmark", "#00e5ff", true, false],
  ["sports-venues", "Stadiums & Arenas", "sights", "trophy", "#ff7849", true, false],
  ["parks-nature", "Parks & Nature", "sights", "mountain", "#39ff88", false, false],
  ["industrial", "Industry & Farms", "sights", "wrench", "#94a3b8", false, false],

  ["pay-n-spray", "Pay 'n' Spray", "services", "car", "#ff2d95", false, false, "Repair, respray, and register a stolen car so it's yours to keep.", { total: 19 }],
  ["gun-stores", "Gun Stores", "services", "weapon", "#ff4d4d", false, false, "Four tiers: standard, expanded, hunting and limited stock.", { total: 24 }],
  ["mod-shops", "Mod Shops", "services", "wrench", "#ffe14d", false, false, "Each shop specialises in one kind of vehicle. Two are Ultimate Edition only.", { total: 14 }],
  ["clothing-stores", "Clothing Stores", "services", "clothing", "#f472b6", false, false, "From thrift and streetwear to formal and swimwear.", { total: 67 }],
  ["salons", "Barbers & Salons", "services", "salon", "#22d3ee", false, false, "Barber, unisex and beauty salons.", { total: 18 }],
  ["tattoo-parlors", "Tattoo Parlors", "services", "tattoo", "#e879f9", false, false, "Each parlor has its own style.", { total: 11 }],
  ["fences", "Fences", "services", "money", "#f59e0b", false, false, "Where to sell stolen goods. Each fence opens in a later chapter.", { total: 4 }],
  ["nightlife", "Clubs & Bars", "services", "club", "#c084fc", false, false],
  ["story-businesses", "Story Businesses", "services", "store", "#ff7849", false, false],

  ["safehouses", "Safehouses", "properties", "house", "#00e5ff", true, false, "Unlocked by the story; homes can't be bought.", { total: 5 }],
  ["garages", "Garages", "properties", "garage", "#38bdf8", false, false, "Bought in the phone's real-estate app, or earned through missions.", { total: 18 }],
  ["unique-vehicles", "Unique Vehicles", "properties", "car", "#ffe14d", false, false],
  ["impounds", "Impounds", "properties", "lock", "#94a3b8", false, false],

  ["races", "Races", "activities", "race", "#00e5ff", true, true, "Seven venues, from Gellhorn International Raceway to the Hit 'N Run street races.", { total: 40, needed: 30 }],
  ["drone-trials", "Drone Time Trials", "activities", "drone", "#a3e635", false, true, "14 launch spots with three trials each.", { total: 42, needed: 42 }],
  ["basketball-hoops", "Basketball Hoops", "activities", "hoop", "#ff7849", false, true, undefined, { total: 100, needed: 90 }],
  ["pool-tables", "Pool Opponents", "activities", "arcade", "#38bdf8", false, true, undefined, { total: 7, needed: 5 }],
  ["golf", "Golf & Mini Golf", "activities", "flag", "#39ff88", false, false, "Two full courses and three mini-golf courses.", { total: 5 }],
  ["shooting-ranges", "Shooting Ranges", "activities", "target", "#ff4d4d", false, false, undefined, { total: 2 }],
  ["hunting", "Hunting", "activities", "target", "#f59e0b", false, false, "Jason only, through Bret Vogel from Chapter 2."],
  ["meditation", "Meditation Spots", "activities", "sparkle", "#c084fc", false, true, "18 sessions at 10 spots; 100% needs 15 sessions.", { total: 18, needed: 15 }],
  ["water-activities", "Fishing & Diving", "activities", "boat", "#38bdf8", false, false],

  ["stunt-jumps", "Stunt Jumps", "stunts", "jump", "#ffe14d", false, true, "Stunts of all four kinds count toward 300 of 397 for 100%.", { total: 130 }],
  ["under-the-bridge", "Under the Bridge", "stunts", "plane", "#38bdf8", false, true, "Fly a plane under the bridge.", { total: 202 }],
  ["knife-flights", "Knife Flights", "stunts", "plane", "#ff4d4d", false, true, "Fly sideways through a narrow gap.", { total: 40 }],
  ["base-jumps", "BASE Jumps", "stunts", "parachute", "#a855f7", false, true, "Mostly from Vice City rooftops.", { total: 25 }],

  ["stick-ups", "Stick-ups", "robberies", "robbery", "#f59e0b", false, true, "Rob the till at local stores.", { total: 91, needed: 50 }],
  ["smash-n-grab", "Smash 'n' Grab", "robberies", "treasure", "#e879f9", false, true, "Jewelry stores and pawn shops.", { total: 35, needed: 34 }],
  ["payday-loans", "Payday Loans", "robberies", "money", "#a3e635", false, true, undefined, { total: 7, needed: 7 }],
  ["banks", "Banks", "robberies", "bank", "#39ff88", false, true, "14 small branches and 8 with vaults; vaults open late in Chapter 4.", { total: 22, needed: 22 }],

  ["strangers-freaks", "Strangers & Freaks", "characters", "star", "#ff2d95", false, false, "Side-mission contacts. Chapter and character locks are in each description.", { total: 24 }],

  ["gang-kingfishers", "Kingfishers", "gangs", "gang", "#38bdf8", false, true, "Raid hideouts: 39 gang operations across all groups, all needed for 100%."],
  ["gang-kolt", "Kolt & Associates", "gangs", "gang", "#f59e0b", false, true],
  ["gang-m7", "M7", "gangs", "gang", "#ff4d4d", false, true],
  ["gang-la-polilla-negra", "La Polilla Negra", "gangs", "gang", "#a855f7", false, true],
  ["gang-final-chapter", "Final Chapter MC", "gangs", "gang", "#94a3b8", false, true],
  ["gang-san4san", "San4San", "gangs", "gang", "#39ff88", false, true],
  ["gang-ptt-youngins", "PTT Youngin$", "gangs", "gang", "#ff2d95", false, true],
  ["gang-guardia", "Guardia Brothers", "gangs", "gang", "#ffe14d", false, true],

  ["collectible-cards", "Collectible Cards", "collectibles", "cards", "#ff2d95", false, true, "About 480 cards in 18 sets (guides count 480–484). 100% needs 15 complete sets; sold cards still count.", { total: 480 }],
  ["kentons-treasures", "Kenton's Treasures", "collectibles", "treasure", "#ffe14d", false, true, "Sunken Spanish wrecks off Key Lento. Guides count 7 or 8 sets."],
  ["underwater-discoveries", "Underwater Discoveries", "collectibles", "anchor", "#38bdf8", false, true, undefined, { total: 33 }],
  ["burg-facilities", "BURG Research Facilities", "collectibles", "collectible", "#39ff88", false, true, "Underwater facilities marked by a yellow buoy; each holds meteorite chunks.", { total: 5 }],
  ["magazines", "Magazines & Books", "collectibles", "book", "#c084fc", false, true, "Guides count 27 to 34. Some unlock tattoos."],
  ["waink-scans", "WAiNK Scans", "collectibles", "scan", "#00e5ff", false, true, "Curiosities, landmarks, sculptures and street art scanned with the phone. The trophy needs 100."],
  ["easter-eggs", "Easter Eggs", "secrets", "sparkle", "#c084fc", false, true],
  ["mysteries", "Mysteries", "secrets", "danger", "#ff4d4d", false, true],
];

/* ── Places ──────────────────────────────────────────
 * [title, category, anchor, status, opts]
 *   status: "confirmed" | "likely" | "rumor"
 *   opts: { desc, approx, credit, photo, tip, spoiler, at: [dx, dy] poster-pixel nudge }
 */
const POSTER = "Official Leonida map poster";
const P = (title, cat, anchor, status, opts = {}) => ({ title, cat, anchor, status, ...opts });
const gw = (page) => `https://gta.wiki/w/${page}`;

export const PLACES = [
  /* Towns */
  P("Hamlet", "towns", "hamlet", "confirmed", { desc: "Farm town on Route 35 south-west of Vice City and the gateway to the Keys and Grassrivers. Its water tower is the giveaway.", credit: POSTER, photo: gw("Hamlet"), tip: "The water tower and main street at sunset" }),
  P("Key Lento", "towns", "key-lento", "confirmed", { desc: "First island of the Keys on Route 1A. Jason's home and where the story starts.", credit: POSTER, photo: gw("Key_Lento"), tip: "Main road through town with the stilt houses, in the morning" }),
  P("Southwind", "towns", "southwind", "confirmed", { desc: "Small town at the far south-west end of the Keys, next to Mile Zero Air Station.", credit: POSTER, tip: "The seaplane at the dock with the base behind" }),
  P("Watson Bay", "towns", "watson-bay", "confirmed", { desc: "Fishing town on the south-west mainland, north-west of Grassrivers. La Polilla Negra territory.", credit: POSTER, photo: gw("Watson_Bay"), tip: "Fishing docks at dawn" }),
  P("Capri", "towns", "capri", "confirmed", { desc: "Upscale Gulf-coast town south of Port Gellhorn at the I-404 / US 183 junction.", credit: POSTER, photo: gw("Capri"), tip: "The welcome sign and the Gulf pier at sunset" }),
  P("Gellhorn", "towns", "gellhorn", "confirmed", { desc: "Inland town next to Port Gellhorn on the Gulf side of Kelly County.", credit: POSTER }),
  P("Belville", "towns", "belville", "confirmed", { desc: "Lakeside town on Lake Leonida's eastern shore. Andy's Cellerica questline starts here.", credit: POSTER, photo: gw("Belville"), tip: "The Canal Street building facade" }),
  P("Frogswater", "towns", "frogswater", "confirmed", { desc: "Interior settlement west of Lake Leonida, home to the Dino Golf Challenge mini-golf course.", credit: POSTER }),
  P("Emerald Springs", "towns", "emerald-springs", "confirmed", { desc: "Natural springs in central Kelly County, south of Frogswater.", credit: POSTER, photo: gw("Emerald_Springs"), tip: "The spring pool from the lookout tower" }),
  P("Buckskin Swamp", "towns", "buckskin-swamp", "confirmed", { desc: "Swamp settlement with an airboat village, a closed casino and King Gator Adventure Golf.", credit: POSTER, photo: gw("Buckskin_Swamp"), tip: "The airboat ride dock" }),
  P("Waning Sands", "towns", "waning-sands", "confirmed", { desc: "North-east coastal resort town in Leonard County, with Evergreen Mall and the services hub for the north coast.", credit: POSTER, photo: gw("Waning_Sands"), tip: "Mall front plus the coastal condos" }),
  P("Vinewood Beach", "towns", "vinewood-beach", "confirmed", { desc: "Beach town on the north-east coast with a meditation spot on the sand.", credit: POSTER, photo: gw("Vinewood_Beach") }),
  P("Sabal Palms", "towns", "sabal-palms", "confirmed", { desc: "Small community west of Waning Sands.", credit: POSTER }),
  P("Millport", "towns", "millport", "confirmed", { desc: "Northern railway town with the Millport train station and Jacob's Tavern. County is disputed between Lummox and Leonard, so check the in-game map.", credit: POSTER, photo: gw("Millport"), tip: "The train station with a train in" }),
  P("Grayson", "towns", "grayson", "confirmed", { desc: "Northern town in Lummox County and the services hub for the north-west.", credit: POSTER, photo: gw("Grayson") }),
  P("Bonanza", "towns", "bonanza", "confirmed", { desc: "Remote far-north settlement near Okchiloha Bay; a hunting target-deck zone.", credit: POSTER, photo: gw("Bonanza") }),
  P("Moreau", "towns", "moreau", "confirmed", { desc: "Far-north town on the Moreau River.", credit: POSTER, photo: gw("Moreau") }),
  P("Belpoint", "towns", "belpoint", "confirmed", { desc: "Gulf-coast point west of Capri. A legendary panther roams Belpoint Island.", credit: POSTER }),

  /* Vice City districts */
  P("Downtown", "vice-city-districts", "downtown", "confirmed", { desc: "Glass-tower core of Vice City with elevated roads, NINE1NINE and the richest bank vaults.", credit: POSTER, photo: gw("Downtown_Vice_City"), tip: "Looking up at the towers from an elevated road at blue hour" }),
  P("Little Cuba", "vice-city-districts", "little-cuba", "confirmed", { desc: "Cuban neighbourhood just west of Downtown with bakeries, murals and Guardia Brothers turf.", credit: POSTER, photo: gw("Little_Cuba"), tip: "Bakery and cafe fronts in the morning" }),
  P("Crosstown", "vice-city-districts", "crosstown", "confirmed", { desc: "Dense district between Downtown and La Perle. Jack of Hearts sits in its north.", credit: POSTER, photo: gw("Crosstown"), tip: "A night street-takeover at a big intersection" }),
  P("La Perle", "vice-city-districts", "la-perle", "confirmed", { desc: "North Vice City neighbourhood of murals and corner stores; San4San turf and Tyrone's base.", credit: POSTER, photo: gw("La_Perle"), tip: "Murals and corner stores in daylight" }),
  P("Stockyard", "vice-city-districts", "stockyard", "confirmed", { desc: "North-side district known for donks and custom-car culture, home of Stockyard Speedshop.", credit: POSTER, photo: gw("Stockyard"), tip: "Low-angle shot of a parked donk" }),
  P("Decor District", "vice-city-districts", "decor-district", "confirmed", { desc: "Designer shopping streets and street art on the north side. Some sources call it Vice Decor District.", credit: POSTER, photo: gw("Vice_Decor_District") }),
  P("Bayside", "vice-city-districts", "bayside", "confirmed", { desc: "Waterfront district beside La Perle with the Chapter 3 safehouse on Catalan Boulevard.", credit: POSTER, photo: gw("Bayside") }),
  P("Rockridge", "vice-city-districts", "rockridge", "confirmed", { desc: "Residential mainland district of palm-lined streets.", credit: POSTER, photo: gw("Rockridge") }),
  P("Balsero", "vice-city-districts", "balsero", "confirmed", { desc: "Western district with a lake, an aggregates plant and the shuttered Merlin's Palace casino.", credit: POSTER, photo: gw("Balsero") }),
  P("Salton", "vice-city-districts", "salton", "confirmed", { desc: "Mainland district where three Hit 'N Run street races start.", credit: POSTER, tip: "A main road plus a district sign" }),
  P("Bluegrass", "vice-city-districts", "bluegrass", "confirmed", { desc: "South-western Vice City district.", credit: POSTER }),
  P("Tequesta", "vice-city-districts", "tequesta", "confirmed", { desc: "District along the elevated Metro line.", credit: POSTER, photo: gw("Tequesta"), tip: "Metro track with a train passing, shot from below" }),
  P("Tequesta Retreat", "vice-city-districts", "tequesta-retreat", "confirmed", { desc: "Island of towers off Downtown, reached by the Tequesta Key Bridge. The final safehouse is here.", credit: POSTER, photo: gw("Tequesta_Retreat"), tip: "The island towers from the bridge" }),
  P("Port Vice City", "vice-city-districts", "port-vice-city", "confirmed", { desc: "Harbour island and cruise-ship terminals, linked by the port tunnel.", credit: POSTER, photo: gw("Port_Vice_City"), tip: "A docked cruise ship from the I-397 bridge" }),
  P("Peacock Bay", "vice-city-districts", "peacock-bay", "confirmed", { desc: "Leafy bayside district south of Downtown with a sailing-club marina.", credit: POSTER, photo: gw("Peacock_Bay"), tip: "Marina masts with towers behind" }),
  P("Southside", "vice-city-districts", "southside", "confirmed", { desc: "Southern district and PTT Youngin$ territory.", credit: POSTER, photo: gw("Southside") }),

  /* Vice Beach and bay islands */
  P("Ocean Beach", "vice-beach", "ocean-beach", "confirmed", { desc: "Pastel art-deco strip at the south of Vice Beach and the busiest service district in the state.", credit: POSTER, photo: gw("Ocean_Beach"), tip: "Pastel hotels on Shore Drive at dusk with the neon on" }),
  P("Washington Beach", "vice-beach", "washington-beach", "confirmed", { desc: "Northern Vice Beach with the Vice Museum of Art.", credit: POSTER, photo: gw("Washington_Beach") }),
  P("Rialto Islands", "vice-beach", "rialto-islands", "confirmed", { desc: "Island chain across the bay carrying the Rialto Causeway and Rivo Bridge.", credit: POSTER, photo: gw("Rialto_Islands"), tip: "Sunset drive across the causeway with the skyline behind" }),
  P("Starfish Island", "vice-beach", "starfish-island", "confirmed", { desc: "Mansion island in the bay, returning from the 2002 game.", credit: POSTER, photo: gw("Starfish_Island"), tip: "Aerial of the mansions from a helicopter" }),
  P("Dalton Island", "vice-beach", "dalton-island", "confirmed", { desc: "Private island with the exclusive Dalton Island Club and marina.", credit: POSTER, tip: "The club marina from a boat" }),
  P("Waxman Island", "vice-beach", "waxman-island", "confirmed", { desc: "Island between Downtown and Vice Beach with seaplanes, marinas and a Pay 'n' Spray. Spelling differs between sources (Waxman / Maxman).", credit: POSTER, photo: gw("Waxman_Island") }),
  P("Washington Island", "vice-beach", "washington-island", "confirmed", { desc: "Small bay island off Washington Beach.", credit: POSTER }),
  P("Penmarch Isle", "vice-beach", "penmarch-isle", "confirmed", { desc: "Small residential island in the northern bay.", credit: POSTER }),
  P("Casanova Island", "vice-beach", "casanova-island", "confirmed", { desc: "One of the smaller bay islands, next to the Rialto chain.", credit: POSTER }),
  P("Vespucci Island", "vice-beach", "vespucci-island", "confirmed", { desc: "Bay island of waterfront villas.", credit: POSTER }),
  P("Leaf Links", "vice-beach", "leaf-links", "confirmed", { desc: "Golf island in the northern bay. A legendary alligator lives here.", credit: POSTER, photo: gw("Leaf_Links"), tip: "A fairway with the bay behind" }),
  P("Gloriana Key", "vice-beach", "gloriana-key", "confirmed", { desc: "Island south-east of the city with the ruined marine stadium and two street-race starts.", credit: POSTER, photo: gw("Gloriana_Key"), tip: "The marine stadium ruins from the water" }),
  P("Catalan Key", "vice-beach", "catalan-key", "confirmed", { desc: "Southern barrier island with a lighthouse at its tip.", credit: POSTER, photo: gw("Catalan_Key"), tip: "The lighthouse at sunrise" }),

  /* Islands, Keys and water */
  P("Lake Leonida", "islands-water", "lake-leonida", "confirmed", { desc: "The huge lake in the middle of the state.", credit: POSTER, photo: gw("Lake_Leonida"), tip: "Lake horizon from the levee at sunset" }),
  P("Shoeless Keys", "islands-water", "shoeless-keys", "confirmed", { desc: "Island group at the start of the Keys chain.", credit: POSTER }),
  P("Corsair Key", "islands-water", "corsair-key", "confirmed", { desc: "Key at the north-east end of the chain.", credit: POSTER }),
  P("Abismo Key", "islands-water", "abismo-key", "confirmed", { desc: "Southern key ringed by reef and wrecks. A dive spot for Kenton's treasures.", credit: POSTER, photo: gw("Abismo_Key"), tip: "Reef water from a boat" }),
  P("Maroon Key", "islands-water", "maroon-key", "confirmed", { desc: "Key in the western half of the chain.", credit: POSTER, photo: gw("Maroon_Key") }),
  P("Permit Keys", "islands-water", "permit-keys", "confirmed", { desc: "Island group west of Maroon Key.", credit: POSTER }),
  P("Goose Key", "islands-water", "goose-key", "confirmed", { desc: "Key that holds Mile Zero Air Station.", credit: POSTER, photo: gw("Goose_Key"), tip: "Aerial of the base runway" }),
  P("Riquezas Keys", "islands-water", "riquezas-keys", "confirmed", { desc: "The last, most remote keys in the far south-west.", credit: POSTER }),
  P("Draper Island", "islands-water", "draper-island", "confirmed", { desc: "Gulf island with a container port near Port Gellhorn.", credit: POSTER, photo: gw("Draper_Island"), tip: "Cranes at dusk from the bay" }),
  P("Wild Hog Point", "islands-water", "wild-hog-point", "confirmed", { desc: "Mangrove point on the Gulf coast north-west of Port Gellhorn.", credit: POSTER, photo: gw("Wild_Hog_Point") }),
  P("Crude Islands", "islands-water", "crude-islands", "confirmed", { desc: "Low Gulf islands west of Gellhorn.", credit: POSTER, photo: gw("Crude_Islands") }),
  P("Featherstone Islands", "islands-water", "featherstone-islands", "confirmed", { desc: "Offshore island group in the far north-west.", credit: POSTER }),
  P("Zephyr Islands", "islands-water", "zephyr-islands", "confirmed", { desc: "Island group off the north-west coast.", credit: POSTER }),
  P("Saint Attaway Islands", "islands-water", "saint-attaway-islands", "confirmed", { desc: "Island group off the northern coast.", credit: POSTER }),
  P("Frampton Islands", "islands-water", "frampton-islands", "confirmed", { desc: "Island group off the north-east coast.", credit: POSTER }),
  P("Tortoise Lake", "islands-water", "tortoise-lake", "confirmed", { desc: "Lake east of Capri.", credit: POSTER, photo: gw("Tortoise_Lake") }),
  P("Three Toe Lake", "islands-water", "three-toe-lake", "confirmed", { desc: "Lake west of the airport, near the VICE CITY sign.", credit: POSTER }),
  P("Cottonmouth Lake", "islands-water", "cottonmouth-lake", "confirmed", { desc: "Grassrivers lake where Kirk hunts Mr. Mangrove.", credit: POSTER }),
  P("Lake Tallaloko", "islands-water", "lake-tallaloko", "confirmed", { desc: "Northern lake with a lakeside resort.", credit: POSTER }),

  /* Airports */
  P("Vice City International Airport", "airports", "vcia", "confirmed", { desc: "VCIA, on the west side of Vice City. Stealing a plane here earns the \"Catch Me if You Can\" trophy, but expect a heavy police response.", credit: POSTER, photo: "https://www.youtube.com/watch?v=rz1B4B2yBZY&t=39s", tip: "A jet on approach over the runway lights at dusk" }),
  P("Mile Zero Air Station", "airports", "mile-zero-air-station", "confirmed", { desc: "Military base on Goose Key at the far end of the Keys. Restricted: entering brings an instant wanted level.", credit: POSTER, photo: gw("Mile_Zero_Air_Station"), tip: "The gate sign from outside the fence" }),
  P("Henry J Edwards Airport", "airports", "henry-j-edwards-airport", "confirmed", { desc: "Small regional airport on the southern mainland.", credit: POSTER, photo: gw("Henry_J_Edwards_Airport"), tip: "Small-plane apron" }),
  P("Wild Hog Airfield", "airports", "wild-hog-airfield", "confirmed", { desc: "Grass airstrip on the Gulf coast and one of Pilot Pete's drop points.", credit: POSTER, photo: gw("Wild_Hog_Airfield"), tip: "A small plane on the grass strip" }),

  /* Landmarks */
  P("Leonida State Prison", "landmarks", "leonida-state-prison", "confirmed", { desc: "State prison complex in Kelly County.", credit: POSTER, photo: gw("Leonida_State_Prison") }),
  P("Hamlet Correctional Institution", "landmarks", "hamlet-correctional", "confirmed", { desc: "Prison outside Hamlet. Some sources treat it as the Leonida Penitentiary from the trailers.", credit: POSTER, photo: gw("Hamlet_Correctional_Facility"), tip: "Gate and watchtower from the car park, overcast" }),
  P("Tisha-Wocka Flea Market", "landmarks", "tisha-wocka", "confirmed", { desc: "Domed flea market on Vice City's western edge.", credit: POSTER, tip: "Domed buildings and stalls in daylight" }),
  P("Vice City Oceanarium", "landmarks", "oceanarium", "confirmed", { desc: "Marine park on the southern waterfront.", credit: POSTER, photo: gw("Vice_City_Oceanarium") }),
  P("Evergreen Mall", "landmarks", "evergreen-mall", "confirmed", { desc: "The big mall of Waning Sands.", credit: POSTER, photo: gw("Evergreen_Mall"), tip: "Entrance and car park at night" }),
  P("Ocean View Hotel", "landmarks", "ocean-beach", "confirmed", { approx: true, at: [40, 60], desc: "Ocean Beach hotel with a rooftop bar; ordering its cocktail is a trophy.", credit: "Trophy list", photo: gw("Ocean_View_Hotel"), tip: "Pool bar and sign at night" }),
  P("Vice Museum of Art", "landmarks", "washington-beach", "likely", { approx: true, desc: "Art museum in Washington Beach.", credit: "gta.wiki", photo: gw("Vice_Museum_of_Art") }),
  P("Dock Ring Ferris Wheel", "landmarks", "downtown", "likely", { approx: true, at: [120, -40], desc: "Ferris wheel and Shoreline Market on Downtown's bayfront.", credit: "gta.wiki", photo: gw("Dock_Ring"), tip: "The lit wheel from the marina at night" }),

  /* Sports venues */
  P("Sahara Arena", "sports-venues", "sahara-arena", "confirmed", { desc: "Downtown arena beside I-404, home of the Vice City Narcos.", credit: POSTER, photo: gw("Sahara_Arena"), tip: "Exterior lit at night from the highway" }),
  P("Fleeca Field", "sports-venues", "fleeca-field", "confirmed", { desc: "Baseball stadium on the Little Cuba / Rockridge border.", credit: POSTER, photo: gw("Fleeca_Field"), tip: "Aerial of the stadium roof and plaza" }),
  P("Courtland Park", "sports-venues", "courtland-park", "confirmed", { desc: "Stadium park near Catalan Key.", credit: POSTER }),

  /* Parks and nature */
  P("Mount Kalaga National Park", "parks-nature", "mount-kalaga", "confirmed", { at: [0, 80], desc: "Northern wilderness of forests, rivers and the state's highest ground. Hunting and the final meditation spot are here.", credit: POSTER, photo: gw("Mount_Kalaga_National_Park"), tip: "A kayak under the railway bridge in morning mist" }),
  P("Richard Barebone State Park", "parks-nature", "richard-barebone", "confirmed", { desc: "Coastal state park on the north-east shore. One stunt jump is here.", credit: POSTER, tip: "A beach-trail shot" }),
  P("Manifest Canyon", "parks-nature", "manifest-canyon", "confirmed", { desc: "Canyon in northern Kelly County with the mysterious Monument of Leonidan Supremacy.", credit: POSTER, tip: "Canyon road from above" }),
  P("Pelican Valley", "parks-nature", "pelican-valley", "confirmed", { desc: "Mariana wetlands: a hunting zone and the site of Kirk's tree effigies.", credit: POSTER, photo: gw("Pelican_Valley"), tip: "A storm rolling over the wetlands" }),
  P("Paradise RV Park", "parks-nature", "paradise-rv-park", "confirmed", { desc: "RV park on the edge of Grassrivers.", credit: POSTER }),
  P("Tallaloko Lakeside Resort", "parks-nature", "tallaloko-resort", "confirmed", { desc: "Lakeside resort on Lake Tallaloko in Lummox County.", credit: POSTER }),

  /* Industry and farms */
  P("Allied Crystal Sugar Refinery", "industrial", "allied-crystal", "confirmed", { desc: "Ambrosia's sugar refinery; the company is a powerful faction in the story.", credit: POSTER, photo: gw("Allied_Crystal_Sugar_Refinery"), tip: "Refinery lit at night across the cane fields" }),
  P("MacAlister Gold Mine", "industrial", "macalister-gold-mine", "confirmed", { desc: "Old mine in the far north.", credit: POSTER }),
  P("Breakwater Quarry", "industrial", "breakwater-quarry", "confirmed", { desc: "Quarry west of Vice City in Mariana County.", credit: POSTER }),
  P("Sahara Network Data Center", "industrial", "sahara-data-center", "confirmed", { desc: "Data centre on the southern mainland.", credit: POSTER }),
  P("T.H. Power Station", "industrial", "th-power-station", "confirmed", { desc: "Power station by Peregrine Bay, south of Vice City.", credit: POSTER }),
  P("Tucker's Citrus Farms", "industrial", "tuckers-citrus-farms", "confirmed", { desc: "Citrus groves in central Kelly County.", credit: POSTER, photo: gw("Tucker%27s_Citrus_Farms"), tip: "Grove rows at golden hour" }),
  P("Howe Dairy", "industrial", "howe-dairy", "confirmed", { desc: "Dairy farm west of Tucker's Citrus Farms.", credit: POSTER }),
  P("Father Scrumpy's Red Apple Orchard", "industrial", "red-apple-orchard", "confirmed", { desc: "Orchard in north Kelly County.", credit: POSTER }),
  P("Ambrosia Rodeo Association", "industrial", "ambrosia-rodeo", "confirmed", { desc: "Rodeo grounds north of Ambrosia.", credit: POSTER }),

  /* Pay 'n' Spray: 19, town-level */
  ...[
    ["hamlet", "Hamlet"], ["salton", "Salton"], ["west-vice-dale", "West Vice-Dale"], ["downtown", "Downtown"],
    ["balsero", "Balsero"], ["la-perle", "La Perle"], ["stockyard", "Stockyard"], ["waxman-island", "Waxman Island"],
    ["ocean-beach", "Ocean Beach"], ["washington-beach", "Washington Beach"], ["southwind", "Southwind"],
    ["key-lento", "Key Lento"], ["watson-bay", "Watson Bay"], ["grassrivers", "Grassrivers"], ["port-gellhorn", "Port Gellhorn"],
    ["ambrosia", "Ambrosia"], ["grayson", "Grayson"], ["millport", "Millport"], ["waning-sands", "Waning Sands"],
  ].map(([a, name]) => P(`Pay 'n' Spray ${name}`, "pay-n-spray", a, "confirmed", { approx: true, desc: `Pay 'n' Spray in ${name}: repair, respray, register or sell a car.`, credit: "games.gg, MetaForge" })),

  /* Banks: 22 */
  ...[
    ["key-lento", "Key Lento branch", "small"], ["watson-bay", "Watson Bay branch", "small"], ["watson-bay", "Gibson Brothers bank", "small"],
    ["peacock-bay", "Peacock Bay branch", "small"], ["peacock-bay", "Peacock Bay branch (2)", "small"], ["downtown", "Downtown branch", "small"],
    ["rockridge", "Rockridge branch", "small"], ["bayside", "Bayside branch", "small"], ["washington-beach", "Washington Beach branch", "small"],
    ["ocean-beach", "Ocean Beach branch", "small"], ["ocean-beach", "Ocean Beach branch (2)", "small"], ["ocean-beach", "Ocean Beach branch (3)", "small"],
    ["waning-sands", "Druthers State bank", "small"], ["ambrosia", "Ambrosia branch", "small"],
    ["vcia", "Airport vault bank", "vault"], ["tequesta", "Tequesta vault bank", "vault"], ["downtown", "Lombank Downtown (vault)", "vault"],
    ["downtown", "Downtown vault bank", "vault"], ["ocean-beach", "Lombank Ocean Beach (vault)", "vault"], ["ocean-beach", "Ocean Beach vault bank (2)", "vault"],
    ["ocean-beach", "Ocean Beach vault bank (3)", "vault"], ["ocean-beach", "Ocean Beach vault bank (4)", "vault"],
  ].map(([a, name, kind]) =>
    P(name, "banks", a, "confirmed", {
      approx: true,
      desc: kind === "vault" ? "Large bank with a vault. Vault jobs open late in Chapter 4 and pay the most." : "Small branch you can rob for a quick payout.",
      credit: "games.gg, Sixthstar",
    }),
  ),

  /* Gun stores (only those with a known town) */
  P("Phil's Ammu-Nation", "gun-stores", "vice-city", "likely", { approx: true, desc: "The only gun store carrying the Ammu-Nation name. Exact district not confirmed.", credit: "PowerPyx, gta.wiki", photo: gw("Phil%27s_Ammu-Nation"), tip: "Store exterior with the sign" }),
  P("Port Gellhorn Pawn & Gun", "gun-stores", "port-gellhorn", "confirmed", { approx: true, desc: "Pawn shop and gun store in Port Gellhorn.", credit: "PowerPyx" }),
  P("Gellhorn Outfitters", "gun-stores", "gellhorn", "confirmed", { approx: true, desc: "Gun store in the Gellhorn area of Kelly County.", credit: "PowerPyx" }),
  P("Tequesta Guns & Ammo", "gun-stores", "tequesta", "confirmed", { approx: true, desc: "Gun store in Tequesta.", credit: "PowerPyx" }),
  P("Hamlet Traders", "gun-stores", "hamlet", "confirmed", { approx: true, desc: "Gun store in Hamlet.", credit: "PowerPyx" }),
  P("Pawn & Gun Crosstown", "gun-stores", "crosstown", "confirmed", { approx: true, desc: "Pawn and gun store in Crosstown.", credit: "PowerPyx" }),

  /* Mod shops */
  P("Stockyard Speedshop", "mod-shops", "stockyard", "confirmed", { approx: true, desc: "Stockyard mod shop for donks and muscle builds.", credit: "PowerPyx" }),
  P("One-Eyed Willie's", "mod-shops", "lake-leonida", "confirmed", { approx: true, desc: "Off-road mod shop on Lake Leonida (Ultimate Edition).", credit: "PowerPyx, Shacknews", photo: gw("One-Eyed_Willie%27s"), tip: "Shop front with buggies" }),
  P("Capri Classic", "mod-shops", "capri", "confirmed", { approx: true, desc: "Classic-car mod shop in Capri.", credit: "PowerPyx" }),

  /* Payday loans */
  P("Payday Loans Little Cuba", "payday-loans", "little-cuba", "confirmed", { approx: true, desc: "The best-paying of the seven payday-loan robberies.", credit: "GTABase" }),
  P("Payday Loans Hamlet", "payday-loans", "hamlet", "confirmed", { approx: true, desc: "One of three payday-loan stores around Hamlet.", credit: "GTABase" }),
  P("Payday Loans Port Gellhorn", "payday-loans", "port-gellhorn", "confirmed", { approx: true, desc: "The only payday-loan store outside Vice-Dale County.", credit: "GTABase" }),

  /* Fences */
  P("Brian & Donnie (fence)", "fences", "key-lento", "confirmed", { approx: true, desc: "Chapter 1 fence in Key Lento.", credit: "Sixthstar" }),
  P("Dunk's Trailer (fence)", "fences", "port-gellhorn", "confirmed", { approx: true, desc: "Chapter 2 fence in Port Gellhorn.", credit: "Sixthstar" }),
  P("Tyrone (fence)", "fences", "la-perle", "confirmed", { approx: true, desc: "Chapter 3 fence in La Perle; pays best for narcotics.", credit: "Sixthstar" }),
  P("Yasmani (fence)", "fences", "little-cuba", "confirmed", { approx: true, desc: "Chapter 3 fence in Little Cuba; pays best for jewellery and marked bills.", credit: "Sixthstar" }),

  /* Nightlife */
  P("Delights Cabaret", "nightlife", "port-gellhorn", "confirmed", { approx: true, desc: "Port Gellhorn club from Chapter 1, with pool tables.", credit: "OutputLag, gtaboom", photo: gw("Delights") }),
  P("NINE1NINE", "nightlife", "downtown", "confirmed", { approx: true, at: [0, -70], desc: "Club in north Downtown, open from Chapter 1.", credit: "gtaboom", photo: gw("NINE1NINE") }),
  P("The Vault", "nightlife", "downtown", "confirmed", { approx: true, at: [40, -70], desc: "Nightclub next to NINE1NINE. Scan the red poster inside to unlock its radio station.", credit: "Red Bull, Lootmapped", photo: gw("The_Vault") }),
  P("Jack of Hearts", "nightlife", "crosstown", "confirmed", { approx: true, at: [0, -60], desc: "Boobie Ike's club in northern Crosstown, from Chapter 3.", credit: "OutputLag", photo: gw("Jack_of_Hearts") }),
  P("The Rusty Anchor", "nightlife", "key-lento", "likely", { approx: true, desc: "Bar in the Keys seen in the trailers.", credit: "gta.wiki", photo: gw("The_Rusty_Anchor"), tip: "Bar deck at sunset with string lights" }),
  P("The Thirsty Wolf", "nightlife", "ambrosia", "likely", { approx: true, desc: "Biker bar in Ambrosia.", credit: "gta.wiki", photo: gw("The_Thirsty_Wolf"), tip: "Exterior with choppers lined up" }),

  /* Story businesses */
  P("Brian's Boat Works & Marina", "story-businesses", "key-lento", "confirmed", { approx: true, desc: "Brian Heder's marina in Key Lento.", credit: "gta.wiki", photo: gw("Brian%27s_Boat_Works_%26_Marina"), tip: "Boat racks from the dock at sunset" }),
  P("Café Orquidea", "story-businesses", "little-cuba", "confirmed", { approx: true, desc: "Little Cuba café where the vault jobs start.", credit: "games.gg" }),
  P("Moses's Auto Shop", "story-businesses", "port-gellhorn", "confirmed", { approx: true, desc: "Where Moses takes stolen cars; his gift Sultan waits in the garage next door.", credit: "theclick.gg" }),

  /* Safehouses */
  P("Jason's House", "safehouses", "key-lento", "confirmed", { approx: true, at: [-60, 40], desc: "Stilt house with a dock and kayak, owned by Brian. Available from the start.", credit: "GTABase", photo: gw("Jason%27s_House"), tip: "Jason's roof with the Ganado below" }),
  P("Starlet Motel", "safehouses", "port-gellhorn", "confirmed", { approx: true, desc: "Port Gellhorn motel safehouse from Chapter 2.", credit: "GTABase", photo: gw("Starlet_Motel"), tip: "Neon motel sign at night" }),
  P("Bayside Apartments", "safehouses", "bayside", "confirmed", { approx: true, desc: "Vice City apartment on Catalan Boulevard from Chapter 3.", credit: "GTABase", photo: gw("Bayside_Apartments") }),
  P("The Y Hotel", "safehouses", "washington-beach", "confirmed", { approx: true, desc: "Hotel safehouse in Vice Beach from Chapter 4. Sources differ on Ocean Beach or Washington Beach.", credit: "GTABase", photo: gw("Y_Hotel_Vice_City") }),
  P("Pegassi Residences", "safehouses", "tequesta-retreat", "confirmed", { approx: true, desc: "High-rise safehouse on Tequesta Retreat from Chapter 5, with a garage.", credit: "GTABase", photo: gw("Pegassi_Residences"), tip: "Rooftop pool with the skyline at sunset" }),

  /* Garages */
  ...[
    ["Persistence Road Garage", "belville", "$9,500 in the real-estate app."],
    ["7th Avenue Garage", "salton", "$15,000 in the real-estate app."],
    ["Store n' Bolt Garage", "ambrosia", "$16,800 in the real-estate app."],
    ["Wyatt Motors Garage", "allied-crystal", "$27,000 in the real-estate app."],
    ["Vela Rota Drive Garage", "capri", "$30,000 in the real-estate app."],
    ["Bonita Court Garage", "vice-beach", "$42,500 in the real-estate app."],
    ["Atlantic Court Garage", "ocean-beach", "$50,000 in the real-estate app."],
    ["Port Gellhorn Station Garage", "port-gellhorn", "Free after the mission \"Daily Driver\"."],
    ["Thompson Court Garage", "ocean-beach", "Free after the mission \"Company Cars\"."],
    ["NE 15th Street Garage", "stockyard", "Free after the mission \"Operation Savage Glory\"."],
    ["Southside Storage", "salton", "Free once you find all five 1010 Murals."],
    ["Domestic Timbers Garage", "balsero", "Free after finishing Randy's questline."],
    ["Del Rio Boulevard Garage", "la-perle", "Free with the laptop code found in the Chapter 3 safehouse."],
    ["Paradise Garage", "watson-bay", "Ultimate Edition bonus."],
    ["GTA+ Crosstown Garage", "crosstown", "GTA+ members, from Chapter 3."],
  ].map(([t, a, d]) => P(t, "garages", a, "likely", { approx: true, desc: d, credit: "GTABase" })),

  /* Unique vehicles and impounds */
  P("Imponte Phoenix (Hamlet impound)", "unique-vehicles", "hamlet", "confirmed", { approx: true, at: [60, 60], desc: "The red Phoenix from the mission \"Unwanted Attention\", held in the Hamlet police impound.", credit: "itemlevel.net" }),
  P("Shitzu Squalo", "unique-vehicles", "washington-beach", "confirmed", { approx: true, desc: "Ultimate Edition speedboat docked at Washington Beach.", credit: "games.gg" }),
  P("Truffade Thrax (Randy's list)", "unique-vehicles", "dalton-island", "confirmed", { approx: true, desc: "The last car on Randy's wish list, parked at the Dalton Island Club.", credit: "Push Square" }),
  P("Hamlet Police Impound", "impounds", "hamlet", "confirmed", { approx: true, at: [60, 60], desc: "Police impound used in \"Unwanted Attention\".", credit: "Tech4Gamers" }),
  P("Crosstown Police Lockup", "impounds", "crosstown", "confirmed", { approx: true, desc: "Lockup holding one of Randy's wish-list cars.", credit: "Insider Gaming" }),
  P("Ambrosia PD Impound", "impounds", "ambrosia", "confirmed", { approx: true, desc: "Impound visited in one of Billy's jobs.", credit: "Tech4Gamers" }),

  /* Races */
  P("Gellhorn International Raceway", "races", "gellhorn-raceway", "confirmed", { desc: "Circuit south of Port Gellhorn with 11 track races.", credit: POSTER + ", Lootmapped", photo: gw("Gellhorn_International_Raceway"), tip: "Grandstand straight from the pit wall during a race" }),
  P("Thrillbilly Mud Club", "races", "thrillbilly-mud-club", "confirmed", { desc: "Mud and oval racing in Kelly County: 8 races, plus Billy's questline.", credit: POSTER + ", Lootmapped", photo: gw("Thrillbilly_Mud_Club"), tip: "A monster truck mid-splash with the crowd in frame" }),
  P("Ambrosia Raceway Park", "races", "ambrosia-raceway-park", "confirmed", { desc: "Dirt oval north of Ambrosia with 2 demolition races.", credit: POSTER + ", Lootmapped", photo: gw("Ambrosia_Raceway_Park"), tip: "Dirt oval from the stands on race night" }),
  P("Boone Speedway", "races", "boone-speedway", "confirmed", { desc: "Speedway south-west of Hamlet with 2 elimination races.", credit: POSTER + ", Lootmapped", photo: gw("Boone_Speedway"), tip: "Grandstand on race night" }),
  P("Hit 'N Run: Salton", "races", "salton", "confirmed", { approx: true, desc: "Three of the nine Hit 'N Run street races start in Salton.", credit: "Lootmapped" }),
  P("Hit 'N Run: La Perle", "races", "la-perle", "confirmed", { approx: true, desc: "Two Hit 'N Run street races start in La Perle.", credit: "Lootmapped" }),
  P("Hit 'N Run: Ocean Beach", "races", "ocean-beach", "confirmed", { approx: true, desc: "Two Hit 'N Run street races start in Ocean Beach.", credit: "Lootmapped" }),
  P("Hit 'N Run: Gloriana Key", "races", "gloriana-key", "confirmed", { approx: true, desc: "Two Hit 'N Run street races start on Gloriana Key.", credit: "Lootmapped" }),
  P("Animal Crackers: Grayson", "races", "grayson", "confirmed", { approx: true, desc: "Off-road Animal Crackers races run out of Grayson.", credit: "Lootmapped" }),
  P("Animal Crackers: Big Pine", "races", "big-pine", "confirmed", { approx: true, desc: "Off-road Animal Crackers races around Big Pine.", credit: "Lootmapped" }),

  /* Golf */
  P("Mount Hailes Country Club", "golf", "mount-hailes", "confirmed", { desc: "Full golf course near Waning Sands. Not needed for 100%.", credit: POSTER + ", Lootmapped", tip: "Clubhouse and first tee" }),
  P("Leaf Links Golf Course", "golf", "leaf-links", "confirmed", { at: [0, 60], desc: "Full golf course on its own island in the bay.", credit: POSTER + ", Lootmapped", photo: gw("Leaf_Links") }),
  P("King Gator Adventure Golf", "golf", "buckskin-swamp", "confirmed", { approx: true, desc: "Mini golf at Buckskin Swamp.", credit: "Lootmapped" }),
  P("Frontier Adventure Golf", "golf", "waning-sands", "confirmed", { approx: true, desc: "Mini golf in Waning Sands.", credit: "Lootmapped" }),
  P("Dino Golf Challenge", "golf", "frogswater", "confirmed", { approx: true, desc: "Mini golf in Frogswater.", credit: "Lootmapped" }),

  /* Shooting ranges */
  P("Griffin Shooting Range", "shooting-ranges", "balsero", "likely", { approx: true, at: [-80, -120], desc: "Range in north-west Vice City.", credit: "Lootmapped" }),
  P("Rodgers Ranch & Shooting Range", "shooting-ranges", "port-gellhorn", "likely", { approx: true, at: [260, -180], desc: "Ranch range north-east of Port Gellhorn.", credit: "Lootmapped" }),

  /* Hunting */
  P("Bret Vogel's Cabin", "hunting", "mount-kalaga", "confirmed", { approx: true, at: [0, -160], desc: "Bret buys Pristine or Good carcasses and hands out hunting target decks. Jason only.", credit: "OutputLag" }),
  P("Hunting zone: Bonanza", "hunting", "bonanza", "confirmed", { approx: true, desc: "Target-deck hunting zone.", credit: "OutputLag" }),
  P("Hunting zone: Buckskin Swamps", "hunting", "buckskin-swamp", "confirmed", { approx: true, desc: "Target-deck hunting zone.", credit: "OutputLag" }),
  P("Hunting zone: Pelican Valley", "hunting", "pelican-valley", "confirmed", { approx: true, desc: "Target-deck hunting zone.", credit: "OutputLag" }),
  P("Legendary alligator", "hunting", "leaf-links", "likely", { approx: true, at: [60, -40], desc: "Legendary animal for Snapmatic photos, reported at Leaf Links.", credit: "allgtaworld" }),
  P("Legendary panther", "hunting", "belpoint", "likely", { approx: true, desc: "Legendary animal reported on Belpoint Island.", credit: "allgtaworld" }),
  P("Legendary crocodile", "hunting", "wetman-bay", "likely", { approx: true, at: [160, 60], desc: "Legendary animal on an island between Wetman Bay and Cottonmouth Lake.", credit: "allgtaworld" }),
  P("Legendary black bear", "hunting", "hamlet", "likely", { approx: true, at: [0, 200], desc: "Legendary animal reported south of Hamlet.", credit: "allgtaworld" }),

  /* Meditation */
  P("Meditation: Jason's balcony", "meditation", "key-lento", "confirmed", { approx: true, at: [-60, 40], desc: "Chapter 1 meditation on Jason's balcony. Missable.", credit: "Lootmapped" }),
  P("Meditation: Vinewood Beach", "meditation", "vinewood-beach", "confirmed", { approx: true, desc: "Meditation spot on Vinewood Beach.", credit: "Lootmapped" }),
  P("Meditation: Mount Kalaga summit", "meditation", "mount-kalaga", "confirmed", { approx: true, at: [0, -60], desc: "The final stone circle at the summit.", credit: "The Big Lead" }),

  /* Fishing and diving */
  P("Jason's fishing dock", "water-activities", "key-lento", "confirmed", { approx: true, at: [-60, 40], desc: "Catch-and-release fishing from Chapter 1.", credit: "Lootmapped" }),
  P("Kenton's Dive Shop", "water-activities", "key-lento", "confirmed", { approx: true, desc: "Kenton Rees buys treasure and meteorites and sends you to wrecks around the Keys.", credit: "Lootmapped" }),

  /* Strangers & Freaks */
  P("Shirley", "strangers-freaks", "key-lento", "confirmed", { approx: true, desc: "Chapter 1. Her house in Key Lento. Missable once \"Tourist Trap\" starts.", credit: "PowerPyx" }),
  P("Kenton Rees", "strangers-freaks", "key-lento", "confirmed", { approx: true, desc: "Chapter 1. Treasure-diving questline from his Key Lento shop.", credit: "PowerPyx" }),
  P("Kirk", "strangers-freaks", "pelican-river", "confirmed", { approx: true, desc: "Chapter 1. Cryptid hunts that lead to the Skunk Ape and Mr. Mangrove.", credit: "Tech4Gamers" }),
  P("Kyle", "strangers-freaks", "port-gellhorn", "confirmed", { approx: true, desc: "Chapter 2. Flyer near the Starlet Motel; branching ending.", credit: "Tech4Gamers" }),
  P("Moses", "strangers-freaks", "port-gellhorn", "confirmed", { approx: true, desc: "Chapter 2. Steal his wanted cars and drop them at his auto shop.", credit: "theclick.gg" }),
  P("Bret Vogel", "strangers-freaks", "mount-kalaga", "confirmed", { approx: true, at: [0, -160], desc: "Chapter 2. Hunting questline. Jason only.", credit: "PowerPyx" }),
  P("Billy", "strangers-freaks", "thrillbilly-mud-club", "confirmed", { approx: true, desc: "Chapter 2. Jobs out of the Thrillbilly Mud Club.", credit: "Tech4Gamers" }),
  P("Yago", "strangers-freaks", "little-cuba", "confirmed", { approx: true, desc: "Chapter 3. Races and jobs from his Little Cuba restaurant. One race is missable.", credit: "PowerPyx" }),
  P("Andy", "strangers-freaks", "belville", "confirmed", { approx: true, desc: "Chapter 3. Cellerica questline from Andy's house in Belville. Lucia only.", credit: "Tech4Gamers" }),
  P("Randy", "strangers-freaks", "balsero", "likely", { approx: true, desc: "Chapter 3. Supercar wish list from his showroom in west Vice City.", credit: "Push Square" }),
  P("Dunk", "strangers-freaks", "port-gellhorn", "confirmed", { approx: true, desc: "Chapter 3. Works from his trailer in Port Gellhorn.", credit: "PowerPyx" }),

  /* Gangs: hideouts sit on the gang's turf until placed exactly */
  ...[
    ["gang-kingfishers", "watson-bay", ["Kingfishers Fishing Shacks", "Sunrise RV Park", "Manatee Motel"], "Swamp smugglers working the Grassrivers waterways."],
    ["gang-kolt", "port-gellhorn", ["Kingpin Bowling", "June Warehouse", "La Cascara Motel", "Brooks Boatworks", "Kolt Stash House"], "Painkiller ring based in Port Gellhorn."],
    ["gang-m7", "hamlet", ["M7 Compound", "M7 Weed Grow"], "Salvadoran street gang in Hamlet."],
    ["gang-la-polilla-negra", "watson-bay", ["Palmer Fishing Warehouse", "Watson Bay Safehouse"], "Colombian cartel operating from Watson Bay."],
    ["gang-final-chapter", "ambrosia", ["Farm Fix Meth Lab", "Final Chapter Biker Hideout", "Hog Stars Garage", "Irons Building Supply"], "Biker club in Ambrosia with a charity front."],
    ["gang-san4san", "la-perle", ["Sound4Sound Studio", "La Perle Trap House", "Illegal Sneaker Trade", "JanJak's Garage", "Parlor Apartments"], "Haitian street gang in La Perle with music-scene ties."],
    ["gang-ptt-youngins", "southside", ["Southside Trap House", "Kamar Devon Community Center"], "Viral-video street gang in Southside."],
    ["gang-guardia", "little-cuba", ["Saber Shipping Yard", "Casa Guardia", "Saber Shipping Facility"], "Cuban mob family in Little Cuba."],
  ].flatMap(([cat, a, names, about]) =>
    names.map((t) => P(t, cat, a, "confirmed", { approx: true, desc: `Illegal operation you can raid. ${about}`, credit: "Timesaver.gg, GTABase" })),
  ),

  /* BURG research facilities */
  P("BURG facility: off Mile Zero (1)", "burg-facilities", "mile-zero-air-station", "confirmed", { approx: true, at: [-150, 150], desc: "Underwater research facility under a yellow buoy.", credit: "Game Rant" }),
  P("BURG facility: off Mile Zero (2)", "burg-facilities", "mile-zero-air-station", "confirmed", { approx: true, at: [150, 200], desc: "Underwater research facility under a yellow buoy.", credit: "Game Rant" }),
  P("BURG facility: Little Hardin Island", "burg-facilities", "little-hardin-island", "confirmed", { approx: true, at: [220, 0], desc: "East of Little Hardin Island, under a yellow buoy.", credit: "Game Rant" }),
  P("BURG facility: Wild Hog Point", "burg-facilities", "wild-hog-point", "confirmed", { approx: true, at: [-220, 0], desc: "West of Wild Hog Point, under a yellow buoy.", credit: "Game Rant" }),
  P("BURG facility: Key Lento", "burg-facilities", "key-lento", "confirmed", { approx: true, at: [260, 0], desc: "East of Key Lento, under a yellow buoy.", credit: "Game Rant" }),

  /* Easter eggs */
  P("UFO abduction", "easter-eggs", "port-gellhorn", "confirmed", { approx: true, at: [300, 0], desc: "At night on a country road east of Port Gellhorn near the Starlet Motel. Earns \"The Truth Is Out There\".", credit: "Push Square, Red Bull", spoiler: true }),
  P("Ocean View Hotel cocktail", "easter-eggs", "ocean-beach", "confirmed", { approx: true, at: [40, 60], desc: "Order the rooftop-bar cocktail for \"In the Beginning...\".", credit: "Push Square" }),
  P("Kingpin Bowling loot", "easter-eggs", "port-gellhorn", "confirmed", { approx: true, desc: "Loot the bowling alley for \"Let's Go Bowling\".", credit: "Push Square" }),
  P("Mile Zero tank", "easter-eggs", "mile-zero-air-station", "likely", { approx: true, desc: "Steal the tank for an instant three stars and a secret trophy.", credit: "mmoculture" }),
  P("Dexter's apartment", "easter-eggs", "washington-island", "confirmed", { approx: true, desc: "A nod to Dexter Morgan's apartment, exterior only.", credit: "GAMINGbible" }),
  P("San Andreas house", "easter-eggs", "belville", "likely", { approx: true, desc: "A house nodding to San Andreas; its garage can be broken into.", credit: "Red Bull" }),
  P("Jacob's Tavern", "easter-eggs", "millport", "likely", { approx: true, desc: "A Red Dead Redemption nod in Millport.", credit: "Red Bull" }),
  P("Ninja Turtles", "easter-eggs", "lake-tallaloko", "rumor", { approx: true, desc: "Reported at Lake Tallaloko at dusk. Single source.", credit: "The Loadout" }),

  /* Mysteries */
  P("Skunk Ape", "mysteries", "cottonmouth-lake", "confirmed", { approx: true, at: [0, -120], desc: "Leonida's Bigfoot, found at night through Kirk's questline around Gullet Marsh and Cottonmouth Lake.", credit: "Red Bull, GAMINGbible", spoiler: true }),
  P("Monument of Leonidan Supremacy", "mysteries", "manifest-canyon", "confirmed", { approx: true, desc: "Strange monument in Manifest Canyon that players link to the Mount Kalaga stone circles. Unsolved.", credit: "Red Bull, GAMINGbible" }),
];

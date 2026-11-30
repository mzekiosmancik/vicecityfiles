# Interactive Leonida Map — Analysis & Implementation Plan

_Status: proposal, no code written yet · 2026-11-29_

Goal: a full interactive map for vicecityfiles.com. It should work like the big game-map sites: zoomable map art, thousands of filterable markers, detail popups and progress tracking. It must be built entirely from **original, licensed or self-made map art and data**. Nothing is taken from Map Genie: no tiles, icons, marker data, text or branding. We copy the *kind* of system, not its content.

---

## 1. Reference analysis — mapgenie.io GTA 6 "Leonida" map

The analysis comes from loading the page in a browser and inspecting its runtime objects and DOM. Facts come from observation; anything inferred is marked _(inferred)_.

### 1.1 How it works technically

| Aspect | Observed |
|---|---|
| Map library | **MapLibre GL JS** (WebGL), their own build (`maplibre.*.js` + `maplibre-gl.css`). A global `mapboxgl` alias is kept. The UI shell is jQuery + Bootstrap 4. |
| Projection | Standard **Web Mercator**, with the game world placed in a tiny lat/lng box near 0°,0°: lat ≈ 0.31–1.07, lng ≈ −0.96–−0.42. Mercator distortion is negligible that close to the equator, so the art behaves like a flat image. A normal XYZ tile pyramid then works without a custom CRS. |
| Tile pyramid | Raster **JPEG** tiles, zoom **8–16** (max display zoom 16–17), pattern `{game}/{map}/{tileset}/{z}/{y}/{x}.jpg`. Per-zoom x/y bounds list only the tiles that exist: 1 tile at z8, 256×256 tiles at z16, so the source art is about 65k px across. Served from their own media CDN. |
| Tile sets | Two tile sets on the same grid: **Day** and **Night**, switched with a toggle. Each has a `background_color` for the area outside the art. |
| Data delivery | Everything for the map is **embedded in the page as one JSON object** (`window.mapData`): no API call for markers. It holds about **4,061 locations**, **122 categories** in **15 groups** and **3 sections** (Locations / Collections / Activities), **112 regions** (with parent regions, i.e. sub-regions), **27 tags**, and empty slots for notes, routes, presets and heatmaps. |
| Location record | `id, map_id, region_id, category_id, title, description, latitude, longitude, tags[], media[], features, + denormalised category {id, title, icon, color, …}`. About 70% have a description and about 54% have media. |
| Category record | `id, group_id, title, icon, color, order, locations_count, display_type, visible, premium, featured, has_heatmap, template, info …` |
| Group record | `id, section_id, title, order, color, display_type, expandable, categories[]` |
| Media record | `id, type, url, file_name, mime_type, title, attribution, order, spoiler` |
| Region record | `id, parent_region_id, title, subtitle, center_x, center_y, features[]` (GeoJSON polygons). Region and sub-region names are drawn as map labels, with hover highlight. |
| Styling | A config-driven style object: MapLibre paint/layout for region fills, borders, titles, location titles, link lines, circles and heatmaps, plus popup offsets and marker anchor. Icons appear to be a sprite or icon font per category _(inferred)_. |
| Feature flags | Global `config` flags: checklist, presets, link lines, region selector and toggle, icon-size toggle, suggestions, pro features. These make one engine serve many games. |
| Accounts | `user = null` when logged out. Progress tracking needs **login**: the popup shows "Login to track found locations". Logged out, nothing about progress is kept in `localStorage`. |
| Monetisation | Pro tier (unlimited tracking, custom markers, multiple profiles), heavy analytics/ad tags, IGN wiki links in popups. |

### 1.2 Features

| Feature | What it does | Ours: core / extra |
|---|---|---|
| Pan/zoom viewer | Smooth WebGL zoom, +/− buttons, gestures | **Core** |
| Category filter sidebar | Sections → groups → categories with counts, click to toggle, **Show All / Hide All** | **Core** |
| Search | Text search over location titles and descriptions, with a results list | **Core** |
| Marker popup | Image(s), title, category, description, external wiki link, **copy marker link**, "mark as found" | **Core** |
| Deep links | Shareable marker link that opens the map on one location _(the exact URL format wasn't observed; it's a copied link)_ | **Core** |
| Region labels / hover | Region and sub-region names on the map, highlight on hover | **Core** (we already have regions) |
| Progress tracking | Mark found, hide found, per-category found counts. Theirs needs an account, with a free cap of 100 marks (`maxMarkedLocations`). | **Core, local-first** (no login needed: our advantage) |
| Day/Night tile sets | Alternate art on the same grid | Extra |
| Notes / custom markers | User-placed pins with text, shareable | Extra (later) |
| Presets, routes, link lines, heatmaps | Saved filter sets, drawn routes, lines between related markers, density layers | Extra |
| Suggestions | Users propose new or edited markers | Extra |
| Mobile | The sidebar collapses into a drawer and the progress panel hides; the map stays full-screen _(the mobile layout was seen only briefly)_ | **Core** |

**Takeaways for us:**
- (a) MapLibre handles 4k+ markers comfortably as GPU symbol layers.
- (b) Putting the art in a small box near lat/lng 0 lets us use ordinary web-map tooling.
- (c) A single JSON payload per map is simple and fast.
- (d) Local, login-free progress tracking would beat their login wall.

---

## 2. This repo today

| Area | Current state |
|---|---|
| Framework | **Next.js 15.5 App Router**, React 19, TypeScript, Tailwind 3, framer-motion. Server components fetch data; pages use ISR (`revalidate = 300`) plus **tag-based on-demand revalidation** via `POST /api/revalidate` (WordPress webhook). |
| CMS | **Headless WordPress** at `cms.vicecityfiles.com` (PHP 8.3) via **WPGraphQL** (`src/graphql/client.ts`, `src/services/wordpress.ts`), with ACF field groups exposed to GraphQL (`articlefields`, `wikifields`, `galeryFields`). WooCommerce via WooGraphQL. The WordPress front-end isn't the public site; vicecityfiles.com is the Next app. |
| Existing map | `/map` (`src/app/map/page.tsx`) plus a homepage preview (`src/features/home/map-preview.tsx`). `ViceMap` (`src/features/map/vice-map.tsx`) is a **hand-drawn SVG of the six regions**, with an optional uploaded image (WP media slug `city-grid-map`). Clicking a region lists the wiki entries whose stats name it (`src/lib/map.ts → buildMapRegions`). There are no coordinates, tiles or markers: it is a region index, not a geographic map. |
| Unused dependency | `mapbox-gl` and `NEXT_PUBLIC_MAPBOX_TOKEN` are in `package.json` / `.env.example` but **not used anywhere in `src/`**. Mapbox GL v2+ is proprietary and token-billed, so remove it in favour of MapLibre (BSD, no token). |
| Styling/components | Tailwind design tokens (`neon-*`, `vice-black`, `glass`, `evidence-tag`), shadcn-style `Button`, lucide icons, `MediaImage`, `SectionHeading`, breadcrumbs. Dark neon theme, plus a light theme via next-themes. |
| Security headers | `next.config.ts` sends **`X-Frame-Options: DENY` on every route**, so the site can't be iframed. This matters for embedding (§3.5). |
| Deploy | Hostinger Node.js app, **Node 18**, npm. Recent commits pinned Node 18-compatible `sharp ^0.34.5` and `nodemailer ^9`. Builds run on Hostinger from `main`. |
| Article rendering | WordPress post HTML is **flattened to plain text** (`htmlToText`) and rendered as paragraphs, so shortcodes or blocks inside articles don't reach the page today. |

---

## 3. Proposed architecture

### 3.1 Map library: **MapLibre GL JS** (recommended)

| | MapLibre GL JS | Leaflet + react-leaflet (`CRS.Simple`) |
|---|---|---|
| Thousands of markers | GPU symbol layers with built-in clustering; 5–10k markers is easy | DOM markers slow down past about 1–2k; needs canvas plugins and markercluster |
| Region polygons, labels, hover | Native layers and feature-state | Possible, but SVG gets heavy |
| Tile formats | XYZ raster and **PMTiles** (single file) | XYZ raster (PMTiles via plugin) |
| Bundle | About 800 KB min (about 220 KB gz), loaded only on `/map` | About 150 KB, lighter |
| Flat-image CRS | Art placed near lat/lng 0, as the reference does | `CRS.Simple`, pixel coordinates (cleanest) |
| License / Node 18 | BSD-3; client-only; `maplibre-gl@6` engines `node >=16` | BSD-2; fine |

Choose **MapLibre**, with plain `maplibre-gl` in a small client component, loaded with `next/dynamic` and `ssr: false`. It matches the target scale (thousands of collectibles after launch) and gives region styling and clustering for free. Leaflet is the fallback if we want the smallest bundle and stay under about 1k markers.

**Coordinates.** Store each location as **image pixel coordinates `{x, y}` at the art's full resolution**, not lat/lng. This keeps the data library-agnostic and easy for editors. A small `toLngLat(x, y)` converts at runtime into the near-zero box (or into `CRS.Simple` if we ever switch libraries).

### 3.2 Map art and tiles

1. **Art.** Original or commissioned Leonida map art, as one large master image (e.g. 8192–16384 px square), plus an optional night variant. It must be ours or licensed, never ripped from Map Genie or extracted from game files. Whether in-game screenshots are acceptable is a legal call for you (open question 1).
2. **Slicing.** A repo script `scripts/map/tile.mjs` uses **sharp** (`sharp(input).tile({ size: 256, layout: 'google' })`) to write a `{z}/{x}/{y}` pyramid as WebP. It runs locally with the pinned sharp 0.34 (works on Node 18 and 22). An 8192 px master gives zoom 0–5, about 1.4k tiles; 16384 px gives zoom 0–6, about 5.5k tiles.
3. **Packaging and hosting.** Don't put tiles in `public/`: thousands of files slow every Hostinger build and deploy. Options:
   - **A (recommended): one PMTiles file.** Pack the pyramid into a single `leonida-v1.pmtiles` and upload it once. MapLibre reads it with HTTP range requests via the `pmtiles` protocol. Host it on Cloudflare R2 (no egress fees) or in `cms.vicecityfiles.com/wp-content/uploads/` if that server supports range requests (needs checking).
   - **B:** upload the `{z}/{x}/{y}` folder to R2 or a CDN.
   - **C:** fall back to the `city-grid-map` image with no tiles (fine below about 4k px).
4. **Versioning.** Put a version in the path (`leonida/v1/…`) and give it a 1-year immutable cache.

### 3.3 Data model (WordPress, edited by the team)

Markers will number in the hundreds to thousands and need editing by non-developers, so they belong in WordPress, not JSON in the repo. The repo keeps only a dev seed file.

**Taxonomy `map_category`** (hierarchical; a parent term = **group**, a child term = **category**)
- ACF: `icon` (sprite key), `color`, `order`, `section` (Locations / Collectibles / Activities), `default_visible` (bool), `trackable` (bool: shows "mark as found").

**Custom post type `map_location`** (show in GraphQL as `mapLocation(s)`)
- `title`; `content` = description; featured image plus ACF `gallery`.
- ACF `x`, `y` (numbers, pixel coordinates); `map` (select, for future maps or interiors).
- Taxonomy: `map_category` (one term).
- ACF `region` (relationship → the existing **locations** wiki entries, which reuses the regions we already have).
- ACF `related_entry` (relationship → any wiki entry, article or character), `source`/`credit`, `spoiler` (bool), `status_note` (e.g. "confirmed in trailer 2").

**Regions.** Keep the current wiki `locations` entries as the region list. Add an ACF `polygon` field (GeoJSON in pixel space) so regions draw as real shapes on the tiled map. This replaces the hand-made `REGION_SHAPES` paths.

**Delivery to the browser**
- `getMapData()` in `services/wordpress.ts`: one paginated GraphQL query for all locations, categories and regions, tagged `["wordpress","map"]`.
- A Next route handler `GET /map/data.json` returns a **compact, denormalised payload**: categories with counts, and locations as short-key arrays. It is ISR-cached and revalidated by the existing webhook whenever a `map_location` is saved. 4k locations come to roughly 150–250 KB gz.
- The `/map` page server-renders the shell, category list and counts, then hydrates the map client and loads `data.json`.

**Placing markers.** Add an **edit mode** (`/map?edit=1`, visible only with a secret or preview cookie): clicking the map shows the `x, y` to paste into ACF. Later, a small WordPress admin meta box can embed the same map for click-to-place.

### 3.4 Front-end features (Next.js)

- **Layout.** Full-height map. Left sidebar with search, Show/Hide all, and collapsible groups → categories with counts and found counts. On mobile it becomes a bottom-sheet drawer, and marker details also open as a bottom sheet.
- **Markers.** A GeoJSON source per map, a symbol layer using our own **icon sprite** (lucide-style glyphs in category colours), and clustering at low zoom. Category visibility uses a layer filter, so there's no re-render.
- **Detail popup/panel.** Image carousel, title, category, region, description, links to the related wiki entry or article, "Copy link", "Mark found".
- **Search.** Client-side fuzzy search over title, description and category; a results list flies to the location.
- **URL state:**
  - `?loc=<id>` opens a marker.
  - `?cats=a,b` sets visible categories.
  - `#z/x/y` sets the view.
  - Updated with `history.replaceState`, so every view is shareable.
- **Accessibility and no-JS.** A server-rendered list of locations by region and category under the map gives keyboard access, screen-reader access and crawlable links.

### 3.5 Embedding the map in WordPress content

These are two separate needs:
1. **Inside Next-rendered articles and wiki pages** (content written in WordPress). Support a shortcode-style token such as `[vcf-map loc="123" cats="safes" zoom="4"]`. Today `htmlToText` would flatten it, so the article renderer has to detect it before flattening and render a small `<MapEmbed>` (static preview image plus "Open on map" link, or a lazy mini-map).
2. **In any WordPress-rendered page or other site:**
   - Add an **`/embed/map` route**: a chrome-less map that takes the same URL params.
   - Relax framing for **that route only**: replace `X-Frame-Options: DENY` with `Content-Security-Policy: frame-ancestors 'self' https://cms.vicecityfiles.com` (plus any partner domains) on `/embed/*`. Keep `DENY` everywhere else.
   - Add a tiny WordPress plugin, `vcf-map-embed`, providing a shortcode and later a Gutenberg block that outputs a responsive `<iframe src="https://vicecityfiles.com/embed/map?...">`.
   - An iframe is preferred over shipping a script bundle into WordPress: no CSS or JS clashes, one codebase, and it always matches the live map.

### 3.6 Progress tracking

- **Phase 1, local-first, no login.** Use `localStorage` key `vcf-map:v1:<mapSlug>` → `{ found: number[], hidden: number[], updatedAt }`. This gives a found toggle, "hide found", per-category X/Y counts, and reset. **Export/import** as JSON or a share code moves progress between devices. Wrap all access in try/catch and run normally when storage is unavailable.
- **Phase 2, optional accounts.** Sync the same structure to the server. The options are WordPress users with a small REST endpoint (`/wp-json/vcf/v1/progress`, user meta), or a light auth plus database later. This is deferred until there's demand (open question 5). **Detailed plan: [map-accounts-plan.md](map-accounts-plan.md).**

### 3.7 SEO

- `/map` gets proper metadata plus server-rendered intro, category and region lists (the canvas itself isn't indexable).
- **Location pages** `/map/[category]/[slug]`: title, description, region, images, a static crop of the map (generated from the master art with sharp at build or on request), JSON-LD `Place`, and an "Open on interactive map" deep link. Use ISR with `dynamicParams`, without pre-rendering thousands at build time. Add them to `sitemap.ts`.
- **Category pages** `/map/[category]` (for example "All safes in Leonida") are strong long-tail search pages.
- Canonical links point to the location page; `?loc=` map views are `noindex`, or canonicalise to it.

### 3.8 Performance

- Load MapLibre only on map routes (`next/dynamic`, `ssr:false`); it is about 220 KB gz and never on the homepage. The homepage keeps the current lightweight SVG preview.
- Use one sprite sheet for icons, WebP tiles, PMTiles range reads, immutable caching, and a gzipped `data.json` with short keys.
- Clustering below a set zoom; layer filters instead of React re-renders; lazy popup images via `next/image`.
- Target: interactive in under 2.5 s on mid-range mobile, with no layout shift (fixed map height).

### 3.9 Node 18 and Hostinger compatibility

- `maplibre-gl` and `pmtiles` are browser-only and don't affect the Node 18 runtime or the build. `maplibre-gl@6` declares `node >=16`.
- The tile script uses the already pinned `sharp ^0.34.5` and runs on a dev machine, not on Hostinger.
- Remove `mapbox-gl` (unused, proprietary).
- No new server-side native modules. Keep the build size small by keeping tiles out of `public/`.

---

## 4. Phased milestones

Effort assumes one developer, after decisions are made and art exists.

| Phase | Scope | Effort |
|---|---|---|
| **0. Decisions and art** | Answer the open questions; get or finish the master art; choose tile hosting | Depends on art |
| **1. Viewer MVP** | Remove `mapbox-gl`; add `maplibre-gl` + `pmtiles`; tile script; `/map` with tiles, pan/zoom, markers from a **dev JSON seed**, category filters with Show/Hide all, popups, URL deep links, mobile drawer | 3–4 days |
| **2. CMS-backed data** | `map_location` CPT, `map_category` taxonomy, ACF fields, GraphQL exposure; `getMapData()`; `/map/data.json`; webhook revalidation; region polygons; edit mode for placing markers; migrate the seed into WordPress | 2–3 days (+ content entry) |
| **3. Progress** | Found/hidden, counts, hide-found, export/import, reset | 1–2 days |
| **4. Search and SEO** | Client search; location and category pages; static map crops; JSON-LD; sitemap | 2–3 days |
| **5. Embeds** | `/embed/map` + `frame-ancestors` header; `vcf-map-embed` WordPress plugin with shortcode; article `[vcf-map]` token rendering | 1–2 days |
| **6. Polish** | Night tile set toggle, region labels and hover, clustering tuning, a11y list view, analytics events | 1–2 days |
| **Later** | Accounts and sync, user notes and custom pins, routes, multiple maps and interiors, community suggestions | — |

The MVP to launch (phases 1–3) is **about 1.5–2 weeks of dev time**, plus art and data entry.

---

## 5. Open questions for you

1. **Map art source.** Is there original or commissioned art, or would you make it yourselves? How large is it, and is a night version planned? Are in-game map screenshots acceptable legally for the site? (This is your call; we won't use Map Genie's.)
2. **Tile hosting.** Cloudflare R2 (recommended: free egress, range requests), the CMS server's uploads folder, or another CDN? Do you have an R2 or Cloudflare account?
3. **Marker data.** Who enters markers, and from what sources? How many do you expect at launch: dozens of confirmed landmarks now, thousands of collectibles later? What categories do you want first?
4. **Wiki link-up.** Should every wiki "location" entry automatically become a marker (it would need `x, y`), or stay separate and only be linked?
5. **Accounts.** Is local-only progress (with export/import) enough for launch, or do you want login sync? If login, should it use WordPress users or something else?
6. **Embedding.** Which domains need to iframe the map (only `cms.vicecityfiles.com`, or partners too)? Do you need the map inside article bodies (the `[vcf-map]` token)?
7. **Homepage.** Keep the current SVG region preview on the homepage (recommended for speed), or show a live mini-map?
8. **Node version.** Phases 1–5 work on Node 18. Moving Hostinger to Node 22 later would also let `sharp` and `nodemailer` go back to their patched versions.

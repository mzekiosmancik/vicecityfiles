# Map art pipeline

The Leonida map art is our own neon redraw. It is traced from a reference poster that stays private in
`map-source/` (gitignored): never commit, upload or publish that folder.

1. **Trace** (Python 3 + OpenCV, local only):
   `python3 -m pip install numpy opencv-python-headless`
   `python3 scripts/map/trace_poster.py map-source/Leonida_Map_Poster_Printable.jpg map-source/trace-test`
   Output: `leonida-trace.png` (5372×7502, cropped to the poster frame), `coastline.svg` (vector coastline
   for hand cleanup in Inkscape/Figma), previews.
2. **Hand cleanup (optional):** fix highway gaps and details in an editor, export back to the same size.
   Keep the size, because marker x/y are measured on it.
3. **Tile** (Node 18+, uses the repo's sharp):
   `node scripts/map/make-tiles.mjs map-source/trace-test/leonida-trace.png public/map/tiles/leonida/v2 --min 8 --max 13`
   Bump the version folder (`v1` → `v2`) on every redraw so browsers and CDNs never mix old and new tiles,
   then point `art.tiles.url` at it (`src/data/map-sample.ts`, later the WordPress map settings).
4. **Preview image:** `public/map/leonida.webp` (1600 px wide) is the fallback when tiles aren't used.

# Day map (current)

The live map uses the day tile pyramid in `public/map/tiles/leonida/day/{z}/{y}/{x}.jpg` (zooms 8–16,
row folders then column files), set up as `LEONIDA_DAY_ART` in `src/data/map-leonida.ts`. Pin x/y are
pixels of its 16384×16384 zoom-14 image.

# Map data pipeline (current)

1. **Build** from the pin export CSV:
   `node scripts/map/import-pins-csv.mjs path/to/map-pins.csv` → `src/data/map-leonida.json`.
   Every CSV category needs an entry in `CATEGORY_MAP` (group, icon, colour, shown by default,
   trackable); an unknown one stops the build. Commit the JSON: the site uses it until WordPress has map data.
2. **Import into WordPress** (needs the VCF Map Tools plugin, `wordpress/dist/vcf-map.zip`):
   `node scripts/map/import-wp.mjs --send` with `WP_IMPORT_USER` / `WP_IMPORT_APP_PASSWORD` in `.env.local`.
   It sends pins in batches of 150; if it stops, run it again (pins already there are skipped).
   Add `--update` to refresh pins that already exist.

# Old map data pipeline (traced poster art, superseded)

Places come from `docs/leonida-locations-research.md` (public sources, our own words, no Map Genie data).

1. **Edit** `scripts/map/leonida-seed.mjs`: groups, categories and places. Each place points at an
   anchor, which is a place-name label position on the official poster in poster pixels. The anchors were
   read with macOS Vision OCR. Pins flagged `approx` sit on their town/district until placed exactly.
2. **Build:** `node scripts/map/build-dataset.mjs` → `src/data/map-leonida.json` (art pixels; pins sharing
   a spot are fanned out). Commit the JSON: the site uses it until WordPress has map data.
3. **Import into WordPress** (needs the VCF Map Tools plugin, `wordpress/dist/vcf-map.zip`): upload the JSON at **Tools → Import Map Data**,
   or `node scripts/map/import-wp.mjs --send` with `WP_IMPORT_USER` / `WP_IMPORT_APP_PASSWORD` in
   `.env.local`. From then on, WordPress is the source of truth; `/map?edit=1` shows x/y for fixing pins.

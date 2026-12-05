# VCF Map Tools (WordPress plugin)

An add-on for the map content types WordPress already has: the **Map Locations** post type
(`map-location` or `map_location`, ACF group `maplocationfields`) and the **Map Categories** taxonomy (`map-category` or `map_category`,
ACF group `mapcategoryfields`). It doesn't register those again. It adds:

- **Tools → Import Map Data:** loads `src/data/map-leonida.json` into the existing ACF fields.
- A **Map extras** box on each location:
  - **Approximate position**, set when a pin sits on its town or district.
  - A region for places outside the wiki regions, such as counties.
  - An editor-only photo reference and "screenshot to capture" note.
- GraphQL `mapLocation { mapExtras { approximate regionSlug regionTitle } }`, read by the site.
- **In-game counts on each map category** (since 1.1): *In-game total* and *Needed for 100%*,
  editable on the category screen and exposed as `mapCategory { mapCounts { total needed } }`.
  These are what the game has, not the number of pins.
- An instant refresh of the site's map cache whenever a location or category is saved (optional).

The site (`getMapData()` in `src/services/wordpress.ts`) reads WordPress. It shows the built-in
dataset until WordPress has valid map locations, and it still works if this plugin is missing.

## Install

1. Upload `wordpress/dist/vcf-map.zip` at **Plugins → Add New → Upload Plugin**, then **Activate**.
   ACF and WPGraphQL must be active.
2. Optional, for instant refresh, add to `wp-config.php`:
   ```php
   define( 'VCF_NEXT_URL', 'https://vicecityfiles.com' );
   define( 'VCF_REVALIDATION_SECRET', 'the REVALIDATION_SECRET value from the Next.js env' );
   ```

## Load the Leonida data

Pick one:

- **Upload, no passwords involved:** **Tools → Import Map Data**, choose `src/data/map-leonida.json`
  from the repo, click **Import**.
- **From the repo:** create an Application Password (**Users → Profile → Application Passwords**),
  put `WP_IMPORT_USER` and `WP_IMPORT_APP_PASSWORD` in `.env.local`, then run
  `node scripts/map/import-wp.mjs --send`.

Running it again only adds new locations. Tick **Also update existing** (or pass `--update`) to refresh
the others; positions you've already fixed (Approximate unticked) are never moved.

The importer creates 11 group terms and 56 category terms under them. It fills the ACF fields `icon`,
`color`, `order`, `section`, `visible`, `trackable` and `info`, plus the in-game counts.
Categories without any pins yet (stunt jumps, collectible cards, stick-ups…) are created so editors
can start adding locations, but the public map hides a category until it has at least one pin. For locations it fills `x`, `y`,
`status`, `spoiler`, `map` and `sourceCredit`. It matches ACF fields by name, so `video_url` and
`videoUrl` both work. The existing "Collectibles" term is reused as the Collectibles group. The
"test location" post isn't touched; delete it, because its x/y are outside the map.

## Fixing an approximate pin

About two-thirds of the imported pins sit on their town or district because sources only say things
like "a bank in Ocean Beach". To place one exactly:

1. Open `https://vicecityfiles.com/map?edit=1` and click the exact spot to read its x/y.
2. Paste them into the location's X and Y fields.
3. Untick **Approximate position**, then save.

Photo references point to Rockstar, press or wiki images that are **not ours to publish**. Use them
as a shot list: capture our own in-game screenshot and set it as the location's Photo.

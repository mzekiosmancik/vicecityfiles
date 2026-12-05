# Importing our own content

Loads wiki entries (vehicles, weapons, missions, characters, locations, businesses, gangs, easter
eggs) and map pins into WordPress from a CSV or JSON file.

**Own content only:** our own writing, screenshots and in-game positions, or material we have a
licence for. Don't import text, photos, pin positions or map art copied from other sites (Map Genie,
GTABase, wikis, news sites). Facts are fine; another site's wording, images and data files are not.
Image URLs on mapgenie.io and gtabase.com are refused.

## Setup (once)

1. In WordPress, install and activate **VCF Content Import**: upload `wordpress/dist/vcf-import.zip`
   at **Plugins → Add New → Upload Plugin**.
2. For map pins, also update **VCF Map Tools** to 1.4 (`wordpress/dist/vcf-map.zip`).
3. For the command line only: create an Application Password (**Users → Profile → Application
   Passwords**) and put `WP_IMPORT_USER` and `WP_IMPORT_APP_PASSWORD` in `.env.local`.

## Two ways to import

- **In WordPress:** **Tools → Import Content**. Choose the type, upload the file, click Import.
  Image columns can only be `image_url` (a public link) here. Best for small files.
- **From the repo:** can upload photos from your computer and sends big files in batches.

  ```bash
  node scripts/import/import-content.mjs vehicles my-vehicles.csv                    # check only
  node scripts/import/import-content.mjs vehicles my-vehicles.csv --images ./shots --send
  ```

  Flags: `--send` imports (without it nothing is sent), `--update` overwrites existing entries,
  `--publish` publishes new wiki entries (default: drafts), `--images <dir>` is where the `image`
  files are (default: the data file's folder), `--batch <n>` sets how many rows go per request.

Entries are matched by slug (from `slug`, or made from `title`). Without `--update`, entries that
already exist are skipped, so a run can safely be repeated. With `--update`, empty cells leave the
existing text alone.

## Columns

Templates: [`templates/`](templates/). The first CSV row is the column names. A JSON file is a list
of objects with the same keys.

### Wiki entries

Types: `vehicles`, `weapons`, `missions`, `characters`, `locations`, `businesses`, `gangs`, `easter-eggs`.

| Column | |
|---|---|
| `title` | Required. |
| `slug` | URL name, e.g. `grotti-cheetah`. Made from the title if empty. |
| `summary` | One or two lines, shown at the top of the wiki page. |
| `content` | The main text. Plain text (blank line = new paragraph) or HTML. |
| `stat:Label` | One column per stat, e.g. `stat:Manufacturer`, `stat:Top Speed`. Empty cells are left out. |
| `stats` | Alternative to `stat:` columns: `Class: Super \| Seats: 2`. In JSON, an object `{ "Class": "Super" }`. |
| `related` | Slugs of related entries, comma-separated. |
| `image` | Photo file name on your computer (command line only). Becomes the featured image. |
| `image_url` | Or a public link to the photo. |
| `image_alt`, `image_credit` | Description of the photo for screen readers; who made it. |
| `credit` | Where the information comes from (kept for editors, not shown). |

### Map pins

Type: `map-pins`.

| Column | |
|---|---|
| `title`, `category`, `x`, `y` | Required. `category` is the slug of a map category that already exists in WordPress. `x`/`y` are pixels on the site's current map art. |
| `slug` | Made from the title if empty. |
| `status` | `confirmed` (default), `likely` or `rumor`. |
| `approximate` | `1` when the pin is only on the right town or district. |
| `spoiler` | `1` to blur the description until clicked. |
| `region`, `region_title` | e.g. `vice-city`, `Vice City`. |
| `description`, `credit`, `video_url` | |
| `wiki` | The wiki entry it belongs to, as `category/slug`. |
| `image` / `image_url`, `image_alt` | The pin's photo, as for wiki entries. |

Pins are published immediately. Positions you have already fixed in WordPress (Approximate
unticked) are never moved by `--update`.

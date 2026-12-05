#!/usr/bin/env node
/**
 * Import our own wiki entries or map pins into WordPress (needs the VCF Content Import plugin).
 *
 *   node scripts/import/import-content.mjs vehicles my-vehicles.csv                 # dry run: checks the file
 *   node scripts/import/import-content.mjs vehicles my-vehicles.csv --send          # import (new entries as drafts)
 *   node scripts/import/import-content.mjs vehicles my-vehicles.csv --send --publish --update
 *   node scripts/import/import-content.mjs map-pins my-pins.csv --images ./screenshots --send
 *
 * Types: vehicles, weapons, missions, characters, locations, businesses, gangs, easter-eggs, map-pins.
 * Files: CSV (first row = column names) or JSON (a list of entries). Columns: see scripts/import/README.md.
 *
 * Photos on your computer: put the file name in an `image` column; files are looked up in --images
 * (default: the folder of the data file), uploaded to the Media Library once, and remembered in
 * <data file>.media.json so a re-run doesn't upload them again.
 *
 * Reads from .env.local: WORDPRESS_URL (or WORDPRESS_GRAPHQL_ENDPOINT), WP_IMPORT_USER, WP_IMPORT_APP_PASSWORD.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const TYPES = ["vehicles", "weapons", "missions", "characters", "locations", "businesses", "gangs", "easter-eggs", "map-pins"];
const BLOCKED_HOSTS = ["mapgenie.io", "gtabase.com"];
const WIKI_COLUMNS = ["title", "slug", "summary", "content", "excerpt", "stats", "related", "related_slugs", "image", "image_url", "image_id", "image_alt", "image_credit", "credit"];
const PIN_COLUMNS = ["title", "slug", "category", "x", "y", "status", "approximate", "spoiler", "region", "region_title", "description", "credit", "source_credit", "video_url", "wiki", "image", "image_url", "image_id", "image_alt", "image_credit"];
const IMAGE_TYPES = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif", ".avif": "image/avif" };

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

/* ── Arguments ──────────────────────────────────────── */

const argv = process.argv.slice(2);
const flag = (name) => argv.includes(`--${name}`);
const option = (name) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : undefined;
};
const positional = argv.filter((a, i) => !a.startsWith("--") && !["--images", "--batch"].includes(argv[i - 1]));
const [type, file] = positional;

if (!TYPES.includes(type) || !file) {
  console.error(`usage: node scripts/import/import-content.mjs <type> <file.csv|file.json> [--images dir] [--send] [--update] [--publish]\ntypes: ${TYPES.join(", ")}`);
  process.exit(1);
}
const filePath = path.resolve(file);
const imagesDir = path.resolve(option("images") ?? path.dirname(filePath));
const send = flag("send");
const BATCH = Number(option("batch")) || (type === "map-pins" ? 150 : 50);

/* ── .env.local ─────────────────────────────────────── */

const envFile = path.join(root, ".env.local");
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, "$2");
  }
}

/* ── Reading ────────────────────────────────────────── */

/** RFC 4180 CSV: quoted fields, "" escapes, new lines inside quotes, optional byte-order mark. */
export function parseCsv(text) {
  text = text.replace(/^﻿/, "");
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field !== "" || row.length) rows.push([...row, field]);
  const [header = [], ...body] = rows.filter((r) => r.some((v) => v.trim() !== ""));
  const cols = header.map((h) => h.trim());
  return body.map((r) => Object.fromEntries(cols.map((c, i) => [c, (r[i] ?? "").trim()]).filter(([c]) => c)));
}

function readRows(p) {
  const text = fs.readFileSync(p, "utf8");
  if (p.toLowerCase().endsWith(".json")) {
    const data = JSON.parse(text);
    const list = Array.isArray(data) ? data : data.entries;
    if (!Array.isArray(list)) throw new Error('The JSON must be a list of entries, or an object with an "entries" list.');
    return list;
  }
  if (p.toLowerCase().endsWith(".csv")) return parseCsv(text);
  throw new Error("Use a .csv or .json file.");
}

const keyOf = (k) => (/^stat:/i.test(k) ? `stat:${k.slice(5).trim()}` : k.trim().toLowerCase().replace(/[\s-]+/g, "_"));
const normalize = (row) => Object.fromEntries(Object.entries(row).map(([k, v]) => [keyOf(k), typeof v === "string" ? v.trim() : v]));
const hostBlocked = (url) => {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return BLOCKED_HOSTS.some((b) => host === b || host.endsWith(`.${b}`));
  } catch {
    return false;
  }
};

/* ── Check ──────────────────────────────────────────── */

let rows;
try {
  rows = readRows(filePath).map(normalize);
} catch (e) {
  console.error(`Could not read ${file}: ${e.message}`);
  process.exit(1);
}

const known = type === "map-pins" ? PIN_COLUMNS : WIKI_COLUMNS;
const columns = [...new Set(rows.flatMap((r) => Object.keys(r)))];
const unknown = columns.filter((c) => !known.includes(c) && !(type !== "map-pins" && c.startsWith("stat:")));
const problems = [];
const slugs = new Map();
const slugify = (s) =>
  String(s)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

rows.forEach((r, i) => {
  const label = `row ${i + 1}${r.title ? ` (${r.title})` : ""}`;
  if (!r.title) problems.push(`${label}: title is required`);
  if (type === "map-pins") {
    if (!r.category) problems.push(`${label}: category is required (an existing map category slug)`);
    if (!Number.isFinite(Number(r.x)) || !Number.isFinite(Number(r.y)) || r.x === "" || r.y === "") problems.push(`${label}: x and y must be numbers`);
    if (r.status && !["confirmed", "likely", "rumor"].includes(r.status)) problems.push(`${label}: status must be confirmed, likely or rumor`);
  }
  if (r.image_url && hostBlocked(r.image_url)) problems.push(`${label}: image_url is on ${new URL(r.image_url).hostname}, which we can't reuse images from`);
  if (r.image && !fs.existsSync(path.join(imagesDir, r.image))) problems.push(`${label}: image file not found: ${path.join(imagesDir, r.image)}`);
  if (r.image && !IMAGE_TYPES[path.extname(r.image).toLowerCase()]) problems.push(`${label}: image must be jpg, png, webp, gif or avif`);
  const slug = slugify(r.slug || r.title || "");
  if (slug && slugs.has(slug)) problems.push(`${label}: same slug as row ${slugs.get(slug)} ("${slug}"); give one of them its own slug`);
  else if (slug) slugs.set(slug, i + 1);
});

const base = (process.env.WORDPRESS_URL || (process.env.WORDPRESS_GRAPHQL_ENDPOINT || "").replace(/\/graphql\/?$/, "")).replace(/\/$/, "");
const localImages = rows.filter((r) => r.image).length;
console.log(`${rows.length} ${type} rows in ${path.basename(filePath)}; ${localImages} local photos${localImages ? ` from ${imagesDir}` : ""}`);
console.log(`columns: ${columns.join(", ") || "(none)"}`);
if (unknown.length) console.warn(`ignored columns: ${unknown.join(", ")}`);
console.log(`target: ${base || "(WORDPRESS_URL not set)"}  ${flag("update") ? "[update existing] " : ""}${type !== "map-pins" ? (flag("publish") ? "[publish]" : "[new entries as drafts]") : ""}`);
for (const p of problems.slice(0, 40)) console.warn(`  ! ${p}`);
if (problems.length > 40) console.warn(`  … and ${problems.length - 40} more`);

if (problems.length) {
  console.error(`${problems.length} problems: fix them and run again. Nothing was sent.`);
  process.exit(1);
}
if (!send) {
  console.log("dry run: the file looks fine. Add --send to import.");
  process.exit(0);
}

/* ── Send ───────────────────────────────────────────── */

const user = process.env.WP_IMPORT_USER;
const pass = process.env.WP_IMPORT_APP_PASSWORD;
if (!base || !user || !pass) {
  console.error("Set WORDPRESS_URL, WP_IMPORT_USER and WP_IMPORT_APP_PASSWORD in .env.local, or upload the file at Tools → Import Content.");
  process.exit(1);
}
const auth = `Basic ${Buffer.from(`${user}:${pass.replace(/\s+/g, "")}`).toString("base64")}`;

async function request(url, init, label) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, init).catch((e) => ({ ok: false, status: 0, json: async () => ({ message: String(e) }) }));
    if (res.ok || attempt === 3 || (res.status >= 400 && res.status < 500)) {
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(`${label}: WordPress answered ${res.status}: ${body.message ?? JSON.stringify(body)}`);
      return body;
    }
    console.warn(`  ${label}: WordPress answered ${res.status}, retrying…`);
  }
}

// Upload local photos once; remember their Media Library IDs next to the data file.
const cacheFile = `${filePath}.media.json`;
const media = fs.existsSync(cacheFile) ? JSON.parse(fs.readFileSync(cacheFile, "utf8")) : {};
const toUpload = [...new Set(rows.filter((r) => r.image && !r.image_id && !media[r.image]).map((r) => r.image))];
for (const [n, name] of toUpload.entries()) {
  const ext = path.extname(name).toLowerCase();
  const body = await request(
    `${base}/wp-json/wp/v2/media`,
    {
      method: "POST",
      headers: {
        Authorization: auth,
        "Content-Type": IMAGE_TYPES[ext],
        "Content-Disposition": `attachment; filename="${path.basename(name).replace(/"/g, "")}"`,
      },
      body: fs.readFileSync(path.join(imagesDir, name)),
    },
    `photo ${name}`,
  ).catch((e) => {
    fs.writeFileSync(cacheFile, JSON.stringify(media, null, 2));
    console.error(e.message);
    console.error("Photos uploaded so far are remembered; run the same command again to continue.");
    process.exit(1);
  });
  media[name] = body.id;
  if ((n + 1) % 25 === 0 || n === toUpload.length - 1) {
    fs.writeFileSync(cacheFile, JSON.stringify(media, null, 2));
    console.log(`photos: ${n + 1} of ${toUpload.length} uploaded`);
  }
}

const entries = rows.map(({ image, ...r }) => (image && !r.image_id ? { ...r, image_id: media[image] } : r));
const totals = { created: 0, updated: 0, skipped: 0, errors: 0 };
for (let start = 0; start < entries.length; start += BATCH) {
  const chunk = entries.slice(start, start + BATCH);
  const label = `${start + 1}–${start + chunk.length} of ${entries.length}`;
  let body;
  try {
    body = await request(
      `${base}/wp-json/vcf/v1/import/${type}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: auth },
        body: JSON.stringify({ entries: chunk, update: flag("update"), publish: flag("publish") }),
      },
      label,
    );
  } catch (e) {
    console.error(e.message);
    console.error("Batches already sent are saved; run the same command again to continue (existing entries are skipped).");
    process.exit(1);
  }
  for (const k of ["created", "updated", "skipped"]) totals[k] += body[k] ?? 0;
  totals.errors += body.errors?.length ?? 0;
  console.log(`${label}: ${body.created} created, ${body.updated} updated, ${body.skipped} skipped`);
  for (const e of body.errors ?? []) console.warn(`  ! ${e}`);
}
console.log(`done: ${totals.created} created, ${totals.updated} updated, ${totals.skipped} skipped, ${totals.errors} problems`);
if (type !== "map-pins" && !flag("publish") && totals.created) console.log("New entries are drafts: review and publish them in WordPress.");

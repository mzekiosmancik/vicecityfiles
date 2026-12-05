#!/usr/bin/env node
/**
 * Send src/data/map-leonida.json to WordPress (needs the VCF Map Tools plugin and ACF).
 *
 *   node scripts/map/import-wp.mjs            # dry run: shows what would be sent
 *   node scripts/map/import-wp.mjs --send     # create new locations, leave existing ones alone
 *   node scripts/map/import-wp.mjs --send --update   # also refresh existing ones (fixed positions are kept)
 *
 * Reads from .env.local (never paste these anywhere else):
 *   WORDPRESS_URL=https://cms.vicecityfiles.com     (or WORDPRESS_GRAPHQL_ENDPOINT, which it derives from)
 *   WP_IMPORT_USER=your-editor-username
 *   WP_IMPORT_APP_PASSWORD=xxxx xxxx xxxx xxxx xxxx xxxx   (Users → Profile → Application Passwords)
 *
 * No credentials? Upload the JSON at WordPress → Tools → Import Map Data instead (fine for small
 * files; a few thousand pins can run past the server's time limit there, so prefer this script).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const args = process.argv.slice(2);
const send = args.includes("--send");
const update = args.includes("--update");

// Minimal .env.local reader (no dependency).
const envFile = path.join(root, ".env.local");
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, "$2");
  }
}

const data = JSON.parse(fs.readFileSync(path.join(root, "src/data/map-leonida.json"), "utf8"));
const base = (process.env.WORDPRESS_URL || (process.env.WORDPRESS_GRAPHQL_ENDPOINT || "").replace(/\/graphql\/?$/, "")).replace(/\/$/, "");

console.log(`${data.groups.length} groups, ${data.categories.length} categories, ${data.locations.length} locations`);
console.log(`target: ${base || "(WORDPRESS_URL not set)"}${update ? "  [update existing]" : ""}`);

if (!send) {
  console.log("dry run. Add --send to import.");
  process.exit(0);
}

const user = process.env.WP_IMPORT_USER;
const pass = process.env.WP_IMPORT_APP_PASSWORD;
if (!base || !user || !pass) {
  console.error("Set WORDPRESS_URL, WP_IMPORT_USER and WP_IMPORT_APP_PASSWORD in .env.local, or use Tools → Import Map Data.");
  process.exit(1);
}

// Send locations in batches so one request stays well inside PHP's time limit. Groups and categories
// go with every batch (the importer needs them to file each pin; re-sending them is harmless).
const BATCH = Number(process.env.WP_IMPORT_BATCH) || 150;
const totals = { created: 0, updated: 0, skipped: 0 };
const auth = `Basic ${Buffer.from(`${user}:${pass.replace(/\s+/g, "")}`).toString("base64")}`;
for (let start = 0; start < data.locations.length; start += BATCH) {
  const chunk = { ...data, locations: data.locations.slice(start, start + BATCH) };
  const label = `${start + 1}–${start + chunk.locations.length} of ${data.locations.length}`;
  let res;
  for (let attempt = 1; ; attempt++) {
    res = await fetch(`${base}/wp-json/vcf/v1/map/import${update ? "?update=1" : ""}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: auth },
      body: JSON.stringify(chunk),
    }).catch((e) => ({ ok: false, status: 0, json: async () => ({ message: String(e) }) }));
    if (res.ok || attempt === 3 || (res.status >= 400 && res.status < 500)) break;
    console.warn(`  ${label}: WordPress answered ${res.status}, retrying…`);
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error(`${label}: WordPress answered ${res.status}:`, body.message ?? body);
    console.error("Already sent batches are saved; run the same command again to continue (existing pins are skipped).");
    process.exit(1);
  }
  for (const k of Object.keys(totals)) totals[k] += body[k] ?? 0;
  console.log(`${label}: ${body.created} created, ${body.updated} updated, ${body.skipped} skipped`);
  for (const e of body.errors ?? []) console.warn("  !", e);
}
console.log(`done: ${totals.created} created, ${totals.updated} updated, ${totals.skipped} skipped`);

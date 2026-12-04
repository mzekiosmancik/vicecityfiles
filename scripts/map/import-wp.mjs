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
 * No credentials? Upload the JSON at WordPress → Tools → Import Map Data instead.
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

const res = await fetch(`${base}/wp-json/vcf/v1/map/import${update ? "?update=1" : ""}`, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Authorization: `Basic ${Buffer.from(`${user}:${pass.replace(/\s+/g, "")}`).toString("base64")}`,
  },
  body: JSON.stringify(data),
});
const body = await res.json().catch(() => ({}));
if (!res.ok) {
  console.error(`WordPress answered ${res.status}:`, body.message ?? body);
  process.exit(1);
}
console.log(
  `groups ${body.groups}, categories ${body.categories}; locations: ${body.created} created, ${body.updated} updated, ${body.skipped} skipped`,
);
for (const e of body.errors ?? []) console.warn("  !", e);

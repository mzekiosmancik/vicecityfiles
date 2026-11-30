#!/usr/bin/env node
/**
 * Cut full-size map art into a {z}/{x}/{y}.webp raster tile pyramid for MapLibre.
 *
 *   node scripts/map/make-tiles.mjs <art.png> <outDir> [--min 8] [--max 13] [--bg #07131f]
 *
 * The art is placed exactly where src/lib/map-data.ts → artBounds() puts it: centred on
 * lat/lng 0, longer side spanning one degree. Every tile in the grid is written, open sea included
 * (a flat tile is ~100 bytes): missing tiles 404 and keep MapLibre's `load` event from firing.
 * Runs locally with the repo's sharp (Node 18+). Don't run it during the Hostinger build.
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const args = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? dflt : args[i + 1];
};
const [input, outDir] = args.filter((a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1].startsWith("--")));
if (!input || !outDir) {
  console.error("usage: make-tiles.mjs <art.png> <outDir> [--min 8] [--max 13] [--bg #07131f]");
  process.exit(1);
}
const minZ = Number(opt("min", 8));
const maxZ = Number(opt("max", 13));
const bgHex = opt("bg", "#07131f");
const bg = [1, 3, 5].map((i) => parseInt(bgHex.slice(i, i + 2), 16));
const TILE = 256;

const meta = await sharp(input).metadata();
const W = meta.width;
const H = meta.height;
const long = Math.max(W, H);
const halfW = W / long / 2;
const halfH = H / long / 2;
const bounds = { west: -halfW, east: halfW, north: halfH, south: -halfH };

const worldX = (lng, z) => ((lng + 180) / 360) * TILE * 2 ** z;
const worldY = (lat, z) => {
  const r = (lat * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(Math.PI / 4 + r / 2)) / Math.PI) / 2) * TILE * 2 ** z;
};

let written = 0;
for (let z = minZ; z <= maxZ; z++) {
  const x0 = worldX(bounds.west, z);
  const x1 = worldX(bounds.east, z);
  const y0 = worldY(bounds.north, z);
  const y1 = worldY(bounds.south, z);
  const tx0 = Math.floor(x0 / TILE);
  const ty0 = Math.floor(y0 / TILE);
  const tx1 = Math.floor((x1 - 1e-9) / TILE);
  const ty1 = Math.floor((y1 - 1e-9) / TILE);
  const cw = (tx1 - tx0 + 1) * TILE;
  const ch = (ty1 - ty0 + 1) * TILE;
  const artW = Math.max(1, Math.round(x1 - x0));
  const artH = Math.max(1, Math.round(y1 - y0));

  const scaled = await sharp(input).removeAlpha().resize(artW, artH, { fit: "fill", kernel: "lanczos3" }).toBuffer();
  const { data } = await sharp({ create: { width: cw, height: ch, channels: 3, background: { r: bg[0], g: bg[1], b: bg[2] } } })
    .composite([{ input: scaled, left: Math.round(x0 - tx0 * TILE), top: Math.round(y0 - ty0 * TILE) }])
    .removeAlpha() // composite always outputs RGBA; the tile loop below expects 3 channels
    .raw()
    .toBuffer({ resolveWithObject: true });

  for (let tx = tx0; tx <= tx1; tx++) {
    for (let ty = ty0; ty <= ty1; ty++) {
      const tile = Buffer.alloc(TILE * TILE * 3);
      const ox = (tx - tx0) * TILE;
      const oy = (ty - ty0) * TILE;
      for (let row = 0; row < TILE; row++) {
        const start = ((oy + row) * cw + ox) * 3;
        data.copy(tile, row * TILE * 3, start, start + TILE * 3);
      }
      const dir = path.join(outDir, String(z), String(tx));
      fs.mkdirSync(dir, { recursive: true });
      await sharp(tile, { raw: { width: TILE, height: TILE, channels: 3 } })
        .webp({ quality: 82 })
        .toFile(path.join(dir, `${ty}.webp`));
      written++;
    }
  }
  console.log(`z${z}: ${tx1 - tx0 + 1}×${ty1 - ty0 + 1} grid, art ${artW}×${artH}px`);
}
console.log(`done: ${written} tiles written → ${outDir}`);

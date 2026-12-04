import { readFile } from "node:fs/promises";
import path from "node:path";

/*
 * MapLibre GL 6 runs its tile/marker work in a module Web Worker that it loads from a separate
 * file. Webpack doesn't copy that file, so serve it here (rendered once at build time) and point
 * MapLibre at it with setWorkerUrl() in map-canvas.tsx.
 */

export const dynamic = "force-static";
export const runtime = "nodejs";

export async function GET() {
  const file = path.join(process.cwd(), "node_modules", "maplibre-gl", "dist", "maplibre-gl-worker.mjs");
  const code = await readFile(file);
  return new Response(new Uint8Array(code), {
    headers: {
      "Content-Type": "text/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
    },
  });
}

import { NextResponse, type NextRequest } from "next/server";
import { accounts } from "@/lib/account/backend";
import { jsonError, makeRateLimiter, withSession } from "@/lib/account/http";
import type { MapProgressResponse } from "@/lib/account/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAP_RE = /^[a-z0-9_-]{1,64}$/;
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_BATCH = 500;
const writes = makeRateLimiter(60, 60_000); // 60 writes per user per minute

type Ctx = { params: Promise<{ map: string }> };

const ok = (found: string[]) =>
  NextResponse.json({ found } satisfies MapProgressResponse, { headers: { "Cache-Control": "no-store" } });

function cleanIds(value: unknown): string[] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > MAX_BATCH) return null;
  const ids = value.map(String);
  return ids.every((id) => ID_RE.test(id)) ? [...new Set(ids)] : null;
}

export async function GET(request: NextRequest, { params }: Ctx) {
  const { map } = await params;
  if (!MAP_RE.test(map)) return jsonError("Unknown map.", 400);
  return withSession(request, async (s) => ok(await accounts().getProgress(s.userId, map)), "get progress");
}

/** PATCH { add?: string[], remove?: string[] } → the full found list after the change. */
export async function PATCH(request: NextRequest, { params }: Ctx) {
  const { map } = await params;
  if (!MAP_RE.test(map)) return jsonError("Unknown map.", 400);
  return withSession(
    request,
    async (s) => {
      if (writes(String(s.userId))) return jsonError("Too many changes at once. Try again shortly.", 429);
      const body = (await request.json().catch(() => null)) as { add?: unknown; remove?: unknown } | null;
      const add = cleanIds(body?.add);
      const remove = cleanIds(body?.remove);
      if (!add || !remove) return jsonError("Invalid progress update.", 400);
      return ok(await accounts().patchProgress(s.userId, map, { add, remove }));
    },
    "patch progress",
  );
}

/** DELETE — reset all progress on this map. */
export async function DELETE(request: NextRequest, { params }: Ctx) {
  const { map } = await params;
  if (!MAP_RE.test(map)) return jsonError("Unknown map.", 400);
  return withSession(
    request,
    async (s) => {
      await accounts().resetProgress(s.userId, map);
      return ok([]);
    },
    "reset progress",
  );
}

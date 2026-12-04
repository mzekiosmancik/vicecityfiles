import { NextResponse, type NextRequest } from "next/server";
import { jsonError, sameOrigin } from "@/lib/account/http";
import { clearSessionCookie } from "@/lib/account/session";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return jsonError("Forbidden.", 403);
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  return res;
}

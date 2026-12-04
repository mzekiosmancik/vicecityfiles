import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { AccountError } from "@/lib/account/backend";
import { getSession, type Session } from "@/lib/account/session";
import { SITE } from "@/lib/constants";

/** The site's public origin, used for sign-in links and OAuth redirect URIs. */
export function siteOrigin(): string {
  return SITE.url.replace(/\/+$/, "");
}

/** Only same-site relative paths are allowed as post-sign-in destinations. */
export function safeNext(value: unknown, fallback = "/account"): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return fallback;
  }
  return value.slice(0, 500);
}

export function clientIp(request: NextRequest): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

/**
 * CSRF guard for state-changing requests: the browser must say the request came from this site.
 * The session cookie is SameSite=Lax as a second layer.
 */
export function sameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return request.headers.get("sec-fetch-site") === "same-origin";
  try {
    const host = new URL(origin).host;
    return host === request.nextUrl.host || host === request.headers.get("host") || host === new URL(siteOrigin()).host;
  } catch {
    return false;
  }
}

export const jsonError = (message: string, status: number) =>
  NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });

export function handleError(error: unknown, label: string) {
  if (error instanceof AccountError) return jsonError(error.message, error.status);
  console.error(`[accounts] ${label}`, error instanceof Error ? error.message : error);
  return jsonError("Something went wrong. Please try again.", 500);
}

/** Runs a handler with the signed-in session, or answers 401. Mutations also need same-origin. */
export async function withSession(
  request: NextRequest,
  handler: (session: Session) => Promise<NextResponse>,
  label: string,
): Promise<NextResponse> {
  if (request.method !== "GET" && !sameOrigin(request)) return jsonError("Forbidden.", 403);
  const session = await getSession();
  if (!session) return jsonError("Sign in first.", 401);
  try {
    return await handler(session);
  } catch (error) {
    return handleError(error, label);
  }
}

/** Best-effort in-memory limiter (per server instance), in front of the WordPress limits. */
export function makeRateLimiter(max: number, windowMs: number) {
  const hits = new Map<string, number[]>();
  return (key: string): boolean => {
    const now = Date.now();
    const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
    recent.push(now);
    hits.set(key, recent);
    if (hits.size > 5_000) hits.clear();
    return recent.length > max;
  };
}

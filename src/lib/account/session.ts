import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";

/**
 * Signed session cookie: base64url(JSON payload) + "." + base64url(HMAC-SHA256). It carries only
 * the WordPress user id and timestamps; everything else is fetched from WordPress when needed.
 * Built on node:crypto so it runs on Hostinger's Node 18 without extra dependencies.
 */

export const SESSION_COOKIE = "vcf_session";
const MAX_AGE_S = 30 * 24 * 60 * 60; // 30 days
const RENEW_AFTER_S = 7 * 24 * 60 * 60; // slide the expiry once a week of use

interface SessionPayload {
  uid: number;
  iat: number;
  exp: number;
}

export interface Session {
  userId: number;
  issuedAt: number;
  expiresAt: number;
}

const DEV_SECRET = "dev-only-insecure-secret-change-me-dev-only-insecure";

function secret(): string {
  const value = process.env.AUTH_SECRET;
  if (value && value.length >= 32) return value;
  if (process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET must be set (at least 32 characters) to use accounts.");
  }
  return DEV_SECRET;
}

export function isAuthConfigured(): boolean {
  return process.env.NODE_ENV !== "production" || (process.env.AUTH_SECRET?.length ?? 0) >= 32;
}

const b64url = (buf: Buffer) => buf.toString("base64url");
const sign = (data: string) => b64url(createHmac("sha256", secret()).update(data).digest());

export function encodeSession(userId: number, now = Math.floor(Date.now() / 1000)): string {
  const payload: SessionPayload = { uid: userId, iat: now, exp: now + MAX_AGE_S };
  const data = b64url(Buffer.from(JSON.stringify(payload)));
  return `${data}.${sign(data)}`;
}

export function decodeSession(value: string | undefined): Session | null {
  if (!value) return null;
  const [data, sig] = value.split(".");
  if (!data || !sig) return null;

  const expected = Buffer.from(sign(data));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;

  try {
    const payload = JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as SessionPayload;
    if (!Number.isInteger(payload.uid) || payload.uid <= 0) return null;
    if (payload.exp <= Math.floor(Date.now() / 1000)) return null;
    return { userId: payload.uid, issuedAt: payload.iat, expiresAt: payload.exp };
  } catch {
    return null;
  }
}

/** The signed-in session for this request, or null. */
export async function getSession(): Promise<Session | null> {
  const store = await cookies();
  return decodeSession(store.get(SESSION_COOKIE)?.value);
}

export function shouldRenew(session: Session): boolean {
  return Math.floor(Date.now() / 1000) - session.issuedAt > RENEW_AFTER_S;
}

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

export function setSessionCookie(res: NextResponse, userId: number) {
  res.cookies.set(SESSION_COOKIE, encodeSession(userId), { ...cookieOptions, maxAge: MAX_AGE_S });
}

export function clearSessionCookie(res: NextResponse) {
  res.cookies.set(SESSION_COOKIE, "", { ...cookieOptions, maxAge: 0 });
}

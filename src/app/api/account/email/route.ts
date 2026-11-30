import { NextResponse, type NextRequest } from "next/server";
import { accounts, accountsEnabled } from "@/lib/account/backend";
import { clientIp, handleError, jsonError, makeRateLimiter, safeNext, sameOrigin, siteOrigin } from "@/lib/account/http";
import { sendSignInLink } from "@/services/mailer";

export const runtime = "nodejs";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const perIp = makeRateLimiter(10, 60 * 60_000); // 10 sign-in emails per IP per hour

/** POST { email, next } — emails a one-time sign-in link. Always answers "check your email". */
export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return jsonError("Forbidden.", 403);
  if (!accountsEnabled()) return jsonError("Accounts open soon.", 503);

  let body: { email?: unknown; next?: unknown; company?: unknown };
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid request.", 400);
  }
  if (typeof body.company === "string" && body.company.trim()) return NextResponse.json({ ok: true }); // honeypot

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) return jsonError("Enter a valid email address.", 400);
  if (perIp(clientIp(request))) return jsonError("Too many attempts. Try again later.", 429);

  try {
    const backend = accounts();
    const token = await backend.issueToken(email);
    if (token) {
      const link = new URL("/api/account/verify", siteOrigin());
      link.searchParams.set("token", token);
      link.searchParams.set("next", safeNext(body.next));
      if (backend.kind === "dev-file") {
        // Local stand-in accounts: never email real or made-up addresses; print the link instead.
        console.info(`\n[accounts] Dev sign-in link for ${email}:\n${link.toString()}\n`);
      } else {
        await sendSignInLink(email, link.toString());
      }
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleError(error, "email link");
  }
}

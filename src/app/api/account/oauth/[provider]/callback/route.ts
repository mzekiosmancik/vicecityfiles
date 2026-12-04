import { NextResponse, type NextRequest } from "next/server";
import { accounts, AccountError } from "@/lib/account/backend";
import { safeNext, siteOrigin } from "@/lib/account/http";
import { finishOAuth, isProvider, OAUTH_COOKIE, type OAuthStart } from "@/lib/account/oauth";
import { setSessionCookie } from "@/lib/account/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The provider sends the visitor back here with ?code&state. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const fail = (code: string) => {
    const res = NextResponse.redirect(new URL(`/account?error=${code}`, siteOrigin()));
    res.cookies.set(OAUTH_COOKIE, "", { path: "/api/account/oauth", maxAge: 0 });
    return res;
  };

  let saved: OAuthStart["cookie"] | null = null;
  try {
    saved = JSON.parse(request.cookies.get(OAUTH_COOKIE)?.value ?? "null");
  } catch {
    saved = null;
  }

  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  if (request.nextUrl.searchParams.get("error")) return fail("cancelled");
  if (!isProvider(provider) || !saved || saved.provider !== provider || !code || !state || state !== saved.state) {
    return fail("oauth_state");
  }

  try {
    const redirectUri = `${siteOrigin()}/api/account/oauth/${provider}/callback`;
    const identity = await finishOAuth(provider, code, redirectUri, saved.verifier);
    const user = await accounts().oauthUser(identity);

    const next = safeNext(saved.next);
    const res = NextResponse.redirect(new URL(`${next}${next.includes("?") ? "&" : "?"}account=signed_in`, siteOrigin()));
    res.cookies.set(OAUTH_COOKIE, "", { path: "/api/account/oauth", maxAge: 0 });
    setSessionCookie(res, user.id);
    return res;
  } catch (error) {
    if (error instanceof AccountError && error.code === "vcf_unverified") return fail("email_unverified");
    if (error instanceof AccountError && error.code === "vcf_staff") return fail("staff_account");
    console.error(`[accounts] ${provider} callback`, error instanceof Error ? error.message : error);
    return fail("oauth_failed");
  }
}

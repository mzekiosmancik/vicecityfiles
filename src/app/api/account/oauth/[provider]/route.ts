import { NextResponse, type NextRequest } from "next/server";
import { accountsEnabled } from "@/lib/account/backend";
import { safeNext, siteOrigin } from "@/lib/account/http";
import { isProvider, OAUTH_COOKIE, providerConfigured, startOAuth } from "@/lib/account/oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/account/oauth/google|discord?next=/map — sends the visitor to the provider. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  if (!isProvider(provider) || !providerConfigured(provider) || !accountsEnabled()) {
    return NextResponse.redirect(new URL("/account?error=provider_unavailable", siteOrigin()));
  }

  const redirectUri = `${siteOrigin()}/api/account/oauth/${provider}/callback`;
  const start = startOAuth(provider, redirectUri, safeNext(request.nextUrl.searchParams.get("next")));

  const res = NextResponse.redirect(start.url);
  res.cookies.set(OAUTH_COOKIE, JSON.stringify(start.cookie), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/account/oauth",
    maxAge: 10 * 60,
  });
  return res;
}

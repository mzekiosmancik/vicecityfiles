import { NextResponse, type NextRequest } from "next/server";
import { accounts, AccountError } from "@/lib/account/backend";
import { safeNext, siteOrigin } from "@/lib/account/http";
import { setSessionCookie } from "@/lib/account/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET ?token&next — the link from the sign-in email. Signs in, then returns to `next`. */
export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token") ?? "";
  const next = safeNext(request.nextUrl.searchParams.get("next"));

  try {
    const user = await accounts().redeemToken(token);
    const res = NextResponse.redirect(new URL(withFlag(next, "signed_in"), siteOrigin()));
    setSessionCookie(res, user.id);
    return res;
  } catch (error) {
    const code = error instanceof AccountError && error.status < 500 ? "link_invalid" : "unavailable";
    if (!(error instanceof AccountError)) console.error("[accounts] verify", error);
    return NextResponse.redirect(new URL(`/account?error=${code}`, siteOrigin()));
  }
}

function withFlag(path: string, flag: string) {
  return `${path}${path.includes("?") ? "&" : "?"}account=${flag}`;
}

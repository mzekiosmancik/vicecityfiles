import { NextResponse, type NextRequest } from "next/server";
import { accounts, accountsEnabled } from "@/lib/account/backend";
import { handleError, jsonError, withSession } from "@/lib/account/http";
import { providerConfigured } from "@/lib/account/oauth";
import { clearSessionCookie, getSession, setSessionCookie, shouldRenew } from "@/lib/account/session";
import { DISPLAY_NAME_MAX, DISPLAY_NAME_MIN, type AccountMeResponse } from "@/lib/account/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/** GET — the signed-in user (or null) and which sign-in providers are available. */
export async function GET() {
  const providers = { google: providerConfigured("google"), discord: providerConfigured("discord") };
  const session = accountsEnabled() ? await getSession() : null;
  if (!session) return NextResponse.json({ user: null, providers } satisfies AccountMeResponse, { headers: NO_STORE });

  try {
    const user = await accounts().getUser(session.userId);
    const res = NextResponse.json({ user, providers } satisfies AccountMeResponse, { headers: NO_STORE });
    if (!user) clearSessionCookie(res); // account was deleted
    else if (shouldRenew(session)) setSessionCookie(res, user.id);
    return res;
  } catch (error) {
    return handleError(error, "me");
  }
}

/** PATCH { displayName } */
export async function PATCH(request: NextRequest) {
  return withSession(
    request,
    async (session) => {
      const body = (await request.json().catch(() => ({}))) as { displayName?: unknown };
      const name = typeof body.displayName === "string" ? body.displayName.replace(/\s+/g, " ").trim() : "";
      if (name.length < DISPLAY_NAME_MIN || name.length > DISPLAY_NAME_MAX) {
        return jsonError(`Display names are ${DISPLAY_NAME_MIN}–${DISPLAY_NAME_MAX} characters.`, 400);
      }
      const user = await accounts().updateDisplayName(session.userId, name);
      return NextResponse.json({ user }, { headers: NO_STORE });
    },
    "update profile",
  );
}

/** DELETE — permanently deletes the account and its map data, then signs out. */
export async function DELETE(request: NextRequest) {
  return withSession(
    request,
    async (session) => {
      await accounts().deleteUser(session.userId);
      const res = NextResponse.json({ ok: true }, { headers: NO_STORE });
      clearSessionCookie(res);
      return res;
    },
    "delete account",
  );
}

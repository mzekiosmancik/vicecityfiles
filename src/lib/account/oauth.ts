import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type { OAuthIdentity } from "@/lib/account/backend";
import type { OAuthProviderId } from "@/lib/account/types";

/**
 * Google and Discord sign-in (OAuth 2 authorization-code flow, confidential client, plus PKCE where
 * supported). Plain fetch + node:crypto: no extra dependencies, works on Node 18.
 */

interface ProviderConfig {
  label: string;
  clientId?: string;
  clientSecret?: string;
  authorizeUrl: string;
  tokenUrl: string;
  scope: string;
  pkce: boolean;
  extraParams?: Record<string, string>;
  fetchIdentity(accessToken: string): Promise<Omit<OAuthIdentity, "provider">>;
}

const PROVIDERS: Record<OAuthProviderId, ProviderConfig> = {
  google: {
    label: "Google",
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    authorizeUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: "https://oauth2.googleapis.com/token",
    scope: "openid email profile",
    pkce: true,
    extraParams: { prompt: "select_account" },
    async fetchIdentity(accessToken) {
      const res = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: "no-store",
      });
      if (!res.ok) throw new Error(`Google userinfo ${res.status}`);
      const u = (await res.json()) as { sub: string; email?: string; email_verified?: boolean; name?: string };
      return { subject: u.sub, email: u.email ?? null, emailVerified: u.email_verified === true, name: u.name ?? null };
    },
  },
  discord: {
    label: "Discord",
    clientId: process.env.DISCORD_CLIENT_ID,
    clientSecret: process.env.DISCORD_CLIENT_SECRET,
    authorizeUrl: "https://discord.com/oauth2/authorize",
    tokenUrl: "https://discord.com/api/oauth2/token",
    scope: "identify email",
    pkce: false,
    extraParams: { prompt: "none" },
    async fetchIdentity(accessToken) {
      const res = await fetch("https://discord.com/api/users/@me", {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: "no-store",
      });
      if (!res.ok) throw new Error(`Discord user ${res.status}`);
      const u = (await res.json()) as {
        id: string;
        email?: string | null;
        verified?: boolean;
        global_name?: string | null;
        username?: string;
      };
      return {
        subject: u.id,
        email: u.email ?? null,
        emailVerified: u.verified === true,
        name: u.global_name || u.username || null,
      };
    },
  },
};

export function isProvider(value: string): value is OAuthProviderId {
  return value === "google" || value === "discord";
}

export function providerConfigured(id: OAuthProviderId): boolean {
  const p = PROVIDERS[id];
  return Boolean(p.clientId && p.clientSecret);
}

export function providerLabel(id: OAuthProviderId): string {
  return PROVIDERS[id].label;
}

export const OAUTH_COOKIE = "vcf_oauth";

export interface OAuthStart {
  url: string;
  /** Saved in a short-lived httpOnly cookie and checked on the callback. */
  cookie: { provider: OAuthProviderId; state: string; verifier: string | null; next: string };
}

export function startOAuth(id: OAuthProviderId, redirectUri: string, next: string): OAuthStart {
  const p = PROVIDERS[id];
  const state = randomBytes(24).toString("base64url");
  const verifier = p.pkce ? randomBytes(32).toString("base64url") : null;

  const url = new URL(p.authorizeUrl);
  url.searchParams.set("client_id", p.clientId!);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", p.scope);
  url.searchParams.set("state", state);
  if (verifier) {
    url.searchParams.set("code_challenge", createHash("sha256").update(verifier).digest("base64url"));
    url.searchParams.set("code_challenge_method", "S256");
  }
  for (const [k, v] of Object.entries(p.extraParams ?? {})) url.searchParams.set(k, v);

  return { url: url.toString(), cookie: { provider: id, state, verifier, next } };
}

export async function finishOAuth(
  id: OAuthProviderId,
  code: string,
  redirectUri: string,
  verifier: string | null,
): Promise<OAuthIdentity> {
  const p = PROVIDERS[id];
  const form = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: redirectUri,
    client_id: p.clientId!,
    client_secret: p.clientSecret!,
  });
  if (verifier) form.set("code_verifier", verifier);

  const res = await fetch(p.tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: form,
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`${p.label} token exchange ${res.status}`);
  const { access_token } = (await res.json()) as { access_token?: string };
  if (!access_token) throw new Error(`${p.label} returned no access token`);

  return { provider: id, ...(await p.fetchIdentity(access_token)) };
}

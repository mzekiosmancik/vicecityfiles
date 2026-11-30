import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import type { AccountUser, MapProgressPatch, OAuthProviderId } from "@/lib/account/types";

/**
 * Where accounts live. In production this is WordPress (the `vcf-accounts` plugin, called server to
 * server with a shared secret). In local development without that secret, a small JSON file stands
 * in for WordPress so the whole sign-in and sync flow can be tried without touching the live CMS.
 */

export class AccountError extends Error {
  constructor(
    message: string,
    readonly status = 400,
    readonly code = "account_error",
  ) {
    super(message);
  }
}

export interface OAuthIdentity {
  provider: OAuthProviderId;
  subject: string;
  email: string | null;
  emailVerified: boolean;
  name: string | null;
}

export interface AccountsBackend {
  readonly kind: "wordpress" | "dev-file";
  /** A one-time sign-in token for this email, or null when sign-in isn't allowed (answer like success). */
  issueToken(email: string): Promise<string | null>;
  redeemToken(token: string): Promise<AccountUser>;
  oauthUser(identity: OAuthIdentity): Promise<AccountUser>;
  getUser(id: number): Promise<AccountUser | null>;
  updateDisplayName(id: number, displayName: string): Promise<AccountUser>;
  deleteUser(id: number): Promise<void>;
  exportUser(id: number): Promise<unknown>;
  getProgress(id: number, map: string): Promise<string[]>;
  patchProgress(id: number, map: string, patch: MapProgressPatch): Promise<string[]>;
  resetProgress(id: number, map: string): Promise<void>;
}

/* ---------------------------------------------------------------------------------------------- */
/* WordPress                                                                                       */
/* ---------------------------------------------------------------------------------------------- */

function wpBase(): string {
  const explicit = process.env.WORDPRESS_URL;
  if (explicit) return explicit.replace(/\/+$/, "");
  const host = process.env.WORDPRESS_HOSTNAME || "cms.vicecityfiles.com";
  return `https://${host}`;
}

async function wp<T>(method: string, route: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${wpBase()}/wp-json/vcf/v1${route}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        "X-VCF-Secret": process.env.VCF_WP_SHARED_SECRET ?? "",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    console.error("[accounts] WordPress unreachable", error instanceof Error ? error.message : error);
    throw new AccountError("Accounts are unavailable right now. Please try again.", 503, "unavailable");
  }

  const data = (await res.json().catch(() => null)) as (T & { message?: string; code?: string }) | null;
  if (!res.ok) {
    if (res.status >= 500 || res.status === 403) {
      console.error("[accounts] WordPress error", res.status, data?.code, data?.message);
      throw new AccountError("Accounts are unavailable right now. Please try again.", 503, "unavailable");
    }
    throw new AccountError(data?.message || "Something went wrong.", res.status, data?.code || "account_error");
  }
  return data as T;
}

const wordpressBackend: AccountsBackend = {
  kind: "wordpress",
  async issueToken(email) {
    const { token } = await wp<{ token: string | null }>("POST", "/auth/token", { email });
    return token;
  },
  async redeemToken(token) {
    return (await wp<{ user: AccountUser }>("POST", "/auth/redeem", { token })).user;
  },
  async oauthUser(identity) {
    return (await wp<{ user: AccountUser }>("POST", "/auth/oauth-user", identity)).user;
  },
  async getUser(id) {
    try {
      return (await wp<{ user: AccountUser }>("GET", `/users/${id}`)).user;
    } catch (error) {
      if (error instanceof AccountError && error.status === 404) return null;
      throw error;
    }
  },
  async updateDisplayName(id, displayName) {
    return (await wp<{ user: AccountUser }>("PATCH", `/users/${id}`, { displayName })).user;
  },
  async deleteUser(id) {
    await wp("DELETE", `/users/${id}`);
  },
  async exportUser(id) {
    return wp("GET", `/users/${id}/export`);
  },
  async getProgress(id, map) {
    return (await wp<{ found: string[] }>("GET", `/users/${id}/progress/${map}`)).found;
  },
  async patchProgress(id, map, patch) {
    return (await wp<{ found: string[] }>("PATCH", `/users/${id}/progress/${map}`, patch)).found;
  },
  async resetProgress(id, map) {
    await wp("DELETE", `/users/${id}/progress/${map}`);
  },
};

/* ---------------------------------------------------------------------------------------------- */
/* Local development stand-in (JSON file, never used in production)                               */
/* ---------------------------------------------------------------------------------------------- */

interface DevUser extends AccountUser {
  google?: string;
  discord?: string;
  nameSet?: boolean;
}
interface DevDb {
  nextId: number;
  users: DevUser[];
  tokens: { hash: string; email: string; expiresAt: number; used: boolean }[];
  progress: Record<string, Record<string, Record<string, string>>>; // userId → map → locationId → foundAt
}

const DEV_FILE = path.join(process.cwd(), ".data", "accounts-dev.json");
let devQueue: Promise<unknown> = Promise.resolve();

async function devTx<T>(fn: (db: DevDb) => T | Promise<T>): Promise<T> {
  const run = devQueue.then(async () => {
    let db: DevDb;
    try {
      db = JSON.parse(await fs.readFile(DEV_FILE, "utf8")) as DevDb;
    } catch {
      db = { nextId: 101, users: [], tokens: [], progress: {} };
    }
    const result = await fn(db);
    await fs.mkdir(path.dirname(DEV_FILE), { recursive: true });
    await fs.writeFile(DEV_FILE, JSON.stringify(db, null, 2));
    return result;
  });
  devQueue = run.catch(() => undefined);
  return run;
}

const publicUser = ({ google, discord, nameSet, ...user }: DevUser): AccountUser => ({
  ...user,
  providers: [google ? "google" : null, discord ? "discord" : null].filter(Boolean) as OAuthProviderId[],
});

function devFindOrCreate(db: DevDb, email: string): DevUser {
  let user = db.users.find((u) => u.email === email);
  if (!user) {
    const id = db.nextId++;
    user = { id, email, displayName: `Investigator #${id}`, createdAt: new Date().toISOString(), providers: [] };
    db.users.push(user);
  }
  return user;
}

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

const devBackend: AccountsBackend = {
  kind: "dev-file",
  issueToken: (email) =>
    devTx((db) => {
      const token = randomBytes(32).toString("hex");
      db.tokens = db.tokens.filter((t) => t.expiresAt > Date.now() - 86_400_000);
      db.tokens.push({ hash: sha256(token), email, expiresAt: Date.now() + 15 * 60_000, used: false });
      return token;
    }),
  redeemToken: (token) =>
    devTx((db) => {
      const row = db.tokens.find((t) => t.hash === sha256(token) && !t.used && t.expiresAt > Date.now());
      if (!row) throw new AccountError("This sign-in link is invalid or has expired.", 400, "vcf_bad_token");
      row.used = true;
      return publicUser(devFindOrCreate(db, row.email));
    }),
  oauthUser: (identity) =>
    devTx((db) => {
      const key = identity.provider;
      let user = db.users.find((u) => u[key] === identity.subject);
      if (!user) {
        if (!identity.email || !identity.emailVerified) {
          throw new AccountError("Your account needs a verified email address.", 400, "vcf_unverified");
        }
        user = devFindOrCreate(db, identity.email.toLowerCase());
      }
      user[key] = identity.subject;
      if (identity.name && !user.nameSet && user.displayName === `Investigator #${user.id}`) {
        user.displayName = identity.name.slice(0, 40);
      }
      return publicUser(user);
    }),
  getUser: (id) =>
    devTx((db) => {
      const user = db.users.find((u) => u.id === id);
      return user ? publicUser(user) : null;
    }),
  updateDisplayName: (id, displayName) =>
    devTx((db) => {
      const user = db.users.find((u) => u.id === id);
      if (!user) throw new AccountError("Account not found.", 404, "vcf_no_user");
      user.displayName = displayName;
      user.nameSet = true;
      return publicUser(user);
    }),
  deleteUser: (id) =>
    devTx((db) => {
      const user = db.users.find((u) => u.id === id);
      db.users = db.users.filter((u) => u.id !== id);
      if (user) db.tokens = db.tokens.filter((t) => t.email !== user.email);
      delete db.progress[id];
    }),
  exportUser: (id) =>
    devTx((db) => {
      const user = db.users.find((u) => u.id === id);
      if (!user) throw new AccountError("Account not found.", 404, "vcf_no_user");
      const progress = Object.fromEntries(
        Object.entries(db.progress[id] ?? {}).map(([map, rows]) => [
          map,
          Object.entries(rows).map(([locationId, foundAt]) => ({ locationId, foundAt })),
        ]),
      );
      return { exportedAt: new Date().toISOString(), account: publicUser(user), mapProgress: progress };
    }),
  getProgress: (id, map) => devTx((db) => Object.keys(db.progress[id]?.[map] ?? {})),
  patchProgress: (id, map, patch) =>
    devTx((db) => {
      const rows = ((db.progress[id] ??= {})[map] ??= {});
      for (const loc of patch.add ?? []) rows[loc] ??= new Date().toISOString();
      for (const loc of patch.remove ?? []) delete rows[loc];
      return Object.keys(rows);
    }),
  resetProgress: (id, map) =>
    devTx((db) => {
      if (db.progress[id]) delete db.progress[id][map];
    }),
};

/* ---------------------------------------------------------------------------------------------- */

export function accounts(): AccountsBackend {
  if (process.env.VCF_WP_SHARED_SECRET) return wordpressBackend;
  if (process.env.NODE_ENV !== "production") return devBackend;
  throw new AccountError("Accounts aren't set up yet.", 503, "not_configured");
}

export function accountsEnabled(): boolean {
  return Boolean(process.env.VCF_WP_SHARED_SECRET) || process.env.NODE_ENV !== "production";
}

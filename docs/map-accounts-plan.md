# Accounts and synced map progress: plan

Status (2026-11-30): **A1 sign-in and A2 synced progress are built** (Next.js routes under `src/app/api/account/`, the plugin in `wordpress/vcf-accounts/`), tested locally against the dev stand-in. Production needs the setup steps in section 7. A3–A5 are not started. It follows on from [interactive-map-plan.md](interactive-map-plan.md), section 3.6, phase 2.

Reference: we reviewed IGN's GTA 6 Leonida map on 2026-11-30, both signed out and signed in. Only its features and flows were studied. No data, art or code was taken.

---

## 1. What we learned from IGN

| IGN does | Our take |
|---|---|
| The whole map works without an account; a sign-up prompt appears only when you try to **save** something | **Copy.** The map stays fully usable signed out |
| One email field that "checks if you have an account", so sign-up and log-in are a single step | **Copy.** It's a one-step email link |
| Email, Apple, Facebook, X, Google; 18+ and terms accepted inline; reCAPTCHA | Email link + Google first; Apple later; skip Facebook and X |
| A "Check completed" button in each popup; Complete/Incomplete counters; Reset | We already have this locally. Add sync |
| Notes on markers (2,500 chars), custom pins (colour, name, 2,000-char description), checklists | Build all three, **free** |
| Free caps: 5 notes, 5 pins, 1 checklist; saved filters only for IGN Plus | **Don't copy the paywall.** Only use generous anti-abuse limits |
| No "hide completed", no shareable marker links, no marker grouping, ads over the map | Our advantages: keep them |

---

## 2. Where the site stands today

- **No login system yet.** The navbar "Account" icon links to `/community`, and the community page says profiles "go live with the auth provider".
- **Map progress is local only:** `src/features/map/use-map-progress.ts` stores `{ found[], hideFound, updatedAt }` in `localStorage` under `vcf-map:v1:<mapSlug>`.
- **Hosting:** Next.js 15 on Hostinger (**Node 18**), with no database of its own. The headless WordPress at `cms.vicecityfiles.com` already has users (WooCommerce customers) and MySQL.
- **Email already works:** Titan SMTP via `nodemailer` (`admin@vicecityfiles.com`), already in production env vars.

---

## 3. Recommended architecture

**WordPress holds the users and their data. Next.js handles sign-in and the session.** We add no new database or hosting, and the same account later serves the community features and the shop.

```
Browser ──(httpOnly session cookie)──▶ Next.js /api/account/*  ──(server-to-server, shared secret)──▶ WordPress plugin "vcf-accounts"
                                        • sign-in (email link, Google)                                    • users (wp_users)
                                        • session (signed JWT cookie)                                     • progress / notes / pins / lists
                                        • rate limits, validation                                         • custom tables
```

### 3.1 Sign-in

1. **Email link (passwordless), the main way to sign in.**
   - The user types their email. Next asks WordPress for a one-time token (15 min, single use, stored hashed), then emails the link with the existing nodemailer setup.
   - `/account/verify?token=…` redeems the token, and WordPress finds or creates the user (role `subscriber`). Next sets the session cookie.
   - The same flow covers sign-up and log-in, like IGN's single email field.
2. **Google sign-in.**
   - OAuth (authorization-code + PKCE) runs in a Next route handler using the small `arctic` library.
   - WordPress finds the user by verified email or creates one.
3. **Later:** Apple (needs a paid Apple Developer account) and Discord (fits a gaming community).
4. **No passwords** are stored or handled by us.

### 3.2 Session

- **Cookie:** `vcf_session` is a JWT signed with `AUTH_SECRET` using `jose`, which works on Node 18. It is `httpOnly`, `Secure` and `SameSite=Lax`, and lasts 30 days with sliding renewal. It holds only `{ userId, displayName, exp }`.
- **Server checks:** `getSession()` is available in server components and route handlers. Mutations check the `Origin` header (CSRF).
- **Navbar:** the "Account" icon becomes an account menu when signed in (My progress, Settings, Sign out), and a "Sign in" button when signed out.

### 3.3 WordPress plugin `vcf-accounts` (new, small)

- **REST namespace:** `vcf/v1`. It is reachable only with `X-VCF-Secret` (a shared secret in both env files), so the browser never talks to it directly.
- **Endpoints:**
  - `auth/token`, `auth/redeem`, `auth/oauth-user`
  - `progress` (GET, PATCH)
  - `notes`, `pins`, `lists` (CRUD)
  - `account/export`, `account/delete`
- **Custom tables** rather than user meta, so they stay fast with thousands of markers per user:
  - `vcf_map_progress (user_id, map_slug, location_id, found_at)`
  - `vcf_map_notes (id, user_id, location_id, body, updated_at)`
  - `vcf_map_pins (id, user_id, map_slug, x, y, color, title, body, updated_at)`
  - `vcf_map_lists (id, user_id, title, is_public, share_slug)` + `vcf_map_list_items (list_id, location_id, position)`

### 3.4 Sync model (local-first)

- **Signed out:** exactly as today, using `localStorage`.
- **At sign-in:** the local found set is **merged** (union) into the account. The user sees "Synced 12 found markers to your account", and local storage then mirrors the server.
- **Writes are optimistic.** The UI updates at once, and changes are batched into `PATCH /api/account/progress { add: [...], remove: [...] }` about every 1.5 s, plus on page hide. Failed writes stay queued in `localStorage` and retry, so play continues offline.
- **Conflicts:** last write wins per marker, which is fine for found/not-found.
- **IDs:** marker IDs are the WordPress `databaseId`s, which are stable. Progress for markers that get deleted is simply ignored.

---

## 4. Features and limits

| Feature | Free (signed in) | Notes |
|---|---|---|
| Found progress + counters + hide found + reset | Unlimited | Already built locally; add sync |
| Notes on markers | Unlimited, 2,000 chars each | Popup tab "My note" + sidebar "My notes" with search |
| Custom pins | 200 per map (anti-abuse) | Drag-to-place (we have edit-mode X/Y already), 6 colours, title, note |
| Lists / routes | 25 lists | Optionally **public share link** `/map/list/<slug>`; IGN doesn't have this |
| Saved filters | Free: just the URL (`?cats=`), plus "Save view" bookmarks | IGN charges for this |
| Profile | Display name, avatar initial, stats (found X / Y per category) | Groundwork for community profiles |
| Privacy | Export my data (JSON), Delete account | Required for GDPR/KVKK |

---

## 5. Security and privacy

- **Rate limits:** email link at 3 per email per 15 min and 10 per IP per hour; general API at 60 writes/min per user. Counters live in WordPress transients, so no Redis is needed.
- **Validation:**
  - Input length caps are enforced in both Next and WordPress.
  - Notes are stored as plain text and rendered as text (no HTML), and pins are validated to lie within the art bounds.
- **No account enumeration:** sign-in always responds "Check your email".
- **Cookies:** the session cookie is strictly necessary, so it needs no consent banner. The Privacy Policy needs a short section on account data.
- **Bot protection:** Cloudflare Turnstile on the email form if abuse appears (free; not needed at launch).

---

## 6. Milestones

| # | Scope | Effort |
|---|---|---|
| **A1. Sign-in** | `vcf-accounts` plugin (tokens, users), Next auth routes, `jose` session, email template, Google OAuth, navbar account menu, `/account` page (name, sign out, export, delete) | 3–4 days |
| **A2. Synced progress** | Progress table + endpoints; `use-map-progress` gets a server adapter; merge-on-sign-in; offline queue; "Sign in to sync" prompt in the sidebar | 2 days |
| **A3. Notes** | Notes table + endpoints; popup "My note" tab; sidebar "My notes" list | 1–2 days |
| **A4. Custom pins** | Pins table + endpoints; drag-to-place flow; pin popup edit/delete; "My pins" layer toggle | 2 days |
| **A5. Lists / routes** | Lists tables; "Add to list" from popup; list panel; public share pages | 2–3 days |
| **Later** | Apple/Discord sign-in, community profiles reusing the same accounts, "Suggest a marker / correction" going into WordPress as a draft for moderation | — |

**Minimum useful release: A1 + A2 (about 1 week).** A3–A5 can ship one by one afterwards.

**New env vars:**
- `AUTH_SECRET`, `VCF_WP_SHARED_SECRET`
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
- `ACCOUNT_EMAIL_FROM` (reuse the newsletter sender)

**New dependencies:** `jose` and `arctic`. Both are pure JS, Node 18 compatible, and small.

---

## 7. Decisions (made 2026-11-30)

1. **Identity store:** WordPress users.
2. **Sign-in at launch:** email link, Google and **Discord**. Discord uses OAuth2 via `arctic` and needs a free Discord developer app; add `DISCORD_CLIENT_ID` and `DISCORD_CLIENT_SECRET`.
3. **Display names:** yes, an optional public display name, defaulting to "Investigator #<id>" until it's set.
4. **Lists:** private at launch; public share links come in a later step.
5. **WordPress plugin:** the owner has admin access. `vcf-accounts` ships as an uploadable zip and creates its tables on activation (`dbDelta`).

**Setup the owner will need to do before A1 goes live:**
- Create a Google OAuth client (Google Cloud Console → Credentials, redirect `https://vicecityfiles.com/api/account/oauth/google/callback`).
- Create a Discord application (Developer Portal → OAuth2, redirect `https://vicecityfiles.com/api/account/oauth/discord/callback`, scopes `identify email`).
- Upload and activate the `vcf-accounts` plugin, and set the same `VCF_WP_SHARED_SECRET` in `wp-config.php` and Hostinger env vars.

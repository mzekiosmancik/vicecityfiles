# VCF Accounts (WordPress plugin)

Stores site accounts and interactive-map progress for vicecityfiles.com. The Next.js site is the
only client: it calls `/wp-json/vcf/v1/*` server to server with a shared secret. Visitors never
call these routes directly.

## Install

1. Zip this folder (`vcf-accounts/` with `vcf-accounts.php` inside) and upload it:
   **WordPress → Plugins → Add New → Upload Plugin**, then **Activate**. Activation creates two
   tables: `wp_vcf_login_tokens` and `wp_vcf_map_progress`.
2. Add one line to `wp-config.php` (above "That's all, stop editing"):
   ```php
   define( 'VCF_WP_SHARED_SECRET', 'paste-a-long-random-string-here' );
   ```
   Generate it with `openssl rand -base64 48`, at least 32 characters.
3. In Hostinger's environment variables for the Next.js app, set:
   - `VCF_WP_SHARED_SECRET`: the same value as step 2
   - `AUTH_SECRET`: a different random string (`openssl rand -base64 48`)
   - optionally `GOOGLE_CLIENT_ID/SECRET` and `DISCORD_CLIENT_ID/SECRET` (see `.env.example`)
4. Redeploy the Next.js app.

## What it does

| Route | Purpose |
|---|---|
| `POST auth/token` | One-time sign-in token for an email (15 min; 3 per email per 15 min) |
| `POST auth/redeem` | Uses the token once; finds or creates the member account |
| `POST auth/oauth-user` | Google/Discord sign-in: links by provider id, else by verified email |
| `GET/PATCH/DELETE users/{id}` | Read, rename (2–32 chars), delete the account and its data |
| `GET users/{id}/export` | All stored data as JSON |
| `GET/PATCH/DELETE users/{id}/progress/{map}` | Found markers: read, add/remove, reset |

## Safety

- Every route requires the `X-VCF-Secret` header (constant-time compare).
- Staff accounts (anyone who can edit posts) can't sign in, be renamed or be deleted through it.
  Those answers look like success to the email form, so staff emails can't be probed.
- Tokens are stored as SHA-256 hashes, are single use, and are cleaned up daily.
- New members get the site's default role (Subscriber) and a random, unused password.

# Accounts, community pins and the store: one plan

Status (2026-12-04): plan only, nothing built yet. It extends [map-accounts-plan.md](map-accounts-plan.md)
(sign-in and synced progress, already built) and [interactive-map-plan.md](interactive-map-plan.md).

**Goal:** one visitor account that can:
- track map progress;
- suggest new pins, which go live only after the owner approves them;
- buy from the store, with the owner running all of it from one place.

---

## 1. The short answer

- **One account for everything.** A visitor signs in once (email link, Google or Discord) and the same
  account holds their map progress, their pin suggestions and their orders. Under the hood it is one
  WordPress user, the same user WooCommerce treats as a customer.
- **Visitors only ever use the Next.js site.** Sign-in, progress, "suggest a pin", the cart, checkout and
  "my orders" are all pages on vicecityfiles.com. Visitors never see `wp-admin`.
- **You run everything from WordPress admin:**
  - **Map Locations → Pending** to approve pins;
  - **WooCommerce → Orders** for the shop;
  - **Users** for accounts;
  - the usual Posts and Wiki for content.
- **Stripe takes the money** and WooCommerce keeps the order book. A Stripe webhook joins them; that join
  is missing today (see 2.2).

```
                        ┌──────────────────────────── vicecityfiles.com (Next.js) ───────────────────────────┐
 Visitor ──────────────▶│ sign-in · map + progress · suggest pin · my submissions · store · cart · my orders │
                        └───────┬──────────────────────────────┬──────────────────────────────┬──────────────┘
                     server-to-server (secret)          Stripe Checkout                   WPGraphQL (read)
                                │                              │ webhook                        │
                                ▼                              ▼                                ▼
            ┌──────────────────────────── WordPress (cms.vicecityfiles.com) ────────────────────────────┐
 You ──────▶│ Users · Map Locations (Pending → Publish) · WooCommerce Orders · Posts/Wiki · Media       │
            │ plugins: vcf-accounts (users, progress, tokens) · vcf-map (pins, suggestions, revalidate)│
            └───────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Review: where things stand

### 2.1 Accounts and progress: in good shape

- Built and ready to deploy:
  - passwordless email sign-in, plus Google and Discord;
  - a signed `vcf_session` cookie;
  - synced "found" progress, stored in the `vcf-accounts` plugin's `wp_vcf_map_progress` table;
  - data export and account deletion.
- Map marker ids are now **slugs**, not WordPress post ids. That's good: progress survives the move from
  the built-in dataset to WordPress, and re-imports.
- Not built yet: private notes, private pins and lists (A3–A5 in the accounts plan).
- Small gap: new members are created with the site's default role. Make sure that role is **Subscriber**
  or **Customer**. Also block `wp-admin` and the admin bar for those roles (see 6).

### 2.2 Store: takes payment but records nothing (fix first)

`src/app/api/checkout/route.ts` builds a Stripe Checkout session with prices looked up on the server from
WooCommerce. That part is correct and safe. What's missing:

| Gap | Effect today |
|---|---|
| **No Stripe webhook route** (`STRIPE_WEBHOOK_SECRET` is in `.env.example` but nothing uses it) | A paid order exists **only in Stripe**. Nothing appears in WooCommerce, stock never goes down, and there's no order email from you. You'd have to fulfil from the Stripe dashboard by hand. |
| `/store/success` clears the cart and says "Order confirmed" without checking the session | Anyone can open the URL and see a confirmation. The cart clears even if payment didn't finish. |
| The checkout isn't linked to the signed-in account | Orders can't show up under "My orders". You can't tell which member bought what. |
| Fixed shipping country list, no shipping rates, tax off | Fine for a test. Before launch you need real shipping prices and a tax decision. |
| Stock is checked only when the session is created | Two buyers can both pay for the last item. |

### 2.3 Map art: one blocker

There are **uncommitted changes that point the map at `public/map/tiles/leonida/day/`**: a 16384 px tile
set in the same tile layout as the scraped Map Genie files. If those are the scraped tiles, they **must not
be committed or deployed**. That's both a copyright problem and a takedown risk for the whole site.
Before launch, the map has to run on art we made or licensed (the traced neon map, an upgraded version of
it, or your own in-game captures).

---

## 3. Map progress (keep the existing plan)

Nothing changes here. A1 and A2 are done. Next, in this order:

1. **A3, notes on markers:** private, up to 2,000 characters.
2. **A4, private custom pins:** up to 200 per map, visible only to their owner.
3. **A5, lists:** private at first.

Private pins (A4) and public suggestions (section 4) use the same "click the map to place" tool. Build the
tool once and offer two buttons in its form: **Save for me** and **Suggest for the public map**.

---

## 4. Community pins with your approval

### 4.1 Visitor flow

1. **Start:** a signed-in visitor clicks **Suggest a pin**, or uses **Suggest a fix** on an existing pin
   (see 4.3).
2. **Place it:** they click the map to place the pin. Edit mode already gives exact x/y.
3. **Fill in the form:**
   - **Required:** category, title, a short description and an "I found this in the game myself" tick box.
   - **Optional:** a screenshot (their own capture) and a video link.
4. **Send:** it goes to `POST /api/map/suggestions`. The Next.js server checks the session, the rate limits
   and the input, then passes it to WordPress over the shared secret.
5. **Confirmation:** the visitor sees "Thanks! It'll appear once it's reviewed." The suggestion is listed in
   **/account → My submissions** as *Pending*.
6. **Your decision:** when you approve or reject it, they get an email, and the status changes to *Live*
   (with a link) or *Not accepted* (with your reason).

### 4.2 How it's stored in WordPress (extends `vcf-map`)

- **A suggested pin is a normal `map_location` post with status `pending`.** WordPress already has a
  "Pending" filter and a Publish button, so approval is just **Publish**.
- **Extra meta on the post:**
  - `vcf_submitted_by` (user id);
  - `vcf_submitted_at`;
  - `vcf_submission_note`;
  - `vcf_reject_reason`.
- **ACF fields:** `sourceCredit` is set to "Community: <display name>", and `status` defaults to *likely*.
  You can raise it to *confirmed* when you approve.
- **Screenshots** are uploaded to the Media Library and attached to the post as its Photo. They are
  re-encoded to WebP, capped at 2560 px and 5 MB, with EXIF removed (screenshots can carry location data).
  They stay private until the post is published.
- **Admin screen additions:**
  - a **Pending pins** count bubble in the menu;
  - columns for Submitter, Category and Submitted;
  - a **Preview on map** link (`/map?preview=<signed token>`) that shows the pending pin to you only;
  - **Approve** and **Reject with reason** row actions.
- **On publish,** the existing revalidation ping updates the public map within seconds, and the submitter
  is emailed.
- **You get notified** by an email digest for new submissions: right away, or once a day, which is
  configurable.

### 4.3 Suggest a fix (important for this map)

About 170 of the current pins are marked *approximate* (sitting on their town or district). Community
fixes are the fastest way to correct them.

- **On any pin:** **Suggest a fix** lets the visitor drag the pin to the right spot and/or correct the text.
- **How it's stored:** in a small `wp_vcf_map_edits` table (`location_id, user_id, x, y, title, description,
  note, status, created_at`). It doesn't change the live post until you approve.
- **Review screen:** **Map Locations → Suggested fixes** shows old against new on a mini-map. **Apply**
  copies the values into the post and clears the *approximate* flag; **Dismiss** throws the suggestion away.

### 4.4 Abuse, quality and rights

| Rule | Why |
|---|---|
| Must be signed in, with a verified email (email link, Google or Discord all verify) | Makes bans stick and cuts spam |
| At most 10 pending suggestions and 30 per day per user; at most 200 per day across the site | Stops flooding |
| Cloudflare Turnstile on the suggestion form (free) | Stops bots |
| Text only, never HTML; title up to 80 characters, description up to 1,000; x/y must be on the map | Stops broken or unsafe content |
| A "this is my own work" checkbox and a terms line: no content copied from other map sites, guides or videos; the user grants vicecityfiles.com a licence to publish it | Keeps the dataset clean and legally ours |
| A **Report** button on public pins, which adds them to the review queue | Catches mistakes that slip through |
| Later: **trusted contributors** (for example, after 10 approved pins) can publish without review; you can take this back at any time | Reduces your workload once the community grows |
| A ban flag on the user (`vcf_banned`) blocks suggestions but keeps the account and its progress | Lets you stop a bad actor without deleting their data |

Public credit: approved pins show "Added by <display name>". The display name comes from the accounts plan
and defaults to "Investigator #id". Show a contributor count on profiles later.

---

## 5. The store, done properly

### 5.1 Who does what

| | Job |
|---|---|
| **WooCommerce** | Products, prices, stock, **orders**, refunds log, customer order emails. Already the only product source. |
| **Stripe Checkout** | Card and wallet payments, fraud checks, receipts, payouts. No card data touches your servers. |
| **Next.js** | Storefront, cart, creating the checkout session, **the webhook that turns a payment into a WooCommerce order**, "My orders". |

### 5.2 Changes

1. **Stripe webhook** at `POST /api/webhooks/stripe`:
   - **Verification:** check the signature with `STRIPE_WEBHOOK_SECRET`, using the raw request body.
   - **`checkout.session.completed`** (paid): create a WooCommerce order through the WooCommerce REST API
     (keys are already in `.env.example`). It includes:
     - the line items with product and variation ids;
     - the billing and shipping address from Stripe;
     - `customer_id` set to the WordPress user id when the buyer was signed in;
     - the order marked paid.

     WooCommerce then reduces stock and sends its order emails. Store the Stripe session id in order meta
     and skip it if it has been seen before, because Stripe retries webhooks.
   - **`charge.refunded`:** mark the order refunded.
   - **`checkout.session.expired`:** nothing to do.
2. **Checkout linked to the account:** when signed in, pass `client_reference_id = userId` and pre-fill the
   email. Guests can still buy. After a guest purchase, offer "Save this order to an account": signing in
   with the same email link attaches past orders by email.
3. **Real success page:** `/store/success` reads the session on the server. It shows "confirmed" and clears
   the cart only when `payment_status = paid`, and otherwise shows "payment not completed".
4. **Stock:** re-check it when the webhook arrives. If something sold out in the meantime, put the order on
   hold and email you. Rare, but handled.
5. **Shipping and tax:** set up Stripe shipping rates (for example, standard and express per region) and
   decide on Stripe Tax. A merch site selling to the EU and UK usually needs VAT handling; this is a
   business decision for you.
6. **My orders:** `/account` gets an **Orders** tab. The Next.js server reads the member's orders from
   WooCommerce by customer id and shows date, items, total, status and tracking number (if one is added).
7. **Fulfilment:** you mark orders *Completed* in WooCommerce and add tracking, and the customer gets
   WooCommerce's email. If you use print-on-demand (for example Printful), its WooCommerce plugin can take
   over the orders automatically.

Optional later: a "Supporter" product (a one-off payment or a Stripe subscription). The webhook gives the
user a supporter flag, which earns a badge and an ad-free view. **Keep all map features free**; that's an
advantage over IGN.

---

## 6. Running both from one place

All of it happens in **WordPress admin**:

| Task | Where |
|---|---|
| Approve or reject new pins | Map Locations → **Pending** (count bubble in the menu) |
| Apply suggested fixes | Map Locations → **Suggested fixes** |
| Handle reported pins | Map Locations → **Reported** |
| Ship orders, add tracking, refunds | WooCommerce → **Orders** (refunds: Stripe dashboard, which updates the order through the webhook) |
| Products, stock, prices | WooCommerce → Products |
| Members: view, ban from suggestions, delete | Users (with columns for pins approved and orders) |
| Articles and wiki | Posts, wiki types (unchanged) |

Email alerts to `admin@vicecityfiles.com` cover new orders (WooCommerce) and new pin suggestions (a daily
digest, or instant).

**Lock down WordPress for members:**
- send Subscribers and Customers away from `/wp-admin` and hide their admin bar;
- turn off WordPress's own registration form, since accounts are only created through the site;
- keep XML-RPC off.

**A separate admin panel inside Next.js isn't needed now.** Build one only if you later want a
mobile-friendly approve queue. It would call the same plugin endpoints.

---

## 7. What data lives where

| Data | Stored in | Notes |
|---|---|---|
| Accounts | WordPress users | One user = member + customer |
| Session | `vcf_session` cookie (signed) | Holds no personal data beyond user id and name |
| Found progress, notes, private pins, lists | `vcf-accounts` tables | Private to the user |
| Public pins and pending suggestions | `map_location` posts | Pending until approved |
| Suggested fixes, reports | `vcf-map` tables | Moderation only |
| Orders, addresses | WooCommerce | Must be kept for tax law; anonymise on account deletion |
| Card data | Stripe only | Never on your servers |

**Privacy:**
- "Export my data" adds orders and submissions.
- "Delete account" deletes progress, notes, private pins and pending suggestions. Approved public pins stay
  but are credited to "former member", and orders are anonymised.
- The privacy policy needs a section on submissions and orders.

---

## 8. Build order

| # | Scope | Effort | Why this order |
|---|---|---|---|
| **0** | Replace the scraped `day` tiles with our own art; do not deploy them | 0.5–2 days | Legal blocker for launch |
| **S1** | Stripe webhook → WooCommerce orders, idempotency, real success page, stock re-check | 2–3 days | Money is involved; today orders are lost |
| **S2** | Checkout linked to the account, "My orders" tab, attach guest orders by email | 1–2 days | |
| **P1** | Suggest a pin: form, place tool, screenshot upload, pending posts, admin columns, preview, approve/reject emails, My submissions | 3–4 days | |
| **P2** | Suggest a fix for existing pins, plus Report | 2 days | Fixes the ~170 approximate pins with community help |
| **A3–A4** | Private notes and private pins (share the place tool from P1) | 2–3 days | |
| **Later** | Trusted contributors, Supporter product, contributor profiles, lists (A5) | — | |

Minimum to launch the store safely: **S1**. Minimum to open community pins: **P1** (with Turnstile and the
limits in 4.4).

---

## 9. Decisions needed from you

1. **Shipping:** which countries, flat rates or by weight, and do you use print-on-demand or ship yourself?
2. **Tax:** turn on Stripe Tax (EU and UK VAT), or sell only where you don't need to collect it yet?
3. **Guest checkout:** allowed (recommended), or sign-in required?
4. **Suggestion alerts:** instant email for each suggestion, or a daily digest?
5. **Contributor credit:** show "Added by <name>" on public pins (recommended)?
6. **Trusted contributors:** auto-publish after N approved pins? If so, what N (suggested: 10)?
7. **Map art:** go with the upgraded traced map or with your own in-game captures?

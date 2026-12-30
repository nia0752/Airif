# Airif API Keys dashboard, tiers, redeem codes: design

Status: written from the discussion on 2026-12-30. Awaiting the user's approval before any build.

## Intent
Airif keys are owner-only today. The user wants a standalone page (not inside Personalisasi), styled like Google AI Studio's API Keys page, where anyone can create a key, see statistics, buy a paid tier, and redeem a code. The owner sells tiers by hand (QRIS + WhatsApp) and sends redeem codes. Everything stays free to run (Cloudflare free tier, D1 free).

## Goals
- Separate page `public/keys.html`, dark cards per key like AI Studio.
- Self-service key creation (option B), free tier by default.
- Per-key statistics (requests per 4h window, last 7 days, last used).
- Billing tab: current tier, expiry, QRIS image, WhatsApp "buy" button.
- Redeem tab: paste key and code, upgrade tier.
- Owner area: all keys, create/list/revoke redeem codes, change tier, move premium, audit log.
- Owner login hardened: phrase + TOTP code, short-lived session token, attempt lockout.

## Non-goals
- No payment gateway or automatic payment check.
- No user accounts or login for normal users.
- No Cloudflare Access (considered, deferred), no custom domain (the airif.ai.id attempt was dropped).
- No images or tools through the API (text only, as today).

## Anti-goals (failure even if it works)
- Full keys or full redeem codes stored in readable form.
- Premium lost silently when a key is lost, with no recovery path.
- Free tier abusable by key spam from one IP.

## Tiers (proposal, editable in one settings table)
| Tier | Price | Limit per key / 4h | Models |
|---|---|---|---|
| Free | 0 | 20 | Kilat, Mini, Ringan |
| Pro | Rp 15.000 | 150 | Free + Nalar, Serbaguna, Coding |
| Max | Rp 50.000 | 500 | Pro + Riset, Logika, Visi |
| Ultra | Rp 100.000 | 1500 | All, including ChatGPT-web models |
Paid tier lasts 30 days, then the key falls back to Free. Prices and limits are the user's call; the limits are not yet confirmed.

## Approaches considered
Who owns keys:
- A: owner creates every key. Safest, manual per user.
- B: users create their own key, premium tied to the key. CHOSEN. Needs per-IP creation cap (2 keys per IP).
Storage:
- 1: everything in KV. Simple, but a single-use code could be redeemed twice in a race.
- 2: D1 for keys, codes, transfers, audit log. CHOSEN by the user. Database `airif-db` already created (uuid 5c90d288-e0c5-4405-a3b8-f5fbc7915383, same account as the Worker).
Owner security:
- Phrase only (today), phrase + TOTP + session token (CHOSEN), Cloudflare Access (deferred).

## Design
Keys
- Format stays `airif_` + 64 hex. Stored as SHA-256 hash with hint (last 4). Shown once at creation, with a download-as-.txt button and an optional "remember in this browser".
- Create: max 2 keys per IP (hashed IP counter). Owner may create more.

Statistics
- Per key per day request counters in D1, shown as small chart/numbers on the key card.

Redeem codes
- Format like `AIRIF-XXXX-XXXX-XXXX-XXXX`, at least 100 bits from crypto-random, owner-generated with tier, duration, count, buyer note (name/WA), code expiry.
- Only the hash is stored. Single use, revocable, constant-time compare, identical error messages.
- Attempts limited per IP and per key; lockout grows after repeated failures.

Recovery / theft
- Lost key: user creates a new key and enters the same redeem code again. Move allowed at most 2 times, 24 hour delay (old key stays active and shows a warning meanwhile), old key revoked automatically. After 2 moves the code locks until the owner approves.
- Owner can move premium manually from the owner area.
- "Report stolen/lost key" button opens WhatsApp with a prefilled message (last 4 of key, tier). Number comes from secret `OWNER_WA`.
- Every move is logged (time, old key, new key, hashed IP).

Owner access
- Owner section appears only after owner login. Login = `OWNER_PHRASE` + 6-digit TOTP (secret `OWNER_TOTP`). Success returns a signed token valid 12 hours; the phrase is no longer sent per request.
- 5 failed attempts per IP locks 15 minutes, longer on repeats. Failures and owner actions are logged.
- Owner routes live under a separate path prefix so they can be put behind Cloudflare Access later.
- Owner requests bypass limits.

Payment
- QRIS image shown on Billing. Manual flow: buyer pays, sends proof on WhatsApp, owner checks the bank/e-wallet statement, owner sends a code. Optional unique amount (e.g. Rp 15.043) to match payments.
- Open point: whether the user's personal QRIS may be used for selling.

Visual direction
- Dark background, one blue Airif accent, one corner radius scale, cards per key with: last-4 name, tier badge, created date, usage, icons for copy, statistics, billing, menu. Header "API keys" with a "Create API key" button, group by key. Not a clone of Google's page; AI Studio is only the layout reference. Colors and type go into DESIGN.md at build time.

## API (new, all under the existing Worker)
Public: create key, list/stat own keys (by key), redeem, move, tiers. Owner (prefixed): login, keys, codes, transfer, audit, settings. OpenAI-compatible `/v1/*` keeps working and enforces tier limits and model access.

## Constraints
- Free Cloudflare plan: D1 free quota, KV, Workers. No paid services.
- Single-file client style of the existing app; Worker is `src/worker.js`.
- Never print real secrets; owner phrase and TOTP secret live only as Worker secrets.

## Left to the builder
- D1 schema and migrations, exact limits per tier if the user changes them, copy text in Indonesian, chart style on cards, existing keys (hash only) migrated into D1 as owner-created Free or Ultra (ask the user).

## Open points
- Confirm the tier table (limits, models, prices, 30 days).
- QRIS image (to be uploaded) and WhatsApp number (format 62812...).
- Backup of the TOTP secret by the user.
- Existing keys: which tier they take.

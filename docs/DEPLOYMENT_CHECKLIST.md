# Production Readiness Checklist — Redis & Quran ID Callback

This document captures the exact infrastructure and Quran Foundation OAuth2 requirements observed in [src/lib/env.ts](file:///d:/CODES/safh-hifz-studio/src/lib/env.ts), [src/lib/session/index.ts](file:///d:/CODES/safh-hifz-studio/src/lib/session/index.ts), [src/lib/rooms-store.ts](file:///d:/CODES/safh-hifz-studio/src/lib/rooms-store.ts), [src/lib/circles-store.ts](file:///d:/CODES/safh-hifz-studio/src/lib/circles-store.ts), and [src/app/api/auth/start/route.ts](file:///d:/CODES/safh-hifz-studio/src/app/api/auth/start/route.ts).

---

## 1. Required Production Environment Variables

Configure all of the following in your hosting provider (e.g., Vercel Environment Variables for Production & Preview where needed; never commit secrets to Git):

| Variable | Requirement | Exact Role in Codebase |
|---|---|---|
| `APP_BASE_URL` | **Required** | Canonical origin without trailing slash (e.g., `https://safh-hifz.vercel.app`). Used to construct `${APP_BASE_URL}/callback`, post-logout redirects (`${APP_BASE_URL}/callback`), and Next.js `metadataBase`. |
| `CLIENT_ID` | **Required** | Confidential Server App client ID from Quran Foundation Console. |
| `CLIENT_SECRET` | **Required** | Confidential client secret used server-side by `@quranjs/api/server` during `/callback` token exchange and `/api/session/refresh`. Never exposed to browser code. |
| `SESSION_SECRET` | **Required** | High-entropy secret (minimum 32 random bytes recommended) used to derive AES-256-GCM encryption keys (`qf.oauth` and `qf.sdata` stateless cookie fallbacks) and sign session identifiers. |
| `REDIS_URL` | **Strongly Required for Production** | TLS Redis URI (e.g. `rediss://default:<token>@<endpoint>.upstash.io:6379`) read via `getConfig().redisUrl`. |
| `CONTENT_SCOPE_MODE` | Optional (defaults `"granular"`) | Keep `"granular"` in Production to match Quran Foundation Production permissions cleanly. |
| `SCOPES` | Recommended explicit | Match exact scopes granted to your Production app in Quran Foundation Console (default fallback if unset: `openid offline_access profile user bookmark collection goal note preference streak sync`). |
| `TRANSLATION_IDS` | Optional (defaults `131`) | Comma-separated numeric translation IDs (e.g. `20,85`). |
| `DEFAULT_READER_CHAPTER` | Optional (defaults `1`) | Integer `1–114` (`starter.config.ts` defaults Hifz Studio to `67`). |

---

## 2. Production Redis Requirements (`REDIS_URL`)

Without `REDIS_URL`, Vercel serverless functions fall back cleanly for single-instance demos, **but cannot preserve multi-instance state**:

1. **OAuth & User Sessions (`RedisSessionStore`):**
   - Stores server-side session records (`StoredSession` including PKCE `oauth` verifier/nonce/state, `oidcLogoutIdTokenHint`, and `userSession` tokens).
   - Fallback without Redis: `MemorySessionStore` + encrypted `httpOnly` cookie `qf.sdata` (`<= 3600` bytes cap). Any multi-instance serverless hop or token payload exceeding `3600` bytes can fail without Redis.
2. **Friend Hifz Rooms (`src/lib/rooms-store.ts`):**
   - Key prefix: `safh:room:v1:<roomId>` (`EX: 3888000` / 45-day TTL).
   - Without Redis, falls back to local `.safh-data/rooms.json` (read-only/ephemeral on serverless) and per-instance `globalThis.__safhRoomsStore` memory. Multi-device room sync requires `REDIS_URL`.
3. **30-Juz Directed Khatam Circles (`src/lib/circles-store.ts`):**
   - Key prefix: `safh:circle:v1:<circleId>` (`EX: 3888000` / 45-day TTL).
   - Requires `REDIS_URL` for shared cross-device Juz claiming/completion across Vercel lambdas.

**Verification:** Confirm Redis connectivity with TLS enabled (`rediss://...` when required by Upstash/Redis Cloud) and confirm `/api/rooms/[roomId]` / `/api/circles/[circleId]` JSON responses report `"persistence": "redis"`.

---

## 3. Quran ID OAuth2 / OIDC Callback Configuration

In the **Quran Foundation Developer Console** (`Production` environment for Safh Hifz Studio):

1. **Application Type:** Confidential Server App (matches `@quranjs/api/server` `confidential-proxy`).
2. **Redirect URI (Exact Match):**
   - Local dev: `http://localhost:3000/callback`
   - Production: `https://<your-production-domain>/callback` (must match `${APP_BASE_URL}/callback` verbatim; **do not** register `/api/auth/callback` unless overriding the canonical route — `/callback` is the active code-exchange handler).
3. **Post-Logout Redirect URI:**
   - `https://<your-production-domain>/callback` (used by `getLogoutRedirectUrl()` in `/api/auth/logout`).
4. **OAuth Flows & Security Invariants:**
   - Authorization Code with **PKCE (`S256`)** is enforced in `/api/auth/start`.
   - `state` and `nonce` are validated on `/callback` via Redis/session store or sealed `qf.oauth` fallback cookie (`10-min` TTL).
   - All session cookies (`qf.sid`, `qf.oauth`, `qf.sdata`) remain `httpOnly`, same-site aware, and `Secure` over HTTPS.
5. **Granted Scope Alignment:**
   - Ensure every space-delimited scope listed in `SCOPES` is toggled **ON** in Quran Foundation Console Production settings; an ungranted scope triggers `invalid_scope` during `/api/auth/start` → OAuth authorize redirect.

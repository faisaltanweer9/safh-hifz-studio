# Volume 06 — Circles & Community Architecture (`CIRCLES_V1`)

Status: **Implemented (v1.0)**
Creative Direction: **Midnight Sanctuary / Parchment Daylight** (Minimal Editorial)
Motivational Model: **Private, Invitation-Based, Cooperative**

## 1. Product Philosophy

> **Learn individually. Grow together.**

Circles connect friends, families, and Quran learners around shared commitments without public social feeds, worship leaderboards, or competitive Dhikr comparisons.

Supported circle modes:
- **Khatam Circles (`khatam`)**: Cooperative 30-Juz reading with explicit round tracking (`roundId`), clear `Available` / `Claimed` / `Completed` states, direct Studio deep links (`getJuzStartChapterId`), and self-reported completion disclaimers.
- **Learning Circles (`learning`)**: Shared daily rhythm (`Shared daily Quran engagement`, `Shared daily memorisation`, `Consistent Quran revision`), collective group participation counters, strictly opt-in progress sharing, and predefined dua/encouragement presets.

---

## 2. Privacy & Access Control Boundaries

1. **Private by Default**: Every created circle is private (`privacy: "private"`). Knowing a `circleId` never grants read or mutation rights (`GET`/`POST /api/circles/[circleId]` return `403 FORBIDDEN` to non-members).
2. **Server-Derived Actor Identity**:
   - Signed-in Quran ID sessions derive `actorId` deterministically on the server from OIDC `sub`/`email` claims via `resolveCircleActor`.
   - Guests receive a server-minted HMAC-signed `httpOnly`, `sameSite: "lax"` cookie (`safh.gid`) verified with `SESSION_SECRET`. Request body fields cannot spoof identity or role.
   - Peer views emit opaque per-circle `memberHandle` hashes instead of exposing global user IDs.
3. **Invitation Security**:
   - Invitations use cryptographically random 10-character unambiguous tokens (`generatePrivateInviteCode`).
   - Unauthenticated `GET /api/circles/invite/[code]` returns `PublicInvitePreview` containing only circle name, type, goal label, capacity (`memberCount/maxMembers`), target date, and invite status—never member names, claims, or activity.
   - IP-scoped sliding-window rate limiting protects invite lookups (`20 req / 60s`) and joins (`15 req / 60s`), returning `429 Too Many Requests` with `Retry-After`.
4. **Opt-In Progress Privacy**:
   - Participation snapshots (`qualifiedToday`, `completedDaysThisWeek`, `focusAreaLabel`) are synced and visible only when `shareProgress === true`.
   - Members with `shareProgress === false` display calmly as `"Private status"` and are never framed as inactive.
   - Private Quran notes, mistakes, weaknesses, tree intentions, and detailed audio logs never leave personal storage.

---

## 3. Atomic Persistence & Production Guardrails

- **Redis (`REDIS_URL` via `redis@^4.7.0`)**:
  - Keys: `safh:v2:circle:<id>`, `safh:v2:invite:<code>`, `safh:v2:actor:<actorId>`.
  - Conflicting Juz claims, membership joins, and role updates execute inside Redis `executeIsolated` + `WATCH`/`MULTI`/`EXEC` optimistic transactions with retry on `WatchError`.
- **Production Requirement**:
  - When `NODE_ENV === "production"` and `REDIS_URL` is absent, `/api/circles` reports `persistence: "unavailable"` (`persistenceAvailable: false`) and circle mutations return `503 PERSISTENCE_UNAVAILABLE` cleanly rather than misleadingly falling back to per-instance process memory.
  - Non-production environments use an async serialized mutex over `.safh-data/circles-v2.json` (`memory` inside Vitest).

---

## 4. Roles, Ownership & Safeties

- **Owner (`owner`)**: Edit circle details, rotate or revoke invitation codes, start new Khatam rounds, remove non-owner members (automatically releasing their active uncompleted Juz claims), transfer ownership, and delete the circle (with confirmation).
- **Member (`member`)**: Participate in claims/shared rhythm, customize display name, toggle progress sharing, mute encouragements, and leave safely (with automatic release of uncompleted Juz claims).
- **Owner Departure Safeguard**: Owners with remaining members must transfer ownership or explicitly delete the circle before leaving.

---

## 5. Ecosystem Integrations

- **Jannah Oasis (`v3`)**: Only eligible self-reported Khatam Juz completions trigger `applyRewardEvent` (`+3` drops) with stable round- and actor-scoped key `buildKhatamJuzEventId(circleId, juzNumber, roundId, actorId)`, subject to the 10-drop daily sanctuary cap and 1 tree/day maximum. Creating, joining, claiming, releasing, or encouraging awards `0` drops.
- **Today (`/today`)**: Surfaces active assigned Khatam Juz commitments ("Open Juz N") and Learning Circle summaries using authorized member views without exposing peer private data.
- **Personal Progress (`/progress`)**: Keeps personal retention accuracy strictly scoped to the user's own SM-2 records and Memory Lab assessments; group activity never alters personal Quran mastery.

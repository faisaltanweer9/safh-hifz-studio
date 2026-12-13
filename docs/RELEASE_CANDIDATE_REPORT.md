# Safh — Release Candidate Technical & Verification Report

**Branch:** `feat/simple-learning-experience`  
**Protected Production Baseline (`main`):** `3a403d9` (untouched; live Vercel untouched pending explicit promotion)  
**Target Framework:** Next.js `16.5.1` (App Router, Turbopack), `@quranjs/api` `4.0.0`, Vitest `2.1.9`

---

## 1. Delivered Release Candidate Milestones

| Phase | Commit | Summary |
|---|---|---|
| Checkpoint A | `127de8a` | Simplified Today homepage, Al-Fatihah default for genuinely new users, premature `lastStudied` guard |
| Checkpoint B | `d7ee64c` | Shared `QuranPortionPicker` (114 Surahs / 30 Juz / range), unified Hifz workspace, hydration fixes, Circle auto-publishing |
| Phase C1 | `cd0bc58` | 114-Surah Uthmani/Indo-Pak script pairing & normalization (resolving 62:2 dotted-circle artifacts), 4-stage Guided Hifz (`Listen -> Repeat -> Recall -> Connect`) |
| Phase C2a | `3e80c62` | Focus-first Hifz Studio (`Verse Insights`, floating `Options` dialog, `Assistance` dropdown), actor-isolated `safh_guided_sessions_v2` storage, 3-tab Revision, `Practice` & shell nav alignment |
| Phase C2b | `291758e` | Canonical per-ayah Jannah Tree rewards (`+1` per distinct ayah with cross-mode daily deduplication), compact integrated Dhikr with phrase-specific counts & no fake watering at `10/10`, responsive `computeSafeTreeScale` across all 15 species / 11 stages |
| Phase C3 | `1963e50` | Self-hosted `OverusedGrotesk-VF.woff2` (`SIL OFL 1.1`) across English UI, mobile `More` bottom sheet (`100dvh` / safe-area insets), searchable mobile portion sheet with Arabic Surah names, 3-tab Personal Progress (`Overview | Consistency | Quran Coverage`), zero-overflow Hifz mobile toolbar, sign-out & account-switch cleanup |
| Phase C4 | `0408dbf` | Illustrative 30-day `Example Forest` (`Preview a 30-day forest` & `/oasis?preview=example`), Circle focus/reconnect sync, transient-failure retry without marking failed requests synced, sign-out sync cache clearing, consented 7-day presence strip (`trailing7Days`) |

---

## 2. Canonical Jannah Tree Reward Allocation Table

Defined in `src/lib/oasis/reward-policy.ts` and `src/lib/oasis/daily-engine.ts` (`OASIS_DAILY_TARGET_DROPS = 10`, maximum `1` completed tree per local calendar day):

| Activity Type | Event / Category | Drop Allocation | Eligibility & Anti-Overlap Rule |
|---|---|---|---|
| Distinct Ayah Studied / Recalled / WBW / Rated | `hifz` / `revision` via `recordAyahEngagement` (`ayah:${dateKey}:${verseKey}`) | `+1` drop per distinct ayah (`dailyMaxEvents = 10`) | First meaningful engagement per ayah/day (`wbw` word coverage threshold, recall reveal/compare, guided study, revision rating). Clicking `Play` briefly (<1s), opening/browsing ayahs, or switching modes does **not** award drops or mark retention. |
| Completed Ayah Audio Playback | `listen_ayah` (`listen_ayah:${dateKey}:${verseKey}`) | `+1` drop (`dailyMaxEvents.listen_ayah = 10`) | Verified forward playback (`>= 85%` / ayah completion). Shares canonical daily key `ayah:${dateKey}:${verseKey}` so the same ayah never credits both listening and study/revision on the same calendar day. |
| 2-Minute Verified Listening Block | `listen_duration` (`listen_duration:${dateKey}:b${idx}`) | `+2` drops (`dailyMaxEvents.listen_duration = 2`) | Deducts `listeningWindowAyahCredit` already awarded via `listen_ayah` inside that 120-second window so total cannot double-count. |
| Practice Session | `exam` (`buildExamSessionEventId`) | `+2` drops (`dailyMaxEvents.exam = 2`) | Requires `meaningfulUnits >= 3` (`thresholds.minExamAttempts = 3`). Never alters SM-2 ayah mastery scores cleanly on its own. |
| Multi-Item Revision Batch | `revision` (`buildRevisionBatchEventId`) | `+2` drops when batch event used without `dropsOverride` | Batch event requires `>= 2` items; individual continuous/rated revision keys flow through `recordAyahEngagement` to prevent stacking. |
| Authentic Hadith Reading Confirmation | `hadith` (`buildHadithReadEventId`) | `+1` drop (`dailyMaxEvents.hadith = 2`) | Deduplicated once per `(dateKey, verseKey)`. |
| Daily Dhikr Cycle | `dhikr` (`buildDhikrCycleEventId`) | `+1` drop per 33 taps (`highestCreditedCycle`) | Uses phrase-specific daily counts (`countsByPhrase`). `Undo` never lets `totalRepetitions` re-cross a previously credited 33-tap boundary (`highestCreditedCycle` guard), and UI watering pulses fire strictly when `awardedDrops > 0` (never at `10/10`). |
| Assigned Khatam Circle Juz Completion | `khatam` (`buildKhatamJuzEventId`) | `+3` drops (`dailyMaxEvents.khatam = 3`) | Server-validated once per `(circleId, juzNumber, roundId, holderActorId)` when a member marks their claimed Juz complete. |

All genuine learning totals (`distinctAyahsStudied`, `listeningTotals`, `dhikr.todayCount`, SM-2 reviews) continue recording cleanly even after Today's Tree reaches `10/10`.

---

## 3. Data & Persistence Architecture

Safh strictly separates three persistence layers:

1. **Local Device Storage (Browser `localStorage`)**
   - Verse SM-2 review schedules (`safh_hifz_reviews_v1`), studio preferences (`safh_studio_prefs_v1`), `lastStudied`, `lastViewed`, shared selected portion, exercise attempts, memorisation inventory (`safh_memorisation_inventory_v1`), daily Jannah Tree & Dhikr state (`safh_oasis_state_v3`), and actor-scoped guided sessions (`safh_guided_sessions_v2::${actorKey}`).
   - Protected by account-isolation cleanup in `StarterShell`: switching accounts or signing out from a signed-in Quran ID removes user-scoped local caches and clears pending Circle sync signatures.
   - `Example Forest` (`buildExampleForestRecords`) runs deterministically in memory and never mutates any personal store.

2. **Quran Foundation APIs (`@quranjs/api/server` `v4.0.0`, OAuth2 + PKCE)**
   - **Content & Search**: `/api/chapters`, `/api/hifz/[chapterId]`, `/api/reader/[chapterId]`, `/api/search`, `/api/tafsir/[verseKey]`.
   - **Authentication & Sessions**: `/api/auth/start`, `/callback`, `/api/auth/callback`, `/api/session/refresh`, `/api/auth/logout`, `/api/bootstrap` (`httpOnly` server session cookies; `CLIENT_SECRET`, `SESSION_SECRET`, and OAuth tokens never exposed to client bundles or HTML).
   - **Signed-In User APIs**: `/api/bookmarks`, `/api/bookmarks/[bookmarkId]`, `/api/collections`, `/api/collections/[collectionId]`, `/api/notes`, `/api/notes/[noteId]`, `/api/goals`, `/api/goals/[goalId]`, `/api/preferences`, `/api/reading-sessions`, `/api/reflections`, `/api/user-sync`.

3. **Redis-Backed Shared Community & Research Storage**
   - Private Circles & 30-Juz Khatam (`/api/circles`, `/api/circles/[circleId]`, `/api/circles/join`, `/api/circles/invite/[code]`) and Legacy Rooms (`/api/rooms/[roomId]`): uses `REDIS_URL` with optimistic transaction retries in production (fails closed with HTTP `503` if `REDIS_URL` is absent in production, and falls back to `.safh-data/` local storage only during local dev/test).
   - Public Beta Feedback & Usability Admin (`/api/feedback`, `/api/admin/feedback/*`, `/api/admin/session`).

---

## 4. Known Limitations & Release Promotion Gate

- **No Quran Audio Tajweed Verification:** Browser speech/transcript practice and self-assessment (`Again`, `Hard`, `Good`, `Easy`) are learning aids and are never presented as external teacher verification or certified Tajweed grading.
- **Physical Device Hardware:** Browser verification ran in headless/emulated Chromium viewports (`320px` to `1440px`) on `http://localhost:4334`; physical iOS/Android hardware touch tests were not run in this environment.
- **Official `smoke:routes` Script vs Running Local Dev Server:** Running `npm run smoke:routes` while an external `next dev` server owns `.next/dev/lock` on port `3000` exits early on Next dev lock acquisition; production server route checks against `npx next start -p 4334` passed with HTTP `200`/`302`.
- **Mandatory Post-Promotion Production Gate (Requires Owner Action):**
  1. Promote `feat/simple-learning-experience` -> `main` (and Vercel) only after owner approval.
  2. Verify live `REDIS_URL` persistence across Circle creation/join/sync in production.
  3. Complete live Quran ID OAuth2 sign-in, session refresh, and `/api/user-sync` sanity check against the registered production callback URL.

---

## 5. Early Beta User Research Evidence (`beta-round-1` / `0.7.0-beta`)

- **Report:** [`docs/USER_RESEARCH_REPORT.md`](./USER_RESEARCH_REPORT.md) · Public read-only summary at [`/research`](/research).
- **Verified `0.7.0-beta` Totals:** `6` unique participants (`6` responses: `4` Quick, `2` SUS Research; `6/6` Mobile phone; mean satisfaction `5.0/5` on `n=4`; mean use-again intent `4.75/5` on `n=4`; mean/median SUS `90/100` on `n=2`; `0` observed tasks; `0` issue tracker rows).
- **Audit & Follow-Up:** Audited raw SUS vectors (`85.0`, `95.0`) and unlabelled `1–5` feature ratings (`beta-round-1` preserved unaltered in Redis); added explicit `Disagree – Agree` polarity labels on `/feedback/research` and prepared `beta-round-2` (`0.8.0-rc`) for post-redesign evaluation.

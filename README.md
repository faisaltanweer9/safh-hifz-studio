# Safh Hifz Studio

> **A calm Quran memorisation, revision, and daily consistency workspace powered by the Quran Foundation APIs.**
>
> **Live Application:** [https://safh-hifz.vercel.app](https://safh-hifz.vercel.app) · **Public Research Summary:** [/research](https://safh-hifz.vercel.app/research)

Safh is built on Next.js (`16.5.1`), TypeScript, and `@quranjs/api` (`v4.0.0`). It combines script-faithful Quran reading (`Uthmani` & `Indo-Pak`), interactive word-by-word listening, 1-tap Flashcard recall (`Hide` / `Reveal`) with SM-2 revision scheduling (`Again` / `Hard` / `Good` / `Easy`), Surah-grouped **Revision** queues, a unified **Tests** workspace (`Verse Builder`, `Missing Words`, `Recite from Memory`, `Listen & Select`, `Identify Surah`, `Next Ayah`, `Similar Verses`, `Mistake Recovery`), daily **Jannah Tree** botanical growth + **Dhikr**, and private invite-only **Circles & 30-Juz / Parah Khatam** backed by Redis, while preserving Quran Foundation's client/server OAuth2 + PKCE security boundary.

---

## Core Experiences

- **Today (`/`, `/today`)** — Immediate first-visit entry point starting calmly from Al-Fatihah `1:1` (no compulsory onboarding wizard), showing the learner's active Surah/Juz/Parah action, quick-start Surahs, due review summary, Quran Circles, and today's Jannah Tree growth ring.
- **Hifz Studio (`/hifz`) & Reader (`/read/[chapterId]`)** — Focus-first Flashcard Quran canvas with authentic Uthmani and Indo-Pak font rendering, synced word-by-word pronunciation (`Shaykh Mahmoud Khalil Al-Husary` default, plus `Shaykh Yasser Al-Dosari`, `Shaykh Alafasy`, `Shaykh Abdul Basit`, `Shaykh Al-Minshawi`, `Shaykh Ar-Rifai`), a direct 1-tap `Hide` / `Reveal` card toggle, progressive word & voice hints, instant next-ayah grading advance, Tafsir & similar-verse insights, and Quran Foundation bookmarks/notes sync.
- **Revision (`/revision`) & Tests (`/exam`)** — Plain-English **Revision** tabs (`Due Today`, `Recently Studied`, `Long-Term Review`, `Needs Practice`, `Mistakes`, `Custom Range`, `Already Memorised`) grouped cleanly once per Surah with inline **Revision Settings**, genuine in-page Revision sessions, and a focused single-list **Tests** workspace (`Quick Mixed Test`, `Verse Builder`, `Missing Words`, `Recite from Memory`, `Listen & Select`, `Identify Surah`, `Next Ayah`, `Similar Verses`, `Mistake Recovery`), arranged naturally alongside primary navigation (`Today → Hifz → Revise → Tests → Tree → More`).
- **Jannah Tree (`/oasis`)** — Unified daily botanical Sanctuary (`One day. One seed. One tree.`) rendered in Canvas 2D with automatic drops earned through genuine Quran reading, listening, memorising, reviewing, tests, Hadith insights, group Khatam, and Dhikr (`33` taps = `+1` drop, capped at `10/10` per day), plus historical **My Forest** and **Activity Calendar**.
- **Private Circles & Khatam (`/circles`)** — Invite-only family/study groups stored in Redis supporting shared daily presence (opt-in) and atomic 30-Juz / Parah Khatam claims.
- **Personal Progress (`/progress`) & Backup (`/signin`)** — 30-Juz / Parah & 114-Surah interactive hover/tap coverage heatmap, ayah-by-ayah **Surah Roadmap Grid** with one-tap Hifz/Parah continuation & Memory Test shortcuts, 84-day consistency heatmap, account-isolated local persistence, and real-time snapshot backup/restore for signed-in Quran ID users.

---

## Early Access Research & Product Validation (`beta-round-1` / `0.7.0-beta`)

During Early Access (`2026-12-11` to `2026-12-12`), Safh collected genuine beta submissions via `/feedback` and `/feedback/research` into Upstash Redis (`safh:v2:feedback:responses`, consent version `2026-12-v1`):

- **Unique Pseudonymous Participants:** **`6`** (`6` submissions: `4` Quick Feedback, `2` Extended SUS Research)
- **Device Reality:** **`6 / 6` (`100%`) Mobile phone** (`3` Dark, `3` Light, `5` Quran ID, `1` Guest)
- **Quick Feedback Satisfaction (`n = 4`):** **`5.0 / 5.0`** mean overall satisfaction; **`4.75 / 5.0`** mean stated likelihood to use again
- **System Usability Scale (`n = 2`):** **`90 / 100`** mean and median SUS (`85.0` & `95.0` on `0.7.0-beta`)
- **Integrity Audit (`featureRatings`):** Audited bare `1–5` feature buttons (`Today guidance`: `3.0/5` vs `1.0/5` on other `0.7.0-beta` items) alongside SUS item 10 learning-curve signals; preserved `beta-round-1` data unaltered, added explicit `Disagree – Agree` polarity labels, and configured `beta-round-2` (`0.8.0-rc`)
- **Observed Tasks (`safh:v2:feedback:tasks`) & Issues (`safh:v2:feedback:issues`):** **`0`** recorded rows (explicitly reported rather than estimated; **`0`** verbatim testimonials published under `2026-12-v1`)

Note: These metrics evaluate `0.7.0-beta` (`beta-round-1`) and are not presented as post-redesign measurements or claims of proven memorisation retention. Post-beta UX simplification, plain-language rewrites, steady grading controls, and automatic Oasis progression trace directly to commits `eb6ec98`, `ef4df88`, `84f13e4`, `5754661`, `b672458`, `8bc8a1f`, `6af3982`, and `47f35d7`.

- **Full Validation Report:** [docs/USER_RESEARCH_REPORT.md](./docs/USER_RESEARCH_REPORT.md)
- **Public Read-Only Research Summary:** [`/research`](/research)

---

## Security & Quran Foundation SDK Boundary

Every Quran Foundation integration preserves the starter template boundary:
- Browser code initiates login strictly with `@quranjs/api/public`.
- Server routes use `@quranjs/api/server` for OAuth2 + PKCE token exchange, refresh, Content/Search APIs, and signed-in User APIs (`bookmarks`, `collections`, `notes`, `goals`, `preferences`, `reading-sessions`, `reflections`).
- `CLIENT_SECRET`, `SESSION_SECRET`, OAuth tokens, and Redis credentials stay strictly server-side (`httpOnly` cookies).
- `/admin/feedback` and `/api/admin/feedback/*` require server-verified `FEEDBACK_ADMIN_SECRET` or `ADMIN_QURAN_IDS` authorization.

---

## Quick Start

```bash
npm install
cp .env.example .env.local
npm run dev
```

Required environment variables in `.env.local`:
- `APP_BASE_URL`
- `CLIENT_ID`
- `CLIENT_SECRET`
- `SESSION_SECRET`

Optional / production variables:
- `PORT` (defaults to `3000`)
- `REDIS_URL` (required in production for sessions, private Circles/Khatam, feedback storage, and cloud backups)
- `FEEDBACK_ADMIN_SECRET` / `ADMIN_QURAN_IDS` (protects `/admin/feedback`)
- `CONTENT_SCOPE_MODE`, `SCOPES`, `TRANSLATION_IDS`, `DEFAULT_READER_CHAPTER`

Open [http://localhost:3000](http://localhost:3000).

## Key Routes

UI:
- `/` and `/today` — Today workspace
- `/hifz`, `/revision`, `/exam`, `/read/[chapterId]` — Memorise, Revision, Tests, Reader
- `/oasis` — Jannah Tree, My Forest & Activity Calendar
- `/circles` — Private Learning & Khatam Circles
- `/progress`, `/library`, `/goals`, `/reflect`, `/settings`, `/signin`
- `/beta`, `/feedback`, `/feedback/research`, `/research` — Early Access intro, feedback intake, public anonymised research summary

Auth & APIs:
- `/api/auth/start`, `/callback`, `/api/auth/callback`, `/api/session/refresh`, `/api/auth/logout`, `/api/bootstrap`
- `/api/chapters`, `/api/hifz/[chapterId]`, `/api/reader/[chapterId]`, `/api/search`, `/api/tafsir/[verseKey]`
- `/api/bookmarks`, `/api/collections`, `/api/notes`, `/api/goals`, `/api/preferences`, `/api/user-sync`, `/api/account-backup`
- `/api/circles/**`, `/api/feedback`

## SDK Source Switching

```bash
npm run sdk:remote -- latest
npm run sdk:status
```

## Verification

```bash
npm run lint
npm run build
npm test
npm run smoke:config
npm run smoke:routes
```

## Known Limitations & Honesty Disclosures

- **No External Audio Tajweed Verification:** Self-assessment ratings (`Again`, `Hard`, `Good`, `Easy`) and browser speech recognition in `Recite from Memory` are personal practice aids — Safh never represents them as certified Tajweed or teacher verification.
- **Local-First Review & Oasis Logs with Cloud Backup:** Per-ayah SM-2 schedules and Jannah Tree logs persist locally (`localStorage`, actor-isolated by Quran ID) with manual/realtime cloud backup snapshots via `/api/account-backup` when signed in with Quran ID, alongside live Redis storage for shared **Circles / Khatam**, OAuth sessions, and **Feedback**.
- **Scope of Early Beta Data:** Quantitative SUS/satisfaction metrics above (`n = 6` participants) belong strictly to `beta-round-1` (`0.7.0-beta`) before the post-beta UX simplification commits.

---

## Architecture & Documentation

- [docs/architecture.md](./docs/architecture.md)
- [docs/USER_RESEARCH_REPORT.md](./docs/USER_RESEARCH_REPORT.md)
- [docs/RELEASE_CANDIDATE_REPORT.md](./docs/RELEASE_CANDIDATE_REPORT.md)
- [docs/DESIGN_SYSTEM.md](./docs/DESIGN_SYSTEM.md)

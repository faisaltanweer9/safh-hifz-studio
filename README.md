# Safh Hifz Studio

> **A calm Quran memorisation, revision, and daily consistency workspace powered by the Quran Foundation APIs.**

Safh is built on Next.js (`16.5.1`), TypeScript, and `@quranjs/api` (`v4.0.0`). It combines authentic script-faithful Quran reading (`Uthmani` & `Indo-Pak`), guided recall & self-assessment (`Again` / `Hard` / `Good` / `Easy`), contextual interactive memory drills, daily consistency reflection (**Jannah Tree** + **Dhikr**), and private invite-only **Circles & 30-Juz Khatam**, while keeping Quran Foundation's strict client/server OAuth2 + PKCE security boundary intact.

---

## Core Experiences

- **Today (`/`, `/today`)** — Immediate first-visit entry point starting calmly from Al-Fatihah `1:1` (no forced onboarding wizard), showing the learner's next memorisation step, review prompt, and today's Jannah Tree progress.
- **Hifz Studio (`/hifz`) & Reader (`/read/[chapterId]`)** — Focus-first Quran canvas with authentic Uthmani and Indo-Pak font rendering, synced word-by-word audio recitation, steady vertical recall grading controls, Tafsir & similar-verse (`Mutashabihat`) insights, and Quran Foundation bookmarks/notes sync.
- **Review (`/revision`) & Quick Quiz (`/exam`)** — Scheduled review queue and interactive Quran recall exercises (Verse Builder, Listen & Select, Continue the Ayah, Similar Verses, Complete the Missing Words, Identify the Surah, Ayah Match) that route mistakes to targeted practice cleanly without fabricating SM-2 mastery.
- **Jannah Tree (`/oasis`)** — Unified daily botanical Sanctuary (`One day. One seed. One tree.`) rendered in Canvas 2D with automatic drops earned through genuine Quran reading, listening, memorising, reviewing, quizzes, Hadith insights, group Khatam, and Dhikr (`33` taps = `+1` drop, capped at `10/10` per day), plus historical **My Forest** and **Activity Calendar**.
- **Private Circles & Khatam (`/circles`)** — Invite-only family/study groups stored in Redis supporting shared daily presence (opt-in) and atomic 30-Juz Khatam claims.
- **Personal Progress (`/progress`) & Backup (`/signin`)** — 30-Juz coverage map, account-isolated storage, and real-time account snapshot backup/restore for signed-in Quran ID users.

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
- `/hifz`, `/revision`, `/exam`, `/read/[chapterId]` — Memorise, Review, Quick Quiz, Reader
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

## Architecture & Documentation

- [docs/architecture.md](./docs/architecture.md)
- [docs/USER_RESEARCH_REPORT.md](./docs/USER_RESEARCH_REPORT.md)
- [docs/RELEASE_CANDIDATE_REPORT.md](./docs/RELEASE_CANDIDATE_REPORT.md)
- [docs/DESIGN_SYSTEM.md](./docs/DESIGN_SYSTEM.md)

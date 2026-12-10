# Project Audit — Safh · Hifz Studio (Phase 1)

**Audit Date:** December 10, 2026  
**Target Event:** BuildGood / LaunchGood Ramadan Global Buildathon 2026 — Track 02: Quran (Deadline: December 14, 2026, 10:29 am IST / December 13, 11:59 pm ET)  
**Scope:** Complete code, architecture, runtime UI/UX, functional, accessibility, Quran integrity, and deployment readiness audit. Zero application source files modified during this phase.

---

## 1. Executive Summary

**Safh · Hifz Studio** is a functional, standalone Next.js 14 App Router Quran memorization platform powered by `@quranjs/api` (`v4.0.0`). Its backend boundary, OAuth2/PKCE flow, live Quran Foundation Content v4 + Tafsir/Hadith/Answers/Qira'at pipelines, self-hosted Uthmani & IndoPak fonts, SM-2 repetition math, 4-mode exam engine, and Redis/file-backed Friend Rooms & Khatam Circles work end-to-end cleanly.

However, **runtime browser verification across `1440×900`, `768×1024`, and `390×844` plus deep CSS/code inspection revealed critical UI, responsive, and exam-integrity defects** that currently prevent the app from feeling flagship or mobile-usable:

1. **P0 Responsive Breakage:** Every route overflows horizontally to `784.5px–909.1px` on Tablet (`768px`) and Mobile (`390px`) because `.workspace` uses CSS Grid `1fr` without `min-width: 0` on `.sidebar`/`.content-shell` while `.nav` forces a non-wrapping horizontal row.
2. **P0 Trapped CSS Block (`starter-shell.module.css` lines 2126–2300):** Crucial Hifz Studio styles (`.calmToolbar`, `.optionsDrawer`, `.calmGradeBtn`, `.mutashabihatCalm`, `.calmMasteryText`) are accidentally nested inside `@media (max-width: 540px)`, silently disabling those styles on Tablet and Desktop (`>540px`).
3. **P0 Exam Spoiler Bug (`src/lib/hifz-exam.ts` line 271):** In Memory Lab's *Next-Ayah Spotter*, choice cards display `"Ayah 67:2"` directly under the Arabic verse **before selection**, immediately giving away the answer to `"Which ayah immediately follows 67:1?"`.
4. **Architectural Coupling:** `RootLayout` mounts a **1,646-line** `StarterShell` client component while all 10 `page.tsx` routes return `null`, and styling sits in a **2,578-line** monolithic CSS module containing duplicate definitions (`.quietChip`, `.heroCard`).
5. **Visual Identity Mismatch vs. Midnight Sanctuary:** Current dark mode (`#111214`) still leans on bright emerald (`#10b981`) + gold (`#e5b55c`) pill/border patterns rather than a restrained Midnight Sanctuary (`#10121C` / `#181B28` / `#A7B5F5`) experience inspired by Linear, Endel, Forest, and Readwise Reader.

---

## 2. Actual Technology Stack & Dependencies

Observed directly from `package.json`, `next.config.mjs`, `tsconfig.json`, `vitest.config.ts`, and `src/`:

| Layer | Technology / Library | Notes & Verified Details |
| :--- | :--- | :--- |
| **Framework** | Next.js `14.2.35` (App Router) | Standalone `next.config.mjs` (empty config object `{}`) |
| **UI Runtime** | React `^18`, TypeScript `^5` (`strict: true`) | Pre-existing TS error in untouched `src/lib/smoke-config.test.ts` line 12 |
| **Quran SDK** | `@quranjs/api` `^4.0.0` | Runtime-split: `@quranjs/api/public` & `@quranjs/api/server` |
| **Data Fetching** | `swr` `^2.2.5` | Client polling (`6s` on `/api/rooms`, `/api/circles`) and caching |
| **Motion** | `framer-motion` `^15.0.2` | Global `<MotionConfig reducedMotion="user">` wrapper |
| **Icons** | `lucide-react` `^1.89.0` | Consistent vector icons across nav and controls |
| **Styling** | CSS Modules + `globals.css` CSS variables | **Zero Tailwind**. Self-hosted `.woff2` (`UthmanicHafs1Ver18`, `indopak-nastaleeq-waqf-lazim-v4.2.1`) + Google Fonts (`Plus_Jakarta_Sans`, `Noto_Naskh_Arabic`, `Space_Mono`) |
| **Persistence** | `redis` `^4.7.0` + Node `fs/promises` + `globalThis` Map + browser `localStorage` | Sessions (`qf.sid`, encrypted `qf.sdata` fallback), Rooms (`.safh-data/rooms.json`), Circles (`.safh-data/circles.json`) |
| **Testing** | Vitest `^2.1.9`, `jsdom` `^25.0.1`, `@testing-library/react` `^16.1.0`, ESLint `8` (`eslint-config-next`) | Custom Node smoke scripts: `test/smoke-config.cjs` & `test/smoke-routes.cjs` |

---

## 3. Actual Architecture & Data Boundaries

### Client / Server Routing Pattern (Important Discovery)
- **Root Layout Shell (`src/app/layout.tsx` lines 58–79):** Renders `<StarterShell />` unconditionally alongside `{children}`.
- **Page Routes (`src/app/**/page.tsx`):** Every App Router page file (`page.tsx`, `exam/page.tsx`, `oasis/page.tsx`, `circles/page.tsx`, `search/page.tsx`, `library/page.tsx`, `goals/page.tsx`, `reflect/page.tsx`, `settings/page.tsx`, `read/[chapterId]/page.tsx`) returns `null` (3–4 lines). `StarterShell` inspects `usePathname()` (`getRouteFromPathname`) to decide what view to render.
- **SDK Boundary (`AGENTS.md` compliant):**
  - `@quranjs/api/server` is strictly isolated in server files (`src/lib/sdk.ts`, `src/lib/data.ts`, `src/lib/hifz-data.ts`, `src/app/api/**`, `src/app/callback/route.ts`).
  - Browser code never receives `CLIENT_SECRET`, `SESSION_SECRET`, OAuth access/refresh tokens, or raw session objects.

### Persistence & Auth Architecture
- **OAuth2 + PKCE (`src/app/api/auth/start/route.ts`, `src/app/callback/route.ts`, `src/lib/session/`):**
  - Dual storage for Vercel serverless safety: primary Redis session store (`REDIS_URL`) OR in-memory Map + AES-256-GCM encrypted `httpOnly` fallback cookies (`qf.oauth` 10-min TTL, `qf.sdata` capped `<= 3600` bytes).
  - `/api/auth/logout` performs OIDC end-session logout (`buildLogoutUrl`).
  - Configured env keys in `.env.local` (names only): `PORT`, `APP_BASE_URL`, `CLIENT_ID`, `CLIENT_SECRET`, `SESSION_SECRET`, `CONTENT_SCOPE_MODE`, `SCOPES`, `TRANSLATION_IDS`, `DEFAULT_READER_CHAPTER`. **Note:** `REDIS_URL` is currently **not configured** in local `.env.local`.
- **Social Collaboration Storage (`src/lib/rooms-store.ts`, `src/lib/circles-store.ts`):**
  - Cascade: Redis (`safh:room:v1:*` / `safh:circle:v1:*`, 45-day TTL) → Local disk `.safh-data/rooms.json` / `.safh-data/circles.json` → Process memory Map.

---

## 4. Technical Debt & Frontend Architecture Assessment

| File | Size (Lines) | Audit Finding |
| :--- | :--- | :--- |
| `src/components/starter-shell.module.css` | `2,578` | Monolithic CSS module; broken `@media (max-width: 540px)` brace wraps desktop rules (`2126–2300`); duplicate classes (`.quietChip`, `.heroCard`). |
| `src/components/starter-shell.tsx` | `1,646` | God-component managing navigation, auth UI, 12 `localStorage` keys, inline JSX for 6 legacy/admin routes (`/read`, `/search`, `/library`, `/goals`, `/reflect`, `/settings`), and wrapper state for all 4 core modules. |
| `src/components/SafhHifzStudio.tsx` | `1,351` | Combines audio `<audio>` playback/Wbw sync, 4 mask modes, Options drawer, typography sliders, Tafsir drawer, Mutashabihat card, and SM-2 bar in one file. |
| `src/lib/data.ts` | `888` | Covers bootstrap, search, reader, notes/bookmarks/collections/goals normalization. Solid test coverage (`data.test.ts`). |
| `src/components/SafhExamView.tsx` | `821` | Embeds 4 quiz renderers + Web Speech controller; no mistake log and no `reviews` feedback loop into SM-2. |
| `src/lib/rooms-store.ts` & `src/lib/circles-store.ts` | `168` + `169` | Near-duplicate Redis + JSON file + memory persistence boilerplate that should share one generic `createHybridStore<T>` helper. |

### Library Evaluation (Keep vs. Add)
- **Keep:** `framer-motion` (`^15.0.2`), `lucide-react` (`^1.89.0`), `swr`, existing CSS Modules + custom design tokens.
- **Evaluate carefully for Phase 2:**
  - `cmdk`: **Useful (Optional P1/P2)** ONLY if implementing a true Arc/Linear `⌘K` Quick Jump palette for Surahs (`1–114`), Ayah keys (`67:1`), and Quran Search without bloating navigation. Lightweight custom keyboard modal works too if avoiding extra deps before Dec 14.
  - **Skip:** `shadcn/ui` (requires Tailwind migration — high churn before Dec 14), `Radix UI` (avoid full refactor unless wrapping accessible Drawer/Dialog), `Vaul`, `Sonner` (already have clean dismissible toast), `dnd-kit` (Sequence tiles work cleanly with click-to-place + Framer `LayoutGroup`), `Playwright` (no time for full E2E suite setup before Dec 14; keep Vitest + existing smoke tests + browser verification).

---

## 5. Quran Integrity & Ethical Gamification Audit

| Check Area | Current State | Risk / Action Needed |
| :--- | :--- | :--- |
| **Quran Text Fidelity** | Uthmani (`textUthmani`) and IndoPak (`textIndopakNastaleeq`) fetched verbatim from Content v4. `maskArabicForRecall` slices full words cleanly in `First Words` and renders `•••` placeholders in `Blindfold` without altering Quranic spelling. | **Pass.** Preserve strict word-boundary masking; avoid character-level truncation or distortion. |
| **Reader Markup Cleaning** | `<sup foot_note=...>` stripped cleanly in both `hifz-data.ts` and `data.ts`. | **Pass.** Optionally surface clean footnote tooltips later, never inject raw HTML. |
| **Voice Recognition vs. Tajweed (`SafhExamView.tsx`)** | Browser `webkitSpeechRecognition` (`ar-SA`) strips diacritics/tashkeel via `normalizeArabicForComparison` for word-sequence comparison. UI says `"Recitation verified (X% match)"` — avoids claiming Tajweed grading, **but** lacks an explicit note clarifying browser speech limitations. | **Action (P0):** Add calm disclaimer: *"Word-recall check via browser speech — not a Tajweed or pronunciation assessment. Consult a qualified teacher for Tajweed."* |
| **Oasis Spiritual Framing (`hifz-engine.ts`, `SafhOasisView.tsx`)** | Copy currently reads *"Every sincere dhikr, recitation, and memorized ayah nurtures a living tree in your Jannah Oasis"* and *"Peak Level 5 Firdaus Eternal Garden unlocked"*. | **Action (P0):** Reframe explicitly as a **symbolic visual garden reflecting personal study consistency**, avoiding tier names or phrasing that could imply tracked divine reward (`thawab`), spiritual rank, or guaranteed Jannah outcomes (e.g., rename/contextualize *"Firdaus Eternal Garden"* -> *"Sanctuary Canopy"* or clarify metaphor clearly as a personal habit garden). |
| **Exam Spoiling / Memorization Integrity** | Spotter mode exposes exact verse numbers (`Ayah 67:2`) on option cards before selection (`hifz-exam.ts` line 271). | **Action (P0):** Hide verse key subtitles until *after* answer submission. |

---

## 6. Production & Deployment Risks

1. **No `REDIS_URL` in Production Config Yet:** Without Upstash Redis / `REDIS_URL` set on Vercel, multi-device Friend Hifz Rooms and 30-Juz Khatam Circles fall back to ephemeral per-instance memory (`persistence: "memory"`), meaning two friends hitting different serverless instances will not share room state, and large OAuth sessions >3600 bytes won't fit `qf.sdata`.
2. **Untouched `next.config.mjs` & Build/Dev `.next` Collision:** Running `next build` while `next dev` runs corrupts `.next/server` chunks. Document clean dev/build workflows cleanly (`README.md`).
3. **Unverified Authenticated User-Write Flows:** `USER` signed in successfully on `/read/1` earlier (`Quran ID Connected`), **however** after updating `.env.local` `SCOPES` (`profile user sync`) and adding `/api/user-sync`, browser runtime was checked in **Guest Demo Mode** (`Sign in with Quran ID` visible in screenshots), so live end-to-end execution of `/api/user-sync`, `/api/reading-sessions`, `/api/bookmarks`, `/api/goals`, `qiraat` populated verses, and live Vercel `/callback` redirect URIs remains to be verified after Phase 2.
4. **Local `.gitignore` vs. Test Data:** `.safh-data/` is properly gitignored; `.env.local` must stay strictly out of Git.
5. **Pre-existing `tsc --noEmit` Error:** `src/lib/smoke-config.test.ts` line 12 fails strict `tsc --noEmit` due to missing `NODE_ENV` on `{}` mock env (`next build` succeeds because `next` skips test files or relies on build lint/type check configuration, yet direct `tsc --noEmit` exits non-zero).

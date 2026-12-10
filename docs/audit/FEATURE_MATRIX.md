# Feature Implementation Matrix — Safh · Hifz Studio

Verification legend:
- **Runtime Verified:** Exercised in live browser (`http://localhost:3000`) or live API call (`GET /api/...`) during audit.
- **Unit Tested:** Covered by Vitest (`14` test files, `73/73` tests passing as of Day 3).
- **Code Inspected Only:** Reviewed in source; runtime behavior not triggered during guest browser sweep.

---

## 1. Hifz Studio (`/`)

| Feature | Status | Verification Method | Key Source Files | Recommended Action |
| :--- | :--- | :--- | :--- | :--- |
| **Live Surah Loading (`1–114`) & Offline Fallback** | **Working** | Runtime Verified (`200 OK` on `/api/chapters`, `/api/hifz/67`) + Code Inspected | `src/lib/hifz-data.ts`, `src/app/api/hifz/[chapterId]/route.ts` | Preserve API; surface cleaner loading skeleton instead of raw text flash. |
| **Uthmani Hafs & IndoPak Nastaleeq Scripts** | **Working** | Runtime Verified (`Uthmani` on Desktop) + Code Inspected (`IndoPak` `.woff2`) | `src/app/layout.tsx`, `src/app/globals.css`, `src/components/SafhHifzStudio.tsx` | Test IndoPak font sizing & diacritic clearance inside Midnight theme. |
| **Progressive Recall (`Study`, `First Words`, `Masked`, `Blindfold`)** | **Working** | Runtime Verified (`step_4_shot_1`, `step_6_shot_3`, `step_18_shot_2`, `step_18_shot_3`) + Unit Tested | `src/lib/hifz-engine.ts`, `src/components/SafhHifzStudio.tsx` | Fix missing `aria-pressed` attribute and repair `.calmToolbar` desktop styling (`starter-shell.module.css` line 2126 bug). |
| **Focus Mode (`Ayah 1 / 30`) & List View** | **Working** | Runtime Verified (`1440x900`); **Broken on Mobile** (`<960px` overflow) | `src/components/SafhHifzStudio.tsx`, `src/components/starter-shell.module.css` | Fix mobile grid overflow (`min-width: 0`); keep Focus as default minimalist stage. |
| **Word-by-Word Tap Audio & Glosses** | **Working** | Code Inspected + Runtime Verified (`WBW` prompt & clickable tokens in DOM) | `src/components/SafhHifzStudio.tsx`, `src/lib/hifz-data.ts` | Move quick WBW toggle cleanly within reach without clutter; test audio segments playback. |
| **Qari Audio Loop (`1×–10×`, Speed, Range)** | **Working** | Code Inspected + DOM Verified (`Play`, reciter selectors, range inputs) | `src/components/SafhHifzStudio.tsx` | Keep inside collapsible Controls popover; add visual active loop indicator. |
| **Tafsir + Hadith + Q&A + Qira'at Drawer** | **Partially Working** | Runtime Verified (`67:1` Ibn Kathir, `1:4` Bukhari/Muslim + English Q&A); `qiraat` returned `[]` on tested `1:4` & `2:255` | `src/lib/hifz-data.ts`, `src/app/api/tafsir/[verseKey]/route.ts`, `src/components/SafhHifzStudio.tsx` | Re-test `qiraat` after fresh app token restart; add empty-state labels for Qira'at when no variants exist on an ayah. |
| **Mutashabihat Guard** | **Working (Static Curated Set)** | Runtime Verified (`67:1` → `67:2` rendered) + Code Inspected | `src/lib/hifz-engine.ts` (`MUTASHABIHAT_HINTS`) | Acknowledge clearly it covers curated verses; style subtly without loud amber borders dominating reading. |
| **SM-2 Spaced Repetition & Due Filter** | **Working** | Runtime Verified (`42% mastery · 1d`, `Again/Hard/Good/Mastered`) + Unit Tested | `src/lib/hifz-engine.ts`, `src/components/SafhHifzStudio.tsx` | Fix `.calmGradeBtn` trapped `@media` bug; integrate Exam results back into SM-2 schedule. |
| **Options Drawer, Font Sliders & Continue Pill** | **Partially Working** | Runtime Verified (opens cleanly) — **Visual bug**: 6 quick-surah pills overflow & clip `1. Al-Fatihah`; desktop CSS trapped in `@media (max-width: 540px)` | `src/components/SafhHifzStudio.tsx`, `src/components/starter-shell.module.css` | Rescue CSS from `@media (max-width: 540px)` and wrap `.presetScrollRow` properly. |

---

## 2. Memory Lab (`/exam`)

| Feature | Status | Verification Method | Key Source Files | Recommended Action |
| :--- | :--- | :--- | :--- | :--- |
| **1. Sequence Tile Match** | **Partially Working** | Runtime Verified (`step_34_shot_1.png`) + Unit Tested | `src/lib/hifz-exam.ts`, `src/components/SafhExamView.tsx` | Fix disabled `Check Sequence` button contrast (currently bright emerald when disabled!). |
| **2. Next-Ayah & Surah Spotter** | **Broken (UX Spoiler)** | Runtime Verified (`step_43.png`) + Unit Tested (`hifz-exam.test.ts`) | `src/lib/hifz-exam.ts` (line 271), `src/components/SafhExamView.tsx` | **P0:** Hide `"Ayah 67:2"` secondary label until after user answers; switch options layout to balanced `2×2` grid on desktop, `1`-col on mobile. |
| **3. Mutashabihat Cloze Word** | **Working** | Runtime Verified (`step_36_shot_2.png`) + Unit Tested | `src/lib/hifz-exam.ts`, `src/components/SafhExamView.tsx` | Polish Midnight Sanctuary choice cards & feedback clarity. |
| **4. Voice Recite-to-Match (`ar-SA`)** | **Partially Working** | Runtime Verified (`step_45_shot_2.png`) + Unit Tested (`scoreRecitationMatch`) | `src/lib/hifz-exam.ts`, `src/components/SafhExamView.tsx` | Fix RTL placeholder leading ellipsis (`...Live transcript`); add **required non-Tajweed recall disclaimer**; mark mic unsupported gracefully. |
| **Exam Mistake Tracking & SM-2 Integration** | **Not Implemented** | Code Inspected (`SafhExamView.tsx` only tracks session counts & `examAccuracy` localStorage) | `src/components/SafhExamView.tsx`, `src/components/starter-shell.tsx` | **P1:** Wire failed/passed exam verses into `handleRateVerse` (`again` / `good`) and display session missed-ayahs review list. |

---

## 3. Jannah Oasis & Analytics (`/oasis`)

| Feature | Status | Verification Method | Key Source Files | Recommended Action |
| :--- | :--- | :--- | :--- | :--- |
| **Sanctuary Tree SVG & 4 Botanical Stages** | **Partially Working** | Runtime Verified (`step_48_shot_1.png` Desktop, `step_50_shot_2.png` Mobile SVG clipped/shifted right) | `src/components/JannahTreeSvg.tsx`, `src/lib/hifz-engine.ts` | Fix Mobile SVG horizontal shift/clipping (`width="100%"` + container overflow); refine palette to Midnight Sanctuary. |
| **5 Sanctuary Levels & Streak Forest** | **Working (Needs Copy Integrity Pass)** | Runtime Verified (`step_48_shot_1.png`) + Unit Tested | `src/lib/hifz-engine.ts`, `src/components/SafhOasisView.tsx` | Reframe level names & `hadithCue` as symbolic study-effort metaphors so no spiritual rank/reward is implied. |
| **Sunnah Tasbih Counter (`33×`) & Droplets** | **Working** | Runtime Verified (`1 / 33` -> `2 / 33` click verified) + Code Inspected | `src/components/SafhOasisView.tsx`, `src/components/JannahTreeSvg.tsx` | Preserve persistent counter & droplet animation cleanly. |
| **1080×1350 PNG Poster Export & Preview** | **Working** | Code Inspected (`renderMilestonePosterPng`) + DOM Verified | `src/lib/milestone-poster.ts`, `src/components/SafhOasisView.tsx` | Update canvas poster palette (`#10121C`, `#A7B5F5`) and ensure symbolic habit framing in caption/subtitle. |
| **Whole Quran (114 Surahs) & 30-Juz Analytics** | **Working (Desktop Only)** | Runtime Verified (`step_53_shot_1.png`, `step_53_shot_2.png`) + Unit Tested (`6236` exact sums) | `src/lib/hifz-analytics.ts`, `src/components/SafhAnalyticsView.tsx` | **Broken on Mobile/Tablet (`step_53_shot_4.png`, `step_53_shot_5.png`):** make Surah/Juz grids responsive (`minmax` smaller on mobile), cap 12-week cell max size (`max-width: 18px` / `aspect-ratio: 1`) so cells don't blow up to 50px+ height on desktop/tablet. |

---

## 4. Supporting Experiences (`/circles`, `/search`, `/library`, `/goals`, `/reflect`, `/settings`, `/read/[chapterId]`, Auth)

| Feature | Status | Verification Method | Key Source Files | Recommended Action |
| :--- | :--- | :--- | :--- | :--- |
| **Friend Hifz Rooms & Competitions** | **Working** | Runtime Verified (`/circles` Desktop + `GET /api/rooms`) + Unit Tested | `src/components/SafhRoomsView.tsx`, `src/lib/hifz-rooms.ts`, `src/lib/rooms-store.ts`, `src/app/api/rooms/[roomId]/route.ts` | Fix transient `"Loading Friend Room..."` flash (`step_63_shot_1.png`); fix Mobile/Tablet shell overflow; set `REDIS_URL` for Vercel multi-device sync. |
| **Directed 30-Juz Khatam Circle** | **Working (Local File Backed)** | Runtime Verified (`step_63_shot_2.png` + `GET /api/circles/ramadan-khatam`) + Unit Tested | `src/components/SafhCirclesView.tsx`, `src/lib/circles-store.ts`, `src/app/api/circles/[circleId]/route.ts` | Fix Mobile/Tablet shell overflow; share unified store helper with `rooms-store.ts`; require `REDIS_URL` on Vercel. |
| **Quran Foundation OAuth2 + PKCE Auth** | **Partially Verified (Unable to Re-verify New Scopes Live)** | Code Inspected + Prior User Screenshot (`Quran ID Connected`), **Unable to verify** updated `profile/user/sync` scopes in current unauthenticated browser session | `src/app/api/auth/*`, `src/app/callback/route.ts`, `src/lib/session/*`, `src/lib/oauth.ts` | Re-test full login → `/callback` → `/api/bootstrap` → `/api/user-sync` after configuring Vercel/localhost session cleanly. |
| **Quran Search (`/search`)** | **Partially Working** | Runtime Verified (`step_68_shot_1.png`, `step_68_shot_2.png`) | `src/lib/data.ts` (`loadSearchData`), `src/components/starter-shell.tsx` | Fix initial `"Searching..."` flash when empty; render **Arabic text + translation snippet + direct Hifz Studio link** on verse search results (currently only shows `"Open 1:1 in the reader"`!). Fix `909px` Mobile overflow. |
| **Library / Goals / Reflect / Settings Gates** | **Working (Unauthenticated Gate Tested Only)** | Runtime Verified (Guest Mode gate `step_73_shot_1–8`); Authenticated states **Unable to verify** in current session | `src/components/starter-shell.tsx`, `src/app/api/bookmarks|notes|collections|goals|preferences|reflections|user-sync` | Customize each auth gate's copy to its route instead of generic `"goals, preferences..."`; fix `909px` Mobile sidebar overflow when expanded. |
| **Legacy Mushaf Reader (`/read/[chapterId]`)** | **Working (Hidden from Primary Nav)** | Runtime Verified (`step_84_shot_1.png`) | `src/lib/data.ts`, `src/components/starter-shell.tsx` | Keep as deep-link redirect target with `Open in Hifz Studio` CTA; fix Tablet/Mobile overflow. |

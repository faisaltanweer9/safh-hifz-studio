# Screen Specifications

> **STATUS: LEGACY — PENDING REPLACEMENT.** Screen compositions described below reflect the interim baseline and are superseded by upcoming owner-supplied visual mockups and acceptance criteria.

## Navigation Shell ([starter-shell.tsx](file:///d:/CODES/safh-hifz-studio/src/components/starter-shell.tsx))

- **Primary Navigation (4 Core Items Only):**
  1. `Hifz Studio` (`/`)
  2. `Memory Exams` (`/exam`)
  3. `Jannah Oasis` (`/oasis`)
  4. `Rooms & Khatam` (`/circles`)
- **Collapsible Utility Drawer (`Quran ID Sync Tools`):**
  - Houses `Quran Search` (`/search`), `Library Sync` (`/library`), `Goals & Prefs` (`/goals`), `QuranReflect` (`/reflect`), and `Diagnostics` (`/settings`).
- **Sidebar Footer (`Access Mode`):**
  - Shows Guest Demo Mode or Quran ID Connected account summary, `Sign in with Quran ID` (`/api/auth/start`), `Sync Progress to Quran ID` (`/api/user-sync`), `Refresh session`, and `Sign out` (`/api/auth/logout`).

---

## Screen 1 — Hifz Studio (`/`, [SafhHifzStudio.tsx](file:///d:/CODES/safh-hifz-studio/src/components/SafhHifzStudio.tsx))

- **Surah Header (`.calmHeroCard`):** Surah title (Latin + Arabic), English subtitle, mastery count, 114-Surah selector dropdown, thin completion bar, and `Continue: Surah · ch:ayah` resume pill (shown only when returning to a different Surah/verse).
- **Single-Row Calm Toolbar (`.calmToolbar`):**
  - Left: Primary emerald `Play` / `Pause` button + Focus ayah pager (`< Ayah X / Y >`).
  - Center: Unified segmented track for recall modes (`Study`, `First Words`, `Masked`, `Blindfold`) + `Reveal` / reset when masked.
  - Right: `Options` button.
- **Collapsible Options Drawer:**
  - Script switcher (`Uthmani` / `IndoPak`), translation edition picker, iOS switches (`Translation Meaning`, `Word-by-Word Gloss`, `Mutashabihat Guard`), live **Arabic Size (`1.60–2.80rem`)** & **Translation Size (`0.85–1.35rem`)** sliders, Qari reciter selector, loop (`1×`, `3×`, `5×`, `10×`), speed (`0.75×`, `1.0×`, `1.25×`), verse range, `Focus / List` view toggle, `Due` filter, `Heatmap` link, and Quick Surahs.
- **Verse Workspace:**
  - Centered calm *Bismillah* above verse 1 (Surahs `2–114` excluding `9`).
  - Word-by-Word interactive tokens (`textUthmani` / `textIndopak`), Arabic-Indic rosette endings, collapsible Tafsir + Hadith + English Q&A + Qira'at insight drawer (`/api/tafsir/[verseKey]`), quiet Mutashabihat Guard card, and SM-2 grading bar (`Again`, `Hard`, `Good`, `Mastered`).

---

## Screen 2 — Memory Exams (`/exam`, [SafhExamView.tsx](file:///d:/CODES/safh-hifz-studio/src/components/SafhExamView.tsx))

- Mode selector:
  1. **Sequence Tile Match** (shared-layout tile snap reordering phrases).
  2. **Next-Ayah Spotter** (identify the correct following ayah).
  3. **Mutashabihat Cloze** (complete high-confusion phrase gaps).
  4. **Arabic Voice Recite-to-Match** (`ar-SA` Web Speech matching with Uthmani superscript-alef normalization).
- Awards Barakah Drops, updates `examAccuracy` (`safh_exam_accuracy_v1`), and records daily consistency activity.

---

## Screen 3 — Jannah Oasis & Analytics (`/oasis`)

Segmented top bar switches cleanly between:
1. **Jannah Oasis & Milestones ([SafhOasisView.tsx](file:///d:/CODES/safh-hifz-studio/src/components/SafhOasisView.tsx)):**
   - **Left Card:** Level badge + compact Streak CTA (`Log Streak (+2)` / `Xd Streak Logged`), planted vs. growing count (`N Trees Planted · Growing #N+1`), [JannahTreeSvg.tsx](file:///d:/CODES/safh-hifz-studio/src/components/JannahTreeSvg.tsx), drop progress bar (`0–10`), `Download Poster (PNG)` (`1080×1350`), `Preview Card`, `Copy Caption`.
   - **Right Sidebar (Two Focused Cards Only, `.oasisGrid` uses `align-items: start`):**
     - `Sunnah Tasbih Counter (+1 Drop per 33)` with `Tap Dhikr` watering animation.
     - `Sanctuary Levels & Drop Rewards` (`Lv 1–5` list + clickable links to `/`, `/exam`, `/circles`).
2. **Quran & 30-Juz Heatmap (`/oasis?tab=analytics`, [SafhAnalyticsView.tsx](file:///d:/CODES/safh-hifz-studio/src/components/SafhAnalyticsView.tsx)):**
   - Hero summary (`X / 6,236 Ayahs Known`, Quran Mastery %, Due Review count, Completed Surahs & Juz).
   - Segmented retention breakdown bar (`Mastered ≥80%`, `Growing 50–79%`, `Needs Care <50%`).
   - Switchable **30 Juz** / **114 Surahs** (`All 114`, `Started`, `Due`) solid-emerald heatmaps with amber due indicators and clickable Surah/Juz inspector (`Open Surah in Hifz Studio`).
   - **12-Week Consistency Calendar Heatmap** (84 days tracked).

---

## Screen 4 — Rooms & Khatam (`/circles`)

Segmented top bar switches between:
1. **Friend Rooms & Competitions ([SafhRoomsView.tsx](file:///d:/CODES/safh-hifz-studio/src/components/SafhRoomsView.tsx)):**
   - Real room creation/joining (`/api/rooms/[roomId]`), shareable `?room=...&name=...` invite link, `Your Rooms` pills, `Me vs Friends` side-by-side comparison bars, 1-tap Barakah nudges, custom Competition Sprint leaderboard, and honest persistence badge (`Redis` vs `Local`).
2. **30-Juz Khatam Circle ([SafhCirclesView.tsx](file:///d:/CODES/safh-hifz-studio/src/components/SafhCirclesView.tsx)):**
   - Live synced 30-Juz circle (`/api/circles/[circleId]`), shareable `?circle=...&name=...` invite link, `Your Circles` chips, **Directed Next Juz** card, **Synced Khatam Goal Pace** (`7d–30d` sprints + `/api/goals` sync), and interactive 30-Juz grid (`Study`, `Claim`, `Release`, `Done (+3)`).

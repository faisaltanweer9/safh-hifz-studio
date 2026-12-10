# Phase 2 Redesign & Engineering Plan — Midnight Sanctuary

> **CREATIVE DIRECTION NOTE (LEGACY VISUAL PROPOSALS):** Creative/visual layout, theme toggle, and screen-redesign proposals in this Phase 1 draft are **locked pending replacement** by the project owner's explicit Midnight Sanctuary design system, visual mockups, and acceptance criteria. Technical P0/P1 reliability, responsive, exam-correctness, and Quran-integrity engineering tracks remain valid.

**Constraint Context:** Solo developer, Buildathon submission deadline **Monday, Dec 14, 2026 (10:29 am IST)**.  
**Core Rule:** Preserve 100% of working backend routes, `@quranjs/api` OAuth2/PKCE flows, stateless cookie session fallbacks, and pure domain logic (`hifz-engine`, `hifz-analytics`, `milestone-poster`), while transforming UI/UX quality, mobile responsiveness, accessibility, and Quran integrity.

---

## 1. Library & Architecture Decision (Pragmatic Stack)

| Candidate | Decision | Rationale |
|---|---|---|
| **CSS Modules + CSS Custom Properties** | **Keep & Modularize** | Avoid Tailwind/shadcn full-repo migration risk; refactor `starter-shell.module.css` (`2,578` lines) into `tokens.css` + scoped feature stylesheets (`shell.module.css`, `studio.module.css`, `exam.module.css`, `oasis.module.css`, `rooms.module.css`). |
| **`framer-motion` (`^15.0.2`)** | **Keep & Wrap cleanly** | Already installed. Wrap app in `<MotionConfig reducedMotion="user">` and restrict usage to layout tile transitions, drawer reveals, and Oasis water drops. |
| **`lucide-react` (`^1.89.0`)** | **Keep** | Already installed and covers every UI icon cleanly. |
| **`Radix UI` / `shadcn/ui` / `Vaul` / `Sonner` / `cmdk` / `dnd-kit`** | **Defer (Do NOT install)** | Unnecessary bundle and rewrite overhead for a 4-day sprint. Custom accessible ARIA drawers, tabs, `<button>` controls, and native dialogs solve all identified WCAG issues cleanly. |
| **`@playwright/test`** | **P2 / Optional** | Keep headless verification scripts or add lightweight viewport smoke tests only after P0/P1 UI stabilizes. |

---

## 2. Prioritized Roadmap (P0 → P3)

### P0 — Submission-Critical Reliability, Layout & Quran Integrity (Days 1–1.5, ~8–10h)
1. **CSS Cascade & Universal Responsive Grid Repair (`starter-shell.module.css` / `tokens.css`)**
   - Close `@media (max-width: 540px)` cleanly at line `2126` vs `2300` so desktop calm studio rules restore immediately.
   - Add `min-width: 0` on `.workspace`, `.sidebar`, `.content-shell`, `.mainColumn`, and `flex-wrap: wrap` on `.nav` and chip rails so **Desktop (`1440×900`)**, **Tablet (`768×1024`)**, and **Mobile (`390×844`)** render with `scrollWidth <= innerWidth` (`0px` horizontal overflow).
   - Convert tablet/mobile sidebar navigation to a compact top header bar + slide-over navigation sheet (eliminating the `909px` wide `<aside>` void on `/search`, `/library`, etc.).
2. **Midnight Sanctuary Design Token System (`src/styles/tokens.css` + `globals.css`)**
   - Deploy semantic CSS tokens targeting **Midnight Sanctuary** Dark default + warm **Parchment Daylight** secondary theme:
     - `--bg-canvas: #10121C`
     - `--bg-surface: #181B28`
     - `--bg-elevated: #222636`
     - `--border-subtle: rgba(229, 231, 240, 0.09)`
     - `--accent-primary: #A7B5F5`
     - `--accent-primary-ink: #10121C` *(mandatory `#10121C` ink on `#A7B5F5` solid buttons for `8.88:1` AAA contrast; NEVER `#FFFFFF`)*
     - `--text-primary: #E5E7F0` (`14.37:1` on canvas)
     - `--text-muted: #A3A9BC` *(calibrated from `#969CAF` so elevated `#222636` surfaces stay cleanly above `5.3:1` AA)*
     - Semantic calm status tokens: `--status-sage: #7CD4B2`, `--status-amber: #E9BA72`, `--status-coral: #EE8B8B` (used subtly for Mastery, Due, and Missed cues).
   - Update `starter.config.ts` theme-color / metadata cleanly without breaking logo assets.
3. **Memory Lab (`Spotter`) Answer Spoiler Fix + SM-2 Exam Sync (`src/lib/hifz-exam.ts`, `SafhExamView.tsx`)**
   - Remove `secondary: \`Ayah \${v.verseKey}\`` *before* submission in Next-Ayah Spotter (`hifz-exam.ts:271`), showing verse keys *only after* the user selects an answer.
   - Fix `2×2` desktop / `1×4` mobile option grid (`grid-template-columns: repeat(2, minmax(0, 1fr))`), mute disabled `Check Sequence` appearance (`opacity: 0.45`, surface fill), convert Voice Reveal `<div onClick>` (`SafhExamView.tsx:738`) into accessible `<button type="button">`, and change `<textarea dir="rtl">` to `dir="auto"`.
   - Pipe completed exam results (`score >= 1` vs missed verses) directly into SM-2 `reviews` (`Good` / `Again`) and maintain a focused `"Weak Ayahs Queue"` CTA back to Hifz Studio.
4. **Quran Integrity & Tone Guardrails (`src/lib/hifz-engine.ts`, `SafhExamView.tsx`, `SafhOasisView.tsx`)**
   - Add an unmistakable, calm disclosure banner on Voice Recite-to-Match: *"Speech recognition verifies Arabic word sequence only — not Tajweed rules or Makharij articulation."*
   - Reframe Jannah Oasis level names and dhikr/tree copy into respectful **symbolic habit-garden metaphors** (e.g., `Tier 5 · Tranquil Sanctuary Grove` rather than claiming literal `Firdaus` rank or guaranteed divine reward).
5. **Production Persistence Guardrail & Documentation (`rooms-store.ts`, `circles-store.ts`, `README.md`)**
   - Deduplicate `rooms-store.ts` & `circles-store.ts` behind one shared `src/lib/hybrid-store.ts` helper, and expose an honest status indicator when running in local/volatile serverless mode without `REDIS_URL` on Vercel.
   - Update `README.md` with accurate Safh routes, Midnight Sanctuary overview, and Vercel `REDIS_URL` / Redirect URI instructions.

---

### P1 — High-Impact UX Differentiators (Days 2–2.5, ~10–12h)
1. **Hifz Studio (`/` — "Memorise") Focused Redesign (`SafhHifzStudio.tsx` split into focused components)**
   - Collapse 4 stacked top rows into **2 calm layers**:
     1. Minimal Header strip: Surah title + Arabic calligraphy name + active verse progress + `Surah Picker` / `Options` trigger.
     2. Dedicated Floating Studio Dock: Play/Loop Qari control + segmented Mode selector (`Study`, `First Words`, `Masked`, `Blindfold` with `aria-pressed`) + Focus toggle.
   - Fix `1. Al-Fatihah` pill clipping inside Options slide-over drawer.
   - Convert Tafsir + Hadith Q&A + Mutashabihat triggers into a clean slide-over Inspector Sheet so the Quran Ayah Canvas remains centered and unhurried (Readwise + Endel calm).
2. **Jannah Oasis (`/` -> `/oasis` — "Grow") + Responsive Heatmap Refinement (`SafhOasisView.tsx`, `SafhAnalyticsView.tsx`, `JannahTreeSvg.tsx`)**
   - Harmonize `JannahTreeSvg` strokes and sky backdrop with `#10121C` Midnight Sanctuary + soft `#A7B5F5` moonlight + sage foliage, and center the `<svg>` container properly on `390×844` mobile viewports (`max-width: 100%; height: auto`).
   - Consolidate the 4 crowded right-hand cards into 2 disciplined modules: (1) Daily Sanctuary Nurture (Animated Water Drop + Persistent 33× Sunnah Tasbih + Streak badge) and (2) Growth Guide (compact expandable modal/accordion for earning rates & Milestones), keeping 1080×1350 Canvas PNG Export clean and one click away.
   - Redesign 12-week Consistency Heatmap in `SafhAnalyticsView.tsx` to crisp Apple Health / GitHub-style compact `12px–14px` micro-squares inside a horizontally scrollable track, and make `114 Surahs` / `30 Juz` responsive without horizontal page overflow.
3. **Supporting Search Fix (`/search`)**
   - Remove false `"Searching..."` flash on initial mount.
   - Enrich `/api/quran/search` response rendering in `starter-shell.tsx` to display **Surah reference badge + Arabic snippet + highlighted translation match**, matching live Quran Foundation Search API data cleanly.

---

### P2 — Polish, De-duplication & Automated Verification (Day 3, ~4–6h)
1. **Decompose Oversized `starter-shell.tsx` (`1,646` lines):**
   - Extract supporting views (`SearchPanel`, `LibraryPanel`, `GoalsPanel`, `ReflectPanel`, `SettingsPanel`, `ReaderPanel`) into `src/components/supporting/*.tsx`, reducing `starter-shell.tsx` to clean shell navigation + route dispatch (`<350` lines).
   - Add skeleton loaders to `/circles` Friend Room (`"Loading Friend Room..."` replacement) and `/oasis` initial mount.
2. **Keyboard Accessibility & Screen Reader Pass:**
   - Full `role="tablist"` / `role="tab"` / `aria-selected` on Oasis & Circles sub-tabs.
   - Focus-visible rings (`2px solid #A7B5F5`) verified across all interactive buttons, ayah chips, and word tokens.
3. **Verification Suite Extension:**
   - Extend Vitest unit tests (`npm test`) to verify Spotter spoiler omission, exam SM-2 writeback, and WCAG contrast token invariants, plus run full browser checks across `1440×900`, `768×1024`, and `390×844`.

---

### P3 — Post-Buildathon Enhancements (After Dec 14, 2026)
- `Cmd+K` Command Palette across Surahs, Juz, Exam modes, and Bookmarks (Arc / Linear feel).
- Multi-device end-to-end encrypted backup or IndexedDB audio segment caching for offline airplane Hifz.
- Playwright visual regression CI pipeline across dark/light viewports.

---

## 3. Proposed Component & CSS Module Structure

```text
src/styles/
  tokens.css              # Midnight Sanctuary (#10121C) + Daylight Parchment CSS variables
src/components/
  shell/
    AppShell.tsx          # Responsive rail + mobile drawer + <MotionConfig>
    shell.module.css
  studio/
    SafhHifzStudio.tsx    # Orchestrator (split from 1,351 lines to ~350 lines)
    AyahCanvas.tsx        # Focused Arabic/WBW/Translation reader
    StudyModeBar.tsx      # Segmented recall bar (aria-pressed) + audio loop
    StudioInspector.tsx   # Slide-over Tafsir + Hadith + Mutashabihat drawer
    OptionsSheet.tsx      # Script, Mushaf, font sliders, switches
    studio.module.css
  exam/
    SafhExamView.tsx
    exam.module.css
  oasis/
    SafhOasisView.tsx
    SafhAnalyticsView.tsx
    JannahTreeSvg.tsx     # Midnight Sanctuary SVG palette harmonization
    oasis.module.css
  rooms/
    SafhRoomsView.tsx
    SafhCirclesView.tsx
    rooms.module.css
  supporting/             # Extracted from starter-shell.tsx
    SearchPanel.tsx
    LibraryPanel.tsx
    GoalsPanel.tsx
    ReflectPanel.tsx
    SettingsPanel.tsx
    ReaderPanel.tsx
```

---

## 4. Effort Summary & Sequencing Before Dec 14 Submission

| Phase | Scope | Est. Effort | Gate / Verification |
|---|---|---:|---|
| **Stage 1 (P0)** | CSS brace fix, responsive grid/drawer (`390×844` / `768×1024`), Midnight Sanctuary `tokens.css`, Spotter spoiler + Exam SM-2 writeback, Quran integrity disclaimers, shared `hybrid-store` | **8–10 hrs** | `0px` horizontal overflow on all routes, `66+` Vitest tests passing, `npm run build` + `lint` clean |
| **Stage 2 (P1)** | Hifz Studio calm consolidation & Inspector sheet, Oasis SVG harmonization + compact Heatmap + right-rail declutter, Search result Arabic + snippet enrichment | **10–12 hrs** | Browser visual verification across 3 viewports + Canvas 1080×1350 PNG export check |
| **Stage 3 (P2)** | Split `starter-shell.tsx` (`1,646` -> `<350` lines), Friend Room skeleton, ARIA tabs, final Vercel deploy (`APP_BASE_URL`, `REDIS_URL`, Quran ID Redirect URI) & README/demo prep | **4–6 hrs** | Full `lint`, `build`, `test`, `smoke:config`, `smoke:routes`, `sdk:status` + live OAuth smoke test |

**Total Estimated Phase 2 Effort:** **22–28 focused hours** across Days 1–3, leaving buffer before **Mon, Dec 14, 10:29 am IST** for video recording and BuildGood submission.

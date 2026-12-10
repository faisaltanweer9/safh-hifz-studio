# UI/UX & Accessibility Audit — Safh · Hifz Studio (Phase 1)

> **CREATIVE DIRECTION NOTE:** Provisional palette/layout notes here capture the Phase 1 technical & accessibility audit. Unified visual identity (**Midnight Sanctuary**: Obsidian precision + Midnight Sanctuary calm + Celestial artistry, not dual theme selectors) will follow external owner-supplied specs.

**Audit Scope:** Runtime inspection across **Desktop (`1440×900`)**, **Tablet (`768×1024`)**, and **Mobile (`390×844`)** on `http://localhost:3000`, paired with code-level inspection of CSS Modules, typography, accessibility semantics, and proposed **Midnight Sanctuary** tokens.  
**Browser Evidence Directory:** `C:\Users\princ\.gemini\antigravity\brain\bbe3f69e-6ab2-479d-b6f4-3025513ba6ce\browser_sandbox\screenshots\`

---

## 1. Visual Hierarchy, Layout & Global Shell Evaluation

### 1.1 Shell & Navigation (`src/components/starter-shell.tsx`, `starter-shell.module.css`)
- **Desktop (`1440×900`):** Two-column CSS grid (`grid-template-columns: 260px minmax(0, 1fr)`) renders cleanly with calm breathing room. Left rail houses brand mark, theme toggle (`Graphite Dark` / `Parchment Light`), 4 primary pillars (`Hifz Studio`, `Memory Exams`, `Jannah Oasis`, `Rooms & Khatam`), collapsible `Quran ID Sync Tools` accordion (exposing `/search`, `/library`, `/goals`, `/reflect`, `/settings`, `/read/1`), and `Access Mode` (`Guest Demo Mode` / `Sign in with Quran ID`).
- **Tablet (`768×1024`) & Mobile (`390×844`) — P0 Responsive Failure:**
  - `.workspace` switches to `grid-template-columns: 1fr` below `960px` (`1fr` implies `minmax(auto, 1fr)`), and `.sidebar` / `.content-shell` omit `min-width: 0`.
  - Meanwhile, `.nav` displays horizontal chips without wrapping, or wide child controls expand the grid track.
  - **Measured Runtime Impact:** `<aside class="sidebar">` expands to `784.53px` on `/` and `909.14px` on `/search`, `/library`, `/goals`, `/reflect`, `/settings`, and `/read/1`. At `390×844`, this clips the right half of the Basmalah, ayah `67:1`, chapter pills, and action buttons completely off-screen (`step_26_shot_3.png`).
  - Furthermore, on supporting pages (`/search`, `/library`, `/goals`, `/reflect`, `/settings`, `/read/1`), an expanded `Quran ID Sync Tools` drawer in `<aside>` leaves a tall blank void underneath the navigation list before the main page card starts.

### 1.2 CSS Media-Query Syntax Bug (P0)
- Inspecting `src/components/starter-shell.module.css` lines `2020–2300` reveals that `@media (max-width: 540px) {` opens at **line 2126** and does not close until **line 2300**.
- Because of that unclosed brace, **desktop rules defined below line 2126** (`.calmHeroCard`, `.quietChip`, `.calmToolbar`, `.optionsDrawer`, `.calmGradeBtn`, `.mutashabihatCalm`, etc.) only apply when `viewport <= 540px`. Desktop/Tablet currently fall back to partial/older rules and unstyled browser defaults in some subcomponents.

### 1.3 Surface & Aesthetic Alignment vs. Midnight Sanctuary
- Current Light Mode uses warm parchment (`#faf7f2` canvas / `#ffffff` cards) with emerald/ochre accents (`#15803d` / `#b45309`). Current Dark Mode uses neutral charcoal/graphite (`#111214` / `#191a1e`) with green (`#10b981`) and gold (`#e5b55c`) accents.
- To realize **Midnight Sanctuary** (`#10121C` canvas, `#181B28` surface, `#222636` elevated, `#A7B5F5` periwinkle-lavender accent, `#E5E7F0` primary ink, `#969CAF` muted ink), dark green/gold accents must be retired in favor of calm architectural contrast, crisp hairline borders (`rgba(229, 231, 240, 0.08)`), minimal surface nesting, and generous vertical whitespace—eliminating residual generic dashboard badges and multi-row toolbars.

---

## 2. Provisional "Midnight Sanctuary" Palette — WCAG 2.1 Accessibility Audit

Calculated exact relative luminance contrast ratios for the proposed tokens:

| Token Pair | Hex Values | Contrast Ratio | WCAG 2.1 Rating | Verdict & Recommendation |
|---|---|---:|---|---|
| Primary text on Canvas | `#E5E7F0` on `#10121C` | **14.37 : 1** | **AAA** | Ideal for Arabic script & main prose |
| Primary text on Surface | `#E5E7F0` on `#181B28` | **12.50 : 1** | **AAA** | Ideal for Ayah cards & Study surfaces |
| Primary text on Elevated | `#E5E7F0` on `#222636` | **10.30 : 1** | **AAA** | Ideal for popovers, active chips, Options |
| Muted text on Canvas | `#969CAF` on `#10121C` | **6.55 : 1** | **AA (AA+)** | Safe for metadata & hints |
| Muted text on Surface | `#969CAF` on `#181B28` | **5.70 : 1** | **AA** | Safe for subtitles |
| Muted text on Elevated | `#969CAF` on `#222636` | **4.71 : 1** | **AA (tight)** | **Tight margin (4.5:1 min).** Bump muted text on elevated controls or labels to `#A3A9BC` (**5.5:1+**) |
| Accent on Canvas | `#A7B5F5` on `#10121C` | **8.88 : 1** | **AAA** | Excellent for active icons, text links, focus rings |
| Accent on Surface | `#A7B5F5` on `#181B28` | **7.73 : 1** | **AAA** | Safe for outline buttons & interactive badges |
| **White text on Solid Accent** | `#FFFFFF` on `#A7B5F5` | **2.02 : 1** | **FAIL (<3:1)** | **DO NOT USE WHITE TEXT ON `#A7B5F5` BUTTONS.** Solid primary CTAs using `#A7B5F5` fill MUST use `#10121C` dark text (**8.88 : 1 AAA**) |
| Status Accents (Missing) | Needs semantic pair | — | Needs calibration | Introduce calm, desaturated status accents (`#7CD4B2` Sage for Mastered/Success, `#E9BA72` Warm Amber for Review/Due, `#EE8B8B` Soft Coral for Missed/Reset) paired with dark `#10121C` text when solid, or `12%` tinted surfaces with light `#E5E7F0` ink |

---

## 3. Route-by-Route Visual & UX Audit

### 3.1 Hifz Studio (`/`)
- **Desktop Dark (`step_4_shot_1.png`) & Light (`step_6_shot_2.png`):**
  - *Strengths:* Authentic `UthmanicHafs1Ver18` and `indopak-nastaleeq-waqf-lazim` fonts render crisply with end-of-ayah ornament symbols intact. Basmalah appears automatically for chapters other than At-Tawbah. Word-by-Word interactive tokens and Mutashabihat Guard cards sit legibly beneath the verse.
  - *Weaknesses:* Stacked above the ayah card are 4 distinct UI rows: (1) Hero title + Surah pills + Jump dropdown, (2) Qari Playback + Mode buttons + List/Focus/WBW/Options strip, (3) Prev/1..30/Next horizontal ayah ribbon, and (4) Ayah action bar + grading footer. That creates unnecessary cognitive load for an app positioning itself like Endel + Readwise Reader.
  - *Clipped Control (`step_18_shot_1.png`):* Inside the `Options` drawer, `1. Al-Fatihah` and adjacent quick-Surah chips truncate/clip slightly along the edge.
  - *Study Modes (`step_6_shot_3.png`, `step_18_shot_2.png`, `step_18_shot_3.png`):* First Words, Masked, and Blindfold modes function visually, though Blindfold relies on mouse hover / click without explicit keyboard focus indicator or `aria-pressed` state on mode switches.
  - *Tafsir Drawer (`step_24_shot_1.png`):* Clean inline reveal on `67:1` with source attribution, though opening multiple drawers expands scroll height instead of an uncluttered side/bottom sheet.
- **Tablet (`step_26_shot_2.png`) & Mobile (`step_26_shot_3.png`):**
  - Severe horizontal overflow (`784.53px` container width inside `390px` viewport) slices Basmalah, verse text, and toolbar actions on the right.

### 3.2 Memory Exams (`/exam`)
- **Sequence Tile Match (`step_34_shot_1.png`):** Crisp Arabic phrase chunks and reordering interaction; however, the disabled `Check Sequence` button renders in vibrant saturated emerald, misleading users into thinking it is clickable.
- **Next-Ayah Spotter (`step_43.png`) — Critical UX + Functional Bug:**
  - Every multiple-choice option displays `Ayah 67:2` (exact target verse key!) directly underneath the Arabic text *before the user guesses* (from `src/lib/hifz-exam.ts` line `271`). Any user immediately sees the answer key (`67:2` vs `67:5`, `67:8`, `67:12`).
  - Layout displays 4 options in a 3-column grid, leaving an awkward orphan 4th card on a second row (`3+1`). Should be symmetric `2×2` on Desktop/Tablet and `1×4` on Mobile.
- **Mutashabihat Cloze (`step_36_shot_2.png`):** Works cleanly and shows meaningful similar-verse context.
- **Voice Recite-to-Match (`step_45_shot_2.png`):** Clear fallback text input, but:
  - `<div onClick>` wraps the hidden-ayah reveal area (`SafhExamView.tsx` line `738`) instead of a native `<button>`.
  - `dir="rtl"` applied to the `<textarea>` clips the left edge of the English placeholder `"Or paste/type the ayah you recited in Arabic..."`. Setting `dir="auto"` fixes bilingual placeholder alignment cleanly.
  - **Quran Integrity:** No visible disclaimer stating that Web Speech API word-matching checks lexical sequence only and **is not Tajweed or pronunciation grading**.
- **Tablet & Mobile (`step_36_shot_4.png`, `step_36_shot_5.png`):** Same sidebar horizontal expansion pushes content rightward on small viewports.

### 3.3 Jannah Oasis (`/oasis`) & Analytics (`?tab=analytics`)
- **Oasis Tab — Desktop (`step_48_shot_1.png`):**
  - *Strengths:* The `JannahTreeSvg` layered foliage + crescent + water drop splash renders crisply with `0` console errors; 33× Sunnah Tasbih persists across reloads; 1080×1350 Milestone Poster generator renders cleanly with Preview and Download.
  - *Weaknesses:* Noticeable dense card stack on the right (`Forest & Streak Sanctuary`, `Sunnah Tasbih Counter`, `How to Earn Multiple Jannah Trees`, `Oasis Level & Tree Roadmap (Levels 1–5)`), creating long scroll and visual competition with the primary SVG sanctuary.
  - **Quran Integrity / Tone:** Tier 5 `"Level 5 · Firdaus Eternal Garden"` and deterministic wording (`hadithCue` / tree-earning copy) risk sounding like literal spiritual rank or guaranteed Jannah reward rather than a calm symbolic habit garden inspired by dhikr/effort reflection.
- **Oasis Tab — Mobile (`step_50_shot_2.png`):** SVG artwork shifts noticeably off-center to the right and clips inside its card due to viewport width mismatch (`420`/`440` SVG frame + grid overflow).
- **Analytics Tab (`?tab=analytics`) — Desktop (`step_53_shot_1.png`, `_2.png`, `_3.png`) & Tablet (`step_53_shot_4.png`) & Mobile (`step_53_shot_5.png`):**
  - `30 Juz` overview (`step_53_shot_1.png`) renders clearly on Desktop.
  - `114 Surahs` (`step_53_shot_2.png`) and `12-Week Consistency Heatmap` (`step_53_shot_3.png`):
    - On Desktop, the 12-week heatmap uses full-width responsive squares with `aspect-ratio: 1`, causing each tiny activity square to blow up to `~50px+ × 50px+` (massive chunky blocks instead of crisp Linear/GitHub-style `12px–14px` micro-cells).
    - On Tablet (`step_53_shot_4.png`) and Mobile (`step_53_shot_5.png`), the multi-column Surah grid and 12-column heatmap overflow horizontally and clip against the container edge.

### 3.4 Friend Rooms & Khatam (`/circles`)
- **Desktop (`step_63_shot_1.png`, `step_63_shot_2.png`):**
  - Initial render flashes `"Loading Friend Room..."` before switching cleanly to live room data; missing skeleton causes slight layout jump.
  - Room leaderboard, side-by-side friend bars, 1-tap Barakah Nudges, and 30-Juz Directed Khatam grid all work cleanly without errors (`GET/POST /api/rooms/[roomId]` and `/api/circles/[circleId]` return `200`).
  - Minor layout clutter: room creation, share invite, nudge composer, leaderboard, activity feed, and tab switch sit densely without progressive disclosure.
- **Tablet & Mobile (`step_63_shot_3.png`, `step_63_shot_4.png`):** Affected by global `.workspace` mobile grid overflow; needs stacked single-column action spacing.

### 3.5 Supporting Tools (`/search`, `/library`, `/goals`, `/reflect`, `/settings`, `/read/1`)
- **Search (`/search` — `step_68_shot_1.png`, `_2.png`):**
  - Initial empty state flashes `"Searching..."` briefly even before a query runs.
  - Querying `"mercy"` shows bare verse key pills (`"Open 1:1 in the reader"`) with **zero Arabic text, Surah name, or highlighted English snippet**, forcing blind clicks.
- **Library, Goals, Reflect, Settings, Reader (`step_73_shot_*`, `step_77_shot_*`, `step_84_shot_*`):**
  - Functionally solid guest fallbacks & Quran ID OAuth prompts (`200 OK`), rendered through `StarterShell`.
  - On Tablet/Mobile, `aside` expands to `909.14px × 332.6px`, pushing the supporting panel far below a blank sidebar zone when `Quran ID Sync Tools` is open.

---

## 4. Accessibility, Typography & Motion Evaluation

1. **Keyboard & ARIA Gaps:**
   - Study mode buttons (`Study`, `First Words`, `Masked`, `Blindfold`) in `SafhHifzStudio.tsx` omit `aria-pressed` (unlike clean toggle semantics).
   - Exam voice recall hidden verse reveal (`SafhExamView.tsx:738`) uses `<div onClick>` instead of `<button type="button">` — unreachable via `Tab` / `Enter`.
   - Tab bars (`Jannah Oasis` / `Heatmap`, `Friend Rooms` / `Khatam`) behave as pills rather than full `role="tablist"` + `role="tab"` + `aria-selected` keyboard navigation.
2. **Arabic & RTL Typography:**
   - Fonts (`UthmanicHafs1Ver18.woff2` and `indopak-nastaleeq-waqf-lazim-v4.2.1.woff2`) load locally via `next/font/local` with zero external CDN latency and preserve end-of-ayah markers (`۝`).
   - Slider scaling (`1.6rem–2.8rem`) works well in Hifz Studio, though Exam/Search/Reader should respect uniform `line-height: 2.15–2.35` so Indo-Pak diacritics (`tashkeel`) never clip vertically.
3. **Motion (`framer-motion`):**
   - Already installed (`^15.0.2`), giving tactile shared-layout snapping on exam tiles, Barakah drop feedback, and Tafsir reveals.
   - Missing global `MotionConfig reducedMotion="user"` wrapper or explicit `@media (prefers-reduced-motion: reduce)` CSS guards.

---

## 5. World-Class Reference Pattern Mapping

| Reference App | Specific Pattern Observed / Applicable to Safh |
|---|---|
| **Linear** | Whisper-quiet `#10121C`/`#181B28` layering, `1px` subtle borders, single-line header chrome, `Cmd+K` / quick jump command feel |
| **Readwise Reader** | Uncluttered reading canvas with collapsed-by-default options drawer (`Options`) and floating minimal ayah bar |
| **Endel** | Atmospheric dark focus canvas where controls recede automatically when audio or Blindfold mode starts |
| **Brilliant** | Symmetric `2×2` question options, disabled-until-ready Submit button, immediate mistake explanation & spaced retry |
| **Forest & Finch** | Gentle ambient sanctuary garden where trees represent personal consistency habits without high-pressure competition or religious overclaims |
| **Apple Health** | Clean 12-week compact micro-tile heatmap (`12–14px` cells, horizontal scroll container) paired with calm summary metrics |
| **Tarteel** | Recitation-first canvas, clear hidden-verse reveal cues, and unmistakable distinction between text matching vs. Tajweed coaching |

---

## 6. Justified Experience Scores (Out of 10)

| Experience Area | Current Score | Justification from Observed Evidence |
|---|---:|---|
| **1. Hifz Studio (`/`)** | **6.5 / 10** | Strong Quran script rendering, audio loop, WBW, Tafsir, Mutashabihat, and SM-2 state; penalized by 4-row header/toolbar clutter, trapped CSS media query (`lines 2126–2300`), clipped Options pill, and `784.5px` mobile overflow. |
| **2. Memory Lab (`/exam`)** | **5.5 / 10** | Good 4-mode variety and Arabic text normalization; penalized severely by **Spotter answering-key spoiler** (`Ayah 67:2` visible), unbalanced `3+1` grid, bright disabled button, `<div onClick>`, no mistake-log/SM-2 writeback, and missing speech-vs-Tajweed disclaimer. |
| **3. Jannah Oasis (`/oasis` + Analytics)** | **6.0 / 10** | Charming animated SVG, real Canvas 1080×1350 PNG export, persistent Tasbih, and 114-Surah/30-Juz coverage; penalized by card overload, mobile SVG clipping, oversized `50px+` heatmap blocks, overflow on Tablet/Mobile, and over-deterministic religious naming (`Firdaus Eternal Garden`). |
| **4. Rooms & Khatam (`/circles`)** | **7.0 / 10** | Real multi-tab room & 30-Juz collective state, comparison bars, nudges, and working invite URLs (`200 OK`); needs skeleton loading state (removes `"Loading Friend Room..."` flash), mobile grid polish, and cross-device Redis notice. |
| **5. Navigation Shell & Supporting (`/search`, `/library`, etc.)** | **5.0 / 10** | Clean Desktop sidebar structure and solid OAuth/PKCE foundation; penalized heavily by universal Tablet/Mobile horizontal overflow (`909px` aside), empty search snippets (`"Open 1:1 in the reader"`), and blank vertical gaps below sidebar accordion. |

**Overall Baseline UX Score:** **6.0 / 10** — high-substance engine and Quran Foundation integration held back by responsive CSS bugs, visual crowding, and a few fixable P0 correctness slips.

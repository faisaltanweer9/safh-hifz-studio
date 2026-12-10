# Hifz Learning Engine & Analytics Math

Core logic lives cleanly in pure, unit-tested TypeScript modules:
- [src/lib/hifz-engine.ts](file:///d:/CODES/safh-hifz-studio/src/lib/hifz-engine.ts) (`hifz-engine.test.ts`)
- [src/lib/hifz-analytics.ts](file:///d:/CODES/safh-hifz-studio/src/lib/hifz-analytics.ts) (`hifz-analytics.test.ts`)
- [src/lib/hifz-exam.ts](file:///d:/CODES/safh-hifz-studio/src/lib/hifz-exam.ts) (`hifz-exam.test.ts`)
- [src/lib/hifz-rooms.ts](file:///d:/CODES/safh-hifz-studio/src/lib/hifz-rooms.ts) (`hifz-rooms.test.ts`)

---

## 1. SM-2 Spaced Repetition (`computeNextSm2Review`)

Each ayah review record (`VerseReviewRecord`) tracks `intervalDays`, `easeFactor`, `repetitions`, `masteryPercent`, `lastRatedAt`, and `dueAt`:

| Grade | Ease Factor Delta | Interval Formula | Mastery Update | Oasis Drops |
| :--- | :--- | :--- | :--- | :--- |
| **`again`** | `max(1.3, prev - 0.2)` | `1d` (resets `repetitions = 0`) | `max(15, prev - 10)` | `0` |
| **`hard`** | `max(1.4, prev - 0.1)` | `1d` first, else `max(1, round(prev * 1.2))` | `min(85, prev + 12)` | `+1` |
| **`good`** | `min(2.8, prev + 0.04)` | `1d -> 3d -> round(max(1, prev) * ease)` | `min(95, prev + 22)` | `+1` |
| **`mastered`** | `min(3.0, prev + 0.12)` | `4d` first, else `round(max(2, prev) * ease * 1.25)` | `100%` | `+2` |

---

## 2. Jannah Oasis Progression (`calculateOasisProgress` & `getOasisForestSummary`)

- **`DROPS_PER_TREE = 10`:** Every `10` Barakah Drops plants `1` full tree (`treesPlanted = floor(totalDrops / 10)`).
- **4 Botanical Growth Stages (`currentTreeDrops = totalDrops % 10`):**
  - `0–1` (`stageIndex: 0`): Sacred Seed / Sprout
  - `2–4` (`stageIndex: 1`): Nurtured Sapling
  - `5–7` (`stageIndex: 2`): Flourishing Tree
  - `8–9` (`stageIndex: 3`): Fruit-Bearing Sanctuary Tree
- **5 Unlockable Sanctuary Levels (`OASIS_LEVEL_TIERS`):**
  1. *Seedling Sanctuary* (`0` trees)
  2. *Emergent Grove* (`1+` trees or `3d` streak)
  3. *Flourishing Orchard* (`3+` trees or `7d` streak)
  4. *Rawdah Paradise Forest* (`6+` trees or `14d` streak)
  5. *Firdaus Eternal Garden* (`10+` trees or `21d` streak)
- **Companion Forest Count:** `min(10, treesPlanted + floor(streakDays / 3))`.

---

## 3. Whole-Quran & 30-Juz Analytics (`computeQuranAnalytics`)

- **Total Ayahs:** Exact **6,236** verses across `QURAN_SURAH_META` (`114` Surahs) and `JUZ_BOUNDARIES` (`30` Juz starting at `1:1`, `2:142`, ..., `78:1`).
- **Mastery Threshold:** An ayah counts as **Mastered** when `masteryPercent >= 80`, **Growing** at `50–79%`, and **Needs Care** under `50%`. Due ayahs are flagged when `new Date(dueAt).getTime() <= nowMs`.
- **Heat Scale (`0–4`):** Computed per Surah and per Juz using continuous mastery weighting (`effectiveCoverage`) plus `100%` deep emerald completion (`heatLevel: 4`).
- **84-Day Activity Heatmap (`computeActivityHeatmap`):** Combines `safh_activity_log_v1` event counts (`YYYY-MM-DD`) and consecutive `streakDays`.

---

## 4. Social Scoring (`calculateMemberScore`)

In Friend Hifz Rooms:  
`score = (ayahsMastered * 10) + drops + (streakDays * 5) + round(examAccuracy / 10)`

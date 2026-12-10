# Volume 05 — Today & Personal Progress (`APPROVED v1.0`)

**Implemented:** December 10, 2026  
**Authority:** [DESIGN_SYSTEM.md](file:///d:/CODES/safh-hifz-studio/docs/DESIGN_SYSTEM.md), [CREATIVE_DIRECTION.md](file:///d:/CODES/safh-hifz-studio/docs/CREATIVE_DIRECTION.md), [MOTION_GUIDELINES.md](file:///d:/CODES/safh-hifz-studio/docs/MOTION_GUIDELINES.md), and Volume 04 Unified Daily Engine (`safh_oasis_state_v3`).

## 1. Canonical Data Sources Used

| Concern | Source Store / Module | Selector / Contract |
| :--- | :--- | :--- |
| **Daily Activity, Streak & Freezes** | `safh_oasis_state_v3` (`src/lib/oasis/daily-engine.ts`) | [src/lib/oasis/selectors.ts](file:///d:/CODES/safh-hifz-studio/src/lib/oasis/selectors.ts) (`selectTodayTree`, `selectTodayActivity`, `selectActivityStreak`, `selectRemainingFreezes`, `selectHistoricalForest`) |
| **Quran SM-2 Retention** | `safh_hifz_reviews_v1` | [src/lib/progress/progress-selectors.ts](file:///d:/CODES/safh-hifz-studio/src/lib/progress/progress-selectors.ts) (`classifyQuranCoverageTiers`, `selectPersonalProgressSnapshot`) |
| **Memory Lab Exercise Attempts** | `safh_exercise_attempts_v1` | `buildMemoryLabPerformance` (`verse-builder`, `continue-ayah`, `listen-select`, `mutashabihat`, `missing-words`, `identify-surah`, `recite-memory`) |
| **Resume Cursor** | `safh_last_studied_v1` | Read cleanly on `/today` load & route navigation without automatic audio playback |
| **Adaptive Daily Plan** | `safh_daily_plan_v1` | [src/lib/progress/daily-plan.ts](file:///d:/CODES/safh-hifz-studio/src/lib/progress/daily-plan.ts) (`buildAdaptiveDailyPlan`) |
| **Activity Trends & 84-Day Heatmap** | `safh_oasis_state_v3.activityLedger` + `safh_activity_log_v1` | [src/lib/progress/activity-aggregation.ts](file:///d:/CODES/safh-hifz-studio/src/lib/progress/activity-aggregation.ts) (`buildConsistencyHeatmap`, `aggregateLearningActivity`) |

## 2. Implemented Experience

- **`/today` (`TodayView`):**
  - Instrument Serif greeting (`"Assalamu Alaikum."` + local date + sync/guest clarity badge).
  - Real `Resume learning` strip (exact active Surah/ayah) or `"Begin your Quran journey"` Surah picker for new learners.
  - Deterministic adaptive daily planner supporting 4 profiles (`reader`, `beginner`, `active-hifz`, `hafiz`) and `5m` / `15m` / `30m` / custom durations with prioritize-due-revision safeguards, Reorder/Skip/Complete controls, and deep launch actions into `/` and `/exam`.
  - Compact `TodayOasisPreview` rendering the live Canvas 2D botanical tree (`JannahForestCanvas`), plus unified `DailyActivitySummary` and compact Personal Progress strip.
- **`/progress` (`PersonalProgressView`) + `/oasis?tab=analytics` compatibility:**
  - Honest 5-card overview (`Unique Ayahs Studied`, `Validated Retained`, `Reviews Due`, `Activity Streak + Freezes`, `Recorded Listening`).
  - Lightweight SVG/CSS `LearningActivityChart` (`7d`, `30d`, `12 Weeks`).
  - `ConsistencyHeatmap` explicitly distinguishing active learning days from Freeze-Protected (`F`) days without fabricating missing activity.
  - `QuranCoverageMap` separating `Not Started`, `Studied`, `Indep. Recalled`, `Retained` (`>=80%` SM-2 mastery & repetitions), and `Due Revision`, backed by interactive 30-Juz & 114-Surah coverage maps.
  - `MemoryPerformance` per-exercise breakdown separating `Assisted`, `Uncertain`, and `Skipped` attempts, with explicit browser speech disclosure.
  - Genuine `Listening` & `Jannah Oasis History` panels.
- **Navigation Shell:** Added `Today` (`/today`) as the primary first destination across Desktop Sidebar and Mobile Bottom Navigation (`5` destinations), keeping `Personal Progress` (`/progress`), `Library`, `Goals`, `Reflections`, `Search`, and `Settings` accessible cleanly.

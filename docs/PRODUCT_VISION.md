# Product Vision — Safh · Hifz Studio

## Mission

**Safh · Hifz Studio** is a focused, standalone Next.js 14 Quran memorization (*Hifz*) studio built for the **BuildGood / LaunchGood Ramadan Global Buildathon 2026 (Track 02: Quran, partnered with Quran Foundation)**.

Our goal is to turn passive Quran reading into an active, measurable, spiritually motivating daily *Hifz* loop powered live by **Quran Foundation APIs** and **Quran ID**.

## The 4 Core Problems We Solve

1. **Passive reading ≠ active recall:** Re-reading ayahs hides weak transitions and *Mutashabihat* (similar verse endings across Surahs) until exam time.
2. **Script familiarity breaks memorization:** Many learners memorize in **IndoPak Nastaleeq** while others use **Uthmani Hafs**. Both must render crisply using genuine Mushaf fonts.
3. **Lack of measurable retention visibility:** Huffaz rarely know how much of all **6,236 ayahs** and **30 Juz** is firmly retained versus due for spaced review.
4. **Motivation fades when memorizing alone:** Learners stay consistent when spiritual progress (**Jannah Oasis**) and community accountability (**Real Friend Hifz Rooms & Directed 30-Juz Khatam Circles**) live in one serene workspace.

## The 4 Winning Product Pillars

Keep primary navigation restricted to these 4 core workspaces (secondary utilities stay inside **Quran ID Sync Tools**):

| Pillar | Route | User Outcome |
| :--- | :--- | :--- |
| **1. Hifz Studio** | `/` | Memorize cleanly in Uthmani or IndoPak with progressive recall masks (`Study`, `First Words`, `Masked`, `Blindfold`), Word-by-Word tap audio, Qari loop player, Tafsir/Hadith/Q&A/Qira'at insight, Mutashabihat Guard, and SM-2 grading. |
| **2. Memory Exams** | `/exam` | Prove mastery across 4 active recall modes: Sequence Tile Match, Next-Ayah Spotter, Mutashabihat Cloze, and Arabic Voice Recite-to-Match. |
| **3. Jannah Oasis & Analytics** | `/oasis` | Grow a living 4-stage sanctuary tree and 5-level companion forest via Barakah Drops & `33×` Sunnah Tasbih, export `1080×1350` milestone PNGs, and inspect Whole-Quran (114 Surahs) & 30-Juz heatmaps. |
| **4. Rooms & Khatam** | `/circles` | Join real Friend Hifz Rooms (no fake bots) for side-by-side comparisons, 1-tap Barakah nudges, and sprints, plus claim/complete Juz slices in live-synced 30-Juz Khatam Circles tied to Quran Foundation goals. |

## Strict Repository Boundaries

- **100% Standalone Repository:** Everything lives cleanly inside `safh-hifz-studio`. Never import code or assets from unrelated repositories.
- **Guest Demo + Optional Quran ID Sync:** Every core feature works immediately in Guest Mode; connecting **Quran ID** unlocks cross-device cloud sync (`bookmarks`, `collections`, `notes`, `preferences`, `goals`, `readingSessions`, `activityDays`, `streaks`, `userSync`, `profile`, and `QuranReflect`).
- **Server/Public SDK Boundary:** Never import `@quranjs/api/server` into client components or expose secrets/tokens in client bundles, HTML, or logs.

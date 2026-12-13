# Safh Hifz Studio — User Research & Product Validation Report

> **Status:** Genuine Early Access Research Report (`0.7.0-beta`, Round `beta-round-1`)  
> **Collection Source:** Read-only retrieval from production Upstash Redis key `safh:v2:feedback:responses` on **December 13, 2026** (0 records modified; local `.safh-data/` fallback empty)  
> **Privacy & Ethics Notice:** Consent version `2026-12-v1` covers **voluntary, anonymous aggregate insights for the Ramadan Buildathon**. All personal identifiers, contact opt-ins, and raw private submissions are strictly excluded. **Public verbatim testimonials published: `0`**, because `2026-12-v1` requested consent for anonymised aggregate insights rather than attributed quote publication.

---

## 1. Evidence Separation & Integrity Standard

Safh separates product evidence into two distinct streams:

1. **Genuine Beta User Submissions (`safh:v2:feedback:responses`, `n = 6`):**
   Real feedback submitted via `/feedback` and `/feedback/research` during `2026-12-11` through `2026-12-12` on build `0.7.0-beta`.
2. **Internal & Direct Beta Walkthrough Observations (`0` formal Redis task rows):**
   Direct usability defects and mobile friction observed during live phone and desktop walkthroughs across our simplification iterations (`127de8a` through `47f35d7`). These are explicitly documented as **internal walkthrough / direct product observations**, never merged into Redis tester counts or fabricated SEQ scores.

No user counts, SUS scores, SEQ scores, or testimonials have been fabricated or rounded up with placeholder data.

---

## 2. Genuine Participant Cohort Summary (`n = 6`)

All 6 records in `safh:v2:feedback:responses` carried verified adult (`18+`) and consent (`consentAccepted: true`) confirmations across **6 distinct anonymised participant IDs** (`P-01` through `P-06`):

| Dimension | Breakdown (`n = 6`) |
| :--- | :--- |
| **Submission Format** | Quick Feedback (`/feedback`): `4` · Extended Research (`/feedback/research`): `2` |
| **Primary Device Used** | Mobile phone: `6 / 6` (**100%**) |
| **Learner Profile** | Active Hifz learner: `3` · Beginning memorisation: `2` · Quran reader: `1` |
| **Authentication Mode** | Signed in with Quran ID: `5` · Guest mode: `1` |
| **Theme Preference** | Midnight Sanctuary (Dark): `3` · Parchment Daylight (Light): `3` |
| **Build & Round** | `0.7.0-beta` (`beta-round-1`), recorded `2026-12-11` to `2026-12-12` |

---

## 3. Quantitative Usability Metrics

### 3.1 Quick Feedback Satisfaction & Return Intention (`n = 4`)

| Metric | Valid Sample (`n`) | Mean | Exact Distribution |
| :--- | :--- | :--- | :--- |
| **Overall Satisfaction (1–5)** | `4` | **5.0 / 5.0** | `5`: 4 respondents |
| **Intention to Return (1–5)** | `4` | **4.8 / 5.0** | `5 (Very likely)`: 3 · `4 (Likely)`: 1 |
| **Features Tagged as Explored** | `4` | — | `Today guidance` (1), `Hifz Studio` (1), `Memory Lab` (1), `Jannah Oasis` (1) |
| **Most Valued Feature Selected** | `3` | — | `Today guidance` (2), `Personal Progress` (1) |

### 3.2 System Usability Scale (SUS — `n = 2` Complete Eligible Responses)

Per standard Brooke (1996) SUS scoring implemented in `src/lib/feedback/analytics.ts`, incomplete arrays are excluded and scores are computed strictly on a `0–100` scale:

| Metric | Value | Notes |
| :--- | :--- | :--- |
| **Eligible Complete SUS Responses** | **2** (`P-05`, `P-06`) | Both submitted on build `0.7.0-beta` (`2026-12-11` & `2026-12-12`) |
| **Individual Verified SUS Scores** | `85.0` (`P-05`), `95.0` (`P-06`) | All 10 standard SUS items answered |
| **Mean / Median SUS Score** | **90.0 / 100** | Range: `85.0 – 95.0` |

### 3.3 Methodological Caveat on Pre-Simplification Feature Clarity (`n = 2`, `0.7.0-beta`)

Across the 2 extended research submissions recorded on `0.7.0-beta` (prior to the post-beta simplification commits):

| Rated Dimension (`1–5` Likert Scale) | Mean Score | Sample (`n`) | Context |
| :--- | :--- | :--- | :--- |
| Today guidance clarity | **3.0 / 5** | `2` | `P-05` rated `5`; `P-06` rated `1` |
| Remaining extended feature clarity items (`Hifz`, `Memory Lab`, `Jannah Oasis`, `Dhikr`, `Circles`, `Progress`, `Visual Calmness`, `Responsiveness`) | **1.0 / 5** | `1–2` | Unanimous `1` selections on unsimplified `0.7.0-beta` alongside high SUS scores |

**Honest Interpretation:** Submitting `85.0` and `95.0` overall SUS alongside `1`-ratings across secondary feature-grid dropdowns indicated two genuine issues on `0.7.0-beta`: (a) genuine friction and cognitive overload on the pre-simplification mobile Hifz, Practice, and Jannah Tree screens (matching qualitative feedback below), and (b) fatigue/confusion inside the heavy `/feedback/research` 20+ item form itself. This directly drove both the learning workflow simplification (`ef4df88`..`47f35d7`) and the streamlined 3-step `/feedback` intake (`eb6ec98`).

### 3.4 Observed Task Completion & Single Ease Question (SEQ)

- **`safh:v2:feedback:tasks` Records:** **`0`**
- **`safh:v2:feedback:issues` Tracked Admin Rows:** **`0`**
- **SEQ Reporting Status:** **Insufficient Data (0 moderated task logs).** Safh reports `0` rather than estimating task completion percentages or SEQ averages without recorded observations.

---

## 4. Usability Issues, Recurring Themes & Commit Traceability

Because every external submission was on **Mobile phone (`6/6`)**, phone clarity, tap simplicity, and unobscured reading drove every post-`0.7.0-beta` refinement:

| Feedback / Walkthrough Theme | Source Classification | What Was Changed | Verified Commit(s) |
| :--- | :--- | :--- | :--- |
| **"Concept is good, UI needs refinement"** (`R-01`), heavy mobile setup/stages | Beta submission (`R-01`) + mobile walkthrough (`0.7.0-beta`) | Removed the 6-stage mobile wizard wall, moved settings/hints into clean drawers (`Options`, `Verse Insights`, audio drawer), and added direct focus reading from Al-Fatihah 1:1. | `127de8a`, `3e80c62`, `ef4df88`, `84f13e4` |
| **Clearer Jannah Tree growth progression** (`R-04`: *"improve level Jannah tree"*) + Dhikr tap clarity | Beta submission (`R-04`) + Oasis walkthrough | Animated curved water droplets directly into the tree roots on every Dhikr tap; automated Jannah Tree drops across Practice quizzes, Hadith insights, and Quran reading with zero manual logging buttons. | `5754661`, `ef4df88`, `8bc8a1f` |
| **Dhikr canvas counter showed two numbers (`11 · 14/33`) & Undo/switch triggered watering** | Direct user screenshot & testing | Simplified the canvas pill to show strictly `taps/33`, turned the adjacent icon button into an Azkar phrase switcher, and guarded canvas splash animation keys against false triggers on Undo. | `6af3982` |
| **Long feedback form caused drop-off / form fatigue** | `0.7.0-beta` research caveat + tester feedback | Streamlined `/feedback` into a fast 3-step experience with optional expandable details while preserving `/feedback/research` for deeper SUS cohorts. | `eb6ec98` |
| **Quran ID account creation, data backup & cross-device sync** | Direct beta usability feedback | Built `/signin` (`Sign in` & `Create Quran ID & Continue`) plus `/api/account-backup` for snapshot backup, merge, and real-time sync on sign-in without overwriting guest history. | `ea72b61`, `b672458` |
| **Mobile `360px` header crowding (`Hifz Stu...` + `Sign in`), jumping grading cards & Today card duplication** | Direct mobile & desktop screenshots | Removed `Sign in` from top header bar (kept inside Sidebar / mobile `More` drawer), stabilized focus-mode ayah stage height so `Again / Hard / Good / Easy` stay stationary across short (`1:1`) and long (`62:2`) ayahs, and removed duplicate `Go Deeper Anytime` card on Today. | `6af3982` |
| **Technical UI jargon (`Assistance`, `Earlier Grove`, `Streak Freezes`, `Word-by-Word Gloss`, `word-covered`)** | Direct UX copy review | Rewrote user-facing copy across Today, Hifz Studio, Contextual Grading, Verse Insights, and Jannah Tree into clear human language (`View: Full Verse`, `Saved Earlier`, `Rest Days Left`, `Word-by-Word Meaning`, `Water With Quran`). | `47f35d7` |

---

## 5. Public Verbatim Testimonials Policy

- **Published Testimonials (`0`):** Consent notice `2026-12-v1` explicitly stated that responses support *"anonymised aggregate insights"*. To uphold participant privacy, raw individual quotes are summarised by theme in Section 4 rather than published with attribution as marketing testimonials. Future research rounds can add a dedicated opt-in checkbox if attributable testimonials are desired.

---

## 6. Before & After Visual Evidence

### 6.1 Hifz Studio on Mobile (`360px`–`390px`)
Removed the dominant 6-stage control box and floating `Sign in` header crowding so the Quran verse leads immediately above the fold with the full `Hifz Studio` title intact.

- **Before (Mobile 6-Stage Wall):** [`public/research/before-hifz-mobile-stages.png`](../public/research/before-hifz-mobile-stages.png)
- **Before (Crowded Mobile Header):** [`public/research/before-hifz-mobile-header.png`](../public/research/before-hifz-mobile-header.png)
- **After (Clean Mobile Hifz Canvas):** [`public/research/after-hifz-mobile.png`](../public/research/after-hifz-mobile.png)
- **After (Desktop Plain-Language View Menu & Steady Grading):** [`public/research/after-hifz-desktop.png`](../public/research/after-hifz-desktop.png)

### 6.2 Today First-Visit & Jannah Tree Dhikr Clarity
Eliminated duplicate navigation cards on `/`, fixed the `11 · 14/33` double-number Dhikr pill, separated Azkar phrase switching from Undo, and simplified Jannah Tree descriptions.

- **Before (Redundant Dhikr Canvas Counter):** [`public/research/before-dhikr-pill.png`](../public/research/before-dhikr-pill.png)
- **After (Clean Today First-Visit Layout):** [`public/research/after-today-desktop.png`](../public/research/after-today-desktop.png)
- **After (Clean Jannah Tree, `0/33` Pill & Plain Copy):** [`public/research/after-oasis-today.png`](../public/research/after-oasis-today.png)

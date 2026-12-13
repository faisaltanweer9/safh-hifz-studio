# Safh Hifz Studio — User Research & Product Validation Report

> **Research Round:** `beta-round-1` (Public Early Access)  
> **Evaluated Build:** `0.7.0-beta` (`2026-12-11` to `2026-12-12`)  
> **Release Candidate Status:** Improved and prepared for follow-up `beta-round-2` (`0.8.0-rc`); `beta-round-1` data preserved untouched in Upstash Redis (`safh:v2:feedback:responses`)  
> **Consent & Privacy Standard:** Consent `2026-12-v1` (Adults 18+, voluntary anonymous aggregate insights; `0` raw private submissions, contact details, or administrative credentials exposed)

---

## 1. Research Objective

Before locking Safh for final Buildathon evaluation, we deployed `0.7.0-beta` publicly to validate whether real Quran learners—especially on mobile phones—could understand Safh's memorisation workspace, daily **Jannah Tree** consistency model, and **Quran ID** flows without onboarding explanations, and to uncover usability friction directly from genuine users.

---

## 2. Participant Profiles (`n = 6` Unique Participants)

All metrics below come from read-only inspection of Upstash Redis (`safh:v2:feedback:responses`) on December 13, 2026:

| Cohort Dimension | Observed Result (`beta-round-1`) |
| :--- | :--- |
| **Total Submissions** | **6** |
| **Pseudonymous Unique Participants** | **6** (`1` submission per unique participant ID) |
| **Quick Feedback (`/feedback`)** | **4** |
| **Extended SUS Questionnaires (`/feedback/research`)** | **2** |
| **Device Category** | **Mobile phone: 6 / 6 (100%)** |
| **Learner Profile** | Active Hifz learner: `3` · Beginning memorisation: `2` · Quran reader: `1` |
| **Authentication Mode** | Signed in with Quran ID: `5` · Guest mode: `1` |
| **Theme Used** | Dark (Midnight Sanctuary): `3` · Light (Parchment Daylight): `3` |
| **Observed Moderator Tasks (`safh:v2:feedback:tasks`)** | **0** |
| **Issue Tracker Records (`safh:v2:feedback:issues`)** | **0** |

---

## 3. Research Methodology

Two voluntary, cookie-less/guest-friendly instruments were embedded in `0.7.0-beta`:
1. **Quick Beta Check-In (`/feedback`):** 1–5 overall satisfaction, 1–5 stated likelihood of using Safh again, explored-feature checklist, most valuable feature selector, and optional qualitative fields.
2. **Extended Research Questionnaire (`/feedback/research`):** Standard 10-item System Usability Scale (**SUS**, Brooke 1996, odd positive / even negative polarity scored on `0–100`), optional `1–5` + `N/A` feature-clarity ratings across 10 product dimensions, and optional closing comments.

Safh strictly separates **external submitted beta responses (`n = 6`)** from **internal usability observations** captured during mobile and desktop QA walkthroughs.

---

## 4. Validated Quantitative Results

| Metric | Valid Sample (`n`) | Verified Result (`0.7.0-beta`) | Breakdown |
| :--- | :--- | :--- | :--- |
| **Mean SUS Score (0–100)** | `2` | **90.0 / 100** | Participant scores: `85.0`, `95.0` |
| **Median SUS Score (0–100)** | `2` | **90.0 / 100** | Range: `85.0 – 95.0` |
| **Mean Overall Satisfaction (1–5)** | `4` | **5.0 / 5.0** | All 4 selected `5` |
| **Mean Stated Likelihood to Use Again (1–5)** | `4` | **4.75 / 5.0** | `5` (Very likely): `3` · `4` (Likely): `1` |
| **Features Tagged as Explored** | `4` | — | `Today guidance` (1), `Hifz Studio` (1), `Memory Lab` (1), `Jannah Oasis` (1) |
| **Most Valuable Feature Cited** | `3` | — | `Today guidance` (2), `Personal Progress` (1) |
| **Feature-Specific Mean Ratings (1–5, excl. N/A)** | `1–2` | `Today guidance`: **3.0 / 5** (`n=2`); all other rated items: **1.0 / 5** | Audited in Section 5 |
| **Observed Tasks & SEQ (`1–7`)** | `0` | **Insufficient data (`0` rows)** | Never estimated or fabricated |

---

## 5. Research Data Integrity Audit (SUS vs Feature Ratings)

Because `admin/feedback` showed a **90/100 mean SUS** alongside **1/5 feature-specific ratings**, we audited raw Redis payloads, calculation code (`src/lib/feedback/analytics.ts`), backend validation (`src/lib/feedback/store.ts`), and frontend rendering (`src/components/feedback/ResearchSurveyView.tsx`):

1. **Exact Submitted Values Preserved:**
   - Respondent `P-05` (`2026-12-12`, Active Hifz learner, Mobile): submitted complete SUS `[5, 1, 5, 1, 5, 1, 5, 3, 4, 4]` (deliberately scoring SUS item 8 `"cumbersome"` as `3` and SUS item 10 `"needed to learn a lot of things before getting started"` as `4`) alongside `featureRatings: { todayGuidance: 5, hifzControlClarity: 1, memoryLabUsefulness: 1, dailyTreeComprehension: 1, dailyTreeMotivation: 1, dhikrInteractionClarity: 1, circlesComprehension: 1 }`.
   - Respondent `P-06` (`2026-12-11`, Quran reader, Mobile): submitted complete SUS `[5, 1, 5, 1, 5, 1, 5, 3, 5, 1]` alongside `featureRatings` = `1` on all 10 items.
2. **SUS Math & Deduplication Verified Correct:**
   - Odd items (`1,3,5,7,9`) compute `raw - 1`; even items (`2,4,6,8,10`) compute `5 - raw`; multiplied by `2.5`. Incomplete SUS arrays strictly return `null`. Verified: `P-05` sum `= 34` (`85.0`), `P-06` sum `= 38` (`95.0`).
   - All `6` records correspond to `6` unique `participantId` values; `"na"` and omitted keys are strictly excluded from feature means.
3. **Root Cause Found in Frontend Form Design:**
   - In `ResearchSurveyView.tsx`, SUS buttons included explicit polarity labels (`1 Disagree`, `3 Neutral`, `5 Agree`), whereas the **optional feature-rating cards rendered bare numbers (`1 2 3 4 5 N/A`) in a 3×2 mobile grid with zero scale direction labels**.
   - Without `1 = Strongly disagree` / `5 = Strongly agree` cues on those controls, respondents either experienced real feature-control friction (`P-05`'s SUS item 10 = `4` confirming a learning curve, paired with `Today guidance = 5` vs `1` on Hifz/Oasis/Circles) or misread `#1` as top/default rank (`P-06`).
4. **Corrective Action Taken (`beta-round-1` Unaltered):**
   - Preserved all `beta-round-1` records in Redis untouched.
   - Added explicit scale legend and button polarity labels (`1 Disagree`, `3 Neutral`, `5 Agree`, `N/A Skipped`) in `ResearchSurveyView.tsx` and prepared follow-up round `beta-round-2` (`0.8.0-rc`) while keeping `beta-round-1` separated in analytics.

---

## 6. Anonymised Qualitative Findings & Usability Challenges

### 6.1 Genuine Beta Submissions (`n = 6`, Anonymised Themes)
- **Overall premise vs UI polish:** Quick feedback (`R-01`) praised the concept while explicitly requesting clearer UI polish on mobile.
- **Jannah Tree progression clarity:** Quick feedback (`R-04`) requested clearer Jannah Tree level/growth progression.
- **Public Testimonials Policy:** **0 verbatim quotes published**, because consent `2026-12-v1` authorises *"anonymised aggregate insights"* rather than attributed testimonial publication.

### 6.2 Direct Internal Walkthrough Observations (Separated from Beta Submissions)
- Mobile `360px` Hifz initially showed a 6-stage learning panel above the Quran verse (`ef4df88`) and header `Sign in` button squeezing the title (`6af3982`).
- Extended 20+ question `/feedback` form caused completion friction (`eb6ec98`).
- Canvas Dhikr pill combined phrase-total + cycle count (`11 · 14/33`) and Undo/switch interactions overlapped visual droplet triggers (`6af3982`).
- Jannah Tree drops required manual confirmation buttons in early secondary flows (`8bc8a1f`), and technical wording (`Assistance: Full Verse`, `Earlier Grove`, `Streak Freezes`, `Word-by-Word Gloss`) required plain-language simplification (`47f35d7`).

---

## 7. Product Improvements Mapped to Verified Commits

| Finding / Usability Challenge | Improvement Delivered | Verified Commit(s) |
| :--- | :--- | :--- |
| Heavy setup & mobile UI density on Hifz (`R-01`, phone walkthrough) | Replaced 6-stage mobile setup wall with focus-first Al-Fatihah 1:1 start, contextual menus, and stationary recall grading controls (`Again / Hard / Good / Easy`). | `127de8a`, `3e80c62`, `ef4df88`, `84f13e4`, `6af3982` |
| Unclear Jannah Tree growth & Dhikr counter (`R-04`, Oasis walkthrough) | Animated water droplets toward tree roots on Dhikr tap, automated tree drops from reading/listening/quizzes/Hadith, isolated Azkar switcher from Undo, and showed clean `taps/33` badge. | `5754661`, `8bc8a1f`, `6af3982` |
| Survey fatigue & unlabelled feature-rating grid (`beta-round-1` audit) | Streamlined `/feedback` into 3 steps; added scale labels (`1 Disagree`–`5 Agree`, `N/A Skipped`) to `/feedback/research` and configured `beta-round-2`. | `eb6ec98`, follow-up commit |
| Technical jargon & duplicate Today / mobile header items | Removed header `Sign in` crowding at `360px`, merged duplicate Today cards, and rewrote user-facing terminology into plain English. | `6af3982`, `47f35d7` |
| Quran ID onboarding & cross-device sync reliability | Built `/signin` (`Sign in` & `Create Quran ID & Continue`) plus snapshot backup, merge, and real-time account sync. | `ea72b61`, `b672458` |

---

## 8. Before & After Visual Evidence

- **Hifz Mobile Focus Flow — Before:** [`public/research/before-hifz-mobile-stages.png`](../public/research/before-hifz-mobile-stages.png) & [`public/research/before-hifz-mobile-header.png`](../public/research/before-hifz-mobile-header.png)
- **Hifz Mobile & Desktop — After:** [`public/research/after-hifz-mobile.png`](../public/research/after-hifz-mobile.png) & [`public/research/after-hifz-desktop.png`](../public/research/after-hifz-desktop.png)
- **Jannah Tree Dhikr Pill — Before vs After:** [`public/research/before-dhikr-pill.png`](../public/research/before-dhikr-pill.png) vs [`public/research/after-oasis-today.png`](../public/research/after-oasis-today.png)
- **First-Visit Today Flow — After:** [`public/research/after-today-desktop.png`](../public/research/after-today-desktop.png)

---

## 9. Research Limitations & Honest Scope Boundaries

- **Pre-Redesign Measurement Only:** All recorded quantitative metrics (`n = 6`, mean SUS `90.0`, satisfaction `5.0/5`, feature ratings `1.0`–`3.0/5`) belong to **`beta-round-1` (`0.7.0-beta`)** and must **not** be presented as measurements of the redesigned `0.8.0-rc` release candidate.
- **Small Exploratory Sample (`n = 6` total, `n = 2` SUS):** Results are directional qualitative and early-usability signals, not statistically powered comparisons.
- **No Proven Retention or Learning Effectiveness Claims:** Stated likelihood to return (`4.75/5`) measures subjective intent at the moment of feedback, **not** multi-week longitudinal retention, memorisation mastery, or Tajweed accuracy.
- **Follow-Up Round (`beta-round-2`):** The feedback system is ready (`DEFAULT_RESEARCH_ROUND = "beta-round-2"`) to collect post-redesign responses without disturbing `beta-round-1`.

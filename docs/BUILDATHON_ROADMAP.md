# Buildathon Execution Roadmap

**Event:** BuildGood / LaunchGood Ramadan Global Buildathon 2026 (Track 02: Quran)  
**Final Deadline:** Monday, 14 Dec 2026, 10:29 am IST (Sunday, 13 Dec, 11:59 pm ET)

## Completed Milestones

- **Day 1 — Core Foundation & Quran ID Auth:**
  - Next.js 14 + `@quranjs/api` (`v4.0.0`) with strict server/public runtime split.
  - OAuth2/OIDC with PKCE + AES-256-GCM stateless cookie fallback (`qf.oauth`, `qf.sdata`).
  - Core Hifz Studio (`/`), SM-2 engine, Tafsir Ibn Kathir drawer, Qari loop player, Mutashabihat Guard, Jannah Oasis PNG poster, and initial Khatam view.
- **Day 2 — Exams, Botanical Sanctuary & Voice Matching:**
  - 4-mode interactive Exam Suite (`/exam` with Arabic Voice Recite-to-Match & Uthmani superscript-alef normalization).
  - Jannah Oasis live water droplets, streak forest levels (`1–5`), and Framer Motion micro-interactions.
- **Day 3 (In Progress) — Calm UX Polish, Real Social Sync & New QF Scopes:**
  - Self-hosted Uthmani Hafs & IndoPak Nastaleeq typography, Graphite Dark + Warm Parchment Light themes (zero gradients).
  - Integrated newly approved Production permissions (`profile`, `user`, `sync`, `qiraat`, `room`, `hadith`, `answers`).
  - Streamlined primary sidebar to the 4 winning pillars, added `Options` switches & font sliders, fixed Oasis visual growth/layout, added Whole-Quran & 30-Juz Heatmaps, and built shared server-synced Friend Rooms (`/api/rooms/[roomId]`) + Khatam Circles (`/api/circles/[circleId]`).

## Remaining Before Submission

1. **Vercel Production Deploy + Redis:**
   - Provision `REDIS_URL` (e.g. Upstash Redis) and add Vercel environment variables (`APP_BASE_URL`, `CLIENT_ID`, `CLIENT_SECRET`, `SESSION_SECRET`, `SCOPES`, `REDIS_URL`, `CONTENT_SCOPE_MODE=granular`, `TRANSLATION_IDS=20`).
   - Add live Vercel Redirect URI (`/callback`) and Post-Logout URI in Quran Foundation Console.
   - Verify live **Sign in with Quran ID** and **cross-device Friend Room + Khatam Circle sync**.
2. **Documentation & Architecture:**
   - Upgrade [README.md](file:///d:/CODES/safh-hifz-studio/README.md) with live demo link, architecture diagram, Quran Foundation SDK usage table, and local setup instructions.
3. **Demo Video & Final Audit:**
   - Record `<= 4 min` YouTube walkthrough showing all 4 pillars + live Quran ID sync + multi-device Friend Room nudge.
   - Final full `lint` + `build` + `test` + `smoke:config` + `smoke:routes` run and clean Buildathon submission.

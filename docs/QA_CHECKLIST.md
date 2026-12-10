# QA & Engineering Verification Checklist

Every coding agent and contributor **must** pass these checks before committing or deploying.

## 1. Automated Verification (`AGENTS.md` Suite)

Run cleanly before every major commit:
```powershell
npm run lint
npm run build
npm test
npm run smoke:config
npm run smoke:routes
```
For SDK wiring changes, also run:
```powershell
npm run sdk:status
```

> [!CAUTION]
> **Avoid Dev Server Cache Collisions:** Never run `npm run build` simultaneously while `npm run dev` serves traffic on port `3000` without clearing `.next` and restarting dev afterward (`Remove-Item -Recurse -Force .next -ErrorAction SilentlyContinue; npm run dev`).

## 2. Boundary & Security Checks

- [ ] `@quranjs/api/server` is imported **only** in server files (`src/lib/*`, `src/app/api/*`, `/callback`). Never in `page.tsx` or `"use client"` components.
- [ ] `.env.local` and `.safh-data/` remain excluded from Git (`git status` shows zero secret files staged).
- [ ] Secrets (`CLIENT_SECRET`, `SESSION_SECRET`, OAuth tokens, raw session payloads) never appear in client code, HTML, or logs.
- [ ] PKCE flow (`/api/auth/start` -> `/callback`), `/api/session/refresh`, and `/api/auth/logout` (with OIDC end-session logout) stay intact.

## 3. UI / UX & Hydration Quality Checks

- [ ] **Zero Hydration Errors:** No `window` or `localStorage` reads inside `useState(...)` initializers — always hydrate client storage inside `useEffect`.
- [ ] **Zero Gradients:** Check both Dark (`Graphite Dark`) and Light (`Warm Parchment`) themes for solid matte contrast and zero CSS/SVG/Canvas gradients.
- [ ] **Zero Missing CSS Modules:** Verify every `styles.*` / `stylesMap.*` reference exists in [starter-shell.module.css](file:///d:/CODES/safh-hifz-studio/src/components/starter-shell.module.css).
- [ ] **Arabic & Translation Fidelity:** Confirm both `Uthmani` and `IndoPak` scripts render cleanly with adjustable font sliders and zero leaked `<sup>` tags.

## 4. Live Functional Smoke Test

- [ ] **Hifz Studio (`/`):** Audio play/loop works, Word-by-Word tap plays pronunciation, Tafsir drawer shows Ibn Kathir + Hadiths + Q&A + Qira'at, SM-2 rating awards drops and updates analytics.
- [ ] **Memory Exams (`/exam`):** Sequence Tile Match, Spotter, Mutashabihat Cloze, and Voice Recite-to-Match run cleanly.
- [ ] **Jannah Oasis (`/oasis`):** `Tap Dhikr` animates water drop onto active tree stage, poster PNG downloads (`1080×1350`), and **Quran & 30-Juz Heatmap** reflects live SM-2 grades.
- [ ] **Rooms & Khatam (`/circles`):** Creating a Friend Room or Khatam Circle produces a clean copyable invite link, and claims/nudges sync across separate browser windows cleanly.

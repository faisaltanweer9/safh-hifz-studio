# SAFH — P0 Security Remediation & Migration Plan

**Date:** 2026-12-10  
**Scope:** `d:\CODES\safh-hifz-studio` (`package.json`, `package-lock.json`, application runtime surface)  
**Baseline Checkpoint:** Branch `feat/midnight-sanctuary-2a`, commit `567db6b` (working tree untouched for app code/dependencies; ready to branch `chore/security-remediation` once the approved UI checkpoint is sealed)  
**Runtime Observed:** Node.js `v24.18.0`, npm `11.16.0`

> **Release Gate Decision (P0):** **DO NOT** publicly deploy `next@14.2.35`. Next.js 14 reached **End of Life on October 26, 2025** and receives no further security patches. Execute the approved migration path in a separate `chore/security-remediation` branch isolated from the Midnight Sanctuary UI redesign before deploying to Vercel Production. Local UI development on `localhost` may safely continue while the migration PR is scheduled.

---

## 1. Confirmed Vulnerabilities & Dependency Origins

### Confirmed Direct & Key Stack Versions (`package.json` / `npm ls`)
- `next`: `14.2.35` (also deduped peer of `geist@1.9.2`)
- `react` & `react-dom`: `18.3.1` (`^18`)
- `geist`: `1.9.2` (`peerDependencies: { next: ">=13.2.0" }`)
- `framer-motion`: `15.0.2` (`peerDependencies: { react: "^18.0.0 || ^19.0.0" }`)
- `@quranjs/api`: `4.0.0` (deps: `humps ^2.0.1`)
- `redis`: `4.7.1`, `swr`: `2.4.1`, `lucide-react`: `1.89.0`
- Dev tooling: `vitest@2.1.9`, `eslint@8.57.1`, `eslint-config-next@14.2.35`, `jsdom@25.0.1`, `@testing-library/react@16.3.2`, `typescript@5.9.3`

### Audit Counts (`npm audit --json` vs `npm audit --omit=dev --json`)

| Scope | Packages Audited | Total | Critical | High | Moderate | Low | Notes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Full tree (`npm audit`) | 530 | **28** | **4** | **17** | **7** | 0 | Includes build/lint/test devDependencies |
| Production (`npm audit --omit=dev`) | 44 | **4** | **1** | **3** | 0 | 0 | `next`, `postcss`, `nanoid`, `source-map-js` |

### 1.1 Production Findings (`npm audit --omit=dev`)

| Package | Installed | Origin | Severity | Confirmed Advisories | Affected Range |
| --- | --- | --- | --- | --- | --- |
| **`next`** | `14.2.35` | Direct (`package.json`) | **Critical** | **26 direct advisories** (`GHSA-p293-qw3h-jr36`, `GHSA-2xp9-vwfh-vxw4`, `GHSA-2464-fhr4-w9xw`, `GHSA-h25m-26qc-wcjf`, `GHSA-q4gf-8mx6-v5v3`, `GHSA-8h8q-6873-q5fj`, `GHSA-m99w-x7hq-7vfj`, `GHSA-p3m5-59mp-jv5r`, `GHSA-9g9p-9gw9-jx7f`, `GHSA-ggv3-7p47-pfv8`, `GHSA-3x4c-7xq6-9pq8`, `GHSA-3g8h-86w9-wvmq`, `GHSA-ffhc-5mcf-pf4q`, `GHSA-vfv6-92ff-j949`, `GHSA-gx5p-jg67-6x7h`, `GHSA-h64f-5h5j-jqjh`, `GHSA-c4j6-fc7j-m34r`, `GHSA-wfc6-r584-vfw7`, `GHSA-36qx-fr4f-26g5`, `GHSA-89xv-2m56-2m9x`, `GHSA-68g3-v927-f742`, `GHSA-4633-3j49-mh5q`, `GHSA-4c39-4ccg-62r3`, `GHSA-p9j2-gv94-2wf4`, `GHSA-955p-x3mx-jcvp`, `GHSA-pc58-hwjq-p385`) + transitive `postcss` | Union reported `<=16.3.0-preview.10`; all 26 direct Next.js advisories cap at `<=15.5.28` |
| **`postcss`** | `8.4.31` | Transitive via `next@14.2.35` (pinned exact) | **High** | **4 advisories**: `GHSA-qx2v-qp2m-jg93`, `GHSA-6g55-p6wh-862q`, `GHSA-fxqj-rqcc-2cmp`, `GHSA-r28c-9q8g-f849` | `<=8.5.22` |
| **`nanoid`** | `3.3.11` | Transitive via `next` → `postcss@8.4.31` (`^3.3.6`) | **High** | **3 advisories**: `GHSA-28wg-ghj8-5hjv`, `GHSA-2v37-7h3g-55p8`, `GHSA-xwg4-73v4-xw9w` | `<=3.3.17` |
| **`source-map-js`** | `1.2.1` | Transitive via `next` → `postcss@8.4.31` (`^1.0.2`) | **High** | **1 advisory**: `GHSA-68fv-2mgg-jv7q` | `1.0.0 - 1.2.1` |

### 1.2 Development-Only Findings (24 Dev Tooling Nodes)
None of these ship to production (`npm audit --omit=dev` omits all 24):
- **`vitest@2.1.9` stack** (`tinypool@1.1.1` **Critical**, `vite@5.4.21` **High**, `@vitest/mocker@2.1.9`, `vite-node@2.1.9`, `esbuild@0.21.5` **Moderate**): major jump `vitest@5.1.2` resolves all of them, but requires Node `^22.12.0 || ^24.0.0 || >=26.0.0` and `@types/node >=22`.
- **`jsdom@25.0.1` stack** (`ws@8.20.0` → `8.23.2`, `form-data@4.0.5` → `4.0.7`): resolved cleanly without breaking changes by `npm audit fix`.
- **`eslint@8.57.1` & `eslint-config-next@14.2.35` stack** (`cross-spawn@7.0.6` **Critical** → `7.1.2`, `js-yaml@4.1.1` → `4.3.3`, `brace-expansion`, `@typescript-eslint/*` update cleanly via `npm audit fix`; `@next/eslint-plugin-next`, `glob`, `minimatch`, `rimraf`, `flat-cache`, `file-entry-cache`, `eslint` require `eslint-config-next` upgrade).

### 1.3 Dry-Run Review (`npm audit fix --dry-run` & `--omit=dev`)
- **`npm audit fix --omit=dev --dry-run`:** Only updates `nanoid` (`3.3.11 → 3.3.20`) and `source-map-js` (`1.2.1 → 1.3.0`). Leaves `next@14.2.35` and `postcss@8.4.31` vulnerable.
- **`npm audit fix --dry-run`:** Applies 20 package changes / 6 adds / 16 removes cleanly (including `nanoid`, `source-map-js`, `cross-spawn`, `form-data`, `js-yaml`, `ws`, `brace-expansion`, `@typescript-eslint/*`), while skipping `next`, `postcss`, `eslint-config-next`, `eslint`, and `vitest` (major-version upgrades).
- **`npm audit fix --force` (prohibited):** Forces `next@16.5.1`, `eslint-config-next@16.5.1`, `eslint@10.16.0`, and `vitest@5.1.2` simultaneously without handling breaking API/config migrations.

### 1.4 Pending Installation Scripts (`esbuild` & `unrs-resolver`)
Verified via `package-lock.json` (`hasInstallScript: true`) and `npm approve-scripts --allow-scripts-pending --json` (npm `11.16.0`, no repo `.npmrc`, `ignore-scripts=false`):
- **`esbuild@0.21.5`** (`vitest` → `vite`, `dev: true`, `optional: false`): Postinstall links/validates `@esbuild/win32-x64` binary.
- **`unrs-resolver@1.11.1`** (`eslint-config-next` → `eslint-import-resolver-typescript`, `dev: true`, `optional: false`): Native N-API binding fallback setup (`@unrs/resolver-binding-win32-x64-msvc`).
- **`fsevents@2.3.3`** (`dev: true`, `optional: true`): macOS watcher only; skipped on Windows/Linux.
- **Policy:** Production installs (`--omit=dev`) contain **0** install scripts. Never run `npm approve-scripts --all`; inspect scripts individually if local dev/test tooling ever requires re-running postinstall.

---

## 2. Actual Application Exposure

Inspected [next.config.mjs](file:///d:/CODES/safh-hifz-studio/next.config.mjs), `src/app/**/page.tsx`, `src/app/api/**/route.ts`, [callback/route.ts](file:///d:/CODES/safh-hifz-studio/src/app/callback/route.ts), and `src/components/**/*.tsx`:

| Advisory Vector | Reachable in Safh? | Risk Rating | Codebase Evidence |
| --- | --- | --- | --- |
| **App Router RSC / Flight DoS & Deserialization** | **Yes** | **High** | Safh serves all UI routes through Next.js App Router (`src/app/**`). Unauthenticated requests reach RSC endpoints directly. |
| **Cache Confusion / Response Forwarding Confusion** | **Conditional** | **Medium–High** | Safh proxies Quran Foundation responses in server API routes (`/api/bootstrap`, `/api/tafsir/[verseKey]`, `/api/reader/[chapterId]`, `/api/hifz/[chapterId]`) and sets `qf.sid`, `qf.sdata`, `qf.oauth` cookies. |
| **Windows Server Unauthenticated RCE** (`GHSA-p293-qw3h-jr36`) | **Windows host only** | **Critical if exposed beyond localhost on Windows; Low on Linux/Vercel** | Local machine is Windows; never expose `next dev`/`next start` to untrusted networks before patching. |
| **Image Optimization API (`/\_next/image`) DoS / RCE** | **Default endpoint mounted** | **Medium (Mitigable)** | `<Image>` calls pass `unoptimized` on static `/safh-logo.png` and client blob URLs, and `next.config.mjs` defines no `remotePatterns`. However, `/_next/image` remains active unless `images: { unoptimized: true }` is set or `next` is patched. |
| **Server Actions / Middleware / Rewrites / CSP Nonces / `beforeInteractive` / i18n / WS** | **Not used** | **Low (Dormant)** | Zero `"use server"` functions, no `src/middleware.ts` or `src/proxy.ts`, empty `next.config.mjs`, no custom `rewrites`/i18n/nonces/`beforeInteractive` scripts/WS upgrade routes. |
| **`postcss`, `nanoid`, `source-map-js`** | **Build-time CSS compilation** | **Low at HTTP runtime; P0 scanner failure** | PostCSS compiles trusted local CSS Modules during `next build`/`dev`, never untrusted user CSS/source maps at request time. Still flagged by `npm audit --omit=dev` because `next` lists `postcss` in runtime `dependencies`. |

---

## 3. Official Lifecycle & Patched Versions

Verified against npm registry (`npm view`) and official `nextjs.org` support policy:

- **Next.js 14 (`14.2.35`):** **EOL since October 26, 2025.** No secure `14.x` version exists.
- **Next.js 15 (`15.5.29`, `backport`):** **Maintenance LTS through January 31, 2027.** Resolves **all 26 direct Next.js advisories (`<=15.5.28`)**, **but still pins `"postcss": "8.4.31"`** (leaving `postcss <=8.5.22` flagged unless overridden, which conflicts with the rule against blind overrides).
- **Next.js 16 (`16.3.0+`, latest `16.5.1`):** **Active LTS.** `16.3.0` is the first release bumping `"postcss": "8.5.23"` (`> 8.5.22`), and **`16.5.1`** (`latest`) resolves all direct Next.js advisories **plus** `postcss` (`8.5.23`), `nanoid` (`>=3.3.18` / `3.3.20`), and `source-map-js` (`1.3.0`).
- **Dev targets (`separate PR`):** `eslint-config-next@16.5.1` + `eslint >=9.0.0` (matched to Next 16), `vitest@5.1.2` (requires Node `^22.12.0 || ^24.0.0 || >=26.0.0`).

---

## 4. Recommended Migration Path

Evaluate Next 15 vs Next 16 against the dual requirements of **(a) zero production vulnerabilities (`npm audit --omit=dev` = 0)** and **(b) Buildathon delivery safety (deadline 14 Dec 2026)**:

### Recommended Primary Path: **Isolated Upgrade to `next@16.5.1`** *(Zero Prod Audit Findings)*
Because `15.5.29` keeps `"postcss": "8.4.31"` pinned (and blind transitive overrides are disallowed), **`next@16.5.1`** is the smallest supported upgrade path that cleanly eliminates **all 4 production audit findings** (`next`, `postcss`, `nanoid`, `source-map-js`) without transitive overrides, while aligning with Vercel's Active LTS.

### Evaluated Fallback Path: **Interim Upgrade to `next@15.5.29`** *(Only If Next 16 Turbopack/ESLint 9 Blocks Before Submission)*
- Clears **all 26 direct Next.js advisories** (every Critical/High framework advisory reachable over HTTP) while keeping ESLint 8 / `next lint` and Webpack default builds intact.
- Documented tradeoff: `npm audit --omit=dev` would still report `postcss@8.4.31` (build-time CSS risk only unless resolved via a tested Next 16 upgrade).

**Key rule:** Perform either upgrade strictly on a **new `chore/security-remediation` branch** cut from a clean UI checkpoint—**never** inside Midnight Sanctuary visual commits.

---

## 5. Required Code & Config Changes (for `next@16.5.1`)

1. **Async Route Handler `params` Migration (9 files / 12 handlers confirmed synchronous):**
   Update `context: { params: { ... } }` to `context: { params: Promise<{ ... }> }` and `await context.params` in:
   - `src/app/api/bookmarks/[bookmarkId]/route.ts` (`DELETE`)
   - `src/app/api/circles/[circleId]/route.ts` (`GET`, `POST`)
   - `src/app/api/collections/[collectionId]/route.ts` (`DELETE`)
   - `src/app/api/goals/[goalId]/route.ts` (`PUT`, `DELETE`)
   - `src/app/api/hifz/[chapterId]/route.ts` (`GET`)
   - `src/app/api/notes/[noteId]/route.ts` (`DELETE`)
   - `src/app/api/reader/[chapterId]/route.ts` (`GET`)
   - `src/app/api/rooms/[roomId]/route.ts` (`GET`, `POST`)
   - `src/app/api/tafsir/[verseKey]/route.ts` (`GET`)
   *(Confirmed [read/[chapterId]/page.tsx](file:///d:/CODES/safh-hifz-studio/src/app/read/%5BchapterId%5D/page.tsx) takes no `params` prop—`StarterShell` reads `useParams()` client-side.)*
2. **Lint Script & ESLint 9 Flat Config Migration:**
   Next.js 16 **removes `next lint`** and `eslint-config-next@16.5.1` requires `eslint >=9.0.0`. Update `"lint"` in `package.json` from `"next lint"` to `"eslint ."` (or `"eslint"`) and migrate `.eslintrc.json` to ESLint 9 flat config (`eslint.config.mjs`).
3. **Hardening `next.config.mjs`:**
   Explicitly set `images: { unoptimized: true }` (all current `<Image>` tags already pass `unoptimized`, disabling `/_next/image` attack surface).
4. **React 19 Decision & Runner Verification:**
   Upgrade `react` / `react-dom` / `@types/react` / `@types/react-dom` to **React 19** (`19.2+` recommended by Next.js 16 App Router; React 18 is deprecated in Next 16) **after** confirming React 18 peer fallback vs React 19 test behavior, and verify [scripts/next-run.cjs](file:///d:/CODES/safh-hifz-studio/scripts/next-run.cjs) works with `next@16.5.1` (`bin.next = "./dist/bin/next"` already verified via `npm view`).

---

## 6. Compatibility Risks Matrix

| Component / Dependency | Observed Version | Next 15 / 16 Compatibility & Specific Risks |
| --- | --- | --- |
| **Node.js** | Host `v24.18.0` | `next@15.5.29` requires `>=18.18.0`; `next@16.5.1` requires `>=20.9.0`. Confirm Vercel Node runtime is set to `20.x` or `22.x`. (`@types/node ^20` fine for Next; bump to `^22`/`^24` only if upgrading Vitest to v5.) |
| **React & React DOM** | `18.3.1` | Next 15 App Router uses React 19; Next 16 recommends React `19.2+` (React 18 deprecated in Next 16). Upgrading to React 19 requires updating `@types/react` & `@types/react-dom` and verifying hydration / strict types in [starter-shell.tsx](file:///d:/CODES/safh-hifz-studio/src/components/starter-shell.tsx). |
| **Quran Foundation SDK** (`@quranjs/api`) | `4.0.0` | Pure JS/TS (`humps ^2.0.1` only). Server/public split in `src/lib/sdk.ts` unaffected. |
| **OAuth2 / PKCE & Cookies** | Custom `/api/auth/*`, `/callback`, `/api/session/refresh` | All cookie reads use `request.cookies` directly on `NextRequest` (zero `next/headers` `cookies()`/`headers()` calls), avoiding async request API breakage in auth handlers. |
| **Redis** (`redis`) | `4.7.1` | Pure Node client used in `force-dynamic` server routes; unaffected by Next 15/16. |
| **Geist** (`geist`) | `1.9.2` | `peerDependencies: { next: ">=13.2.0" }`; `geist/font/sans` compatible with Next 15 & 16 (`GeistSans.variable` in `layout.tsx`). |
| **Framer Motion** (`framer-motion`) | `15.0.2` | `peerDependencies: { react: "^18.0.0 || ^19.0.0" }`; works on React 18 & 19 in `"use client"` components (`MotionConfig reducedMotion="user"`). |
| **Turbopack Default Build** (`Next 16`) | New in Next 16 | Next 16 switches `next build` to Turbopack by default—verify CSS Modules (`shell.module.css`, etc.), `next/font/local` (`UthmanicHafs1Ver18.woff2`, IndoPak `.woff2`), and bundle output. |
| **Dev Tooling (`vitest` / `eslint`)** | `vitest@2.1.9`, `eslint@^8` | Keep `vitest` out of the Next 16 upgrade PR; move `eslint` to `>=9` only as required by `eslint-config-next@16.5.1`. |

---

## 7. Testing & Verification Requirements

Before marking the security-remediation branch ready for production deployment:

1. **Dependency & Secret Gates:**
   - `npm audit --omit=dev` exits **`0`** (0 production vulnerabilities).
   - Confirm `npm approve-scripts --allow-scripts-pending` contains no unreviewed prod scripts, and `git diff` exposes zero `.env.local` or secret values.
2. **Required Repo Verification (`AGENTS.md` + TypeScript):**
   - `npx tsc --noEmit`
   - `npm run lint`
   - `npm test`
   - `npm run build` *(never concurrently with `next dev`)*
   - `npm run smoke:config`
   - `npm run smoke:routes`
   - `npm run sdk:status`
3. **Runtime E2E Verification:**
   - Quran ID OAuth2 + PKCE flow (`/api/auth/start` → `/callback` → `/api/session/refresh` → `/api/auth/logout`).
   - All 9 migrated dynamic API routes (`GET /api/reader/67`, `GET /api/hifz/67`, `GET /api/tafsir/67:1`, `GET/POST /api/rooms/[roomId]`, `GET/POST /api/circles/[circleId]`, `DELETE /api/bookmarks/[id]`, `DELETE /api/collections/[id]`, `PUT/DELETE /api/goals/[id]`, `DELETE /api/notes/[id]`).
   - Redis cross-device room/circle persistence (`REDIS_URL` active).
   - Responsive smoke test (`1440×900` and `390×844`) confirming Midnight Sanctuary shell, Geist/Uthmani/IndoPak fonts, audio playback, and focus mode remain intact.

---

## 8. Branching Strategy & Estimated Implementation Time

- **Git Branching:** Do **not** upgrade inside `feat/midnight-sanctuary-2a`. Once the current UI checkpoint + specs are settled in the working tree, cut `git checkout -b chore/security-remediation` from the clean commit (`567db6b` or next verified UI checkpoint).
- **Estimated Effort:**
  - **Primary Path (`next@16.5.1` + async `params` + React 19 + ESLint 9 flat config + full E2E QA):** **3.0 – 4.5 hours**
  - *(Fallback `next@15.5.29` interim path keeping ESLint 8: **1.5 – 2.5 hours**, leaving `postcss@8.4.31` build-dep finding documented)*
  - **Dev Toolchain Cleanup (`vitest@5.1.2`, `@types/node`, `jsdom` transitives via `npm audit fix`):** **1.0 – 1.5 hours** *(separate post-gate PR)*

---

## 9. Executed Migration & Verification Record (`chore/security-next16`)

- **Executed:** 2026-12-10 (`13:24` – `13:47` IST, ~23 minutes end-to-end)
- **Branch:** `chore/security-next16` (branched from `feat/midnight-sanctuary-2a` checkpoint `b0465fb`, preserving `6da0af3` and `567db6b`)
- **Version Upgrades Applied:**
  - `next`: `14.2.35` → `16.5.1` (pulls `postcss@8.5.23`, `nanoid@3.3.20`)
  - `react` & `react-dom`: `18.3.1` → `19.3.1` (`@types/react`: `18.x` → `19.3.3`, `@types/react-dom`: `18.x` → `19.3.0`)
  - `eslint`: `8.57.1` → `9.39.5`, `eslint-config-next`: `14.2.35` → `16.5.1` (migrated `.eslintrc.json` → `eslint.config.mjs`)
  - Transitives fixed via non-breaking `npm audit fix`: `source-map-js` `1.2.1 → 1.3.0`, `ws` `8.20.0 → 8.23.2`, `form-data` `4.0.5 → 4.0.7`, `cross-spawn` `7.0.6 → 7.1.2`, `brace-expansion` `1.1.13 → 1.1.22`, `hasown` `2.0.2 → 2.0.4`
  - Unmodified (`vite`/`vitest` deferred to separate dev-tooling PR): `vitest@2.1.9` (accounts for all 6 remaining dev-only findings)
- **Post-Migration Verification Results:**
  - `npm audit --omit=dev`: **`0 vulnerabilities`** (`exit 0`, down from 4)
  - `npm audit`: **6 dev-only vulnerabilities** (3 moderate, 1 high, 2 critical in `vitest@2.1.9` tree, down from 28)
  - `npx tsc --noEmit`: **0 errors**
  - `npm run lint` (`eslint .`): **0 errors** (7 warnings)
  - `npm test`: **15 files / 76 tests passed** (73 existing + 3 async `context.params` regression tests)
  - `npm run build`: **Succeeded (`Next.js 16.5.1 (Turbopack)`)**
  - `npm run smoke:config` / `npm run sdk:status` / `npm run smoke:routes`: **All passed**
  - Live `next start` browser QA (`http://localhost:4316`, `1440×900` & `390×844`): `/`, `/exam`, `/oasis`, `/circles`, `/read/67`, `/search` verified with zero console/page errors or 5xx responses
  - **Remaining external verification items (unverified without live user login / `REDIS_URL` instance):** Live signed-in Quran ID OAuth2 callback code exchange & `/api/session/refresh` / `/api/auth/logout` with user credentials, and cross-device Redis (`REDIS_URL`) room/circle persistence (`file`/`memory` fallback verified locally).


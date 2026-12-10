# Design System & Tokens

> **STATUS: LEGACY — PENDING REPLACEMENT.** The Graphite Dark / Parchment Light + emerald/gold tokens described below reflect the interim pre-redesign baseline only and are superseded by upcoming owner-supplied **Midnight Sanctuary** specifications.

All visual tokens are defined in [src/app/globals.css](file:///d:/CODES/safh-hifz-studio/src/app/globals.css) and component primitives live in [src/components/starter-shell.module.css](file:///d:/CODES/safh-hifz-studio/src/components/starter-shell.module.css).

## Color Tokens (Zero Gradients)

### Graphite Dark (`html[data-theme="dark"]`, Default)
- `--bg-canvas`: `#111214`
- `--surface-card`: `rgba(25, 26, 30, 0.92)`
- `--surface-elevated`: `#222429`
- `--surface-soft`: `rgba(255, 255, 255, 0.045)`
- `--border-subtle`: `rgba(255, 255, 255, 0.085)`
- `--border-gold`: `rgba(229, 181, 92, 0.24)`
- `--text-primary`: `#f4f4f6`
- `--text-secondary`: `#a1a1aa`
- `--text-muted`: `#717a` (`#71717a`)
- `--accent-emerald`: `#10b981`
- `--accent-gold`: `#e5b55c`
- `--accent-ruby`: `#f87171`

### Warm Mushaf Parchment Light (`html[data-theme="light"]`)
- `--bg-canvas`: `#faf7f2`
- `--surface-card`: `#ffffff`
- `--surface-elevated`: `#ffffff`
- `--surface-soft`: `rgba(120, 96, 68, 0.055)`
- `--border-subtle`: `rgba(120, 96, 68, 0.14)`
- `--border-gold`: `rgba(166, 109, 20, 0.24)`
- `--text-primary`: `#1c1a17`
- `--text-secondary`: `#575046`
- `--text-muted`: `#847a6c`
- `--accent-emerald`: `#146346`
- `--accent-gold`: `#a66d14`
- `--accent-ruby`: `#b83243`

## Typography

Loaded cleanly in [src/app/layout.tsx](file:///d:/CODES/safh-hifz-studio/src/app/layout.tsx):
- **UI Body & Display:** `Plus_Jakarta_Sans` (`--font-plus-jakarta`) with `font-variant-numeric: tabular-nums`.
- **Uthmani Hafs Quran Script:** `localFont` from `src/app/fonts/UthmanicHafs1Ver18.woff2` (`--font-uthmanic-hafs`), class `.arabic-script` (`direction: rtl; unicode-bidi: isolate`).
- **IndoPak Nastaleeq Script:** `localFont` from `src/app/fonts/indopak-nastaleeq-waqf-lazim-v4.2.1.woff2` (`--font-indopak`), class `.arabic-script-indopak` (`line-height: 2.25; direction: rtl; unicode-bidi: isolate`).
- **User-Scalable Reading Sizes:** Arabic (`1.60rem–2.80rem`, default `2.15rem`) and Translation (`0.85rem–1.35rem`, default `0.98rem`).

## Component Primitives (`starter-shell.module.css`)

- **Cards & Layout:** `.studioStack`, `.heroCard`, `.calmHeroCard`, `.controlDeck`, `.khatamGoalGrid`, `.oasisGrid` (`align-items: start`), `.ayahCard`.
- **Buttons & Segmented Tracks:**
  - `.primaryCta` (emerald action CTA) & `.secondaryCta` (quiet bordered CTA).
  - `.inlineBadgeGroup` + `.tinyPill` / `.tinyPillActive` for unified macOS/iOS segmented controls (never style `.tinyPillActive` with harsh brown/gold blocks).
  - `.switchList`, `.switchRow`, `.toggleSwitch`, `.toggleSwitchOn`, `.toggleThumb` for settings toggles.
  - `.fontSliderRow`, `.rangeSlider` for typography adjustments.
- **Heatmaps:** `.heatLevel0`..`.heatLevel4` solid emerald scale, `.dueDot` amber SM-2 due indicator, `.juzHeatmapGrid`, `.surahHeatmapGrid`, `.activityCalendar`.

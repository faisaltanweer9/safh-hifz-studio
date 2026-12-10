# Design References & Visual Language Decisions

> **STATUS: LEGACY — PENDING REPLACEMENT.** Superseded by the owner-supplied unified **Midnight Sanctuary** product design direction. Kept for historical reference only.

## What We Adopt vs. Intentionally Reject

| Reference / Pattern | Decision | Where Applied in Safh |
| :--- | :--- | :--- |
| **Apple / macOS Calm Utility** | **Adopt** | Single-row Studio toolbar, subtle elevated segmented controls (`.tinyPillActive` inside `.inlineBadgeGroup`), collapsible `Options` drawer, generous whitespace, and clear visual hierarchy. |
| **Warm Mushaf Paper Ergonomics** | **Adopt** | Warm parchment Light theme (`#faf7f2` canvas, crisp stone borders, warm charcoal `#1c1a17` ink), centered serene *Bismillah* header, iOS-style display switches, and live Arabic/Translation font-size sliders. |
| **Graphite Dark Focus Mode** | **Adopt** | Neutral Graphite Dark canvas (`#111214`) and elevated slate cards (`#191a1e`, `#222429`) instead of tinted dark-green backgrounds that muddy contrast across monitors. |
| **GitHub / Apple Health Heatmaps** | **Adopt** | Interactive **30-Juz** & **114-Surah** solid emerald heatmap grids with subtle amber due dots (`dueCount > 0`) and an 84-day (12-week) study consistency calendar. |
| **Tactile Botanical Sanctuary** | **Adopt** | Solid-fill geometric Mihrab sanctuary in [JannahTreeSvg.tsx](file:///d:/CODES/safh-hifz-studio/src/components/JannahTreeSvg.tsx) featuring continuous 4-stage tree growth, 10 companion trees, birds, lanterns, and falling water droplets on Dhikr taps. |
| **Tailwind / `shadcn` Migration** | **Skip** | Keep Next.js CSS Modules + custom design tokens in `globals.css` & `starter-shell.module.css` for predictability, performance, and zero refactor risk. |
| **Aceternity / Neon Gradients / Particle Slop** | **Reject** | Gradients, glow spotlights, confetti spam, and futuristic neon effects violate the serene Mushaf feel and reduce Arabic legibility. |

## Brand Identity Rules

- Primary emblem: [public/safh-logo.png](file:///d:/CODES/safh-hifz-studio/public/safh-logo.png) (`صفح` calligraphy badge), compiled cleanly into `src/app/icon.png` (`192×192`), `src/app/apple-icon.png` (`180×180`), sidebar `.brand-mark` (`unoptimized` `Image` with `.brandMarkImg`), page hero headers, footer, and `1080×1350` milestone PNG posters.

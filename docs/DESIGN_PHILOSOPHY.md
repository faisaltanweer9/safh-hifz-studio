# Design Philosophy — Calm Mushaf Craftsmanship

> **STATUS: LEGACY — PENDING REPLACEMENT.** Superseded by the owner-supplied unified **Midnight Sanctuary** product design direction (Obsidian precision + Midnight Sanctuary calm + Celestial artistry). Do not implement Graphite Dark, emerald/gold accents, or legacy layouts from this file in future visual work.

## Guiding Principles

1. **Sacred Calm First:** Memorizing the Quran requires stillness and focus. Every screen must prioritize breathing room, typographic clarity, and zero visual noise.
2. **Focus Mode Before Options:** Put the Arabic ayah stage, listening action, and recall grading front-and-center. Move secondary settings (script, font sliders, switches, quick Surah shortcuts, due filters) cleanly behind a collapsible **Options** panel.
3. **One Primary Action Per Surface:** Use brand emerald strictly for the primary action in a zone (`Play`, `Tap Dhikr`, `Invite Friend`, `Open Surah`). Secondary controls stay neutral so the eye never fights competing colorful rectangles.
4. **Realistic Solid Surfaces Only:**
   - **Zero CSS/SVG/Canvas gradients.** Never use `linear-gradient`, `radial-gradient`, or neon rainbow effects anywhere in CSS, SVG artwork, or poster rendering.
   - Rely on clean matte elevation, subtle borders, crisp tabular numbers, and solid semantic tones.
5. **Authenticity Over Generic Defaults:**
   - Quranic Arabic always renders in self-hosted **Uthmani Hafs** (`UthmanicHafs1Ver18.woff2`) or **IndoPak Nastaleeq** (`indopak-nastaleeq-waqf-lazim-v4.2.1.woff2`) with clean Arabic-Indic verse rosettes and zero stray HTML markup (`<sup>`).
6. **Zero Redundancy & Zero Fake Data:**
   - Never repeat the same level badge, roadmap, or stat box in two adjacent panels.
   - Never pre-populate Friend Rooms or user-created Khatam Circles with fake showcase bots. Empty states invite real teammates clearly.
7. **Responsive & Accessible by Default:**
   - Desktop sidebar + stacked mobile layouts must prevent horizontal overflow, stretch voids (`align-items: start` on asymmetric grids), or cropped Arabic diacritics.
   - Always keep SSR initial render identical to client hydration (read `localStorage` and `window.location` only inside `useEffect`).

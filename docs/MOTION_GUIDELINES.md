# Motion Guidelines (`framer-motion` Only)

> **STATUS: LEGACY — PENDING REPLACEMENT.** Motion concepts below reflect prior design notes and await the owner-supplied unified Midnight Sanctuary interaction guidelines. Keep `<MotionConfig reducedMotion="user">` active.

Safh uses **only lightweight `framer-motion` (`^15.0.2`)** wrapped globally in `<MotionConfig reducedMotion="user">` inside [starter-shell.tsx](file:///d:/CODES/safh-hifz-studio/src/components/starter-shell.tsx).

**Never install** heavy scroll/3D animation frameworks (Locomotive Scroll, Lenis, GSAP, Three.js, Lottie).

## Approved Intentional Micro-Interactions

1. **Sequence Tile Snap (`/exam`):**
   - Use shared `layout` / crisp spring transitions when tapping Arabic word/phrase tiles in Sequence Tile Match so selection feels tactile and immediate.
2. **Word-by-Word & Tafsir Reveals (`/`):**
   - Use smooth `AnimatePresence` height + opacity easing (`[0.22, 1, 0.36, 1]`, `~0.20–0.24s`) when opening/closing `Options`, Word-by-Word root bars, and Tafsir drawers.
3. **Jannah Oasis Living Sanctuary (`/oasis`):**
   - Gentle botanical canopy sway (`rotate: [-1.0, 1.0, -1.0]`, slow `5–6s` ease-in-out).
   - **Tap Dhikr Water Droplet (`waterDropTick`):** Drops straight to the active plant canopy height (`stageIndex 0/1/2+`) with root water ripple (`delay: 0.28`) and mild canopy bounce.
   - **Barakah Drop Glow & Celebration Rings:** Expanding emerald/gold celebration ring when crossing multiples of `10` Barakah Drops to plant a full tree.
4. **Haptic Tactile Press:**
   - Subtle `whileTap={{ scale: 0.94–0.96 }}` on primary interactive triggers (`Tap Dhikr`, word tokens, streak CTA).

## Performance & Restraint Rules

- Always wrap collapsible drawers with `initial={false}` on `<AnimatePresence>` to prevent mount flash during initial SSR hydration.
- Keep durations short (`160ms–240ms`) for functional UI transitions so repeat memorizers are never slowed down.
- Respect `prefers-reduced-motion` automatically via `<MotionConfig reducedMotion="user">`.

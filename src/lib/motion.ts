/**
 * Safh Motion System v1.0 — aligned with docs/MOTION_GUIDELINES.md
 * Preserves single top-level <MotionConfig reducedMotion="user">.
 */

export const MOTION_DURATION = {
  instant: 0.1,
  micro: 0.15,
  standard: 0.22,
  layout: 0.28,
  overlay: 0.32,
  progress: 0.65,
  organic: 1.4,
} as const;

export const MOTION_EASE = {
  standard: [0.22, 1, 0.36, 1] as const,
  exit: [0.4, 0, 1, 1] as const,
} as const;

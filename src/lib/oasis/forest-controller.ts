import type { OasisTreeSlot } from "./types";
import { sampleMeadowGroundY } from "./terrain";

export interface CameraBounds {
  minX: number;
  maxX: number;
}

export function computeCameraBounds(
  slots: OasisTreeSlot[],
  viewportWidth: number,
): CameraBounds {
  if (slots.length === 0) {
    return { minX: 0, maxX: 0 };
  }
  const firstX = slots[0]!.worldX - 130;
  const lastX = slots[slots.length - 1]!.worldX + 160;
  const worldSpan = lastX - firstX;
  if (worldSpan <= viewportWidth) {
    // Center compact grove smoothly inside panoramic viewport
    const centered = firstX - (viewportWidth - worldSpan) * 0.5;
    return { minX: centered, maxX: centered };
  }
  return {
    minX: firstX,
    maxX: Math.max(firstX, lastX - viewportWidth),
  };
}

export function getCenteredCameraForSlot(
  slot: OasisTreeSlot | undefined,
  viewportWidth: number,
  bounds: CameraBounds,
): number {
  if (!slot) return bounds.minX;
  const ideal = slot.worldX - viewportWidth * 0.52;
  return Math.max(bounds.minX, Math.min(bounds.maxX, ideal));
}

export function filterVisibleTreeSlots(
  slots: OasisTreeSlot[],
  cameraX: number,
  viewportWidth: number,
  padding = 160,
): OasisTreeSlot[] {
  const n = slots.length;
  if (n === 0) return [];
  if (n <= 16) {
    const minVisibleX = cameraX - padding;
    const maxVisibleX = cameraX + viewportWidth + padding;
    return slots.filter((s) => s.worldX >= minVisibleX && s.worldX <= maxVisibleX);
  }

  // O(log N + visible) binary search window with ±40px jitter margin for smooth 500+ tree performance
  const minVisibleX = cameraX - padding - 40;
  const maxVisibleX = cameraX + viewportWidth + padding + 40;

  let lo = 0;
  let hi = n - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (slots[mid]!.worldX < minVisibleX) lo = mid + 1;
    else hi = mid;
  }
  const startIdx = Math.max(0, lo - 1);

  const visible: OasisTreeSlot[] = [];
  for (let i = startIdx; i < n; i++) {
    const s = slots[i]!;
    if (s.worldX > maxVisibleX) break;
    if (s.worldX >= minVisibleX) visible.push(s);
  }
  return visible;
}

/** Hit-tests pointer click against visible tree canopies/trunks in screen coordinates. */
export function hitTestTreeSlot(
  visibleSlots: OasisTreeSlot[],
  screenX: number,
  screenY: number,
  cameraX: number,
  canvasHeight: number,
): OasisTreeSlot | null {
  // Check front-most / higher-Y trees first cleanly
  const sorted = [...visibleSlots].sort((a, b) => b.groundYRatio - a.groundYRatio);
  for (const slot of sorted) {
    const sx = slot.worldX - cameraX;
    const gy = sampleMeadowGroundY(slot.worldX, canvasHeight, slot.groundYRatio);
    const hitHalfW = 46 * slot.scale;
    const hitHeight = (slot.status === "rooted" ? 124 : Math.max(48, 38 + slot.stage * 8)) * slot.scale;
    if (
      screenX >= sx - hitHalfW &&
      screenX <= sx + hitHalfW &&
      screenY >= gy - hitHeight &&
      screenY <= gy + 18
    ) {
      return slot;
    }
  }
  return null;
}

export class ForestViewportController {
  cameraX = 0;
  targetCameraX = 0;
  velocityX = 0;
  isDragging = false;
  lastPointerX = 0;
  dragDistance = 0;

  splashStartMs: number | null = null;
  growthStartMs: number | null = null;
  splashTargetWorldX: number | null = null;
  splashTargetGroundRatio = 0.695;

  private frameTimesMs: number[] = [];
  private lastTickMs: number | null = null;

  snapTo(x: number, bounds: CameraBounds) {
    const clamped = Math.max(bounds.minX, Math.min(bounds.maxX, x));
    this.cameraX = clamped;
    this.targetCameraX = clamped;
    this.velocityX = 0;
  }

  animateTo(x: number, bounds: CameraBounds) {
    this.targetCameraX = Math.max(bounds.minX, Math.min(bounds.maxX, x));
    this.velocityX = 0;
  }

  panBy(deltaX: number, bounds: CameraBounds) {
    this.animateTo(this.targetCameraX + deltaX, bounds);
  }

  beginDrag(clientX: number) {
    this.isDragging = true;
    this.lastPointerX = clientX;
    this.dragDistance = 0;
    this.velocityX = 0;
  }

  moveDrag(clientX: number, bounds: CameraBounds) {
    if (!this.isDragging) return;
    const dx = this.lastPointerX - clientX;
    this.lastPointerX = clientX;
    this.dragDistance += Math.abs(dx);
    const nextX = Math.max(bounds.minX, Math.min(bounds.maxX, this.cameraX + dx));
    this.velocityX = dx;
    this.cameraX = nextX;
    this.targetCameraX = nextX;
  }

  endDrag(bounds: CameraBounds): boolean {
    if (!this.isDragging) return false;
    this.isDragging = false;
    const wasClick = this.dragDistance < 7;
    if (!wasClick && Math.abs(this.velocityX) > 1.2) {
      // Gentle glide momentum when releasing swipe
      this.targetCameraX = Math.max(
        bounds.minX,
        Math.min(bounds.maxX, this.cameraX + this.velocityX * 7.5),
      );
    }
    this.velocityX = 0;
    return wasClick;
  }

  triggerSplash(worldX: number, groundYRatio: number, withGrowthMorph = false) {
    const now = performance.now();
    this.splashStartMs = now;
    this.splashTargetWorldX = worldX;
    this.splashTargetGroundRatio = groundYRatio;
    if (withGrowthMorph) {
      this.growthStartMs = now;
    }
  }

  step(nowMs: number, bounds: CameraBounds): {
    riverPhase: number;
    splashProgress: number;
    growthPulse: number;
  } {
    if (this.lastTickMs !== null) {
      const dt = nowMs - this.lastTickMs;
      if (dt > 0 && dt < 250) {
        this.frameTimesMs.push(dt);
        if (this.frameTimesMs.length > 45) this.frameTimesMs.shift();
      }
    }
    this.lastTickMs = nowMs;

    if (!this.isDragging) {
      const diff = this.targetCameraX - this.cameraX;
      if (Math.abs(diff) > 0.35) {
        this.cameraX += diff * 0.14;
      } else {
        this.cameraX = this.targetCameraX;
      }
      this.cameraX = Math.max(bounds.minX, Math.min(bounds.maxX, this.cameraX));
    }

    const riverPhase = (nowMs % 6000) / 6000;

    let splashProgress = 0;
    if (this.splashStartMs !== null) {
      const elapsed = nowMs - this.splashStartMs;
      if (elapsed < 620) {
        splashProgress = elapsed / 620;
      } else {
        this.splashStartMs = null;
      }
    }

    let growthPulse = 0;
    if (this.growthStartMs !== null) {
      const elapsed = nowMs - this.growthStartMs;
      if (elapsed < 850) {
        growthPulse = elapsed / 850;
      } else {
        this.growthStartMs = null;
      }
    }

    return { riverPhase, splashProgress, growthPulse };
  }

  resetFrameTiming() {
    this.lastTickMs = null;
  }

  getMeasuredFps(): { fps: number; avgFrameMs: number } {
    if (this.frameTimesMs.length === 0) {
      return { fps: 60, avgFrameMs: 16.7 };
    }
    const avg =
      this.frameTimesMs.reduce((sum, n) => sum + n, 0) /
      this.frameTimesMs.length;
    return {
      fps: Math.min(120, Math.round(1000 / Math.max(1, avg))),
      avgFrameMs: Number(avg.toFixed(1)),
    };
  }
}

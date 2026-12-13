"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  computeCameraBounds,
  filterVisibleTreeSlots,
  ForestViewportController,
  getCenteredCameraForSlot,
  hitTestTreeSlot,
} from "@/lib/oasis/forest-controller";
import { drawAnimatedRiver } from "@/lib/oasis/river-painter";
import {
  createBackdropCache,
  drawAmbientMotes,
  drawCachedStaticSky,
  drawParallaxTerrain,
  ENVIRONMENT_PALETTES,
  sampleMeadowGroundY,
} from "@/lib/oasis/terrain";
import {
  computeSafeTreeScale,
  paintPositionedForestTree,
  paintWaterDropletSplash,
} from "@/lib/oasis/tree-painter";
import type {
  CanvasPerfTelemetry,
  OasisEnvironmentMode,
  OasisTreeSlot,
} from "@/lib/oasis/types";

interface JannahForestCanvasProps {
  slots: OasisTreeSlot[];
  selectedSlotIndex: number | null;
  environment: OasisEnvironmentMode;
  viewMode?: "today" | "forest";
  waterSignal?: { key: number; slotIndex: number; growMorph: boolean } | null;
  focusRequest?: { key: number; slotIndex: number } | null;
  hasTopHud?: boolean;
  onSelectTree: (slotIndex: number) => void;
  onTelemetrySample?: (sample: CanvasPerfTelemetry) => void;
  ariaLabel: string;
  className?: string;
}

export default function JannahForestCanvas({
  slots,
  selectedSlotIndex,
  environment,
  viewMode = "forest",
  waterSignal = null,
  focusRequest = null,
  hasTopHud = false,
  onSelectTree,
  onTelemetrySample,
  ariaLabel,
  className,
}: JannahForestCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<ForestViewportController>(new ForestViewportController());
  const backdropCacheRef = useRef(createBackdropCache());
  const sizeRef = useRef({ width: 800, height: 420, dpr: 1 });
  const initialFramedRef = useRef(false);
  const lastWaterKeyRef = useRef<number | null>(null);
  const [canvasFailed, setCanvasFailed] = useState(false);

  // Refs holding latest React props so requestAnimationFrame reads them without React setState
  const propsRef = useRef({
    slots,
    selectedSlotIndex,
    environment,
    viewMode,
    hasTopHud,
    onSelectTree,
    onTelemetrySample,
  });

  useEffect(() => {
    propsRef.current = {
      slots,
      selectedSlotIndex,
      environment,
      viewMode,
      hasTopHud,
      onSelectTree,
      onTelemetrySample,
    };
  }, [slots, selectedSlotIndex, environment, viewMode, hasTopHud, onSelectTree, onTelemetrySample]);

  // Focus selected tree smoothly when requested externally
  useEffect(() => {
    if (!focusRequest) return;
    const slot = slots.find((s) => s.slotIndex === focusRequest.slotIndex);
    const { width } = sizeRef.current;
    const bounds = computeCameraBounds(slots, width);
    const targetX = getCenteredCameraForSlot(slot, width, bounds);
    controllerRef.current.animateTo(targetX, bounds);
  }, [focusRequest, slots]);

  // Trigger droplet & optional growth animation strictly once per unique waterSignal key
  useEffect(() => {
    if (!waterSignal) {
      lastWaterKeyRef.current = null;
      return;
    }
    if (lastWaterKeyRef.current === waterSignal.key) return;
    const slot = slots.find((s) => s.slotIndex === waterSignal.slotIndex);
    if (!slot) return;
    lastWaterKeyRef.current = waterSignal.key;
    const { width } = sizeRef.current;
    const bounds = computeCameraBounds(slots, width);
    const targetX = getCenteredCameraForSlot(slot, width, bounds);
    controllerRef.current.animateTo(targetX, bounds);
    controllerRef.current.triggerSplash(
      slot.worldX,
      slot.groundYRatio,
      waterSignal.growMorph,
    );
  }, [waterSignal, slots]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setCanvasFailed(true);
      return;
    }

    const ctrl = controllerRef.current;
    let rafId: number | null = null;
    let telemetryTick = 0;

    const syncCanvasDimensions = () => {
      const rect = container.getBoundingClientRect();
      const width = Math.max(260, Math.round(rect.width));
      const height = Math.max(240, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(width * dpr);
      const targetH = Math.round(height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      sizeRef.current = { width, height, dpr };

      if (!initialFramedRef.current || propsRef.current.viewMode === "today") {
        initialFramedRef.current = true;
        const { slots: curSlots, selectedSlotIndex: sel } = propsRef.current;
        const bounds = computeCameraBounds(curSlots, width);
        const startSlot = curSlots.find((s) => s.slotIndex === sel) ?? curSlots[curSlots.length - 1];
        ctrl.snapTo(getCenteredCameraForSlot(startSlot, width, bounds), bounds);
      }
    };

    syncCanvasDimensions();

    let resizeRafId: number | null = null;
    const resizeObserver = new ResizeObserver(() => {
      if (resizeRafId !== null) {
        window.cancelAnimationFrame(resizeRafId);
      }
      resizeRafId = window.requestAnimationFrame(() => {
        resizeRafId = null;
        syncCanvasDimensions();
      });
    });
    resizeObserver.observe(container);
    window.addEventListener("orientationchange", syncCanvasDimensions);
    window.addEventListener("resize", syncCanvasDimensions);

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    const drawScene = (nowMs: number) => {
      const {
        slots: curSlots,
        selectedSlotIndex: curSelected,
        environment: curEnv,
        hasTopHud: curHasTopHud,
        onTelemetrySample: emitTelemetry,
      } = propsRef.current;
      const { width, height, dpr } = sizeRef.current;
      const palette = ENVIRONMENT_PALETTES[curEnv];
      const bounds = computeCameraBounds(curSlots, width);
      const reducedMotion = motionQuery.matches;

      const { riverPhase, splashProgress, growthPulse } = reducedMotion
        ? { riverPhase: 0.15, splashProgress: 0, growthPulse: 0 }
        : ctrl.step(nowMs, bounds);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // 1. Static cached backdrop (sky + celestial halo/moon + distant stars)
      drawCachedStaticSky(ctx, width, height, dpr, palette, backdropCacheRef.current);

      // 2. Ambient twilight nur motes
      if (!reducedMotion) {
        drawAmbientMotes(ctx, width, height, riverPhase, palette);
      }

      // 3. Layered parallax terrain & meadow grass
      drawParallaxTerrain(ctx, width, height, ctrl.cameraX, palette);

      // 4. Viewport culling: determine visible trees before river reflections & foreground draw
      const visibleSlots = filterVisibleTreeSlots(curSlots, ctrl.cameraX, width, 150);

      // 5. Animated river with reflections
      drawAnimatedRiver(
        ctx,
        width,
        height,
        ctrl.cameraX,
        riverPhase,
        palette,
        visibleSlots,
      );

      // 6. Depth-sorted visible trees (back-to-front by groundYRatio)
      const sortedVisible = [...visibleSlots].sort(
        (a, b) => a.groundYRatio - b.groundYRatio,
      );

      for (const slot of sortedVisible) {
        const sx = slot.worldX - ctrl.cameraX;
        const gy = sampleMeadowGroundY(slot.worldX, height, slot.groundYRatio);
        const safeScale = computeSafeTreeScale(slot.scale, gy, height, width, {
          topMarginPx: curHasTopHud ? 62 : 12,
        });
        const swayOffset = reducedMotion
          ? 0
          : Math.sin(riverPhase * Math.PI * 2 + slot.seed) * 1.45;
        const isActiveGrowTarget =
          ctrl.splashTargetWorldX !== null &&
          Math.abs(slot.worldX - ctrl.splashTargetWorldX) < 1;

        paintPositionedForestTree(
          ctx,
          sx,
          gy,
          safeScale,
          slot.status,
          slot.stage,
          slot.species.id,
          {
            environment: palette,
            riverPhase,
            swayOffset,
            isSelected: slot.slotIndex === curSelected,
            growthPulse: isActiveGrowTarget ? growthPulse : 0,
            variationSeed: slot.variationSeed,
          },
        );
      }

      // 7. Interactive droplet (from bottom-right Dhikr counter in Today mode) & root soil ripple
      if (splashProgress > 0 && ctrl.splashTargetWorldX !== null) {
        const sx = ctrl.splashTargetWorldX - ctrl.cameraX;
        const gy = sampleMeadowGroundY(
          ctrl.splashTargetWorldX,
          height,
          ctrl.splashTargetGroundRatio,
        );
        const sourceScreen =
          propsRef.current.viewMode === "today"
            ? width > 440
              ? { x: Math.max(sx + 60, width - 88), y: height - 30 }
              : { x: Math.max(sx + 24, width * 0.68), y: height - 12 }
            : null;
        paintWaterDropletSplash(ctx, sx, gy, height, splashProgress, sourceScreen);
      }

      // Sample telemetry infrequently (~every 30 frames) without overloading React
      telemetryTick += 1;
      if (emitTelemetry && telemetryTick % 30 === 0) {
        const { fps, avgFrameMs } = ctrl.getMeasuredFps();
        emitTelemetry({
          fps,
          avgFrameMs,
          visibleTreesDrawn: visibleSlots.length,
          totalWorldTrees: curSlots.length,
          dpr,
          reducedMotion,
        });
      }
    };

    const tick = (nowMs: number) => {
      if (document.hidden) {
        rafId = null;
        return;
      }
      drawScene(nowMs);
      if (!motionQuery.matches) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const startLoopIfVisible = () => {
      if (document.hidden) return;
      ctrl.resetFrameTiming();
      if (motionQuery.matches) {
        drawScene(performance.now());
      } else if (rafId === null) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
      } else {
        startLoopIfVisible();
      }
    };

    const handleMotionChange = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      startLoopIfVisible();
    };

    startLoopIfVisible();
    document.addEventListener("visibilitychange", handleVisibilityChange);
    motionQuery.addEventListener("change", handleMotionChange);

    return () => {
      if (resizeRafId !== null) {
        window.cancelAnimationFrame(resizeRafId);
      }
      window.removeEventListener("orientationchange", syncCanvasDimensions);
      window.removeEventListener("resize", syncCanvasDimensions);
      resizeObserver.disconnect();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      motionQuery.removeEventListener("change", handleMotionChange);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  // Re-render single frame immediately if reduced-motion is enabled and state changes
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const { width, height, dpr } = sizeRef.current;
    const ctrl = controllerRef.current;
    const palette = ENVIRONMENT_PALETTES[environment];
    const bounds = computeCameraBounds(slots, width);
    ctrl.snapTo(ctrl.targetCameraX, bounds);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawCachedStaticSky(ctx, width, height, dpr, palette, backdropCacheRef.current);
    drawParallaxTerrain(ctx, width, height, ctrl.cameraX, palette);
    const visibleSlots = filterVisibleTreeSlots(slots, ctrl.cameraX, width, 150);
    drawAnimatedRiver(ctx, width, height, ctrl.cameraX, 0.15, palette, visibleSlots);
    for (const slot of [...visibleSlots].sort((a, b) => a.groundYRatio - b.groundYRatio)) {
      const sx = slot.worldX - ctrl.cameraX;
      const gy = sampleMeadowGroundY(slot.worldX, height, slot.groundYRatio);
      const safeScale = computeSafeTreeScale(slot.scale, gy, height, width, {
        topMarginPx: hasTopHud ? 62 : 12,
      });
      paintPositionedForestTree(ctx, sx, gy, safeScale, slot.status, slot.stage, slot.species.id, {
        environment: palette,
        riverPhase: 0.15,
        swayOffset: 0,
        isSelected: slot.slotIndex === selectedSlotIndex,
        growthPulse: 0,
        variationSeed: slot.variationSeed,
      });
    }
  }, [slots, selectedSlotIndex, environment, hasTopHud]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (viewMode === "today") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    controllerRef.current.beginDrag(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (viewMode === "today") return;
    const bounds = computeCameraBounds(slots, sizeRef.current.width);
    controllerRef.current.moveDrag(e.clientX, bounds);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (viewMode === "today") {
      if (slots[0]) onSelectTree(slots[0].slotIndex);
      return;
    }
    const ctrl = controllerRef.current;
    const bounds = computeCameraBounds(slots, sizeRef.current.width);
    const wasClick = ctrl.endDrag(bounds);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (wasClick) {
      const rect = e.currentTarget.getBoundingClientRect();
      const localX = e.clientX - rect.left;
      const localY = e.clientY - rect.top;
      const visible = filterVisibleTreeSlots(slots, ctrl.cameraX, sizeRef.current.width, 150);
      const hit = hitTestTreeSlot(visible, localX, localY, ctrl.cameraX, sizeRef.current.height);
      if (hit) {
        onSelectTree(hit.slotIndex);
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (viewMode === "today") return;
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey) {
      e.preventDefault();
      const delta = Math.abs(e.deltaX) > 0 ? e.deltaX : e.deltaY;
      const bounds = computeCameraBounds(slots, sizeRef.current.width);
      controllerRef.current.panBy(delta, bounds);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLCanvasElement>) => {
    if (viewMode === "today") return;
    const bounds = computeCameraBounds(slots, sizeRef.current.width);
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      controllerRef.current.panBy(-150, bounds);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      controllerRef.current.panBy(150, bounds);
    }
  };

  if (canvasFailed) {
    const active = slots.find((s) => s.slotIndex === selectedSlotIndex) ?? slots[0];
    return (
      <div
        ref={containerRef}
        className={className}
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: "center",
          padding: 24,
          textAlign: "center",
          background: "var(--bg-surface)",
          color: "var(--text-primary)",
        }}
      >
        <p>
          Botanical sanctuary view (static fallback) —{" "}
          <strong>{active?.species.nameEn ?? "Growing Sanctuary Tree"}</strong>
        </p>
        <small style={{ color: "var(--text-muted)" }}>
          {slots.filter((s) => s.status === "rooted").length} completed trees ·{" "}
          {active?.dropsInTree ?? 0}/10 growth progress
        </small>
      </div>
    );
  }

  return (
    <div ref={containerRef} className={className} style={{ position: "relative", overflow: "hidden" }}>
      <canvas
        ref={canvasRef}
        tabIndex={0}
        role="img"
        aria-label={ariaLabel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        onKeyDown={handleKeyDown}
        style={{
          width: "100%",
          height: "100%",
          display: "block",
          touchAction: "pan-y",
          cursor: viewMode === "today" ? "pointer" : "grab",
        }}
      />
    </div>
  );
}

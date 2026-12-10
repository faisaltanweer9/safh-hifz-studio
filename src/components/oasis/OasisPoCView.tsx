"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Maximize2,
  Minimize2,
  Moon,
  Sparkles,
  Sun,
  Sunset,
  Trees,
} from "lucide-react";
import {
  buildForestWorldSlots,
  getGrowthMetrics,
  GROWTH_CHAPTERS,
  GROWTH_STAGES,
} from "@/lib/oasis/catalog";
import type {
  CanvasPerfTelemetry,
  OasisEnvironmentMode,
} from "@/lib/oasis/types";
import JannahForestCanvas from "./JannahForestCanvas";
import styles from "./OasisPoC.module.css";

interface OasisPoCViewProps {
  totalDrops: number;
  streakDays: number;
  onToggleFullscreen: (active: boolean) => void;
}

const DEMO_INITIAL_DROPS = 54; // 5 completed species trees + growing Tree #6 at Stage 4/10

export default function OasisPoCView({
  totalDrops,
  streakDays,
  onToggleFullscreen,
}: OasisPoCViewProps) {
  const [dataMode, setDataMode] = useState<"showcase" | "live">("showcase");
  const [showcaseDrops, setShowcaseDrops] = useState<number>(DEMO_INITIAL_DROPS);
  const [environment, setEnvironment] = useState<OasisEnvironmentMode>("daylight");
  const [isFullscreen, setIsFullscreen] = useState(false);

  const activeDrops = dataMode === "showcase" ? showcaseDrops : totalDrops;
  const metrics = useMemo(() => getGrowthMetrics(activeDrops), [activeDrops]);

  const slots = useMemo(
    () =>
      buildForestWorldSlots(
        metrics.plantedTreesCount,
        metrics.currentStage,
        metrics.activeDropsInCurrentTree,
      ),
    [metrics.plantedTreesCount, metrics.currentStage, metrics.activeDropsInCurrentTree],
  );

  const [selectedSlotIndex, setSelectedSlotIndex] = useState<number>(
    () => Math.max(0, slots.length - 1),
  );
  const [signalSeq, setSignalSeq] = useState<number>(1);
  const [waterSignal, setWaterSignal] = useState<{
    key: number;
    slotIndex: number;
    growMorph: boolean;
  } | null>(null);
  const [focusRequest, setFocusRequest] = useState<{
    key: number;
    slotIndex: number;
  } | null>(null);

  // Support ?trees=50 / 100 / 500 PoC stress testing in showcase memory without touching user storage
  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = new URLSearchParams(window.location.search).get("trees");
    if (!raw) return;
    const count = Number(raw);
    if (Number.isFinite(count) && count >= 1 && count <= 500) {
      const trees = Math.floor(count);
      setShowcaseDrops(trees * 10 + 4);
      setSelectedSlotIndex(trees);
      setFocusRequest({ key: 99, slotIndex: trees });
    }
  }, []);
  const [telemetry, setTelemetry] = useState<CanvasPerfTelemetry>({
    fps: 60,
    avgFrameMs: 16.7,
    visibleTreesDrawn: slots.length,
    totalWorldTrees: slots.length,
    dpr: 1,
    reducedMotion: false,
  });

  const safeSelectedIdx = Math.min(selectedSlotIndex, Math.max(0, slots.length - 1));
  const selectedSlot = slots[safeSelectedIdx] ?? slots[slots.length - 1]!;

  const selectAndPanTree = (idx: number) => {
    const clamped = Math.max(0, Math.min(slots.length - 1, idx));
    const nextKey = signalSeq + 1;
    setSignalSeq(nextKey);
    setSelectedSlotIndex(clamped);
    setFocusRequest({ key: nextKey, slotIndex: clamped });
  };

  const handleToggleDataMode = (mode: "showcase" | "live") => {
    setDataMode(mode);
    const targetDrops = mode === "showcase" ? showcaseDrops : totalDrops;
    const nextMetrics = getGrowthMetrics(targetDrops);
    const growingIdx = nextMetrics.plantedTreesCount;
    const nextKey = signalSeq + 1;
    setSignalSeq(nextKey);
    setSelectedSlotIndex(growingIdx);
    setFocusRequest({ key: nextKey, slotIndex: growingIdx });
  };

  const handleWaterAction = () => {
    const growingIdx = metrics.plantedTreesCount;
    const nextKey = signalSeq + 1;
    setSignalSeq(nextKey);
    setSelectedSlotIndex(growingIdx);

    if (dataMode === "showcase") {
      setShowcaseDrops((d) => d + 1);
      setWaterSignal({ key: nextKey, slotIndex: growingIdx, growMorph: true });
      return;
    }

    // Read-only in Live Data during PoC: trigger droplet visual feedback cleanly without double-counting earned drops
    setWaterSignal({ key: nextKey, slotIndex: growingIdx, growMorph: false });
  };

  const handlePreviewStageSelect = (stageNum: number) => {
    if (dataMode !== "showcase") return;
    const nextKey = signalSeq + 1;
    setSignalSeq(nextKey);
    const baseTrees = metrics.plantedTreesCount * metrics.dropsPerTree;
    setShowcaseDrops(baseTrees + stageNum);
    setSelectedSlotIndex(metrics.plantedTreesCount);
    setWaterSignal({
      key: nextKey,
      slotIndex: metrics.plantedTreesCount,
      growMorph: true,
    });
  };

  const toggleFullscreen = () => {
    const next = !isFullscreen;
    setIsFullscreen(next);
    onToggleFullscreen(next);
  };

  return (
    <div
      className={`${styles.pocRoot} ${isFullscreen ? styles.pocRootFullscreen : ""}`}
    >
      {!isFullscreen && (
        <header className={styles.pocTopHeader}>
          <div className={styles.titleBlock}>
            <span className={styles.eyebrow}>
              Volume 04 PoC · Procedural Botanical Sanctuary
            </span>
            <h1 className={styles.pageTitle}>Jannah Oasis Landscape</h1>
            <p className={styles.pageSubtitle}>
              Drag or swipe across the riverbank meadow · {metrics.plantedTreesCount} rooted{" "}
              {metrics.plantedTreesCount === 1 ? "tree" : "trees"} · Growing Tree #
              {metrics.plantedTreesCount + 1}
            </p>
          </div>

          <div className={styles.headerActions}>
            <div className={styles.floatingGroup} style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}>
              <button
                type="button"
                className={`${styles.envBtn} ${dataMode === "showcase" ? styles.envBtnActive : ""}`}
                style={{
                  color: dataMode === "showcase" ? "var(--text-primary)" : "var(--text-muted)",
                  background: dataMode === "showcase" ? "var(--bg-selected)" : "transparent",
                }}
                onClick={() => handleToggleDataMode("showcase")}
              >
                Sample Grove (PoC)
              </button>
              <button
                type="button"
                className={`${styles.envBtn} ${dataMode === "live" ? styles.envBtnActive : ""}`}
                style={{
                  color: dataMode === "live" ? "var(--text-primary)" : "var(--text-muted)",
                  background: dataMode === "live" ? "var(--bg-selected)" : "transparent",
                }}
                onClick={() => handleToggleDataMode("live")}
              >
                My Live Data ({totalDrops})
              </button>
            </div>

            <Link href="/oasis" className={styles.ghostBtn}>
              <ArrowLeft size={15} />
              Current Oasis
            </Link>
          </div>
        </header>
      )}

      {/* Panoramic Interactive HTML5 Canvas 2D Landscape */}
      <section
        className={`${styles.sanctuaryFrame} ${
          isFullscreen ? styles.sanctuaryFrameFullscreen : ""
        }`}
        aria-label="Botanical Sanctuary Canvas"
      >
        <JannahForestCanvas
          slots={slots}
          selectedSlotIndex={safeSelectedIdx}
          environment={environment}
          waterSignal={waterSignal}
          focusRequest={focusRequest}
          onSelectTree={(idx) => setSelectedSlotIndex(idx)}
          onTelemetrySample={setTelemetry}
          ariaLabel={`Botanical Jannah Oasis showing ${metrics.plantedTreesCount} completed trees and growing Tree ${metrics.plantedTreesCount + 1} at ${metrics.currentStageInfo.nameEn}`}
          className={styles.canvasLayer}
        />

        {/* Minimal Floating Environment Lighting & Fullscreen Controls */}
        <div className={styles.floatingTopBar}>
          <div className={styles.floatingGroup} role="group" aria-label="Sanctuary lighting">
            <button
              type="button"
              className={`${styles.envBtn} ${environment === "daylight" ? styles.envBtnActive : ""}`}
              onClick={() => setEnvironment("daylight")}
            >
              <Sun size={14} />
              Daylight
            </button>
            <button
              type="button"
              className={`${styles.envBtn} ${environment === "sunset" ? styles.envBtnActive : ""}`}
              onClick={() => setEnvironment("sunset")}
            >
              <Sunset size={14} />
              Sunset
            </button>
            <button
              type="button"
              className={`${styles.envBtn} ${environment === "moonlight" ? styles.envBtnActive : ""}`}
              onClick={() => setEnvironment("moonlight")}
            >
              <Moon size={14} />
              Moonlight
            </button>
          </div>

          <button
            type="button"
            className={styles.navStepBtn}
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? "Exit fullscreen landscape" : "Enter fullscreen landscape"}
          >
            {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            <span>{isFullscreen ? "Exit full screen" : "Full screen"}</span>
          </button>
        </div>

        {/* Bottom HUD & Direct Watering / Forest Navigation */}
        <div className={styles.floatingBottomBar}>
          <div className={styles.compactHudPill}>
            <div className={styles.hudTopLine}>
              <Trees size={14} color="#A7B5F5" />
              <span>
                Tree #{selectedSlot.treeNumber} · {selectedSlot.species.nameEn}
              </span>
            </div>
            <span className={styles.hudMeta}>
              {selectedSlot.status === "growing"
                ? `Stage ${metrics.currentStage}/10 (${metrics.currentStageInfo.nameEn}) · ${metrics.activeDropsInCurrentTree}/${metrics.dropsPerTree} drops`
                : `Rooted Specimen · Tier ${selectedSlot.tierRoman} · Drag river bank or tap any tree`}
            </span>
          </div>

          <div className={styles.canvasActionsGroup}>
            <button
              type="button"
              className={styles.navStepBtn}
              disabled={safeSelectedIdx <= 0}
              onClick={() => selectAndPanTree(safeSelectedIdx - 1)}
              aria-label="Previous tree"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              className={styles.navStepBtn}
              disabled={safeSelectedIdx >= slots.length - 1}
              onClick={() => selectAndPanTree(safeSelectedIdx + 1)}
              aria-label="Next tree"
            >
              <ChevronRight size={16} />
            </button>

            <button
              type="button"
              className={styles.waterOverlayBtn}
              onClick={handleWaterAction}
            >
              <Droplets size={15} />
              {dataMode === "showcase"
                ? "Water · Grow Preview (+1)"
                : "Replay Droplet (Read-only)"}
            </button>
          </div>
        </div>
      </section>

      {!isFullscreen && (
        <>
          <div className={styles.integrityBanner}>
            Symbolic consistency view: live progress (
            <strong>
              {totalDrops} {totalDrops === 1 ? "drop" : "drops"}
            </strong>{" "}
            · {streakDays}d streak) is preserved read-only during this PoC. Sample grove
            actions stay isolated in memory; learning drops apply once automatically without
            double-counting, and Dhikr remains separate from progress counters.
          </div>

          <div className={styles.lowerGrid}>
            {/* Supporting 4-Chapter + 10-Stage Growth Timeline */}
            <section className={styles.panelCard} aria-label="Growth chapters">
              <div className={styles.panelHeaderRow}>
                <h2 className={styles.panelHeading}>
                  Growth Chapters · Stage {metrics.currentStage}/10
                </h2>
                <span className={styles.speciesRef}>
                  {metrics.dropsRemainingForTree} more drops for Tree #
                  {metrics.plantedTreesCount + 1}
                </span>
              </div>

              <div className={styles.chapterGrid}>
                {GROWTH_CHAPTERS.map((chapter) => {
                  const isActive =
                    metrics.currentStage >= chapter.minLevel &&
                    metrics.currentStage <= chapter.maxLevel;
                  return (
                    <div
                      key={chapter.id}
                      className={`${styles.chapterCard} ${
                        isActive ? styles.chapterCardActive : ""
                      }`}
                    >
                      <div className={styles.chapterTop}>
                        <span>{chapter.title}</span>
                        <span className={styles.chapterRange}>{chapter.rangeLabel}</span>
                      </div>
                      <span className={styles.chapterDesc}>{chapter.stagesLabel}</span>
                    </div>
                  );
                })}
              </div>

              {dataMode === "showcase" && (
                <div>
                  <p className={styles.hudMeta} style={{ marginBottom: 8 }}>
                    Inspect all 11 Flutter botanical stages on active Tree #
                    {metrics.plantedTreesCount + 1}:
                  </p>
                  <div className={styles.stageStrip}>
                    {GROWTH_STAGES.map((st) => (
                      <button
                        key={st.stage}
                        type="button"
                        onClick={() => handlePreviewStageSelect(st.stage)}
                        className={`${styles.stageChip} ${
                          metrics.currentStage === st.stage ? styles.stageChipActive : ""
                        }`}
                      >
                        {st.stage}. {st.shortLabel}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Selected Tree Botanical & Citation Inspector */}
            <section className={styles.panelCard} aria-label="Selected tree details">
              <div className={styles.panelHeaderRow}>
                <h2 className={styles.panelHeading}>
                  {selectedSlot.status === "rooted"
                    ? `Rooted Tree #${selectedSlot.treeNumber}`
                    : `Growing Tree #${selectedSlot.treeNumber}`}
                </h2>
                <span className={styles.speciesRef}>
                  Tier {selectedSlot.tierRoman} · {selectedSlot.species.reference}
                </span>
              </div>

              <p className={`arabic-script ${styles.speciesArabic}`}>
                {selectedSlot.species.nameAr}
              </p>

              <p className={`arabic-script ${styles.speciesArabic}`} style={{ fontSize: "1.15rem", opacity: 0.9 }}>
                {selectedSlot.species.ayahOrHadith}
              </p>

              <p className={styles.speciesReflection}>
                <strong>{selectedSlot.species.nameEn}:</strong>{" "}
                {selectedSlot.species.reflectionEn}
              </p>

              <div className={styles.telemetryRow}>
                <Sparkles size={13} color="var(--accent-primary)" />
                <span>
                  {telemetry.reducedMotion ? "Static Reduced-Motion" : `${telemetry.fps} FPS (${telemetry.avgFrameMs} ms/frame)`}
                </span>
                <span>·</span>
                <span>
                  Culled {telemetry.visibleTreesDrawn}/{telemetry.totalWorldTrees} trees
                </span>
                <span>·</span>
                <span>DPR {telemetry.dpr}x Canvas 2D</span>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}

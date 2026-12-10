"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Compass, HeartHandshake, Sprout, Trees } from "lucide-react";

import DhikrPanel from "@/components/oasis/DhikrPanel";
import GrowthJourneyPanel from "@/components/oasis/GrowthJourneyPanel";
import MyForestPanel from "@/components/oasis/MyForestPanel";
import styles from "@/components/oasis/OasisView.module.css";
import TodayTreePanel from "@/components/oasis/TodayTreePanel";
import { selectHistoricalForest } from "@/lib/oasis/selectors";
import type { OasisEnvironmentMode, OasisStateV3 } from "@/lib/oasis/types";

export type OasisSectionTab = "today" | "forest" | "dhikr" | "journey";

interface SafhOasisViewProps {
  oasisState: OasisStateV3;
  theme?: "dark" | "light";
  waterPulseKey?: number;
  masteredAyahs: number;
  activeSurahTitle: string;
  circleJuzCompleted: number;
  fullscreen?: boolean;
  onFullscreenChange?: (next: boolean) => void;
  onSelectDhikrPhrase: (phraseId: string) => void;
  onTapDhikr: () => void;
  onUndoDhikr: () => void;
  onUpdateTodayPersonalization: (patch: {
    customName?: string | null;
    privateIntention?: string | null;
  }) => void;
  onUpdateHistoricalPersonalization: (
    treeId: string,
    patch: { customName?: string | null; privateIntention?: string | null },
  ) => void;
  onOpenQuranAnalytics?: () => void;
  onNotice?: (message: string) => void;
}

export default function SafhOasisView({
  oasisState,
  theme = "dark",
  waterPulseKey = 0,
  masteredAyahs,
  activeSurahTitle,
  circleJuzCompleted,
  fullscreen = false,
  onFullscreenChange,
  onSelectDhikrPhrase,
  onTapDhikr,
  onUndoDhikr,
  onUpdateTodayPersonalization,
  onUpdateHistoricalPersonalization,
  onOpenQuranAnalytics,
  onNotice,
}: SafhOasisViewProps) {
  const [section, setSection] = useState<OasisSectionTab>("today");
  const [userEnvironment, setUserEnvironment] = useState<OasisEnvironmentMode | null>(null);
  const environment: OasisEnvironmentMode =
    userEnvironment ?? (theme === "light" ? "daylight" : "moonlight");

  const waterSignal = useMemo(
    () =>
      waterPulseKey > 0
        ? { key: waterPulseKey, slotIndex: 0, growMorph: true }
        : null,
    [waterPulseKey],
  );

  useEffect(() => {
    if (!fullscreen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      onFullscreenChange?.(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [fullscreen, onFullscreenChange]);

  const { totalHistoricalTrees: historicalCount } = selectHistoricalForest(oasisState);
  const toggleFullscreen = () => onFullscreenChange?.(!fullscreen);

  return (
    <div className={`${styles.root} ${fullscreen ? styles.rootFullscreen : ""}`}>
      {!fullscreen ? (
        <div className={styles.topBar}>
          <div className={styles.tabGroup} role="tablist" aria-label="Jannah Oasis views">
            <button
              type="button"
              role="tab"
              aria-selected={section === "today"}
              onClick={() => setSection("today")}
              className={`${styles.tabBtn} ${section === "today" ? styles.tabBtnActive : ""}`}
            >
              <Sprout size={15} strokeWidth={1.75} />
              <span>Today&apos;s Tree</span>
              <span className={styles.tabBadge}>{oasisState.today.drops}/10</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={section === "forest"}
              onClick={() => setSection("forest")}
              className={`${styles.tabBtn} ${section === "forest" ? styles.tabBtnActive : ""}`}
            >
              <Trees size={15} strokeWidth={1.75} />
              <span>My Forest</span>
              <span className={styles.tabBadge}>{historicalCount}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={section === "dhikr"}
              onClick={() => setSection("dhikr")}
              className={`${styles.tabBtn} ${section === "dhikr" ? styles.tabBtnActive : ""}`}
            >
              <HeartHandshake size={15} strokeWidth={1.75} />
              <span>Dhikr</span>
              <span className={styles.tabBadge}>{oasisState.dhikr.currentCycleTaps}/33</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={section === "journey"}
              onClick={() => setSection("journey")}
              className={`${styles.tabBtn} ${section === "journey" ? styles.tabBtnActive : ""}`}
            >
              <Compass size={15} strokeWidth={1.75} />
              <span>Growth Journey</span>
            </button>
          </div>

          <div className={styles.streakMeta}>
            <span>
              Streak{" "}
              <strong className={styles.streakStrong}>
                {oasisState.activityStreak.current}d
              </strong>
            </span>
            <span>
              Freezes{" "}
              <strong className={styles.streakStrong}>
                {oasisState.activityStreak.freezesRemaining}
              </strong>
            </span>
            <span>
              Forest <strong className={styles.streakStrong}>{historicalCount}</strong>
            </span>
          </div>
        </div>
      ) : null}

      {section === "today" ? (
        <TodayTreePanel
          state={oasisState}
          environment={environment}
          fullscreen={fullscreen}
          waterSignal={waterSignal}
          onChangeEnvironment={setUserEnvironment}
          onToggleFullscreen={toggleFullscreen}
          onUpdatePersonalization={onUpdateTodayPersonalization}
          onOpenDhikr={() => {
            onFullscreenChange?.(false);
            setSection("dhikr");
          }}
        />
      ) : null}

      {section === "forest" ? (
        <MyForestPanel
          state={oasisState}
          environment={environment}
          fullscreen={fullscreen}
          onChangeEnvironment={setUserEnvironment}
          onToggleFullscreen={toggleFullscreen}
          onUpdateTreePersonalization={onUpdateHistoricalPersonalization}
          onBackToToday={() => {
            onFullscreenChange?.(false);
            setSection("today");
          }}
        />
      ) : null}

      {section === "dhikr" && !fullscreen ? (
        <DhikrPanel
          dhikr={oasisState.dhikr}
          todayCompletedDrops={oasisState.today.drops}
          todayCompleted={oasisState.today.completed}
          onSelectPhrase={onSelectDhikrPhrase}
          onTapDhikr={onTapDhikr}
          onUndoDhikr={onUndoDhikr}
        />
      ) : null}

      {section === "journey" && !fullscreen ? (
        <GrowthJourneyPanel
          state={oasisState}
          masteredAyahs={masteredAyahs}
          activeSurahTitle={activeSurahTitle}
          circleJuzCompleted={circleJuzCompleted}
          onOpenQuranAnalytics={onOpenQuranAnalytics}
          onNotice={onNotice}
        />
      ) : null}
    </div>
  );
}

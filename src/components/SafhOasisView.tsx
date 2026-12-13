"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Compass, Sprout, Trees } from "lucide-react";

import GrowthJourneyPanel from "@/components/oasis/GrowthJourneyPanel";
import MyForestPanel from "@/components/oasis/MyForestPanel";
import styles from "@/components/oasis/OasisView.module.css";
import TodayTreePanel from "@/components/oasis/TodayTreePanel";
import { selectHistoricalForest } from "@/lib/oasis/selectors";
import type { OasisEnvironmentMode, OasisStateV3 } from "@/lib/oasis/types";

export type OasisSectionTab = "today" | "forest" | "journey";

interface SafhOasisViewProps {
  oasisState: OasisStateV3;
  theme?: "dark" | "light";
  waterPulseKey?: number;
  waterPulseGrow?: boolean;
  masteredAyahs: number;
  activeSurahTitle: string;
  circleJuzCompleted: number;
  fullscreen?: boolean;
  initialTab?: string | null;
  initialPreviewExample?: boolean;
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
  onNotice?: (message: string) => void;
}

export default function SafhOasisView({
  oasisState,
  theme = "light",
  waterPulseKey = 0,
  waterPulseGrow = true,
  masteredAyahs,
  activeSurahTitle,
  circleJuzCompleted,
  fullscreen = false,
  initialTab = null,
  initialPreviewExample = false,
  onFullscreenChange,
  onSelectDhikrPhrase,
  onTapDhikr,
  onUndoDhikr,
  onUpdateTodayPersonalization,
  onUpdateHistoricalPersonalization,
  onNotice,
}: SafhOasisViewProps) {
  const [section, setSection] = useState<OasisSectionTab>(() => {
    if (initialPreviewExample || initialTab === "forest") return "forest";
    if (initialTab === "journey") return "journey";
    return "today";
  });
  const [userEnvironment, setUserEnvironment] = useState<OasisEnvironmentMode | null>(null);
  const environment: OasisEnvironmentMode =
    userEnvironment ?? (theme === "light" ? "daylight" : "moonlight");

  // Support legacy deep links (?tab=dhikr, ?tab=forest, ?tab=journey) cleanly
  useEffect(() => {
      if (initialPreviewExample) {
        setSection("forest");
        return;
      }
      if (initialTab === "forest") {
        setSection("forest");
        return;
      }
      if (initialTab === "journey") {
        setSection("journey");
        return;
      }
      if (initialTab === "dhikr") {
        setSection("today");
        onFullscreenChange?.(false);
        const timer = window.setTimeout(() => {
          const el = document.getElementById("oasis-dhikr-section");
          if (el) {
            el.scrollIntoView({ behavior: "smooth", block: "center" });
            el.focus({ preventScroll: true });
          }
        }, 80);
        return () => window.clearTimeout(timer);
      }
    }, [initialTab, initialPreviewExample, onFullscreenChange]);

  const waterSignal = useMemo(
    () =>
      waterPulseKey > 0
        ? { key: waterPulseKey, slotIndex: 0, growMorph: waterPulseGrow }
        : null,
    [waterPulseKey, waterPulseGrow],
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
          <div className={styles.tabGroup} role="tablist" aria-label="Jannah Tree views">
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
              aria-selected={section === "journey"}
              onClick={() => setSection("journey")}
              className={`${styles.tabBtn} ${section === "journey" ? styles.tabBtnActive : ""}`}
            >
              <Compass size={15} strokeWidth={1.75} />
              <span>Journey</span>
            </button>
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
          onSelectDhikrPhrase={onSelectDhikrPhrase}
          onTapDhikr={onTapDhikr}
          onUndoDhikr={onUndoDhikr}
        />
      ) : null}

      {section === "forest" ? (
        <MyForestPanel
          state={oasisState}
          environment={environment}
          fullscreen={fullscreen}
          initialExamplePreview={initialPreviewExample}
          onChangeEnvironment={setUserEnvironment}
          onToggleFullscreen={toggleFullscreen}
          onUpdateTreePersonalization={onUpdateHistoricalPersonalization}
          onBackToToday={() => {
            onFullscreenChange?.(false);
            setSection("today");
          }}
        />
      ) : null}

      {section === "journey" && !fullscreen ? (
        <GrowthJourneyPanel
          state={oasisState}
          masteredAyahs={masteredAyahs}
          activeSurahTitle={activeSurahTitle}
          circleJuzCompleted={circleJuzCompleted}
          onNotice={onNotice}
        />
      ) : null}
    </div>
  );
}

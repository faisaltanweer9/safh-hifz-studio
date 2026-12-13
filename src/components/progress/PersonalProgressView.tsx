"use client";

import Link from "next/link";
import React, { useEffect, useMemo, useState } from "react";
import { ArrowRight, ChevronDown, Cloud } from "lucide-react";

import type { VerseReviewRecord } from "@/lib/hifz-engine";
import type { ExerciseAttemptRecord } from "@/lib/hifz-exam";
import type { OasisStateV3 } from "@/lib/oasis/types";
import type { MemorisationInventoryState } from "@/lib/progress/memorisation-inventory";
import { selectPersonalProgressSnapshot } from "@/lib/progress/progress-selectors";
import ConsistencyHeatmap from "./ConsistencyHeatmap";
import LearningActivityChart from "./LearningActivityChart";
import MemoryPerformance from "./MemoryPerformance";
import p from "./Progress.module.css";
import ProgressOverview from "./ProgressOverview";
import QuranCoverageMap from "./QuranCoverageMap";

interface PersonalProgressViewProps {
  reviews: Record<string, VerseReviewRecord>;
  activityLog: Record<string, number>;
  oasisState: OasisStateV3;
  attempts: ExerciseAttemptRecord[];
  inventory?: MemorisationInventoryState;
  activeChapterId: number;
  isLoggedIn: boolean;
  onOpenSurahInStudio: (chapterId: number, verseNumber?: number, juzNumber?: number) => void;
  onOpenSurahTest?: (chapterId: number) => void;
}

type ProgressTab = "overview" | "consistency" | "coverage";

export default function PersonalProgressView({
  reviews,
  activityLog,
  oasisState,
  attempts,
  inventory,
  activeChapterId,
  isLoggedIn,
  onOpenSurahInStudio,
  onOpenSurahTest,
}: PersonalProgressViewProps) {
  const [activeTab, setActiveTab] = useState<ProgressTab>("overview");

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.location.hash === "#quran-coverage") {
      setActiveTab("coverage");
      return;
    }
    const tabParam = new URLSearchParams(window.location.search).get("tab");
    if (tabParam === "consistency" || tabParam === "coverage" || tabParam === "overview") {
      setActiveTab(tabParam);
    }
  }, []);

  const snapshot = useMemo(
    () =>
      selectPersonalProgressSnapshot({
        reviews,
        activityLog,
        oasisState,
        attempts,
        inventory,
      }),
    [reviews, activityLog, oasisState, attempts, inventory],
  );

  return (
    <div className={p.progressRoot}>
      <header className={p.pageHeader}>
        <div>
          <h1 className={p.editorialHeading}>Personal Progress</h1>
        </div>

        {isLoggedIn ? (
          <span className={p.statNote} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Cloud size={14} style={{ color: "var(--status-success)" }} />
            <span>Quran ID Connected</span>
          </span>
        ) : null}
      </header>

      <div className={p.progressTabs} role="tablist" aria-label="Personal Progress sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "overview"}
          onClick={() => setActiveTab("overview")}
          className={`${p.progressTabBtn} ${
            activeTab === "overview" ? p.progressTabBtnActive : ""
          }`}
        >
          Overview
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "consistency"}
          onClick={() => setActiveTab("consistency")}
          className={`${p.progressTabBtn} ${
            activeTab === "consistency" ? p.progressTabBtnActive : ""
          }`}
        >
          Consistency
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "coverage"}
          onClick={() => setActiveTab("coverage")}
          className={`${p.progressTabBtn} ${
            activeTab === "coverage" ? p.progressTabBtnActive : ""
          }`}
        >
          Roadmap &amp; Map
        </button>
      </div>

      {activeTab === "overview" ? (
        <>
          <ProgressOverview overview={snapshot.overview} />

          <QuranCoverageMap
            coverage={snapshot.coverage}
            analytics={snapshot.quranAnalytics}
            reviews={reviews}
            activeChapterId={activeChapterId}
            onOpenSurahInStudio={onOpenSurahInStudio}
            onOpenSurahTest={(chapterId) =>
              onOpenSurahTest ? onOpenSurahTest(chapterId) : onOpenSurahInStudio(chapterId, 1)
            }
          />

          <MemoryPerformance memoryLab={snapshot.memoryLab} />

          <LearningActivityChart oasisState={oasisState} activityLog={activityLog} />

          <details className={p.disclosurePanel}>
            <summary className={p.disclosureSummary}>
              <span>Listening &amp; Jannah Tree Details</span>
              <ChevronDown size={16} aria-hidden="true" />
            </summary>
            <div className={p.disclosureBody}>
              <div className={p.splitRow}>
                <section className={p.panel} aria-label="Listening summary">
                  <h2 className={p.panelTitle}>Quran Listening</h2>
                  <p className={p.statNote}>
                    Tracks verified forward playback without play-button inflation or overlapping
                    double counting.
                  </p>
                  <div
                    className={p.overviewGrid}
                    style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}
                  >
                    <div className={p.tierCard}>
                      <span className={p.statEyebrow}>Duration</span>
                      <strong className={p.statValue} style={{ fontSize: "1.15rem" }}>
                        {snapshot.listening.totalMinutesLabel}
                      </strong>
                    </div>
                    <div className={p.tierCard}>
                      <span className={p.statEyebrow}>Ayahs</span>
                      <strong className={p.statValue} style={{ fontSize: "1.15rem" }}>
                        {snapshot.listening.completedAyahs}
                      </strong>
                    </div>
                    <div className={p.tierCard}>
                      <span className={p.statEyebrow}>2m Blocks</span>
                      <strong className={p.statValue} style={{ fontSize: "1.15rem" }}>
                        {snapshot.listening.twoMinuteBlocks}
                      </strong>
                    </div>
                  </div>
                </section>

                <section className={p.panel} aria-label="Jannah Tree milestones summary">
                  <div className={p.panelHeader}>
                    <h2 className={p.panelTitle}>Jannah Tree History</h2>
                    <Link href="/oasis?tab=forest" className={p.actionBtn}>
                      <span>Open My Forest</span>
                      <ArrowRight size={14} />
                    </Link>
                  </div>
                  <p className={p.statNote}>
                    Daily trees complete once at 10/10 drops without inflating Quran memorisation
                    metrics.
                  </p>
                  <div
                    className={p.overviewGrid}
                    style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}
                  >
                    <div className={p.tierCard}>
                      <span className={p.statEyebrow}>Trees</span>
                      <strong className={p.statValue} style={{ fontSize: "1.15rem" }}>
                        {snapshot.oasisHistory.completedTrees}
                      </strong>
                    </div>
                    <div className={p.tierCard}>
                      <span className={p.statEyebrow}>Today</span>
                      <strong className={p.statValue} style={{ fontSize: "1.15rem" }}>
                        {snapshot.oasisHistory.todayDrops}/10
                      </strong>
                    </div>
                    <div className={p.tierCard}>
                      <span className={p.statEyebrow}>Freezes Used</span>
                      <strong className={p.statValue} style={{ fontSize: "1.15rem" }}>
                        {snapshot.oasisHistory.frozenDaysCount}
                      </strong>
                    </div>
                  </div>
                </section>
              </div>
            </div>
          </details>
        </>
      ) : null}

      {activeTab === "consistency" ? (
        <>
          <ConsistencyHeatmap oasisState={oasisState} activityLog={activityLog} />
          <LearningActivityChart oasisState={oasisState} activityLog={activityLog} />
        </>
      ) : null}

      {activeTab === "coverage" ? (
        <QuranCoverageMap
          coverage={snapshot.coverage}
          analytics={snapshot.quranAnalytics}
          reviews={reviews}
          activeChapterId={activeChapterId}
          onOpenSurahInStudio={onOpenSurahInStudio}
          onOpenSurahTest={(chapterId) =>
            onOpenSurahTest ? onOpenSurahTest(chapterId) : onOpenSurahInStudio(chapterId, 1)
          }
        />
      ) : null}
    </div>
  );
}

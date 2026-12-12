"use client";

import Link from "next/link";
import React, { useMemo } from "react";
import { ArrowRight, Cloud, HardDrive } from "lucide-react";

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
  onOpenSurahInStudio: (chapterId: number) => void;
}

export default function PersonalProgressView({
  reviews,
  activityLog,
  oasisState,
  attempts,
  inventory,
  activeChapterId,
  isLoggedIn,
  onOpenSurahInStudio,
}: PersonalProgressViewProps) {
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
          <p className={p.subCopy}>
            Honest Quran retention, Practice accuracy, verified audio listening, and Jannah Tree
            history.
          </p>
        </div>

        <span className={p.statNote} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          {isLoggedIn ? (
            <>
              <Cloud size={14} style={{ color: "var(--status-success)" }} />
              <span>Quran ID Connected · Learning history &amp; Oasis saved on this device</span>
            </>
          ) : (
            <>
              <HardDrive size={14} />
              <span>Guest Mode · Local browser persistence only</span>
            </>
          )}
        </span>
      </header>

      <ProgressOverview overview={snapshot.overview} />

      <LearningActivityChart oasisState={oasisState} activityLog={activityLog} />

      <ConsistencyHeatmap oasisState={oasisState} activityLog={activityLog} />

      <QuranCoverageMap
        coverage={snapshot.coverage}
        analytics={snapshot.quranAnalytics}
        activeChapterId={activeChapterId}
        onOpenSurahInStudio={onOpenSurahInStudio}
      />

      <MemoryPerformance memoryLab={snapshot.memoryLab} />

      <div className={p.splitRow}>
        <section className={p.panel} aria-label="Listening summary">
          <h2 className={p.panelTitle}>Quran Listening</h2>
          <p className={p.subCopy}>
            Tracks verified forward playback without play-button inflation, seeking, or
            overlapping double counting.
          </p>
          <div className={p.overviewGrid} style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
            <div className={p.tierCard}>
              <span className={p.statEyebrow}>Duration</span>
              <strong className={p.statValue} style={{ fontSize: "1.25rem" }}>
                {snapshot.listening.totalMinutesLabel}
              </strong>
            </div>
            <div className={p.tierCard}>
              <span className={p.statEyebrow}>Completed Ayahs</span>
              <strong className={p.statValue} style={{ fontSize: "1.25rem" }}>
                {snapshot.listening.completedAyahs}
              </strong>
            </div>
            <div className={p.tierCard}>
              <span className={p.statEyebrow}>2m Blocks</span>
              <strong className={p.statValue} style={{ fontSize: "1.25rem" }}>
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
          <p className={p.subCopy}>
            Symbolic daily trees complete once at 10/10 drops without inflating Quran memorisation
            progress.
          </p>
          <div className={p.overviewGrid} style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
            <div className={p.tierCard}>
              <span className={p.statEyebrow}>Completed Trees</span>
              <strong className={p.statValue} style={{ fontSize: "1.25rem" }}>
                {snapshot.oasisHistory.completedTrees}
              </strong>
            </div>
            <div className={p.tierCard}>
              <span className={p.statEyebrow}>Today&apos;s Growth</span>
              <strong className={p.statValue} style={{ fontSize: "1.25rem" }}>
                {snapshot.oasisHistory.todayDrops}/10
              </strong>
            </div>
            <div className={p.tierCard}>
              <span className={p.statEyebrow}>Frozen Days</span>
              <strong className={p.statValue} style={{ fontSize: "1.25rem" }}>
                {snapshot.oasisHistory.frozenDaysCount}
              </strong>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

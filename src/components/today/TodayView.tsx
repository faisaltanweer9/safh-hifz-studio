"use client";

import Link from "next/link";
import React, { useMemo } from "react";
import { ArrowRight } from "lucide-react";

import type { CircleTodayCommitment } from "@/lib/circles/types";
import type { VerseReviewRecord } from "@/lib/hifz-engine";
import type { PracticeSkillSelection } from "@/lib/hifz-exam";
import type { OasisStateV3 } from "@/lib/oasis/types";
import type { DailyPlanState, LearnerProfileId } from "@/lib/progress/daily-plan";
import { classifyQuranCoverageTiers } from "@/lib/progress/progress-selectors";
import type { BootstrapSyncStatus } from "@/lib/types";
import DailyActivitySummary from "./DailyActivitySummary";
import DailyPlan from "./DailyPlan";
import ResumeLearning, { type UnfinishedSessionSummary } from "./ResumeLearning";
import s from "./Today.module.css";
import TodayGreeting from "./TodayGreeting";
import TodayOasisPreview from "./TodayOasisPreview";

interface TodayViewProps {
  oasisState: OasisStateV3;
  reviews: Record<string, VerseReviewRecord>;
  activeChapterId: number;
  lastStudied: { chapterId: number; nameSimple: string; verseNumber: number } | null;
  unfinishedSession?: UnfinishedSessionSummary | null;
  plan: DailyPlanState;
  dailyPlanOptIn?: boolean;
  onToggleDailyPlanOptIn?: (enabled: boolean) => void;
  circlesSummary?: CircleTodayCommitment[];
  theme: "dark" | "light";
  isLoggedIn: boolean;
  isAuthLoading?: boolean;
  syncStatus?: BootstrapSyncStatus | null;
  onChangeProfile: (next: LearnerProfileId) => void;
  onChangeBudget: (minutes: number) => void;
  onRegeneratePlan: () => void;
  onTogglePlanItem: (itemId: string, status: "completed" | "skipped" | "pending") => void;
  onMovePlanItem: (itemId: string, direction: "up" | "down") => void;
  onOpenPlanItem: (item: {
    targetRoute: "/" | "/hifz" | "/revision" | "/exam";
    category?: string;
    targetChapterId: number;
    targetVerseNumber?: number;
    examSkill?: PracticeSkillSelection;
  }) => void;
  onResumeStudio: (chapterId: number, verseNumber?: number) => void;
  onBeginRevision?: () => void;
  onReadChapter?: (chapterId: number) => void;
}

export default function TodayView({
  oasisState,
  reviews,
  activeChapterId,
  lastStudied,
  unfinishedSession = null,
  plan,
  dailyPlanOptIn = false,
  onToggleDailyPlanOptIn,
  circlesSummary = [],
  theme,
  isLoggedIn,
  isAuthLoading = false,
  syncStatus = null,
  onChangeProfile,
  onChangeBudget,
  onRegeneratePlan,
  onTogglePlanItem,
  onMovePlanItem,
  onOpenPlanItem,
  onResumeStudio,
  onBeginRevision,
  onReadChapter,
}: TodayViewProps) {
  const dateLabel = useMemo(() => {
    if (oasisState.today.date === "2026-01-01") {
      return "Today";
    }
    const [y, m, d] = oasisState.today.date.split("-").map(Number);
    const dt = new Date(y || 2026, (m || 1) - 1, d || 1);
    return dt.toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  }, [oasisState.today.date]);

  const coverage = useMemo(() => classifyQuranCoverageTiers(reviews), [reviews]);
  const planCompletedCount = plan.items.filter((i) => i.status === "completed").length;
  const allOptionalPlanCompleted =
    dailyPlanOptIn &&
    plan.items.length > 0 &&
    plan.items.every((i) => i.status === "completed" || i.status === "skipped");

  return (
    <div className={s.todayRoot}>
      <TodayGreeting
        dateLabel={dateLabel}
        isLoggedIn={isLoggedIn}
        isAuthLoading={isAuthLoading}
        syncStatus={syncStatus}
      />

      <div className={s.workspaceGrid}>
        <div className={s.columnStack}>
          <ResumeLearning
            lastStudied={lastStudied}
            unfinishedSession={unfinishedSession}
            activeChapterId={activeChapterId}
            hasAnyReviews={Object.keys(reviews).length > 0}
            dueReviewsCount={coverage.dueForRevision}
            masteredCount={coverage.retained}
            allOptionalPlanCompleted={allOptionalPlanCompleted}
            onResumeStudio={onResumeStudio}
            onBeginRevision={onBeginRevision}
            onReadChapter={onReadChapter}
          />

          {dailyPlanOptIn ? (
            <>
              <DailyPlan
                plan={plan}
                onChangeProfile={onChangeProfile}
                onChangeBudget={onChangeBudget}
                onRegenerate={onRegeneratePlan}
                onToggleItemStatus={onTogglePlanItem}
                onMoveItem={onMovePlanItem}
                onOpenPlanItem={onOpenPlanItem}
              />
              {onToggleDailyPlanOptIn ? (
                <div className={s.controlRow}>
                  <button
                    type="button"
                    onClick={() => onToggleDailyPlanOptIn(false)}
                    className={s.secondaryBtn}
                  >
                    Hide optional daily plan
                  </button>
                </div>
              ) : null}
            </>
          ) : (
            <section className={s.sectionPanel} aria-label="Explore Quran workspaces">
              <div className={s.sectionHeader}>
                <span className={s.sectionEyebrow}>Go Deeper Anytime</span>
              </div>
              <div className={s.controlRow}>
                <Link href="/revision" className={s.secondaryBtn}>
                  <span>Revise memorised Quran</span>
                </Link>
                <Link href="/exam" className={s.secondaryBtn}>
                  <span>Practice</span>
                </Link>
                {onToggleDailyPlanOptIn ? (
                  <button
                    type="button"
                    onClick={() => onToggleDailyPlanOptIn(true)}
                    className={s.secondaryBtn}
                  >
                    <span>Optional daily routine</span>
                  </button>
                ) : null}
              </div>
            </section>
          )}

          <section className={s.sectionPanel} aria-label="Revision and practice actions">
            <div className={s.sectionHeader}>
              <span className={s.sectionEyebrow}>Revision &amp; Practice</span>
              <Link href="/progress" className={s.secondaryBtn}>
                <span>Full Progress</span>
                <ArrowRight size={14} />
              </Link>
            </div>
            <p className={s.mutedCopy}>
              {coverage.dueForRevision > 0
                ? `${coverage.dueForRevision} ${
                    coverage.dueForRevision === 1 ? "ayah is" : "ayahs are"
                  } scheduled for review today, or strengthen recall with a short mixed drill.`
                : "Your due queue is clear right now — start a short mixed recall drill or pick any Surah."}
            </p>
            <div className={s.controlRow}>
              <Link href="/revision" className={coverage.dueForRevision > 0 ? s.primaryBtn : s.secondaryBtn}>
                <span>
                  {coverage.dueForRevision > 0
                    ? `Start Revision (${coverage.dueForRevision})`
                    : "Open Revision"}
                </span>
              </Link>
              <Link href="/exam" className={s.secondaryBtn}>
                <span>Start Practice</span>
              </Link>
            </div>
          </section>
        </div>

        <div className={s.columnStack}>
          <TodayOasisPreview oasisState={oasisState} theme={theme} />

          <DailyActivitySummary
            oasisState={oasisState}
            showPlanMetric={dailyPlanOptIn}
            planCompletedCount={planCompletedCount}
            planTotalCount={plan.items.length}
          />

          {circlesSummary.length > 0 ? (
            <section className={s.sectionPanel} aria-label="Circles commitments">
              <div className={s.sectionHeader}>
                <span className={s.sectionEyebrow}>Your Circles</span>
                <Link href="/circles" className={s.secondaryBtn}>
                  <span>All Circles</span>
                  <ArrowRight size={14} />
                </Link>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {circlesSummary.slice(0, 3).map((item) => (
                  <div
                    key={item.circleId}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                      flexWrap: "wrap",
                      paddingTop: 8,
                      borderTop: "1px solid var(--border-subtle)",
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 500, color: "var(--text-primary)", fontSize: "0.9rem" }}>
                        {item.circleName}
                      </div>
                      <div className={s.metricLabel}>
                        {item.circleType === "khatam"
                          ? item.myNextAssignedJuz !== null
                            ? `Assigned: Juz ${item.myNextAssignedJuz} · ${item.khatamCompletedCount}/30 round done`
                            : `${item.khatamCompletedCount}/30 Juz completed in round`
                          : item.goalLabel}
                      </div>
                    </div>

                    {item.circleType === "khatam" &&
                    item.myNextAssignedJuz !== null &&
                    item.myAssignedStartChapterId !== null ? (
                      <button
                        type="button"
                        className={s.secondaryBtn}
                        onClick={() => onResumeStudio(item.myAssignedStartChapterId!, 1)}
                      >
                        <span>Open Juz {item.myNextAssignedJuz}</span>
                        <ArrowRight size={13} />
                      </button>
                    ) : (
                      <Link
                        href={`/circles/${encodeURIComponent(item.circleId)}`}
                        className={s.secondaryBtn}
                      >
                        <span>Open</span>
                        <ArrowRight size={13} />
                      </Link>
                    )}
                  </div>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}

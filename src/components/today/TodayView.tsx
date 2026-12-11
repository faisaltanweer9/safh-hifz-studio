"use client";

import Link from "next/link";
import React, { useMemo } from "react";
import { ArrowRight } from "lucide-react";

import type { CircleTodayCommitment } from "@/lib/circles/types";
import type { VerseReviewRecord } from "@/lib/hifz-engine";
import type { PracticeSkillSelection } from "@/lib/hifz-exam";
import type { OasisStateV3 } from "@/lib/oasis/types";
import type { DailyPlanState, LearnerProfileId, DailyDurationPreset } from "@/lib/progress/daily-plan";
import { classifyQuranCoverageTiers } from "@/lib/progress/progress-selectors";
import type { BootstrapSyncStatus } from "@/lib/types";
import DailyActivitySummary from "./DailyActivitySummary";
import DailyPlan from "./DailyPlan";
import OnboardingFlow from "./OnboardingFlow";
import ResumeLearning from "./ResumeLearning";
import s from "./Today.module.css";
import TodayGreeting from "./TodayGreeting";
import TodayOasisPreview from "./TodayOasisPreview";

interface TodayViewProps {
  oasisState: OasisStateV3;
  reviews: Record<string, VerseReviewRecord>;
  activeChapterId: number;
  lastStudied: { chapterId: number; nameSimple: string; verseNumber: number } | null;
  plan: DailyPlanState;
  circlesSummary?: CircleTodayCommitment[];
  theme: "dark" | "light";
  isLoggedIn: boolean;
  isAuthLoading?: boolean;
  syncStatus?: BootstrapSyncStatus | null;
  showOnboarding?: boolean;
  onCompleteOnboarding?: (config: {
    profile: LearnerProfileId;
    budgetMinutes: DailyDurationPreset;
    declareJuz: number | null;
  }) => void;
  onSkipOnboarding?: () => void;
  onChangeProfile: (next: LearnerProfileId) => void;
  onChangeBudget: (minutes: number) => void;
  onRegeneratePlan: () => void;
  onTogglePlanItem: (itemId: string, status: "completed" | "skipped" | "pending") => void;
  onMovePlanItem: (itemId: string, direction: "up" | "down") => void;
  onOpenPlanItem: (item: {
    targetRoute: "/" | "/hifz" | "/revision" | "/exam";
    targetChapterId: number;
    targetVerseNumber?: number;
    examSkill?: PracticeSkillSelection;
  }) => void;
  onResumeStudio: (chapterId: number, verseNumber?: number) => void;
}

export default function TodayView({
  oasisState,
  reviews,
  activeChapterId,
  lastStudied,
  plan,
  circlesSummary = [],
  theme,
  isLoggedIn,
  isAuthLoading = false,
  syncStatus = null,
  showOnboarding = false,
  onCompleteOnboarding,
  onSkipOnboarding,
  onChangeProfile,
  onChangeBudget,
  onRegeneratePlan,
  onTogglePlanItem,
  onMovePlanItem,
  onOpenPlanItem,
  onResumeStudio,
}: TodayViewProps) {
  const dateLabel = useMemo(() => {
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

  return (
    <div className={s.todayRoot}>
      <TodayGreeting
        dateLabel={dateLabel}
        isLoggedIn={isLoggedIn}
        isAuthLoading={isAuthLoading}
        syncStatus={syncStatus}
      />

      {showOnboarding && onCompleteOnboarding && onSkipOnboarding ? (
        <OnboardingFlow
          initialProfile={plan.profile}
          initialBudget={plan.budgetMinutes}
          onComplete={onCompleteOnboarding}
          onSkip={onSkipOnboarding}
        />
      ) : null}

      <div className={s.workspaceGrid}>
        <div className={s.columnStack}>
          <ResumeLearning
            lastStudied={lastStudied}
            activeChapterId={activeChapterId}
            hasAnyReviews={Object.keys(reviews).length > 0}
            dueReviewsCount={coverage.dueForRevision}
            masteredCount={coverage.retained}
            onResumeStudio={onResumeStudio}
          />

          <DailyPlan
            plan={plan}
            onChangeProfile={onChangeProfile}
            onChangeBudget={onChangeBudget}
            onRegenerate={onRegeneratePlan}
            onToggleItemStatus={onTogglePlanItem}
            onMoveItem={onMovePlanItem}
            onOpenPlanItem={onOpenPlanItem}
          />
        </div>

        <div className={s.columnStack}>
          <TodayOasisPreview oasisState={oasisState} theme={theme} />

          <DailyActivitySummary
            oasisState={oasisState}
            planCompletedCount={planCompletedCount}
            planTotalCount={plan.items.length}
          />

          <section className={s.sectionPanel} aria-label="Compact personal progress summary">
            <div className={s.sectionHeader}>
              <span className={s.sectionEyebrow}>Personal Progress</span>
              <Link href="/progress" className={s.secondaryBtn}>
                <span>Full Progress</span>
                <ArrowRight size={14} />
              </Link>
            </div>
            <div className={s.metricRow3}>
              <div className={s.metricMini}>
                <span className={s.metricValue}>
                  {coverage.studied + coverage.independentlyRecalled + coverage.retained}
                </span>
                <span className={s.metricLabel}>Ayahs Studied</span>
              </div>
              <div className={s.metricMini}>
                <span className={s.metricValue}>{coverage.retained}</span>
                <span className={s.metricLabel}>Retained</span>
              </div>
              <div className={s.metricMini}>
                <span className={s.metricValue}>{coverage.dueForRevision}</span>
                <span className={s.metricLabel}>Due Review</span>
              </div>
            </div>
          </section>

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

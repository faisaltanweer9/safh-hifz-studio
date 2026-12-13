"use client";

import React from "react";

import {
  selectActivityStreak,
  selectRemainingFreezes,
  selectTodayActivity,
} from "@/lib/oasis/selectors";
import type { OasisStateV3 } from "@/lib/oasis/types";
import s from "./Today.module.css";

interface DailyActivitySummaryProps {
  oasisState: OasisStateV3;
  showPlanMetric?: boolean;
  planCompletedCount?: number;
  planTotalCount?: number;
}

export default function DailyActivitySummary({
  oasisState,
  showPlanMetric = false,
  planCompletedCount = 0,
  planTotalCount = 0,
}: DailyActivitySummaryProps) {
  const todayActivity = selectTodayActivity(oasisState);
  const streak = selectActivityStreak(oasisState);
  const freezes = selectRemainingFreezes(oasisState);
  const listenMins = Math.floor(todayActivity.listeningSecondsToday / 60);
  const listenSecs = todayActivity.listeningSecondsToday % 60;

  return (
    <section className={s.sectionPanel} aria-label="Daily activity overview">
      <div className={s.sectionHeader}>
        <span className={s.sectionEyebrow}>Daily Activity</span>
        <span className={s.metricLabel}>
          {todayActivity.hadActiveActivityToday ? "Active today" : "Not started yet"}
        </span>
      </div>

      <div className={s.metricRow3}>
        <div className={s.metricMini}>
          <span className={s.metricValue}>{streak.current}d</span>
          <span className={s.metricLabel}>Day Streak</span>
        </div>
        <div className={s.metricMini}>
          <span className={s.metricValue}>{freezes.remaining}</span>
          <span className={s.metricLabel}>Rest Days Left</span>
        </div>
        {showPlanMetric ? (
          <div className={s.metricMini}>
            <span className={s.metricValue}>
              {planCompletedCount}/{planTotalCount}
            </span>
            <span className={s.metricLabel}>Daily Tasks</span>
          </div>
        ) : (
          <div className={s.metricMini}>
            <span className={s.metricValue}>{todayActivity.distinctAyahsStudiedCount}</span>
            <span className={s.metricLabel}>Verses Today</span>
          </div>
        )}
      </div>

      <p className={s.mutedCopy} style={{ fontSize: "0.82rem" }}>
        {todayActivity.distinctAyahsStudiedCount} verses studied · {listenMins}m {listenSecs}s
        listened · {todayActivity.dhikrTapsToday} Dhikr taps. Rest days protect your streak if
        you take a break.
      </p>
    </section>
  );
}

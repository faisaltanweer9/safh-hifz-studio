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
  planCompletedCount: number;
  planTotalCount: number;
}

export default function DailyActivitySummary({
  oasisState,
  planCompletedCount,
  planTotalCount,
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
          {todayActivity.hadActiveActivityToday ? "Qualified today" : "No activity logged yet"}
        </span>
      </div>

      <div className={s.metricRow3}>
        <div className={s.metricMini}>
          <span className={s.metricValue}>{streak.current}d</span>
          <span className={s.metricLabel}>Activity Streak</span>
        </div>
        <div className={s.metricMini}>
          <span className={s.metricValue}>{freezes.remaining}</span>
          <span className={s.metricLabel}>Freezes Left</span>
        </div>
        <div className={s.metricMini}>
          <span className={s.metricValue}>
            {planCompletedCount}/{planTotalCount}
          </span>
          <span className={s.metricLabel}>Plan Done</span>
        </div>
      </div>

      <p className={s.mutedCopy} style={{ fontSize: "0.82rem" }}>
        Today: {todayActivity.distinctAyahsStudiedCount} ayahs studied · {listenMins}m{" "}
        {listenSecs}s listening · {todayActivity.dhikrTapsToday} Dhikr taps ·{" "}
        {todayActivity.entries.length} qualifying sessions &amp; checks.
      </p>
    </section>
  );
}

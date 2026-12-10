"use client";

import React, { useMemo, useState } from "react";

import type { OasisStateV3 } from "@/lib/oasis/types";
import {
  aggregateLearningActivity,
  type ActivityRangeKey,
} from "@/lib/progress/activity-aggregation";
import p from "./Progress.module.css";

interface LearningActivityChartProps {
  oasisState: OasisStateV3;
  activityLog: Record<string, number>;
}

export default function LearningActivityChart({
  oasisState,
  activityLog,
}: LearningActivityChartProps) {
  const [range, setRange] = useState<ActivityRangeKey>("7d");
  const aggregated = useMemo(
    () => aggregateLearningActivity(oasisState, activityLog, range),
    [oasisState, activityLog, range],
  );

  const maxCount = Math.max(1, ...aggregated.buckets.map((b) => b.eventsCount));
  const barWidth = Math.max(12, Math.floor(540 / Math.max(1, aggregated.buckets.length)) - 6);

  return (
    <section className={p.panel} aria-label="Learning activity chart">
      <div className={p.panelHeader}>
        <div>
          <h2 className={p.panelTitle}>Learning Activity</h2>
          <p className={p.statNote}>
            Genuine recorded events ({aggregated.totalEvents} total · {aggregated.activeDaysCount}{" "}
            active days in window
            {aggregated.recordedListeningMinutes !== null
              ? ` · ${aggregated.recordedListeningMinutes}m recorded listening`
              : ""}
            )
          </p>
        </div>

        <div className={p.rangeGroup} role="group" aria-label="Activity date range">
          {(
            [
              { id: "7d", label: "7 Days" },
              { id: "30d", label: "30 Days" },
              { id: "all", label: "12 Weeks" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setRange(opt.id)}
              aria-pressed={range === opt.id}
              className={`${p.rangeBtn} ${range === opt.id ? p.rangeBtnActive : ""}`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {!aggregated.hasSufficientData ? (
        <p className={p.subCopy}>
          No recorded sessions in this window yet. Complete a listening ayah, Hadith reading,
          Memory Lab session, or Hifz review to build genuine daily activity history.
        </p>
      ) : (
        <div className={p.chartBox}>
          <svg
            viewBox="0 0 600 165"
            className={p.chartSvg}
            role="img"
            aria-label={`Bar chart showing ${aggregated.totalEvents} recorded learning activities across ${aggregated.buckets.length} intervals`}
          >
            <line
              x1="28"
              y1="130"
              x2="588"
              y2="130"
              stroke="var(--border-subtle)"
              strokeWidth="1"
            />
            {aggregated.buckets.map((bucket, idx) => {
              const slotW = 556 / aggregated.buckets.length;
              const x = 32 + idx * slotW + Math.max(0, (slotW - barWidth) / 2);
              const barH =
                bucket.eventsCount > 0
                  ? Math.max(8, Math.round((bucket.eventsCount / maxCount) * 102))
                  : bucket.frozen
                    ? 6
                    : 2;
              const y = 130 - barH;
              const fill =
                bucket.eventsCount > 0
                  ? "var(--accent-primary)"
                  : bucket.frozen
                    ? "var(--status-review)"
                    : "var(--bg-elevated)";
              const showLabel =
                aggregated.buckets.length <= 12 || idx % 5 === 0 || idx === aggregated.buckets.length - 1;
              return (
                <g key={bucket.key}>
                  <title>
                    {bucket.label}: {bucket.eventsCount} activities
                    {bucket.frozen ? " (Freeze protected)" : ""}
                  </title>
                  <rect x={x} y={y} width={barWidth} height={barH} rx={3} fill={fill} />
                  {showLabel ? (
                    <text
                      x={x + barWidth / 2}
                      y={150}
                      textAnchor="middle"
                      fontSize="10"
                      fill="var(--text-muted)"
                    >
                      {bucket.label}
                    </text>
                  ) : null}
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </section>
  );
}

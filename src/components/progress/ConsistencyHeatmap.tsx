"use client";

import React, { useMemo } from "react";

import type { OasisStateV3 } from "@/lib/oasis/types";
import { buildConsistencyHeatmap } from "@/lib/progress/activity-aggregation";
import p from "./Progress.module.css";

interface ConsistencyHeatmapProps {
  oasisState: OasisStateV3;
  activityLog: Record<string, number>;
}

export default function ConsistencyHeatmap({
  oasisState,
  activityLog,
}: ConsistencyHeatmapProps) {
  const cells = useMemo(
    () => buildConsistencyHeatmap(oasisState, activityLog),
    [oasisState, activityLog],
  );

  const weeks = useMemo(() => {
    const out = [];
    for (let w = 0; w < 12; w += 1) {
      out.push(cells.slice(w * 7, w * 7 + 7));
    }
    return out;
  }, [cells]);

  const activeDaysCount = cells.filter((c) => c.eventsCount > 0).length;
  const frozenDaysCount = cells.filter((c) => c.frozen).length;

  return (
    <section className={p.panel} aria-label="84-day consistency heatmap">
      <div className={p.panelHeader}>
        <div>
          <h2 className={p.panelTitle}>84-Day Consistency</h2>
          <p className={p.statNote}>
            {activeDaysCount} active learning days · {frozenDaysCount} freeze-protected days · Current
            streak {oasisState.activityStreak.current}d (Best {oasisState.activityStreak.longest}d) ·{" "}
            {oasisState.activityStreak.freezesRemaining} freezes remaining
          </p>
        </div>
      </div>

      <div className={p.heatmapDatesHeader}>
        <span>{cells[0]?.label ?? "84 days ago"}</span>
        <span>{cells[cells.length - 1]?.label ?? "Today"}</span>
      </div>

      <div className={p.heatmapGrid} role="region" aria-label="Twelve-week daily heatmap">
        {weeks.map((week, wIdx) => (
          <div key={wIdx} className={p.heatmapWeekCol}>
            {week.map((cell) => {
              const cls = cell.frozen
                ? p.heatFrozen
                : cell.level === 4
                  ? p.heatL4
                  : cell.level === 3
                    ? p.heatL3
                    : cell.level === 2
                      ? p.heatL2
                      : cell.level === 1
                        ? p.heatL1
                        : "";
              const mark = cell.frozen ? "F" : cell.eventsCount > 0 ? cell.eventsCount : "";
              return (
                <div
                  key={cell.dateKey}
                  title={`${cell.label}: ${
                    cell.frozen
                      ? "Freeze protected (no fabricated activity)"
                      : `${cell.eventsCount} recorded actions`
                  }`}
                  className={`${p.heatCell} ${cls}`}
                  aria-label={`${cell.label}, ${
                    cell.frozen ? "streak freeze protected" : `${cell.eventsCount} activities`
                  }`}
                >
                  {mark}
                </div>
              );
            })}
          </div>
        ))}
      </div>

      <div className={p.legendRow}>
        <span className={p.legendItem}>
          <span className={p.legendSwatch} /> No activity
        </span>
        <span className={p.legendItem}>
          <span className={`${p.legendSwatch} ${p.heatL2}`}>1+</span> Active day (shows count)
        </span>
        <span className={p.legendItem}>
          <span className={`${p.legendSwatch} ${p.heatFrozen}`}>F</span> Frozen day (protected, no tree minted)
        </span>
      </div>
    </section>
  );
}

"use client";

import React, { useMemo, useState } from "react";
import { Copy, Download, Eye, ShieldCheck } from "lucide-react";

import { renderMilestonePosterPng } from "@/lib/milestone-poster";
import {
  formatOasisCalendarDate,
  GROWTH_CHAPTERS,
  GROWTH_STAGES,
} from "@/lib/oasis/catalog";
import { selectDailyCompletionHistory } from "@/lib/oasis/selectors";
import type { OasisStateV3 } from "@/lib/oasis/types";
import styles from "./OasisView.module.css";

interface GrowthJourneyPanelProps {
  state: OasisStateV3;
  masteredAyahs: number;
  activeSurahTitle: string;
  circleJuzCompleted: number;
  onNotice?: (message: string) => void;
}

interface CalendarCellModel {
  dateKey: string;
  dayNum: string;
  weekdayIndex: number; // 0 = Sun .. 6 = Sat
}

const WEEKDAY_HEADERS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

function buildCalendarWindow(todayKey: string): {
  monthRangeLabel: string;
  leadingEmptyCount: number;
  days: CalendarCellModel[];
} {
  const [y, m, d] = todayKey.split("-").map(Number);
  const anchor = new Date(y, (m || 1) - 1, d || 1);
  const days: CalendarCellModel[] = [];

  for (let offset = 34; offset >= 0; offset -= 1) {
    const dt = new Date(anchor);
    dt.setDate(anchor.getDate() - offset);
    const yr = dt.getFullYear();
    const mo = String(dt.getMonth() + 1).padStart(2, "0");
    const da = String(dt.getDate()).padStart(2, "0");
    days.push({
      dateKey: `${yr}-${mo}-${da}`,
      dayNum: String(dt.getDate()),
      weekdayIndex: dt.getDay(),
    });
  }

  const firstDate = new Date(y, (m || 1) - 1, (d || 1) - 34);
  const firstMonth = firstDate.toLocaleDateString("en-US", { month: "short", year: "numeric" });
  const endMonth = anchor.toLocaleDateString("en-US", { month: "short", year: "numeric" });

  return {
    monthRangeLabel: firstMonth === endMonth ? endMonth : `${firstMonth} – ${endMonth}`,
    leadingEmptyCount: days[0]?.weekdayIndex ?? 0,
    days,
  };
}

export default function GrowthJourneyPanel({
  state,
  masteredAyahs,
  activeSurahTitle,
  circleJuzCompleted,
  onNotice,
}: GrowthJourneyPanelProps) {
  const [posterBusy, setPosterBusy] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const history = useMemo(() => selectDailyCompletionHistory(state), [state]);
  const totalTrees = history.totalCompletedTrees;
  const legacyCount = history.legacyTreesCount;

  const completedDates = useMemo(() => {
    const set = new Set<string>(history.completedDates);
    if (state.today.completed) set.add(state.today.date);
    return set;
  }, [history.completedDates, state.today]);

  const activeLedgerDates = useMemo(() => {
    const set = new Set<string>();
    for (const entry of state.activityLedger) {
      set.add(entry.localDate);
    }
    if (state.today.drops > 0 || state.today.listeningSecondsToday > 0) {
      set.add(state.today.date);
    }
    if (state.dhikr.todayDate === state.today.date && state.dhikr.todayCount > 0) {
      set.add(state.today.date);
    }
    for (const entry of state.dhikr.history) {
      if (entry.count > 0) set.add(entry.date);
    }
    return set;
  }, [state.activityLedger, state.today, state.dhikr]);

  const frozenDates = useMemo(() => new Set<string>(history.frozenDates), [history.frozenDates]);
  const calendar = useMemo(() => buildCalendarWindow(state.today.date), [state.today.date]);

  const generatePosterBlob = async () => {
    setPosterBusy(true);
    try {
      // Never exposes private customName or privateIntention
      return await renderMilestonePosterPng({
        totalTrees,
        todayDrops: state.today.drops,
        todaySpeciesId: state.today.speciesId,
        todaySeed: state.today.variationSeed,
        todayCompleted: state.today.completed,
        treeStreakDays: state.activityStreak.current,
        masteredAyahs,
        activeSurahTitle,
        circleJuzCompleted,
      });
    } finally {
      setPosterBusy(false);
    }
  };

  const handleDownloadPoster = async () => {
    const blob = await generatePosterBlob();
    if (!blob) {
      onNotice?.("Unable to create milestone card in this browser.");
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `safh-oasis-${state.today.date}.png`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotice?.("Milestone card saved.");
  };

  const handlePreviewPoster = async () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
      return;
    }
    const blob = await generatePosterBlob();
    if (!blob) return;
    setPreviewUrl(URL.createObjectURL(blob));
  };

  const handleCopyCaption = async () => {
    const caption = `Safh Hifz Studio · ${totalTrees} Trees Grown · ${state.today.drops}/10 drops today · ${state.activityStreak.current}-day activity streak.`;
    try {
      await navigator.clipboard.writeText(caption);
      onNotice?.("Milestone summary copied.");
    } catch {
      onNotice?.("Copy unavailable in this browser.");
    }
  };

  return (
    <div className={styles.journeyWrap}>
      <section className={styles.journeySummaryThreeCol} aria-label="Consistency milestones">
        <div className={styles.journeyMetric}>
          <span className={styles.detailEyebrow}>Activity Streak</span>
          <span className={styles.journeyMetricValue}>{state.activityStreak.current}d</span>
          <span className={styles.detailNote}>Best: {state.activityStreak.longest}d</span>
        </div>

        <div className={styles.journeyMetric}>
          <span className={styles.detailEyebrow}>Completed Trees</span>
          <span className={styles.journeyMetricValue}>{totalTrees}</span>
          <span className={styles.detailNote}>
            {legacyCount > 0 ? `Includes ${legacyCount} from earlier grove` : "One day, one tree"}
          </span>
        </div>

        <div className={styles.journeyMetric}>
          <span className={styles.detailEyebrow}>Streak Freezes</span>
          <span className={styles.journeyMetricValue}>
            {state.activityStreak.freezesRemaining} left
          </span>
          <span className={styles.detailNote}>
            {frozenDates.size} protected {frozenDates.size === 1 ? "day" : "days"} used
          </span>
        </div>
      </section>

      <section className={styles.treeInspector} aria-label="35-day consistency calendar">
        <div className={styles.treeInspectorTop}>
          <div>
            <h2 className={styles.detailValue}>Growth Calendar · {calendar.monthRangeLabel}</h2>
            <p className={styles.detailNote}>
              Tracks completed daily trees, active study/remembrance days, and protected streak
              freeze days.
              {legacyCount > 0
                ? " Earlier grove trees are preserved without inventing past calendar dates."
                : ""}
            </p>
          </div>
        </div>

        <div className={styles.calendarWeekRow} aria-hidden="true">
          {WEEKDAY_HEADERS.map((wd) => (
            <span key={wd} className={styles.calendarWeekdayHeader}>
              {wd}
            </span>
          ))}
        </div>

        <div className={styles.calendarGrid} role="grid" aria-label="Last 35 days consistency grid">
          {Array.from({ length: calendar.leadingEmptyCount }).map((_, idx) => (
            <div key={`pad-${idx}`} className={styles.calendarCellEmpty} aria-hidden="true" />
          ))}

          {calendar.days.map(({ dateKey, dayNum }) => {
            const done = completedDates.has(dateKey);
            const frozen = !done && frozenDates.has(dateKey);
            const active = !done && !frozen && activeLedgerDates.has(dateKey);
            const isToday = dateKey === state.today.date;

            const statusLabel = done
              ? "Tree completed"
              : frozen
                ? "Protected by streak freeze"
                : active
                  ? "Activity logged"
                  : "No logged activity";

            return (
              <div
                key={dateKey}
                role="gridcell"
                title={`${formatOasisCalendarDate(dateKey)} — ${statusLabel}${isToday ? " (Today)" : ""}`}
                aria-label={`${formatOasisCalendarDate(dateKey)}: ${statusLabel}${isToday ? ", Today" : ""}`}
                className={`${styles.calendarCell} ${
                  done
                    ? styles.calendarCellCompleted
                    : frozen
                      ? styles.calendarCellFrozen
                      : active
                        ? styles.calendarCellActive
                        : ""
                } ${isToday ? styles.calendarCellToday : ""}`}
              >
                <span>{dayNum}</span>
                {frozen ? (
                  <ShieldCheck size={10} className={styles.calendarFrozenIcon} aria-hidden="true" />
                ) : active ? (
                  <span className={styles.calendarActiveDot} aria-hidden="true" />
                ) : null}
              </div>
            );
          })}
        </div>

        <div className={styles.calendarLegend} aria-label="Calendar key">
          <span className={styles.legendItem}>
            <span className={`${styles.legendSwatch} ${styles.calendarCellCompleted}`} />
            Tree Completed (10/10)
          </span>
          <span className={styles.legendItem}>
            <span className={`${styles.legendSwatch} ${styles.calendarCellActive}`} />
            Active Day
          </span>
          <span className={styles.legendItem}>
            <span className={`${styles.legendSwatch} ${styles.calendarCellFrozen}`} />
            Streak Freeze Used
          </span>
        </div>
      </section>

      <details className={styles.disclosureBox}>
        <summary className={styles.disclosureSummary}>
          <span>How Daily Growth Stages Work</span>
          <span className={styles.detailNote}>Seed to Fully Grown (0–10)</span>
        </summary>
        <div className={styles.disclosureBody}>
          <p className={styles.detailNote}>
            Each calendar day begins with one seed assigned a single botanical species. As you reach
            up to 10 drops through Quran study, revision, listening, or Dhikr, it unfolds cleanly
            across ten growth stages without changing species.
          </p>
          <div className={styles.chapterGrid}>
            {GROWTH_CHAPTERS.map((chapter) => (
              <div key={chapter.id} className={styles.speciesCard}>
                <span className={styles.detailEyebrow}>{chapter.rangeLabel}</span>
                <strong className={styles.detailValue}>{chapter.title}</strong>
                <span className={styles.detailNote}>
                  {GROWTH_STAGES.filter((s) => s.chapterId === chapter.id)
                    .map((s) => `${s.stage}. ${s.nameEn}`)
                    .join(" · ")}
                </span>
              </div>
            ))}
          </div>
        </div>
      </details>

      <section className={styles.treeInspector} aria-label="Shareable milestone card">
        <div className={styles.treeInspectorTop}>
          <div>
            <h2 className={styles.detailValue}>Shareable Milestone Card</h2>
            <p className={styles.detailNote}>
              Save or preview an image of your consistency milestone. Private intentions stay on
              this device and are never included.
            </p>
          </div>
        </div>

        <div className={styles.actionRow}>
          <button
            type="button"
            disabled={posterBusy}
            onClick={() => void handleDownloadPoster()}
            className={styles.primaryActionLink}
          >
            <Download size={15} strokeWidth={1.75} />
            <span>{posterBusy ? "Preparing..." : "Save Milestone Card"}</span>
          </button>
          <button
            type="button"
            disabled={posterBusy}
            onClick={() => void handlePreviewPoster()}
            className={styles.secondaryActionBtn}
          >
            <Eye size={15} strokeWidth={1.75} />
            <span>{previewUrl ? "Hide Preview" : "Preview Card"}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleCopyCaption()}
            className={styles.secondaryActionBtn}
          >
            <Copy size={15} strokeWidth={1.75} />
            <span>Copy Summary</span>
          </button>
        </div>

        {previewUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={previewUrl}
            alt="Generated Safh milestone summary card"
            className={styles.posterModalPreview}
          />
        ) : null}
      </section>
    </div>
  );
}

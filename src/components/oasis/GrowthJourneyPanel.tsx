"use client";

import React, { useMemo, useState } from "react";
import { Copy, Download, Eye, LineChart } from "lucide-react";

import { renderMilestonePosterPng } from "@/lib/milestone-poster";
import {
  formatOasisCalendarDate,
  GROWTH_CHAPTERS,
  GROWTH_STAGES,
  OASIS_SPECIES_CATALOG,
} from "@/lib/oasis/catalog";
import { selectDailyCompletionHistory } from "@/lib/oasis/selectors";
import type { OasisStateV3 } from "@/lib/oasis/types";
import styles from "./OasisView.module.css";

interface GrowthJourneyPanelProps {
  state: OasisStateV3;
  masteredAyahs: number;
  activeSurahTitle: string;
  circleJuzCompleted: number;
  onOpenQuranAnalytics?: () => void;
  onNotice?: (message: string) => void;
}

function buildLast35Days(todayKey: string): string[] {
  const [y, m, d] = todayKey.split("-").map(Number);
  const anchor = new Date(y, (m || 1) - 1, d || 1);
  const result: string[] = [];
  for (let offset = 34; offset >= 0; offset -= 1) {
    const dt = new Date(anchor);
    dt.setDate(anchor.getDate() - offset);
    const yr = dt.getFullYear();
    const mo = String(dt.getMonth() + 1).padStart(2, "0");
    const da = String(dt.getDate()).padStart(2, "0");
    result.push(`${yr}-${mo}-${da}`);
  }
  return result;
}

export default function GrowthJourneyPanel({
  state,
  masteredAyahs,
  activeSurahTitle,
  circleJuzCompleted,
  onOpenQuranAnalytics,
  onNotice,
}: GrowthJourneyPanelProps) {
  const [posterBusy, setPosterBusy] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const history = useMemo(() => selectDailyCompletionHistory(state), [state]);
  const totalTrees = history.totalCompletedTrees;
  const legacyCount = history.legacyTreesCount;

  const discoveredSpeciesIds = useMemo(() => {
    const set = new Set<string>();
    set.add(state.today.speciesId);
    for (const tree of state.completedTrees) {
      set.add(tree.speciesId);
    }
    return set;
  }, [state.today.speciesId, state.completedTrees]);

  const completedDates = useMemo(() => {
    const set = new Set<string>(history.completedDates);
    if (state.today.completed) set.add(state.today.date);
    return set;
  }, [history.completedDates, state.today]);

  const frozenDates = useMemo(() => new Set<string>(history.frozenDates), [history.frozenDates]);
  const calendarDays = useMemo(() => buildLast35Days(state.today.date), [state.today.date]);

  const generatePosterBlob = async () => {
    setPosterBusy(true);
    try {
      // Notice: never includes private customName or privateIntention on exported posters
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
      onNotice?.("Unable to render poster in this browser.");
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `safh-oasis-${state.today.date}.png`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotice?.("Botanical Milestone Poster saved.");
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
    const caption = `Safh Hifz Studio · ${totalTrees} Trees Grown · ${state.today.drops}/10 today · ${state.activityStreak.current}-day activity streak · ${masteredAyahs} ayahs mastered in ${activeSurahTitle}.`;
    try {
      await navigator.clipboard.writeText(caption);
      onNotice?.("Milestone summary copied.");
    } catch {
      onNotice?.("Copy unavailable in this browser.");
    }
  };

  return (
    <div className={styles.journeyWrap}>
      <section className={styles.journeySummaryGrid} aria-label="Sanctuary consistency metrics">
        <div className={styles.journeyMetric}>
          <span className={styles.detailEyebrow}>Completed Trees</span>
          <span className={styles.journeyMetricValue}>{totalTrees}</span>
          <span className={styles.detailNote}>
            {legacyCount > 0 ? `Includes ${legacyCount} migrated legacy` : "One day, one tree"}
          </span>
        </div>

        <div className={styles.journeyMetric}>
          <span className={styles.detailEyebrow}>Activity Streak</span>
          <span className={styles.journeyMetricValue}>{state.activityStreak.current}d</span>
          <span className={styles.detailNote}>
            Best: {state.activityStreak.longest}d · Independent of tree count
          </span>
        </div>

        <div className={styles.journeyMetric}>
          <span className={styles.detailEyebrow}>Streak Freezes</span>
          <span className={styles.journeyMetricValue}>
            {state.activityStreak.freezesRemaining} left
          </span>
          <span className={styles.detailNote}>
            {frozenDates.size} protected day{frozenDates.size === 1 ? "" : "s"} used
          </span>
        </div>

        <div className={styles.journeyMetric}>
          <span className={styles.detailEyebrow}>Species Discovered</span>
          <span className={styles.journeyMetricValue}>{discoveredSpeciesIds.size} / 15</span>
          <span className={styles.detailNote}>Botanical sanctuary catalog</span>
        </div>
      </section>

      <section className={styles.treeInspector} aria-label="35-day daily tree calendar">
        <div className={styles.treeInspectorTop}>
          <div>
            <h2 className={styles.detailValue}>Daily Tree &amp; Streak Calendar (Last 35 Days)</h2>
            <p className={styles.detailNote}>
              Green dates mark completed daily trees (10/10 drops); lavender dates mark protected
              streak-freeze days.
              {legacyCount > 0
                ? " Migrated legacy trees are preserved without inventing past dates."
                : ""}
            </p>
          </div>
          {onOpenQuranAnalytics ? (
            <button type="button" onClick={onOpenQuranAnalytics} className={styles.secondaryActionBtn}>
              <LineChart size={15} strokeWidth={1.75} />
              <span>Quran &amp; 30-Juz Heatmap</span>
            </button>
          ) : null}
        </div>

        <div className={styles.calendarGrid}>
          {calendarDays.map((dateKey) => {
            const done = completedDates.has(dateKey);
            const frozen = !done && frozenDates.has(dateKey);
            const isToday = dateKey === state.today.date;
            const dayNum = dateKey.slice(8);
            return (
              <div
                key={dateKey}
                title={`${formatOasisCalendarDate(dateKey)}${
                  done ? " — Tree Completed" : frozen ? " — Protected by Streak Freeze" : ""
                }`}
                className={`${styles.calendarCell} ${
                  done ? styles.calendarCellCompleted : frozen ? styles.calendarCellFrozen : ""
                } ${isToday ? styles.calendarCellToday : ""}`}
              >
                {dayNum}
              </div>
            );
          })}
        </div>
      </section>

      <section className={styles.treeInspector} aria-label="Botanical chapters and 11 growth stages">
        <h2 className={styles.detailValue}>Growth Chapters &amp; 11 Daily Stages</h2>
        <p className={styles.detailNote}>
          Each day&apos;s seed unfolds through ten botanical stages while remaining within its own
          species family.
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
      </section>

      <section className={styles.treeInspector} aria-label="Botanical milestone poster">
        <div className={styles.treeInspectorTop}>
          <div>
            <h2 className={styles.detailValue}>Botanical Milestone Poster (1080×1350)</h2>
            <p className={styles.detailNote}>
              Share your real sanctuary tree, growth stage, Hifz progress, and Khatam count (never
              includes private intentions).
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
            <Download size={16} strokeWidth={1.75} />
            <span>{posterBusy ? "Rendering..." : "Download Poster (PNG)"}</span>
          </button>
          <button
            type="button"
            disabled={posterBusy}
            onClick={() => void handlePreviewPoster()}
            className={styles.secondaryActionBtn}
          >
            <Eye size={16} strokeWidth={1.75} />
            <span>{previewUrl ? "Hide Preview" : "Preview Poster"}</span>
          </button>
          <button type="button" onClick={() => void handleCopyCaption()} className={styles.secondaryActionBtn}>
            <Copy size={16} strokeWidth={1.75} />
            <span>Copy Summary</span>
          </button>
        </div>

        {previewUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={previewUrl}
            alt="Generated Safh Oasis milestone poster"
            className={styles.posterModalPreview}
          />
        ) : null}
      </section>

      <section className={styles.treeInspector} aria-label="15 Botanical Species Catalog">
        <h2 className={styles.detailValue}>Botanical Species ({discoveredSpeciesIds.size} of 15)</h2>
        <div className={styles.speciesGrid}>
          {OASIS_SPECIES_CATALOG.map((species) => {
            const discovered = discoveredSpeciesIds.has(species.id);
            return (
              <div
                key={species.id}
                className={`${styles.speciesCard} ${discovered ? "" : styles.speciesCardLocked}`}
              >
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <strong className={styles.detailValue}>{species.nameEn}</strong>
                  <span lang="ar" dir="rtl" className={styles.detailNote}>
                    {species.nameAr}
                  </span>
                </div>
                <span className={styles.detailNote}>{species.reflectionEn}</span>
                <span className={styles.detailEyebrow}>{species.reference}</span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

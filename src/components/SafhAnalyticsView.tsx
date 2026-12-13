"use client";

import Image from "next/image";
import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock,
  Flame,
  Layers,
  Sparkles,
} from "lucide-react";

import styles from "@/components/starter-shell.module.css";
import {
  computeQuranAnalytics,
  type HeatLevel,
  QURAN_SURAH_META,
} from "@/lib/hifz-analytics";
import { type VerseReviewRecord } from "@/lib/hifz-engine";

interface SafhAnalyticsViewProps {
  reviews: Record<string, VerseReviewRecord>;
  activityLog: Record<string, number>;
  streakDays: number;
  activeChapterId: number;
  onOpenSurahInStudio: (chapterId: number) => void;
  stylesMap: typeof styles;
}

type SurahFilter = "all" | "started" | "due";
type MapScope = "juz" | "quran";

const HEAT_CLASS: Record<HeatLevel, string> = {
  0: "heatLevel0",
  1: "heatLevel1",
  2: "heatLevel2",
  3: "heatLevel3",
  4: "heatLevel4",
};

export default function SafhAnalyticsView({
  reviews,
  activityLog,
  streakDays,
  activeChapterId,
  onOpenSurahInStudio,
  stylesMap,
}: SafhAnalyticsViewProps) {
  const analytics = useMemo(
    () => computeQuranAnalytics(reviews, activityLog, streakDays),
    [reviews, activityLog, streakDays],
  );

  const [scope, setScope] = useState<MapScope>("juz");
  const [surahFilter, setSurahFilter] = useState<SurahFilter>("all");
  const [selectedSurahId, setSelectedSurahId] = useState<number>(activeChapterId || 67);
  const [selectedJuzNumber, setSelectedJuzNumber] = useState<number>(() => {
    const match = analytics.surahs[(activeChapterId || 67) - 1]?.juzNumbers[0];
    return match || 29;
  });

  const filteredSurahs = useMemo(() => {
    if (surahFilter === "started") {
      return analytics.surahs.filter((s) => s.touchedCount > 0);
    }
    if (surahFilter === "due") {
      return analytics.surahs.filter((s) => s.dueCount > 0);
    }
    return analytics.surahs;
  }, [analytics.surahs, surahFilter]);

  const selectedSurah =
    analytics.surahs[selectedSurahId - 1] ?? analytics.surahs[66];
  const selectedJuz =
    analytics.juzs[selectedJuzNumber - 1] ?? analytics.juzs[28];

  const weeks = useMemo(() => {
    const cols = [];
    for (let w = 0; w < 12; w++) {
      cols.push(analytics.dailyCells.slice(w * 7, w * 7 + 7));
    }
    return cols;
  }, [analytics.dailyCells]);

  const totalTouched = analytics.wholeQuran.touchedAyahs;
  const pctMasteredSeg =
    totalTouched > 0 ? Math.round((analytics.breakdown.mastered / totalTouched) * 100) : 0;
  const pctGoodSeg =
    totalTouched > 0 ? Math.round((analytics.breakdown.good / totalTouched) * 100) : 0;
  const pctWeakSeg =
    totalTouched > 0 ? Math.max(0, 100 - pctMasteredSeg - pctGoodSeg) : 0;

  return (
    <div className={stylesMap.studioStack}>
      {/* Hero Summary */}
      <section className={stylesMap.heroCard}>
        <div className={stylesMap.heroTopGrid}>
          <div className={stylesMap.heroTitleCol}>
            <div className={stylesMap.pageBrandHeader}>
              <Image
                unoptimized
                src="/safh-logo.png"
                alt="Safh logo"
                width={26}
                height={26}
                className={stylesMap.pageBrandLogo}
              />
              <span className={stylesMap.eyebrowPill}>
                QURAN &amp; 30-JUZ HIFZ ANALYTICS
              </span>
            </div>
            <h1 className={stylesMap.heroTitle}>
              {analytics.wholeQuran.masteredAyahs} / 6,236 Ayahs Known
            </h1>
            <p className={stylesMap.heroSubtitle}>
              Live retention map across all 114 Surahs and 30 Juz. Tap any
              Surah or Juz square to inspect weak spots, due ayahs, and jump
              straight into study.
            </p>
          </div>

          <div className={stylesMap.heroMetricGrid}>
            <div className={stylesMap.metricTile}>
              <span className={stylesMap.metricLabel}>QURAN MASTERY</span>
              <strong className={stylesMap.metricValue}>
                {analytics.wholeQuran.masteryPercent}%
              </strong>
              <span className={stylesMap.muted} style={{ fontSize: "0.75rem" }}>
                {analytics.wholeQuran.touchedAyahs} ayahs active
              </span>
            </div>
            <div className={stylesMap.metricTile}>
              <span className={stylesMap.metricLabel}>DUE REVIEW</span>
              <strong className={stylesMap.metricValue}>
                {analytics.wholeQuran.dueAyahs}
              </strong>
              <span className={stylesMap.muted} style={{ fontSize: "0.75rem" }}>
                {analytics.wholeQuran.weakAyahs} weak (&lt;50%)
              </span>
            </div>
            <div className={stylesMap.metricTile}>
              <span className={stylesMap.metricLabel}>COMPLETED</span>
              <strong className={stylesMap.metricValue}>
                {analytics.wholeQuran.completedSurahs}S ·{" "}
                {analytics.wholeQuran.completedJuz}J
              </strong>
              <span className={stylesMap.muted} style={{ fontSize: "0.75rem" }}>
                of 114 Surahs · 30 Juz
              </span>
            </div>
          </div>
        </div>

        {/* Retention Strength Breakdown */}
        <div
          style={{
            marginTop: 14,
            display: "flex",
            flexDirection: "column",
            gap: 8,
          }}
        >
          <div className={stylesMap.sectionHeaderRow} style={{ marginBottom: 0 }}>
            <span className={stylesMap.controlLabel}>
              <BarChart3
                size={13}
                style={{ verticalAlign: "text-bottom", marginRight: 5 }}
              />
              RETENTION DISTRIBUTION ({analytics.wholeQuran.avgMasteryScore}% AVG
              STRENGTH · {analytics.wholeQuran.maxIntervalDays}D BEST INTERVAL)
            </span>
            <div className={stylesMap.inlineBadgeGroup} style={{ padding: "3px 5px", gap: 3 }}>
              <button
                type="button"
                className={
                  scope === "juz" ? stylesMap.tinyPillActive : stylesMap.tinyPill
                }
                onClick={() => setScope("juz")}
              >
                30 Juz
              </button>
              <button
                type="button"
                className={
                  scope === "quran" ? stylesMap.tinyPillActive : stylesMap.tinyPill
                }
                onClick={() => setScope("quran")}
              >
                114 Surahs
              </button>
            </div>
          </div>

          <div className={stylesMap.retentionBar}>
            {analytics.wholeQuran.touchedAyahs > 0 ? (
              <>
                <div
                  className={stylesMap.retentionSeg}
                  style={{
                    width: `${pctMasteredSeg}%`,
                    background: "var(--accent-emerald)",
                  }}
                  title={`Mastered (>=80%): ${analytics.breakdown.mastered}`}
                />
                <div
                  className={stylesMap.retentionSeg}
                  style={{
                    width: `${pctGoodSeg}%`,
                    background: "rgba(16, 185, 129, 0.45)",
                  }}
                  title={`Growing (50-79%): ${analytics.breakdown.good}`}
                />
                <div
                  className={stylesMap.retentionSeg}
                  style={{
                    width: `${pctWeakSeg}%`,
                    background: "var(--accent-gold)",
                  }}
                  title={`Needs Review (<50%): ${analytics.breakdown.weak}`}
                />
              </>
            ) : null}
          </div>

          <div className={stylesMap.posterActions} style={{ justifyContent: "space-between" }}>
            <span className={stylesMap.muted} style={{ fontSize: "0.78rem" }}>
              <CheckCircle2
                size={12}
                style={{ verticalAlign: "text-bottom", marginRight: 4, color: "var(--accent-emerald)" }}
              />
              {analytics.breakdown.mastered} Mastered (≥80%) ·{" "}
              {analytics.breakdown.good} Growing (50–79%) ·{" "}
              {analytics.breakdown.weak} Needs Care (&lt;50%)
            </span>
            <div className={stylesMap.heatLegend}>
              <span>Less</span>
              {([0, 1, 2, 3, 4] as HeatLevel[]).map((lvl) => (
                <span
                  key={lvl}
                  className={`${stylesMap.legendSwatch} ${stylesMap[HEAT_CLASS[lvl]]}`}
                />
              ))}
              <span>Mastered</span>
            </div>
          </div>
        </div>
      </section>

      {/* Whole Quran 114-Surah Heatmap */}
      {scope === "quran" && (
        <section
          className={stylesMap.controlDeck}
          style={{ display: "flex", flexDirection: "column", gap: 12 }}
        >
          <div className={stylesMap.sectionHeaderRow} style={{ marginBottom: 0 }}>
            <span className={stylesMap.controlLabel}>
              <BookOpen
                size={13}
                style={{ verticalAlign: "text-bottom", marginRight: 5 }}
              />
              WHOLE QURAN HEATMAP · 114 SURAHS ({analytics.wholeQuran.activeSurahs} ACTIVE)
            </span>
            <div className={stylesMap.inlineBadgeGroup} style={{ padding: "3px 5px", gap: 3 }}>
              {(
                [
                  { id: "all", label: "All 114" },
                  { id: "started", label: `Started (${analytics.wholeQuran.activeSurahs})` },
                  {
                    id: "due",
                    label: `Due (${analytics.surahs.filter((s) => s.dueCount > 0).length})`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  className={
                    surahFilter === tab.id
                      ? stylesMap.tinyPillActive
                      : stylesMap.tinyPill
                  }
                  onClick={() => setSurahFilter(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredSurahs.length === 0 ? (
            <div className={stylesMap.roomMemberCard}>
              <strong>No Surahs match this filter yet</strong>
              <p className={stylesMap.muted} style={{ fontSize: "0.84rem" }}>
                Grade ayahs in Hifz Studio (Again / Hard / Good / Mastered) to
                light up your Whole Quran Heatmap.
              </p>
            </div>
          ) : (
            <div className={stylesMap.surahHeatmapGrid}>
              {filteredSurahs.map((surah) => {
                const isSelected = surah.id === selectedSurah.id;
                return (
                  <button
                    key={surah.id}
                    type="button"
                    onClick={() => setSelectedSurahId(surah.id)}
                    className={`${stylesMap.surahHeatCell} ${
                      stylesMap[HEAT_CLASS[surah.heatLevel]]
                    } ${isSelected ? stylesMap.heatCellSelected : ""}`}
                    title={`${surah.id}. ${surah.nameSimple}: ${surah.masteredCount}/${surah.versesCount} mastered (${surah.dueCount} due)`}
                  >
                    {surah.dueCount > 0 && (
                      <span
                        className={stylesMap.dueDot}
                        title={`${surah.dueCount} due for review`}
                      />
                    )}
                    <span>{surah.id}</span>
                    <span style={{ fontSize: "0.62rem", opacity: 0.78 }}>
                      {surah.touchedCount > 0 ? `${surah.coveragePercent}%` : "·"}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Selected Surah Inspector */}
          <div className={stylesMap.roomMemberCard}>
            <div className={stylesMap.sectionHeaderRow} style={{ marginBottom: 0 }}>
              <div>
                <strong>
                  Surah {selectedSurah.id} · {selectedSurah.nameSimple}
                </strong>
                <div className={stylesMap.muted} style={{ fontSize: "0.82rem", marginTop: 2 }}>
                  {selectedSurah.masteredCount} mastered / {selectedSurah.versesCount}{" "}
                  ayahs ({selectedSurah.coveragePercent}%) ·{" "}
                  {selectedSurah.learningCount} learning · {selectedSurah.dueCount}{" "}
                  due · Avg retention {selectedSurah.avgMastery}% · Juz{" "}
                  {selectedSurah.juzNumbers.join(", ")}
                </div>
              </div>
              <button
                type="button"
                className={stylesMap.primaryCta}
                onClick={() => onOpenSurahInStudio(selectedSurah.id)}
              >
                <Sparkles size={14} /> Open Surah in Hifz Studio{" "}
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* 30-Juz Heatmap */}
      {scope === "juz" && (
        <section
          className={stylesMap.controlDeck}
          style={{ display: "flex", flexDirection: "column", gap: 12 }}
        >
          <div className={stylesMap.sectionHeaderRow} style={{ marginBottom: 0 }}>
            <span className={stylesMap.controlLabel}>
              <Layers
                size={13}
                style={{ verticalAlign: "text-bottom", marginRight: 5 }}
              />
              30-JUZ HEATMAP · JUZ-BY-JUZ RETENTION
            </span>
            <span className={stylesMap.metaTag}>
              Amber dot = due review inside Juz
            </span>
          </div>

          <div className={stylesMap.juzHeatmapGrid}>
            {analytics.juzs.map((juz) => {
              const isSelected = juz.juzNumber === selectedJuz.juzNumber;
              return (
                <button
                  key={juz.juzNumber}
                  type="button"
                  onClick={() => setSelectedJuzNumber(juz.juzNumber)}
                  className={`${stylesMap.juzHeatCell} ${
                    stylesMap[HEAT_CLASS[juz.heatLevel]]
                  } ${isSelected ? stylesMap.heatCellSelected : ""}`}
                >
                  {juz.dueCount > 0 && (
                    <span
                      className={stylesMap.dueDot}
                      title={`${juz.dueCount} ayahs due`}
                    />
                  )}
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <strong style={{ fontSize: "0.86rem" }}>
                      Juz / Parah {juz.juzNumber}
                    </strong>
                    <span style={{ fontSize: "0.75rem", fontWeight: 700 }}>
                      {juz.coveragePercent}%
                    </span>
                  </div>
                  <div className={stylesMap.muted} style={{ fontSize: "0.74rem" }}>
                    {juz.name}
                  </div>
                  <div className={stylesMap.muted} style={{ fontSize: "0.71rem" }}>
                    {juz.masteredCount}/{juz.totalAyahs} ayahs ·{" "}
                    {juz.startVerseKey}–{juz.endVerseKey}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Juz Inspector */}
          <div className={stylesMap.roomMemberCard}>
            <div className={stylesMap.sectionHeaderRow} style={{ marginBottom: 0 }}>
              <div>
                <strong>
                  Juz / Parah {selectedJuz.juzNumber} · {selectedJuz.name}
                </strong>
                <div className={stylesMap.muted} style={{ fontSize: "0.82rem", marginTop: 2 }}>
                  Range {selectedJuz.startVerseKey} to {selectedJuz.endVerseKey}{" "}
                  ({selectedJuz.totalAyahs} total ayahs) ·{" "}
                  {selectedJuz.masteredCount} mastered ·{" "}
                  {selectedJuz.learningCount} learning · {selectedJuz.dueCount}{" "}
                  due
                </div>
              </div>
              <button
                type="button"
                className={stylesMap.secondaryCta}
                onClick={() => onOpenSurahInStudio(selectedJuz.surahIds[0] ?? 1)}
              >
                Study Juz / Parah {selectedJuz.juzNumber} <ArrowRight size={14} />
              </button>
            </div>
            <div className={stylesMap.posterActions} style={{ marginTop: 4 }}>
              <span className={stylesMap.muted} style={{ fontSize: "0.76rem" }}>
                Surahs in Juz / Parah {selectedJuz.juzNumber}:
              </span>
              {selectedJuz.surahIds.slice(0, 10).map((sid) => {
                const sMeta = QURAN_SURAH_META[sid - 1];
                return (
                  <button
                    key={sid}
                    type="button"
                    className={stylesMap.tinyPill}
                    onClick={() => onOpenSurahInStudio(sid)}
                  >
                    {sid}. {sMeta?.nameSimple}
                  </button>
                );
              })}
              {selectedJuz.surahIds.length > 10 && (
                <span className={stylesMap.muted} style={{ fontSize: "0.75rem" }}>
                  +{selectedJuz.surahIds.length - 10} more
                </span>
              )}
            </div>
          </div>
        </section>
      )}

      {/* 12-Week Study Consistency Calendar Heatmap */}
      <section
        className={stylesMap.controlDeck}
        style={{ display: "flex", flexDirection: "column", gap: 10 }}
      >
        <div className={stylesMap.sectionHeaderRow} style={{ marginBottom: 0 }}>
          <span className={stylesMap.controlLabel}>
            <CalendarDays
              size={13}
              style={{ verticalAlign: "text-bottom", marginRight: 5 }}
            />
            12-WEEK DAILY CONSISTENCY HEATMAP
          </span>
          <span className={stylesMap.metaTag}>
            <Flame size={12} style={{ verticalAlign: "text-bottom", marginRight: 4 }} />
            {streakDays}-day streak ·{" "}
            <Clock size={12} style={{ verticalAlign: "text-bottom", marginLeft: 4, marginRight: 4 }} />
            84 days tracked
          </span>
        </div>

        <div className={stylesMap.activityCalendar}>
          {weeks.map((week, wIdx) => (
            <div key={wIdx} className={stylesMap.activityWeekCol}>
              {week.map((day) => (
                <div
                  key={day.dateKey}
                  className={`${stylesMap.activityDayCell} ${
                    stylesMap[HEAT_CLASS[day.level]]
                  }`}
                  title={`${day.label}: ${day.count} Hifz & Dhikr actions`}
                />
              ))}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

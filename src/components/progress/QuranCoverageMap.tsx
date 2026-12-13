"use client";

import React, { useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";

import type { QuranHifzAnalytics } from "@/lib/hifz-analytics";
import type { VerseReviewRecord } from "@/lib/hifz-engine";
import { getJuzVerseSegments } from "@/lib/progress/memorisation-inventory";
import type { QuranCoverageTiers } from "@/lib/progress/progress-selectors";
import p from "./Progress.module.css";
import SurahRoadmapCard from "./SurahRoadmapCard";

interface QuranCoverageMapProps {
  coverage: QuranCoverageTiers;
  analytics: QuranHifzAnalytics;
  reviews: Record<string, VerseReviewRecord>;
  activeChapterId: number;
  onOpenSurahInStudio: (chapterId: number, verseNumber?: number, juzNumber?: number) => void;
  onOpenSurahTest: (chapterId: number) => void;
}

export default function QuranCoverageMap({
  coverage,
  analytics,
  reviews,
  activeChapterId,
  onOpenSurahInStudio,
  onOpenSurahTest,
}: QuranCoverageMapProps) {
  const [scope, setScope] = useState<"juz" | "surahs">("juz");
  const [filter, setFilter] = useState<"all" | "started" | "due">("all");
  const [selectedSurahId, setSelectedSurahId] = useState<number>(activeChapterId || 67);
  const [hoveredSurahId, setHoveredSurahId] = useState<number | null>(null);
  const [selectedJuzNum, setSelectedJuzNum] = useState<number>(() => {
    const found = analytics.surahs[(activeChapterId || 67) - 1]?.juzNumbers[0];
    return found || 29;
  });
  const [hoveredJuzNum, setHoveredJuzNum] = useState<number | null>(null);
  const [nowMs] = useState(() => Date.now());

  const visibleSurahs =
    filter === "started"
      ? analytics.surahs.filter((s) => s.touchedCount > 0)
      : filter === "due"
        ? analytics.surahs.filter((s) => s.dueCount > 0)
        : analytics.surahs;

  const inspectedSurahId = hoveredSurahId ?? selectedSurahId;
  const inspectedJuzNum = hoveredJuzNum ?? selectedJuzNum;

  const selectedSurah = analytics.surahs[selectedSurahId - 1] ?? analytics.surahs[66]!;
  const inspectedSurah = analytics.surahs[inspectedSurahId - 1] ?? selectedSurah;
  const selectedJuz = analytics.juzs[selectedJuzNum - 1] ?? analytics.juzs[28]!;
  const inspectedJuz = analytics.juzs[inspectedJuzNum - 1] ?? selectedJuz;

  const findJuzContinuation = (juzNumber: number) => {
    const segments = getJuzVerseSegments(juzNumber);
    for (const seg of segments) {
      for (let v = seg.startVerse; v <= seg.endVerse; v += 1) {
        const rec = reviews[`${seg.chapterId}:${v}`];
        if (!rec || rec.masteryPercent < 80 || new Date(rec.dueAt).getTime() <= nowMs) {
          return { chapterId: seg.chapterId, verseNumber: v };
        }
      }
    }
    const first = segments[0];
    return { chapterId: first?.chapterId ?? 1, verseNumber: first?.startVerse ?? 1 };
  };

  const selectedSurahContinuation = useMemo(() => {
    for (let v = 1; v <= selectedSurah.versesCount; v += 1) {
      const rec = reviews[`${selectedSurah.id}:${v}`];
      if (!rec || rec.masteryPercent < 80 || new Date(rec.dueAt).getTime() <= nowMs) {
        return v;
      }
    }
    return 1;
  }, [selectedSurah.id, selectedSurah.versesCount, reviews, nowMs]);

  const handleSelectJuz = (juzNumber: number) => {
    setSelectedJuzNum(juzNumber);
    const cont = findJuzContinuation(juzNumber);
    setSelectedSurahId(cont.chapterId);
  };

  return (
    <section
      id="quran-coverage"
      className={p.panel}
      aria-label="Quran coverage map"
      style={{ scrollMarginTop: 72 }}
    >
      <div className={p.panelHeader}>
        <div>
          <h2 className={p.panelTitle}>Quran Coverage ({coverage.totalAyahs} Ayahs)</h2>
        </div>

        <div className={p.rangeGroup} role="group" aria-label="Coverage view scope">
          <button
            type="button"
            onClick={() => setScope("juz")}
            className={`${p.rangeBtn} ${scope === "juz" ? p.rangeBtnActive : ""}`}
          >
            30 Juz / Parah
          </button>
          <button
            type="button"
            onClick={() => setScope("surahs")}
            className={`${p.rangeBtn} ${scope === "surahs" ? p.rangeBtnActive : ""}`}
          >
            114 Surahs
          </button>
        </div>
      </div>

      <div className={p.tierGrid}>
        <div className={p.tierCard}>
          <span className={p.statEyebrow}>Not Started</span>
          <strong className={p.statValue} style={{ fontSize: "1.2rem" }}>
            {coverage.notStarted}
          </strong>
        </div>
        <div className={p.tierCard}>
          <span className={p.statEyebrow}>Studied / Assisted</span>
          <strong className={p.statValue} style={{ fontSize: "1.2rem" }}>
            {coverage.studied}
          </strong>
        </div>
        <div className={p.tierCard}>
          <span className={p.statEyebrow}>Indep. Recalled</span>
          <strong className={p.statValue} style={{ fontSize: "1.2rem" }}>
            {coverage.independentlyRecalled}
          </strong>
        </div>
        <div className={p.tierCard}>
          <span className={p.statEyebrow}>Retained</span>
          <strong className={p.statValue} style={{ fontSize: "1.2rem", color: "var(--status-success)" }}>
            {coverage.retained}
          </strong>
        </div>
        <div className={p.tierCard}>
          <span className={p.statEyebrow}>Due Revision</span>
          <strong className={p.statValue} style={{ fontSize: "1.2rem", color: "var(--status-review)" }}>
            {coverage.dueForRevision}
          </strong>
        </div>
      </div>

      {scope === "juz" ? (
        <>
          <div className={p.coverageGrid30}>
            {analytics.juzs.map((juz) => (
              <button
                key={juz.juzNumber}
                type="button"
                onMouseEnter={() => setHoveredJuzNum(juz.juzNumber)}
                onMouseLeave={() => setHoveredJuzNum(null)}
                onFocus={() => setHoveredJuzNum(juz.juzNumber)}
                onBlur={() => setHoveredJuzNum(null)}
                onClick={() => handleSelectJuz(juz.juzNumber)}
                className={`${p.mapSquare} ${
                  selectedJuzNum === juz.juzNumber ? p.mapSquareSelected : ""
                } ${
                  juz.heatLevel === 4
                    ? p.heatL4
                    : juz.heatLevel === 2 || juz.heatLevel === 3
                      ? p.heatL2
                      : juz.heatLevel === 1
                        ? p.heatL1
                        : ""
                }`}
              >
                <strong>Juz / Parah {juz.juzNumber}</strong>
                <span>{juz.touchedCount > 0 ? `${juz.coveragePercent}%` : "Not started"}</span>
              </button>
            ))}
          </div>
          <div className={p.heatmapInspectBar} aria-live="polite">
            <span className={p.statNote}>
              <strong>
                Juz / Parah {inspectedJuz.juzNumber} ({inspectedJuz.name})
              </strong>
              : {inspectedJuz.masteredCount} strong · {inspectedJuz.learningCount} active ·{" "}
              {inspectedJuz.dueCount} due · {inspectedJuz.coveragePercent}% of{" "}
              {inspectedJuz.totalAyahs} ayahs ({inspectedJuz.startVerseKey}–
              {inspectedJuz.endVerseKey})
            </span>
            <button
              type="button"
              onClick={() => {
                const cont = findJuzContinuation(selectedJuz.juzNumber);
                onOpenSurahInStudio(cont.chapterId, cont.verseNumber, selectedJuz.juzNumber);
              }}
              className={p.actionBtn}
            >
              <span>Continue Juz {selectedJuz.juzNumber}</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </>
      ) : (
        <>
          <div className={p.rangeGroup} style={{ alignSelf: "flex-start" }}>
            {(
              [
                { id: "all", label: "All 114" },
                { id: "started", label: "Started" },
                { id: "due", label: "Due Review" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                className={`${p.rangeBtn} ${filter === opt.id ? p.rangeBtnActive : ""}`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className={p.coverageGrid114}>
            {visibleSurahs.map((surah) => (
              <button
                key={surah.id}
                type="button"
                title={`${surah.id}. ${surah.nameSimple}: ${surah.coveragePercent}% strong`}
                onMouseEnter={() => setHoveredSurahId(surah.id)}
                onMouseLeave={() => setHoveredSurahId(null)}
                onFocus={() => setHoveredSurahId(surah.id)}
                onBlur={() => setHoveredSurahId(null)}
                onClick={() => setSelectedSurahId(surah.id)}
                className={`${p.mapSquare} ${
                  selectedSurahId === surah.id ? p.mapSquareSelected : ""
                } ${
                  surah.heatLevel === 4
                    ? p.heatL4
                    : surah.heatLevel === 2 || surah.heatLevel === 3
                      ? p.heatL2
                      : surah.heatLevel === 1
                        ? p.heatL1
                        : ""
                }`}
              >
                <strong>{surah.id}</strong>
                <span>{surah.touchedCount > 0 ? `${surah.coveragePercent}%` : "—"}</span>
              </button>
            ))}
          </div>

          <div className={p.heatmapInspectBar} aria-live="polite">
            <span className={p.statNote}>
              <strong>
                {inspectedSurah.id}. {inspectedSurah.nameSimple}
              </strong>
              : {inspectedSurah.masteredCount} strong · {inspectedSurah.learningCount} active ·{" "}
              {inspectedSurah.dueCount} due · {inspectedSurah.coveragePercent}% of{" "}
              {inspectedSurah.versesCount} ayahs
            </span>
            <button
              type="button"
              onClick={() => onOpenSurahInStudio(selectedSurah.id, selectedSurahContinuation)}
              className={p.actionBtn}
            >
              <span>
                Continue {selectedSurah.nameSimple} ({selectedSurah.id}:{selectedSurahContinuation})
              </span>
              <ArrowRight size={14} />
            </button>
          </div>
        </>
      )}

      <SurahRoadmapCard
        surah={selectedSurah}
        reviews={reviews}
        activeJuz={scope === "juz" ? selectedJuz : null}
        allSurahs={analytics.surahs}
        onSelectSurahId={(id) => setSelectedSurahId(id)}
        onOpenVerseInStudio={onOpenSurahInStudio}
        onOpenSurahTest={onOpenSurahTest}
      />
    </section>
  );
}

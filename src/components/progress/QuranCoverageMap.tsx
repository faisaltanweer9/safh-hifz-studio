"use client";

import React, { useState } from "react";
import { ArrowRight } from "lucide-react";

import type { QuranHifzAnalytics } from "@/lib/hifz-analytics";
import type { QuranCoverageTiers } from "@/lib/progress/progress-selectors";
import p from "./Progress.module.css";

interface QuranCoverageMapProps {
  coverage: QuranCoverageTiers;
  analytics: QuranHifzAnalytics;
  activeChapterId: number;
  onOpenSurahInStudio: (chapterId: number) => void;
}

export default function QuranCoverageMap({
  coverage,
  analytics,
  activeChapterId,
  onOpenSurahInStudio,
}: QuranCoverageMapProps) {
  const [scope, setScope] = useState<"juz" | "surahs">("juz");
  const [filter, setFilter] = useState<"all" | "started" | "due">("all");
  const [selectedSurahId, setSelectedSurahId] = useState<number>(activeChapterId || 67);
  const [selectedJuzNum, setSelectedJuzNum] = useState<number>(() => {
    const found = analytics.surahs[(activeChapterId || 67) - 1]?.juzNumbers[0];
    return found || 29;
  });

  const visibleSurahs =
    filter === "started"
      ? analytics.surahs.filter((s) => s.touchedCount > 0)
      : filter === "due"
        ? analytics.surahs.filter((s) => s.dueCount > 0)
        : analytics.surahs;

  const selectedSurah = analytics.surahs[selectedSurahId - 1] ?? analytics.surahs[66]!;
  const selectedJuz = analytics.juzs[selectedJuzNum - 1] ?? analytics.juzs[28]!;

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
          <p className={p.statNote}>
            Retained counts require &gt;=80% recall strength and spaced repetitions — reading,
            listening, and recognition drills do not mark ayahs retained.
          </p>
        </div>

        <div className={p.rangeGroup} role="group" aria-label="Coverage view scope">
          <button
            type="button"
            onClick={() => setScope("juz")}
            className={`${p.rangeBtn} ${scope === "juz" ? p.rangeBtnActive : ""}`}
          >
            30 Juz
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
                onClick={() => setSelectedJuzNum(juz.juzNumber)}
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
                <strong>Juz {juz.juzNumber}</strong>
                <span>{juz.touchedCount > 0 ? `${juz.coveragePercent}%` : "Not started"}</span>
              </button>
            ))}
          </div>
          <div className={p.panelHeader}>
            <span className={p.statNote}>
              Juz {selectedJuz.juzNumber} ({selectedJuz.name}): {selectedJuz.masteredCount} retained ·{" "}
              {selectedJuz.learningCount} active · {selectedJuz.dueCount} due ({selectedJuz.startVerseKey}–
              {selectedJuz.endVerseKey})
            </span>
            <button
              type="button"
              onClick={() => onOpenSurahInStudio(selectedJuz.surahIds[0] ?? 1)}
              className={p.actionBtn}
            >
              <span>Open in Hifz Studio</span>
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
                title={`${surah.id}. ${surah.nameSimple}: ${surah.coveragePercent}% retained`}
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

          <div className={p.panelHeader}>
            <span className={p.statNote}>
              {selectedSurah.id}. {selectedSurah.nameSimple}: {selectedSurah.masteredCount} retained ·{" "}
              {selectedSurah.learningCount} active · {selectedSurah.dueCount} due (of{" "}
              {selectedSurah.versesCount} ayahs)
            </span>
            <button
              type="button"
              onClick={() => onOpenSurahInStudio(selectedSurah.id)}
              className={p.actionBtn}
            >
              <span>Study {selectedSurah.nameSimple}</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </>
      )}
    </section>
  );
}

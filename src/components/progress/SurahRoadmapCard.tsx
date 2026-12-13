"use client";

import React, { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import {
  ArrowRight,
  BookOpen,
  Compass,
  GitBranch,
  GraduationCap,
  Hash,
  Info,
  Layers,
  Play,
  Sparkles,
} from "lucide-react";

import type { JuzAnalyticsItem, SurahAnalyticsItem } from "@/lib/hifz-analytics";
import type { ChapterSummary } from "@/lib/hifz-data";
import type { VerseReviewRecord } from "@/lib/hifz-engine";
import { getJuzVerseSegments } from "@/lib/progress/memorisation-inventory";
import p from "./Progress.module.css";

interface SurahRoadmapCardProps {
  surah: SurahAnalyticsItem;
  reviews: Record<string, VerseReviewRecord>;
  activeJuz?: JuzAnalyticsItem | null;
  allSurahs?: SurahAnalyticsItem[];
  onSelectSurahId?: (chapterId: number) => void;
  onOpenVerseInStudio: (chapterId: number, verseNumber: number, juzNumber?: number) => void;
  onOpenSurahTest: (chapterId: number) => void;
}

type AyahTileStatus = "mastered" | "due" | "next" | "learning" | "upcoming";

interface ChaptersResponse {
  chapters?: ChapterSummary[];
}

const fetcher = async (url: string): Promise<ChaptersResponse> => {
  const res = await fetch(url);
  if (!res.ok) throw new Error("Failed to fetch chapters");
  return res.json();
};

const CHUNK_SIZE = 50;

export default function SurahRoadmapCard({
  surah,
  reviews,
  activeJuz = null,
  allSurahs = [],
  onSelectSurahId,
  onOpenVerseInStudio,
  onOpenSurahTest,
}: SurahRoadmapCardProps) {
  const { data: chaptersData } = useSWR<ChaptersResponse>("/api/chapters", fetcher, {
    revalidateOnFocus: false,
    dedupingInterval: 600_000,
  });

  const chapterMeta = useMemo(
    () => chaptersData?.chapters?.find((c) => c.id === surah.id) ?? null,
    [chaptersData, surah.id],
  );

  const [nowMs] = useState(() => Date.now());

  const { tiles, nextContinuationVerse, memorizedCount, dueCount } = useMemo(() => {
    const out: Array<{
      verseNumber: number;
      verseKey: string;
      status: AyahTileStatus;
      record: VerseReviewRecord | null;
    }> = [];

    let firstDueVerse: number | null = null;
    let firstUnfinishedVerse: number | null = null;
    let mem = 0;
    let due = 0;

    for (let v = 1; v <= surah.versesCount; v += 1) {
      const vk = `${surah.id}:${v}`;
      const rec = reviews[vk] ?? null;
      const isMastered = Boolean(rec && rec.masteryPercent >= 80);
      const isDue = Boolean(rec && new Date(rec.dueAt).getTime() <= nowMs);

      if (isMastered) mem += 1;
      if (isDue) {
        due += 1;
        if (firstDueVerse === null) firstDueVerse = v;
      }
      if (!isMastered && firstUnfinishedVerse === null) {
        firstUnfinishedVerse = v;
      }

      let status: AyahTileStatus = "upcoming";
      if (isMastered) status = "mastered";
      else if (isDue) status = "due";
      else if (rec) status = "learning";

      out.push({ verseNumber: v, verseKey: vk, status, record: rec });
    }

    const continuation = firstDueVerse ?? firstUnfinishedVerse ?? 1;
    const targetTile = out[continuation - 1];
    if (targetTile && targetTile.status !== "mastered") {
      targetTile.status = "next";
    }

    return {
      tiles: out,
      nextContinuationVerse: continuation,
      memorizedCount: mem,
      dueCount: due,
    };
  }, [surah.id, surah.versesCount, reviews, nowMs]);

  const juzContinuation = useMemo(() => {
    if (!activeJuz) return null;
    const segments = getJuzVerseSegments(activeJuz.juzNumber);
    for (const seg of segments) {
      for (let v = seg.startVerse; v <= seg.endVerse; v += 1) {
        const rec = reviews[`${seg.chapterId}:${v}`];
        if (!rec || rec.masteryPercent < 80 || new Date(rec.dueAt).getTime() <= nowMs) {
          return { chapterId: seg.chapterId, verseNumber: v };
        }
      }
    }
    const firstSeg = segments[0];
    return {
      chapterId: firstSeg?.chapterId ?? surah.id,
      verseNumber: firstSeg?.startVerse ?? 1,
    };
  }, [activeJuz, reviews, nowMs, surah.id]);

  const chunks = useMemo(() => {
    if (surah.versesCount <= CHUNK_SIZE) return [];
    const items: Array<{ id: string; label: string; start: number; end: number }> = [];
    for (let start = 1; start <= surah.versesCount; start += CHUNK_SIZE) {
      const end = Math.min(surah.versesCount, start + CHUNK_SIZE - 1);
      const isLessonChunk =
        nextContinuationVerse >= start && nextContinuationVerse <= end;
      items.push({
        id: `${start}-${end}`,
        label: isLessonChunk ? `Lesson ${start}–${end}` : `${start}–${end}`,
        start,
        end,
      });
    }
    items.push({
      id: "all",
      label: `All (${surah.versesCount})`,
      start: 1,
      end: surah.versesCount,
    });
    return items;
  }, [surah.versesCount, nextContinuationVerse]);

  const defaultChunkId = useMemo(() => {
    if (chunks.length === 0) return "all";
    const found = chunks.find(
      (c) =>
        c.id !== "all" &&
        nextContinuationVerse >= c.start &&
        nextContinuationVerse <= c.end,
    );
    return found?.id ?? chunks[0]!.id;
  }, [chunks, nextContinuationVerse]);

  const [selectedChunkId, setSelectedChunkId] = useState<string>(defaultChunkId);
  const [hoveredVerse, setHoveredVerse] = useState<number | null>(null);

  useEffect(() => {
    setSelectedChunkId(defaultChunkId);
    setHoveredVerse(null);
  }, [surah.id, defaultChunkId]);

  const activeRange = useMemo(() => {
    if (chunks.length === 0 || selectedChunkId === "all") {
      return { start: 1, end: surah.versesCount };
    }
    const found = chunks.find((c) => c.id === selectedChunkId);
    return found ? { start: found.start, end: found.end } : { start: 1, end: surah.versesCount };
  }, [chunks, selectedChunkId, surah.versesCount]);

  const visibleTiles = useMemo(
    () =>
      tiles.filter(
        (t) => t.verseNumber >= activeRange.start && t.verseNumber <= activeRange.end,
      ),
    [tiles, activeRange],
  );

  const inspectedTile = useMemo(() => {
    const targetNum = hoveredVerse ?? nextContinuationVerse;
    return tiles[targetNum - 1] ?? tiles[0] ?? null;
  }, [hoveredVerse, nextContinuationVerse, tiles]);

  const pct =
    surah.versesCount > 0 ? Math.round((memorizedCount / surah.versesCount) * 100) : 0;

  const revelationLabel =
    chapterMeta?.revelationPlace === "madinah"
      ? "Medinan"
      : chapterMeta?.revelationPlace === "makkah"
        ? "Meccan"
        : "Quranic";

  const juzPositionLabel =
    surah.juzNumbers.length === 1
      ? `Juz ${surah.juzNumbers[0]}`
      : `Juz ${surah.juzNumbers[0]}–${surah.juzNumbers[surah.juzNumbers.length - 1]}`;

  const juzSurahsList = useMemo(() => {
    if (!activeJuz || allSurahs.length === 0) return [];
    return activeJuz.surahIds
      .map((id) => allSurahs[id - 1])
      .filter((item): item is SurahAnalyticsItem => Boolean(item));
  }, [activeJuz, allSurahs]);

  const describeTile = (tile: NonNullable<typeof inspectedTile>) => {
    if (tile.status === "mastered") {
      return `Strong (${tile.record?.masteryPercent ?? 80}% mastery · ${tile.record?.intervalDays ?? 1}d interval) · Tap to open Ayah ${surah.id}:${tile.verseNumber}`;
    }
    if (tile.status === "due") {
      return `Due for review (${tile.record?.masteryPercent ?? 0}% mastery) · Tap to review Ayah ${surah.id}:${tile.verseNumber}`;
    }
    if (tile.status === "next") {
      return surah.touchedCount === 0
        ? `Starting ayah · Tap to begin from ${surah.id}:${tile.verseNumber}`
        : `Next continuation ayah · Tap to resume at ${surah.id}:${tile.verseNumber}`;
    }
    if (tile.status === "learning") {
      return `Studied (${tile.record?.masteryPercent ?? 0}% strength) · Tap to practice ${surah.id}:${tile.verseNumber}`;
    }
    return `Upcoming · Tap to jump to Ayah ${surah.id}:${tile.verseNumber}`;
  };

  return (
    <div id="surah-roadmap" className={p.roadmapWrapper} aria-label={`Surah ${surah.nameSimple} roadmap`}>
      {activeJuz && juzSurahsList.length > 1 && onSelectSurahId ? (
        <div className={p.juzSurahSwitcher}>
          <div className={p.juzSwitcherHeader}>
            <span className={p.statEyebrow}>
              Juz / Parah {activeJuz.juzNumber} Surahs ({juzSurahsList.length})
            </span>
            {juzContinuation ? (
              <button
                type="button"
                onClick={() =>
                  onOpenVerseInStudio(
                    juzContinuation.chapterId,
                    juzContinuation.verseNumber,
                    activeJuz.juzNumber,
                  )
                }
                className={p.roadmapPrimaryBtn}
              >
                <Play size={14} />
                <span>
                  Continue Juz {activeJuz.juzNumber} ({juzContinuation.chapterId}:
                  {juzContinuation.verseNumber})
                </span>
              </button>
            ) : null}
          </div>
          <div className={p.juzSurahChipRow}>
            {juzSurahsList.map((js) => (
              <button
                key={js.id}
                type="button"
                onClick={() => onSelectSurahId(js.id)}
                className={`${p.juzSurahChip} ${js.id === surah.id ? p.juzSurahChipActive : ""}`}
              >
                <span>
                  {js.id}. {js.nameSimple}
                </span>
                {js.masteredCount > 0 ? (
                  <small>{js.masteredCount}/{js.versesCount}</small>
                ) : null}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {/* 1. Surah Header Card */}
      <div className={p.roadmapCard}>
        <div className={p.roadmapTitleRow}>
          <div className={p.roadmapTitleLeft}>
            <span className={p.roadmapIconBadge} aria-hidden="true">
              <GitBranch size={16} />
            </span>
            <div>
              <h3 className={p.roadmapSurahTitle}>Surah {surah.nameSimple}</h3>
              {chapterMeta?.translatedName ? (
                <span className={p.statNote}>{chapterMeta.translatedName}</span>
              ) : null}
            </div>
          </div>
          {chapterMeta?.nameArabic ? (
            <span className={p.roadmapArabicName} lang="ar" dir="rtl">
              {chapterMeta.nameArabic}
            </span>
          ) : null}
        </div>

        <div className={p.roadmapProgressMeta}>
          <span>
            {memorizedCount} / {surah.versesCount} Ayahs Strong
            {surah.touchedCount > memorizedCount ? ` · ${surah.touchedCount} touched` : ""}
            {dueCount > 0 ? ` · ${dueCount} due` : ""}
          </span>
          <strong className={p.roadmapPct}>{pct}%</strong>
        </div>
        <div className={p.roadmapProgressTrack} aria-hidden="true">
          <div className={p.roadmapProgressFill} style={{ width: `${pct}%` }} />
        </div>
      </div>

      {/* 2. Surah Roadmap Grid Card */}
      <div className={p.roadmapCard}>
        <div className={p.panelHeader}>
          <div>
            <h4 className={p.panelTitle}>Surah Roadmap Grid</h4>
            <p className={p.roadmapSubRange}>
              Ayahs {activeRange.start}–{activeRange.end}
            </p>
          </div>
          <span className={p.roadmapCountPill}>{visibleTiles.length} Ayahs</span>
        </div>

        <div className={p.roadmapLegendRow}>
          <span className={p.roadmapLegendItem}>
            <span className={`${p.roadmapDot} ${p.roadmapDotMastered}`} /> Strong / Memorised
          </span>
          <span className={p.roadmapLegendItem}>
            <span className={`${p.roadmapDot} ${p.roadmapDotDue}`} /> Due Today
          </span>
          <span className={p.roadmapLegendItem}>
            <span className={`${p.roadmapDot} ${p.roadmapDotNext}`} /> Next Lesson
          </span>
          <span className={p.roadmapLegendItem}>
            <span className={`${p.roadmapDot} ${p.roadmapDotLearning}`} /> Studied
          </span>
          <span className={p.roadmapLegendItem}>
            <span className={`${p.roadmapDot} ${p.roadmapDotUpcoming}`} /> Upcoming
          </span>
        </div>

        {chunks.length > 0 ? (
          <div className={p.roadmapChunkRow} role="tablist" aria-label="Ayah range groups">
            {chunks.map((chunk) => (
              <button
                key={chunk.id}
                type="button"
                role="tab"
                aria-selected={selectedChunkId === chunk.id}
                onClick={() => setSelectedChunkId(chunk.id)}
                className={`${p.roadmapChunkBtn} ${
                  selectedChunkId === chunk.id ? p.roadmapChunkBtnActive : ""
                }`}
              >
                {chunk.label}
              </button>
            ))}
          </div>
        ) : null}

        <div className={p.roadmapAyahGrid} role="region" aria-label="Interactive ayah roadmap tiles">
          {visibleTiles.map((tile) => {
            const stateClass =
              tile.status === "mastered"
                ? p.ayahTileMastered
                : tile.status === "due"
                  ? p.ayahTileDue
                  : tile.status === "next"
                    ? p.ayahTileNext
                    : tile.status === "learning"
                      ? p.ayahTileLearning
                      : p.ayahTileUpcoming;
            return (
              <button
                key={tile.verseNumber}
                type="button"
                onMouseEnter={() => setHoveredVerse(tile.verseNumber)}
                onMouseLeave={() => setHoveredVerse(null)}
                onFocus={() => setHoveredVerse(tile.verseNumber)}
                onBlur={() => setHoveredVerse(null)}
                onClick={() =>
                  onOpenVerseInStudio(
                    surah.id,
                    tile.verseNumber,
                    activeJuz?.juzNumber,
                  )
                }
                className={`${p.ayahTile} ${stateClass} ${
                  hoveredVerse === tile.verseNumber ? p.ayahTileActiveHover : ""
                }`}
                aria-label={`Surah ${surah.nameSimple} Ayah ${tile.verseNumber}: ${describeTile(tile)}`}
              >
                {tile.status === "next" ? (
                  <Play size={11} className={p.ayahTilePlayIcon} aria-hidden="true" />
                ) : null}
                <span>{tile.verseNumber}</span>
              </button>
            );
          })}
        </div>

        {inspectedTile ? (
          <div className={p.roadmapInspectBar} aria-live="polite">
            <span className={p.statNote}>
              <strong>
                Ayah {surah.id}:{inspectedTile.verseNumber}
              </strong>{" "}
              — {describeTile(inspectedTile)}
            </span>
          </div>
        ) : null}
      </div>

      {/* 3. Surah Details & Insights */}
      <div className={p.roadmapCard}>
        <div className={p.roadmapTitleLeft}>
          <span className={p.roadmapIconBadge} aria-hidden="true">
            <Info size={16} />
          </span>
          <h4 className={p.panelTitle}>Surah Details &amp; Insights</h4>
        </div>

        <div className={p.insightsGrid2x2}>
          <div className={p.insightMiniCard}>
            <span className={p.insightMiniIcon} aria-hidden="true">
              <Compass size={15} />
            </span>
            <div>
              <span className={p.insightMiniLabel}>Revelation</span>
              <strong className={p.insightMiniVal}>{revelationLabel}</strong>
            </div>
          </div>

          <div className={p.insightMiniCard}>
            <span className={p.insightMiniIcon} aria-hidden="true">
              <BookOpen size={15} />
            </span>
            <div>
              <span className={p.insightMiniLabel}>Total Verses</span>
              <strong className={p.insightMiniVal}>{surah.versesCount} Verses</strong>
            </div>
          </div>

          <div className={p.insightMiniCard}>
            <span className={p.insightMiniIcon} aria-hidden="true">
              <Hash size={15} />
            </span>
            <div>
              <span className={p.insightMiniLabel}>Surah Number</span>
              <strong className={p.insightMiniVal}>#{surah.id} in Quran</strong>
            </div>
          </div>

          <div className={p.insightMiniCard}>
            <span className={p.insightMiniIcon} aria-hidden="true">
              <Layers size={15} />
            </span>
            <div>
              <span className={p.insightMiniLabel}>Juz Position</span>
              <strong className={p.insightMiniVal}>{juzPositionLabel}</strong>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Surah Practice & Evaluation */}
      <div className={p.roadmapCard}>
        <div className={p.roadmapTitleLeft}>
          <span className={p.roadmapIconBadge} aria-hidden="true">
            <Sparkles size={16} />
          </span>
          <h4 className={p.panelTitle}>Surah Practice &amp; Evaluation</h4>
        </div>

        <div className={p.roadmapActionRow}>
          <button
            type="button"
            onClick={() =>
              onOpenVerseInStudio(
                surah.id,
                nextContinuationVerse,
                activeJuz?.juzNumber,
              )
            }
            className={p.roadmapPrimaryBtn}
          >
            <BookOpen size={16} />
            <span>
              {surah.touchedCount === 0
                ? `Start Lesson · Ayah ${nextContinuationVerse}`
                : `Continue Lesson · Ayah ${nextContinuationVerse}`}
            </span>
            <ArrowRight size={15} />
          </button>

          <button
            type="button"
            onClick={() => onOpenSurahTest(surah.id)}
            className={p.roadmapSecondaryBtn}
          >
            <GraduationCap size={16} />
            <span>Memory Test</span>
          </button>
        </div>
      </div>
    </div>
  );
}

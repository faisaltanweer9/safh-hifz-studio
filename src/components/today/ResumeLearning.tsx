"use client";

import React, { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import { ArrowRight, CheckCircle2, RotateCcw } from "lucide-react";

import { QURAN_SURAH_META } from "@/lib/hifz-analytics";
import s from "./Today.module.css";

const FALLBACK_ARABIC_NAMES: Record<number, string> = {
  1: "الفاتحة",
  2: "البقرة",
  18: "الكهف",
  36: "يس",
  55: "الرحمن",
  67: "الملك",
  78: "النبإ",
  112: "الإخلاص",
  113: "الفلق",
  114: "الناس",
};

const POPULAR_PRESETS = [
  { id: 1, label: "Al-Fatihah · 7" },
  { id: 67, label: "Al-Mulk · 30" },
  { id: 36, label: "Ya-Sin · 83" },
  { id: 78, label: "An-Naba · 40" },
];

const chaptersFetcher = async (url: string): Promise<{ chapters?: Array<{ id: number; nameArabic?: string }> }> => {
  const res = await fetch(url);
  if (!res.ok) return {};
  return res.json();
};

export interface UnfinishedSessionSummary {
  chapterId: number;
  chapterName: string;
  rangeStart: number;
  rangeEnd: number;
  stageLabel: string;
}

interface ResumeLearningProps {
  lastStudied: { chapterId: number; nameSimple: string; verseNumber: number } | null;
  unfinishedSession: UnfinishedSessionSummary | null;
  activeChapterId: number;
  hasAnyReviews: boolean;
  dueReviewsCount: number;
  masteredCount: number;
  allOptionalPlanCompleted?: boolean;
  onResumeStudio: (chapterId: number, verseNumber?: number) => void;
  onBeginRevision?: () => void;
  onReadChapter?: (chapterId: number) => void;
}

export default function ResumeLearning({
  lastStudied,
  unfinishedSession,
  activeChapterId,
  hasAnyReviews,
  dueReviewsCount,
  masteredCount,
  allOptionalPlanCompleted = false,
  onResumeStudio,
  onBeginRevision,
}: ResumeLearningProps) {
  const isReturningUser = Boolean(lastStudied || hasAnyReviews || unfinishedSession);
  const initialChapter = lastStudied?.chapterId ?? activeChapterId ?? 1;
  const [selectedStartSurah, setSelectedStartSurah] = useState<number>(initialChapter);
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    setSelectedStartSurah(lastStudied?.chapterId ?? activeChapterId ?? 1);
  }, [lastStudied?.chapterId, activeChapterId]);

  const selectedMeta =
    QURAN_SURAH_META[selectedStartSurah - 1] ?? QURAN_SURAH_META[0]!;

  const { data: chaptersData } = useSWR("/api/chapters", chaptersFetcher, {
    revalidateOnFocus: false,
    dedupingInterval: 600_000,
  });

  const arabicMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const [k, v] of Object.entries(FALLBACK_ARABIC_NAMES)) {
      map.set(Number(k), v);
    }
    for (const ch of chaptersData?.chapters ?? []) {
      if (ch.nameArabic) map.set(ch.id, ch.nameArabic);
    }
    return map;
  }, [chaptersData]);

  // Priority 1: Direct resume when a learner has a recent active range or ayah
  if (unfinishedSession) {
    const arabicTitle = arabicMap.get(unfinishedSession.chapterId) ?? "";
    return (
      <section className={s.heroLearnPanel} aria-label="Resume Hifz memorisation">
        <div className={s.sectionHeader}>
          <span className={s.heroEyebrow}>Continue Memorising</span>
          {arabicTitle ? (
            <span className={s.heroArabicBadge} lang="ar" dir="rtl">
              {arabicTitle}
            </span>
          ) : null}
        </div>

        <div className={s.resumeMetaRow}>
          <div>
            <h2 className={s.heroTitle}>
              {unfinishedSession.chapterName} · Ayahs {unfinishedSession.rangeStart}–
              {unfinishedSession.rangeEnd}
            </h2>
          </div>

          <button
            type="button"
            onClick={() =>
              onResumeStudio(unfinishedSession.chapterId, unfinishedSession.rangeStart)
            }
            className={s.heroCtaBtn}
          >
            <span>Resume Hifz</span>
            <ArrowRight size={16} strokeWidth={1.9} />
          </button>
        </div>

        <div className={s.controlRow}>
          <button
            type="button"
            onClick={() => setPickerOpen((prev) => !prev)}
            className={s.heroGhostBtn}
          >
            <span>{pickerOpen ? "Hide Surah list" : "Pick another Surah"}</span>
          </button>
        </div>

        {pickerOpen ? (
          <div className={s.controlRow}>
            <select
              aria-label="Choose another Surah"
              value={selectedStartSurah}
              onChange={(e) => setSelectedStartSurah(Number(e.target.value))}
              className={s.heroSelectInput}
            >
              {QURAN_SURAH_META.map((surah) => (
                <option key={surah.id} value={surah.id}>
                  {surah.id}. {surah.nameSimple} ({surah.versesCount} ayahs)
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onResumeStudio(selectedStartSurah, 1)}
              className={s.heroGhostBtn}
            >
              <span>Open Surah</span>
              <ArrowRight size={14} />
            </button>
          </div>
        ) : null}
      </section>
    );
  }

  // Priority 2: Explicit optional plan completed cleanly (never push "Continue" over finished day)
  if (allOptionalPlanCompleted) {
    const readCh = lastStudied?.chapterId ?? activeChapterId ?? 1;
    return (
      <section className={s.sectionPanel} aria-label="Today's learning complete">
        <div className={s.sectionHeader}>
          <span className={s.sectionEyebrow}>Today&apos;s Learning Complete</span>
          <CheckCircle2 size={16} style={{ color: "var(--status-success)" }} />
        </div>
        <h2 className={s.resumeSurahName}>Today&apos;s plan is complete.</h2>
        <div className={s.controlRow}>
          <button
            type="button"
            onClick={() => onResumeStudio(readCh, lastStudied?.verseNumber ?? 1)}
            className={s.secondaryBtn}
          >
            <span>Open Hifz</span>
            <ArrowRight size={14} />
          </button>
        </div>
      </section>
    );
  }

  // Priority 3: Helpful recommended revision when due ayahs are waiting
  if (isReturningUser && dueReviewsCount > 0 && onBeginRevision) {
    const fallbackCh = lastStudied?.chapterId ?? activeChapterId ?? 1;
    const fallbackVerse = lastStudied?.verseNumber ?? 1;
    return (
      <section className={s.sectionPanel} aria-label="Recommended next action">
        <div className={s.sectionHeader}>
          <span className={s.sectionEyebrow}>Recommended Next</span>
          <span className={s.mutedCopy} style={{ fontSize: "0.78rem" }}>
            {dueReviewsCount} due for gentle recall
          </span>
        </div>

        <div className={s.resumeMetaRow}>
          <div>
            <h2 className={s.resumeSurahName}>
              Revise {dueReviewsCount} memorised {dueReviewsCount === 1 ? "ayah" : "ayahs"}
            </h2>
          </div>

          <button type="button" onClick={onBeginRevision} className={s.primaryBtn}>
            <RotateCcw size={15} />
            <span>Begin revision</span>
          </button>
        </div>

        <div className={s.controlRow}>
          <button
            type="button"
            onClick={() => onResumeStudio(fallbackCh, fallbackVerse)}
            className={s.secondaryBtn}
          >
            <span>
              Continue {lastStudied?.nameSimple ?? `Surah ${fallbackCh}`}{" "}
              {lastStudied ? `${fallbackCh}:${fallbackVerse}` : ""}
            </span>
          </button>
        </div>
      </section>
    );
  }

  // Priority 4: Returning learner continuing from real last studied verse
  if (isReturningUser) {
    const targetChapterId = lastStudied?.chapterId ?? activeChapterId ?? 1;
    const surahName =
      lastStudied?.nameSimple ??
      QURAN_SURAH_META[targetChapterId - 1]?.nameSimple ??
      `Surah ${targetChapterId}`;
    const targetVerse = lastStudied?.verseNumber ?? 1;

    const arabicTitle = arabicMap.get(targetChapterId) ?? "";
    return (
      <section className={s.heroLearnPanel} aria-label="Continue learning">
        <div className={s.sectionHeader}>
          <div>
            <span className={s.heroEyebrow}>Next For You</span>
            <span className={s.heroSubtleCopy} style={{ display: "block", marginTop: 2 }}>
              {masteredCount} {masteredCount === 1 ? "verse" : "verses"} memorised
            </span>
          </div>
          {arabicTitle ? (
            <span className={s.heroArabicBadge} lang="ar" dir="rtl">
              {arabicTitle}
            </span>
          ) : null}
        </div>

        <div className={s.resumeMetaRow}>
          <div>
            <h2 className={s.heroTitle}>
              {surahName} · Ayah {targetChapterId}:{targetVerse}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => onResumeStudio(targetChapterId, targetVerse)}
            className={s.heroCtaBtn}
          >
            <span>Continue memorising</span>
            <ArrowRight size={16} strokeWidth={1.9} />
          </button>
        </div>

        <div className={s.controlRow}>
          <button
            type="button"
            onClick={() => setPickerOpen((prev) => !prev)}
            className={s.heroGhostBtn}
          >
            <span>{pickerOpen ? "Hide Surah list" : "Pick another Surah"}</span>
          </button>
        </div>

        {pickerOpen ? (
          <div className={s.controlRow}>
            <select
              aria-label="Choose another Surah"
              value={selectedStartSurah}
              onChange={(e) => setSelectedStartSurah(Number(e.target.value))}
              className={s.heroSelectInput}
            >
              {QURAN_SURAH_META.map((surah) => (
                <option key={surah.id} value={surah.id}>
                  {surah.id}. {surah.nameSimple} ({surah.versesCount} ayahs)
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onResumeStudio(selectedStartSurah, 1)}
              className={s.heroGhostBtn}
            >
              <span>Open Surah</span>
              <ArrowRight size={14} />
            </button>
          </div>
        ) : null}
      </section>
    );
  }

  // Priority 5: Genuinely new learner — immediate start from Al-Fatihah, Ayah 1 (no setup required)
  const selectedArabic = arabicMap.get(selectedStartSurah) ?? "الفاتحة";
  return (
    <section className={s.heroLearnPanel} aria-label="Begin your Quran journey">
      <div className={s.sectionHeader}>
        <span className={s.heroEyebrow}>Begin Here</span>
        {selectedArabic ? (
          <span className={s.heroArabicBadge} lang="ar" dir="rtl">
            {selectedArabic}
          </span>
        ) : null}
      </div>
      <h2 className={s.heroTitle}>
        Begin from {selectedMeta.nameSimple}, Ayah 1
      </h2>

      <div className={s.heroPresetRow} role="group" aria-label="Popular starting Surahs">
        {POPULAR_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => setSelectedStartSurah(preset.id)}
            className={`${s.heroPresetChip} ${
              selectedStartSurah === preset.id ? s.heroPresetChipActive : ""
            }`}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className={s.controlRow}>
        <select
          aria-label="Choose starting Surah"
          value={selectedStartSurah}
          onChange={(e) => setSelectedStartSurah(Number(e.target.value))}
          className={s.heroSelectInput}
        >
          {QURAN_SURAH_META.map((surah) => (
            <option key={surah.id} value={surah.id}>
              {surah.id}. {surah.nameSimple} ({surah.versesCount} ayahs)
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => onResumeStudio(selectedStartSurah, 1)}
          className={s.heroCtaBtn}
        >
          <span>Begin memorising</span>
          <ArrowRight size={16} strokeWidth={1.9} />
        </button>
      </div>
    </section>
  );
}

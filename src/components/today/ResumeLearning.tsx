"use client";

import React, { useState } from "react";
import { ArrowRight, BookOpen } from "lucide-react";

import { QURAN_SURAH_META } from "@/lib/hifz-analytics";
import s from "./Today.module.css";

interface ResumeLearningProps {
  lastStudied: { chapterId: number; nameSimple: string; verseNumber: number } | null;
  activeChapterId: number;
  hasAnyReviews: boolean;
  dueReviewsCount: number;
  masteredCount: number;
  onResumeStudio: (chapterId: number, verseNumber?: number) => void;
}

export default function ResumeLearning({
  lastStudied,
  activeChapterId,
  hasAnyReviews,
  dueReviewsCount,
  masteredCount,
  onResumeStudio,
}: ResumeLearningProps) {
  const isReturningUser = Boolean(lastStudied || hasAnyReviews);
  const defaultChapter = lastStudied?.chapterId ?? activeChapterId ?? 67;
  const [selectedStartSurah, setSelectedStartSurah] = useState<number>(defaultChapter);

  if (!isReturningUser) {
    return (
      <section className={s.sectionPanel} aria-label="Begin your Quran journey">
        <div className={s.sectionHeader}>
          <span className={s.sectionEyebrow}>Begin Your Quran Journey</span>
          <BookOpen size={16} strokeWidth={1.75} style={{ color: "var(--accent-primary)" }} />
        </div>
        <h2 className={s.resumeSurahName}>Start your first study session</h2>
        <p className={s.mutedCopy}>
          Choose a Surah below to open Hifz Studio with Uthmani or IndoPak script, word-by-word
          audio, Tafsir, and spaced repetition. Audio never plays automatically until you tap Play.
        </p>

        <div className={s.controlRow}>
          <select
            aria-label="Choose starting Surah"
            value={selectedStartSurah}
            onChange={(e) => setSelectedStartSurah(Number(e.target.value))}
            className={s.selectInput}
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
            className={s.primaryBtn}
          >
            <span>Start Learning</span>
            <ArrowRight size={16} strokeWidth={1.75} />
          </button>
        </div>
      </section>
    );
  }

  const targetChapterId = lastStudied?.chapterId ?? activeChapterId ?? 67;
  const surahName =
    lastStudied?.nameSimple ??
    QURAN_SURAH_META[targetChapterId - 1]?.nameSimple ??
    `Surah ${targetChapterId}`;
  const targetVerse = lastStudied?.verseNumber ?? 1;

  return (
    <section className={s.sectionPanel} aria-label="Resume learning">
      <div className={s.sectionHeader}>
        <span className={s.sectionEyebrow}>Resume Learning</span>
        <span className={s.mutedCopy} style={{ fontSize: "0.78rem" }}>
          {dueReviewsCount > 0
            ? `${dueReviewsCount} due for review`
            : `${masteredCount} ${masteredCount === 1 ? "ayah" : "ayahs"} retained`}
        </span>
      </div>

      <div className={s.resumeMetaRow}>
        <div>
          <h2 className={s.resumeSurahName}>
            {surahName} · Ayah {targetChapterId}:{targetVerse}
          </h2>
          <p className={s.mutedCopy}>
            {lastStudied
              ? `Continue directly where you left off in Hifz Studio (no automatic audio playback).`
              : `Saved spaced-repetition records available — open Hifz Studio to continue.`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onResumeStudio(targetChapterId, targetVerse)}
          className={s.primaryBtn}
        >
          <span>Continue Learning</span>
          <ArrowRight size={16} strokeWidth={1.75} />
        </button>
      </div>
    </section>
  );
}

"use client";

import Link from "next/link";
import React, { useEffect, useState } from "react";
import { ArrowRight, BookOpen, CheckCircle2, RotateCcw } from "lucide-react";

import { QURAN_SURAH_META } from "@/lib/hifz-analytics";
import s from "./Today.module.css";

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
  onReadChapter,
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

  // Priority 1: Genuine unfinished guided session
  if (unfinishedSession) {
    return (
      <section className={s.sectionPanel} aria-label="Continue unfinished session">
        <div className={s.sectionHeader}>
          <span className={s.sectionEyebrow}>Unfinished Session</span>
          <span className={s.mutedCopy} style={{ fontSize: "0.78rem" }}>
            Paused at {unfinishedSession.stageLabel}
          </span>
        </div>

        <div className={s.resumeMetaRow}>
          <div>
            <h2 className={s.resumeSurahName}>
              {unfinishedSession.chapterName} · Ayahs {unfinishedSession.rangeStart}–
              {unfinishedSession.rangeEnd}
            </h2>
            <p className={s.mutedCopy}>
              Pick up right where you paused, or choose another Quran portion whenever you wish.
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              onResumeStudio(unfinishedSession.chapterId, unfinishedSession.rangeStart)
            }
            className={s.primaryBtn}
          >
            <span>Continue memorising</span>
            <ArrowRight size={16} strokeWidth={1.75} />
          </button>
        </div>

        <div className={s.controlRow}>
          {onReadChapter ? (
            <button
              type="button"
              onClick={() => onReadChapter(unfinishedSession.chapterId)}
              className={s.secondaryBtn}
            >
              <BookOpen size={14} />
              <span>Just read</span>
            </button>
          ) : (
            <Link href={`/read/${unfinishedSession.chapterId}`} className={s.secondaryBtn}>
              <BookOpen size={14} />
              <span>Just read</span>
            </Link>
          )}
          <button
            type="button"
            onClick={() => setPickerOpen((prev) => !prev)}
            className={s.secondaryBtn}
          >
            <span>{pickerOpen ? "Hide Surah picker" : "Choose another portion"}</span>
          </button>
        </div>

        {pickerOpen ? (
          <div className={s.controlRow}>
            <select
              aria-label="Choose another Surah"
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
              className={s.secondaryBtn}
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
        <h2 className={s.resumeSurahName}>Your planned steps for today are complete.</h2>
        <p className={s.mutedCopy}>
          Take time to rest, or freely read and practise any Surah at your own pace.
        </p>
        <div className={s.controlRow}>
          <Link href={`/read/${readCh}`} className={s.secondaryBtn}>
            <BookOpen size={14} />
            <span>Read Quran</span>
          </Link>
          <button
            type="button"
            onClick={() => onResumeStudio(readCh, lastStudied?.verseNumber ?? 1)}
            className={s.secondaryBtn}
          >
            <span>Open Hifz Workspace</span>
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
            <p className={s.mutedCopy}>
              Keep earlier passages steady first, or jump straight to memorising or reading whenever
              you prefer.
            </p>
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
          <Link href={`/read/${fallbackCh}`} className={s.secondaryBtn}>
            <BookOpen size={14} />
            <span>Just read</span>
          </Link>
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

    return (
      <section className={s.sectionPanel} aria-label="Continue learning">
        <div className={s.sectionHeader}>
          <span className={s.sectionEyebrow}>Next For You</span>
          <span className={s.mutedCopy} style={{ fontSize: "0.78rem" }}>
            {masteredCount} {masteredCount === 1 ? "ayah" : "ayahs"} retained
          </span>
        </div>

        <div className={s.resumeMetaRow}>
          <div>
            <h2 className={s.resumeSurahName}>
              {surahName} · Ayah {targetChapterId}:{targetVerse}
            </h2>
            <p className={s.mutedCopy}>
              Continue calmly from your last studied verse — listen, repeat, or just read.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onResumeStudio(targetChapterId, targetVerse)}
            className={s.primaryBtn}
          >
            <span>Continue memorising</span>
            <ArrowRight size={16} strokeWidth={1.75} />
          </button>
        </div>

        <div className={s.controlRow}>
          <Link href={`/read/${targetChapterId}`} className={s.secondaryBtn}>
            <BookOpen size={14} />
            <span>Just read</span>
          </Link>
          <button
            type="button"
            onClick={() => setPickerOpen((prev) => !prev)}
            className={s.secondaryBtn}
          >
            <span>{pickerOpen ? "Hide Surah picker" : "Choose another portion"}</span>
          </button>
        </div>

        {pickerOpen ? (
          <div className={s.controlRow}>
            <select
              aria-label="Choose another Surah"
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
              className={s.secondaryBtn}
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
  return (
    <section className={s.sectionPanel} aria-label="Begin your Quran journey">
      <div className={s.sectionHeader}>
        <span className={s.sectionEyebrow}>Begin Here</span>
        <BookOpen size={16} strokeWidth={1.75} style={{ color: "var(--accent-primary)" }} />
      </div>
      <h2 className={s.resumeSurahName}>
        Begin from {selectedMeta.nameSimple}, Ayah 1
      </h2>
      <p className={s.mutedCopy}>
        Start right away with authentic recitation and translation — listen, repeat, or read without
        any setup questionnaire.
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
          <span>Begin memorising</span>
          <ArrowRight size={16} strokeWidth={1.75} />
        </button>

        {onReadChapter ? (
          <button
            type="button"
            onClick={() => onReadChapter(selectedStartSurah)}
            className={s.secondaryBtn}
          >
            <BookOpen size={14} />
            <span>Just read</span>
          </button>
        ) : (
          <Link href={`/read/${selectedStartSurah}`} className={s.secondaryBtn}>
            <BookOpen size={14} />
            <span>Just read</span>
          </Link>
        )}
      </div>
    </section>
  );
}

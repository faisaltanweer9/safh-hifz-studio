"use client";

import Link from "next/link";
import React from "react";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Brain,
  ChevronRight,
  GitBranch,
  Headphones,
  ListOrdered,
  Mic,
  Puzzle,
  RotateCcw,
} from "lucide-react";

import type { ChapterSummary, HifzVerseItem } from "@/lib/hifz-data";
import type {
  ExamAccuracySummary,
  PracticeSkillSelection,
  TargetedPracticeTask,
} from "@/lib/hifz-exam";
import { type SharedQuranPortion } from "@/lib/hifz-portion";
import QuranPortionPicker from "@/components/hifz/QuranPortionPicker";

import m from "./MemoryLab.module.css";

interface PracticeHomeProps {
  chapters: ChapterSummary[];
  activeChapterId: number;
  selectedPortion: SharedQuranPortion;
  currentChapter: ChapterSummary | undefined;
  verses: HifzVerseItem[];
  questionCount: 5 | 10 | 15;
  lifetimeAccuracy: ExamAccuracySummary;
  unresolvedTasksInScope: TargetedPracticeTask[];
  hasMutashabihatInScope: boolean;
  isLoadingChapter: boolean;
  hasLoadError: boolean;
  onSelectPortion: (portion: SharedQuranPortion) => void;
  onChangeQuestionCount: (count: 5 | 10 | 15) => void;
  onRetryLoad: () => void;
  onStartSession: (skill: PracticeSkillSelection) => void;
}

interface SkillRowDef {
  id: Exclude<PracticeSkillSelection, "mixed">;
  title: string;
  description: string;
  icon: React.ReactNode;
}

const SKILL_ROWS: SkillRowDef[] = [
  {
    id: "verse-builder",
    title: "Verse Builder",
    description: "Put scrambled ayah words back in order",
    icon: <ListOrdered size={17} strokeWidth={1.75} />,
  },
  {
    id: "missing-words",
    title: "Missing Words",
    description: "Fill in the missing words from memory",
    icon: <Puzzle size={17} strokeWidth={1.75} />,
  },
  {
    id: "recite-memory",
    title: "Recite from Memory",
    description: "Speak or type the verse from memory",
    icon: <Mic size={17} strokeWidth={1.75} />,
  },
  {
    id: "listen-select",
    title: "Listen & Select",
    description: "Match recitation audio to the right ayah",
    icon: <Headphones size={17} strokeWidth={1.75} />,
  },
  {
    id: "identify-surah",
    title: "Identify Surah",
    description: "Name which Surah an ayah belongs to",
    icon: <BookOpen size={17} strokeWidth={1.75} />,
  },
  {
    id: "continue-ayah",
    title: "Next Ayah",
    description: "Choose the ayah that follows",
    icon: <ArrowRight size={17} strokeWidth={1.75} />,
  },
  {
    id: "mutashabihat",
    title: "Similar Verses",
    description: "Tell similar Quran verses apart",
    icon: <GitBranch size={17} strokeWidth={1.75} />,
  },
  {
    id: "mistake-recovery",
    title: "Mistake Recovery",
    description: "Practise ayahs you missed earlier",
    icon: <RotateCcw size={17} strokeWidth={1.75} />,
  },
];

export default function PracticeHome({
  activeChapterId,
  selectedPortion,
  currentChapter,
  verses,
  questionCount,
  lifetimeAccuracy,
  unresolvedTasksInScope,
  hasMutashabihatInScope,
  isLoadingChapter,
  hasLoadError,
  onSelectPortion,
  onChangeQuestionCount,
  onRetryLoad,
  onStartSession,
}: PracticeHomeProps) {
  const chapterName = currentChapter?.nameSimple ?? `Surah ${activeChapterId}`;

  return (
    <div className={m.labHome}>
      {/* Compact Header */}
      <header className={m.homeHeader}>
        <div className={m.homeTitleCol}>
          <h1 className={m.homeTitle}>Tests</h1>
          <p className={m.homeSubtitle}>
            Short quizzes across any Surah or Juz / Parah.
          </p>
        </div>

        <div className={m.homeStatusCluster}>
          <div className={m.accuracyPill} aria-label="First-attempt accuracy summary">
            <span>Accuracy</span>
            <span className={m.accuracyStrong}>{lifetimeAccuracy.displayValue}</span>
          </div>
          <Link href="/progress" className={m.secondaryBtn}>
            <BarChart3 size={14} />
            <span>Progress</span>
          </Link>
        </div>
      </header>

      {/* Primary Quick Test & Portion Controls */}
      <section className={m.dailyCard} aria-label="Quick Mixed Test">
        <div className={m.dailyTopRow}>
          <div className={m.dailyIntro}>
            <div className={m.dailyIconBox} aria-hidden="true">
              <Brain size={20} strokeWidth={1.75} />
            </div>
            <div>
              <h2 className={m.dailyHeading}>Quick Mixed Test</h2>
              <p className={m.dailyDesc}>
                Mixed quiz across {selectedPortion.label}.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isLoadingChapter || verses.length === 0}
            onClick={() => onStartSession("mixed")}
            className={m.primaryBtn}
          >
            <span>{isLoadingChapter ? "Loading Surah…" : "Start Test"}</span>
            <ArrowRight size={16} />
          </button>
        </div>

        {hasLoadError && verses.length === 0 ? (
          <div className={m.mistakeStrip} role="alert">
            <div className={m.mistakeText}>
              <strong>Could not load Surah {activeChapterId}.</strong>
              <span className={m.mistakeSub}>Check your connection and retry.</span>
            </div>
            <button type="button" onClick={onRetryLoad} className={m.secondaryBtn}>
              Retry
            </button>
          </div>
        ) : null}

        <div className={m.dailyControlsRow}>
          <div className={m.dailyMetaGroup}>
            <QuranPortionPicker
              portion={selectedPortion}
              allowRange
              onChange={onSelectPortion}
              triggerAriaLabel="Choose Surah, Juz / Parah, or ayah range for tests"
            />

            <div className={m.countGroup} role="group" aria-label="Number of questions">
              {([5, 10, 15] as const).map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  aria-pressed={questionCount === cnt}
                  onClick={() => onChangeQuestionCount(cnt)}
                  className={`${m.countBtn} ${questionCount === cnt ? m.countBtnActive : ""}`}
                >
                  {cnt} Qs
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Conditional Recent Mistakes Strip (only when unresolved mistakes exist) */}
      {unresolvedTasksInScope.length > 0 ? (
        <section className={m.mistakeStrip} aria-label="Mistake review">
          <div className={m.mistakeText}>
            <strong>
              {unresolvedTasksInScope.length} missed ayah
              {unresolvedTasksInScope.length === 1 ? "" : "s"} in {chapterName}
            </strong>
          </div>
          <button
            type="button"
            onClick={() => onStartSession("mistake-recovery")}
            className={m.secondaryBtn}
          >
            <RotateCcw size={14} />
            <span>Review mistakes</span>
          </button>
        </section>
      ) : null}

      {/* Unified Minimal List of All Test Modes (no categories or filler copy) */}
      <section aria-label="All Hifz test modes">
        <div className={m.skillGrid}>
          {SKILL_ROWS.map((skill) => {
            const isRecoveryEmpty =
              skill.id === "mistake-recovery" && unresolvedTasksInScope.length === 0;
            const isSimilarEmpty =
              skill.id === "mutashabihat" && !hasMutashabihatInScope;
            const disabled =
              isLoadingChapter ||
              verses.length === 0 ||
              isRecoveryEmpty ||
              isSimilarEmpty;

            return (
              <button
                key={skill.id}
                type="button"
                disabled={disabled}
                onClick={() => onStartSession(skill.id)}
                className={m.skillRowBtn}
              >
                <div className={m.skillRowLeft}>
                  <span className={m.skillIconWrap} aria-hidden="true">
                    {skill.icon}
                  </span>
                  <div className={m.skillCopy}>
                    <div className={m.skillTitleLine}>
                      <span>{skill.title}</span>
                      {skill.id === "mistake-recovery" && unresolvedTasksInScope.length > 0 ? (
                        <span className={m.skillBadge}>
                          {unresolvedTasksInScope.length}
                        </span>
                      ) : null}
                    </div>
                    <span className={m.skillDesc}>
                      {isRecoveryEmpty
                        ? "No missed ayahs in this Surah"
                        : isSimilarEmpty
                          ? "Available in Al-Fatihah, Al-Kahf, and Al-Mulk"
                          : skill.description}
                    </span>
                  </div>
                </div>
                <ChevronRight size={17} className={m.skillChevron} aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

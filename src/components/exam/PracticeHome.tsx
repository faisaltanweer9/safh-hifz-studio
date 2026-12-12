"use client";

import React, { useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Brain,
  ChevronDown,
  ChevronRight,
  ChevronUp,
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
  group: "recall" | "recognition" | "connections" | "personal";
  title: string;
  description: string;
  icon: React.ReactNode;
}

const OBJECTIVE_GROUPS: Array<{
  id: SkillRowDef["group"];
  heading: string;
  subtitle: string;
}> = [
  {
    id: "recall",
    heading: "Recall & Reconstruction",
    subtitle: "Rebuild canonical ayah word order and recall omitted phrases from memory.",
  },
  {
    id: "recognition",
    heading: "Recognition & Listening",
    subtitle: "Identify verses from reciter audio and locate Surahs cleanly.",
  },
  {
    id: "connections",
    heading: "Connections & Precision",
    subtitle: "Anchor consecutive ayah transitions and similar cross-Quran phrases.",
  },
  {
    id: "personal",
    heading: "Personal Improvement",
    subtitle: "Targeted follow-up on ayahs missed during earlier practice.",
  },
];

const SKILL_ROWS: SkillRowDef[] = [
  {
    id: "verse-builder",
    group: "recall",
    title: "Verse Builder",
    description: "Reconstruct scrambled Quranic tiles in canonical order",
    icon: <ListOrdered size={17} strokeWidth={1.75} />,
  },
  {
    id: "missing-words",
    group: "recall",
    title: "Missing Words",
    description: "Restore omitted canonical words from memory",
    icon: <Puzzle size={17} strokeWidth={1.75} />,
  },
  {
    id: "recite-memory",
    group: "recall",
    title: "Recite from Memory",
    description: "Experimental browser speech or typed self-check (not Tajweed verification)",
    icon: <Mic size={17} strokeWidth={1.75} />,
  },
  {
    id: "listen-select",
    group: "recognition",
    title: "Listen & Select",
    description: "Hear a Qari recitation clip and identify the matching ayah",
    icon: <Headphones size={17} strokeWidth={1.75} />,
  },
  {
    id: "identify-surah",
    group: "recognition",
    title: "Identify Surah",
    description: "Trace non-ambiguous verses back to their Surah",
    icon: <BookOpen size={17} strokeWidth={1.75} />,
  },
  {
    id: "continue-ayah",
    group: "connections",
    title: "Next Ayah",
    description: "Connect transitions by choosing the canonical following ayah",
    icon: <ArrowRight size={17} strokeWidth={1.75} />,
  },
  {
    id: "mutashabihat",
    group: "connections",
    title: "Mutashabihat",
    description: "Distinguish curated similar phrases across Quran passages",
    icon: <GitBranch size={17} strokeWidth={1.75} />,
  },
  {
    id: "mistake-recovery",
    group: "personal",
    title: "Mistake Recovery",
    description: "Focused revisit of ayahs missed in previous practice",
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
  const [showCustomControls, setShowCustomControls] = useState(false);
  const chapterName = currentChapter?.nameSimple ?? `Surah ${activeChapterId}`;
  const verseCount = verses.length || currentChapter?.versesCount || 0;

  return (
    <div className={m.labHome}>
      {/* Editorial Header */}
      <header className={m.homeHeader}>
        <div className={m.homeTitleCol}>
          <span className={m.eyebrow}>Practice</span>
          <h1 className={m.homeTitle}>Strengthen what you remember.</h1>
          <p className={m.homeSubtitle}>
            Short recall drills built strictly from authentic Quran Foundation verses. Accuracy here reflects quiz performance, separate from memorisation mastery.
          </p>
        </div>

        <div className={m.homeStatusCluster}>
          <div className={m.accuracyPill} aria-label="First-attempt accuracy summary">
            <span>Accuracy</span>
            <span className={m.accuracyStrong}>{lifetimeAccuracy.displayValue}</span>
            <span>· {lifetimeAccuracy.caption}</span>
          </div>
        </div>
      </header>

      {/* One Clear Recommended Practice Session */}
      <section className={m.dailyCard} aria-label="Recommended practice">
        <div className={m.dailyTopRow}>
          <div className={m.dailyIntro}>
            <div className={m.dailyIconBox} aria-hidden="true">
              <Brain size={21} strokeWidth={1.75} />
            </div>
            <div>
              <h2 className={m.dailyHeading}>Recommended practice</h2>
              <p className={m.dailyDesc}>
                Mixed recall session in <strong>{selectedPortion.label}</strong> ({verseCount}{" "}
                ayah{verseCount === 1 ? "" : "s"} in scope · {questionCount} questions) with
                immediate feedback.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isLoadingChapter || verses.length === 0}
            onClick={() => onStartSession("mixed")}
            className={m.primaryBtn}
          >
            <span>Start practice</span>
            <ArrowRight size={16} />
          </button>
        </div>

        {hasLoadError && verses.length === 0 ? (
          <div className={m.mistakeStrip} role="alert">
            <div className={m.mistakeText}>
              <strong>Could not load Surah {activeChapterId} for practice.</strong>
              <span className={m.mistakeSub}>Check your connection and retry.</span>
            </div>
            <button type="button" onClick={onRetryLoad} className={m.secondaryBtn}>
              Retry Surah
            </button>
          </div>
        ) : null}

        <div className={m.dailyControlsRow}>
          <button
            type="button"
            onClick={() => setShowCustomControls((prev) => !prev)}
            aria-expanded={showCustomControls}
            className={m.secondaryBtn}
          >
            <span>
              {showCustomControls
                ? "Hide portion & exercise options"
                : "Choose portion, length, or specific exercise"}
            </span>
            {showCustomControls ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>

          <span className={m.mistakeSub}>
            {isLoadingChapter && verses.length === 0
              ? "Loading Surah verses…"
              : `${questionCount} questions · ${selectedPortion.label}`}
          </span>
        </div>
      </section>

      {/* Conditional Recent Mistakes Strip (strictly omitted when empty) */}
      {unresolvedTasksInScope.length > 0 ? (
        <section className={m.mistakeStrip} aria-label="Queued mistake recovery">
          <div className={m.mistakeText}>
            <strong>
              {unresolvedTasksInScope.length} queued practice item
              {unresolvedTasksInScope.length === 1 ? "" : "s"} in {chapterName}
            </strong>
            <span className={m.mistakeSub}>
              Revisit missed items cleanly across two unassisted sessions to clear recovery.
            </span>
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

      {/* Secondary Controls: Portion Picker, Session Length & All 8 Exercises */}
      {showCustomControls ? (
        <>
          <section className={m.dailyCard} aria-label="Customise practice portion and length">
            <div className={m.dailyControlsRow}>
              <div className={m.dailyMetaGroup}>
                <QuranPortionPicker
                  portion={selectedPortion}
                  allowRange
                  onChange={onSelectPortion}
                  triggerAriaLabel="Choose Surah, Juz, or ayah range for practice"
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

          <section aria-label="Practise a specific skill" style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        {OBJECTIVE_GROUPS.map((group) => {
          const groupRows = SKILL_ROWS.filter((s) => s.group === group.id);
          return (
            <div key={group.id}>
              <div className={m.sectionHeadingRow} style={{ marginBottom: 10 }}>
                <div>
                  <h2 className={m.sectionTitle}>{group.heading}</h2>
                  <p className={m.mistakeSub}>{group.subtitle}</p>
                </div>
              </div>

              <div className={m.skillGrid}>
                {groupRows.map((skill) => {
                  const isRecoveryEmpty =
                    skill.id === "mistake-recovery" && unresolvedTasksInScope.length === 0;
                  const isMutashabihatEmpty =
                    skill.id === "mutashabihat" && !hasMutashabihatInScope;
                  const disabled =
                    isLoadingChapter ||
                    verses.length === 0 ||
                    isRecoveryEmpty ||
                    isMutashabihatEmpty;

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
                                {unresolvedTasksInScope.length} queued
                              </span>
                            ) : null}
                          </div>
                          <span className={m.skillDesc}>
                            {isRecoveryEmpty
                              ? "No missed items queued in this Surah yet"
                              : isMutashabihatEmpty
                                ? "Switch to Al-Mulk, Al-Fatihah, or Al-Kahf for curated pairs"
                                : skill.description}
                          </span>
                        </div>
                      </div>
                      <ChevronRight size={17} className={m.skillChevron} aria-hidden="true" />
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
          </section>
        </>
      ) : null}
    </div>
  );
}

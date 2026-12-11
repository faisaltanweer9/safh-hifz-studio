"use client";

import React from "react";
import { Check, ChevronLeft, ChevronRight, FastForward, LogOut, Sparkles } from "lucide-react";

import type { ChapterSummary, HifzVerseItem } from "@/lib/hifz-data";
import {
  GUIDED_STAGES,
  HIFZ_SESSION_TRACKS,
  type GuidedSessionOutcome,
  type GuidedSessionStageId,
  type HifzSessionTrack,
  type RecallLevel,
  type ScriptVariant,
} from "@/lib/hifz-engine";
import type { ExerciseAttemptRecord, ExerciseType } from "@/lib/hifz-exam";

import ContextualExerciseCard from "./ContextualExerciseCard";
import s from "./HifzStudio.module.css";

interface GuidedJourneyBarProps {
  active: boolean;
  completed: boolean;
  sessionId: string;
  sessionTrack: HifzSessionTrack;
  guidedRecallMethod: RecallLevel;
  stageIndex: number;
  skippedStages: GuidedSessionStageId[];
  rangeStart: number;
  rangeEnd: number;
  loopTarget: number;
  totalVerses: number;
  verses: HifzVerseItem[];
  activeVerseIndex: number;
  chapter: ChapterSummary | undefined;
  chapters: ChapterSummary[];
  scriptVariant: ScriptVariant;
  outcome: GuidedSessionOutcome;
  consistencyRecorded: boolean;
  targetedCountForChapter: number;
  onSelectTrack: (track: HifzSessionTrack) => void;
  onChangeGuidedRecallMethod: (method: RecallLevel) => void;
  onChangeRangeStart: (n: number) => void;
  onChangeRangeEnd: (n: number) => void;
  onChangeLoopTarget: (n: number) => void;
  onStartSession: () => void;
  onSelectStage: (idx: number) => void;
  onPrevStage: () => void;
  onNextStage: () => void;
  onSkipStage: () => void;
  onFinishSession: () => void;
  onRecordConsistency: () => void;
  onPlayExerciseAudio: (audioUrl: string | null) => void;
  onRecordAttempt: (attempt: ExerciseAttemptRecord) => void;
  onCreateTargetedPractice: (input: {
    verseKey: string;
    exerciseType: ExerciseType;
    reason: string;
  }) => void;
  onExitGuided: () => void;
}

export default function GuidedJourneyBar({
  active,
  completed,
  sessionId,
  sessionTrack,
  guidedRecallMethod,
  stageIndex,
  skippedStages,
  rangeStart,
  rangeEnd,
  loopTarget,
  totalVerses,
  verses,
  activeVerseIndex,
  chapter,
  chapters,
  scriptVariant,
  outcome,
  consistencyRecorded,
  targetedCountForChapter,
  onSelectTrack,
  onChangeGuidedRecallMethod,
  onChangeRangeStart,
  onChangeRangeEnd,
  onChangeLoopTarget,
  onStartSession,
  onSelectStage,
  onPrevStage,
  onNextStage,
  onSkipStage,
  onFinishSession,
  onRecordConsistency,
  onPlayExerciseAudio,
  onRecordAttempt,
  onCreateTargetedPractice,
  onExitGuided,
}: GuidedJourneyBarProps) {
  const activeTrackMeta =
    HIFZ_SESSION_TRACKS.find((t) => t.id === sessionTrack) ?? HIFZ_SESSION_TRACKS[0];

  if (completed) {
    return (
      <section className={s.completionCard} aria-label="Guided session completion summary">
        <div className={s.journeyHeader}>
          <div>
            <span className={s.sectionLabel}>
              GUIDED {activeTrackMeta.label.toUpperCase()} · SESSION COMPLETE
            </span>
            <h2 className={s.completionHeading}>Honest Practice Summary</h2>
            <p className={s.journeySummary}>
              Range {rangeStart}–{rangeEnd} · {loopTarget}× target repetitions · skipped stages and
              multiple-choice checks do not auto-mark verses Mastered.
            </p>
          </div>
          <div className={s.toolbarGroup}>
            <button
              type="button"
              onClick={onRecordConsistency}
              disabled={consistencyRecorded || outcome.ayahsStudied < 5}
              className={s.primaryBtn}
            >
              <Sparkles size={14} />
              {consistencyRecorded
                ? "Logged in Oasis Consistency (+2)"
                : outcome.ayahsStudied < 5
                  ? "Study 5+ distinct ayahs for Oasis (+2)"
                  : "Log to Oasis Consistency (+2)"}
            </button>
            <button type="button" onClick={onStartSession} className={s.secondaryBtn}>
              New Guided Range
            </button>
            <button type="button" onClick={onExitGuided} className={s.secondaryBtn}>
              Back to Adaptive Studio
            </button>
          </div>
        </div>

        <div className={s.completionStatsGrid}>
          <div className={s.completionStat}>
            <span className={s.completionStatValue}>{outcome.ayahsStudied}</span>
            <span className={s.completionStatLabel}>Ayahs Studied</span>
          </div>
          <div className={s.completionStat}>
            <span className={s.completionStatValue}>{outcome.independentRecalls}</span>
            <span className={s.completionStatLabel}>Independent Recalls</span>
          </div>
          <div className={s.completionStat}>
            <span className={s.completionStatValue}>{outcome.assistedRecalls}</span>
            <span className={s.completionStatLabel}>Assisted Recalls</span>
          </div>
          <div className={s.completionStat}>
            <span className={s.completionStatValue}>{outcome.revisionNeeded}</span>
            <span className={s.completionStatLabel}>Revision Needed</span>
          </div>
          <div className={s.completionStat}>
            <span className={s.completionStatValue}>
              {outcome.nextScheduledDays !== null ? `${outcome.nextScheduledDays}d` : "—"}
            </span>
            <span className={s.completionStatLabel}>Next Scheduled Review</span>
          </div>
        </div>

        {targetedCountForChapter > 0 ? (
          <p className={s.trackNote}>
            {targetedCountForChapter} targeted practice item
            {targetedCountForChapter === 1 ? "" : "s"} queued from missed checks for focused revisit.
          </p>
        ) : null}
      </section>
    );
  }

  if (!active) {
    return (
      <section className={s.journeyCard} aria-label="Guided memorisation session setup">
        <div className={s.journeyHeader}>
          <div>
            <span className={s.sectionLabel}>GUIDED SIX-STAGE SESSION · SABAQ, SABQI &amp; MANZIL</span>
            <h2 className={s.journeyTitle}>
              Listen → Understand → Memorise → Recall → Verify → Retain
            </h2>
            <p className={s.journeySummary}>
              {activeTrackMeta.subtitle} Suggested editable defaults (3 ayahs, 5× loops) — adjust
              freely.
            </p>
          </div>
        </div>

        <div className={s.trackRow} role="group" aria-label="Session track">
          {HIFZ_SESSION_TRACKS.map((track) => (
            <button
              key={track.id}
              type="button"
              onClick={() => onSelectTrack(track.id)}
              className={`${s.modeTab} ${
                sessionTrack === track.id ? s.modeTabActive : ""
              }`}
            >
              {track.label}
            </button>
          ))}
        </div>

        <div className={s.setupGrid}>
          <div className={s.fieldGroup}>
            <label htmlFor="guided-start-ayah" className={s.fieldLabel}>
              Start Ayah
            </label>
            <input
              id="guided-start-ayah"
              type="number"
              className={s.numberInput}
              min={1}
              max={Math.max(1, totalVerses)}
              value={rangeStart}
              onChange={(e) => onChangeRangeStart(Math.max(1, Number(e.target.value) || 1))}
            />
          </div>
          <div className={s.fieldGroup}>
            <label htmlFor="guided-end-ayah" className={s.fieldLabel}>
              End Ayah
            </label>
            <input
              id="guided-end-ayah"
              type="number"
              className={s.numberInput}
              min={1}
              max={Math.max(1, totalVerses)}
              value={rangeEnd}
              onChange={(e) =>
                onChangeRangeEnd(Math.max(1, Number(e.target.value) || totalVerses || 1))
              }
            />
          </div>
          <div className={s.fieldGroup}>
            <span className={s.fieldLabel}>Repetitions per Ayah</span>
            <div className={s.pillGroup}>
              {[1, 3, 5, 10].map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => onChangeLoopTarget(count)}
                  className={`${s.pillBtn} ${loopTarget === count ? s.pillBtnActive : ""}`}
                >
                  {count}×
                </button>
              ))}
            </div>
          </div>
          <div className={s.fieldGroup}>
            <span className={s.fieldLabel}>Recall Method</span>
            <div className={s.pillGroup}>
              {(
                [
                  ["first-words", "First Words"],
                  ["blur", "Masked"],
                  ["blindfold", "Full Recall"],
                ] as Array<[RecallLevel, string]>
              ).map(([method, label]) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => onChangeGuidedRecallMethod(method)}
                  className={`${s.pillBtn} ${
                    guidedRecallMethod === method ? s.pillBtnActive : ""
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <button type="button" onClick={onStartSession} className={s.primaryBtn}>
            Begin 6-Stage Session
          </button>
        </div>
      </section>
    );
  }

  const currentStage = GUIDED_STAGES[stageIndex] ?? GUIDED_STAGES[0];
  const isFinalStage = stageIndex >= GUIDED_STAGES.length - 1;

  return (
    <section className={s.journeyCard} aria-label="Active guided session stage">
      <div className={s.journeyHeader}>
        <div>
          <span className={s.sectionLabel}>
            {activeTrackMeta.label.toUpperCase()} · STAGE {currentStage.order} OF{" "}
            {GUIDED_STAGES.length} · AYAHS {rangeStart}–{rangeEnd}
          </span>
          <h2 className={s.journeyTitle}>{currentStage.label}</h2>
          <p className={s.journeySummary}>{currentStage.summary}</p>
        </div>

        <div className={s.toolbarGroup}>
          <button
            type="button"
            onClick={onPrevStage}
            disabled={stageIndex <= 0}
            className={s.secondaryBtn}
          >
            <ChevronLeft size={14} />
            Previous
          </button>
          <button
            type="button"
            onClick={onSkipStage}
            className={s.secondaryBtn}
            title="Skip this stage without recording recall credit"
          >
            <FastForward size={14} />
            Skip Stage
          </button>
          {isFinalStage ? (
            <button type="button" onClick={onFinishSession} className={s.primaryBtn}>
              <Check size={14} />
              Complete Session
            </button>
          ) : (
            <button type="button" onClick={onNextStage} className={s.primaryBtn}>
              Next Stage
              <ChevronRight size={14} />
            </button>
          )}
          <button
            type="button"
            onClick={onExitGuided}
            className={s.secondaryBtn}
            aria-label="Exit guided journey"
          >
            <LogOut size={14} />
            Exit
          </button>
        </div>
      </div>

      <div className={s.stepperTrack} role="list" aria-label="Guided session stages">
        {GUIDED_STAGES.map((stage, idx) => {
          const isCurrent = idx === stageIndex;
          const isSkipped = skippedStages.includes(stage.id);
          const isPastDone = idx < stageIndex && !isSkipped;
          return (
            <button
              key={stage.id}
              type="button"
              role="listitem"
              aria-current={isCurrent ? "step" : undefined}
              onClick={() => onSelectStage(idx)}
              className={`${s.stageStep} ${isCurrent ? s.stageStepCurrent : ""} ${
                isPastDone ? s.stageStepCompleted : ""
              } ${isSkipped ? s.stageStepSkipped : ""}`}
            >
              <span>{stage.order}.</span>
              <span>{stage.label}</span>
            </button>
          );
        })}
      </div>

      <ContextualExerciseCard
        key={`${sessionId}-${currentStage.id}-${activeVerseIndex}`}
        stageId={currentStage.id}
        verses={verses}
        activeVerseIndex={activeVerseIndex}
        chapter={chapter}
        chapters={chapters}
        scriptVariant={scriptVariant}
        sessionId={sessionId}
        onPlayAudioUrl={onPlayExerciseAudio}
        onRecordAttempt={onRecordAttempt}
        onCreateTargetedPractice={onCreateTargetedPractice}
      />
    </section>
  );
}

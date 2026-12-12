"use client";

import React from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  FastForward,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from "lucide-react";

import type { ChapterSummary, HifzVerseItem } from "@/lib/hifz-data";
import {
  GUIDED_STAGES,
  HIFZ_SESSION_TRACKS,
  getCumulativeConnectBounds,
  type GuidedSessionOutcome,
  type GuidedSessionStageId,
  type HifzSessionTrack,
  type PersistedGuidedSession,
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
  currentAyahNumber: number;
  repetitionsCompleted: number;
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
  pausedSessions: PersistedGuidedSession[];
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
  onIncrementRepetition: () => void;
  onAdvanceNextAyah: () => void;
  onJumpToAyah: (ayahNumber: number) => void;
  onPlayConnectedPassage: (fromAyah: number, toAyah: number) => void;
  onFinishSession: () => void;
  onPauseSession: () => void;
  onResumeSavedSession: (saved: PersistedGuidedSession) => void;
  onDismissSavedSession: (portionKey: string) => void;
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
  currentAyahNumber,
  repetitionsCompleted,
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
  pausedSessions,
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
  onIncrementRepetition,
  onAdvanceNextAyah,
  onJumpToAyah,
  onPlayConnectedPassage,
  onFinishSession,
  onPauseSession,
  onResumeSavedSession,
  onDismissSavedSession,
  onRecordConsistency: _onRecordConsistency,
  onPlayExerciseAudio,
  onRecordAttempt,
  onCreateTargetedPractice,
  onExitGuided,
}: GuidedJourneyBarProps) {
  const activeTrackMeta =
    HIFZ_SESSION_TRACKS.find((t) => t.id === sessionTrack) ?? HIFZ_SESSION_TRACKS[0];
  const safeMin = Math.max(1, Math.min(rangeStart, rangeEnd));
  const safeMax = Math.max(safeMin, Math.max(rangeStart, rangeEnd));
  const safeCurrentAyah = Math.max(safeMin, Math.min(safeMax, currentAyahNumber));
  const arabicClass = scriptVariant === "indopak" ? "arabic-script-indopak" : "arabic-script";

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
              Ayahs {safeMin}–{safeMax} · {loopTarget}× target repetitions · skipped stages and
              multiple-choice checks never auto-mark ayahs Retained.
            </p>
          </div>
          <div className={s.toolbarGroup}>
            <div
              className={s.pillBtn}
              style={{ cursor: "default" }}
              role="status"
              aria-live="polite"
            >
              <Sparkles size={14} />
              <span>
                {consistencyRecorded
                  ? "Practice logged to Jannah Tree"
                  : outcome.ayahsStudied > 0
                    ? `${outcome.ayahsStudied} distinct ayah${outcome.ayahsStudied === 1 ? "" : "s"} counted toward Jannah Tree (+1/ayah)`
                    : "Engage meaningfully with an ayah to water Today's Tree (+1/ayah)"}
              </span>
            </div>
            <button type="button" onClick={onStartSession} className={s.secondaryBtn}>
              <RotateCcw size={14} />
              Practice Again
            </button>
            <button type="button" onClick={onExitGuided} className={s.secondaryBtn}>
              Back to Studio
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
            <span className={s.completionStatLabel}>Need More Practice</span>
          </div>
          <div className={s.completionStat}>
            <span className={s.completionStatValue}>
              {outcome.nextScheduledDays !== null ? `${outcome.nextScheduledDays}d` : "—"}
            </span>
            <span className={s.completionStatLabel}>Next Review</span>
          </div>
        </div>

        {targetedCountForChapter > 0 ? (
          <p className={s.trackNote}>
            {targetedCountForChapter} focused check
            {targetedCountForChapter === 1 ? "" : "s"} queued in Practice for extra reinforcement.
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
            <span className={s.sectionLabel}>GUIDED HIFZ FLOW · TRADITIONAL METHOD</span>
            <h2 className={s.journeyTitle}>Listen → Repeat → Recall → Connect</h2>
            <p className={s.journeySummary}>
              Memorise one ayah at a time, then connect cumulative ayahs (1, then 2, then 1–2, then 3, then 1–3). Pause anytime without losing progress.
            </p>
          </div>
        </div>

        <div className={s.trackRow} role="group" aria-label="Session focus">
          {HIFZ_SESSION_TRACKS.map((track) => (
            <button
              key={track.id}
              type="button"
              onClick={() => onSelectTrack(track.id)}
              className={`${s.modeTab} ${sessionTrack === track.id ? s.modeTabActive : ""}`}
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
            <span className={s.fieldLabel}>Suggested Repetitions (optional)</span>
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
            <span className={s.fieldLabel}>Recall Cue</span>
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
            <Play size={14} />
            Start Guided Memorisation
          </button>
        </div>

        {pausedSessions.length > 0 ? (
          <div className={s.pausedSessionsList} aria-label="Paused guided sessions">
            <span className={s.fieldLabel}>Paused Guided Sessions (Saved on This Device)</span>
            {pausedSessions.slice(0, 4).map((saved) => {
              const meta = chapters.find((ch) => ch.id === saved.chapterId);
              const stageMeta =
                GUIDED_STAGES.find((st) => st.id === saved.stageId) ?? GUIDED_STAGES[0];
              return (
                <div key={saved.portionKey} className={s.pausedSessionItem}>
                  <span>
                    <strong>{meta?.nameSimple ?? `Surah ${saved.chapterId}`}</strong>{" "}
                    {saved.rangeStart}–{saved.rangeEnd} · Ayah {saved.currentAyahNumber} ({stageMeta.label})
                  </span>
                  <div className={s.toolbarGroup}>
                    <button
                      type="button"
                      onClick={() => onResumeSavedSession(saved)}
                      className={s.secondaryBtn}
                    >
                      Resume
                    </button>
                    <button
                      type="button"
                      onClick={() => onDismissSavedSession(saved.portionKey)}
                      className={s.ghostBtn}
                      aria-label={`Dismiss paused session ${meta?.nameSimple ?? saved.chapterId}`}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}
      </section>
    );
  }

  const currentStage = GUIDED_STAGES[stageIndex] ?? GUIDED_STAGES[0];
  const isFinalStage = stageIndex >= GUIDED_STAGES.length - 1;
  const connectBounds = getCumulativeConnectBounds(safeMin, safeMax, safeCurrentAyah);
  const hasMoreAyahsInGroup = safeCurrentAyah < safeMax;
  const connectedVersesSlice =
    currentStage.id === "connect"
      ? verses.filter(
          (v) => v.verseNumber >= connectBounds.from && v.verseNumber <= connectBounds.to,
        )
      : [];

  return (
    <section className={s.journeyCard} aria-label="Active guided memorisation session">
      <div className={s.journeyHeader}>
        <div>
          <span className={s.sectionLabel}>
            {activeTrackMeta.label.toUpperCase()} · AYAH {safeCurrentAyah} OF {safeMin}–{safeMax} · STEP{" "}
            {currentStage.order} OF {GUIDED_STAGES.length}
          </span>
          <h2 className={s.journeyTitle}>
            {currentStage.id === "connect" && connectBounds.isRangeLink
              ? `Connect Ayahs ${connectBounds.from}–${connectBounds.to}`
              : currentStage.label}
          </h2>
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
            title="Skip this step without losing progress or claiming mastery"
          >
            <FastForward size={14} />
            Skip Step
          </button>
          {currentStage.id === "connect" ? (
            hasMoreAyahsInGroup ? (
              <button type="button" onClick={onAdvanceNextAyah} className={s.primaryBtn}>
                Next Ayah ({safeCurrentAyah + 1})
                <ChevronRight size={14} />
              </button>
            ) : (
              <button type="button" onClick={onFinishSession} className={s.primaryBtn}>
                <Check size={14} />
                Complete Session
              </button>
            )
          ) : isFinalStage ? (
            <button type="button" onClick={onFinishSession} className={s.primaryBtn}>
              <Check size={14} />
              Complete Session
            </button>
          ) : (
            <button type="button" onClick={onNextStage} className={s.primaryBtn}>
              Next Step
              <ChevronRight size={14} />
            </button>
          )}
          <button
            type="button"
            onClick={onPauseSession}
            className={s.secondaryBtn}
            aria-label="Pause guided session and keep progress"
          >
            <Pause size={14} />
            Pause
          </button>
        </div>
      </div>

      <div className={s.stepperTrack} role="list" aria-label="Guided memorisation steps">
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

      {safeMax > safeMin ? (
        <div className={s.toolbarGroup} role="group" aria-label="Ayahs in this guided group">
          <span className={s.fieldLabel}>Group Ayahs:</span>
          {Array.from({ length: Math.min(20, safeMax - safeMin + 1) }, (_, idx) => safeMin + idx).map(
            (ayahNum) => (
              <button
                key={ayahNum}
                type="button"
                onClick={() => onJumpToAyah(ayahNum)}
                className={`${s.pillBtn} ${safeCurrentAyah === ayahNum ? s.pillBtnActive : ""}`}
              >
                {chapter?.id ?? 1}:{ayahNum}
              </button>
            ),
          )}
        </div>
      ) : null}

      {currentStage.id === "repeat" ? (
        <div className={s.guidedConnectBox}>
          <div className={s.guidedConnectRow}>
            <span className={s.journeySummary}>
              Repetitions on {chapter?.nameSimple ?? "Ayah"} {safeCurrentAyah}:{" "}
              <strong>
                {repetitionsCompleted} / {loopTarget}
              </strong>{" "}
              (suggested — continue whenever ready)
            </span>
            <button type="button" onClick={onIncrementRepetition} className={s.secondaryBtn}>
              <Plus size={14} />
              Log Repetition
            </button>
          </div>
        </div>
      ) : null}

      {currentStage.id === "connect" ? (
        <div className={s.guidedConnectBox}>
          <div className={s.guidedConnectRow}>
            <span className={s.journeySummary}>
              {connectBounds.isRangeLink
                ? `Cumulative connection: recite ayahs ${connectBounds.from} to ${connectBounds.to} together seamlessly.`
                : `Ayah ${connectBounds.from} is complete. Continue to Ayah ${Math.min(
                    safeMax,
                    connectBounds.from + 1,
                  )} next to connect verses in order.`}
            </span>
            {connectBounds.isRangeLink ? (
              <button
                type="button"
                onClick={() => onPlayConnectedPassage(connectBounds.from, connectBounds.to)}
                className={s.secondaryBtn}
              >
                <Play size={14} />
                Listen {connectBounds.from}–{connectBounds.to}
              </button>
            ) : null}
          </div>
          {connectBounds.isRangeLink && connectedVersesSlice.length > 1 ? (
            <div className={s.guidedConnectVerses}>
              {connectedVersesSlice.map((v) => (
                <div key={v.verseKey} className={arabicClass}>
                  {scriptVariant === "indopak" ? v.textIndopak : v.textUthmani}{" "}
                  <span className={s.ayahMarker}>({v.verseNumber})</span>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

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

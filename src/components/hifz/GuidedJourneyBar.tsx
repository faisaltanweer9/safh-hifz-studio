"use client";

import React, { useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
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
  guidedRecallMethod: _guidedRecallMethod,
  stageIndex,
  skippedStages: _skippedStages,
  currentAyahNumber,
  repetitionsCompleted,
  rangeStart,
  rangeEnd,
  loopTarget,
  totalVerses: _totalVerses,
  verses,
  activeVerseIndex,
  chapter,
  chapters,
  scriptVariant,
  outcome,
  consistencyRecorded,
  targetedCountForChapter,
  pausedSessions,
  onSelectTrack: _onSelectTrack,
  onChangeGuidedRecallMethod: _onChangeGuidedRecallMethod,
  onChangeRangeStart: _onChangeRangeStart,
  onChangeRangeEnd: _onChangeRangeEnd,
  onChangeLoopTarget: _onChangeLoopTarget,
  onStartSession,
  onSelectStage: _onSelectStage,
  onPrevStage,
  onNextStage,
  onSkipStage: _onSkipStage,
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
  const [showQuickCheck, setShowQuickCheck] = useState(false);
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
    if (pausedSessions.length === 0) return null;
    return (
      <section className={s.journeyCardSlim} aria-label="Paused guided sessions">
        <div className={s.pausedSessionsList}>
          <span className={s.fieldLabel}>Resume Saved Session</span>
          {pausedSessions.slice(0, 3).map((saved) => {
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

  const stepHeadline =
    currentStage.id === "listen"
      ? `Listen closely to Ayah ${safeCurrentAyah}`
      : currentStage.id === "repeat"
        ? `Repeat Ayah ${safeCurrentAyah} aloud`
        : currentStage.id === "recall"
          ? `Recall Ayah ${safeCurrentAyah} from memory`
          : connectBounds.isRangeLink
            ? `Connect Ayahs ${connectBounds.from}–${connectBounds.to}`
            : `Review Ayah ${safeCurrentAyah} before moving on`;

  const stepPrimaryLabel =
    currentStage.id === "listen"
      ? "Ready to repeat"
      : currentStage.id === "repeat"
        ? "Recall from memory"
        : "Connect & continue";

  return (
    <section className={s.journeyCardSlim} aria-label="Active guided memorisation step">
      <div className={s.journeyHeader}>
        <div>
          <span className={s.sectionLabel}>
            {chapter?.nameSimple ?? `Surah ${chapter?.id ?? 1}`} · AYAH {safeCurrentAyah}
            {safeMax > safeMin ? ` OF ${safeMin}–${safeMax}` : ""}
          </span>
          <h2 className={s.journeyTitle}>{stepHeadline}</h2>
          <p className={s.journeySummary}>
            {currentStage.id === "listen"
              ? "Play the ayah or tap any word below to hear pronunciation, then move on whenever ready."
              : currentStage.id === "repeat"
                ? `Read and repeat at your own pace (${repetitionsCompleted}/${loopTarget} suggested — optional).`
                : currentStage.id === "recall"
                  ? "Recite below without looking, reveal to check yourself, and grade how it felt."
                  : connectBounds.isRangeLink
                    ? `Recite ayahs ${connectBounds.from} through ${connectBounds.to} together seamlessly.`
                    : `Move to Ayah ${Math.min(safeMax, safeCurrentAyah + 1)} next to link verses together.`}
          </p>
        </div>

        <div className={s.toolbarGroup}>
          {stageIndex > 0 ? (
            <button
              type="button"
              onClick={onPrevStage}
              className={s.ghostBtn}
              aria-label="Back to previous step"
            >
              <ChevronLeft size={14} />
              Back
            </button>
          ) : null}

          {currentStage.id === "connect" ? (
            hasMoreAyahsInGroup ? (
              <button type="button" onClick={onAdvanceNextAyah} className={s.primaryBtn}>
                Next Ayah ({safeCurrentAyah + 1})
                <ChevronRight size={14} />
              </button>
            ) : (
              <button type="button" onClick={onFinishSession} className={s.primaryBtn}>
                <Check size={14} />
                Finish Session
              </button>
            )
          ) : isFinalStage ? (
            <button type="button" onClick={onFinishSession} className={s.primaryBtn}>
              <Check size={14} />
              Finish Session
            </button>
          ) : (
            <button type="button" onClick={onNextStage} className={s.primaryBtn}>
              {stepPrimaryLabel}
              <ChevronRight size={14} />
            </button>
          )}

          {currentStage.id === "repeat" ? (
            <button
              type="button"
              onClick={onIncrementRepetition}
              className={s.secondaryBtn}
              title="Optional repetition counter"
            >
              <Plus size={14} />
              Rep ({repetitionsCompleted})
            </button>
          ) : null}

          {currentStage.id === "recall" || currentStage.id === "connect" ? (
            <button
              type="button"
              onClick={() => setShowQuickCheck((prev) => !prev)}
              aria-expanded={showQuickCheck}
              className={`${s.ghostBtn} ${showQuickCheck ? s.ghostBtnActive : ""}`}
            >
              <Sparkles size={13} />
              Quick check
            </button>
          ) : null}

          <button
            type="button"
            onClick={onPauseSession}
            className={s.ghostBtn}
            aria-label="Pause guided session and keep progress"
          >
            <Pause size={14} />
            Pause
          </button>
        </div>
      </div>

      {safeMax > safeMin && safeMax - safeMin <= 12 ? (
        <div className={s.toolbarGroup} role="group" aria-label="Ayahs in current range">
          {Array.from({ length: safeMax - safeMin + 1 }, (_, idx) => safeMin + idx).map(
            (ayahNum) => (
              <button
                key={ayahNum}
                type="button"
                onClick={() => onJumpToAyah(ayahNum)}
                className={`${s.pillBtn} ${safeCurrentAyah === ayahNum ? s.pillBtnActive : ""}`}
              >
                {ayahNum}
              </button>
            ),
          )}
        </div>
      ) : null}

      {currentStage.id === "connect" && connectBounds.isRangeLink ? (
        <div className={s.guidedConnectBox}>
          <div className={s.guidedConnectRow}>
            <span className={s.journeySummary}>
              Connected passage · {connectBounds.from}–{connectBounds.to}
            </span>
            <button
              type="button"
              onClick={() => onPlayConnectedPassage(connectBounds.from, connectBounds.to)}
              className={s.secondaryBtn}
            >
              <Play size={14} />
              Listen {connectBounds.from}–{connectBounds.to}
            </button>
          </div>
          {connectedVersesSlice.length > 1 ? (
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

      {showQuickCheck ? (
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
      ) : null}
    </section>
  );
}

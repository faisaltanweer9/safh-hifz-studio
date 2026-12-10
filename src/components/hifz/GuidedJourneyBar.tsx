"use client";

import React from "react";
import { Check, ChevronLeft, ChevronRight, FastForward, LogOut, Sparkles } from "lucide-react";

import {
  GUIDED_STAGES,
  type GuidedSessionOutcome,
  type GuidedSessionStageId,
} from "@/lib/hifz-engine";

import s from "./HifzStudio.module.css";

interface GuidedJourneyBarProps {
  active: boolean;
  completed: boolean;
  stageIndex: number;
  skippedStages: GuidedSessionStageId[];
  rangeStart: number;
  rangeEnd: number;
  loopTarget: number;
  totalVerses: number;
  outcome: GuidedSessionOutcome;
  consistencyRecorded: boolean;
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
  onExitGuided: () => void;
}

export default function GuidedJourneyBar({
  active,
  completed,
  stageIndex,
  skippedStages,
  rangeStart,
  rangeEnd,
  loopTarget,
  totalVerses,
  outcome,
  consistencyRecorded,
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
  onExitGuided,
}: GuidedJourneyBarProps) {
  if (completed) {
    return (
      <section className={s.completionCard} aria-label="Guided session completion summary">
        <div className={s.journeyHeader}>
          <div>
            <span className={s.sectionLabel}>GUIDED SESSION COMPLETE</span>
            <h2 className={s.completionHeading}>Honest Practice Summary</h2>
            <p className={s.journeySummary}>
              Range {rangeStart}–{rangeEnd} · {loopTarget}× target repetitions · skipped stages do
              not count as independent recall.
            </p>
          </div>
          <div className={s.toolbarGroup}>
            <button
              type="button"
              onClick={onRecordConsistency}
              disabled={consistencyRecorded || outcome.ayahsStudied === 0}
              className={s.primaryBtn}
            >
              <Sparkles size={14} />
              {consistencyRecorded
                ? "Logged in Oasis Consistency"
                : "Log to Oasis Consistency"}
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
      </section>
    );
  }

  if (!active) {
    return (
      <section className={s.journeyCard} aria-label="Guided memorisation session setup">
        <div className={s.journeyHeader}>
          <div>
            <span className={s.sectionLabel}>GUIDED SIX-STAGE SESSION</span>
            <h2 className={s.journeyTitle}>Listen → Understand → Memorise → Recall → Verify → Retain</h2>
            <p className={s.journeySummary}>
              Configure an ayah range and loop cadence. You can skip, revisit, or exit stages at
              any time.
            </p>
          </div>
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
            STAGE {currentStage.order} OF {GUIDED_STAGES.length} · AYAHS {rangeStart}–{rangeEnd}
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
          <button type="button" onClick={onExitGuided} className={s.secondaryBtn} aria-label="Exit guided journey">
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
    </section>
  );
}

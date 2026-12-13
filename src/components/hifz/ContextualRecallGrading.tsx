"use client";

import React from "react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  RotateCcw,
  Sparkles,
} from "lucide-react";

import {
  didModeProvideAssistance,
  formatReviewDueDate,
  getReviewChoiceLabel,
  REVIEW_CHOICE_META,
  type RecallLevel,
  type ReviewChoiceMeta,
  type ReviewRating,
  type VerseReviewRecord,
} from "@/lib/hifz-engine";
import s from "./HifzStudio.module.css";

interface ContextualRecallGradingProps {
  verseKey: string;
  recallLevel: RecallLevel;
  isRevealedForCompare: boolean;
  isAssistedAttempt: boolean;
  savedRating: ReviewRating | null;
  reviewRecord?: VerseReviewRecord;
  hasNextAyah?: boolean;
  continueLabel?: string;
  hideInlineRevealButton?: boolean;
  hideHeaderToggle?: boolean;
  onHideCard?: () => void;
  onSwitchToRecall?: () => void;
  onRevealToCompare: () => void;
  onSelectGrade: (rating: ReviewRating) => void;
  onStartFreshAttempt: () => void;
  onContinueNext?: () => void;
}

function renderChoiceIcon(tone: ReviewChoiceMeta["tone"]) {
  switch (tone) {
    case "again":
      return <RotateCcw size={14} strokeWidth={1.85} />;
    case "hard":
      return <AlertCircle size={14} strokeWidth={1.85} />;
    case "good":
      return <Check size={14} strokeWidth={1.85} />;
    case "easy":
      return <Sparkles size={14} strokeWidth={1.85} />;
  }
}

export default function ContextualRecallGrading({
  verseKey,
  recallLevel,
  isRevealedForCompare,
  isAssistedAttempt,
  savedRating,
  reviewRecord,
  hasNextAyah = false,
  continueLabel = "Next",
  hideInlineRevealButton = false,
  hideHeaderToggle = false,
  onHideCard,
  onSwitchToRecall,
  onRevealToCompare,
  onSelectGrade,
  onStartFreshAttempt,
  onContinueNext,
}: ContextualRecallGradingProps) {
  const assistanceUsed = isAssistedAttempt || didModeProvideAssistance(recallLevel);

  // Soft, unobtrusive confirmation when revisiting an already-rated ayah or finishing last ayah
  if (savedRating) {
    const label = getReviewChoiceLabel(savedRating);
    const nextDateLabel = formatReviewDueDate(reviewRecord?.dueAt, reviewRecord?.intervalDays);

    return (
      <div className={s.gradeSection} onClick={(e) => e.stopPropagation()}>
        <div className={s.gradeConfirmedRow} role="status" aria-live="polite">
          <div className={s.gradeConfirmedMeta}>
            <span className={s.gradeInfo}>
              <Check
                size={13}
                strokeWidth={2}
                style={{ color: "var(--status-success)", verticalAlign: "text-bottom", marginRight: 5 }}
              />
              Rated <strong>{label}</strong> · Next review {nextDateLabel}
            </span>
          </div>

          <div className={s.gradeConfirmActions}>
            <button
              type="button"
              onClick={onStartFreshAttempt}
              className={s.ghostBtn}
            >
              Rate again
            </button>
            {hasNextAyah && onContinueNext ? (
              <button
                type="button"
                onClick={onContinueNext}
                className={s.secondaryBtn}
              >
                <span>{continueLabel}</span>
                <ArrowRight size={13} />
              </button>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  // Steps 1–3: When text is intentionally hidden/masked, prompt recall first before revealing to compare
  if (recallLevel !== "visible" && !isRevealedForCompare) {
    return (
      <div className={s.gradeSection} onClick={(e) => e.stopPropagation()}>
        <div className={s.gradePromptRow}>
          <div className={s.gradePromptText}>
            <strong>Recite {verseKey} from memory</strong>
            <span className={s.gradeInfo}>
              {assistanceUsed
                ? "Hints used during this try (saved as practised with hints)."
                : hideInlineRevealButton
                  ? "Use First Word or Voice Hint above if needed, then tap Reveal & check."
                  : "No hints used — reveal when finished to check your recitation."}
            </span>
          </div>

          {!hideInlineRevealButton ? (
            <button
              type="button"
              onClick={onRevealToCompare}
              className={s.primaryBtn}
              aria-label={`Reveal ayah ${verseKey} and compare`}
            >
              <Eye size={14} />
              <span>Reveal and compare</span>
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  // Step 4: Direct clean 4-grade self-assessment (also accessible right below visible study verse)
  return (
    <div className={s.gradeSection} onClick={(e) => e.stopPropagation()}>
      <div className={s.gradeHeaderLine}>
        <span className={s.gradeInfo}>
          {recallLevel === "visible"
            ? "How well did you remember this verse?"
            : `Check your recitation carefully, then choose a rating (${
                assistanceUsed ? "with hints" : "from memory"
              }):`}
        </span>
        {!hideHeaderToggle && recallLevel === "visible" && onSwitchToRecall ? (
          <button
            type="button"
            onClick={onSwitchToRecall}
            className={s.secondaryBtn}
            aria-label={`Hide ayah ${verseKey} and test from memory`}
          >
            <span>Hide text &amp; test</span>
            <ArrowRight size={13} />
          </button>
        ) : !hideHeaderToggle && recallLevel !== "visible" && isRevealedForCompare && onHideCard ? (
          <button
            type="button"
            onClick={onHideCard}
            className={s.secondaryBtn}
            aria-label={`Hide ayah ${verseKey} back into flashcard`}
          >
            <EyeOff size={13} />
            <span>Hide card</span>
          </button>
        ) : null}
      </div>

      <div className={s.gradeChoicesGrid} role="group" aria-label={`Assess recall for ${verseKey}`}>
        {REVIEW_CHOICE_META.map((choice) => {
          const shortTitle =
            choice.tone === "again"
              ? "Again"
              : choice.tone === "hard"
                ? "Hard"
                : choice.tone === "good"
                  ? "Good"
                  : "Easy";
          const toneClass =
            choice.tone === "again"
              ? s.gradeCardAgain
              : choice.tone === "hard"
                ? s.gradeCardHard
                : choice.tone === "good"
                  ? s.gradeCardGood
                  : s.gradeCardEasy;

          return (
            <button
              key={choice.rating}
              type="button"
              onClick={() => onSelectGrade(choice.rating)}
              className={`${s.gradeChoiceCard} ${toneClass}`}
            >
              <span className={s.gradeChoiceHead}>
                {renderChoiceIcon(choice.tone)}
                <strong>{shortTitle}</strong>
              </span>
              <span className={s.gradeChoiceDesc}>{choice.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

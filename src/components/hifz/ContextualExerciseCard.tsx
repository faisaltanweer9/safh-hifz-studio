"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Play,
  RotateCcw,
  Undo2,
  XCircle,
} from "lucide-react";

import type { ChapterSummary, HifzVerseItem } from "@/lib/hifz-data";
import type { GuidedSessionStageId, ScriptVariant } from "@/lib/hifz-engine";
import {
  buildClozeWordChallenge,
  buildListenSelectChallenge,
  buildMutashabihatChallenge,
  buildSequenceTileChallenge,
  buildSpotterChallenge,
  type ExerciseAttemptRecord,
  type ExerciseEvidenceType,
  type ExerciseOutcome,
  type ExerciseType,
} from "@/lib/hifz-exam";

import s from "./HifzStudio.module.css";

interface ContextualExerciseCardProps {
  stageId: GuidedSessionStageId;
  verses: HifzVerseItem[];
  activeVerseIndex: number;
  chapter: ChapterSummary | undefined;
  chapters: ChapterSummary[];
  scriptVariant: ScriptVariant;
  sessionId: string;
  onPlayAudioUrl: (audioUrl: string | null) => void;
  onRecordAttempt: (attempt: ExerciseAttemptRecord) => void;
  onCreateTargetedPractice: (input: {
    verseKey: string;
    exerciseType: ExerciseType;
    reason: string;
  }) => void;
}

const STAGE_EXERCISE_ELIGIBLE = new Set<GuidedSessionStageId>([
  "listen",
  "memorise",
  "recall",
  "verify",
]);

export default function ContextualExerciseCard({
  stageId,
  verses,
  activeVerseIndex,
  chapter,
  chapters,
  scriptVariant,
  sessionId,
  onPlayAudioUrl,
  onRecordAttempt,
  onCreateTargetedPractice,
}: ContextualExerciseCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [seed, setSeed] = useState(1);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [selectedTileIds, setSelectedTileIds] = useState<string[]>([]);
  const [submittedState, setSubmittedState] = useState<"idle" | "correct" | "incorrect">("idle");
  const [firstAttemptRecordedFor, setFirstAttemptRecordedFor] = useState<Record<string, boolean>>(
    {},
  );
  const [audioPlayed, setAudioPlayed] = useState(false);

  const safeChapter: ChapterSummary = useMemo(
    () =>
      chapter ?? {
        id: 67,
        nameSimple: "Al-Mulk",
        nameArabic: "الملك",
        translatedName: "The Sovereignty",
        versesCount: verses.length || 30,
        revelationPlace: "makkah",
      },
    [chapter, verses.length],
  );

  const exercisePayload = useMemo(() => {
    if (!STAGE_EXERCISE_ELIGIBLE.has(stageId) || verses.length === 0) {
      return null;
    }
    const safeIdx = Math.max(0, Math.min(verses.length - 1, activeVerseIndex));
    const activeVerse = verses[safeIdx];

    if (stageId === "listen") {
      const challenge = buildListenSelectChallenge(verses, safeIdx, seed, scriptVariant);
      if (!challenge) return null;
      return {
        kind: "listen-select" as const,
        evidenceType: "auditory-recognition" as ExerciseEvidenceType,
        verseKeys: [challenge.verseKey],
        questionId: challenge.questionId,
        title: "Listen & Select (Optional Check)",
        prompt: "Play the Qari clip and select the matching ayah.",
        challenge,
      };
    }

    if (stageId === "memorise") {
      const challenge = buildSequenceTileChallenge(activeVerse, seed, scriptVariant);
      if (challenge.orderedChunks.length < 2) return null;
      return {
        kind: "verse-builder" as const,
        evidenceType: "assisted-reconstruction" as ExerciseEvidenceType,
        verseKeys: [challenge.verseKey],
        questionId: `verse-builder:${challenge.verseKey}:${seed}`,
        title: "Verse Builder (Optional Check)",
        prompt: "Arrange the authentic tiles from right to left to reconstruct this ayah.",
        challenge,
      };
    }

    if (stageId === "recall") {
      const challenge = buildClozeWordChallenge(verses, safeIdx, seed, scriptVariant);
      if (!challenge) return null;
      return {
        kind: "missing-words" as const,
        evidenceType: "partial-retrieval" as ExerciseEvidenceType,
        verseKeys: [challenge.verseKey],
        questionId: `missing-words:${challenge.verseKey}:${seed}`,
        title: "Complete the Missing Word (Optional Check)",
        prompt: "Choose the authentic Quranic word missing from this passage.",
        challenge,
      };
    }

    const mutashabihat = buildMutashabihatChallenge(verses, safeIdx, seed, scriptVariant);
    if (mutashabihat) {
      return {
        kind: "mutashabihat" as const,
        evidenceType: "discrimination" as ExerciseEvidenceType,
        verseKeys: [mutashabihat.verseKey, mutashabihat.similarVerseKey],
        questionId: mutashabihat.questionId,
        title: "Mutashabihat Check (Optional)",
        prompt: mutashabihat.promptLabel,
        challenge: mutashabihat,
      };
    }

    const spotter = buildSpotterChallenge(
      verses,
      safeChapter,
      chapters,
      safeIdx,
      seed * 2,
      scriptVariant,
    );
    if (!spotter) return null;
    return {
      kind: "continue-ayah" as const,
      evidenceType: "transition-recognition" as ExerciseEvidenceType,
      verseKeys: [spotter.anchorKey],
      questionId: `spotter:${spotter.kind}:${spotter.anchorKey}:${seed}`,
      title:
        spotter.kind === "next-ayah"
          ? "Continue the Ayah (Optional Check)"
          : "Identify the Surah (Optional Check)",
      prompt: spotter.promptLabel,
      challenge: spotter,
    };
  }, [stageId, verses, activeVerseIndex, seed, scriptVariant, safeChapter, chapters]);

  if (!exercisePayload) {
    return null;
  }

  const resetInputs = (nextSeed = seed) => {
    setSelectedOption(null);
    setSelectedTileIds([]);
    setSubmittedState("idle");
    setAudioPlayed(false);
    if (nextSeed !== seed) {
      setSeed(nextSeed);
    }
  };

  const hasValidInput =
    exercisePayload.kind === "verse-builder"
      ? selectedTileIds.length === exercisePayload.challenge.shuffledChunks.length
      : selectedOption !== null;

  const handleCheck = () => {
    if (!hasValidInput || submittedState !== "idle") return;

    let isCorrect = false;
    if (exercisePayload.kind === "verse-builder") {
      const built = selectedTileIds.map(
        (id) =>
          exercisePayload.challenge.shuffledChunks.find((chunk) => chunk.id === id)?.text ?? "",
      );
      isCorrect = built.every(
        (chunkText, idx) => chunkText === exercisePayload.challenge.orderedChunks[idx],
      );
    } else if (exercisePayload.kind === "missing-words") {
      isCorrect = selectedOption === exercisePayload.challenge.missingWord;
    } else {
      isCorrect = selectedOption === exercisePayload.challenge.correctOptionId;
    }

    const outcome: ExerciseOutcome = isCorrect ? "correct" : "incorrect";
    const isFirst = !firstAttemptRecordedFor[exercisePayload.questionId];

    setSubmittedState(isCorrect ? "correct" : "incorrect");
    setFirstAttemptRecordedFor((prev) => ({
      ...prev,
      [exercisePayload.questionId]: true,
    }));

    const attempt: ExerciseAttemptRecord = {
      attemptId: `${sessionId}:${exercisePayload.questionId}:${isFirst ? "first" : "retry"}`,
      questionId: exercisePayload.questionId,
      exerciseType: exercisePayload.kind,
      verseKeys: exercisePayload.verseKeys,
      outcome,
      evidenceType: exercisePayload.evidenceType,
      hintsUsed: 0,
      revealedBeforeAnswer: false,
      audioAssisted: exercisePayload.kind === "listen-select" || audioPlayed,
      isFirstAttempt: isFirst,
      timestamp: new Date().toISOString(),
      sessionId,
    };
    onRecordAttempt(attempt);

    if (!isCorrect) {
      const targetKey = exercisePayload.verseKeys[0] ?? `${safeChapter.id}:1`;
      onCreateTargetedPractice({
        verseKey: targetKey,
        exerciseType: exercisePayload.kind,
        reason: `Missed contextual ${exercisePayload.title.replace(" (Optional Check)", "")} during guided practice.`,
      });
    }
  };

  const arabicClass = scriptVariant === "indopak" ? "arabic-script-indopak" : "arabic-script";

  return (
    <div className={s.exerciseCard}>
      <div className={s.exerciseHeader}>
        <div>
          <span className={s.sectionLabel}>SHARED PRACTICE ENGINE · OPTIONAL CHECK</span>
          <h3 className={s.exerciseTitle}>{exercisePayload.title}</h3>
        </div>
        <button
          type="button"
          className={s.secondaryBtn}
          aria-expanded={expanded}
          onClick={() => setExpanded((prev) => !prev)}
        >
          {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          {expanded ? "Hide Check" : "Open Quick Check"}
        </button>
      </div>

      {expanded ? (
        <div className={s.exerciseBody}>
          <p className={s.journeySummary}>{exercisePayload.prompt}</p>

          {exercisePayload.kind === "listen-select" ? (
            <>
              <div>
                <button
                  type="button"
                  className={s.secondaryBtn}
                  onClick={() => {
                    setAudioPlayed(true);
                    onPlayAudioUrl(exercisePayload.challenge.audioUrl);
                  }}
                >
                  <Play size={14} />
                  Play Ayah Clip
                </button>
              </div>
              <div className={s.exerciseOptionsGrid}>
                {exercisePayload.challenge.options.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={submittedState !== "idle"}
                    onClick={() => setSelectedOption(opt.id)}
                    className={`${s.exerciseOptionBtn} ${
                      selectedOption === opt.id ? s.exerciseOptionSelected : ""
                    }`}
                  >
                    <span className={`${arabicClass} ${s.exerciseArabicOption}`}>
                      {opt.arabicText}
                    </span>
                    {submittedState !== "idle" ? (
                      <span className={s.sectionLabel}>{opt.revealLabel}</span>
                    ) : null}
                  </button>
                ))}
              </div>
            </>
          ) : null}

          {exercisePayload.kind === "verse-builder" ? (
            <>
              <div className={s.tileDropzone} aria-label="Selected word sequence">
                {selectedTileIds.length === 0 ? (
                  <span className={s.audioSub}>Tap tiles below in Quranic RTL order…</span>
                ) : (
                  selectedTileIds.map((tileId) => {
                    const chunk = exercisePayload.challenge.shuffledChunks.find(
                      (c) => c.id === tileId,
                    );
                    if (!chunk) return null;
                    return (
                      <button
                        key={chunk.id}
                        type="button"
                        disabled={submittedState !== "idle"}
                        onClick={() =>
                          setSelectedTileIds((prev) => prev.filter((id) => id !== chunk.id))
                        }
                        className={`${s.tileBtn} ${s.tileBtnSelected}`}
                      >
                        <span className={arabicClass}>{chunk.text}</span>
                      </button>
                    );
                  })
                )}
              </div>

              <div className={s.tilePool}>
                {exercisePayload.challenge.shuffledChunks.map((chunk) => {
                  const isUsed = selectedTileIds.includes(chunk.id);
                  return (
                    <button
                      key={chunk.id}
                      type="button"
                      disabled={isUsed || submittedState !== "idle"}
                      onClick={() => setSelectedTileIds((prev) => [...prev, chunk.id])}
                      className={s.tileBtn}
                    >
                      <span className={arabicClass}>{chunk.text}</span>
                    </button>
                  );
                })}
              </div>

              {submittedState === "idle" ? (
                <div className={s.toolbarGroup}>
                  <button
                    type="button"
                    disabled={selectedTileIds.length === 0}
                    onClick={() => setSelectedTileIds((prev) => prev.slice(0, -1))}
                    className={s.secondaryBtn}
                  >
                    <Undo2 size={13} />
                    Undo
                  </button>
                  <button
                    type="button"
                    disabled={selectedTileIds.length === 0}
                    onClick={() => setSelectedTileIds([])}
                    className={s.secondaryBtn}
                  >
                    <RotateCcw size={13} />
                    Reset
                  </button>
                </div>
              ) : null}
            </>
          ) : null}

          {exercisePayload.kind === "missing-words" ? (
            <>
              <div className={s.clozePromptBox}>
                <p className={`${arabicClass} ${s.exerciseArabicPrompt}`}>
                  {exercisePayload.challenge.prefixWords}{" "}
                  <span className={s.clozeBlank}>
                    {submittedState !== "idle"
                      ? exercisePayload.challenge.missingWord
                      : "______"}
                  </span>{" "}
                  {exercisePayload.challenge.suffixWords}
                </p>
              </div>
              <div className={s.exerciseOptionsGrid}>
                {exercisePayload.challenge.options.map((wordOption) => (
                  <button
                    key={wordOption}
                    type="button"
                    disabled={submittedState !== "idle"}
                    onClick={() => setSelectedOption(wordOption)}
                    className={`${s.exerciseOptionBtn} ${
                      selectedOption === wordOption ? s.exerciseOptionSelected : ""
                    }`}
                  >
                    <span className={`${arabicClass} ${s.exerciseArabicOption}`}>{wordOption}</span>
                  </button>
                ))}
              </div>
            </>
          ) : null}

          {exercisePayload.kind === "mutashabihat" ? (
            <>
              <div className={s.clozePromptBox}>
                <p className={`${arabicClass} ${s.exerciseArabicPrompt}`}>
                  {exercisePayload.challenge.focusDifference}
                </p>
              </div>
              <div className={s.exerciseOptionsGrid}>
                {exercisePayload.challenge.options.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={submittedState !== "idle"}
                    onClick={() => setSelectedOption(opt.id)}
                    className={`${s.exerciseOptionBtn} ${
                      selectedOption === opt.id ? s.exerciseOptionSelected : ""
                    }`}
                  >
                    <span className={`${arabicClass} ${s.exerciseArabicOption}`}>
                      {opt.arabicText}
                    </span>
                    {submittedState !== "idle" ? (
                      <span className={s.sectionLabel}>{opt.revealLabel}</span>
                    ) : null}
                  </button>
                ))}
              </div>
            </>
          ) : null}

          {exercisePayload.kind === "continue-ayah" ? (
            <>
              <div className={s.clozePromptBox}>
                <p className={`${arabicClass} ${s.exerciseArabicPrompt}`}>
                  {exercisePayload.challenge.anchorArabic}
                </p>
              </div>
              <div className={s.exerciseOptionsGrid}>
                {exercisePayload.challenge.options.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={submittedState !== "idle"}
                    onClick={() => setSelectedOption(opt.id)}
                    className={`${s.exerciseOptionBtn} ${
                      selectedOption === opt.id ? s.exerciseOptionSelected : ""
                    }`}
                  >
                    <span className={`${arabicClass} ${s.exerciseArabicOption}`}>
                      {opt.primary}
                    </span>
                    {submittedState !== "idle" && opt.revealLabel ? (
                      <span className={s.sectionLabel}>{opt.revealLabel}</span>
                    ) : null}
                  </button>
                ))}
              </div>
            </>
          ) : null}

          <div className={s.exerciseActionsRow}>
            {submittedState === "idle" ? (
              <button
                type="button"
                disabled={!hasValidInput}
                onClick={handleCheck}
                className={s.primaryBtn}
              >
                Check
              </button>
            ) : (
              <div className={s.exerciseFeedbackWrap}>
                <div
                  className={`${s.exerciseFeedbackBanner} ${
                    submittedState === "correct"
                      ? s.exerciseFeedbackCorrect
                      : s.exerciseFeedbackIncorrect
                  }`}
                  role="status"
                >
                  {submittedState === "correct" ? (
                    <CheckCircle2 size={16} />
                  ) : (
                    <XCircle size={16} />
                  )}
                  <div>
                    <strong>
                      {submittedState === "correct"
                        ? `Authentic match verified (${exercisePayload.verseKeys[0]}).`
                        : `Needs another pass (${exercisePayload.verseKeys[0]}).`}
                    </strong>
                    <div className={s.audioSub}>
                      {submittedState === "correct"
                        ? "Recorded as practice evidence — recognition checks do not auto-mark verses Mastered."
                        : "Queued for targeted review; scheduled interval unchanged."}
                    </div>
                  </div>
                </div>
                <div className={s.toolbarGroup}>
                  <button
                    type="button"
                    onClick={() => resetInputs(seed)}
                    className={s.secondaryBtn}
                  >
                    <RotateCcw size={13} />
                    Retry
                  </button>
                  <button
                    type="button"
                    onClick={() => resetInputs(seed + 1)}
                    className={s.secondaryBtn}
                  >
                    <HelpCircle size={13} />
                    Next Sample
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

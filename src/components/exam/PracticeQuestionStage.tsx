"use client";

import React from "react";
import { motion } from "framer-motion";
import {
  Check,
  Eye,
  EyeOff,
  HelpCircle,
  Mic,
  MicOff,
  Play,
  RotateCcw,
  Undo2,
  Volume2,
} from "lucide-react";

import type { ScriptVariant } from "@/lib/hifz-engine";
import type { PracticeQuestion, VoiceMatchResult } from "@/lib/hifz-exam";

import m from "./MemoryLab.module.css";

interface PracticeQuestionStageProps {
  question: PracticeQuestion;
  scriptVariant: ScriptVariant;
  arabicFontRem: number;
  submitted: boolean;
  selectedTileIds: string[];
  selectedOptionId: string | null;
  showHint: boolean;
  audioError: string | null;
  spokenText: string;
  voiceShowTarget: boolean;
  voiceResult: VoiceMatchResult | null;
  isListening: boolean;
  speechSupported: boolean;
  onToggleHint: () => void;
  onPlayAudio: (audioUrl: string | null, isAnswerRevealAssistance: boolean) => void;
  onToggleTile: (tileId: string) => void;
  onUndoTile: () => void;
  onResetTiles: () => void;
  onSelectOption: (optionId: string) => void;
  onChangeSpokenText: (val: string) => void;
  onToggleVoiceTarget: () => void;
  onToggleMicrophone: () => void;
  onMarkUncertain: () => void;
}

export default function PracticeQuestionStage({
  question,
  scriptVariant,
  arabicFontRem,
  submitted,
  selectedTileIds,
  selectedOptionId,
  showHint,
  audioError,
  spokenText,
  voiceShowTarget,
  voiceResult,
  isListening,
  speechSupported,
  onToggleHint,
  onPlayAudio,
  onToggleTile,
  onUndoTile,
  onResetTiles,
  onSelectOption,
  onChangeSpokenText,
  onToggleVoiceTarget,
  onToggleMicrophone,
  onMarkUncertain,
}: PracticeQuestionStageProps) {
  const arabicClass = scriptVariant === "indopak" ? "arabic-script-indopak" : "arabic-script";
  const clampedFontRem = Math.max(1.9, Math.min(2.85, arabicFontRem));

  return (
    <div className={m.sessionStage}>
      <div className={m.questionHead}>
        <div>
          <span className={m.eyebrow}>{question.skillLabel}</span>
          <h1 className={m.questionTitle}>{question.promptTitle}</h1>
        </div>

        {question.hintText && !submitted ? (
          <button
            type="button"
            onClick={onToggleHint}
            aria-expanded={showHint}
            className={m.ghostBtn}
          >
            <HelpCircle size={15} />
            <span>{showHint ? "Hide hint" : "Hint"}</span>
          </button>
        ) : null}
      </div>

      {showHint && question.hintText ? (
        <div className={m.hintBanner}>{question.hintText}</div>
      ) : null}

      {/* 1. VERSE BUILDER (P0) */}
      {question.exerciseType === "verse-builder" ? (
        <>
          <div className={m.tileDropzone} aria-label="Selected Quranic word order">
              {selectedTileIds.length === 0 ? (
                <span className={m.tilePlaceholder}>
                  Tap authentic Arabic tiles below from right to left…
                </span>
              ) : (
                selectedTileIds.map((tileId) => {
                  const tile = question.challenge.shuffledChunks.find((c) => c.id === tileId);
                  if (!tile) return null;
                  return (
                    <motion.button
                      key={tile.id}
                      initial={{ scale: 0.96, opacity: 0.75 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                      type="button"
                      disabled={submitted}
                      onClick={() => onToggleTile(tile.id)}
                      className={`${arabicClass} ${m.tileBtn} ${m.tileBtnPlaced}`}
                    >
                      {tile.text}
                    </motion.button>
                  );
                })
              )}
            </div>

            <div className={m.tileBank}>
              {question.challenge.shuffledChunks.map((tile) => {
                const isUsed = selectedTileIds.includes(tile.id);
                return (
                  <button
                    key={tile.id}
                    type="button"
                    disabled={isUsed || submitted}
                    onClick={() => onToggleTile(tile.id)}
                    className={`${arabicClass} ${m.tileBtn}`}
                  >
                    {tile.text}
                  </button>
                );
              })}
            </div>

          <div className={m.tileUtilityRow}>
            {!submitted ? (
              <>
                <button
                  type="button"
                  disabled={selectedTileIds.length === 0}
                  onClick={onUndoTile}
                  className={m.secondaryBtn}
                >
                  <Undo2 size={14} />
                  Undo
                </button>
                <button
                  type="button"
                  disabled={selectedTileIds.length === 0}
                  onClick={onResetTiles}
                  className={m.secondaryBtn}
                >
                  <RotateCcw size={14} />
                  Reset
                </button>
              </>
            ) : null}
            {question.challenge.audioUrl ? (
              <button
                type="button"
                onClick={() => onPlayAudio(question.challenge.audioUrl, true)}
                className={m.ghostBtn}
              >
                <Volume2 size={14} />
                Listen (records assistance)
              </button>
            ) : null}
          </div>
        </>
      ) : null}

      {/* 2. LISTEN & SELECT (P0 — Intrinsic audio is NOT marked as hint/assisted) */}
      {question.exerciseType === "listen-select" ? (
        <>
          <div className={m.audioClueBox}>
            <button
              type="button"
              onClick={() => onPlayAudio(question.challenge.audioUrl, false)}
              className={m.primaryBtn}
            >
              <Play size={16} />
              <span>Play Recitation</span>
            </button>
            <span className={m.audioWaveHint}>
              {audioError ? audioError : "Listen cleanly and choose the matching authentic ayah."}
            </span>
          </div>

          <div className={m.choiceList} role="radiogroup" aria-label="Matching ayah options">
            {question.challenge.options.map((opt) => {
              const isSelected = selectedOptionId === opt.id;
              const isCorrect = opt.id === question.challenge.correctOptionId;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={submitted}
                  onClick={() => onSelectOption(opt.id)}
                  className={`${m.choiceBtn} ${
                    !submitted && isSelected
                      ? m.choiceBtnSelected
                      : submitted && isCorrect
                        ? m.choiceBtnCorrect
                        : submitted && isSelected && !isCorrect
                          ? m.choiceBtnIncorrect
                          : ""
                  }`}
                >
                  <span className={m.choiceRadioMark} aria-hidden="true">
                    {isSelected ? <Check size={12} color="var(--accent-ink)" /> : null}
                  </span>
                  <span className={`${arabicClass} ${m.choiceArabicText}`}>
                    {opt.arabicText}
                  </span>
                  {submitted ? <span className={m.choiceRevealTag}>{opt.revealLabel}</span> : null}
                </button>
              );
            })}
          </div>
        </>
      ) : null}

      {/* 3. CONTINUE AYAH (P0) & IDENTIFY SURAH (P1) */}
      {question.exerciseType === "continue-ayah" ||
      question.exerciseType === "identify-surah" ? (
        <>
          <div className={m.quranPromptCard}>
            <p
              className={`${arabicClass} ${m.quranTextDisplay}`}
              style={{ fontSize: `${clampedFontRem}rem` }}
            >
              {question.challenge.anchorArabic}
            </p>
          </div>

          <div className={m.choiceList} role="radiogroup" aria-label="Answer choices">
            {question.challenge.options.map((opt) => {
              const isSelected = selectedOptionId === opt.id;
              const isCorrect = opt.id === question.challenge.correctOptionId;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={submitted}
                  onClick={() => onSelectOption(opt.id)}
                  className={`${m.choiceBtn} ${
                    !submitted && isSelected
                      ? m.choiceBtnSelected
                      : submitted && isCorrect
                        ? m.choiceBtnCorrect
                        : submitted && isSelected && !isCorrect
                          ? m.choiceBtnIncorrect
                          : ""
                  }`}
                >
                  <span className={m.choiceRadioMark} aria-hidden="true">
                    {isSelected ? <Check size={12} color="var(--accent-ink)" /> : null}
                  </span>
                  <span
                    className={
                      question.exerciseType === "continue-ayah"
                        ? `${arabicClass} ${m.choiceArabicText}`
                        : m.choiceArabicText
                    }
                    style={
                      question.exerciseType === "identify-surah"
                        ? { direction: "ltr", textAlign: "left", fontSize: "0.95rem" }
                        : undefined
                    }
                  >
                    {opt.primary}
                  </span>
                  {submitted && opt.revealLabel ? (
                    <span className={m.choiceRevealTag}>{opt.revealLabel}</span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </>
      ) : null}

      {/* 4. MUTASHABIHAT (P0) */}
      {question.exerciseType === "mutashabihat" ? (
        <>
          <div className={m.quranPromptCard}>
            <p
              className={`${arabicClass} ${m.quranTextDisplay}`}
              style={{ fontSize: `${Math.max(1.65, clampedFontRem - 0.2)}rem` }}
            >
              {question.challenge.focusDifference}
            </p>
          </div>

          <div className={m.choiceList} role="radiogroup" aria-label="Mutashabihat options">
            {question.challenge.options.map((opt) => {
              const isSelected = selectedOptionId === opt.id;
              const isCorrect = opt.id === question.challenge.correctOptionId;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={submitted}
                  onClick={() => onSelectOption(opt.id)}
                  className={`${m.choiceBtn} ${
                    !submitted && isSelected
                      ? m.choiceBtnSelected
                      : submitted && isCorrect
                        ? m.choiceBtnCorrect
                        : submitted && isSelected && !isCorrect
                          ? m.choiceBtnIncorrect
                          : ""
                  }`}
                >
                  <span className={m.choiceRadioMark} aria-hidden="true">
                    {isSelected ? <Check size={12} color="var(--accent-ink)" /> : null}
                  </span>
                  <span className={`${arabicClass} ${m.choiceArabicText}`}>{opt.arabicText}</span>
                  {submitted ? <span className={m.choiceRevealTag}>{opt.revealLabel}</span> : null}
                </button>
              );
            })}
          </div>
        </>
      ) : null}

      {/* 5. MISSING WORDS (P0) */}
      {question.exerciseType === "missing-words" ? (
        <>
          <div className={m.quranPromptCard}>
            <p
              className={`${arabicClass} ${m.quranTextDisplay}`}
              style={{ fontSize: `${clampedFontRem}rem` }}
            >
              {question.challenge.prefixWords}{" "}
              <span
                className={m.clozeBlank}
                style={submitted ? { borderBottomColor: "transparent" } : undefined}
                aria-label={submitted ? question.challenge.missingWord : "Blank word"}
              >
                {submitted ? question.challenge.missingWord : "\u00A0"}
              </span>{" "}
              {question.challenge.suffixWords}
            </p>
          </div>

          <div className={m.choiceList} role="radiogroup" aria-label="Missing word options">
            {question.challenge.options.map((wordOpt) => {
              const isSelected = selectedOptionId === wordOpt;
              const isCorrect = wordOpt === question.challenge.missingWord;
              return (
                <button
                  key={wordOpt}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={submitted}
                  onClick={() => onSelectOption(wordOpt)}
                  className={`${m.choiceBtn} ${
                    !submitted && isSelected
                      ? m.choiceBtnSelected
                      : submitted && isCorrect
                        ? m.choiceBtnCorrect
                        : submitted && isSelected && !isCorrect
                          ? m.choiceBtnIncorrect
                          : ""
                  }`}
                >
                  <span className={m.choiceRadioMark} aria-hidden="true">
                    {isSelected ? <Check size={12} color="var(--accent-ink)" /> : null}
                  </span>
                  <span className={`${arabicClass} ${m.choiceArabicText}`}>{wordOpt}</span>
                </button>
              );
            })}
          </div>
        </>
      ) : null}

      {/* 6. RECITE FROM MEMORY (Preserved Speech + Self-Report Fallback) */}
      {question.exerciseType === "recite-memory" ? (
        <>
          <div className={m.speechDisclosure} role="note">
            Word-sequence check only: browser speech recognition runs locally/via browser speech
            services and does not verify Tajweed, madd, ghunnah, or makharij. No microphone audio
            is recorded or saved by Safh.
          </div>

          {voiceShowTarget || submitted ? (
            <div className={m.quranPromptCard}>
              <p
                className={`${arabicClass} ${m.quranTextDisplay}`}
                style={{ fontSize: `${clampedFontRem}rem` }}
              >
                {scriptVariant === "indopak"
                  ? question.verse.textIndopak
                  : question.verse.textUthmani}
              </p>
            </div>
          ) : null}

          <div className={m.voiceControlsCol}>
            <div className={m.tileUtilityRow}>
              <button
                type="button"
                disabled={submitted}
                onClick={onToggleMicrophone}
                className={isListening ? m.primaryBtn : m.secondaryBtn}
              >
                {isListening ? <MicOff size={15} /> : <Mic size={15} />}
                <span>
                  {isListening
                    ? "Listening (ar-SA) — Tap to check"
                    : speechSupported
                      ? "Recite aloud (ar-SA)"
                      : "Mic unavailable — type Arabic below"}
                </span>
              </button>

              {!submitted ? (
                <button type="button" onClick={onToggleVoiceTarget} className={m.ghostBtn}>
                  {voiceShowTarget ? <EyeOff size={14} /> : <Eye size={14} />}
                  <span>{voiceShowTarget ? "Hide Ayah" : "Reveal Ayah (assisted)"}</span>
                </button>
              ) : null}

              {!submitted ? (
                <button type="button" onClick={onMarkUncertain} className={m.ghostBtn}>
                  Mark uncertain
                </button>
              ) : null}
            </div>

            <textarea
              aria-label="Arabic recitation text input"
              disabled={submitted}
              dir="auto"
              value={spokenText}
              onChange={(e) => onChangeSpokenText(e.target.value)}
              placeholder="Speak above or type Arabic words from memory…"
              className={m.arabicTextarea}
            />

            {voiceResult ? (
              <div className={m.quranPromptCard}>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, direction: "rtl" }}>
                  {voiceResult.wordResults.map((w, idx) => (
                    <span
                      key={idx}
                      className={arabicClass}
                      style={{
                        fontSize: "1.35rem",
                        color: w.matched ? "var(--status-success)" : "var(--status-mistake)",
                      }}
                    >
                      {w.word}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </>
      ) : null}
    </div>
  );
}

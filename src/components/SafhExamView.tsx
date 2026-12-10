"use client";

import Image from "next/image";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Mic,
  MicOff,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  XCircle,
} from "lucide-react";
import useSWR from "swr";

import type { ChapterSummary, HifzChapterPayload } from "@/lib/hifz-data";
import { RAMADAN_HIFZ_PRESETS } from "@/lib/hifz-engine";
import {
  buildClozeWordChallenge,
  buildSequenceTileChallenge,
  buildSpotterChallenge,
  scoreRecitationMatch,
  type ExamMode,
  type VoiceMatchResult,
} from "@/lib/hifz-exam";

import styles from "./starter-shell.module.css";

interface SafhExamViewProps {
  activeChapterId: number;
  onSelectChapter: (chapterId: number) => void;
  treesPlanted: number;
  totalDrops: number;
  onAddDrops: (drops: number, label: string) => void;
  onNotice: (message: string, type?: "success" | "error") => void;
  stylesMap: typeof styles;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const fetchJson = async <T,>(url: string): Promise<T> => {
  const res = await fetch(url, { credentials: "include" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json() as Promise<T>;
};

export default function SafhExamView({
  activeChapterId,
  onSelectChapter,
  treesPlanted,
  totalDrops,
  onAddDrops,
  onNotice,
  stylesMap,
}: SafhExamViewProps) {
  const [mode, setMode] = useState<ExamMode>("sequence");
  const [questionIndex, setQuestionIndex] = useState(0);
  const [examStreak, setExamStreak] = useState(0);
  const [examCorrect, setExamCorrect] = useState(0);
  const [examTotal, setExamTotal] = useState(0);

  // Mode 1: Sequence tile state
  const [selectedTileIds, setSelectedTileIds] = useState<string[]>([]);
  const [sequenceFeedback, setSequenceFeedback] = useState<"idle" | "correct" | "wrong">("idle");

  // Mode 2 & 3: Multiple choice state
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [choiceFeedback, setChoiceFeedback] = useState<"idle" | "correct" | "wrong">("idle");

  // Mode 4: Voice state
  const [speechSupported, setSpeechSupported] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [spokenText, setSpokenText] = useState("");
  const [voiceResult, setVoiceResult] = useState<VoiceMatchResult | null>(null);
  const [voiceShowTarget, setVoiceShowTarget] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  const { data: chaptersData } = useSWR<{ chapters: ChapterSummary[] }>(
    "/api/chapters",
    fetchJson,
    { revalidateOnFocus: false },
  );

  const { data: hifzData, isLoading } = useSWR<HifzChapterPayload>(
    `/api/hifz/${activeChapterId}?reciter=7&translation=20`,
    fetchJson,
    { keepPreviousData: true, revalidateOnFocus: false },
  );

  const verses = useMemo(() => hifzData?.verses ?? [], [hifzData?.verses]);
  const chapters = useMemo(() => chaptersData?.chapters ?? [], [chaptersData?.chapters]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const w = window as unknown as {
        SpeechRecognition?: new () => BrowserSpeechRecognition;
        webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
      };
      setSpeechSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
    }
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const resetQuestionUi = () => {
    setSelectedTileIds([]);
    setSequenceFeedback("idle");
    setSelectedOption(null);
    setChoiceFeedback("idle");
    setSpokenText("");
    setVoiceResult(null);
    setVoiceShowTarget(false);
    setIsListening(false);
    recognitionRef.current?.stop();
  };

  useEffect(() => {
    setQuestionIndex(0);
    resetQuestionUi();
  }, [activeChapterId, mode]);

  const currentVerse = verses.length ? verses[questionIndex % verses.length] : undefined;

  const sequenceChallenge = useMemo(
    () => (currentVerse ? buildSequenceTileChallenge(currentVerse, questionIndex + 1) : null),
    [currentVerse, questionIndex],
  );

  const clozeChallenge = useMemo(
    () => buildClozeWordChallenge(verses, questionIndex, questionIndex + 5),
    [verses, questionIndex],
  );

  const spotterChallenge = useMemo(() => {
    if (!hifzData?.chapter) return null;
    return buildSpotterChallenge(
      verses,
      hifzData.chapter,
      chapters,
      questionIndex,
      questionIndex + 2,
    );
  }, [verses, hifzData?.chapter, chapters, questionIndex]);

  const playClueAudio = (url: string | null | undefined) => {
    if (!url || !audioRef.current) {
      onNotice("Audio clue unavailable for this item.", "error");
      return;
    }
    audioRef.current.src = url;
    audioRef.current.play().catch(() => {
      onNotice("Tap Play again to enable browser audio.", "error");
    });
  };

  const advanceQuestion = () => {
    setQuestionIndex((prev) => prev + 1);
    resetQuestionUi();
  };

  // Handler 1: Duolingo Sequence Tile Match
  const handleToggleTile = (tileId: string) => {
    if (sequenceFeedback === "correct") return;
    setSequenceFeedback("idle");
    setSelectedTileIds((prev) =>
      prev.includes(tileId) ? prev.filter((id) => id !== tileId) : [...prev, tileId],
    );
  };

  const handleCheckSequence = () => {
    if (!sequenceChallenge) return;
    const chosenWords = selectedTileIds.map(
      (id) => sequenceChallenge.shuffledChunks.find((c) => c.id === id)?.text ?? "",
    );
    const isExactMatch =
      chosenWords.length === sequenceChallenge.orderedChunks.length &&
      chosenWords.every((t, idx) => t === sequenceChallenge.orderedChunks[idx]);

    setExamTotal((t) => t + 1);
    if (isExactMatch) {
      setSequenceFeedback("correct");
      setExamCorrect((c) => {
        const nextCorrect = c + 1;
        try {
          const nextAcc = Math.round((nextCorrect / (examTotal + 1)) * 100);
          localStorage.setItem("safh_exam_accuracy_v1", String(nextAcc));
        } catch {
          // Ignore
        }
        return nextCorrect;
      });
      setExamStreak((s) => s + 1);
      onAddDrops(
        1,
        `Masha'Allah! ${sequenceChallenge.verseKey} ordered cleanly (+1 Oasis drop!)`,
      );
    } else {
      setSequenceFeedback("wrong");
      setExamStreak(0);
    }
  };

  // Handler 2 & 3: Choice Quiz Check
  const handlePickChoice = (optionId: string, correctId: string, label: string) => {
    if (choiceFeedback !== "idle") return;
    setSelectedOption(optionId);
    setExamTotal((t) => t + 1);
    if (optionId === correctId) {
      setChoiceFeedback("correct");
      setExamCorrect((c) => {
        const nextCorrect = c + 1;
        try {
          const nextAcc = Math.round((nextCorrect / (examTotal + 1)) * 100);
          localStorage.setItem("safh_exam_accuracy_v1", String(nextAcc));
        } catch {
          // Ignore
        }
        return nextCorrect;
      });
      setExamStreak((s) => s + 1);
      onAddDrops(1, `Exact match on ${label}! (+1 Oasis drop)`);
    } else {
      setChoiceFeedback("wrong");
      setExamStreak(0);
    }
  };

  // Handler 4: Voice Recite-to-Match (ar-SA)
  const evaluateSpokenText = (transcript: string) => {
    if (!currentVerse) return;
    const result = scoreRecitationMatch(currentVerse.textUthmani, transcript);
    setVoiceResult(result);
    setExamTotal((t) => t + 1);
    if (result.passed) {
      setExamCorrect((c) => {
        const nextCorrect = c + 1;
        try {
          const nextAcc = Math.round((nextCorrect / (examTotal + 1)) * 100);
          localStorage.setItem("safh_exam_accuracy_v1", String(nextAcc));
        } catch {
          // Ignore
        }
        return nextCorrect;
      });
      setExamStreak((s) => s + 1);
      onAddDrops(
        2,
        `Word sequence matched (${result.accuracyPercent}% on ${currentVerse.verseKey} · +2 Oasis drops)`,
      );
    } else {
      setExamStreak(0);
    }
  };

  const toggleMicrophone = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      if (spokenText.trim()) {
        evaluateSpokenText(spokenText);
      }
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) {
      onNotice("Use the Arabic text input check below — Web Speech mic isn't available here.", "error");
      return;
    }

    const rec = new SpeechRec();
    rec.lang = "ar-SA";
    rec.interimResults = true;
    rec.continuous = false;

    let latestTranscript = "";
    rec.onresult = (event) => {
      const pieces: string[] = [];
      for (let i = 0; i < event.results.length; i++) {
        pieces.push(event.results[i][0]?.transcript ?? "");
      }
      latestTranscript = pieces.join(" ").trim();
      setSpokenText(latestTranscript);
    };

    rec.onerror = (ev) => {
      setIsListening(false);
      onNotice(
        `Microphone error (${ev.error}). You can retry or type/paste Arabic below to check accuracy.`,
        "error",
      );
    };

    rec.onend = () => {
      setIsListening(false);
      if (latestTranscript.trim()) {
        evaluateSpokenText(latestTranscript);
      }
    };

    recognitionRef.current = rec;
    setVoiceResult(null);
    setSpokenText("");
    setIsListening(true);
    rec.start();
  };

  const accuracyOverall = examTotal > 0 ? Math.round((examCorrect / examTotal) * 100) : 100;

  return (
    <div className={stylesMap.studioStack}>
      <audio ref={audioRef} />

      {/* Exam Hero Header */}
      <section className={stylesMap.heroCard}>
        <div className={stylesMap.heroTopGrid}>
          <div className={stylesMap.heroTitleCol}>
            <div className={stylesMap.pageBrandHeader}>
              <Image
                src="/safh-logo.png"
                alt="Safh Hifz Studio"
                width={26}
                height={26}
                className={stylesMap.pageBrandLogo}
              />
              <span className={stylesMap.eyebrowPill} style={{ marginBottom: 0 }}>
                <Award size={13} /> Active-Recall Memory Lab · Live Quran Foundation Verses
              </span>
            </div>
            <h1 className={stylesMap.heroTitle}>
              Hifz Memory Exams{" "}
              <span className={`arabic-script ${stylesMap.heroArabicTitle}`}>
                {hifzData?.chapter.nameArabic ?? "اختبار الحفظ"}
              </span>
            </h1>
            <p className={stylesMap.heroSubtitle}>
              Practising <strong>{hifzData?.chapter.nameSimple ?? "Al-Mulk"}</strong> across 4 active
              memory drills — each completed drill waters your consistency garden.
            </p>
          </div>

          <div className={stylesMap.heroMetricGrid}>
            <div className={stylesMap.metricTile}>
              <span className={stylesMap.metricLabel}>ACCURACY</span>
              <strong className={stylesMap.metricValue}>{accuracyOverall}%</strong>
              <small>
                {examCorrect}/{examTotal} passed
              </small>
            </div>
            <div className={stylesMap.metricTile}>
              <span className={stylesMap.metricLabel}>EXAM STREAK</span>
              <strong className={stylesMap.metricValue}>{examStreak}×</strong>
              <small>Consecutive wins</small>
            </div>
            <div className={stylesMap.metricTile}>
              <span className={stylesMap.metricLabel}>JANNAH OASIS</span>
              <strong className={stylesMap.metricValue}>{treesPlanted} Trees</strong>
              <small>{totalDrops % 10}/10 drops to next</small>
            </div>
          </div>
        </div>

        <div className={stylesMap.presetRow}>
          {RAMADAN_HIFZ_PRESETS.slice(0, 5).map((preset) => (
            <button
              key={preset.chapterId}
              type="button"
              onClick={() => onSelectChapter(preset.chapterId)}
              className={`${stylesMap.presetChip} ${
                activeChapterId === preset.chapterId ? stylesMap.presetChipActive : ""
              }`}
            >
              <span>
                {preset.chapterId}. {preset.title}
              </span>
              <small>{preset.tag}</small>
            </button>
          ))}

          <select
            aria-label="Choose exam Surah"
            className={stylesMap.selectControl}
            value={activeChapterId}
            onChange={(e) => onSelectChapter(Number(e.target.value))}
          >
            {chapters.map((ch) => (
              <option key={ch.id} value={ch.id}>
                {ch.id}. {ch.nameSimple} ({ch.versesCount}v)
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* 4 Exam Mode Tabs */}
      <section className={stylesMap.controlDeck}>
        <span className={stylesMap.controlLabel}>SELECT MEMORY CHALLENGE TYPE</span>
        <div className={stylesMap.segmentedRow}>
          {(
            [
              ["sequence", "1. Sequence Tile Match"],
              ["spotter", "2. Surah & Next-Ayah Spotter"],
              ["cloze", "3. Mutashabihat Cloze Word"],
              ["voice", "4. Voice Recite-to-Match"],
            ] as Array<[ExamMode, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setMode(key)}
              className={`${stylesMap.segBtn} ${mode === key ? stylesMap.segBtnActive : ""}`}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      {/* Active Challenge Card */}
      {isLoading && verses.length === 0 ? (
        <div className={stylesMap.emptyCard}>Preparing live Quran Foundation exam questions...</div>
      ) : mode === "sequence" && sequenceChallenge ? (
        <section className={stylesMap.panel}>
          <div className={stylesMap.sectionHeaderRow}>
            <div>
              <span className={stylesMap.verseKeyBadge}>{sequenceChallenge.verseKey}</span>
              <h2 style={{ marginTop: 8 }}>Arrange the ayah tiles in exact Quranic order</h2>
              <p className={stylesMap.muted}>{sequenceChallenge.translationHint}</p>
            </div>
            <button
              type="button"
              onClick={() => playClueAudio(sequenceChallenge.audioUrl)}
              className={stylesMap.iconBtn}
            >
              <Play size={14} /> Listen Clue
            </button>
          </div>

          {/* Answer Construction Zone & Shuffled Word Bank (shared-layout tile snap) */}
          <LayoutGroup id={`seq-${sequenceChallenge.verseKey}-${questionIndex}`}>
            <div className={stylesMap.examAnswerZone}>
              {selectedTileIds.length === 0 ? (
                <span className={stylesMap.muted}>
                  Tap Arabic phrase tiles below (from right to left) to build the ayah...
                </span>
              ) : (
                selectedTileIds.map((tileId) => {
                  const tile = sequenceChallenge.shuffledChunks.find((c) => c.id === tileId);
                  return (
                    <motion.button
                      key={tileId}
                      layout
                      layoutId={`seq-tile-${sequenceChallenge.verseKey}-${questionIndex}-${tileId}`}
                      transition={{ type: "spring", stiffness: 520, damping: 34 }}
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.96 }}
                      type="button"
                      onClick={() => handleToggleTile(tileId)}
                      className={`arabic-script ${stylesMap.examTile} ${stylesMap.examTilePlaced}`}
                    >
                      {tile?.text}
                    </motion.button>
                  );
                })
              )}
            </div>

            {/* Shuffled Word Bank */}
            <div className={stylesMap.examBank}>
              {sequenceChallenge.shuffledChunks.map((tile) => {
                const isPlaced = selectedTileIds.includes(tile.id);
                if (isPlaced) {
                  return (
                    <span
                      key={tile.id}
                      aria-hidden="true"
                      className={`arabic-script ${stylesMap.examTile} ${stylesMap.examTileUsed}`}
                      style={{ pointerEvents: "none", userSelect: "none" }}
                    >
                      {tile.text}
                    </span>
                  );
                }
                return (
                  <motion.button
                    key={tile.id}
                    layout
                    layoutId={`seq-tile-${sequenceChallenge.verseKey}-${questionIndex}-${tile.id}`}
                    transition={{ type: "spring", stiffness: 520, damping: 34 }}
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.96 }}
                    type="button"
                    onClick={() => handleToggleTile(tile.id)}
                    className={`arabic-script ${stylesMap.examTile}`}
                  >
                    {tile.text}
                  </motion.button>
                );
              })}
            </div>
          </LayoutGroup>

          <AnimatePresence mode="wait">
            {sequenceFeedback === "correct" ? (
              <motion.div
                key="seq-good"
                initial={{ opacity: 0, y: 6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className={stylesMap.examResultGood}
              >
                <CheckCircle2 size={18} />
                <span>Exact word sequence matched (+1 Oasis drop)</span>
              </motion.div>
            ) : sequenceFeedback === "wrong" ? (
              <motion.div
                key="seq-wrong"
                initial={{ opacity: 0, y: 6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className={stylesMap.examResultWrong}
              >
                <XCircle size={18} />
                <div>
                  <strong>Not quite in order — correct recitation:</strong>
                  <p className="arabic-script" style={{ fontSize: "1.4rem", marginTop: 4 }}>
                    {sequenceChallenge.orderedChunks.join(" ")}
                  </p>
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>

          <div className={stylesMap.posterActions}>
            <button
              type="button"
              onClick={handleCheckSequence}
              disabled={selectedTileIds.length !== sequenceChallenge.orderedChunks.length}
              className={stylesMap.primaryCta}
            >
              <Sparkles size={16} /> Check Sequence
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedTileIds([]);
                setSequenceFeedback("idle");
              }}
              className={stylesMap.segBtn}
            >
              <RotateCcw size={15} /> Clear Tiles
            </button>
            <button type="button" onClick={advanceQuestion} className={stylesMap.secondaryCta}>
              Next Ayah <ArrowRight size={15} />
            </button>
          </div>
        </section>
      ) : mode === "spotter" && spotterChallenge ? (
        <section className={stylesMap.panel}>
          <div className={stylesMap.sectionHeaderRow}>
            <div>
              <span className={stylesMap.verseKeyBadge}>
                {spotterChallenge.kind === "next-ayah" ? "Next Ayah Continuation" : "Surah Spotter"}
              </span>
              <h2 style={{ marginTop: 8 }}>{spotterChallenge.promptLabel}</h2>
              <p className={stylesMap.muted}>{spotterChallenge.anchorKey}</p>
            </div>
            <button
              type="button"
              onClick={() => playClueAudio(spotterChallenge.audioUrl)}
              className={stylesMap.iconBtn}
            >
              <Volume2 size={14} /> Hear Anchor Audio
            </button>
          </div>

          <div className={stylesMap.arabicStage} style={{ marginTop: 14 }}>
            <p className={`arabic-script ${stylesMap.arabicVerseText}`}>
              {spotterChallenge.anchorArabic}
            </p>
          </div>

          <div className={stylesMap.choiceGrid}>
            {spotterChallenge.options.map((opt) => {
              const isSelected = selectedOption === opt.id;
              const isCorrect = opt.id === spotterChallenge.correctOptionId;
              const showState = choiceFeedback !== "idle";
              const subtitle = showState ? (opt.revealLabel || opt.secondary) : opt.secondary;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() =>
                    handlePickChoice(opt.id, spotterChallenge.correctOptionId, spotterChallenge.kind)
                  }
                  className={`${stylesMap.choiceCard} ${
                    showState && isCorrect
                      ? stylesMap.choiceCorrect
                      : showState && isSelected && !isCorrect
                        ? stylesMap.choiceWrong
                        : ""
                  }`}
                >
                  <p className="arabic-script" style={{ fontSize: "1.4rem", textAlign: "right" }}>
                    {opt.primary}
                  </p>
                  {subtitle ? <small className={stylesMap.muted}>{subtitle}</small> : null}
                </button>
              );
            })}
          </div>

          <div className={stylesMap.posterActions}>
            <button type="button" onClick={advanceQuestion} className={stylesMap.secondaryCta}>
              Next Challenge <ArrowRight size={15} />
            </button>
          </div>
        </section>
      ) : mode === "cloze" && clozeChallenge ? (
        <section className={stylesMap.panel}>
          <div className={stylesMap.sectionHeaderRow}>
            <div>
              <span className={stylesMap.verseKeyBadge}>
                Mutashabihat Cloze · {clozeChallenge.verseKey}
              </span>
              <h2 style={{ marginTop: 8 }}>Select the authentic missing word</h2>
              <p className={stylesMap.muted}>{clozeChallenge.translationHint}</p>
            </div>
            <button
              type="button"
              onClick={() => playClueAudio(clozeChallenge.audioUrl)}
              className={stylesMap.iconBtn}
            >
              <Play size={14} /> Audio Hint
            </button>
          </div>

          <div className={stylesMap.arabicStage} style={{ marginTop: 14 }}>
            <p className={`arabic-script ${stylesMap.arabicVerseText}`}>
              {clozeChallenge.prefixWords}{" "}
              <span className={stylesMap.clozeBlankPill}>
                {choiceFeedback !== "idle" ? clozeChallenge.missingWord : " ــــــــ "}
              </span>{" "}
              {clozeChallenge.suffixWords}
            </p>
          </div>

          <div className={stylesMap.choiceGrid2x2}>
            {clozeChallenge.options.map((wordOption) => {
              const isSelected = selectedOption === wordOption;
              const isCorrect = wordOption === clozeChallenge.missingWord;
              const showState = choiceFeedback !== "idle";
              return (
                <button
                  key={wordOption}
                  type="button"
                  onClick={() =>
                    handlePickChoice(wordOption, clozeChallenge.missingWord, clozeChallenge.verseKey)
                  }
                  className={`${stylesMap.choiceCard} ${
                    showState && isCorrect
                      ? stylesMap.choiceCorrect
                      : showState && isSelected && !isCorrect
                        ? stylesMap.choiceWrong
                        : ""
                  }`}
                >
                  <span className="arabic-script" style={{ fontSize: "1.75rem" }}>
                    {wordOption}
                  </span>
                </button>
              );
            })}
          </div>

          <div className={stylesMap.posterActions}>
            <button type="button" onClick={advanceQuestion} className={stylesMap.secondaryCta}>
              Next Ayah <ArrowRight size={15} />
            </button>
          </div>
        </section>
      ) : mode === "voice" && currentVerse ? (
        <section className={stylesMap.panel}>
          <div className={stylesMap.sectionHeaderRow}>
            <div>
              <span className={stylesMap.verseKeyBadge}>
                Voice Recite-to-Match · {currentVerse.verseKey}
              </span>
              <h2 style={{ marginTop: 8 }}>Recite this ayah from memory & verify every word</h2>
              <p className={stylesMap.muted}>{currentVerse.translationText}</p>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                onClick={() => setVoiceShowTarget((v) => !v)}
                className={stylesMap.iconBtn}
              >
                {voiceShowTarget ? "Hide Text" : "Peek Ayah"}
              </button>
              <button
                type="button"
                onClick={() => playClueAudio(currentVerse.audioUrl)}
                className={stylesMap.iconBtn}
              >
                <Play size={14} /> Hear Reference
              </button>
            </div>
          </div>

          {voiceShowTarget ? (
            <div className={stylesMap.arabicStage} style={{ marginTop: 12 }}>
              <p className={`arabic-script ${stylesMap.arabicVerseText}`}>
                {currentVerse.textUthmani}
              </p>
            </div>
          ) : (
            <button
              type="button"
              className={stylesMap.revealPlaceholderBtn}
              onClick={() => setVoiceShowTarget(true)}
            >
              <span>Ayah hidden while you recite aloud — press to reveal</span>
              <strong>{currentVerse.verseKey} · Tap Mic Below</strong>
            </button>
          )}

          <div className={stylesMap.voiceDeck}>
            <div className={stylesMap.voiceDisclosure} role="note">
              Word-sequence recall check only: browser speech recognition does not verify Tajweed,
              madd, ghunnah, or makharij pronunciation. Consult a qualified teacher for Tajweed
              feedback.
            </div>
            <button
              type="button"
              onClick={toggleMicrophone}
              className={isListening ? stylesMap.dangerCta : stylesMap.primaryCta}
            >
              {isListening ? <MicOff size={17} /> : <Mic size={17} />}
              {isListening
                ? "Listening (Arabic)... Tap to Finish"
                : speechSupported
                  ? "Tap Mic & Recite Aloud (ar-SA)"
                  : "Mic Unavailable — Use Text Check Below"}
            </button>

            <div className={stylesMap.voiceFallbackBox}>
              <input
                aria-label="Arabic recitation text fallback"
                className={stylesMap.textInputWide}
                dir="auto"
                value={spokenText}
                onChange={(e) => setSpokenText(e.target.value)}
                placeholder="Transcript or Arabic words to check..."
              />
              <button
                type="button"
                disabled={!spokenText.trim()}
                onClick={() => evaluateSpokenText(spokenText)}
                className={stylesMap.secondaryCta}
              >
                Score Match
              </button>
            </div>
          </div>

          {voiceResult ? (
            <div
              className={
                voiceResult.passed ? stylesMap.examResultGood : stylesMap.examResultWrong
              }
              style={{ flexDirection: "column", alignItems: "stretch" }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                <strong>
                  {voiceResult.passed
                    ? `Word Sequence Matched — ${voiceResult.accuracyPercent}% (+2 Oasis drops)`
                    : `${voiceResult.accuracyPercent}% Word Match — Needs 70%+ to pass`}
                </strong>
                <span>
                  {voiceResult.matchedCount}/{voiceResult.totalWords} words matched
                </span>
              </div>
              <div className={stylesMap.wordFlowRtl} style={{ marginTop: 8 }}>
                {voiceResult.wordResults.map((w, i) => (
                  <span
                    key={i}
                    className={`arabic-script ${stylesMap.wordToken}`}
                    style={{
                      color: w.matched ? "var(--accent-emerald)" : "var(--accent-ruby)",
                      fontWeight: 700,
                    }}
                  >
                    {w.word}
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          <div className={stylesMap.posterActions}>
            <button type="button" onClick={advanceQuestion} className={stylesMap.secondaryCta}>
              Next Ayah <ArrowRight size={15} />
            </button>
          </div>
        </section>
      ) : null}
    </div>
  );
}

"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  SlidersHorizontal,
  X,
  XCircle,
} from "lucide-react";
import useSWR from "swr";

import type { ChapterSummary, HifzChapterPayload } from "@/lib/hifz-data";
import type { VerseReviewRecord, ScriptVariant } from "@/lib/hifz-engine";
import { notifyScriptPrefsChanged, SCRIPT_PREFS_EVENT } from "@/lib/quran-script";
import {
  buildPortionFromSurah,
  type SharedQuranPortion,
} from "@/lib/hifz-portion";
import {
  type AdaptiveDifficultyState,
  type ExerciseAttemptRecord,
  type ExerciseOutcome,
  type PracticeQuestion,
  type PracticeSkillSelection,
  type TargetedPracticeTask,
  type VoiceMatchResult,
  appendExerciseAttempt,
  buildPracticeSessionQueue,
  computePracticeSessionSummary,
  getExamAccuracySummary,
  recordTargetedPracticeOutcome,
  requeueMissedPracticeQuestion,
  scoreRecitationMatch,
  updateAdaptiveDifficulty,
} from "@/lib/hifz-exam";
import PracticeHome from "./exam/PracticeHome";
import PracticeQuestionStage from "./exam/PracticeQuestionStage";
import { SessionCompleteView } from "./exam/SessionCompleteView";
import m from "./exam/MemoryLab.module.css";

interface BrowserSpeechRecognitionResultItem {
  transcript: string;
}

interface BrowserSpeechRecognitionEvent {
  results: ArrayLike<ArrayLike<BrowserSpeechRecognitionResultItem>>;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

interface SafhExamViewProps {
  activeChapterId: number;
  selectedPortion?: SharedQuranPortion;
  initialSkill?: PracticeSkillSelection | null;
  onSelectChapter: (chapterId: number) => void;
  onSelectPortion?: (portion: SharedQuranPortion) => void;
  onRecordExamVerses?: (verseKeys: string[]) => void;
  reviews?: Record<string, VerseReviewRecord>;
  treesPlanted: number;
  totalDrops: number;
  onAddDrops: (delta: number, reason: string) => void;
  onRecordExamConsistency?: (
    sessionId: string,
    attemptedCount: number,
    summaryLabel: string,
  ) => void;
  onExamAccuracyChange?: (accuracyPct: number) => void;
  onToggleImmersiveSession?: (active: boolean) => void;
  onNotice: (text: string, tone?: "success" | "error") => void;
  stylesMap?: Record<string, string>;
}

const ATTEMPTS_STORAGE_KEY = "safh_exercise_attempts_v1";
const TARGETED_TASKS_STORAGE_KEY = "safh_targeted_practice_v1";
const RECORDED_SESSIONS_STORAGE_KEY = "safh_recorded_sessions_v1";
const STUDIO_PREFS_STORAGE_KEY = "safh_studio_prefs_v1";
const EXAM_ACCURACY_STORAGE_KEY = "safh_exam_accuracy_v1";

const SKILL_DISPLAY_NAMES: Record<PracticeSkillSelection, string> = {
  mixed: "Daily practice",
  "verse-builder": "Verse Builder",
  "listen-select": "Listen & Select",
  "continue-ayah": "Next Ayah",
  mutashabihat: "Mutashabihat",
  "missing-words": "Missing Words",
  "mistake-recovery": "Mistake Recovery",
  "identify-surah": "Identify Surah",
  "recite-memory": "Recite from Memory",
};

const fetchJson = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Request failed (${res.status})`);
  }
  return res.json();
};

function readJsonStorage<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonStorage(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

function createLabSessionId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `lab-${Date.now()}-${rand}`;
}

export function SafhExamView({
  activeChapterId,
  selectedPortion,
  initialSkill = null,
  onSelectChapter,
  onSelectPortion,
  onRecordExamVerses,
  reviews = {},
  onAddDrops,
  onRecordExamConsistency,
  onExamAccuracyChange,
  onToggleImmersiveSession,
  onNotice,
}: SafhExamViewProps) {
  const [view, setView] = useState<"home" | "session" | "complete">("home");
  const [questionCount, setQuestionCount] = useState<5 | 10 | 15>(5);

  // Persisted Studio / Lab Preferences
  const [scriptVariant, setScriptVariant] = useState<ScriptVariant>("uthmani");
  const [arabicFontRem, setArabicFontRem] = useState<number>(1.95);

  // Persisted Learning Memory State
  const [attempts, setAttempts] = useState<ExerciseAttemptRecord[]>([]);
  const [targetedTasks, setTargetedTasks] = useState<TargetedPracticeTask[]>([]);
  const [recordedSessions, setRecordedSessions] = useState<string[]>([]);
  const [difficultyState, setDifficultyState] = useState<AdaptiveDifficultyState>({
    streakBySkill: {},
  });

  // Active Practice Session State
  const [sessionId, setSessionId] = useState<string>("");
  const [activeSkill, setActiveSkill] = useState<PracticeSkillSelection>("mixed");
  const [queue, setQueue] = useState<PracticeQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);

  // Per-Question Interaction State (preserved across viewport resize)
  const [selectedTileIds, setSelectedTileIds] = useState<string[]>([]);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [submittedOutcome, setSubmittedOutcome] = useState<ExerciseOutcome | null>(null);
  const [submittedDetail, setSubmittedDetail] = useState<string>("");
  const [showHint, setShowHint] = useState(false);
  const [usedAudioHint, setUsedAudioHint] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);

  // Voice Recognition State
  const [speechSupported, setSpeechSupported] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [spokenText, setSpokenText] = useState("");
  const [voiceResult, setVoiceResult] = useState<VoiceMatchResult | null>(null);
  const [voiceShowTarget, setVoiceShowTarget] = useState(false);

  // Chrome Overlays inside Session
  const [showSettings, setShowSettings] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const consumedAutoSkillRef = useRef<string | null>(null);

  const { data: chaptersData } = useSWR<{ chapters: ChapterSummary[] }>(
    "/api/chapters",
    fetchJson,
    { revalidateOnFocus: false },
  );

  const {
    data: hifzData,
    error: hifzError,
    isLoading: isLoadingChapter,
    mutate: retryChapterLoad,
  } = useSWR<HifzChapterPayload>(
    `/api/hifz/${activeChapterId}?reciter=7&translation=20`,
    fetchJson,
    { keepPreviousData: true, revalidateOnFocus: false },
  );

  const chapters = useMemo(() => chaptersData?.chapters ?? [], [chaptersData?.chapters]);
  const allChapterVerses = useMemo(() => hifzData?.verses ?? [], [hifzData?.verses]);
  const effectivePortion = useMemo<SharedQuranPortion>(
    () =>
      selectedPortion && selectedPortion.chapterId === activeChapterId
        ? selectedPortion
        : buildPortionFromSurah(activeChapterId),
    [selectedPortion, activeChapterId],
  );
  const verses = useMemo(() => {
    const sliced = allChapterVerses.filter(
      (v) =>
        v.verseNumber >= effectivePortion.startVerse &&
        v.verseNumber <= effectivePortion.endVerse,
    );
    return sliced.length >= 2 || allChapterVerses.length === 0 ? sliced : allChapterVerses;
  }, [allChapterVerses, effectivePortion.startVerse, effectivePortion.endVerse]);
  const currentChapter = useMemo(
    () => chapters.find((ch) => ch.id === activeChapterId) ?? hifzData?.chapter,
    [chapters, activeChapterId, hifzData?.chapter],
  );

  // Hydrate persisted learning state once on client
  useEffect(() => {
    const savedAttempts = readJsonStorage<ExerciseAttemptRecord[]>(ATTEMPTS_STORAGE_KEY, []);
    const savedTasks = readJsonStorage<TargetedPracticeTask[]>(TARGETED_TASKS_STORAGE_KEY, []);
    const savedRecorded = readJsonStorage<string[]>(RECORDED_SESSIONS_STORAGE_KEY, []);
    const savedPrefs = readJsonStorage<{
      scriptVariant?: ScriptVariant;
      arabicFontRem?: number;
    }>(STUDIO_PREFS_STORAGE_KEY, {});

    setAttempts(Array.isArray(savedAttempts) ? savedAttempts : []);
    setTargetedTasks(Array.isArray(savedTasks) ? savedTasks : []);
    setRecordedSessions(Array.isArray(savedRecorded) ? savedRecorded : []);

    if (savedPrefs.scriptVariant === "uthmani" || savedPrefs.scriptVariant === "indopak") {
      setScriptVariant(savedPrefs.scriptVariant);
    }
    if (
      typeof savedPrefs.arabicFontRem === "number" &&
      Number.isFinite(savedPrefs.arabicFontRem)
    ) {
      setArabicFontRem(Math.min(2.6, Math.max(1.5, savedPrefs.arabicFontRem)));
    }

    if (typeof window !== "undefined") {
      const w = window as unknown as {
        SpeechRecognition?: new () => BrowserSpeechRecognition;
        webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
      };
      setSpeechSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
    }

    const onPrefsSync = () => {
      const updated = readJsonStorage<{ scriptVariant?: ScriptVariant; arabicFontRem?: number }>(
        STUDIO_PREFS_STORAGE_KEY,
        {},
      );
      if (updated.scriptVariant === "uthmani" || updated.scriptVariant === "indopak") {
        setScriptVariant(updated.scriptVariant);
      }
      if (typeof updated.arabicFontRem === "number" && Number.isFinite(updated.arabicFontRem)) {
        setArabicFontRem(Math.min(2.6, Math.max(1.5, updated.arabicFontRem)));
      }
    };
    window.addEventListener(SCRIPT_PREFS_EVENT, onPrefsSync);
    return () => {
      window.removeEventListener(SCRIPT_PREFS_EVENT, onPrefsSync);
      recognitionRef.current?.stop();
      audioRef.current?.pause();
    };
  }, []);

  // Synchronize AppShell focus mode strictly while inside an active practice session
  useEffect(() => {
    onToggleImmersiveSession?.(view === "session");
  }, [view, onToggleImmersiveSession]);

  useEffect(() => {
    return () => {
      onToggleImmersiveSession?.(false);
    };
  }, [onToggleImmersiveSession]);

  // Persist Studio preferences safely when toggled inside Memory Lab settings
  const updateLabPreferences = useCallback(
    (nextScript: ScriptVariant, nextFontRem: number) => {
      setScriptVariant(nextScript);
      setArabicFontRem(nextFontRem);
      const existing = readJsonStorage<Record<string, unknown>>(STUDIO_PREFS_STORAGE_KEY, {});
      writeJsonStorage(STUDIO_PREFS_STORAGE_KEY, {
        ...existing,
        scriptVariant: nextScript,
        arabicFontRem: nextFontRem,
      });
      notifyScriptPrefsChanged();
    },
    [],
  );

  // Stop audio & microphone cleanly
  const stopMedia = useCallback(() => {
    recognitionRef.current?.stop();
    setIsListening(false);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  }, []);

  const resetQuestionState = useCallback(() => {
    stopMedia();
    setSelectedTileIds([]);
    setSelectedOptionId(null);
    setSubmitted(false);
    setSubmittedOutcome(null);
    setSubmittedDetail("");
    setShowHint(false);
    setUsedAudioHint(false);
    setAudioError(null);
    setSpokenText("");
    setVoiceResult(null);
    setVoiceShowTarget(false);
  }, [stopMedia]);

  // Derived scope metrics (never fabricated)
  const labAttempts = useMemo(
    () => attempts.filter((a) => a.sessionId.startsWith("lab-")),
    [attempts],
  );

  const lifetimeAccuracy = useMemo(() => {
    const firstAttempts = labAttempts.filter(
      (a) => a.isFirstAttempt && (a.outcome === "correct" || a.outcome === "incorrect"),
    );
    const correctCount = firstAttempts.filter((a) => a.outcome === "correct").length;
    return getExamAccuracySummary(correctCount, firstAttempts.length);
  }, [labAttempts]);

  const verseKeysInScope = useMemo(
    () => new Set(verses.map((v) => v.verseKey)),
    [verses],
  );

  const unresolvedTasksInScope = useMemo(
    () =>
      targetedTasks.filter(
        (task) => !task.resolved && verseKeysInScope.has(task.verseKey),
      ),
    [targetedTasks, verseKeysInScope],
  );

  const hasMutashabihatInScope = useMemo(
    () => verses.some((v) => Boolean(v.mutashabihat)),
    [verses],
  );

  const currentQuestion = queue[currentIndex];

  // Start a new immersive session
  const startSession = useCallback(
    (skill: PracticeSkillSelection, overrideCount?: number) => {
      if (!verses.length) {
        onNotice("Wait for Surah verses to finish loading before starting practice.");
        return;
      }
      const nextSessionId = createLabSessionId();
      const targetCount = overrideCount ?? questionCount;
      const fallbackChapter: ChapterSummary = currentChapter ?? {
        id: activeChapterId,
        nameSimple: `Surah ${activeChapterId}`,
        nameArabic: "",
        translatedName: "",
        versesCount: verses.length,
        revelationPlace: "makkah",
      };
      const builtQueue = buildPracticeSessionQueue({
        skill,
        verses,
        chapter: fallbackChapter,
        allChapters: chapters,
        reviews,
        targetedTasks,
        questionCount: targetCount,
        scriptVariant,
        difficultyState,
        seed: Date.now() % 97,
      });

      if (!builtQueue.length) {
        const message =
          skill === "mutashabihat"
            ? "No curated Mutashabihat notes are available in this Surah yet."
            : skill === "mistake-recovery"
              ? "No flagged verses are currently waiting in Mistake Recovery for this Surah."
              : "Not enough verses in this Surah for that skill. Try Daily practice instead.";
        onNotice(message);
        return;
      }

      resetQuestionState();
      setSessionId(nextSessionId);
      setActiveSkill(skill);
      setQueue(builtQueue);
      setCurrentIndex(0);
      setAnsweredCount(0);
      setShowSettings(false);
      setShowExitConfirm(false);
      setView("session");
    },
    [
      verses,
      questionCount,
      currentChapter,
      activeChapterId,
      chapters,
      reviews,
      targetedTasks,
      scriptVariant,
      difficultyState,
      onNotice,
      resetQuestionState,
    ],
  );

  // Respect explicit deep-linked or planner skill selection (/exam?skill=...) cleanly once
  useEffect(() => {
    if (view !== "home") return;
    let urlSkill: PracticeSkillSelection | null = null;
    if (typeof window !== "undefined") {
      const search = new URLSearchParams(window.location.search);
      const urlCh = Number(search.get("chapter") ?? search.get("surah"));
      if (urlCh >= 1 && urlCh <= 114 && urlCh !== activeChapterId) {
        onSelectChapter(urlCh);
        return;
      }
      const rawSkill = search.get("skill") as PracticeSkillSelection | null;
      if (rawSkill && rawSkill in SKILL_DISPLAY_NAMES) {
        urlSkill = rawSkill;
      }
    }
    const target = urlSkill ?? initialSkill;
    if (!target || verses.length === 0) return;
    const token = `${activeChapterId}:${target}`;
    if (consumedAutoSkillRef.current === token) return;
    consumedAutoSkillRef.current = token;
    startSession(target);
  }, [activeChapterId, initialSkill, onSelectChapter, startSession, verses.length, view]);

  // Guarded exit back to Practice Home
  const requestExitSession = useCallback(() => {
    if (showSettings) {
      setShowSettings(false);
      return;
    }
    if (answeredCount > 0 && !showExitConfirm) {
      setShowExitConfirm(true);
      return;
    }
    stopMedia();
    setShowExitConfirm(false);
    setView("home");
  }, [showSettings, answeredCount, showExitConfirm, stopMedia]);

  const confirmExitSession = useCallback(() => {
    stopMedia();
    setShowExitConfirm(false);
    setView("home");
  }, [stopMedia]);

  useEffect(() => {
    if (view !== "session") return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        requestExitSession();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [view, requestExitSession]);

  // Audio playback with graceful error state
  const handlePlayAudio = useCallback(
    (audioUrl: string | null, isAnswerRevealAssistance: boolean) => {
      if (!audioUrl) {
        setAudioError("Audio is unavailable for this ayah right now.");
        return;
      }
      setAudioError(null);
      if (isAnswerRevealAssistance) {
        setUsedAudioHint(true);
      }

      if (!audioRef.current) {
        audioRef.current = new Audio();
      }
      const audio = audioRef.current;
      audio.pause();
      audio.src = audioUrl;
      audio.play().catch(() => {
        setAudioError("Playback could not start. Check your connection or device volume.");
      });
    },
    [],
  );

  // Persist an attempt record and update adaptive state + targeted recovery tasks
  const commitAttemptRecord = useCallback(
    (
      question: PracticeQuestion,
      outcome: ExerciseOutcome,
      assisted: boolean,
    ) => {
      const isFirstAttempt = question.requeueCount === 0;
      const now = Date.now();
      const record: ExerciseAttemptRecord = {
        attemptId: `${sessionId}-${question.questionId}-${question.requeueCount}`,
        sessionId,
        questionId: question.questionId,
        verseKeys: question.verseKeys,
        exerciseType: question.exerciseType,
        evidenceType: question.evidenceType,
        outcome,
        hintsUsed: showHint ? 1 : 0,
        revealedBeforeAnswer: voiceShowTarget,
        audioAssisted: usedAudioHint,
        isFirstAttempt,
        timestamp: new Date(now).toISOString(),
      };

      const nextAttempts = appendExerciseAttempt(attempts, record);
      setAttempts(nextAttempts);
      writeJsonStorage(ATTEMPTS_STORAGE_KEY, nextAttempts);
      onRecordExamVerses?.(question.verseKeys);

      // Update adaptive difficulty
      const nextDiff = updateAdaptiveDifficulty(
        difficultyState,
        question.exerciseType,
        outcome,
        assisted,
        isFirstAttempt,
      );
      setDifficultyState(nextDiff);

      // Update targeted mistake recovery queue cleanly (strict 2-session resolution, no bogus mastery writes)
      if (outcome === "incorrect" || outcome === "correct") {
        let nextTasks = targetedTasks;
        for (const vKey of question.verseKeys) {
          nextTasks = recordTargetedPracticeOutcome(nextTasks, {
            verseKey: vKey,
            exerciseType: question.exerciseType,
            sessionId,
            outcome,
            assisted,
            reason:
              outcome === "incorrect"
                ? `Needs another pass after ${SKILL_DISPLAY_NAMES[question.exerciseType]}`
                : "Clean recall pass",
            now: new Date(now),
          });
        }
        setTargetedTasks(nextTasks);
        writeJsonStorage(TARGETED_TASKS_STORAGE_KEY, nextTasks);
      }

      // Sync non-inflated lifetime accuracy percentage back to shell when graded attempts > 0
      const allLab = nextAttempts.filter(
        (a) =>
          a.sessionId.startsWith("lab-") &&
          a.isFirstAttempt &&
          (a.outcome === "correct" || a.outcome === "incorrect"),
      );
      if (allLab.length > 0) {
        const correctAll = allLab.filter((a) => a.outcome === "correct").length;
        const pct = Math.round((correctAll / allLab.length) * 100);
        writeJsonStorage(EXAM_ACCURACY_STORAGE_KEY, pct);
        onExamAccuracyChange?.(pct);
      }

      // Requeue missed first-attempt items once at least 2 questions later in the same session
      if (outcome === "incorrect" && question.requeueCount === 0) {
        setQueue((prev) => requeueMissedPracticeQuestion(prev, currentIndex, question));
      }
    },
    [
      sessionId,
      attempts,
      difficultyState,
      targetedTasks,
      showHint,
      usedAudioHint,
      voiceShowTarget,
      onExamAccuracyChange,
      onRecordExamVerses,
      currentIndex,
    ],
  );

  // Tile builder helpers
  const handleToggleTile = useCallback(
    (tileId: string) => {
      if (submitted) return;
      setSelectedTileIds((prev) =>
        prev.includes(tileId) ? prev.filter((id) => id !== tileId) : [...prev, tileId],
      );
    },
    [submitted],
  );

  const handleUndoTile = useCallback(() => {
    if (submitted) return;
    setSelectedTileIds((prev) => prev.slice(0, -1));
  }, [submitted]);

  const handleResetTiles = useCallback(() => {
    if (submitted) return;
    setSelectedTileIds([]);
  }, [submitted]);

  // Evaluate submitted answer cleanly and reveal canonical verse reference ONLY now
  const handleCheckAnswer = useCallback(() => {
    if (!currentQuestion || submitted) return;

    const assisted = showHint || usedAudioHint || voiceShowTarget;
    let outcome: ExerciseOutcome = "incorrect";
    let detail = "";

    if (currentQuestion.exerciseType === "verse-builder") {
      const { challenge } = currentQuestion;
      const chosenWords = selectedTileIds.map(
        (id) => challenge.shuffledChunks.find((c) => c.id === id)?.text ?? "",
      );
      const exactMatch =
        chosenWords.length === challenge.orderedChunks.length &&
        chosenWords.every((t, idx) => t === challenge.orderedChunks[idx]);
      outcome = exactMatch ? "correct" : "incorrect";
      detail = exactMatch
        ? `Canonical reference: ${challenge.verseKey}`
        : `Reference ${challenge.verseKey} · Canonical order: ${challenge.orderedChunks.join(" ")}`;
    } else if (currentQuestion.exerciseType === "missing-words") {
      const { challenge } = currentQuestion;
      const exactMatch = selectedOptionId === challenge.missingWord;
      outcome = exactMatch ? "correct" : "incorrect";
      const refSuffix = currentQuestion.verseKeys.join(", ");
      detail = exactMatch
        ? `Reference: ${refSuffix}`
        : `Reference ${refSuffix} · Correct word: ${challenge.missingWord}`;
    } else if (
      currentQuestion.exerciseType === "listen-select" ||
      currentQuestion.exerciseType === "continue-ayah" ||
      currentQuestion.exerciseType === "mutashabihat" ||
      currentQuestion.exerciseType === "identify-surah"
    ) {
      const { challenge } = currentQuestion;
      const picked = challenge.options.find((opt) => opt.id === selectedOptionId);
      const correctOpt = challenge.options.find((opt) => opt.id === challenge.correctOptionId);
      const exactMatch = Boolean(picked && picked.id === challenge.correctOptionId);
      outcome = exactMatch ? "correct" : "incorrect";
      const refSuffix = currentQuestion.verseKeys.join(", ");
      const answerPreview =
        correctOpt?.revealLabel ||
        ("arabicText" in (correctOpt ?? {}) ? (correctOpt as { arabicText: string }).arabicText : "") ||
        ("primary" in (correctOpt ?? {}) ? (correctOpt as { primary: string }).primary : "");
      detail = exactMatch
        ? `Reference: ${refSuffix}`
        : `Reference ${refSuffix} · Correct answer: ${answerPreview}`;
    } else if (currentQuestion.exerciseType === "recite-memory") {
      const targetArabic =
        scriptVariant === "indopak" && currentQuestion.verse.textIndopak
          ? currentQuestion.verse.textIndopak
          : currentQuestion.verse.textUthmani;
      const evaluation = scoreRecitationMatch(targetArabic, spokenText);
      setVoiceResult(evaluation);
      outcome = evaluation.passed ? "correct" : "incorrect";
      detail = `Reference ${currentQuestion.verse.verseKey} · Word sequence similarity: ${evaluation.accuracyPercent}%`;
    }

    stopMedia();
    setSubmitted(true);
    setSubmittedOutcome(outcome);
    setSubmittedDetail(detail);
    setAnsweredCount((c) => c + 1);
    commitAttemptRecord(currentQuestion, outcome, assisted);
  }, [
    currentQuestion,
    submitted,
    showHint,
    usedAudioHint,
    voiceShowTarget,
    selectedTileIds,
    selectedOptionId,
    scriptVariant,
    spokenText,
    stopMedia,
    commitAttemptRecord,
  ]);

  // Move forward cleanly after feedback
  const handleContinue = useCallback(() => {
    resetQuestionState();
    if (currentIndex + 1 >= queue.length) {
      setView("complete");
      return;
    }
    setCurrentIndex((idx) => idx + 1);
  }, [resetQuestionState, currentIndex, queue.length]);

  // Pre-submit Skip (excluded from accuracy denominator)
  const handleSkip = useCallback(() => {
    if (!currentQuestion || submitted) return;
    commitAttemptRecord(currentQuestion, "skipped", false);
    setAnsweredCount((c) => c + 1);
    resetQuestionState();
    if (currentIndex + 1 >= queue.length) {
      setView("complete");
      return;
    }
    setCurrentIndex((idx) => idx + 1);
  }, [currentQuestion, submitted, commitAttemptRecord, resetQuestionState, currentIndex, queue.length]);

  // Honest "Mark uncertain" on voice recitation (never penalized or fabricated as speech fail)
  const handleMarkUncertain = useCallback(() => {
    if (!currentQuestion || submitted) return;
    stopMedia();
    commitAttemptRecord(currentQuestion, "uncertain", true);
    setSubmitted(true);
    setSubmittedOutcome("uncertain");
    setSubmittedDetail(
      `Reference ${currentQuestion.verseKeys.join(", ")} · Marked uncertain and left out of first-attempt accuracy.`,
    );
    setAnsweredCount((c) => c + 1);
  }, [currentQuestion, submitted, stopMedia, commitAttemptRecord]);

  // Web Speech API voice capture (ar-SA)
  const handleToggleMicrophone = useCallback(() => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    if (typeof window === "undefined") return;
    const w = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) {
      onNotice("Use the Arabic text input below — browser microphone recognition isn't available here.");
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
        `Microphone notice (${ev.error}). You can type or paste Arabic words below, or mark uncertain.`,
      );
    };

    rec.onend = () => {
      setIsListening(false);
      if (latestTranscript.trim()) {
        setSpokenText(latestTranscript);
      }
    };

    recognitionRef.current = rec;
    try {
      setIsListening(true);
      rec.start();
    } catch {
      setIsListening(false);
      onNotice("Could not start microphone capture.");
    }
  }, [isListening, onNotice]);

  // Answer readiness check for enabling primary "Check" button
  const canSubmit = useMemo(() => {
    if (!currentQuestion || submitted) return false;
    if (currentQuestion.exerciseType === "verse-builder") {
      return selectedTileIds.length === currentQuestion.challenge.orderedChunks.length;
    }
    if (currentQuestion.exerciseType === "recite-memory") {
      return spokenText.trim().length > 0;
    }
    return selectedOptionId !== null;
  }, [currentQuestion, submitted, selectedTileIds.length, spokenText, selectedOptionId]);

  // Session summary computed strictly from persisted attempts matching this sessionId
  const sessionSummary = useMemo(
    () => computePracticeSessionSummary(attempts, sessionId),
    [attempts, sessionId],
  );

  const oasisLogged = useMemo(
    () => Boolean(sessionId && recordedSessions.includes(sessionId)),
    [sessionId, recordedSessions],
  );

  const handleLogOasisConsistency = useCallback(() => {
    if (!sessionId || recordedSessions.includes(sessionId)) return;
    if (sessionSummary.attemptedCount < 3) {
      onNotice("Complete at least 3 questions in a session to earn +2 Jannah Tree drops.", "error");
      return;
    }
    const nextRecorded = [...recordedSessions, sessionId];
    setRecordedSessions(nextRecorded);
    writeJsonStorage(RECORDED_SESSIONS_STORAGE_KEY, nextRecorded);
    const label = `${SKILL_DISPLAY_NAMES[activeSkill]} in ${currentChapter?.nameSimple ?? "Hifz practice"} (${sessionSummary.attemptedCount} attempts)`;
    if (onRecordExamConsistency) {
      onRecordExamConsistency(sessionId, sessionSummary.attemptedCount, label);
    } else {
      onAddDrops(2, `Logged ${label} (+2 drops)`);
    }
  }, [
    sessionId,
    recordedSessions,
    sessionSummary.attemptedCount,
    onNotice,
    activeSkill,
    currentChapter?.nameSimple,
    onRecordExamConsistency,
    onAddDrops,
  ]);

  // Loading & error boundary when verses cannot be loaded
  if (view === "session" && !verses.length && hifzError) {
    return (
      <section className={m.emptyStateCard}>
        <AlertCircle size={22} />
        <p className={m.homeSubtitle}>Unable to load Surah verses for Practice right now.</p>
        <div className={m.footerActionsRow}>
          <button type="button" className={m.primaryBtn} onClick={() => retryChapterLoad()}>
            <RefreshCw size={15} />
            Retry
          </button>
          <button type="button" className={m.secondaryBtn} onClick={() => setView("home")}>
            Back to Practice Home
          </button>
        </div>
      </section>
    );
  }

  if (view === "home") {
    return (
      <PracticeHome
        chapters={chapters}
        activeChapterId={activeChapterId}
        selectedPortion={effectivePortion}
        currentChapter={currentChapter}
        verses={verses}
        questionCount={questionCount}
        lifetimeAccuracy={lifetimeAccuracy}
        unresolvedTasksInScope={unresolvedTasksInScope}
        hasMutashabihatInScope={hasMutashabihatInScope}
        isLoadingChapter={isLoadingChapter}
        hasLoadError={Boolean(hifzError && !verses.length)}
        onSelectPortion={(nextPortion) => {
          onSelectPortion?.(nextPortion);
          if (nextPortion.chapterId !== activeChapterId) {
            onSelectChapter(nextPortion.chapterId);
          }
        }}
        onChangeQuestionCount={setQuestionCount}
        onRetryLoad={() => retryChapterLoad()}
        onStartSession={startSession}
      />
    );
  }

  if (view === "complete") {
    return (
      <SessionCompleteView
        chapterName={currentChapter?.nameSimple ?? `Surah ${activeChapterId}`}
        skillLabel={SKILL_DISPLAY_NAMES[activeSkill]}
        summary={sessionSummary}
        oasisLogged={oasisLogged}
        onLogOasisConsistency={handleLogOasisConsistency}
        onPracticeMistakes={() => {
          const mistakeSkill =
            unresolvedTasksInScope.length > 0 ? "mistake-recovery" : activeSkill;
          startSession(
            mistakeSkill,
            Math.max(sessionSummary.reviewVerseKeys.length, 3),
          );
        }}
        onReturnHome={() => setView("home")}
      />
    );
  }

  // Active Practice Session (680px single-question stage + reserved footer)
  const totalInQueue = Math.max(queue.length, 1);
  const progressRatio = Math.min(100, Math.round((answeredCount / totalInQueue) * 100));

  return (
    <section className={m.sessionShell} aria-label="Active Practice session">
      {/* Compact Session Top Bar */}
      <div className={m.sessionTopBar}>
        <button
          type="button"
          className={m.ghostBtn}
          onClick={requestExitSession}
          aria-label="Exit practice session"
        >
          <X size={17} />
          Exit
        </button>

        <div className={m.progressCluster}>
          <div
            className={m.progressTrack}
            role="progressbar"
            aria-valuenow={answeredCount}
            aria-valuemin={0}
            aria-valuemax={totalInQueue}
            aria-label="Practice progress"
          >
            <div className={m.progressFill} style={{ width: `${progressRatio}%` }} />
          </div>
          <span className={m.progressLabel}>
            {Math.min(currentIndex + 1, totalInQueue)}/{totalInQueue}
          </span>
        </div>

        <button
          type="button"
          className={m.ghostBtn}
          aria-expanded={showSettings}
          aria-label="Practice script settings"
          onClick={() => setShowSettings((prev) => !prev)}
        >
          <SlidersHorizontal size={16} />
          Settings
        </button>
      </div>

      {/* Exit Confirmation Bar (shown only when session has answered progress) */}
      {showExitConfirm && (
        <div className={m.exitConfirmBar} role="alertdialog" aria-label="Exit practice confirmation">
          <span>End this session early? Answered items are already saved.</span>
          <div className={m.footerActionsRow}>
            <button
              type="button"
              className={m.secondaryBtn}
              onClick={() => setShowExitConfirm(false)}
            >
              Keep practising
            </button>
            <button type="button" className={m.primaryBtn} onClick={confirmExitSession}>
              Exit session
            </button>
          </div>
        </div>
      )}

      {/* Compact Display Settings Popover */}
      {showSettings && (
        <div className={m.settingsPanel} aria-label="Script and size preferences">
          <div className={m.settingGroup}>
            <span>Script:</span>
            <div className={m.countGroup}>
              <button
                type="button"
                className={`${m.countBtn} ${scriptVariant === "uthmani" ? m.countBtnActive : ""}`}
                onClick={() => updateLabPreferences("uthmani", arabicFontRem)}
              >
                Uthmani
              </button>
              <button
                type="button"
                className={`${m.countBtn} ${scriptVariant === "indopak" ? m.countBtnActive : ""}`}
                onClick={() => updateLabPreferences("indopak", arabicFontRem)}
              >
                IndoPak
              </button>
            </div>
          </div>

          <div className={m.settingGroup}>
            <span>Arabic size:</span>
            <button
              type="button"
              className={m.ghostBtn}
              onClick={() =>
                updateLabPreferences(scriptVariant, Math.max(1.5, Number((arabicFontRem - 0.15).toFixed(2))))
              }
              aria-label="Decrease Arabic font size"
            >
              A-
            </button>
            <span>{arabicFontRem.toFixed(2)}rem</span>
            <button
              type="button"
              className={m.ghostBtn}
              onClick={() =>
                updateLabPreferences(scriptVariant, Math.min(2.6, Number((arabicFontRem + 0.15).toFixed(2))))
              }
              aria-label="Increase Arabic font size"
            >
              A+
            </button>
          </div>
        </div>
      )}

      {/* Single-Question Center Stage */}
      {currentQuestion && (
        <PracticeQuestionStage
          question={currentQuestion}
          scriptVariant={scriptVariant}
          arabicFontRem={arabicFontRem}
          submitted={submitted}
          selectedTileIds={selectedTileIds}
          selectedOptionId={selectedOptionId}
          showHint={showHint}
          audioError={audioError}
          spokenText={spokenText}
          voiceShowTarget={voiceShowTarget}
          voiceResult={voiceResult}
          isListening={isListening}
          speechSupported={speechSupported}
          onToggleHint={() => setShowHint((prev) => !prev)}
          onPlayAudio={handlePlayAudio}
          onToggleTile={handleToggleTile}
          onUndoTile={handleUndoTile}
          onResetTiles={handleResetTiles}
          onSelectOption={setSelectedOptionId}
          onChangeSpokenText={setSpokenText}
          onToggleVoiceTarget={() => setVoiceShowTarget((prev) => !prev)}
          onToggleMicrophone={handleToggleMicrophone}
          onMarkUncertain={handleMarkUncertain}
        />
      )}

      {/* Reserved Non-Overlay Bottom Action Footer */}
      <footer className={m.sessionFooter}>
        {submitted && submittedOutcome && (
          <div
            className={`${m.feedbackBanner} ${
              submittedOutcome === "correct"
                ? m.feedbackCorrect
                : submittedOutcome === "uncertain"
                  ? m.feedbackUncertain
                  : m.feedbackIncorrect
            }`}
            role="status"
            aria-live="polite"
          >
            {submittedOutcome === "correct" ? (
              <CheckCircle2 size={18} />
            ) : (
              <XCircle size={18} />
            )}
            <div className={m.feedbackCopy}>
              <strong>
                {submittedOutcome === "correct"
                  ? "Well remembered"
                  : submittedOutcome === "uncertain"
                    ? "Marked for gentle review"
                    : "Review needed"}
              </strong>
              <span>{submittedDetail}</span>
            </div>
          </div>
        )}

        <div className={m.footerActionsRow}>
          {!submitted ? (
            <>
              <button
                type="button"
                className={m.ghostBtn}
                onClick={handleSkip}
                disabled={!currentQuestion}
              >
                Skip
              </button>
              <button
                type="button"
                className={m.primaryBtn}
                onClick={handleCheckAnswer}
                disabled={!canSubmit}
              >
                Check
              </button>
            </>
          ) : (
            <>
              <span className={m.progressLabel}>
                {currentIndex + 1 >= totalInQueue ? "Final step" : "Ready for next"}
              </span>
              <button
                type="button"
                className={m.primaryBtn}
                onClick={handleContinue}
              >
                {currentIndex + 1 >= totalInQueue ? "Finish session" : "Continue"}
              </button>
            </>
          )}
        </div>
      </footer>
    </section>
  );
}

export default SafhExamView;

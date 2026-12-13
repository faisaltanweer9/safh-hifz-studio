"use client";

import Link from "next/link";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence } from "framer-motion";
import {
  BarChart3,
  Bookmark,
  BookOpenText,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  LayoutList,
  Lightbulb,
  Link2,
  Maximize2,
  PanelRightOpen,
  RefreshCw,
  SlidersHorizontal,
  Volume2,
  X,
} from "lucide-react";
import useSWR from "swr";

import {
  buildGuidedPortionKey,
  didModeProvideAssistance,
  getGuidedStageIndex,
  GUIDED_STAGES,
  isVerseDueForReview,
  loadActorGuidedSessionsMap,
  maskArabicForRecall,
  normalizeGuidedStageId,
  RAMADAN_HIFZ_PRESETS,
  RECITER_OPTIONS,
  saveActorGuidedSessionsMap,
  selectBestGuidedSessionForChapter,
  TRANSLATION_OPTIONS,
  upsertGuidedSessionInMap,
  type GuidedPracticeLog,
  type HifzSessionTrack,
  type PersistedGuidedSession,
  type PracticeAssessmentState,
  type RecallLevel,
  type ReviewRating,
  type ScriptVariant,
  type Sm2ReviewOptions,
  type VerseReviewRecord,
} from "@/lib/hifz-engine";
import { getBismillahText, notifyScriptPrefsChanged } from "@/lib/quran-script";
import {
  emitLocalStateChangedEvent,
  SAFH_BACKUP_RESTORED_EVENT,
} from "@/lib/account-backup";
import type {
  ExerciseAttemptRecord,
  TargetedPracticeTask,
} from "@/lib/hifz-exam";
import type {
  ChapterSummary,
  HifzChapterPayload,
  HifzVerseItem,
  HifzWordItem,
  TafsirPayload,
} from "@/lib/hifz-data";
import {
  buildPortionFromJuz,
  buildPortionFromSurah,
  LAST_VIEWED_STORAGE_KEY,
  type SharedQuranPortion,
} from "@/lib/hifz-portion";
import { getJuzVerseSegments } from "@/lib/progress/memorisation-inventory";

import ContextualRecallGrading from "./hifz/ContextualRecallGrading";
import HifzAudioDock, { type AudioPlaybackStatus } from "./hifz/HifzAudioDock";
import KnowledgeInspector, {
  type InspectorTab,
  type LocalVerseNote,
} from "./hifz/KnowledgeInspector";
import QuranPortionPicker from "./hifz/QuranPortionPicker";
import s from "./hifz/HifzStudio.module.css";
import type legacyStyles from "./starter-shell.module.css";

function getVerseWordTokens(verse: HifzVerseItem, scriptVariant: ScriptVariant): string[] {
  if (verse.words && verse.words.length > 0) {
    return verse.words
      .map((w) => (scriptVariant === "indopak" ? w.textIndopak : w.textUthmani).trim())
      .filter(Boolean);
  }
  const raw = (scriptVariant === "indopak" ? verse.textIndopak : verse.textUthmani) ?? "";
  return raw.split(/\s+/).filter(Boolean);
}

const STOP_TRANSLATION_WORDS = new Set([
  "the",
  "and",
  "of",
  "to",
  "in",
  "is",
  "are",
  "a",
  "an",
  "for",
  "on",
  "by",
  "from",
  "with",
  "as",
  "that",
  "it",
  "or",
  "be",
]);

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function renderHighlightedTranslation(
  text: string,
  wordMeaning: string | null | undefined,
  highlightClass: string,
): React.ReactNode {
  if (!text || !wordMeaning) return text;
  const cleanedPhrase = wordMeaning
    .replace(/[()[\].,;:"'!?]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleanedPhrase) return text;

  const significantTokens = cleanedPhrase
    .split(" ")
    .map((t) => t.trim())
    .filter((t) => t.length >= 3 && !STOP_TRANSLATION_WORDS.has(t.toLowerCase()));

  const candidates =
    significantTokens.length > 0
      ? [cleanedPhrase, ...significantTokens]
      : [cleanedPhrase];

  for (const candidate of candidates) {
    if (candidate.length < 2) continue;
    const pattern = new RegExp(`(\\b${escapeRegExp(candidate)}\\b)`, "gi");
    if (!pattern.test(text)) continue;
    const parts = text.split(pattern);
    return parts.map((part, idx) =>
      idx % 2 === 1 ? (
        <mark key={idx} className={highlightClass}>
          {part}
        </mark>
      ) : (
        <React.Fragment key={idx}>{part}</React.Fragment>
      ),
    );
  }

  return text;
}

interface SafhHifzStudioProps {
  activeChapterId: number;
  actorKey?: string | null;
  selectedPortion?: SharedQuranPortion;
  initialVerseNumber?: number | null;
  onSelectChapter: (chapterId: number) => void;
  onSelectPortion?: (portion: SharedQuranPortion) => void;
  onRecordStudiedVerse?: (verseKey: string) => void;
  onRecordWbwCoverage?: (verseKey: string) => void;
  reviews: Record<string, VerseReviewRecord>;
  onRateVerse: (
    verseKey: string,
    rating: ReviewRating,
    options?: Sm2ReviewOptions,
  ) => void;
  totalDrops?: number;
  treesPlanted?: number;
  streakDays?: number;
  directedJuzNumber?: number | null;
  isLoggedIn: boolean;
  remoteNotes?: Array<{ id: string | null; ranges: string[]; body: string }>;
  isQuietCanvas?: boolean;
  onToggleQuietCanvas?: (next: boolean) => void;
  onRecordSessionConsistency?: (
    label: string,
    ayahsStudied: number,
    sessionKey: string,
  ) => void;
  readHadithKeys?: string[];
  onMarkHadithRead?: (verseKey: string) => void;
  onRecordListeningProgress?: (input: {
    verseKey: string;
    deltaSeconds: number;
    ayahCompleted: boolean;
  }) => void;
  onSaveBookmark: (chapterNumber: number, verseNumber: number) => Promise<void>;
  onSaveNote?: (verseKey: string, body: string) => Promise<boolean>;
  onNotice: (message: string, type?: "success" | "error") => void;
  stylesMap: typeof legacyStyles;
}

const ARABIC_DIGITS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
const STUDIO_PREFS_KEY = "safh_studio_prefs_v1";
const LAST_STUDIED_KEY = "safh_last_studied_v1";
const LOCAL_NOTES_KEY = "safh_studio_notes_v1";
const EXERCISE_ATTEMPTS_KEY = "safh_exercise_attempts_v1";
const TARGETED_PRACTICE_KEY = "safh_targeted_practice_v1";

const toArabicIndic = (num: number): string =>
  String(num)
    .split("")
    .map((ch) => ARABIC_DIGITS[Number(ch)] ?? ch)
    .join("");

const fetchJson = async <T,>(url: string): Promise<T> => {
  const res = await fetch(url, { credentials: "include" });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
};

const ASSESSMENT_BADGE_COPY: Record<PracticeAssessmentState, string> = {
  studied: "Read",
  "assisted-recall": "With hints",
  "independent-recall": "From memory",
  "revision-needed": "Needs review",
  retained: "Memorised",
};

const createEmptyPracticeLog = (): GuidedPracticeLog => ({
  studiedKeys: [],
  assistedKeys: [],
  independentKeys: [],
  revisionKeys: [],
  skippedStages: [],
});

export default function SafhHifzStudio({
  activeChapterId,
  actorKey = "guest",
  selectedPortion,
  initialVerseNumber = null,
  onSelectChapter,
  onSelectPortion,
  onRecordStudiedVerse,
  onRecordWbwCoverage,
  reviews,
  onRateVerse,
  isLoggedIn,
  remoteNotes = [],
  isQuietCanvas = false,
  onToggleQuietCanvas,
  readHadithKeys = [],
  onMarkHadithRead,
  onRecordListeningProgress,
  onSaveBookmark,
  onSaveNote,
  onNotice,
}: SafhHifzStudioProps) {
  const [studioMode, setStudioMode] = useState<"adaptive" | "guided">("adaptive");
  const [recallLevel, setRecallLevel] = useState<RecallLevel>("visible");
  const [viewMode, setViewMode] = useState<"list" | "focus">("focus");
  const [showWbwGloss, setShowWbwGloss] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [assistanceOpen, setAssistanceOpen] = useState(false);
  const [scriptVariant, setScriptVariant] = useState<ScriptVariant>("uthmani");
  const [showTranslation, setShowTranslation] = useState(false);
  const [showMutashabihat, setShowMutashabihat] = useState(true);
  const [arabicFontRem, setArabicFontRem] = useState(2.15);
  const [translationFontRem, setTranslationFontRem] = useState(0.98);
  const [lastStudied, setLastStudied] = useState<{
    chapterId: number;
    nameSimple: string;
    verseNumber: number;
  } | null>(null);
  const [translationId, setTranslationId] = useState(20);
  const [reciterId, setReciterId] = useState("6");
  const [loopTarget, setLoopTarget] = useState(3);
  const [playbackSpeed, setPlaybackSpeed] = useState(1.0);
  const [rangeStart, setRangeStart] = useState(1);
  const [rangeEnd, setRangeEnd] = useState(7);
  const [rangeLoopEnabled, setRangeLoopEnabled] = useState(true);

  const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});
  const [locallyHiddenKeys, setLocallyHiddenKeys] = useState<Record<string, boolean>>({});
  const [assistedKeys, setAssistedKeys] = useState<Record<string, boolean>>({});
  const [wordHintCounts, setWordHintCounts] = useState<Record<string, number>>({});
  const assistanceWrapRef = useRef<HTMLDivElement | null>(null);
  const [voiceHintPlayingKey, setVoiceHintPlayingKey] = useState<string | null>(null);
  const [activeVerseIndex, setActiveVerseIndex] = useState(0);
  const [activeWordPosition, setActiveWordPosition] = useState<number | null>(null);
  const [inspectedWord, setInspectedWord] = useState<{
    verseKey: string;
    word: HifzWordItem;
  } | null>(null);

  // Knowledge Inspector (closed by default on desktop; overlay sheet <1200px)
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("words");
  const [isOverlayInspector, setIsOverlayInspector] = useState(false);
  const [tafsirCache, setTafsirCache] = useState<Record<string, TafsirPayload>>({});
  const [tafsirLoadingKey, setTafsirLoadingKey] = useState<string | null>(null);
  const [tafsirErrors, setTafsirErrors] = useState<Record<string, string>>({});
  const [localNotes, setLocalNotes] = useState<LocalVerseNote[]>([]);

  const [filterDueOnly, setFilterDueOnly] = useState(false);
  const [lastRated, setLastRated] = useState<Record<string, ReviewRating>>({});

  // Single audio controller state
  const [audioStatus, setAudioStatus] = useState<AudioPlaybackStatus>("idle");
  const [audioError, setAudioError] = useState<string | null>(null);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [durationSec, setDurationSec] = useState(0);
  const [currentLoopCount, setCurrentLoopCount] = useState(1);

  // Guided Four-Stage Hifz Journey (Listen -> Repeat -> Recall -> Connect) & Multi-Session State
  const [sessionTrack, setSessionTrack] = useState<HifzSessionTrack>("sabaq");
  const [guidedRecallMethod, setGuidedRecallMethod] = useState<RecallLevel>("first-words");
  const [guidedSessionId, setGuidedSessionId] = useState<string>("guided-initial");
  const [guidedRunning, setGuidedRunning] = useState(false);
  const [guidedCompleted, setGuidedCompleted] = useState(false);
  const [guidedStageIdx, setGuidedStageIdx] = useState(0);
  const [guidedCurrentAyah, setGuidedCurrentAyah] = useState(1);
  const [repetitionsCompleted, setRepetitionsCompleted] = useState(0);
  const [connectedUpToAyah, setConnectedUpToAyah] = useState(1);
  const [practiceLog, setPracticeLog] = useState<GuidedPracticeLog>(createEmptyPracticeLog);
  const [consistencyLogged, setConsistencyLogged] = useState(false);
  const [, setTargetedPracticeTasks] = useState<TargetedPracticeTask[]>([]);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const wbwAudioRef = useRef<HTMLAudioElement | null>(null);
  const gradeAdvanceTimerRef = useRef<number | null>(null);
  const playRequestIdRef = useRef(0);
  const lastAudioUrlRef = useRef<string | null>(null);
  const wbwHeardRef = useRef<Record<string, Set<number>>>({});
  const wbwCreditedRef = useRef<Set<string>>(new Set());
  const listeningTrackerRef = useRef<{
    verseKey: string | null;
    lastTimeSec: number;
    playedOnVerseSec: number;
    pendingDeltaSec: number;
    emittedCompleteForKey: string | null;
  }>({
    verseKey: null,
    lastTimeSec: 0,
    playedOnVerseSec: 0,
    pendingDeltaSec: 0,
    emittedCompleteForKey: null,
  });
  const pendingResumeVerseRef = useRef<number | null>(initialVerseNumber ?? null);
  const lastAppliedInitialVerseRef = useRef<number | null>(null);
  const prefsLoadedRef = useRef(false);
  const prevChapterIdRef = useRef<number | null>(null);
  const prevPortionKeyRef = useRef<string | null>(null);
  const exerciseAttemptsRef = useRef<ExerciseAttemptRecord[]>([]);

  const { data: chaptersData } = useSWR<{ chapters: ChapterSummary[]; source: string }>(
    "/api/chapters",
    fetchJson,
    { revalidateOnFocus: false },
  );

  const {
    data: hifzData,
    error: hifzError,
    isLoading: isHifzLoading,
    mutate: mutateHifz,
  } = useSWR<HifzChapterPayload>(
    `/api/hifz/${activeChapterId}?reciter=${encodeURIComponent(
      reciterId,
    )}&translation=${translationId}`,
    fetchJson,
    { keepPreviousData: true, revalidateOnFocus: false },
  );

  const loadedChapterId = hifzData?.chapter?.id ?? null;
  const verses = useMemo(
    () => (loadedChapterId === activeChapterId ? (hifzData?.verses ?? []) : []),
    [hifzData?.verses, loadedChapterId, activeChapterId],
  );
  const chapters = useMemo(() => chaptersData?.chapters ?? [], [chaptersData?.chapters]);

  const effectivePortion = useMemo<SharedQuranPortion>(
    () =>
      selectedPortion && selectedPortion.chapterId === activeChapterId
        ? selectedPortion
        : buildPortionFromSurah(activeChapterId),
    [selectedPortion, activeChapterId],
  );

  const effectivePortionKey = `${effectivePortion.kind}:${effectivePortion.juzNumber ?? 0}:${effectivePortion.chapterId}:${effectivePortion.startVerse}:${effectivePortion.endVerse}`;

  const dueVerseCount = useMemo(
    () => verses.filter((v) => isVerseDueForReview(reviews[v.verseKey])).length,
    [verses, reviews],
  );

  const filteredVerses = useMemo(() => {
    if (!filterDueOnly || dueVerseCount === 0) return verses;
    return verses.filter((v) => isVerseDueForReview(reviews[v.verseKey]));
  }, [verses, filterDueOnly, dueVerseCount, reviews]);

  // Responsive inspector layout watcher (<1200px uses modal overlay/bottom sheet)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(max-width: 1199px)");
    const sync = () => setIsOverlayInspector(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // Load persisted studio prefs, resume cursor, and local notes safely after mount
  useEffect(() => {
    try {
      const savedPrefs = localStorage.getItem(STUDIO_PREFS_KEY);
      if (savedPrefs) {
        const parsed = JSON.parse(savedPrefs) as {
          scriptVariant?: ScriptVariant;
          reciterId?: string;
          showTranslation?: boolean;
          translationPrefVersion?: number;
          showWbwGloss?: boolean;
          showMutashabihat?: boolean;
          arabicFontRem?: number;
          translationFontRem?: number;
        };
        if (parsed.scriptVariant === "indopak" || parsed.scriptVariant === "uthmani") {
          setScriptVariant(parsed.scriptVariant);
        }
        if (
          typeof parsed.reciterId === "string" &&
          RECITER_OPTIONS.some((r) => r.id === parsed.reciterId)
        ) {
          setReciterId(parsed.reciterId);
        }
        if (parsed.translationPrefVersion === 2 && typeof parsed.showTranslation === "boolean") {
          setShowTranslation(parsed.showTranslation);
        }
        if (typeof parsed.showWbwGloss === "boolean") {
          setShowWbwGloss(parsed.showWbwGloss);
        }
        if (typeof parsed.showMutashabihat === "boolean") {
          setShowMutashabihat(parsed.showMutashabihat);
        }
        if (
          typeof parsed.arabicFontRem === "number" &&
          parsed.arabicFontRem >= 1.5 &&
          parsed.arabicFontRem <= 3
        ) {
          setArabicFontRem(parsed.arabicFontRem);
        }
        if (
          typeof parsed.translationFontRem === "number" &&
          parsed.translationFontRem >= 0.8 &&
          parsed.translationFontRem <= 1.5
        ) {
          setTranslationFontRem(parsed.translationFontRem);
        }
      }

      const savedLast = localStorage.getItem(LAST_STUDIED_KEY);
      if (savedLast) {
        const parsedLast = JSON.parse(savedLast) as {
          chapterId?: number;
          nameSimple?: string;
          verseNumber?: number;
        };
        if (parsedLast.chapterId && parsedLast.nameSimple && parsedLast.verseNumber) {
          setLastStudied({
            chapterId: parsedLast.chapterId,
            nameSimple: parsedLast.nameSimple,
            verseNumber: parsedLast.verseNumber,
          });
        }
      }

      const savedNotes = localStorage.getItem(LOCAL_NOTES_KEY);
      if (savedNotes) {
        const parsedNotes = JSON.parse(savedNotes) as LocalVerseNote[];
        if (Array.isArray(parsedNotes)) {
          setLocalNotes(parsedNotes);
        }
      }

      const savedAttempts = localStorage.getItem(EXERCISE_ATTEMPTS_KEY);
      if (savedAttempts) {
        const parsedAttempts = JSON.parse(savedAttempts) as ExerciseAttemptRecord[];
        if (Array.isArray(parsedAttempts)) {
          exerciseAttemptsRef.current = parsedAttempts;
        }
      }

      const savedTargeted = localStorage.getItem(TARGETED_PRACTICE_KEY);
      if (savedTargeted) {
        const parsedTargeted = JSON.parse(savedTargeted) as TargetedPracticeTask[];
        if (Array.isArray(parsedTargeted)) {
          setTargetedPracticeTasks(parsedTargeted);
        }
      }

      const loadedMap = loadActorGuidedSessionsMap(actorKey, localStorage);

      const bestForChapter = selectBestGuidedSessionForChapter(loadedMap, activeChapterId);
      if (bestForChapter) {
        const normalizedStage = normalizeGuidedStageId(bestForChapter.stageId);
        const clampedStage = getGuidedStageIndex(normalizedStage);
        setSessionTrack(bestForChapter.sessionTrack);
        setGuidedRecallMethod(bestForChapter.guidedRecallMethod);
        setGuidedSessionId(bestForChapter.sessionId);
        setGuidedRunning(bestForChapter.guidedRunning);
        setGuidedCompleted(bestForChapter.guidedCompleted);
        setGuidedStageIdx(clampedStage);
        setGuidedCurrentAyah(bestForChapter.currentAyahNumber);
        setRepetitionsCompleted(bestForChapter.repetitionsCompleted ?? 0);
        setConnectedUpToAyah(bestForChapter.connectedUpToAyah ?? bestForChapter.rangeStart);
        setRangeStart(bestForChapter.rangeStart);
        setRangeEnd(bestForChapter.rangeEnd);
        setLoopTarget(bestForChapter.loopTarget);
        setPracticeLog({
          ...createEmptyPracticeLog(),
          ...bestForChapter.practiceLog,
        });
        setConsistencyLogged(bestForChapter.consistencyLogged);
        if (bestForChapter.studioMode === "guided" && bestForChapter.guidedRunning) {
          setStudioMode("adaptive");
          setRecallLevel("visible");
          if (!pendingResumeVerseRef.current) {
            pendingResumeVerseRef.current = bestForChapter.currentAyahNumber;
          }
        }
        prevChapterIdRef.current = activeChapterId;
      } else {
        setGuidedRunning(false);
        setGuidedCompleted(false);
        setGuidedStageIdx(0);
        setStudioMode("adaptive");
        setPracticeLog(createEmptyPracticeLog());
      }
    } catch {
      // Ignore storage failures
    } finally {
      prefsLoadedRef.current = true;
    }
  }, [activeChapterId, actorKey]);

  // Reload studio-owned state cleanly if a cloud backup restore arrives while mounted
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleRestored = () => {
      try {
        const savedNotes = localStorage.getItem(LOCAL_NOTES_KEY);
        if (savedNotes) {
          const parsedNotes = JSON.parse(savedNotes) as LocalVerseNote[];
          if (Array.isArray(parsedNotes)) setLocalNotes(parsedNotes);
        }
        const savedAttempts = localStorage.getItem(EXERCISE_ATTEMPTS_KEY);
        if (savedAttempts) {
          const parsedAttempts = JSON.parse(savedAttempts) as ExerciseAttemptRecord[];
          if (Array.isArray(parsedAttempts)) exerciseAttemptsRef.current = parsedAttempts;
        }
        const savedTargeted = localStorage.getItem(TARGETED_PRACTICE_KEY);
        if (savedTargeted) {
          const parsedTargeted = JSON.parse(savedTargeted) as TargetedPracticeTask[];
          if (Array.isArray(parsedTargeted)) setTargetedPracticeTasks(parsedTargeted);
        }
        loadActorGuidedSessionsMap(actorKey, localStorage);
      } catch {
        // Ignore reload errors cleanly
      }
    };
    window.addEventListener(SAFH_BACKUP_RESTORED_EVENT, handleRestored);
    return () => window.removeEventListener(SAFH_BACKUP_RESTORED_EVENT, handleRestored);
  }, [actorKey]);

  // Multi-session Guided persistence: saves/updates this portion's session in actor-isolated storage
  // without ever overwriting paused sessions in other Surahs, portions, or user accounts.
  useEffect(() => {
    if (!prefsLoadedRef.current) return;
    if (!guidedRunning && !guidedCompleted) {
      return;
    }
    const safeMin = Math.max(1, Math.min(rangeStart, rangeEnd));
    const safeMax = Math.max(safeMin, Math.max(rangeStart, rangeEnd));
    const safeCurrentAyah = Math.max(safeMin, Math.min(safeMax, guidedCurrentAyah));
    const currentStage = GUIDED_STAGES[guidedStageIdx] ?? GUIDED_STAGES[0];
    const portionKey = buildGuidedPortionKey(activeChapterId, safeMin, safeMax);
    const entry: PersistedGuidedSession = {
      portionKey,
      chapterId: activeChapterId,
      studioMode,
      sessionId: guidedSessionId,
      sessionTrack,
      guidedRecallMethod,
      guidedRunning,
      guidedCompleted,
      stageId: currentStage.id,
      guidedStageIdx,
      currentAyahNumber: safeCurrentAyah,
      repetitionsCompleted,
      connectedUpToAyah: Math.max(safeMin, connectedUpToAyah),
      rangeStart: safeMin,
      rangeEnd: safeMax,
      loopTarget,
      practiceLog,
      consistencyLogged,
      updatedAt: new Date().toISOString(),
    };

    try {
      const existingMap = loadActorGuidedSessionsMap(actorKey, localStorage);
      const nextMap = upsertGuidedSessionInMap(existingMap, entry);
      saveActorGuidedSessionsMap(actorKey, nextMap, localStorage);
      emitLocalStateChangedEvent();
    } catch {
      // Ignore storage failures
    }
  }, [
    activeChapterId,
    actorKey,
    studioMode,
    guidedSessionId,
    sessionTrack,
    guidedRecallMethod,
    guidedRunning,
    guidedCompleted,
    guidedStageIdx,
    guidedCurrentAyah,
    repetitionsCompleted,
    connectedUpToAyah,
    rangeStart,
    rangeEnd,
    loopTarget,
    practiceLog,
    consistencyLogged,
  ]);

  // Persist user studio prefs and broadcast changes across routes (/read, /search, /revision, /exam)
  useEffect(() => {
    if (!prefsLoadedRef.current) return;
    try {
      localStorage.setItem(
        STUDIO_PREFS_KEY,
        JSON.stringify({
          scriptVariant,
          reciterId,
          showTranslation,
          translationPrefVersion: 2,
          showWbwGloss,
          showMutashabihat,
          arabicFontRem,
          translationFontRem,
        }),
      );
      notifyScriptPrefsChanged();
    } catch {
      // Ignore storage failures
    }
  }, [
    scriptVariant,
    reciterId,
    showTranslation,
    showWbwGloss,
    showMutashabihat,
    arabicFontRem,
    translationFontRem,
  ]);

  // Sync late deep-link or portion navigation updates into the active verse cursor
  useEffect(() => {
    if (!initialVerseNumber || initialVerseNumber < 1) return;
    if (lastAppliedInitialVerseRef.current === initialVerseNumber) return;
    lastAppliedInitialVerseRef.current = initialVerseNumber;
    pendingResumeVerseRef.current = initialVerseNumber;
    if (loadedChapterId === activeChapterId && verses.length > 0) {
      const idx = Math.max(0, Math.min(verses.length - 1, initialVerseNumber - 1));
      setActiveVerseIndex(idx);
      pendingResumeVerseRef.current = null;
    }
  }, [initialVerseNumber, activeChapterId, loadedChapterId, verses.length]);

  // Reset chapter & portion cursors cleanly once the target Surah verses actually finish loading
  useEffect(() => {
    if (loadedChapterId !== activeChapterId || verses.length === 0) {
      return;
    }

    const isInitialMount = prevChapterIdRef.current === null;
    const isChapterSwitch = !isInitialMount && prevChapterIdRef.current !== activeChapterId;
    const isPortionSwitch =
      prevPortionKeyRef.current !== null && prevPortionKeyRef.current !== effectivePortionKey;

    if (isInitialMount || (!isChapterSwitch && !isPortionSwitch)) {
      prevChapterIdRef.current = activeChapterId;
      prevPortionKeyRef.current = effectivePortionKey;
      const targetVerse = pendingResumeVerseRef.current;
      if (targetVerse) {
        const idx = Math.max(0, Math.min(verses.length - 1, targetVerse - 1));
        setActiveVerseIndex(idx);
        pendingResumeVerseRef.current = null;
      } else if (isInitialMount && effectivePortion.startVerse > 1) {
        const idx = Math.max(0, Math.min(verses.length - 1, effectivePortion.startVerse - 1));
        setActiveVerseIndex(idx);
      }
      setRangeStart(Math.max(1, Math.min(verses.length, effectivePortion.startVerse)));
      setRangeEnd(Math.max(1, Math.min(verses.length, effectivePortion.endVerse)));
      return;
    }

    prevChapterIdRef.current = activeChapterId;
    prevPortionKeyRef.current = effectivePortionKey;
    setRevealedKeys({});
    setLocallyHiddenKeys({});
    setAssistedKeys({});
    setWordHintCounts({});

    const targetVerseNum = pendingResumeVerseRef.current ?? effectivePortion.startVerse;
    const targetIdx = Math.max(0, Math.min(verses.length - 1, (targetVerseNum || 1) - 1));
    setActiveVerseIndex(targetIdx);
    pendingResumeVerseRef.current = null;

    setActiveWordPosition(null);
    setInspectedWord(null);
    setFilterDueOnly(false);
    setRangeStart(Math.max(1, Math.min(verses.length, effectivePortion.startVerse)));
    setRangeEnd(Math.max(1, Math.min(verses.length, effectivePortion.endVerse)));

    if (isChapterSwitch) {
      setAudioStatus("idle");
      setAudioError(null);
      setCurrentTimeSec(0);
      setDurationSec(0);
      setCurrentLoopCount(1);
      setGuidedRunning(false);
      setGuidedCompleted(false);
      setGuidedStageIdx(0);
      setPracticeLog(createEmptyPracticeLog());
      setConsistencyLogged(false);
      if (audioRef.current) {
        audioRef.current.pause();
      }
    }
  }, [
    activeChapterId,
    loadedChapterId,
    verses.length,
    effectivePortion.startVerse,
    effectivePortion.endVerse,
    effectivePortionKey,
  ]);

  const activeVerse: HifzVerseItem | undefined = verses[activeVerseIndex] ?? verses[0];
  const isPlaying = audioStatus === "playing";
  const effectiveAudioStatus: AudioPlaybackStatus = !activeVerse?.audioUrl
    ? "unavailable"
    : audioStatus;

  useEffect(() => {
    setCurrentTimeSec(0);
    setDurationSec(0);
    setAudioError(null);
    setAudioStatus((prev) => (prev === "playing" ? "playing" : "idle"));
  }, [activeVerse?.verseKey]);

  // Reload HTMLAudioElement seamlessly whenever activeVerse.audioUrl changes (e.g. reciter switch)
  useEffect(() => {
    const nextUrl = activeVerse?.audioUrl ?? null;
    const audio = audioRef.current;
    if (!nextUrl || !audio) return;
    if (lastAudioUrlRef.current === nextUrl) return;

    const wasActivelyPlaying = !audio.paused && lastAudioUrlRef.current !== null;
    lastAudioUrlRef.current = nextUrl;

    setCurrentTimeSec(0);
    setDurationSec(0);
    setAudioError(null);

    const reqId = ++playRequestIdRef.current;
    audio.src = nextUrl;
    audio.load();
    audio.playbackRate = playbackSpeed;

    if (wasActivelyPlaying) {
      setAudioStatus("loading");
      audio
        .play()
        .then(() => {
          if (playRequestIdRef.current === reqId) {
            setAudioStatus("playing");
            setAudioError(null);
          }
        })
        .catch((err) => {
          if (err && typeof err === "object" && "name" in err && err.name === "AbortError") {
            return;
          }
          if (playRequestIdRef.current === reqId && audio.paused) {
            setAudioStatus("error");
            setAudioError("Tap Retry to play audio.");
          }
        });
    } else {
      setAudioStatus("idle");
    }
  }, [activeVerse?.audioUrl, playbackSpeed]);

  // Preserve assistance exposure throughout an incomplete recall attempt across mode switches
  useEffect(() => {
    const verseKey = activeVerse?.verseKey;
    if (!verseKey || lastRated[verseKey] || revealedKeys[verseKey]) return;
    if (didModeProvideAssistance(recallLevel)) {
      setAssistedKeys((prev) => (prev[verseKey] ? prev : { ...prev, [verseKey]: true }));
    }
  }, [activeVerse?.verseKey, recallLevel, lastRated, revealedKeys]);

  // Sync portion boundaries cleanly into studio audio/guided bounds when portion changes
  useEffect(() => {
    if (!selectedPortion || selectedPortion.chapterId !== activeChapterId) return;
    if (loadedChapterId !== activeChapterId || verses.length === 0) return;
    setRangeStart(Math.max(1, Math.min(verses.length, selectedPortion.startVerse)));
    setRangeEnd(Math.max(1, Math.min(verses.length, selectedPortion.endVerse)));
  }, [
    selectedPortion,
    selectedPortion?.chapterId,
    selectedPortion?.startVerse,
    selectedPortion?.endVerse,
    activeChapterId,
    loadedChapterId,
    verses.length,
  ]);

  // Persist last viewed position cleanly without fabricating studied learning progress
  const persistLastViewedAt = useCallback(
    (verseIdx: number) => {
      const verse = verses[verseIdx];
      const chapterTitle = hifzData?.chapter?.nameSimple;
      if (!prefsLoadedRef.current || !verse || !chapterTitle) return;
      try {
        localStorage.setItem(
          LAST_VIEWED_STORAGE_KEY,
          JSON.stringify({
            chapterId: activeChapterId,
            nameSimple: chapterTitle,
            verseNumber: verse.verseNumber,
            updatedAt: new Date().toISOString(),
          }),
        );
      } catch {
        // Ignore storage errors
      }
    },
    [activeChapterId, hifzData?.chapter?.nameSimple, verses],
  );

  // Record study position strictly upon genuine study interaction (reveal, compare, grading, tafsir, guided).
  // Play button clicks pass countEngagement = false so audio only credits after actual playback/completion.
  const persistLastStudiedAt = useCallback(
    (verseIdx: number, countEngagement = true) => {
      const verse = verses[verseIdx];
      const chapterTitle = hifzData?.chapter?.nameSimple;
      if (!prefsLoadedRef.current || !verse || !chapterTitle) return;
      const entry = {
        chapterId: activeChapterId,
        nameSimple: chapterTitle,
        verseNumber: verse.verseNumber,
      };
      setLastStudied((prev) =>
        prev &&
        prev.chapterId === entry.chapterId &&
        prev.nameSimple === entry.nameSimple &&
        prev.verseNumber === entry.verseNumber
          ? prev
          : entry,
      );
      try {
        localStorage.setItem(LAST_STUDIED_KEY, JSON.stringify(entry));
      } catch {
        // Ignore storage errors
      }
      if (countEngagement) {
        onRecordStudiedVerse?.(verse.verseKey);
      }
    },
    [activeChapterId, hifzData?.chapter?.nameSimple, verses, onRecordStudiedVerse],
  );

  const selectVerseWithNavigation = useCallback(
    (nextIndexOrUpdater: number | ((prev: number) => number)) => {
      if (gradeAdvanceTimerRef.current !== null) {
        window.clearTimeout(gradeAdvanceTimerRef.current);
        gradeAdvanceTimerRef.current = null;
      }
      setActiveVerseIndex((prev) => {
        const resolved =
          typeof nextIndexOrUpdater === "function"
            ? nextIndexOrUpdater(prev)
            : nextIndexOrUpdater;
        const clamped = Math.max(0, Math.min(Math.max(0, verses.length - 1), resolved));
        persistLastViewedAt(clamped);
        return clamped;
      });
    },
    [persistLastViewedAt, verses.length],
  );

  const displayedVerses = useMemo(() => {
    if (viewMode === "focus" || studioMode === "guided") {
      return activeVerse ? [activeVerse] : [];
    }
    return filteredVerses;
  }, [viewMode, studioMode, activeVerse, filteredVerses]);

  const masteredInChapter = useMemo(
    () => verses.filter((v) => (reviews[v.verseKey]?.masteryPercent ?? 0) >= 80).length,
    [verses, reviews],
  );

  const chapterMasteryPercent = verses.length
    ? Math.round((masteredInChapter / verses.length) * 100)
    : 0;

  const activeReciterShort = useMemo(() => {
    const found = RECITER_OPTIONS.find((r) => r.id === reciterId);
    if (!found) return "Al-Husary";
    if (found.id === "12") return "Al-Husary (Muallim)";
    return found.name.split(" ").slice(-1)[0] || found.name;
  }, [reciterId]);

  const loadTafsir = useCallback(
    async (verseKey: string) => {
      if (tafsirCache[verseKey]) return;
      setTafsirLoadingKey(verseKey);
      setTafsirErrors((prev) => {
        const next = { ...prev };
        delete next[verseKey];
        return next;
      });
      try {
        const payload = await fetchJson<TafsirPayload>(
          `/api/tafsir/${encodeURIComponent(verseKey)}`,
        );
        setTafsirCache((prev) => ({ ...prev, [verseKey]: payload }));
      } catch {
        setTafsirErrors((prev) => ({
          ...prev,
          [verseKey]: `Could not load Tafsir for ${verseKey}.`,
        }));
      } finally {
        setTafsirLoadingKey(null);
      }
    },
    [tafsirCache],
  );

  const openInspectorForVerse = useCallback(
    (verseKey: string, tab: InspectorTab) => {
      const idx = verses.findIndex((v) => v.verseKey === verseKey);
      if (idx >= 0) {
        setActiveVerseIndex(idx);
        persistLastStudiedAt(idx);
      } else {
        persistLastStudiedAt(activeVerseIndex);
      }
      setInspectorTab(tab);
      setInspectorOpen(true);
      if (tab === "tafsir") {
        void loadTafsir(verseKey);
      }
    },
    [verses, activeVerseIndex, persistLastStudiedAt, loadTafsir],
  );

  // Lazy-fetch tafsir when user switches to Tafsir tab while inspector is open
  useEffect(() => {
    if (inspectorOpen && inspectorTab === "tafsir" && activeVerse) {
      void loadTafsir(activeVerse.verseKey);
    }
  }, [inspectorOpen, inspectorTab, activeVerse, loadTafsir]);

  const playVerseAtIndex = useCallback(
    (idx: number, resetLoop = true) => {
      const clamped = Math.max(0, Math.min(verses.length - 1, idx));
      const verse = verses[clamped];
      if (!verse?.audioUrl || !audioRef.current) {
        setAudioError("Audio track unavailable for this ayah.");
        setAudioStatus("unavailable");
        return;
      }

      setActiveVerseIndex(clamped);
      persistLastStudiedAt(clamped, false);
      setActiveWordPosition(null);
      setAudioError(null);
      setAudioStatus("loading");
      if (resetLoop) {
        setCurrentLoopCount(1);
      }

      const audio = audioRef.current;
      const reqId = ++playRequestIdRef.current;
      if (lastAudioUrlRef.current !== verse.audioUrl || audio.src !== verse.audioUrl) {
        lastAudioUrlRef.current = verse.audioUrl;
        audio.src = verse.audioUrl;
        audio.load();
      }
      listeningTrackerRef.current = {
        verseKey: verse.verseKey,
        lastTimeSec: audio.currentTime || 0,
        playedOnVerseSec: 0,
        pendingDeltaSec: listeningTrackerRef.current.pendingDeltaSec,
        emittedCompleteForKey:
          listeningTrackerRef.current.emittedCompleteForKey === verse.verseKey
            ? verse.verseKey
            : null,
      };
      audio.playbackRate = playbackSpeed;
      audio
        .play()
        .then(() => {
          if (playRequestIdRef.current !== reqId) return;
          setAudioStatus("playing");
          setAudioError(null);
          setPracticeLog((prev) => ({
            ...prev,
            studiedKeys: prev.studiedKeys.includes(verse.verseKey)
              ? prev.studiedKeys
              : [...prev.studiedKeys, verse.verseKey],
          }));
        })
        .catch((err) => {
          if (err && typeof err === "object" && "name" in err && err.name === "AbortError") {
            return;
          }
          if (playRequestIdRef.current !== reqId) return;
          if (!audio.paused) return;
          setAudioStatus("error");
          setAudioError("Tap Retry to play audio.");
        });
    },
    [verses, playbackSpeed, persistLastStudiedAt],
  );

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed]);

  const togglePlayActive = useCallback(() => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setAudioStatus("ready");
      return;
    }
    playVerseAtIndex(activeVerseIndex, false);
  }, [isPlaying, playVerseAtIndex, activeVerseIndex]);

  const toggleRevealVerse = useCallback(
    (verseKey: string, markAsHint = true) => {
      const idx = verses.findIndex((v) => v.verseKey === verseKey);
      if (idx >= 0) persistLastStudiedAt(idx);
      setRevealedKeys((prev) => {
        const nextValue = !prev[verseKey];
        if (nextValue && markAsHint) {
          setAssistedKeys((a) => ({ ...a, [verseKey]: true }));
        }
        return {
          ...prev,
          [verseKey]: nextValue,
        };
      });
    },
    [persistLastStudiedAt, verses],
  );

  const revealForCompare = useCallback(
    (verseKey: string) => {
      const idx = verses.findIndex((v) => v.verseKey === verseKey);
      if (idx >= 0) persistLastStudiedAt(idx);
      setRevealedKeys((prev) => ({ ...prev, [verseKey]: true }));
    },
    [persistLastStudiedAt, verses],
  );

  const revealFirstWordHint = useCallback(
    (verse: HifzVerseItem) => {
      const totalWords = getVerseWordTokens(verse, scriptVariant).length;
      if (totalWords === 0) return;
      setAssistedKeys((prev) => ({ ...prev, [verse.verseKey]: true }));
      setWordHintCounts((prev) => {
        const current = prev[verse.verseKey] ?? 0;
        if (current >= totalWords) return prev;
        return { ...prev, [verse.verseKey]: current + 1 };
      });
    },
    [scriptVariant],
  );

  const playFirstWordHintAudio = useCallback(
    (verse: HifzVerseItem) => {
      setAssistedKeys((prev) => ({ ...prev, [verse.verseKey]: true }));
      const totalWords = verse.words?.length ?? 0;
      const revealedCount = wordHintCounts[verse.verseKey] ?? 0;
      const wordIdx =
        totalWords > 0 ? Math.min(revealedCount, totalWords - 1) : 0;
      const wbwUrl = verse.words?.[wordIdx]?.audioUrl ?? null;
      const targetUrl = wbwUrl || (wordIdx === 0 ? verse.audioUrl : null);
      const wbwAudio = wbwAudioRef.current;
      if (!targetUrl || !wbwAudio) {
        onNotice("Word voice hint unavailable for this ayah.", "error");
        return;
      }

      try {
        wbwAudio.pause();
        wbwAudio.currentTime = 0;
        wbwAudio.src = targetUrl;
        setVoiceHintPlayingKey(verse.verseKey);
        const clearPlaying = () =>
          setVoiceHintPlayingKey((cur) => (cur === verse.verseKey ? null : cur));
        wbwAudio.onended = clearPlaying;
        wbwAudio.onerror = clearPlaying;
        wbwAudio.play().catch(clearPlaying);
        if (!wbwUrl) {
          window.setTimeout(() => {
            if (!wbwAudio.paused && wbwAudio.src === targetUrl) {
              wbwAudio.pause();
              clearPlaying();
            }
          }, 1100);
        }
      } catch {
        setVoiceHintPlayingKey(null);
      }
    },
    [onNotice, wordHintCounts],
  );

  const startFreshAttemptForVerse = useCallback((verseKey: string) => {
    setLastRated((prev) => {
      const next = { ...prev };
      delete next[verseKey];
      return next;
    });
    setRevealedKeys((prev) => {
      const next = { ...prev };
      delete next[verseKey];
      return next;
    });
    setLocallyHiddenKeys((prev) => {
      const next = { ...prev };
      delete next[verseKey];
      return next;
    });
    setWordHintCounts((prev) => {
      const next = { ...prev };
      delete next[verseKey];
      return next;
    });
    setAssistedKeys((prev) => {
      const next = { ...prev };
      if (didModeProvideAssistance(recallLevel)) {
        next[verseKey] = true;
      } else {
        delete next[verseKey];
      }
      return next;
    });
  }, [recallLevel]);

  // Dismiss visibility dropdown smoothly when tapping/clicking anywhere outside or pressing Escape
  useEffect(() => {
    if (!assistanceOpen) return;
    const handleOutside = (event: PointerEvent) => {
      if (assistanceWrapRef.current && !assistanceWrapRef.current.contains(event.target as Node)) {
        setAssistanceOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setAssistanceOpen(false);
      }
    };
    document.addEventListener("pointerdown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("pointerdown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [assistanceOpen]);

  // Keyboard shortcuts (desktop) without hijacking inputs
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (event.code === "Space" && verses.length > 0) {
        event.preventDefault();
        togglePlayActive();
      } else if (event.key === "ArrowRight" && verses.length > 0) {
        selectVerseWithNavigation((prev) => Math.min(verses.length - 1, prev + 1));
      } else if (event.key === "ArrowLeft" && verses.length > 0) {
        selectVerseWithNavigation((prev) => Math.max(0, prev - 1));
      } else if (
        (event.key === "r" || event.key === "R") &&
        activeVerse &&
        recallLevel !== "visible"
      ) {
        toggleRevealVerse(activeVerse.verseKey);
      } else if (event.key === "i" || event.key === "I") {
        setInspectorOpen((prev) => !prev);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [verses.length, activeVerse, recallLevel, togglePlayActive, toggleRevealVerse, selectVerseWithNavigation]);

  const handleTimeUpdate = () => {
    if (!audioRef.current) return;
    const curTime = audioRef.current.currentTime || 0;
    const dur = Number.isFinite(audioRef.current.duration) ? audioRef.current.duration : 0;
    setCurrentTimeSec(curTime);
    if (dur > 0) {
      setDurationSec(dur);
    }
    if (!audioRef.current.paused && audioError) {
      setAudioError(null);
    }

    const tracker = listeningTrackerRef.current;
    const vKey = activeVerse?.verseKey ?? tracker.verseKey;
    if (!audioRef.current.paused && vKey) {
      if (tracker.verseKey !== vKey) {
        tracker.verseKey = vKey;
        tracker.lastTimeSec = curTime;
        tracker.playedOnVerseSec = 0;
      } else {
        const rawDelta = curTime - tracker.lastTimeSec;
        if (rawDelta > 0 && rawDelta <= 1.75) {
          tracker.playedOnVerseSec += rawDelta;
          tracker.pendingDeltaSec += rawDelta;
        }
        tracker.lastTimeSec = curTime;
      }

      const ayahCompletedNow =
        dur >= 2 &&
        curTime >= dur * 0.85 &&
        tracker.playedOnVerseSec >= dur * 0.75 &&
        tracker.emittedCompleteForKey !== vKey;

      if (ayahCompletedNow || tracker.pendingDeltaSec >= 10) {
        const deltaToFlush = tracker.pendingDeltaSec;
        tracker.pendingDeltaSec = 0;
        if (ayahCompletedNow) {
          tracker.emittedCompleteForKey = vKey;
        }
        onRecordListeningProgress?.({
          verseKey: vKey,
          deltaSeconds: deltaToFlush,
          ayahCompleted: ayahCompletedNow,
        });
      }
    }

    if (!activeVerse?.segments?.length) return;
    const ms = curTime * 1000;
    const seg = activeVerse.segments.find(([, start, end]) => ms >= start && ms <= end);
    setActiveWordPosition(seg ? seg[0] : null);
  };

  const handleAudioEnded = () => {
    setActiveWordPosition(null);
    const tracker = listeningTrackerRef.current;
    const dur = Number.isFinite(audioRef.current?.duration) ? audioRef.current?.duration ?? 0 : 0;
    const vKey = activeVerse?.verseKey ?? tracker.verseKey;
    if (vKey && tracker.playedOnVerseSec >= Math.max(1.5, dur * 0.7)) {
      const ayahCompletedNow = tracker.emittedCompleteForKey !== vKey;
      const deltaToFlush = tracker.pendingDeltaSec;
      tracker.pendingDeltaSec = 0;
      if (ayahCompletedNow) {
        tracker.emittedCompleteForKey = vKey;
      }
      if (ayahCompletedNow || deltaToFlush > 0) {
        onRecordListeningProgress?.({
          verseKey: vKey,
          deltaSeconds: deltaToFlush,
          ayahCompleted: ayahCompletedNow,
        });
      }
    }
    tracker.playedOnVerseSec = 0;
    tracker.lastTimeSec = 0;

    if (currentLoopCount < loopTarget) {
      setCurrentLoopCount((prev) => prev + 1);
      if (guidedRunning && GUIDED_STAGES[guidedStageIdx]?.id === "repeat") {
        setRepetitionsCompleted((prev) => Math.min(loopTarget, prev + 1));
      }
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
        audioRef.current.play().catch(() => setAudioStatus("ready"));
      }
      return;
    }

    const currentNumber = activeVerse?.verseNumber ?? 1;
    const minNumber = Math.min(rangeStart, rangeEnd);
    const maxNumber = Math.max(rangeStart, rangeEnd);

    if (currentNumber < maxNumber && activeVerseIndex + 1 < verses.length) {
      playVerseAtIndex(activeVerseIndex + 1, true);
    } else if (rangeLoopEnabled && verses.length > 0) {
      const startIndex = Math.max(
        0,
        verses.findIndex((v) => v.verseNumber >= minNumber),
      );
      playVerseAtIndex(startIndex, true);
    } else {
      setAudioStatus("ready");
    }
  };

  const handleWordClick = (verseKey: string, word: HifzWordItem, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const hidden =
      recallLevel !== "visible" && !revealedKeys[verseKey];
    if (hidden) {
      onNotice("Reveal this ayah first to inspect word meanings (marks assisted recall).", "error");
      return;
    }
    setInspectedWord({ verseKey, word });
    setActiveVerseIndex((prev) => {
      const targetIdx = verses.findIndex((v) => v.verseKey === verseKey);
      return targetIdx >= 0 ? targetIdx : prev;
    });
    setActiveWordPosition(word.position);
    if (word.audioUrl && wbwAudioRef.current) {
      const wbwAudio = wbwAudioRef.current;
      wbwAudio.src = word.audioUrl;
      wbwAudio.onended = () => {
        if (!isPlaying) {
          setActiveWordPosition((cur) => (cur === word.position ? null : cur));
        }
      };
      wbwAudio.onerror = () => {
        if (!isPlaying) {
          setActiveWordPosition((cur) => (cur === word.position ? null : cur));
        }
      };
      wbwAudio.play().catch(() => {
        // Silent fallback if browser blocks rapid word audio
      });
      const heardSet = (wbwHeardRef.current[verseKey] ??= new Set<number>());
      heardSet.add(word.position);
      const totalWords = verses.find((v) => v.verseKey === verseKey)?.words.length ?? 0;
      const requiredWords =
        totalWords > 0
          ? Math.min(totalWords, totalWords <= 2 ? totalWords : Math.max(2, Math.ceil(totalWords * 0.6)))
          : 2;
      if (heardSet.size >= requiredWords && !wbwCreditedRef.current.has(verseKey)) {
        wbwCreditedRef.current.add(verseKey);
        if (onRecordWbwCoverage) {
          onRecordWbwCoverage(verseKey);
        } else {
          onRecordStudiedVerse?.(verseKey);
        }
      }
    }
  };

  const handleRateAyah = (verseKey: string, rating: ReviewRating) => {
    // Prevent duplicate scheduling/reward writes within the same recall attempt
    if (lastRated[verseKey]) return;

    const ratedIdx = verses.findIndex((v) => v.verseKey === verseKey);
    persistLastStudiedAt(ratedIdx >= 0 ? ratedIdx : activeVerseIndex);
    const usedAssist = Boolean(
      assistedKeys[verseKey] || didModeProvideAssistance(recallLevel),
    );
    onRateVerse(verseKey, rating, {
      assisted: usedAssist,
      recallLevel,
    });
    setLastRated((p) => ({ ...p, [verseKey]: rating }));

    setPracticeLog((prev) => {
      if (rating === "again") {
        return {
          ...prev,
          revisionKeys: prev.revisionKeys.includes(verseKey)
            ? prev.revisionKeys
            : [...prev.revisionKeys, verseKey],
        };
      }
      if (usedAssist || recallLevel === "visible") {
        return {
          ...prev,
          assistedKeys: prev.assistedKeys.includes(verseKey)
            ? prev.assistedKeys
            : [...prev.assistedKeys, verseKey],
        };
      }
      return {
        ...prev,
        independentKeys: prev.independentKeys.includes(verseKey)
          ? prev.independentKeys
          : [...prev.independentKeys, verseKey],
      };
    });

    const ratingLabel =
      rating === "again"
        ? "Again"
        : rating === "hard"
          ? "Hard"
          : rating === "good"
            ? "Good"
            : "Easy";

    if (viewMode === "focus" && ratedIdx >= 0) {
      if (ratedIdx < verses.length - 1) {
        if (gradeAdvanceTimerRef.current !== null) {
          window.clearTimeout(gradeAdvanceTimerRef.current);
          gradeAdvanceTimerRef.current = null;
        }
        setActiveVerseIndex(ratedIdx + 1);
        setRevealedKeys({});
        setLocallyHiddenKeys({});
        setWordHintCounts({});
        setInspectedWord(null);
        setActiveWordPosition(null);
        onNotice(`Saved ${verseKey} · ${ratingLabel}`);
      } else {
        advanceToNextPortion(`Saved ${verseKey} · ${ratingLabel}`);
      }
    }
  };

  const handleSaveNoteForVerse = async (verseKey: string, body: string) => {
    const syncedRemotely = onSaveNote ? await onSaveNote(verseKey, body) : false;
    if (!syncedRemotely) {
      const entry: LocalVerseNote = {
        id: `local-${Date.now()}`,
        verseKey,
        body,
        createdAt: new Date().toISOString(),
      };
      setLocalNotes((prev) => {
        const next = [entry, ...prev];
        try {
          localStorage.setItem(LOCAL_NOTES_KEY, JSON.stringify(next));
          emitLocalStateChangedEvent();
        } catch {
          // Ignore storage error
        }
        return next;
      });
      onNotice(`Saved local Hifz note for ${verseKey}.`, "success");
    }
  };

  const activeIsMaskedAndHidden = Boolean(
    activeVerse && recallLevel !== "visible" && !revealedKeys[activeVerse.verseKey],
  );
  const currentChapterSummary =
    (hifzData?.chapter?.id === activeChapterId ? hifzData.chapter : undefined) ??
    chapters.find((ch) => ch.id === activeChapterId);

  const nextSurahOrJuzPortion = useMemo<SharedQuranPortion | null>(() => {
    if (effectivePortion.kind === "juz" && effectivePortion.juzNumber) {
      const segs = getJuzVerseSegments(effectivePortion.juzNumber);
      const currSegIdx = segs.findIndex(
        (seg) =>
          seg.chapterId === activeChapterId &&
          seg.startVerse === effectivePortion.startVerse,
      );
      if (currSegIdx >= 0 && currSegIdx < segs.length - 1) {
        const nextSeg = segs[currSegIdx + 1]!;
        return buildPortionFromJuz(effectivePortion.juzNumber, nextSeg.chapterId);
      }
      if (effectivePortion.juzNumber < 30) {
        return buildPortionFromJuz(effectivePortion.juzNumber + 1);
      }
      return null;
    }

    const totalChapterVerses = currentChapterSummary?.versesCount ?? verses.length;
    const reachesSurahEnd =
      totalChapterVerses <= 0 || effectivePortion.endVerse >= totalChapterVerses;
    if (reachesSurahEnd && activeChapterId < 114) {
      return buildPortionFromSurah(activeChapterId + 1);
    }
    return null;
  }, [activeChapterId, currentChapterSummary?.versesCount, effectivePortion, verses.length]);

  const advanceToNextPortion = useCallback(
    (ratingSuffix?: string) => {
      if (!nextSurahOrJuzPortion) {
        if (activeChapterId === 114) {
          onNotice(
            ratingSuffix
              ? `${ratingSuffix} · Completed 114. An-Nas`
              : "Completed 114. An-Nas",
            "success",
          );
        }
        return;
      }

      if (gradeAdvanceTimerRef.current !== null) {
        window.clearTimeout(gradeAdvanceTimerRef.current);
        gradeAdvanceTimerRef.current = null;
      }
      pendingResumeVerseRef.current = nextSurahOrJuzPortion.startVerse;
      setRevealedKeys({});
      setLocallyHiddenKeys({});
      setWordHintCounts({});
      setInspectedWord(null);
      setActiveWordPosition(null);

      if (onSelectPortion) {
        onSelectPortion(nextSurahOrJuzPortion);
      } else {
        onSelectChapter(nextSurahOrJuzPortion.chapterId);
      }

      const completedName = currentChapterSummary?.nameSimple ?? `Surah ${activeChapterId}`;
      onNotice(
        ratingSuffix
          ? `${ratingSuffix} · Completed ${completedName}, starting ${nextSurahOrJuzPortion.label}`
          : `Completed ${completedName} · Starting ${nextSurahOrJuzPortion.label}`,
        "success",
      );
    },
    [
      activeChapterId,
      currentChapterSummary?.nameSimple,
      nextSurahOrJuzPortion,
      onNotice,
      onSelectChapter,
      onSelectPortion,
    ],
  );

  return (
    <div className={`${s.studioRoot} ${isQuietCanvas ? s.studioRootQuiet : ""}`}>
      {/* Single persistent HTMLAudioElement audio controller */}
      <audio
        ref={audioRef}
        onLoadStart={() => setAudioStatus("loading")}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleTimeUpdate}
        onDurationChange={handleTimeUpdate}
        onWaiting={() => setAudioStatus("loading")}
        onCanPlay={() => {
          setAudioError(null);
          setAudioStatus((prev) => (prev === "playing" ? "playing" : "ready"));
        }}
        onError={() => {
          if (!audioRef.current?.currentSrc) return;
          setAudioStatus("error");
          setAudioError("Tap Retry to play audio.");
        }}
        onEnded={handleAudioEnded}
        onPause={() => {
          setAudioStatus((prev) => (prev === "loading" ? "loading" : "ready"));
        }}
        onPlaying={() => {
          setAudioStatus("playing");
          setAudioError(null);
        }}
        onPlay={() => {
          setAudioStatus("playing");
          setAudioError(null);
        }}
      />
      <audio ref={wbwAudioRef} />

      <div
        className={`${s.workspaceGrid} ${
          inspectorOpen && !isOverlayInspector ? s.workspaceGridWithInspector : ""
        }`}
      >
        <div className={s.canvasColumn}>
          {/* Compact Editorial Surah & Mode Header */}
          <header className={s.studioHeader}>
            <div className={s.headerTopRow}>
              <div className={s.titleBlock}>
                <div className={s.surahTitleRow}>
                  <h1 className={s.surahHeading}>
                    {currentChapterSummary?.nameSimple ?? `Surah ${activeChapterId}`}
                  </h1>
                  {currentChapterSummary?.nameArabic ? (
                    <span className={`arabic-script ${s.surahArabicName}`}>
                      {currentChapterSummary.nameArabic}
                    </span>
                  ) : null}
                </div>
                <p className={s.surahMetaLine}>
                  {isHifzLoading && verses.length === 0 ? (
                    <span>Loading Surah…</span>
                  ) : hifzError && verses.length === 0 ? (
                    <span>Unable to load Surah</span>
                  ) : (
                    <>
                      <span>{verses.length || currentChapterSummary?.versesCount || 0} ayahs</span>
                      {masteredInChapter > 0 ? (
                        <>
                          <span>·</span>
                          <span>
                            {masteredInChapter} memorised ({chapterMasteryPercent}%)
                          </span>
                        </>
                      ) : null}
                    </>
                  )}
                </p>
              </div>

              <div className={s.headerControls}>
                <QuranPortionPicker
                  portion={effectivePortion}
                  allowRange
                  align="right"
                  onChange={(nextPortion) => {
                    pendingResumeVerseRef.current = nextPortion.startVerse;
                    if (loadedChapterId === nextPortion.chapterId && verses.length > 0) {
                      setRangeStart(Math.max(1, Math.min(verses.length, nextPortion.startVerse)));
                      setRangeEnd(Math.max(1, Math.min(verses.length, nextPortion.endVerse)));
                      setActiveVerseIndex(
                        Math.max(0, Math.min(verses.length - 1, nextPortion.startVerse - 1)),
                      );
                      pendingResumeVerseRef.current = null;
                    }
                    if (onSelectPortion) {
                      onSelectPortion(nextPortion);
                    } else if (nextPortion.chapterId !== activeChapterId) {
                      onSelectChapter(nextPortion.chapterId);
                    }
                  }}
                />

                {isQuietCanvas && onToggleQuietCanvas ? (
                  <button
                    type="button"
                    onClick={() => onToggleQuietCanvas(false)}
                    className={`${s.headerFocusIconBtn} ${s.secondaryBtnActive}`}
                    aria-label="Exit Quiet Canvas focus mode"
                    title="Exit Quiet Canvas"
                  >
                    <Maximize2 size={14} />
                  </button>
                ) : null}
              </div>
            </div>

            {lastStudied &&
            (lastStudied.chapterId !== activeChapterId ||
              lastStudied.verseNumber !== (activeVerse?.verseNumber ?? 1)) ? (
              <div className={s.continueStrip}>
                <button
                  type="button"
                  className={s.continueLink}
                  onClick={() => {
                    if (lastStudied.chapterId === activeChapterId) {
                      setActiveVerseIndex(Math.max(0, lastStudied.verseNumber - 1));
                    } else {
                      pendingResumeVerseRef.current = lastStudied.verseNumber;
                      onSelectChapter(lastStudied.chapterId);
                    }
                  }}
                >
                  <Clock size={12} />
                  Resume {lastStudied.nameSimple} {lastStudied.chapterId}:{lastStudied.verseNumber}
                </button>
              </div>
            ) : null}

            <div className={s.chapterHairlineTrack}>
              {chapterMasteryPercent > 0 ? (
                <div
                  className={s.chapterProgressFill}
                  style={{ width: `${chapterMasteryPercent}%` }}
                />
              ) : null}
            </div>
          </header>

          {/* Focus-First Learning Toolbar (compact navigation, Assistance menu, Verse Insights, Options) */}
          <section className={s.toolbarStrip} aria-label="Study and recall controls">
            <div className={s.toolbarRow}>
              <div className={`${s.toolbarGroup} ${s.toolbarPrimaryGroup}`}>
                {verses.length > 0 ? (
                  <div className={s.ayahInlineStepper}>
                    <button
                      type="button"
                      disabled={activeVerseIndex <= 0}
                      onClick={() => selectVerseWithNavigation((prev) => Math.max(0, prev - 1))}
                      className={s.stepperBtn}
                      aria-label="Previous ayah"
                    >
                      <ChevronLeft size={14} />
                    </button>
                    <span className={s.ayahStepStatus}>
                      {activeVerse?.verseNumber ?? activeVerseIndex + 1} / {verses.length}
                    </span>
                    <button
                      type="button"
                      disabled={activeVerseIndex >= verses.length - 1}
                      onClick={() =>
                        selectVerseWithNavigation((prev) => Math.min(verses.length - 1, prev + 1))
                      }
                      className={s.stepperBtn}
                      aria-label="Next ayah"
                    >
                      <ChevronRight size={14} />
                    </button>
                  </div>
                ) : null}

                {studioMode !== "guided" ? (
                  <div ref={assistanceWrapRef} className={s.assistanceWrap}>
                    <button
                      type="button"
                      onClick={() => setAssistanceOpen((prev) => !prev)}
                      aria-expanded={assistanceOpen}
                      className={`${s.ghostBtn} ${
                        recallLevel !== "visible" || assistanceOpen ? s.ghostBtnActive : ""
                      }`}
                    >
                      <span>
                        {recallLevel === "visible"
                          ? "Full Verse"
                          : recallLevel === "first-words"
                            ? "First Words"
                            : recallLevel === "blur"
                              ? "Mostly Hidden"
                              : "From Memory"}
                      </span>
                      <ChevronDown size={13} />
                    </button>

                    {assistanceOpen ? (
                      <div
                        className={s.assistancePopover}
                        role="menu"
                        aria-label="Verse visibility options"
                      >
                        {(
                          [
                            ["visible", "Show Full Verse", "Read and repeat the complete verse"],
                            ["first-words", "First Words Only", "Keep opening words visible as a hint"],
                            ["blur", "Hide Most Words", "Cover words lightly until you check"],
                            ["blindfold", "Recite From Memory", "Hide the whole verse to test yourself"],
                          ] as Array<[RecallLevel, string, string]>
                        ).map(([key, label, hint]) => (
                          <button
                            key={key}
                            type="button"
                            role="menuitemradio"
                            aria-checked={recallLevel === key}
                            onClick={() => {
                              if (
                                activeVerse &&
                                (didModeProvideAssistance(recallLevel) ||
                                  didModeProvideAssistance(key) ||
                                  revealedKeys[activeVerse.verseKey])
                              ) {
                                setAssistedKeys((prev) => ({
                                  ...prev,
                                  [activeVerse.verseKey]: true,
                                }));
                              }
                              setRecallLevel(key);
                              setRevealedKeys({});
                              setLocallyHiddenKeys({});
                              setAssistanceOpen(false);
                            }}
                            className={`${s.assistanceOptionBtn} ${
                              recallLevel === key ? s.assistanceOptionActive : ""
                            }`}
                          >
                            <strong style={{ fontSize: "0.84rem" }}>{label}</strong>
                            <span style={{ fontSize: "0.74rem", color: "var(--text-muted)" }}>
                              {hint}
                            </span>
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <div className={`${s.toolbarGroup} ${s.toolbarActionsGroup}`}>
                <button
                  type="button"
                  onClick={() => setInspectorOpen((prev) => !prev)}
                  className={`${s.ghostBtn} ${inspectorOpen ? s.ghostBtnActive : ""}`}
                  aria-expanded={inspectorOpen}
                >
                  <PanelRightOpen size={14} />
                  Insights
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAssistanceOpen(false);
                    setOptionsOpen((prev) => !prev);
                  }}
                  className={`${s.ghostBtn} ${optionsOpen ? s.ghostBtnActive : ""}`}
                  aria-expanded={optionsOpen}
                >
                  <SlidersHorizontal size={14} />
                  Options
                </button>
              </div>
            </div>

            {optionsOpen && typeof document !== "undefined"
              ? createPortal(
                  <div
                    className={s.optionsPopoverBackdrop}
                    onClick={() => setOptionsOpen(false)}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") setOptionsOpen(false);
                    }}
                  >
                    <div
                      role="dialog"
                      aria-modal="true"
                      aria-label="Reading and studio options"
                      className={s.optionsPopoverPanel}
                      onClick={(e) => e.stopPropagation()}
                    >
                  <div className={s.optionsPopoverHeader}>
                    <span className={s.sectionLabel}>SCRIPT &amp; DISPLAY SETTINGS</span>
                    <button
                      type="button"
                      onClick={() => setOptionsOpen(false)}
                      className={s.actionIconOnlyBtn}
                      aria-label="Close options"
                    >
                      <X size={16} />
                    </button>
                  </div>

                  <div className={s.optionsPanel}>
                    <div className={s.optionsCol}>
                      <div className={s.toolbarGroup}>
                        <div className={s.pillGroup}>
                          <button
                            type="button"
                            onClick={() => setScriptVariant("uthmani")}
                            className={`${s.pillBtn} ${
                              scriptVariant === "uthmani" ? s.pillBtnActive : ""
                            }`}
                          >
                            Uthmani
                          </button>
                          <button
                            type="button"
                            onClick={() => setScriptVariant("indopak")}
                            className={`${s.pillBtn} ${
                              scriptVariant === "indopak" ? s.pillBtnActive : ""
                            }`}
                          >
                            IndoPak
                          </button>
                        </div>

                        <div className={s.pillGroup}>
                          <button
                            type="button"
                            onClick={() => setViewMode("focus")}
                            className={`${s.pillBtn} ${
                              viewMode === "focus" ? s.pillBtnActive : ""
                            }`}
                          >
                            Focus
                          </button>
                          <button
                            type="button"
                            onClick={() => setViewMode("list")}
                            className={`${s.pillBtn} ${
                              viewMode === "list" ? s.pillBtnActive : ""
                            }`}
                          >
                            <LayoutList size={13} />
                            List
                          </button>
                        </div>
                      </div>

                      <select
                        aria-label="Choose translation"
                        className={s.selectCompact}
                        style={{ maxWidth: "none" }}
                        value={translationId}
                        onChange={(e) => setTranslationId(Number(e.target.value))}
                      >
                        {TRANSLATION_OPTIONS.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>

                      <div className={s.switchRow}>
                        <span>Translation Meaning</span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={showTranslation}
                          aria-label="Toggle translation meaning"
                          onClick={() => setShowTranslation((prev) => !prev)}
                          className={`${s.toggleSwitch} ${
                            showTranslation ? s.toggleSwitchOn : ""
                          }`}
                        >
                          <span className={s.toggleThumb} />
                        </button>
                      </div>

                      <div className={s.switchRow}>
                        <span>Word-by-Word Meaning</span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={showWbwGloss}
                          aria-label="Toggle word by word meaning"
                          onClick={() => setShowWbwGloss((prev) => !prev)}
                          className={`${s.toggleSwitch} ${
                            showWbwGloss ? s.toggleSwitchOn : ""
                          }`}
                        >
                          <span className={s.toggleThumb} />
                        </button>
                      </div>

                      <div className={s.switchRow}>
                        <span>Similar Verses Hint</span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={showMutashabihat}
                          aria-label="Toggle similar verses hint"
                          onClick={() => setShowMutashabihat((prev) => !prev)}
                          className={`${s.toggleSwitch} ${
                            showMutashabihat ? s.toggleSwitchOn : ""
                          }`}
                        >
                          <span className={s.toggleThumb} />
                        </button>
                      </div>
                    </div>

                    <div className={s.optionsCol}>
                      <div className={s.sliderBlock}>
                        <div className={s.sliderLabelRow}>
                          <span>Arabic Font Size</span>
                          <span>{arabicFontRem.toFixed(2)}rem</span>
                        </div>
                        <input
                          aria-label="Arabic font size"
                          type="range"
                          min={1.6}
                          max={2.8}
                          step={0.05}
                          value={arabicFontRem}
                          onChange={(e) => setArabicFontRem(Number(e.target.value))}
                          className={s.rangeSlider}
                        />
                      </div>

                      <div className={s.sliderBlock}>
                        <div className={s.sliderLabelRow}>
                          <span>Translation Font Size</span>
                          <span>{translationFontRem.toFixed(2)}rem</span>
                        </div>
                        <input
                          aria-label="Translation font size"
                          type="range"
                          min={0.85}
                          max={1.35}
                          step={0.05}
                          value={translationFontRem}
                          onChange={(e) => setTranslationFontRem(Number(e.target.value))}
                          className={s.rangeSlider}
                        />
                      </div>

                      <div className={s.toolbarGroup}>
                        {dueVerseCount > 0 ? (
                          <button
                            type="button"
                            onClick={() => {
                              setViewMode("list");
                              setFilterDueOnly((prev) => !prev);
                              setOptionsOpen(false);
                            }}
                            className={`${s.secondaryBtn} ${
                              filterDueOnly ? s.secondaryBtnActive : ""
                            }`}
                          >
                            <Clock size={13} />
                            {filterDueOnly ? "Show All" : `${dueVerseCount} Due for Review`}
                          </button>
                        ) : null}
                        <Link href="/progress#quran-coverage" className={s.secondaryBtn}>
                          <BarChart3 size={13} />
                          Quran Coverage
                        </Link>
                        <Link href="/exam" className={s.secondaryBtn}>
                          Practice
                        </Link>
                      </div>

                      <div className={s.presetRow}>
                        {RAMADAN_HIFZ_PRESETS.slice(0, 6).map((preset) => (
                          <button
                            key={preset.chapterId}
                            type="button"
                            onClick={() => {
                              pendingResumeVerseRef.current = 1;
                              if (onSelectPortion) {
                                onSelectPortion(buildPortionFromSurah(preset.chapterId));
                              } else {
                                onSelectChapter(preset.chapterId);
                              }
                              setOptionsOpen(false);
                            }}
                            className={`${s.pillBtn} ${
                              activeChapterId === preset.chapterId ? s.pillBtnActive : ""
                            }`}
                          >
                            {preset.chapterId}. {preset.title}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>,
              document.body,
            )
              : null}
          </section>

          {/* Centered Bismillah matching active Quran script (never mutated) */}
          {activeChapterId !== 1 &&
          activeChapterId !== 9 &&
          (viewMode === "list" || studioMode === "guided" || activeVerseIndex === 0) ? (
            <div
              className={`${
                scriptVariant === "indopak" ? "arabic-script-indopak" : "arabic-script"
              } ${s.bismillah}`}
              aria-label="Bismillah"
            >
              {getBismillahText(scriptVariant)}
            </div>
          ) : null}

          {/* Central Borderless Editorial Quran Canvas */}
          <section
            className={`${s.verseStack} ${viewMode === "list" ? s.verseStackList : ""}`}
            aria-label="Quran canvas"
          >
            {isHifzLoading && verses.length === 0 ? (
              <div className={s.skeletonCanvas} aria-label="Loading Surah ayahs">
                <div className={s.skeletonArabic} />
                <div className={s.skeletonLine} style={{ width: "68%" }} />
                <div className={s.skeletonLine} style={{ width: "44%" }} />
              </div>
            ) : hifzError && verses.length === 0 ? (
              <div className={s.errorBox} role="alert">
                <span>Could not load Surah {activeChapterId}. Check your connection and try again.</span>
                <button
                  type="button"
                  onClick={() => void mutateHifz()}
                  className={s.secondaryBtn}
                  style={{ alignSelf: "flex-start" }}
                >
                  <RefreshCw size={13} />
                  Retry Surah
                </button>
              </div>
            ) : (
              displayedVerses.map((verse) => {
                const actualIndex = verses.findIndex((v) => v.verseKey === verse.verseKey);
                const arabicRaw =
                  scriptVariant === "indopak" ? verse.textIndopak : verse.textUthmani;
                const revealed = Boolean(revealedKeys[verse.verseKey]);
                const effectiveRecallLevel: RecallLevel =
                  recallLevel === "visible" && locallyHiddenKeys[verse.verseKey]
                    ? "blindfold"
                    : recallLevel;
                const masked = maskArabicForRecall(arabicRaw, effectiveRecallLevel, revealed);
                const isRecallLocked = effectiveRecallLevel !== "visible" && !revealed;
                const review = reviews[verse.verseKey];
                const isCurrent = actualIndex === activeVerseIndex;
                const showWbwWords =
                  !isRecallLocked && verse.words && verse.words.length > 0;
                const activeSpokenWord =
                  !isRecallLocked && showWbwWords
                    ? (isCurrent && activeWordPosition !== null
                        ? verse.words.find((w) => w.position === activeWordPosition) ?? null
                        : null) ??
                      (inspectedWord?.verseKey === verse.verseKey ? inspectedWord.word : null)
                    : null;
                const assessmentState: PracticeAssessmentState =
                  review?.lastPracticeType ?? "studied";
                const wordTokens = getVerseWordTokens(verse, scriptVariant);
                const totalWords = wordTokens.length;
                const hintWordCount = Math.min(
                  wordHintCounts[verse.verseKey] ?? 0,
                  totalWords,
                );
                const hintPreviewText =
                  hintWordCount > 0 ? wordTokens.slice(0, hintWordCount).join(" ") : "";
                const allWordsShown = totalWords > 0 && hintWordCount >= totalWords;
                const nextVoiceWordNumber =
                  totalWords > 0 ? Math.min(hintWordCount + 1, totalWords) : 1;

                return (
                  <article
                    key={verse.verseKey}
                    onClick={() => selectVerseWithNavigation(actualIndex)}
                    className={`${s.ayahEditorial} ${
                      viewMode === "list" ? s.ayahEditorialListItem : ""
                    }`}
                  >
                    <div className={s.ayahHeader}>
                      <div className={s.ayahMetaGroup}>
                        <span className={s.verseKeyLabel}>{verse.verseKey}</span>
                        {review ? (
                          <span
                            className={`${s.assessmentTag} ${
                              assessmentState === "revision-needed"
                                ? s.assessmentTagMistake
                                : assessmentState === "assisted-recall"
                                  ? s.assessmentTagReview
                                  : s.assessmentTagSuccess
                            }`}
                          >
                            {ASSESSMENT_BADGE_COPY[assessmentState]} · {review.masteryPercent}% ·{" "}
                            {review.intervalDays}d
                          </span>
                        ) : null}
                      </div>

                      <div className={s.ayahActionsRow}>
                        <button
                          type="button"
                          className={`${s.actionBtn} ${isRecallLocked ? s.actionBtnActive : ""}`}
                          aria-label={
                            isRecallLocked
                              ? `Reveal ayah ${verse.verseKey}`
                              : `Hide ayah ${verse.verseKey}`
                          }
                          onClick={(e) => {
                            e.stopPropagation();
                            if (isRecallLocked) {
                              revealForCompare(verse.verseKey);
                            } else if (recallLevel === "visible") {
                              if (revealed) {
                                setAssistedKeys((prev) => ({ ...prev, [verse.verseKey]: true }));
                              }
                              setLocallyHiddenKeys((prev) => ({
                                ...prev,
                                [verse.verseKey]: true,
                              }));
                              setRevealedKeys((prev) => {
                                const next = { ...prev };
                                delete next[verse.verseKey];
                                return next;
                              });
                              setActiveVerseIndex(actualIndex);
                            } else {
                              setRevealedKeys({});
                              setActiveVerseIndex(actualIndex);
                            }
                          }}
                        >
                          {isRecallLocked ? <Eye size={13} /> : <EyeOff size={13} />}
                          <span>{isRecallLocked ? "Reveal" : "Hide"}</span>
                        </button>
                        <button
                          type="button"
                          className={`${s.actionBtn} ${showTranslation ? s.actionBtnActive : ""}`}
                          aria-pressed={showTranslation}
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowTranslation((prev) => !prev);
                          }}
                        >
                          {showTranslation ? <EyeOff size={13} /> : <Eye size={13} />}
                          Translation
                        </button>
                        <button
                          type="button"
                          className={`${s.actionBtn} ${
                            inspectorOpen && isCurrent && inspectorTab === "tafsir"
                              ? s.actionBtnActive
                              : ""
                          }`}
                          onClick={(e) => {
                            e.stopPropagation();
                            openInspectorForVerse(verse.verseKey, "tafsir");
                          }}
                        >
                          <BookOpenText size={13} />
                          Tafsir
                        </button>
                        <button
                          type="button"
                          className={s.actionBtn}
                          aria-label={`Bookmark ayah ${verse.verseKey}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            void onSaveBookmark(activeChapterId, verse.verseNumber);
                          }}
                          title={isLoggedIn ? "Bookmark in Quran Foundation" : "Save locally"}
                        >
                          <Bookmark size={13} />
                        </button>
                      </div>
                    </div>

                    {/* Sacred Arabic & Context Stage (steady height in focus view keeps grading stationary) */}
                    <div
                      className={
                        viewMode !== "list" ? s.ayahReadingStage : s.ayahListBody
                      }
                    >
                      <div
                        className={
                          viewMode !== "list" ? s.ayahReadingStageInner : s.ayahListBody
                        }
                      >
                        <div
                          className={`${s.arabicCanvas} ${
                            viewMode !== "list" ? s.arabicCanvasFlashcard : ""
                          }`}
                        >
                      {showWbwWords ? (
                        <div
                          className={`${s.wordFlow} ${
                            viewMode !== "list" ? s.wordFlowCentered : ""
                          }`}
                        >
                          {verse.words.map((word, wordIdx) => {
                            const isWordHighlighted =
                              isCurrent && activeWordPosition === word.position;
                            const isInspected =
                              inspectedWord?.verseKey === verse.verseKey &&
                              inspectedWord.word.position === word.position;
                            const isLastWord = wordIdx === verse.words.length - 1;

                            const tokenBtn = (
                              <button
                                key={word.position}
                                type="button"
                                onClick={(e) => handleWordClick(verse.verseKey, word, e)}
                                className={`${s.wordBtn} ${
                                  isWordHighlighted ? s.wordBtnPlaying : ""
                                } ${isInspected ? s.wordBtnSelected : ""}`}
                                aria-label={`Word ${word.position} in ${verse.verseKey}`}
                              >
                                <span
                                  className={`${
                                    scriptVariant === "indopak"
                                      ? "arabic-script-indopak"
                                      : "arabic-script"
                                  } ${s.wordText}`}
                                  style={{ fontSize: `${arabicFontRem}rem` }}
                                >
                                  {scriptVariant === "indopak"
                                    ? word.textIndopak
                                    : word.textUthmani}
                                </span>
                                {showWbwGloss && word.translation ? (
                                  <span className={s.wordGloss}>{word.translation}</span>
                                ) : null}
                              </button>
                            );

                            if (!isLastWord) {
                              return tokenBtn;
                            }

                            return (
                              <span key={word.position} className={s.lastWordPair}>
                                {tokenBtn}
                                <span
                                  className={`arabic-script ${s.ayahMarker}`}
                                  aria-label={`Ayah ${verse.verseNumber}`}
                                >
                                  {toArabicIndic(verse.verseNumber)}
                                </span>
                              </span>
                            );
                          })}
                        </div>
                      ) : (
                        <div className={s.maskedBox}>
                          {masked.visiblePrefix ? (
                            <p
                              className={`${
                                scriptVariant === "indopak"
                                  ? "arabic-script-indopak"
                                  : "arabic-script"
                              } ${s.arabicLine}`}
                              style={{ fontSize: `${arabicFontRem}rem` }}
                            >
                              {masked.visiblePrefix}{" "}
                            </p>
                          ) : null}

                          {masked.isHidden ? (
                            <div className={s.flashcardBack}>
                              <span className={s.flashcardBackBadge} aria-hidden="true">
                                <EyeOff size={22} strokeWidth={1.75} />
                              </span>
                              <strong className={s.flashcardBackTitle}>
                                Recite from memory first
                              </strong>

                              {hintPreviewText ? (
                                <p
                                  className={`${
                                    scriptVariant === "indopak"
                                      ? "arabic-script-indopak"
                                      : "arabic-script"
                                  } ${s.flashcardFirstWordPreview}`}
                                  style={{ fontSize: `${arabicFontRem}rem` }}
                                >
                                  {hintPreviewText}
                                  {!allWordsShown ? " …" : ""}
                                </p>
                              ) : null}

                              <div className={s.flashcardHintStack}>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    revealForCompare(verse.verseKey);
                                  }}
                                  className={s.flashcardBtnReveal}
                                >
                                  <Eye size={15} />
                                  <span>Tap to reveal &amp; check</span>
                                </button>

                                <button
                                  type="button"
                                  disabled={allWordsShown}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    revealFirstWordHint(verse);
                                  }}
                                  className={s.flashcardBtnWord}
                                >
                                  <Lightbulb size={15} />
                                  <span>
                                    {allWordsShown
                                      ? `All words shown (${totalWords}/${totalWords})`
                                      : hintWordCount === 0
                                        ? "First word hint"
                                        : `Next word hint (${hintWordCount}/${totalWords})`}
                                  </span>
                                </button>

                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    playFirstWordHintAudio(verse);
                                  }}
                                  className={s.flashcardBtnVoice}
                                >
                                  <Volume2 size={15} />
                                  <span>
                                    {voiceHintPlayingKey === verse.verseKey
                                      ? `Playing word ${nextVoiceWordNumber}…`
                                      : hintWordCount === 0
                                        ? "Voice hint (first word)"
                                        : `Voice hint (word ${nextVoiceWordNumber})`}
                                  </span>
                                </button>
                              </div>
                            </div>
                          ) : null}
                        </div>
                      )}
                    </div>

                    {/* Meaning & Mutashabihat Guard (masked during active recall to avoid spoilers) */}
                    {!isRecallLocked ? (
                      <>
                        {inspectedWord &&
                        inspectedWord.verseKey === verse.verseKey &&
                        !inspectorOpen ? (
                          <div className={s.wbwInlineNote}>
                            <span>
                              <strong>{inspectedWord.word.translation || "Word insight"}</strong>
                              {inspectedWord.word.transliteration
                                ? ` · ${inspectedWord.word.transliteration}`
                                : ""}
                            </span>
                            <button
                              type="button"
                              className={s.ghostBtn}
                              onClick={(e) => {
                                e.stopPropagation();
                                openInspectorForVerse(verse.verseKey, "words");
                              }}
                            >
                              Word details
                            </button>
                          </div>
                        ) : null}

                        {showTranslation ? (
                          <div className={s.translationWrap}>
                            {activeSpokenWord?.translation ? (
                              <div className={s.translationSpokenRow}>
                                <mark className={s.translationWordHighlight}>
                                  {activeSpokenWord.translation}
                                </mark>
                                {activeSpokenWord.transliteration ? (
                                  <span className={s.translationTranslit}>
                                    {activeSpokenWord.transliteration}
                                  </span>
                                ) : null}
                              </div>
                            ) : null}
                            <p
                              className={s.translationBlock}
                              style={{ fontSize: `${translationFontRem}rem` }}
                            >
                              {renderHighlightedTranslation(
                                verse.translationText || "Translation unavailable for this ayah.",
                                activeSpokenWord?.translation,
                                s.translationWordHighlight,
                              )}
                            </p>
                          </div>
                        ) : null}

                        {showMutashabihat && verse.mutashabihat ? (
                          <div className={s.continueStrip}>
                            <button
                              type="button"
                              className={s.subtleContextLink}
                              onClick={(e) => {
                                e.stopPropagation();
                                openInspectorForVerse(verse.verseKey, "tafsir");
                              }}
                            >
                              <Link2 size={13} />
                              <span>
                                {verse.mutashabihat.kind === "transition"
                                  ? `Next verse connection (${verse.verseKey} → ${verse.mutashabihat.similarVerseKey})`
                                  : `Similar verse phrasing (${verse.mutashabihat.similarVerseKey})`}
                              </span>
                            </button>
                          </div>
                        ) : null}
                      </>
                    ) : null}
                      </div>
                    </div>

                    {/* Contextual 5-Step Self-Assessment */}
                    <ContextualRecallGrading
                      verseKey={verse.verseKey}
                      recallLevel={effectiveRecallLevel}
                      isRevealedForCompare={revealed}
                      isAssistedAttempt={Boolean(assistedKeys[verse.verseKey])}
                      savedRating={lastRated[verse.verseKey] ?? null}
                      reviewRecord={review}
                      hasNextAyah={actualIndex < verses.length - 1 || Boolean(nextSurahOrJuzPortion)}
                      continueLabel={actualIndex < verses.length - 1 ? "Next" : "Next Surah"}
                      hideInlineRevealButton={viewMode !== "list"}
                      hideHeaderToggle={true}
                      onHideCard={() => {
                        if (recallLevel === "visible") {
                          setLocallyHiddenKeys((prev) => ({
                            ...prev,
                            [verse.verseKey]: true,
                          }));
                          setRevealedKeys((prev) => {
                            const next = { ...prev };
                            delete next[verse.verseKey];
                            return next;
                          });
                        } else {
                          setRevealedKeys({});
                        }
                      }}
                      onSwitchToRecall={() => {
                        if (didModeProvideAssistance(effectiveRecallLevel) || revealed) {
                          setAssistedKeys((prev) => ({ ...prev, [verse.verseKey]: true }));
                        }
                        if (recallLevel === "visible") {
                          setLocallyHiddenKeys((prev) => ({
                            ...prev,
                            [verse.verseKey]: true,
                          }));
                        }
                        setRevealedKeys({});
                        setActiveVerseIndex(actualIndex);
                      }}
                      onRevealToCompare={() => revealForCompare(verse.verseKey)}
                      onSelectGrade={(rating) => handleRateAyah(verse.verseKey, rating)}
                      onStartFreshAttempt={() => startFreshAttemptForVerse(verse.verseKey)}
                      onContinueNext={() => {
                        if (actualIndex < verses.length - 1) {
                          setLocallyHiddenKeys({});
                          setActiveVerseIndex(actualIndex + 1);
                        } else {
                          advanceToNextPortion();
                        }
                      }}
                    />

                    {viewMode !== "list" ? (
                      <div className={s.cardFooterNav} onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          disabled={actualIndex <= 0}
                          onClick={() => {
                            setLocallyHiddenKeys({});
                            selectVerseWithNavigation(Math.max(0, actualIndex - 1));
                          }}
                          className={s.cardFooterBtn}
                        >
                          <ChevronLeft size={15} />
                          <span>Previous</span>
                        </button>
                        <span className={s.cardFooterCounter}>
                          {actualIndex + 1} / {verses.length}
                        </span>
                        <button
                          type="button"
                          disabled={actualIndex >= verses.length - 1 && !nextSurahOrJuzPortion}
                          onClick={() => {
                            setLocallyHiddenKeys({});
                            if (actualIndex < verses.length - 1) {
                              selectVerseWithNavigation(actualIndex + 1);
                            } else {
                              advanceToNextPortion();
                            }
                          }}
                          className={s.cardFooterBtn}
                        >
                          <span>
                            {actualIndex >= verses.length - 1 && nextSurahOrJuzPortion
                              ? "Next Surah"
                              : "Next"}
                          </span>
                          <ChevronRight size={15} />
                        </button>
                      </div>
                    ) : null}
                  </article>
                );
              })
            )}
          </section>
        </div>

        {/* Optional Contextual Knowledge Inspector (closed by default on desktop; sheet <1200px) */}
        <AnimatePresence>
          {inspectorOpen ? (
            <KnowledgeInspector
              open={inspectorOpen}
              isOverlayMode={isOverlayInspector}
              activeTab={inspectorTab}
              verse={activeVerse}
              chapterId={activeChapterId}
              scriptVariant={scriptVariant}
              isRecallHidden={activeIsMaskedAndHidden}
              inspectedWord={
                inspectedWord && activeVerse && inspectedWord.verseKey === activeVerse.verseKey
                  ? inspectedWord.word
                  : null
              }
              tafsir={activeVerse ? tafsirCache[activeVerse.verseKey] : undefined}
              isTafsirLoading={Boolean(activeVerse && tafsirLoadingKey === activeVerse.verseKey)}
              tafsirError={activeVerse ? (tafsirErrors[activeVerse.verseKey] ?? null) : null}
              isLoggedIn={isLoggedIn}
              localNotes={localNotes}
              remoteNotes={remoteNotes}
              onSelectTab={setInspectorTab}
              onClose={() => setInspectorOpen(false)}
              onRevealVerse={() => {
                if (activeVerse) toggleRevealVerse(activeVerse.verseKey);
              }}
              onPlayWord={(word) => {
                if (activeVerse) handleWordClick(activeVerse.verseKey, word);
              }}
              onRetryTafsir={(key) => void loadTafsir(key)}
              onSaveBookmark={onSaveBookmark}
              onSaveNote={handleSaveNoteForVerse}
              readHadithKeys={readHadithKeys}
              onMarkHadithRead={onMarkHadithRead}
            />
          ) : null}
        </AnimatePresence>
      </div>

      {/* Persistent Single Audio Dock */}
      <HifzAudioDock
        chapterName={currentChapterSummary?.nameSimple ?? `Surah ${activeChapterId}`}
        verseKey={activeVerse?.verseKey ?? `${activeChapterId}:${effectivePortion.startVerse}`}
        reciterId={reciterId}
        reciterShortName={activeReciterShort}
        audioStatus={effectiveAudioStatus}
        audioError={audioError}
        currentTimeSec={currentTimeSec}
        durationSec={durationSec}
        currentLoopCount={currentLoopCount}
        loopTarget={loopTarget}
        playbackSpeed={playbackSpeed}
        rangeStart={loadedChapterId === activeChapterId ? rangeStart : effectivePortion.startVerse}
        rangeEnd={
          loadedChapterId === activeChapterId
            ? rangeEnd
            : (currentChapterSummary?.versesCount ?? effectivePortion.endVerse)
        }
        rangeLoopEnabled={rangeLoopEnabled}
        totalVerses={
          loadedChapterId === activeChapterId
            ? verses.length
            : (currentChapterSummary?.versesCount ?? verses.length)
        }
        canPrev={activeVerseIndex > 0}
        canNext={activeVerseIndex < verses.length - 1}
        isQuietCanvas={isQuietCanvas}
        onTogglePlay={togglePlayActive}
        onRetryAudio={() => playVerseAtIndex(activeVerseIndex, false)}
        onPrevAyah={() => selectVerseWithNavigation((prev) => Math.max(0, prev - 1))}
        onNextAyah={() =>
          selectVerseWithNavigation((prev) => Math.min(verses.length - 1, prev + 1))
        }
        onSeek={(sec) => {
          if (audioRef.current) {
            audioRef.current.currentTime = sec;
            listeningTrackerRef.current.lastTimeSec = sec;
            setCurrentTimeSec(sec);
          }
        }}
        onSelectReciter={setReciterId}
        onSelectLoopTarget={setLoopTarget}
        onSelectSpeed={setPlaybackSpeed}
        onChangeRangeStart={setRangeStart}
        onChangeRangeEnd={setRangeEnd}
        onToggleRangeLoop={() => setRangeLoopEnabled((prev) => !prev)}
        showTranslation={showTranslation}
        onToggleTranslation={() => setShowTranslation((prev) => !prev)}
        scriptVariant={scriptVariant}
        onSelectScriptVariant={setScriptVariant}
        arabicFontRem={arabicFontRem}
        onChangeArabicFontRem={setArabicFontRem}
      />
    </div>
  );
}

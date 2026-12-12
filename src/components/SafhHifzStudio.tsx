"use client";

import Link from "next/link";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  BarChart3,
  Bookmark,
  BookOpenText,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Eye,
  EyeOff,
  LayoutList,
  Maximize2,
  PanelRightOpen,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
} from "lucide-react";
import useSWR from "swr";

import {
  buildGuidedPortionKey,
  computeGuidedSessionOutcome,
  didModeProvideAssistance,
  getGuidedStageIndex,
  getPausedGuidedSessions,
  GUIDED_SESSION_LEGACY_KEY,
  GUIDED_SESSIONS_V2_KEY,
  GUIDED_STAGES,
  HIFZ_SESSION_TRACKS,
  isVerseDueForReview,
  maskArabicForRecall,
  normalizeGuidedStageId,
  RAMADAN_HIFZ_PRESETS,
  RECITER_OPTIONS,
  removeGuidedSessionFromMap,
  selectBestGuidedSessionForChapter,
  TRANSLATION_OPTIONS,
  upsertGuidedSessionInMap,
  type GuidedPracticeLog,
  type GuidedSessionStageId,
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
  appendExerciseAttempt,
  enqueueTargetedPracticeTask,
  type ExerciseAttemptRecord,
  type ExerciseType,
  type TargetedPracticeTask,
} from "@/lib/hifz-exam";
import type {
  ChapterSummary,
  HifzChapterPayload,
  HifzVerseItem,
  HifzWordItem,
  TafsirPayload,
} from "@/lib/hifz-data";
import {
  buildPortionFromSurah,
  LAST_VIEWED_STORAGE_KEY,
  type SharedQuranPortion,
} from "@/lib/hifz-portion";
import { MOTION_DURATION, MOTION_EASE } from "@/lib/motion";

import ContextualRecallGrading from "./hifz/ContextualRecallGrading";
import GuidedJourneyBar from "./hifz/GuidedJourneyBar";
import HifzAudioDock, { type AudioPlaybackStatus } from "./hifz/HifzAudioDock";
import KnowledgeInspector, {
  type InspectorTab,
  type LocalVerseNote,
} from "./hifz/KnowledgeInspector";
import QuranPortionPicker from "./hifz/QuranPortionPicker";
import s from "./hifz/HifzStudio.module.css";
import type legacyStyles from "./starter-shell.module.css";

interface SafhHifzStudioProps {
  activeChapterId: number;
  selectedPortion?: SharedQuranPortion;
  initialVerseNumber?: number | null;
  onSelectChapter: (chapterId: number) => void;
  onSelectPortion?: (portion: SharedQuranPortion) => void;
  onRecordStudiedVerse?: (verseKey: string) => void;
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
const GUIDED_SESSION_KEY = GUIDED_SESSION_LEGACY_KEY;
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
  studied: "Studied",
  "assisted-recall": "Assisted recall",
  "independent-recall": "Independent recall",
  "revision-needed": "Revision needed",
  retained: "Retained",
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
  selectedPortion,
  initialVerseNumber = null,
  onSelectChapter,
  onSelectPortion,
  onRecordStudiedVerse,
  reviews,
  onRateVerse,
  isLoggedIn,
  remoteNotes = [],
  isQuietCanvas = false,
  onToggleQuietCanvas,
  onRecordSessionConsistency,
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
  const [scriptVariant, setScriptVariant] = useState<ScriptVariant>("uthmani");
  const [showTranslation, setShowTranslation] = useState(true);
  const [showMutashabihat, setShowMutashabihat] = useState(true);
  const [arabicFontRem, setArabicFontRem] = useState(2.15);
  const [translationFontRem, setTranslationFontRem] = useState(0.98);
  const [lastStudied, setLastStudied] = useState<{
    chapterId: number;
    nameSimple: string;
    verseNumber: number;
  } | null>(null);
  const [translationId, setTranslationId] = useState(20);
  const [reciterId, setReciterId] = useState("7");
  const [loopTarget, setLoopTarget] = useState(3);
  const [playbackSpeed, setPlaybackSpeed] = useState(1.0);
  const [rangeStart, setRangeStart] = useState(1);
  const [rangeEnd, setRangeEnd] = useState(7);
  const [rangeLoopEnabled, setRangeLoopEnabled] = useState(true);

  const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});
  const [assistedKeys, setAssistedKeys] = useState<Record<string, boolean>>({});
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
  const [guidedSessionsMap, setGuidedSessionsMap] = useState<
    Record<string, PersistedGuidedSession>
  >({});
  const [practiceLog, setPracticeLog] = useState<GuidedPracticeLog>(createEmptyPracticeLog);
  const [consistencyLogged, setConsistencyLogged] = useState(false);
  const [targetedPracticeTasks, setTargetedPracticeTasks] = useState<TargetedPracticeTask[]>([]);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const wbwAudioRef = useRef<HTMLAudioElement | null>(null);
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
  const prefsLoadedRef = useRef(false);
  const prevChapterIdRef = useRef<number | null>(null);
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

  const verses = useMemo(() => hifzData?.verses ?? [], [hifzData?.verses]);
  const chapters = useMemo(() => chaptersData?.chapters ?? [], [chaptersData?.chapters]);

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
          showTranslation?: boolean;
          showWbwGloss?: boolean;
          showMutashabihat?: boolean;
          arabicFontRem?: number;
          translationFontRem?: number;
        };
        if (parsed.scriptVariant === "indopak" || parsed.scriptVariant === "uthmani") {
          setScriptVariant(parsed.scriptVariant);
        }
        if (typeof parsed.showTranslation === "boolean") {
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

      let loadedMap: Record<string, PersistedGuidedSession> = {};
      const savedV2 = localStorage.getItem(GUIDED_SESSIONS_V2_KEY);
      if (savedV2) {
        const parsedV2 = JSON.parse(savedV2) as Record<string, PersistedGuidedSession>;
        if (parsedV2 && typeof parsedV2 === "object") {
          loadedMap = parsedV2;
        }
      } else {
        const savedGuided = localStorage.getItem(GUIDED_SESSION_KEY);
        if (savedGuided) {
          const parsedGuided = JSON.parse(savedGuided) as Partial<PersistedGuidedSession> & {
            stageId?: string;
            guidedStageIdx?: number;
          };
          if (parsedGuided.chapterId && (parsedGuided.guidedRunning || parsedGuided.guidedCompleted)) {
            const rs = Math.max(1, parsedGuided.rangeStart ?? 1);
            const re = Math.max(rs, parsedGuided.rangeEnd ?? 3);
            const stageId = normalizeGuidedStageId(
              parsedGuided.stageId ??
                (typeof parsedGuided.guidedStageIdx === "number"
                  ? ["listen", "understand", "memorise", "recall", "verify", "retain"][
                      parsedGuided.guidedStageIdx
                    ]
                  : "listen"),
            );
            const pKey = buildGuidedPortionKey(parsedGuided.chapterId, rs, re);
            loadedMap[pKey] = {
              portionKey: pKey,
              chapterId: parsedGuided.chapterId,
              studioMode: parsedGuided.studioMode === "guided" ? "guided" : "adaptive",
              sessionId: parsedGuided.sessionId || `guided-${parsedGuided.chapterId}`,
              sessionTrack:
                parsedGuided.sessionTrack === "sabqi" || parsedGuided.sessionTrack === "manzil"
                  ? parsedGuided.sessionTrack
                  : "sabaq",
              guidedRecallMethod:
                parsedGuided.guidedRecallMethod === "blur" ||
                parsedGuided.guidedRecallMethod === "blindfold"
                  ? parsedGuided.guidedRecallMethod
                  : "first-words",
              guidedRunning: Boolean(parsedGuided.guidedRunning),
              guidedCompleted: Boolean(parsedGuided.guidedCompleted),
              stageId,
              guidedStageIdx: getGuidedStageIndex(stageId),
              currentAyahNumber: Math.max(rs, parsedGuided.currentAyahNumber ?? rs),
              repetitionsCompleted: Math.max(0, parsedGuided.repetitionsCompleted ?? 0),
              connectedUpToAyah: Math.max(rs, parsedGuided.connectedUpToAyah ?? rs),
              rangeStart: rs,
              rangeEnd: re,
              loopTarget: Math.max(1, parsedGuided.loopTarget ?? 3),
              practiceLog: {
                ...createEmptyPracticeLog(),
                ...(parsedGuided.practiceLog ?? {}),
              },
              consistencyLogged: Boolean(parsedGuided.consistencyLogged),
              updatedAt: parsedGuided.updatedAt || new Date().toISOString(),
            };
          }
        }
      }

      setGuidedSessionsMap(loadedMap);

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
          setStudioMode("guided");
          if (normalizedStage === "recall") {
            setRecallLevel(bestForChapter.guidedRecallMethod);
          } else {
            setRecallLevel("visible");
          }
          if (!pendingResumeVerseRef.current) {
            pendingResumeVerseRef.current = bestForChapter.currentAyahNumber;
          }
        }
        prevChapterIdRef.current = activeChapterId;
      }
    } catch {
      // Ignore storage failures
    } finally {
      prefsLoadedRef.current = true;
    }
  }, [activeChapterId]);

  // Multi-session Guided persistence: saves/updates this portion's session in safh_guided_sessions_v2
  // without ever overwriting paused sessions in other Surahs or ranges.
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
      const existingRaw = localStorage.getItem(GUIDED_SESSIONS_V2_KEY);
      const existingMap = existingRaw
        ? (JSON.parse(existingRaw) as Record<string, PersistedGuidedSession>)
        : {};
      const nextMap = upsertGuidedSessionInMap(existingMap, entry);
      setGuidedSessionsMap(nextMap);
      localStorage.setItem(GUIDED_SESSIONS_V2_KEY, JSON.stringify(nextMap));

      const mostRecentActive = getPausedGuidedSessions(nextMap)[0] ?? entry;
      localStorage.setItem(GUIDED_SESSION_KEY, JSON.stringify(mostRecentActive));
    } catch {
      // Ignore storage failures
    }
  }, [
    activeChapterId,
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
          showTranslation,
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
    showTranslation,
    showWbwGloss,
    showMutashabihat,
    arabicFontRem,
    translationFontRem,
  ]);

  // Sync late deep-link or resume verse navigation updates into the active verse cursor
  useEffect(() => {
    if (!initialVerseNumber || initialVerseNumber < 1) return;
    pendingResumeVerseRef.current = initialVerseNumber;
    if (verses.length > 0) {
      const idx = Math.max(0, Math.min(verses.length - 1, initialVerseNumber - 1));
      setActiveVerseIndex(idx);
      pendingResumeVerseRef.current = null;
    }
  }, [initialVerseNumber, verses.length]);

  // Reset chapter-specific cursors cleanly on actual Surah switch
  useEffect(() => {
    const isInitialSameChapter = prevChapterIdRef.current === activeChapterId;
    if (prevChapterIdRef.current === null) {
      prevChapterIdRef.current = activeChapterId;
      if (verses.length > 0 && pendingResumeVerseRef.current) {
        const idx = Math.max(0, Math.min(verses.length - 1, pendingResumeVerseRef.current - 1));
        setActiveVerseIndex(idx);
        pendingResumeVerseRef.current = null;
      }
      if (verses.length > 0) {
        setRangeEnd((prev) => Math.max(1, Math.min(prev, verses.length)));
      }
      return;
    }

    if (isInitialSameChapter) {
      if (verses.length > 0 && pendingResumeVerseRef.current) {
        const idx = Math.max(0, Math.min(verses.length - 1, pendingResumeVerseRef.current - 1));
        setActiveVerseIndex(idx);
        pendingResumeVerseRef.current = null;
      }
      if (verses.length > 0) {
        setRangeEnd((prev) => Math.max(1, Math.min(prev, verses.length)));
      }
      return;
    }

    prevChapterIdRef.current = activeChapterId;
    setRevealedKeys({});
    setAssistedKeys({});
    const targetVerseNum = pendingResumeVerseRef.current;
    if (targetVerseNum && verses.length > 0) {
      const idx = Math.max(0, Math.min(verses.length - 1, targetVerseNum - 1));
      setActiveVerseIndex(idx);
      pendingResumeVerseRef.current = null;
    } else {
      setActiveVerseIndex(0);
    }
    setActiveWordPosition(null);
    setInspectedWord(null);
    setFilterDueOnly(false);
    setRangeStart(1);
    const trackMeta =
      HIFZ_SESSION_TRACKS.find((t) => t.id === sessionTrack) ?? HIFZ_SESSION_TRACKS[0];
    setRangeEnd(
      Math.min(
        studioMode === "guided" ? trackMeta.suggestedAyahs : 7,
        verses.length || 7,
      ),
    );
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
  }, [activeChapterId, verses.length, sessionTrack, studioMode]);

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

  // Preserve assistance exposure throughout an incomplete recall attempt across mode switches
  useEffect(() => {
    const verseKey = activeVerse?.verseKey;
    if (!verseKey || lastRated[verseKey] || revealedKeys[verseKey]) return;
    if (didModeProvideAssistance(recallLevel)) {
      setAssistedKeys((prev) => (prev[verseKey] ? prev : { ...prev, [verseKey]: true }));
    }
  }, [activeVerse?.verseKey, recallLevel, lastRated, revealedKeys]);

  const effectivePortion = useMemo<SharedQuranPortion>(
    () =>
      selectedPortion && selectedPortion.chapterId === activeChapterId
        ? selectedPortion
        : buildPortionFromSurah(activeChapterId),
    [selectedPortion, activeChapterId],
  );

  // Sync portion boundaries cleanly into studio audio/guided bounds when portion changes
  useEffect(() => {
    if (!selectedPortion || selectedPortion.chapterId !== activeChapterId) return;
    setRangeStart(selectedPortion.startVerse);
    setRangeEnd(selectedPortion.endVerse);
  }, [
    selectedPortion,
    selectedPortion?.chapterId,
    selectedPortion?.startVerse,
    selectedPortion?.endVerse,
    activeChapterId,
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

  // Record study position strictly upon genuine study interaction (audio, reveal, grading, tafsir, guided)
  const persistLastStudiedAt = useCallback(
    (verseIdx: number) => {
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
      onRecordStudiedVerse?.(verse.verseKey);
    },
    [activeChapterId, hifzData?.chapter?.nameSimple, verses, onRecordStudiedVerse],
  );

  const selectVerseWithNavigation = useCallback(
    (nextIndexOrUpdater: number | ((prev: number) => number)) => {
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

  // Sync guided stages cleanly to learning state (pauses answer-revealing audio on Recall)
  const applyGuidedStagePreset = useCallback(
    (stageId: GuidedSessionStageId, recallOverride?: RecallLevel) => {
      if (stageId === "listen" || stageId === "repeat") {
        setRecallLevel("visible");
        setRevealedKeys({});
      } else if (stageId === "recall") {
        if (audioRef.current) {
          audioRef.current.pause();
        }
        if (wbwAudioRef.current) {
          wbwAudioRef.current.pause();
        }
        setAudioStatus("idle");
        setRecallLevel(recallOverride ?? guidedRecallMethod);
        setRevealedKeys({});
      } else if (stageId === "connect") {
        setRecallLevel("visible");
        setRevealedKeys({});
      }
    },
    [guidedRecallMethod],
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
    if (!found) return "Alafasy";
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
      persistLastStudiedAt(clamped);
      setActiveWordPosition(null);
      setAudioError(null);
      setAudioStatus("loading");
      if (resetLoop) {
        setCurrentLoopCount(1);
      }

      const audio = audioRef.current;
      if (audio.src !== verse.audioUrl) {
        audio.src = verse.audioUrl;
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
          setAudioStatus("playing");
          setPracticeLog((prev) => ({
            ...prev,
            studiedKeys: prev.studiedKeys.includes(verse.verseKey)
              ? prev.studiedKeys
              : [...prev.studiedKeys, verse.verseKey],
          }));
        })
        .catch(() => {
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

  const revealAll = useCallback(() => {
    persistLastStudiedAt(activeVerseIndex);
    const next: Record<string, boolean> = {};
    const nextAssisted: Record<string, boolean> = {};
    verses.forEach((v) => {
      next[v.verseKey] = true;
      nextAssisted[v.verseKey] = true;
    });
    setRevealedKeys(next);
    setAssistedKeys((prev) => ({ ...prev, ...nextAssisted }));
  }, [activeVerseIndex, persistLastStudiedAt, verses]);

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
    if (word.audioUrl && wbwAudioRef.current) {
      wbwAudioRef.current.src = word.audioUrl;
      wbwAudioRef.current.play().catch(() => {
        // Silent fallback if browser blocks rapid word audio
      });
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
        } catch {
          // Ignore storage error
        }
        return next;
      });
      onNotice(`Saved local Hifz note for ${verseKey}.`, "success");
    }
  };

  const rangeVerseKeys = useMemo(() => {
    const minN = Math.min(rangeStart, rangeEnd);
    const maxN = Math.max(rangeStart, rangeEnd);
    return verses
      .filter((v) => v.verseNumber >= minN && v.verseNumber <= maxN)
      .map((v) => v.verseKey);
  }, [verses, rangeStart, rangeEnd]);

  const guidedOutcome = useMemo(
    () => computeGuidedSessionOutcome(practiceLog, reviews, rangeVerseKeys),
    [practiceLog, reviews, rangeVerseKeys],
  );

  const handleSelectGuidedTrack = (track: HifzSessionTrack) => {
    const meta = HIFZ_SESSION_TRACKS.find((t) => t.id === track) ?? HIFZ_SESSION_TRACKS[0];
    setSessionTrack(track);
    setRangeStart(1);
    setRangeEnd(Math.min(meta.suggestedAyahs, verses.length || meta.suggestedAyahs));
    setLoopTarget(meta.suggestedRepetitions);
    setGuidedRecallMethod(meta.suggestedRecall);
    setPracticeLog((prev) => ({
      ...prev,
      track,
    }));
  };

  const handleChangeGuidedRecallMethod = (method: RecallLevel) => {
    setGuidedRecallMethod(method);
    const activeStageId = GUIDED_STAGES[guidedStageIdx]?.id;
    if (guidedRunning && activeStageId === "recall") {
      setRecallLevel(method);
      setRevealedKeys({});
    }
  };

  const handlePlayExerciseAudio = useCallback(
    (audioUrl: string | null) => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      setAudioStatus((prev) => (prev === "playing" ? "ready" : prev));
      if (!audioUrl) {
        onNotice("Audio clip unavailable for this exercise item.", "error");
        return;
      }
      if (!wbwAudioRef.current) return;
      wbwAudioRef.current.pause();
      wbwAudioRef.current.src = audioUrl;
      wbwAudioRef.current.playbackRate = playbackSpeed;
      wbwAudioRef.current.play().catch(() => {
        onNotice("Audio playback paused by browser policy. Tap again to listen.", "error");
      });
    },
    [onNotice, playbackSpeed],
  );

  const handleRecordExerciseAttempt = useCallback((attempt: ExerciseAttemptRecord) => {
    const nextAttempts = appendExerciseAttempt(exerciseAttemptsRef.current, attempt);
    exerciseAttemptsRef.current = nextAttempts;
    try {
      localStorage.setItem(EXERCISE_ATTEMPTS_KEY, JSON.stringify(nextAttempts));
    } catch {
      // Ignore storage error
    }

    setPracticeLog((prev) => {
      const mergeKeys = (base: string[], additions: string[]) => {
        const next = [...base];
        for (const key of additions) {
          if (!next.includes(key)) next.push(key);
        }
        return next;
      };

      const studiedKeys = mergeKeys(prev.studiedKeys, attempt.verseKeys);

      if (attempt.outcome === "incorrect") {
        return {
          ...prev,
          studiedKeys,
          revisionKeys: mergeKeys(prev.revisionKeys, attempt.verseKeys),
        };
      }

      if (attempt.outcome === "correct" && attempt.evidenceType === "assisted-reconstruction") {
        return {
          ...prev,
          studiedKeys,
          assistedKeys: mergeKeys(prev.assistedKeys, attempt.verseKeys),
        };
      }

      // Recognition & partial checks record study engagement without falsely promoting SM-2 Mastery
      return {
        ...prev,
        studiedKeys,
      };
    });
  }, []);

  const handleCreateTargetedPractice = useCallback(
    (input: { verseKey: string; exerciseType: ExerciseType; reason: string }) => {
      setTargetedPracticeTasks((prev) => {
        const next = enqueueTargetedPracticeTask(prev, input);
        try {
          localStorage.setItem(TARGETED_PRACTICE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage error
        }
        return next;
      });
    },
    [],
  );

  const targetedCountForChapter = useMemo(() => {
    const prefix = `${activeChapterId}:`;
    return targetedPracticeTasks.filter(
      (task) => !task.resolved && task.verseKey.startsWith(prefix),
    ).length;
  }, [activeChapterId, targetedPracticeTasks]);

  const startGuidedSession = () => {
    const minN = Math.max(1, Math.min(rangeStart, rangeEnd));
    const maxN = Math.max(minN, Math.max(rangeStart, rangeEnd));
    const startIdx = Math.max(
      0,
      verses.findIndex((v) => v.verseNumber >= minN),
    );
    const nextId = `guided-${activeChapterId}-${Date.now()}`;
    setGuidedSessionId(nextId);
    setActiveVerseIndex(startIdx);
    setGuidedCurrentAyah(minN);
    setRepetitionsCompleted(0);
    setConnectedUpToAyah(minN);
    setRangeStart(minN);
    setRangeEnd(maxN);
    persistLastStudiedAt(startIdx);
    setPracticeLog({
      ...createEmptyPracticeLog(),
      track: sessionTrack,
    });
    setGuidedStageIdx(0);
    setGuidedCompleted(false);
    setGuidedRunning(true);
    setConsistencyLogged(false);
    applyGuidedStagePreset("listen");
  };

  const stepToGuidedStage = (idx: number) => {
    const clamped = Math.max(0, Math.min(GUIDED_STAGES.length - 1, idx));
    setGuidedStageIdx(clamped);
    applyGuidedStagePreset(GUIDED_STAGES[clamped].id);
  };

  const handleJumpToGuidedAyah = (ayahNumber: number) => {
    const minN = Math.max(1, Math.min(rangeStart, rangeEnd));
    const maxN = Math.max(minN, Math.max(rangeStart, rangeEnd));
    const clampedAyah = Math.max(minN, Math.min(maxN, ayahNumber));
    const idx = verses.findIndex((v) => v.verseNumber === clampedAyah);
    if (idx >= 0) {
      setActiveVerseIndex(idx);
      persistLastStudiedAt(idx);
    }
    setGuidedCurrentAyah(clampedAyah);
    setRepetitionsCompleted(0);
    setConnectedUpToAyah((prev) => Math.max(prev, clampedAyah));
  };

  const handleAdvanceNextGuidedAyah = () => {
    const minN = Math.max(1, Math.min(rangeStart, rangeEnd));
    const maxN = Math.max(minN, Math.max(rangeStart, rangeEnd));
    const nextAyah = Math.min(maxN, guidedCurrentAyah + 1);
    const idx = verses.findIndex((v) => v.verseNumber === nextAyah);
    if (idx >= 0) {
      setActiveVerseIndex(idx);
      persistLastStudiedAt(idx);
    }
    setConnectedUpToAyah((prev) => Math.max(prev, nextAyah));
    setGuidedCurrentAyah(nextAyah);
    setRepetitionsCompleted(0);
    setGuidedStageIdx(0);
    applyGuidedStagePreset("listen");
  };

  const handlePlayConnectedPassage = (fromAyah: number, toAyah: number) => {
    const idx = verses.findIndex((v) => v.verseNumber === fromAyah);
    if (idx >= 0) {
      setRangeStart((prev) => Math.min(prev, fromAyah));
      setRangeEnd((prev) => Math.max(prev, toAyah));
      setRangeLoopEnabled(true);
      playVerseAtIndex(idx, true);
    }
  };

  const handlePauseGuidedSession = () => {
    // Leaves guidedRunning = true in safh_guided_sessions_v2 so the user can leave & resume anytime
    setStudioMode("adaptive");
    setRecallLevel("visible");
  };

  const handleResumeSavedSession = (saved: PersistedGuidedSession) => {
    if (saved.chapterId !== activeChapterId) {
      pendingResumeVerseRef.current = saved.currentAyahNumber;
      onSelectChapter(saved.chapterId);
      setStudioMode("guided");
      return;
    }
    const clampedStage = getGuidedStageIndex(normalizeGuidedStageId(saved.stageId));
    setSessionTrack(saved.sessionTrack);
    setGuidedRecallMethod(saved.guidedRecallMethod);
    setGuidedSessionId(saved.sessionId);
    setRangeStart(saved.rangeStart);
    setRangeEnd(saved.rangeEnd);
    setLoopTarget(saved.loopTarget);
    setGuidedCurrentAyah(saved.currentAyahNumber);
    setRepetitionsCompleted(saved.repetitionsCompleted ?? 0);
    setConnectedUpToAyah(saved.connectedUpToAyah ?? saved.rangeStart);
    setGuidedStageIdx(clampedStage);
    setPracticeLog({
      ...createEmptyPracticeLog(),
      ...saved.practiceLog,
    });
    setConsistencyLogged(saved.consistencyLogged);
    setGuidedRunning(true);
    setGuidedCompleted(false);
    setStudioMode("guided");
    const idx = verses.findIndex((v) => v.verseNumber === saved.currentAyahNumber);
    if (idx >= 0) {
      setActiveVerseIndex(idx);
    }
    applyGuidedStagePreset(GUIDED_STAGES[clampedStage].id, saved.guidedRecallMethod);
  };

  const handleDismissSavedSession = (portionKey: string) => {
    try {
      const nextMap = removeGuidedSessionFromMap(guidedSessionsMap, portionKey);
      setGuidedSessionsMap(nextMap);
      localStorage.setItem(GUIDED_SESSIONS_V2_KEY, JSON.stringify(nextMap));
      const mostRecentActive = getPausedGuidedSessions(nextMap)[0] ?? null;
      if (mostRecentActive) {
        localStorage.setItem(GUIDED_SESSION_KEY, JSON.stringify(mostRecentActive));
      } else {
        localStorage.removeItem(GUIDED_SESSION_KEY);
      }
    } catch {
      // Ignore storage error
    }
  };

  const handleSkipGuidedStage = () => {
    const current = GUIDED_STAGES[guidedStageIdx];
    if (current) {
      setPracticeLog((prev) => ({
        ...prev,
        skippedStages: prev.skippedStages.includes(current.id)
          ? prev.skippedStages
          : [...prev.skippedStages, current.id],
      }));
    }
    if (guidedStageIdx >= GUIDED_STAGES.length - 1) {
      setGuidedRunning(false);
      setGuidedCompleted(true);
    } else {
      stepToGuidedStage(guidedStageIdx + 1);
    }
  };

  const handleFinishGuidedSession = () => {
    setGuidedRunning(false);
    setGuidedCompleted(true);
  };

  const handleRecordConsistencyOnce = () => {
    if (consistencyLogged || guidedOutcome.ayahsStudied < 5) return;
    setConsistencyLogged(true);
    onRecordSessionConsistency?.(
      `Guided Hifz session logged (${guidedOutcome.ayahsStudied} ayahs studied · +2 Oasis drops).`,
      guidedOutcome.ayahsStudied,
      guidedSessionId || `${activeChapterId}-${rangeStart}-${rangeEnd}`,
    );
  };

  const activeIsMaskedAndHidden = Boolean(
    activeVerse && recallLevel !== "visible" && !revealedKeys[activeVerse.verseKey],
  );
  const currentChapterSummary =
    hifzData?.chapter ?? chapters.find((ch) => ch.id === activeChapterId);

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
          setAudioStatus((prev) => (prev === "playing" ? "playing" : "ready"));
        }}
        onError={() => {
          setAudioStatus("error");
          setAudioError("Audio failed to load.");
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
                      {currentChapterSummary?.translatedName ? (
                        <>
                          <span>{currentChapterSummary.translatedName}</span>
                          <span>·</span>
                        </>
                      ) : null}
                      <span>{verses.length || currentChapterSummary?.versesCount || 0} ayahs</span>
                      {masteredInChapter > 0 ? (
                        <>
                          <span>·</span>
                          <span>
                            {masteredInChapter} retained ({chapterMasteryPercent}%)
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
                    setRangeStart(nextPortion.startVerse);
                    setRangeEnd(nextPortion.endVerse);
                    onSelectPortion?.(nextPortion);
                    if (nextPortion.chapterId === activeChapterId) {
                      setActiveVerseIndex(Math.max(0, nextPortion.startVerse - 1));
                      pendingResumeVerseRef.current = null;
                    } else {
                      onSelectChapter(nextPortion.chapterId);
                    }
                  }}
                />

                {studioMode === "adaptive" ? (
                  <button
                    type="button"
                    onClick={() => {
                      const savedForChapter = selectBestGuidedSessionForChapter(
                        guidedSessionsMap,
                        activeChapterId,
                      );
                      if (savedForChapter && savedForChapter.guidedRunning && !savedForChapter.guidedCompleted) {
                        handleResumeSavedSession(savedForChapter);
                        return;
                      }
                      if (!guidedRunning && !guidedCompleted) {
                        const trackMeta =
                          HIFZ_SESSION_TRACKS.find((t) => t.id === sessionTrack) ??
                          HIFZ_SESSION_TRACKS[0];
                        const anchor = activeVerse?.verseNumber ?? 1;
                        setRangeStart(anchor);
                        setRangeEnd(
                          Math.min(
                            verses.length || anchor + trackMeta.suggestedAyahs - 1,
                            anchor + trackMeta.suggestedAyahs - 1,
                          ),
                        );
                        setGuidedCurrentAyah(anchor);
                        setLoopTarget(trackMeta.suggestedRepetitions);
                        setGuidedRecallMethod(trackMeta.suggestedRecall);
                      }
                      setStudioMode("guided");
                    }}
                    className={s.primaryBtn}
                  >
                    <Compass size={14} />
                    <span>
                      {selectBestGuidedSessionForChapter(guidedSessionsMap, activeChapterId)
                        ?.guidedRunning
                        ? "Resume Guided Session"
                        : "Start Guided Hifz"}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handlePauseGuidedSession}
                    className={s.secondaryBtn}
                  >
                    Pause Guided
                  </button>
                )}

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

            <div className={s.continueStrip}>
              {lastStudied &&
              (lastStudied.chapterId !== activeChapterId ||
                lastStudied.verseNumber !== (activeVerse?.verseNumber ?? 1)) ? (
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
              ) : null}
              <Link href="/progress#quran-coverage" className={s.subtleContextLink}>
                <BarChart3 size={12} />
                <span>Quran Coverage</span>
              </Link>
              <Link href="/exam" className={s.subtleContextLink}>
                <span>Memory Lab</span>
              </Link>
            </div>

            <div className={s.chapterHairlineTrack}>
              {chapterMasteryPercent > 0 ? (
                <div
                  className={s.chapterProgressFill}
                  style={{ width: `${chapterMasteryPercent}%` }}
                />
              ) : null}
            </div>
          </header>

          {/* Understated Learning-Mode Strip (borderless tabs + consolidated controls) */}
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

                  <div className={s.modeTabs} role="tablist" aria-label="Recall level">
                    {(
                      [
                        ["visible", "Study", "Complete verse visible for reading"],
                        ["first-words", "First Words", "Opening-word assistance to prompt memory"],
                        ["blur", "Masked", "Selected words hidden softly until compared"],
                        ["blindfold", "Full Recall", "No visible answer — recite from memory"],
                      ] as Array<[RecallLevel, string, string]>
                    ).map(([key, label, hint]) => (
                      <button
                        key={key}
                        type="button"
                        role="tab"
                        title={hint}
                        aria-selected={recallLevel === key}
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
                        }}
                        className={`${s.modeTab} ${recallLevel === key ? s.modeTabActive : ""}`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className={`${s.toolbarGroup} ${s.toolbarActionsGroup}`}>
                {recallLevel !== "visible" ? (
                  <>
                    <button type="button" onClick={revealAll} className={s.ghostBtn}>
                      <Eye size={13} />
                      Reveal
                    </button>
                    <button
                      type="button"
                      onClick={() => setRevealedKeys({})}
                      className={s.ghostBtn}
                      aria-label="Reset revealed ayahs"
                      title="Hide revealed ayahs"
                    >
                      <RotateCcw size={13} />
                    </button>
                  </>
                ) : null}

                <button
                  type="button"
                  onClick={() => setInspectorOpen((prev) => !prev)}
                  className={`${s.ghostBtn} ${inspectorOpen ? s.ghostBtnActive : ""}`}
                  aria-expanded={inspectorOpen}
                >
                  <PanelRightOpen size={14} />
                  Inspector
                </button>
                <button
                  type="button"
                  onClick={() => setOptionsOpen((prev) => !prev)}
                  className={`${s.ghostBtn} ${optionsOpen ? s.ghostBtnActive : ""}`}
                  aria-expanded={optionsOpen}
                >
                  <SlidersHorizontal size={14} />
                  Options
                </button>
              </div>
            </div>

            <p style={{ margin: "6px 0 0", fontSize: "0.78rem", color: "var(--text-muted)" }}>
              {recallLevel === "visible"
                ? "Study · Complete verse visible with word meanings & audio"
                : recallLevel === "first-words"
                  ? "First Words · Opening-word assistance before you reveal & compare"
                  : recallLevel === "blur"
                    ? "Masked · Words hidden softly until you reveal & compare"
                    : "Full Recall · No visible answer — recite from memory, then reveal to compare"}
            </p>

            <AnimatePresence initial={false}>
              {optionsOpen ? (
                <motion.div
                  key="studio-options-drawer"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: MOTION_DURATION.standard, ease: MOTION_EASE.standard }}
                  style={{ overflow: "hidden" }}
                >
                  <div className={s.optionsPanel}>
                    <div className={s.optionsCol}>
                      <span className={s.sectionLabel}>SCRIPT, READING MODE &amp; TRANSLATION</span>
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
                        <span>Word-by-Word Gloss</span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={showWbwGloss}
                          aria-label="Toggle word by word gloss"
                          onClick={() => setShowWbwGloss((prev) => !prev)}
                          className={`${s.toggleSwitch} ${
                            showWbwGloss ? s.toggleSwitchOn : ""
                          }`}
                        >
                          <span className={s.toggleThumb} />
                        </button>
                      </div>

                      <div className={s.switchRow}>
                        <span>Mutashabihat Guard</span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={showMutashabihat}
                          aria-label="Toggle Mutashabihat Guard"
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
                      <span className={s.sectionLabel}>TYPOGRAPHY, REVISION &amp; PRESETS</span>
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
                          Progress &amp; Coverage
                        </Link>
                        <Link href="/exam" className={s.secondaryBtn}>
                          Memory Lab
                        </Link>
                      </div>

                      <div className={s.presetRow}>
                        {RAMADAN_HIFZ_PRESETS.slice(0, 6).map((preset) => (
                          <button
                            key={preset.chapterId}
                            type="button"
                            onClick={() => onSelectChapter(preset.chapterId)}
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
                </motion.div>
              ) : null}
            </AnimatePresence>
          </section>

          {/* Guided Four-Stage Memorisation Controller (Listen -> Repeat -> Recall -> Connect) */}
          {studioMode === "guided" ? (
            <GuidedJourneyBar
              active={guidedRunning}
              completed={guidedCompleted}
              sessionId={guidedSessionId}
              sessionTrack={sessionTrack}
              guidedRecallMethod={guidedRecallMethod}
              stageIndex={guidedStageIdx}
              skippedStages={practiceLog.skippedStages}
              currentAyahNumber={guidedCurrentAyah}
              repetitionsCompleted={repetitionsCompleted}
              rangeStart={rangeStart}
              rangeEnd={rangeEnd}
              loopTarget={loopTarget}
              totalVerses={verses.length}
              verses={verses}
              activeVerseIndex={activeVerseIndex}
              chapter={hifzData?.chapter}
              chapters={chapters}
              scriptVariant={scriptVariant}
              outcome={guidedOutcome}
              consistencyRecorded={consistencyLogged}
              targetedCountForChapter={targetedCountForChapter}
              pausedSessions={getPausedGuidedSessions(
                guidedSessionsMap,
                guidedRunning
                  ? buildGuidedPortionKey(activeChapterId, rangeStart, rangeEnd)
                  : undefined,
              )}
              onSelectTrack={handleSelectGuidedTrack}
              onChangeGuidedRecallMethod={handleChangeGuidedRecallMethod}
              onChangeRangeStart={setRangeStart}
              onChangeRangeEnd={setRangeEnd}
              onChangeLoopTarget={setLoopTarget}
              onStartSession={startGuidedSession}
              onSelectStage={stepToGuidedStage}
              onPrevStage={() => stepToGuidedStage(guidedStageIdx - 1)}
              onNextStage={() => stepToGuidedStage(guidedStageIdx + 1)}
              onSkipStage={handleSkipGuidedStage}
              onIncrementRepetition={() =>
                setRepetitionsCompleted((prev) => Math.min(loopTarget, prev + 1))
              }
              onAdvanceNextAyah={handleAdvanceNextGuidedAyah}
              onJumpToAyah={handleJumpToGuidedAyah}
              onPlayConnectedPassage={handlePlayConnectedPassage}
              onFinishSession={handleFinishGuidedSession}
              onPauseSession={handlePauseGuidedSession}
              onResumeSavedSession={handleResumeSavedSession}
              onDismissSavedSession={handleDismissSavedSession}
              onRecordConsistency={handleRecordConsistencyOnce}
              onPlayExerciseAudio={handlePlayExerciseAudio}
              onRecordAttempt={handleRecordExerciseAttempt}
              onCreateTargetedPractice={handleCreateTargetedPractice}
              onExitGuided={() => {
                setStudioMode("adaptive");
                setGuidedRunning(false);
                setGuidedCompleted(false);
                handleDismissSavedSession(
                  buildGuidedPortionKey(activeChapterId, rangeStart, rangeEnd),
                );
              }}
            />
          ) : null}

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
                const masked = maskArabicForRecall(arabicRaw, recallLevel, revealed);
                const isRecallLocked = recallLevel !== "visible" && !revealed;
                const review = reviews[verse.verseKey];
                const isCurrent = actualIndex === activeVerseIndex;
                const showWbwWords =
                  !isRecallLocked && verse.words && verse.words.length > 0;
                const assessmentState: PracticeAssessmentState =
                  review?.lastPracticeType ?? "studied";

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
                          className={s.actionBtn}
                          onClick={(e) => {
                            e.stopPropagation();
                            playVerseAtIndex(actualIndex, true);
                          }}
                        >
                          Listen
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
                        {recallLevel !== "visible" ? (
                          <button
                            type="button"
                            className={s.actionBtn}
                            aria-label={
                              revealed
                                ? `Hide ayah ${verse.verseKey}`
                                : `Reveal hidden ayah ${verse.verseKey}`
                            }
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleRevealVerse(verse.verseKey);
                            }}
                          >
                            {revealed ? <EyeOff size={13} /> : <Eye size={13} />}
                            {revealed ? "Hide" : "Reveal"}
                          </button>
                        ) : null}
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

                    {/* Sacred Arabic Stage (unanimated glyphs, script-faithful presentation) */}
                    <div className={s.arabicCanvas}>
                      {showWbwWords ? (
                        <div className={s.wordFlow}>
                          {verse.words.map((word, wordIdx) => {
                            const isWordHighlighted =
                              isCurrent && isPlaying && activeWordPosition === word.position;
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
                            <div className={s.recallPromptEditorial}>
                              <div className={s.recallPromptText}>
                                <strong>
                                  {recallLevel === "first-words"
                                    ? "First Words · Recite continuation from memory"
                                    : recallLevel === "blur"
                                      ? "Masked · Recite the hidden words from memory"
                                      : "Full Recall · Recite from memory"}
                                </strong>
                                <span>
                                  {recallLevel === "blindfold"
                                    ? "No answer shown — tap Reveal and compare below when finished reciting."
                                    : "Opening cues active — tap Reveal and compare below when finished."}
                                </span>
                              </div>
                            </div>
                          ) : null}
                        </div>
                      )}
                    </div>

                    {/* Meaning & Mutashabihat Guard (masked during active recall to avoid spoilers) */}
                    {isRecallLocked ? (
                      <p className={s.translationHiddenNote}>
                        Translation &amp; word glosses hidden during active recall.
                      </p>
                    ) : (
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
                          <p
                            className={s.translationBlock}
                            style={{ fontSize: `${translationFontRem}rem` }}
                          >
                            {verse.translationText || "Translation unavailable for this ayah."}
                          </p>
                        ) : null}

                        {showMutashabihat && verse.mutashabihat ? (
                          <div className={s.mutashabihatEditorial}>
                            <div className={s.mutashabihatHeading}>
                              <AlertTriangle size={13} />
                              <span>
                                {verse.mutashabihat.kind === "transition"
                                  ? `Ayah Transition · ${verse.verseKey} → ${verse.mutashabihat.similarVerseKey}`
                                  : `Mutashabihat Parallel · cf. ${verse.mutashabihat.similarVerseKey}`}
                              </span>
                            </div>
                            <p className={s.mutashabihatBody}>{verse.mutashabihat.note}</p>
                            <p
                              className="arabic-script"
                              style={{ margin: 0, fontSize: "1.05rem", color: "var(--text-primary)" }}
                            >
                              {verse.mutashabihat.focusDifference}
                            </p>
                          </div>
                        ) : null}
                      </>
                    )}

                    {/* Contextual 5-Step Self-Assessment */}
                    <ContextualRecallGrading
                      verseKey={verse.verseKey}
                      recallLevel={recallLevel}
                      isRevealedForCompare={revealed}
                      isAssistedAttempt={Boolean(assistedKeys[verse.verseKey])}
                      savedRating={lastRated[verse.verseKey] ?? null}
                      reviewRecord={review}
                      hasNextAyah={actualIndex < verses.length - 1}
                      onSwitchToRecall={() => {
                        if (didModeProvideAssistance(recallLevel) || revealed) {
                          setAssistedKeys((prev) => ({ ...prev, [verse.verseKey]: true }));
                        }
                        setRecallLevel("blindfold");
                        setRevealedKeys({});
                        setActiveVerseIndex(actualIndex);
                      }}
                      onRevealToCompare={() => revealForCompare(verse.verseKey)}
                      onSelectGrade={(rating) => handleRateAyah(verse.verseKey, rating)}
                      onStartFreshAttempt={() => startFreshAttemptForVerse(verse.verseKey)}
                      onContinueNext={() =>
                        setActiveVerseIndex((prev) => Math.min(verses.length - 1, prev + 1))
                      }
                    />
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
        chapterName={hifzData?.chapter.nameSimple ?? "Al-Fatihah"}
        verseKey={activeVerse?.verseKey ?? `${activeChapterId}:1`}
        reciterId={reciterId}
        reciterShortName={activeReciterShort}
        audioStatus={effectiveAudioStatus}
        audioError={audioError}
        currentTimeSec={currentTimeSec}
        durationSec={durationSec}
        currentLoopCount={currentLoopCount}
        loopTarget={loopTarget}
        playbackSpeed={playbackSpeed}
        rangeStart={rangeStart}
        rangeEnd={rangeEnd}
        rangeLoopEnabled={rangeLoopEnabled}
        totalVerses={verses.length}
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
      />
    </div>
  );
}

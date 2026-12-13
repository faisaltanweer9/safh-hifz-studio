"use client";

import Link from "next/link";
import React, { useEffect, useMemo, useRef, useState } from "react";
import useSWR from "swr";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Flag,
  Headphones,
  Layers,
  Plus,
  RotateCcw,
  Shuffle,
  SlidersHorizontal,
  Trash2,
  Volume2,
} from "lucide-react";

import PracticeQuestionStage from "@/components/exam/PracticeQuestionStage";
import ContextualRecallGrading from "@/components/hifz/ContextualRecallGrading";
import { SCRIPT_PREFS_EVENT } from "@/lib/quran-script";
import QuranPortionPicker from "@/components/hifz/QuranPortionPicker";
import { getLocalDateKey, QURAN_SURAH_META } from "@/lib/hifz-analytics";
import {
  buildPortionFromJuz,
  buildPortionFromSurah,
  type SharedQuranPortion,
} from "@/lib/hifz-portion";
import type { ChapterSummary, HifzChapterPayload, HifzVerseItem } from "@/lib/hifz-data";
import {
  didModeProvideAssistance,
  formatReviewDueDate,
  getReviewChoiceLabel,
  JUZ_SUMMARY_RANGES,
  maskArabicForRecall,
  REVIEW_CHOICE_META,
  type RecallLevel,
  type ReviewRating,
  type ScriptVariant,
  type Sm2ReviewOptions,
  type VerseReviewRecord,
} from "@/lib/hifz-engine";
import {
  buildShuffledRevisionQuestions,
  evaluatePracticeQuestionAnswer,
  type PracticeQuestion,
  type TargetedPracticeTask,
  type VoiceMatchResult,
} from "@/lib/hifz-exam";
import { buildRevisionBatchEventId } from "@/lib/oasis/reward-policy";
import {
  addDeclaredPortion,
  buildContinuousPortionSelection,
  buildRevisionSessionTargets,
  buildRevisionSurahGroups,
  computeRevisionOverviewCounts,
  DEFAULT_REVISION_PREFERENCES,
  getJuzVerseSegments,
  getRecommendedPortionsFromLogs,
  loadPortionRevisionLogs,
  loadRevisionPreferences,
  recordPortionRevisionAssessment,
  removeDeclaredPortion,
  savePortionRevisionLogs,
  saveRevisionPreferences,
  type ContinuousPortionSelection,
  type MemorisationInventoryState,
  type PortionRevisionAssessmentRecord,
  type RevisionMode,
  type RevisionPreferences,
  type RevisionQueueTarget,
} from "@/lib/progress/memorisation-inventory";
import r from "./Revision.module.css";

interface RevisionWorkspaceProps {
  reviews: Record<string, VerseReviewRecord>;
  inventory: MemorisationInventoryState;
  targetedTasks: TargetedPracticeTask[];
  activeChapterId: number;
  selectedPortion?: SharedQuranPortion;
  initialTab?: RevisionTab | null;
  onSelectPortion?: (portion: SharedQuranPortion) => void;
  onRecordRevisedVerses?: (verseKeys: string[]) => void;
  onUpdateInventory: (next: MemorisationInventoryState) => void;
  onRateVerse: (verseKey: string, rating: ReviewRating, options?: Sm2ReviewOptions) => void;
  onCompleteRevisionBatch: (
    eventId: string,
    reviewedCount: number,
    summaryLabel: string,
    coveredVerseKeys?: string[],
  ) => void;
  onOpenHifzStudio: (chapterId: number, verseNumber?: number) => void;
  onNotice: (message: string, type?: "success" | "error") => void;
}

export type RevisionTab = RevisionMode | "inventory";

interface StudioPrefsLite {
  scriptVariant: ScriptVariant;
  arabicFontRem: number;
  translationFontRem: number;
}

interface ActiveRevisionSession {
  id: string;
  mode: RevisionMode;
  primaryChapterId: number;
  targets: RevisionQueueTarget[];
  cursor: number;
  ratedKeys: string[];
  stepSavedRating: ReviewRating | null;
  independentCount: number;
  assistedCount: number;
  againCount: number;
  minScheduledDays: number | null;
  completed: boolean;
  rewardDispatched: boolean;
}

interface ActiveContinuousSession {
  id: string;
  selection: ContinuousPortionSelection;
  recallMode: RecallLevel;
  assistedInPassage: boolean;
  revealedForCompare: boolean;
  flaggedSlipKeys: string[];
  savedRecord: PortionRevisionAssessmentRecord | null;
  rewardDispatched: boolean;
}

interface ActiveShuffledTestSession {
  id: string;
  questions: PracticeQuestion[];
  cursor: number;
  selectedTileIds: string[];
  selectedOptionId: string | null;
  spokenText: string;
  showHint: boolean;
  voiceShowTarget: boolean;
  voiceResult: VoiceMatchResult | null;
  submitted: boolean;
  lastOutcome: "correct" | "incorrect" | null;
  lastWasRecognition: boolean;
  lastDetail: string;
  clearedKeys: string[];
  reinforcedKeys: string[];
  rescheduledKeys: string[];
  completed: boolean;
  rewardDispatched: boolean;
}

const fetchHifzChapter = async (url: string): Promise<HifzChapterPayload> => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load Surah (${res.status}).`);
  return (await res.json()) as HifzChapterPayload;
};

const REVISION_RECALL_DEFAULT_KEY = "safh_revision_recall_default_v1";

const RECALL_DESCRIPTIONS: Array<{ id: RecallLevel; label: string; hint: string }> = [
  { id: "blindfold", label: "Hidden", hint: "Recite completely from memory" },
  { id: "first-words", label: "First Words", hint: "Opening words shown, rest hidden" },
  { id: "visible", label: "Full Verse", hint: "Complete verse visible" },
];

const RANDOM_REVISION_POOL: Array<{
  chapterId: number;
  startVerse: number;
  endVerse: number;
}> = [
  { chapterId: 1, startVerse: 1, endVerse: 7 },
  { chapterId: 67, startVerse: 1, endVerse: 10 },
  { chapterId: 36, startVerse: 1, endVerse: 12 },
  { chapterId: 55, startVerse: 1, endVerse: 16 },
  { chapterId: 18, startVerse: 1, endVerse: 10 },
  { chapterId: 78, startVerse: 1, endVerse: 16 },
  { chapterId: 87, startVerse: 1, endVerse: 19 },
  { chapterId: 93, startVerse: 1, endVerse: 11 },
  { chapterId: 94, startVerse: 1, endVerse: 8 },
  { chapterId: 95, startVerse: 1, endVerse: 8 },
  { chapterId: 97, startVerse: 1, endVerse: 5 },
  { chapterId: 99, startVerse: 1, endVerse: 8 },
  { chapterId: 102, startVerse: 1, endVerse: 8 },
  { chapterId: 103, startVerse: 1, endVerse: 3 },
  { chapterId: 105, startVerse: 1, endVerse: 5 },
  { chapterId: 108, startVerse: 1, endVerse: 3 },
  { chapterId: 109, startVerse: 1, endVerse: 6 },
  { chapterId: 112, startVerse: 1, endVerse: 4 },
  { chapterId: 113, startVerse: 1, endVerse: 5 },
  { chapterId: 114, startVerse: 1, endVerse: 6 },
];

function pickRandomRevisionBlock(
  reviews: Record<string, VerseReviewRecord>,
  excludeChapterId?: number,
): { chapterId: number; startVerse: number; endVerse: number } {
  const studiedChapters = Array.from(
    new Set(
      Object.values(reviews)
        .map((r) => Number(r.verseKey.split(":")[0]))
        .filter((id) => id >= 1 && id <= 114),
    ),
  );
  const dynamicEntries = studiedChapters.map((ch) => {
    const count = QURAN_SURAH_META[ch - 1]?.versesCount ?? 7;
    return { chapterId: ch, startVerse: 1, endVerse: Math.min(count, 10) };
  });
  const combined = [...dynamicEntries, ...RANDOM_REVISION_POOL];
  const candidates = combined.filter((item) => item.chapterId !== excludeChapterId);
  const source = candidates.length > 0 ? candidates : RANDOM_REVISION_POOL;
  const idx = Math.floor(Math.random() * source.length);
  return source[idx] ?? { chapterId: 67, startVerse: 1, endVerse: 10 };
}

export default function RevisionWorkspace({
  reviews,
  inventory,
  targetedTasks,
  activeChapterId,
  selectedPortion,
  initialTab = null,
  onSelectPortion,
  onRecordRevisedVerses,
  onUpdateInventory,
  onRateVerse,
  onCompleteRevisionBatch,
  onOpenHifzStudio,
  onNotice,
}: RevisionWorkspaceProps) {
  // Deterministic initial state on SSR and CSR to prevent React hydration mismatch (#418)
  const [manualTabSelected, setManualTabSelected] = useState<boolean>(Boolean(initialTab));
  const [manualTabState, setManualTabState] = useState<RevisionTab>(initialTab ?? "due");
  const [revPrefs, setRevPrefs] = useState<RevisionPreferences>(DEFAULT_REVISION_PREFERENCES);
  const [revisionSettingsOpen, setRevisionSettingsOpen] = useState(false);
  const [defaultRevisionRecall, setDefaultRevisionRecall] = useState<RecallLevel>("blindfold");
  const [expandedSurahs, setExpandedSurahs] = useState<Record<number, boolean>>({});
  const [studioPrefs, setStudioPrefs] = useState<StudioPrefsLite>({
    scriptVariant: "uthmani",
    arabicFontRem: 2.15,
    translationFontRem: 1.0,
  });

  // Custom range selection state synced cleanly with shared Quran portion
  const [customKind, setCustomKind] = useState<"surah" | "juz">(selectedPortion?.kind ?? "surah");
  const [customChapterId, setCustomChapterId] = useState<number>(
    selectedPortion?.chapterId ?? (activeChapterId || 1),
  );
  const [customStartVerse, setCustomStartVerse] = useState<number>(selectedPortion?.startVerse ?? 1);
  const [customEndVerse, setCustomEndVerse] = useState<number>(
    selectedPortion?.endVerse ?? (QURAN_SURAH_META[(activeChapterId || 1) - 1]?.versesCount ?? 7),
  );
  const [customJuz, setCustomJuz] = useState<number>(selectedPortion?.juzNumber ?? 30);
  const [portionLogs, setPortionLogs] = useState<PortionRevisionAssessmentRecord[]>([]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const search = new URLSearchParams(window.location.search);
      const urlTab = search.get("tab");
      if (
        urlTab === "due" ||
        urlTab === "sabqi" ||
        urlTab === "manzil" ||
        urlTab === "weak" ||
        urlTab === "mistake-recovery" ||
        urlTab === "custom" ||
        urlTab === "inventory"
      ) {
        setManualTabSelected(true);
        setManualTabState(urlTab);
      } else if (initialTab) {
        setManualTabSelected(true);
        setManualTabState(initialTab);
      }
      const urlCh = Number(search.get("chapter") ?? search.get("surah"));
      if (urlCh >= 1 && urlCh <= 114) {
        setCustomChapterId(urlCh);
      }
    } else if (initialTab) {
      setManualTabSelected(true);
      setManualTabState(initialTab);
    }
  }, [initialTab]);

  // Inventory builder state
  const [invAddKind, setInvAddKind] = useState<"juz" | "surah" | "range">("juz");
  const [invJuz, setInvJuz] = useState<number>(30);
  const [invChapterId, setInvChapterId] = useState<number>(67);
  const [invStartVerse, setInvStartVerse] = useState<number>(1);
  const [invEndVerse, setInvEndVerse] = useState<number>(15);

  // Active revision session state (Ayah-by-Ayah OR Continuous Portion)
  const [session, setSession] = useState<ActiveRevisionSession | null>(null);
  const [continuousSession, setContinuousSession] = useState<ActiveContinuousSession | null>(null);
  const [shuffleSession, setShuffleSession] = useState<ActiveShuffledTestSession | null>(null);
  const [startingShuffle, setStartingShuffle] = useState(false);
  const [recallLevel, setRecallLevel] = useState<RecallLevel>("blindfold");
  const [revealed, setRevealed] = useState(false);
  const [showTranslation, setShowTranslation] = useState(false);
  const [assistedInVerse, setAssistedInVerse] = useState(false);

  // Audio playback state
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const sessionSeqRef = useRef(0);
  const [audioStatus, setAudioStatus] = useState<"idle" | "loading" | "playing" | "error">("idle");
  const [audioErrorMsg, setAudioErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setRevPrefs(loadRevisionPreferences());
    setPortionLogs(loadPortionRevisionLogs());
    try {
      const savedDefaultRecall = localStorage.getItem(REVISION_RECALL_DEFAULT_KEY);
      if (savedDefaultRecall === "blur") {
        setDefaultRevisionRecall("blindfold");
      } else if (
        savedDefaultRecall === "blindfold" ||
        savedDefaultRecall === "first-words" ||
        savedDefaultRecall === "visible"
      ) {
        setDefaultRevisionRecall(savedDefaultRecall);
      }
    } catch {
      // Ignore storage error
    }
    const syncStudioPrefs = () => {
      try {
        const rawStudio = localStorage.getItem("safh_studio_prefs_v1");
        if (rawStudio) {
          const p = JSON.parse(rawStudio) as Partial<StudioPrefsLite>;
          setStudioPrefs({
            scriptVariant:
              p.scriptVariant === "indopak" || p.scriptVariant === "uthmani"
                ? p.scriptVariant
                : "uthmani",
            arabicFontRem:
              typeof p.arabicFontRem === "number" && p.arabicFontRem >= 1.5 && p.arabicFontRem <= 3
                ? p.arabicFontRem
                : 2.15,
            translationFontRem:
              typeof p.translationFontRem === "number" &&
              p.translationFontRem >= 0.8 &&
              p.translationFontRem <= 1.5
                ? p.translationFontRem
                : 1.0,
          });
        }
      } catch {
        // Ignore
      }
    };
    syncStudioPrefs();
    window.addEventListener(SCRIPT_PREFS_EVENT, syncStudioPrefs);
    return () => window.removeEventListener(SCRIPT_PREFS_EVENT, syncStudioPrefs);
  }, []);

  useEffect(() => {
    const meta = QURAN_SURAH_META[customChapterId - 1];
    if (meta) {
      setCustomEndVerse((prev) => Math.min(meta.versesCount, Math.max(1, prev)));
      setCustomStartVerse((prev) => Math.min(meta.versesCount, Math.max(1, prev)));
    }
  }, [customChapterId]);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
      audioRef.current = null;
    };
  }, []);

  const counts = useMemo(
    () =>
      computeRevisionOverviewCounts({
        reviews,
        inventory,
        targetedTasks,
        prefs: revPrefs,
      }),
    [reviews, inventory, targetedTasks, revPrefs],
  );

  // Automatic queue prioritization unless the user manually picked a specific View
  const autoRecommendedTab = useMemo<RevisionTab>(() => {
    if (counts.dueCount > 0) return "due";
    if (counts.mistakeCount > 0) return "mistake-recovery";
    if (counts.weakCount > 0) return "weak";
    if (counts.sabqiCount > 0) return "sabqi";
    if (counts.manzilAssessedCount + counts.declaredPortionCount > 0) return "manzil";
    return "custom";
  }, [counts]);

  const activeTab: RevisionTab = manualTabSelected ? manualTabState : autoRecommendedTab;

  const setActiveTab = (nextTab: RevisionTab) => {
    setManualTabSelected(true);
    setManualTabState(nextTab);
  };

  const recommendedPortions = useMemo(
    () => getRecommendedPortionsFromLogs(portionLogs),
    [portionLogs],
  );

  const updateRevPrefs = (patch: Partial<RevisionPreferences>) => {
    setRevPrefs((prev) => {
      const next = { ...prev, ...patch };
      saveRevisionPreferences(next);
      return next;
    });
  };

  const updateDefaultRevisionRecall = (nextRecall: RecallLevel) => {
    setDefaultRevisionRecall(nextRecall);
    try {
      localStorage.setItem(REVISION_RECALL_DEFAULT_KEY, nextRecall);
    } catch {
      // Ignore storage error
    }
  };

  const customSelectionValue = useMemo(
    () =>
      activeTab === "custom"
        ? customKind === "surah"
          ? {
              kind: "surah" as const,
              chapterId: customChapterId,
              startVerse: customStartVerse,
              endVerse: customEndVerse,
            }
          : { kind: "juz" as const, juzNumber: customJuz }
        : undefined,
    [activeTab, customKind, customChapterId, customStartVerse, customEndVerse, customJuz],
  );

  const surahGroups = useMemo(() => {
    if (activeTab === "inventory") return [];
    return buildRevisionSurahGroups({
      mode: activeTab,
      reviews,
      inventory,
      targetedTasks,
      prefs: revPrefs,
      customSelection: customSelectionValue,
    });
  }, [activeTab, reviews, inventory, targetedTasks, revPrefs, customSelectionValue]);

  const allQueueTargets = useMemo(
    () => surahGroups.flatMap((group) => group.targets),
    [surahGroups],
  );

  const previewQueue = useMemo(() => {
    if (activeTab === "inventory") return null;
    return buildRevisionSessionTargets({
      mode: activeTab,
      reviews,
      inventory,
      targetedTasks,
      prefs: revPrefs,
      customSelection: customSelectionValue,
    });
  }, [activeTab, reviews, inventory, targetedTasks, revPrefs, customSelectionValue]);

  const currentTarget = session ? session.targets[session.cursor] ?? null : null;
  const fetchChapterId =
    continuousSession?.selection.chapterId ??
    currentTarget?.chapterId ??
    session?.primaryChapterId ??
    null;

  const {
    data: chapterPayload,
    error: chapterLoadError,
    isLoading: isChapterLoading,
  } = useSWR<HifzChapterPayload>(
    fetchChapterId ? `/api/hifz/${fetchChapterId}?translation=20` : null,
    fetchHifzChapter,
    { revalidateOnFocus: false },
  );

  const currentVerseItem: HifzVerseItem | null = useMemo(() => {
    if (!chapterPayload || !currentTarget) return null;
    return (
      chapterPayload.verses.find(
        (v) => v.verseKey === currentTarget.verseKey || v.verseNumber === currentTarget.verseNumber,
      ) ?? null
    );
  }, [chapterPayload, currentTarget]);

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setAudioStatus("idle");
    setAudioErrorMsg(null);
  };

  const startRevisionSession = (
    modeOverride?: RevisionMode,
    preferredChapter?: number | null,
    explicitTargets?: RevisionQueueTarget[],
    startVerseKey?: string,
  ) => {
    const mode = modeOverride ?? (activeTab === "inventory" ? "manzil" : activeTab);
    let sessionTargets: RevisionQueueTarget[];
    let sessionPrimaryChapterId: number;

    if (explicitTargets && explicitTargets.length > 0) {
      sessionTargets = explicitTargets;
      sessionPrimaryChapterId = preferredChapter ?? explicitTargets[0]!.chapterId;
    } else {
      const built = buildRevisionSessionTargets({
        mode,
        reviews,
        inventory,
        targetedTasks,
        prefs: revPrefs,
        preferredChapterId: preferredChapter ?? null,
        customSelection:
          mode === "custom"
            ? customKind === "surah"
              ? {
                  kind: "surah",
                  chapterId: customChapterId,
                  startVerse: customStartVerse,
                  endVerse: customEndVerse,
                }
              : { kind: "juz", juzNumber: customJuz }
            : undefined,
      });
      sessionTargets = built.targets;
      sessionPrimaryChapterId = built.primaryChapterId;
    }

    if (sessionTargets.length === 0) {
      onNotice("No ayahs matched that queue yet.", "error");
      return;
    }

    const startIdx = startVerseKey
      ? Math.max(0, sessionTargets.findIndex((t) => t.verseKey === startVerseKey))
      : 0;

    stopAudio();
    setContinuousSession(null);
    setRevisionSettingsOpen(false);
    const initialRecall: RecallLevel =
      mode === "manzil" && defaultRevisionRecall === "visible"
        ? "blindfold"
        : defaultRevisionRecall;
    setRecallLevel(initialRecall);
    setRevealed(initialRecall === "visible");
    setShowTranslation(false);
    setAssistedInVerse(didModeProvideAssistance(initialRecall));
    sessionSeqRef.current += 1;
    const suffix =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID().slice(0, 8)
        : `s${sessionSeqRef.current}`;
    setSession({
      id: `${mode}-${suffix}`,
      mode,
      primaryChapterId: sessionPrimaryChapterId,
      targets: sessionTargets,
      cursor: startIdx,
      ratedKeys: [],
      stepSavedRating: null,
      independentCount: 0,
      assistedCount: 0,
      againCount: 0,
      minScheduledDays: null,
      completed: false,
      rewardDispatched: false,
    });
  };

  const handleRevealCheck = () => {
    // Post-attempt compare reveal does not invalidate legitimate unaided recall
    setRevealed(true);
  };

  const startContinuousSession = (
    selection: ContinuousPortionSelection,
    initialMode: RecallLevel = "visible",
  ) => {
    stopAudio();
    setSession(null);
    sessionSeqRef.current += 1;
    const suffix =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID().slice(0, 8)
        : `p${sessionSeqRef.current}`;
    setShowTranslation(false);
    setContinuousSession({
      id: `portion-${suffix}`,
      selection,
      recallMode: initialMode,
      assistedInPassage: didModeProvideAssistance(initialMode),
      revealedForCompare: initialMode === "visible",
      flaggedSlipKeys: [],
      savedRecord: null,
      rewardDispatched: false,
    });
  };

  const handleToggleFlagSlip = (verseKey: string) => {
    setContinuousSession((prev) => {
      if (!prev || prev.savedRecord) return prev;
      const exists = prev.flaggedSlipKeys.includes(verseKey);
      return {
        ...prev,
        flaggedSlipKeys: exists
          ? prev.flaggedSlipKeys.filter((k) => k !== verseKey)
          : [...prev.flaggedSlipKeys, verseKey],
      };
    });
  };

  const handleSaveContinuousAssessment = (rating: ReviewRating) => {
    if (!continuousSession || continuousSession.savedRecord) return;
    stopAudio();
    const usedAssist =
      continuousSession.assistedInPassage ||
      didModeProvideAssistance(continuousSession.recallMode);
    const updatedLogs = recordPortionRevisionAssessment(portionLogs, {
      id: continuousSession.id,
      selection: continuousSession.selection,
      recallMode: continuousSession.recallMode,
      assisted: usedAssist,
      selfAssessment: rating,
      mistakeVerseKeys: continuousSession.flaggedSlipKeys,
    });
    setPortionLogs(updatedLogs);
    savePortionRevisionLogs(updatedLogs);

    // Record ONLY explicitly flagged slips without manufacturing per-ayah mastery for ungraded verses
    for (const slippedKey of continuousSession.flaggedSlipKeys) {
      onRateVerse(slippedKey, "again", {
        assisted: true,
        recallLevel: continuousSession.recallMode,
      });
    }

    const coveredKeys: string[] = [];
    if (continuousSession.selection.verseCount > 0) {
      for (
        let v = continuousSession.selection.startVerse;
        v <= continuousSession.selection.endVerse;
        v += 1
      ) {
        coveredKeys.push(`${continuousSession.selection.chapterId}:${v}`);
      }
      onRecordRevisedVerses?.(coveredKeys);
    }

    const qualifiesForOasis =
      continuousSession.selection.verseCount >= 1 && !continuousSession.rewardDispatched;
    if (qualifiesForOasis) {
      const eventId = buildRevisionBatchEventId(getLocalDateKey(), continuousSession.id);
      onCompleteRevisionBatch(
        eventId,
        continuousSession.selection.verseCount,
        `Continuous revision · ${continuousSession.selection.portionLabel}`,
        coveredKeys,
      );
    }

    const saved = updatedLogs[0] ?? null;
    setContinuousSession({
      ...continuousSession,
      savedRecord: saved,
      rewardDispatched: continuousSession.rewardDispatched || qualifiesForOasis,
    });
  };

  const playVerseUrl = (url: string | null | undefined) => {
    if (audioStatus === "playing") {
      stopAudio();
      return;
    }
    if (!url) {
      setAudioStatus("error");
      setAudioErrorMsg("Audio file is unavailable for this ayah in the current mode.");
      return;
    }

    stopAudio();
    setAudioStatus("loading");
    setAudioErrorMsg(null);
    const audio = new Audio(url);
    audioRef.current = audio;

    audio.onplaying = () => setAudioStatus("playing");
    audio.onended = () => setAudioStatus("idle");
    audio.onerror = () => {
      setAudioStatus("error");
      setAudioErrorMsg("Could not stream reciter audio. Check your connection and retry.");
    };

    audio.play().catch((err) => {
      if (err && typeof err === "object" && "name" in err && err.name === "AbortError") {
        return;
      }
      setAudioStatus("error");
      setAudioErrorMsg("Playback did not start. Tap Play again to retry.");
    });
  };

  const handleTogglePlayAudio = () => {
    playVerseUrl(currentVerseItem?.audioUrl);
  };

  const handleStartShuffledTest = async (targets: RevisionQueueTarget[]) => {
    if (targets.length === 0 || startingShuffle) {
      if (targets.length === 0) onNotice("No verses queued for a shuffled test yet.", "error");
      return;
    }
    setStartingShuffle(true);
    try {
      const uniqueChapterIds = Array.from(new Set(targets.map((t) => t.chapterId))).slice(0, 4);
      const chapterEntries = await Promise.all(
        uniqueChapterIds.map(async (id) => {
          const payload = await fetchHifzChapter(`/api/hifz/${id}?translation=20`);
          return [id, payload] as const;
        }),
      );
      const chaptersById: Record<number, HifzChapterPayload> = Object.fromEntries(chapterEntries);
      const fallbackChapters: ChapterSummary[] = QURAN_SURAH_META.map((meta) => ({
        id: meta.id,
        nameSimple: meta.nameSimple,
        nameArabic: "",
        revelationPlace: "makkah",
        translatedName: meta.nameSimple,
        versesCount: meta.versesCount,
      }));
      sessionSeqRef.current += 1;
      const runSeq = sessionSeqRef.current;
      const questions = buildShuffledRevisionQuestions({
        targets,
        chaptersById,
        allChapters: fallbackChapters,
        scriptVariant: studioPrefs.scriptVariant,
        seed: runSeq * 97 + targets.length,
        maxQuestions: 10,
      });

      if (questions.length === 0) {
        onNotice("Could not build shuffled questions for these verses yet.", "error");
        return;
      }

      stopAudio();
      setSession(null);
      setContinuousSession(null);
      setShuffleSession({
        id: `shuffle-${runSeq}`,
        questions,
        cursor: 0,
        selectedTileIds: [],
        selectedOptionId: null,
        spokenText: "",
        showHint: false,
        voiceShowTarget: false,
        voiceResult: null,
        submitted: false,
        lastOutcome: null,
        lastWasRecognition: false,
        lastDetail: "",
        clearedKeys: [],
        reinforcedKeys: [],
        rescheduledKeys: [],
        completed: false,
        rewardDispatched: false,
      });
    } catch {
      onNotice("Unable to load Quran verses for shuffled revision right now.", "error");
    } finally {
      setStartingShuffle(false);
    }
  };

  const handleSubmitShuffledAnswer = () => {
    if (!shuffleSession || shuffleSession.submitted) return;
    const currentQ = shuffleSession.questions[shuffleSession.cursor];
    if (!currentQ) return;

    const evaluated = evaluatePracticeQuestionAnswer({
      question: currentQ,
      selectedTileIds: shuffleSession.selectedTileIds,
      selectedOptionId: shuffleSession.selectedOptionId,
      spokenText: shuffleSession.spokenText,
      scriptVariant: studioPrefs.scriptVariant,
    });

    const isCorrect = evaluated.outcome === "correct";
    const isIndependentRecallQuestion =
      currentQ.exerciseType === "recite-memory" &&
      !shuffleSession.showHint &&
      !shuffleSession.voiceShowTarget;
    const primaryKey = currentQ.verseKeys[0];

    // Section 08 & 10 Honesty: Recognition drills reinforce practice without fabricating
    // SM-2 independent recall mastery; only explicit unassisted recall advances review dueAt.
    if (primaryKey) {
      if (isCorrect && isIndependentRecallQuestion) {
        onRateVerse(primaryKey, "good", {
          assisted: false,
          recallLevel: "blindfold",
        });
      } else if (!isCorrect) {
        onRateVerse(primaryKey, "again", {
          assisted: true,
          recallLevel: currentQ.exerciseType === "recite-memory" ? "blindfold" : "first-words",
        });
      }
    }

    stopAudio();
    const nextCleared =
      isCorrect && isIndependentRecallQuestion && primaryKey && !shuffleSession.clearedKeys.includes(primaryKey)
        ? [...shuffleSession.clearedKeys, primaryKey]
        : shuffleSession.clearedKeys;
    const nextReinforced =
      isCorrect && !isIndependentRecallQuestion && primaryKey && !shuffleSession.reinforcedKeys.includes(primaryKey)
        ? [...shuffleSession.reinforcedKeys, primaryKey]
        : shuffleSession.reinforcedKeys;
    const nextRescheduled =
      !isCorrect && primaryKey && !shuffleSession.rescheduledKeys.includes(primaryKey)
        ? [...shuffleSession.rescheduledKeys, primaryKey]
        : shuffleSession.rescheduledKeys;

    const isLast = shuffleSession.cursor + 1 >= shuffleSession.questions.length;
    const allCovered = Array.from(
      new Set([...nextCleared, ...nextReinforced, ...nextRescheduled]),
    );
    const qualifiesForBatch = isLast && allCovered.length >= 1 && !shuffleSession.rewardDispatched;
    if (qualifiesForBatch) {
      onCompleteRevisionBatch(
        buildRevisionBatchEventId(getLocalDateKey(), shuffleSession.id),
        allCovered.length,
        `Shuffled revision test (${allCovered.length} ayah${allCovered.length === 1 ? "" : "s"})`,
        allCovered,
      );
    }

    setShuffleSession({
      ...shuffleSession,
      submitted: true,
      lastOutcome: evaluated.outcome === "correct" ? "correct" : "incorrect",
      lastWasRecognition: !isIndependentRecallQuestion,
      lastDetail: evaluated.detail,
      voiceResult: evaluated.voiceResult,
      clearedKeys: nextCleared,
      reinforcedKeys: nextReinforced,
      rescheduledKeys: nextRescheduled,
      rewardDispatched: shuffleSession.rewardDispatched || qualifiesForBatch,
    });
  };

  const handleAdvanceShuffled = () => {
    if (!shuffleSession) return;
    stopAudio();
    if (shuffleSession.cursor + 1 >= shuffleSession.questions.length) {
      setShuffleSession({ ...shuffleSession, completed: true });
      return;
    }
    setShuffleSession({
      ...shuffleSession,
      cursor: shuffleSession.cursor + 1,
      selectedTileIds: [],
      selectedOptionId: null,
      spokenText: "",
      showHint: false,
      voiceShowTarget: false,
      voiceResult: null,
      submitted: false,
      lastOutcome: null,
      lastWasRecognition: false,
      lastDetail: "",
    });
  };

  const handleGradeVerse = (rating: ReviewRating) => {
    if (!session || !currentTarget) return;
    // Prevent duplicate scheduling updates on accidental double click in the same attempt
    if (session.stepSavedRating) return;

    const isAssisted = assistedInVerse || didModeProvideAssistance(recallLevel);
    onRateVerse(currentTarget.verseKey, rating, {
      assisted: isAssisted,
      recallLevel,
    });

    const estDays = rating === "again" ? 1 : rating === "hard" ? 1 : rating === "good" ? 3 : 4;
    const nextRatedKeys = session.ratedKeys.includes(currentTarget.verseKey)
      ? session.ratedKeys
      : [...session.ratedKeys, currentTarget.verseKey];

    const nextIndependent =
      rating !== "again" && !isAssisted
        ? session.independentCount + 1
        : session.independentCount;
    const nextAssisted =
      rating !== "again" && isAssisted ? session.assistedCount + 1 : session.assistedCount;
    const nextAgain = rating === "again" ? session.againCount + 1 : session.againCount;
    const nextMinDays =
      session.minScheduledDays === null ? estDays : Math.min(session.minScheduledDays, estDays);

    stopAudio();

    const isLast = session.cursor + 1 >= session.targets.length;
    const qualifiesForOasis = isLast && nextRatedKeys.length >= 1 && !session.rewardDispatched;
    if (qualifiesForOasis) {
      const eventId = buildRevisionBatchEventId(getLocalDateKey(), session.id);
      onCompleteRevisionBatch(
        eventId,
        nextRatedKeys.length,
        `Revision session (${nextRatedKeys.length} ayah${nextRatedKeys.length === 1 ? "" : "s"})`,
        nextRatedKeys,
      );
      onRecordRevisedVerses?.(nextRatedKeys);
    }

    if (isLast) {
      const finishedMode = session.mode;
      setSession(null);
      if (finishedMode !== "custom") {
        setManualTabSelected(false);
      }
      onNotice(
        `Revision complete · ${nextRatedKeys.length} ayah${nextRatedKeys.length === 1 ? "" : "s"} updated${
          nextAgain > 0 ? ` (${nextAgain} kept for extra practice)` : ""
        }.`,
        "success",
      );
      return;
    }

    setRevealed(recallLevel === "visible");
    setAssistedInVerse(didModeProvideAssistance(recallLevel));
    setShowTranslation(false);
    setSession({
      ...session,
      cursor: session.cursor + 1,
      ratedKeys: nextRatedKeys,
      stepSavedRating: null,
      independentCount: nextIndependent,
      assistedCount: nextAssisted,
      againCount: nextAgain,
      minScheduledDays: nextMinDays,
      rewardDispatched: session.rewardDispatched || qualifiesForOasis,
    });
  };

  const handleStepPrevInSession = () => {
    if (!session || session.cursor <= 0) return;
    stopAudio();
    setRevealed(recallLevel === "visible");
    setAssistedInVerse(didModeProvideAssistance(recallLevel));
    setShowTranslation(false);
    setSession({
      ...session,
      cursor: session.cursor - 1,
      stepSavedRating: null,
    });
  };

  const handleAdvanceNextInSession = () => {
    if (!session) return;
    stopAudio();
    const isLast = session.cursor + 1 >= session.targets.length;
    if (isLast) {
      const finishedMode = session.mode;
      const count = session.ratedKeys.length;
      setSession(null);
      if (finishedMode !== "custom") {
        setManualTabSelected(false);
      }
      if (count > 0) {
        onNotice(`Revision complete · ${count} ayah${count === 1 ? "" : "s"} updated.`, "success");
      }
      return;
    }
    setRevealed(recallLevel === "visible");
    setAssistedInVerse(didModeProvideAssistance(recallLevel));
    setShowTranslation(false);
    setSession({
      ...session,
      cursor: session.cursor + 1,
      stepSavedRating: null,
    });
  };

  const handleFinishEarly = () => {
    if (!session) return;
    stopAudio();
    const qualifiesForOasis = session.ratedKeys.length >= 1 && !session.rewardDispatched;
    if (qualifiesForOasis) {
      const eventId = buildRevisionBatchEventId(getLocalDateKey(), session.id);
      onCompleteRevisionBatch(
        eventId,
        session.ratedKeys.length,
        `Revision session (${session.ratedKeys.length} ayah${session.ratedKeys.length === 1 ? "" : "s"})`,
        session.ratedKeys,
      );
      onRecordRevisedVerses?.(session.ratedKeys);
    }
    const ratedCount = session.ratedKeys.length;
    const finishedMode = session.mode;
    setSession(null);
    if (ratedCount > 0 && finishedMode !== "custom") {
      setManualTabSelected(false);
    }
    if (ratedCount > 0) {
      onNotice(`Saved ${ratedCount} reviewed ayah${ratedCount === 1 ? "" : "s"}.`, "success");
    }
  };

  const handleApplyRandomPlan = (launchImmediately = false) => {
    const picked = pickRandomRevisionBlock(reviews, customChapterId);
    const portion = buildPortionFromSurah(picked.chapterId, picked.startVerse, picked.endVerse);
    setCustomKind("surah");
    setCustomChapterId(picked.chapterId);
    setCustomStartVerse(picked.startVerse);
    setCustomEndVerse(picked.endVerse);
    onSelectPortion?.(portion);
    setManualTabSelected(true);
    setManualTabState("custom");

    if (launchImmediately) {
      const built = buildRevisionSessionTargets({
        mode: "custom",
        reviews,
        inventory,
        targetedTasks,
        prefs: revPrefs,
        customSelection: {
          kind: "surah",
          chapterId: picked.chapterId,
          startVerse: picked.startVerse,
          endVerse: picked.endVerse,
        },
      });
      startRevisionSession("custom", picked.chapterId, built.targets);
    } else {
      const name = QURAN_SURAH_META[picked.chapterId - 1]?.nameSimple ?? `Surah ${picked.chapterId}`;
      onNotice(
        `Random plan ready · ${name} ${picked.startVerse}–${picked.endVerse}`,
        "success",
      );
    }
  };

  const handleAddPortion = () => {
    let next = inventory;
    if (invAddKind === "juz") {
      next = addDeclaredPortion(inventory, { kind: "juz", juzNumber: invJuz });
    } else if (invAddKind === "surah") {
      next = addDeclaredPortion(inventory, { kind: "surah", chapterId: invChapterId });
    } else {
      next = addDeclaredPortion(inventory, {
        kind: "range",
        chapterId: invChapterId,
        startVerse: invStartVerse,
        endVerse: invEndVerse,
      });
    }
    if (next === inventory) {
      onNotice("That portion is already in your memorised inventory.", "error");
      return;
    }
    onUpdateInventory(next);
    onNotice("Added portion to your memorised inventory.", "success");
  };

  const arabicText =
    currentVerseItem &&
    (studioPrefs.scriptVariant === "indopak"
      ? currentVerseItem.textIndopak || currentVerseItem.textUthmani
      : currentVerseItem.textUthmani);

  const maskedView = useMemo(
    () =>
      arabicText
        ? maskArabicForRecall(arabicText, recallLevel, revealed)
        : { visiblePrefix: "", maskedRemainder: "", isHidden: false },
    [arabicText, recallLevel, revealed],
  );

  const continuousVerses = useMemo(() => {
    if (!continuousSession || !chapterPayload) return [];
    return chapterPayload.verses.filter(
      (v) =>
        v.verseNumber >= continuousSession.selection.startVerse &&
        v.verseNumber <= continuousSession.selection.endVerse,
    );
  }, [continuousSession, chapterPayload]);

  const activeSessionSurahName =
    session && QURAN_SURAH_META[session.primaryChapterId - 1]?.nameSimple;

  return (
    <div className={r.revisionRoot}>
      <header className={r.pageHeader}>
        <div>
          <h1 className={r.title}>Ready to Review</h1>
        </div>

        <div className={r.controlRow}>
          <button
            type="button"
            onClick={() => setRevisionSettingsOpen((prev) => !prev)}
            className={`${r.secondaryBtn} ${revisionSettingsOpen ? r.secondaryBtnActive : ""}`}
            aria-expanded={revisionSettingsOpen}
          >
            <SlidersHorizontal size={15} />
            <span>Revision settings</span>
          </button>
        </div>
      </header>

      {revisionSettingsOpen ? (
        <section className={r.panel} aria-label="Revision settings">
          <div className={r.panelHeader}>
            <div>
              <h2 className={r.panelTitle}>Revision Settings</h2>
              <p className={r.mutedCopy}>
                Choose how Revision groups your ayahs and opens flashcards.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRevisionSettingsOpen(false)}
              className={r.primaryBtn}
            >
              <span>Done</span>
            </button>
          </div>

          <div className={r.revSettingsGrid}>
            <div className={r.revSettingCard}>
              <span className={r.metricLabel}>Recently Studied Window</span>
              <div className={r.revSegmented3}>
                {([3, 7, 14] as const).map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => updateRevPrefs({ sabqiWindowDays: days })}
                    className={`${r.revSegBtn} ${
                      revPrefs.sabqiWindowDays === days ? r.revSegBtnActive : ""
                    }`}
                  >
                    {days} days
                  </button>
                ))}
              </div>
            </div>

            <div className={r.revSettingCard}>
              <span className={r.metricLabel}>Long-Term Review Threshold</span>
              <div className={r.revSegmented3}>
                {([14, 30, 60] as const).map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => updateRevPrefs({ manzilMinIntervalDays: days })}
                    className={`${r.revSegBtn} ${
                      revPrefs.manzilMinIntervalDays === days ? r.revSegBtnActive : ""
                    }`}
                  >
                    {days} days
                  </button>
                ))}
              </div>
            </div>

            <div className={r.revSettingCard}>
              <span className={r.metricLabel}>Ayahs per Session</span>
              <div className={r.revSegmented4}>
                {([5, 10, 20, 30] as const).map((cap) => (
                  <button
                    key={cap}
                    type="button"
                    onClick={() => updateRevPrefs({ dailyRevisionCapacity: cap })}
                    className={`${r.revSegBtn} ${
                      revPrefs.dailyRevisionCapacity === cap ? r.revSegBtnActive : ""
                    }`}
                  >
                    {cap}
                  </button>
                ))}
              </div>
            </div>

            <div className={r.revSettingCard}>
              <span className={r.metricLabel}>Default Flashcard View</span>
              <div className={r.revSegmented3}>
                {RECALL_DESCRIPTIONS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => updateDefaultRevisionRecall(item.id)}
                    className={`${r.revSegBtn} ${
                      defaultRevisionRecall === item.id ? r.revSegBtnActive : ""
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {/* Active Shuffled Revision Test OR Continuous Portion Session OR Ayah-by-Ayah Session */}
      {shuffleSession ? (
        shuffleSession.completed ? (
          <section className={r.panel} aria-label="Shuffled revision summary">
            <div className={r.panelHeader}>
              <div>
                <span className={r.eyebrow}>Shuffled Revision Complete</span>
                <h2 className={r.panelTitle}>Queue Updated</h2>
              </div>
              <CheckCircle2 size={22} style={{ color: "var(--status-success)" }} />
            </div>

            <div className={r.summaryStrip}>
              <div className={r.metricTile}>
                <span className={r.metricLabel}>Recalled &amp; Advanced</span>
                <strong className={r.metricValue}>{shuffleSession.clearedKeys.length}</strong>
                <span className={r.metricHint}>Unassisted recall verified</span>
              </div>
              <div className={r.metricTile}>
                <span className={r.metricLabel}>Practice Checks Passed</span>
                <strong className={r.metricValue}>{shuffleSession.reinforcedKeys.length}</strong>
                <span className={r.metricHint}>Recognition / tile checks</span>
              </div>
              <div className={r.metricTile}>
                <span className={r.metricLabel}>Scheduled for Practice</span>
                <strong className={r.metricValue}>{shuffleSession.rescheduledKeys.length}</strong>
                <span className={r.metricHint}>Kept in Weak &amp; Due queue</span>
              </div>
            </div>

            <div className={r.controlRow}>
              <button
                type="button"
                className={r.primaryBtn}
                onClick={() => setShuffleSession(null)}
              >
                <span>Back to Revision Queue</span>
              </button>
            </div>
          </section>
        ) : (
          <section className={r.panel} aria-label="Active shuffled revision test">
            <div className={r.sessionMetaRow}>
              <div>
                <span className={r.eyebrow}>
                  Shuffled Revision Test · {shuffleSession.cursor + 1} /{" "}
                  {shuffleSession.questions.length}
                </span>
              </div>
              <button
                type="button"
                className={r.secondaryBtn}
                onClick={() => {
                  stopAudio();
                  setShuffleSession(null);
                }}
              >
                <span>Exit Test</span>
              </button>
            </div>

            {shuffleSession.questions[shuffleSession.cursor] ? (
              <PracticeQuestionStage
                question={shuffleSession.questions[shuffleSession.cursor]!}
                scriptVariant={studioPrefs.scriptVariant}
                arabicFontRem={studioPrefs.arabicFontRem}
                submitted={shuffleSession.submitted}
                selectedTileIds={shuffleSession.selectedTileIds}
                selectedOptionId={shuffleSession.selectedOptionId}
                showHint={shuffleSession.showHint}
                audioError={audioErrorMsg}
                spokenText={shuffleSession.spokenText}
                voiceShowTarget={shuffleSession.voiceShowTarget}
                voiceResult={shuffleSession.voiceResult}
                isListening={false}
                speechSupported={false}
                onToggleHint={() =>
                  setShuffleSession((prev) =>
                    prev ? { ...prev, showHint: !prev.showHint } : prev,
                  )
                }
                onPlayAudio={(url) => playVerseUrl(url)}
                onToggleTile={(tileId) =>
                  setShuffleSession((prev) => {
                    if (!prev || prev.submitted) return prev;
                    const exists = prev.selectedTileIds.includes(tileId);
                    return {
                      ...prev,
                      selectedTileIds: exists
                        ? prev.selectedTileIds.filter((id) => id !== tileId)
                        : [...prev.selectedTileIds, tileId],
                    };
                  })
                }
                onUndoTile={() =>
                  setShuffleSession((prev) =>
                    prev && !prev.submitted
                      ? { ...prev, selectedTileIds: prev.selectedTileIds.slice(0, -1) }
                      : prev,
                  )
                }
                onResetTiles={() =>
                  setShuffleSession((prev) =>
                    prev && !prev.submitted ? { ...prev, selectedTileIds: [] } : prev,
                  )
                }
                onSelectOption={(optId) =>
                  setShuffleSession((prev) =>
                    prev && !prev.submitted ? { ...prev, selectedOptionId: optId } : prev,
                  )
                }
                onChangeSpokenText={(val) =>
                  setShuffleSession((prev) => (prev ? { ...prev, spokenText: val } : prev))
                }
                onToggleVoiceTarget={() =>
                  setShuffleSession((prev) =>
                    prev ? { ...prev, voiceShowTarget: !prev.voiceShowTarget } : prev,
                  )
                }
                onToggleMicrophone={() => undefined}
                onMarkUncertain={() => {
                  if (!shuffleSession || shuffleSession.submitted) return;
                  const q = shuffleSession.questions[shuffleSession.cursor];
                  const k = q?.verseKeys[0];
                  if (k) {
                    onRateVerse(k, "again", { assisted: true });
                  }
                  setShuffleSession({
                    ...shuffleSession,
                    submitted: true,
                    lastOutcome: "incorrect",
                    lastDetail: "Marked for extra practice and scheduled back in your queue.",
                    rescheduledKeys:
                      k && !shuffleSession.rescheduledKeys.includes(k)
                        ? [...shuffleSession.rescheduledKeys, k]
                        : shuffleSession.rescheduledKeys,
                  });
                }}
              />
            ) : null}

            {shuffleSession.submitted ? (
              <div className={r.cueBox}>
                <strong>
                  {shuffleSession.lastOutcome === "correct"
                    ? shuffleSession.lastWasRecognition
                      ? "Practice check passed · Does not replace independent recall"
                      : "Recalled cleanly · Scheduled next review interval"
                    : "Scheduled for next practice"}
                </strong>{" "}
                {shuffleSession.lastDetail}
              </div>
            ) : null}

            <div className={r.controlRow}>
              {!shuffleSession.submitted ? (
                <button
                  type="button"
                  onClick={handleSubmitShuffledAnswer}
                  className={r.primaryBtn}
                  disabled={
                    (() => {
                      const q = shuffleSession.questions[shuffleSession.cursor];
                      if (!q) return true;
                      if (q.exerciseType === "verse-builder") {
                        return shuffleSession.selectedTileIds.length === 0;
                      }
                      if (q.exerciseType === "recite-memory") {
                        return shuffleSession.spokenText.trim().length === 0;
                      }
                      return !shuffleSession.selectedOptionId;
                    })()
                  }
                >
                  <Check size={15} />
                  <span>Check Answer</span>
                </button>
              ) : (
                <button type="button" onClick={handleAdvanceShuffled} className={r.primaryBtn}>
                  <span>
                    {shuffleSession.cursor + 1 >= shuffleSession.questions.length
                      ? "Finish Test"
                      : "Next Question"}
                  </span>
                  <ArrowRight size={15} />
                </button>
              )}
            </div>
          </section>
        )
      ) : continuousSession ? (
        continuousSession.savedRecord ? (
          <section className={r.panel} aria-label="Continuous revision summary">
            <div className={r.panelHeader}>
              <div>
                <span className={r.eyebrow}>Portion Revision Summary</span>
                <h2 className={r.panelTitle}>{continuousSession.selection.portionLabel}</h2>
              </div>
              <CheckCircle2 size={22} style={{ color: "var(--status-success)" }} />
            </div>

            <div className={r.summaryStrip}>
              <div className={r.metricTile}>
                <span className={r.metricLabel}>Portion Assessment</span>
                <strong className={r.metricValue}>
                  {getReviewChoiceLabel(continuousSession.savedRecord.selfAssessment)}
                </strong>
                <span className={r.metricHint}>
                  {continuousSession.savedRecord.assisted
                    ? "Assisted / Reading pass"
                    : "Unaided Full Recall"}
                </span>
              </div>
              <div className={r.metricTile}>
                <span className={r.metricLabel}>Recommended Next Pass</span>
                <strong className={r.metricValue} style={{ fontSize: "1.1rem" }}>
                  {formatReviewDueDate(
                    continuousSession.savedRecord.recommendedNextReviewAt,
                    continuousSession.savedRecord.recommendedDays,
                  )}
                </strong>
                <span className={r.metricHint}>Portion-level pacing recommendation</span>
              </div>
              <div className={r.metricTile}>
                <span className={r.metricLabel}>Flagged Slips</span>
                <strong className={r.metricValue}>
                  {continuousSession.savedRecord.mistakeVerseKeys.length}
                </strong>
                <span className={r.metricHint}>
                  {continuousSession.savedRecord.mistakeVerseKeys.length > 0
                    ? "Queued back as needing review"
                    : "No individual slips flagged"}
                </span>
              </div>
              <div className={r.metricTile}>
                <span className={r.metricLabel}>Jannah Tree</span>
                <strong className={r.metricValue}>
                  {continuousSession.rewardDispatched ? "+2 Drops" : "Record ayahs"}
                </strong>
                <span className={r.metricHint}>
                  {continuousSession.rewardDispatched
                    ? "Logged toward today's Jannah Tree"
                    : "Engage ayahs in revision or study to water today's tree"}
                </span>
              </div>
            </div>

            <p className={r.mutedCopy}>
              Stored honestly as a portion-level self-assessment ({continuousSession.selection.verseCount}{" "}
              consecutive ayahs). Individual unflagged ayahs were not auto-marked Retained or
              Mastered.
            </p>

            <div className={r.controlRow}>
              <button
                type="button"
                className={r.primaryBtn}
                onClick={() => setContinuousSession(null)}
              >
                <span>Back to Revision Queues</span>
              </button>
              <button
                type="button"
                className={r.secondaryBtn}
                onClick={() =>
                  onOpenHifzStudio(
                    continuousSession.selection.chapterId,
                    continuousSession.selection.startVerse,
                  )
                }
              >
                <span>Open in Hifz Studio</span>
              </button>
              <Link href="/exam" className={r.secondaryBtn}>
                <span>Reinforce in Practice</span>
              </Link>
            </div>
          </section>
        ) : (
          <section className={r.panel} aria-label="Continuous Quran portion revision">
            <div className={r.sessionMetaRow}>
              <div>
                <span className={r.eyebrow}>
                  Continuous Portion · {continuousSession.selection.verseCount} ayahs
                </span>
                <h2 className={r.panelTitle}>{continuousSession.selection.portionLabel}</h2>
                <p className={r.mutedCopy}>
                  Read or recite the consecutive passage calmly. Flag any ayah where you hesitate
                  or slip, reveal the passage to compare, then save one portion-level assessment.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  stopAudio();
                  setContinuousSession(null);
                }}
                className={r.secondaryBtn}
              >
                Exit Portion
              </button>
            </div>

            {continuousSession.selection.juzNumber ? (
              <div className={r.controlRow}>
                <label className={r.mutedCopy}>
                  Surah within Juz / Parah {continuousSession.selection.juzNumber}:{" "}
                  <select
                    aria-label="Choose Surah within Juz / Parah"
                    value={continuousSession.selection.chapterId}
                    onChange={(e) =>
                      startContinuousSession(
                        buildContinuousPortionSelection({
                          kind: "juz",
                          juzNumber: continuousSession.selection.juzNumber,
                          chapterId: Number(e.target.value),
                        }),
                        continuousSession.recallMode,
                      )
                    }
                    className={r.selectInput}
                  >
                    {getJuzVerseSegments(continuousSession.selection.juzNumber).map((seg) => {
                      const chMeta = QURAN_SURAH_META[seg.chapterId - 1];
                      return (
                        <option key={seg.chapterId} value={seg.chapterId}>
                          {seg.chapterId}. {chMeta?.nameSimple} ({seg.startVerse}–{seg.endVerse})
                        </option>
                      );
                    })}
                  </select>
                </label>
              </div>
            ) : null}

            <div className={r.controlRow} role="group" aria-label="Passage recall mode">
              {RECALL_DESCRIPTIONS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  title={item.hint}
                  onClick={() =>
                    setContinuousSession((prev) =>
                      prev
                        ? {
                            ...prev,
                            recallMode: item.id,
                            revealedForCompare: item.id === "visible",
                            assistedInPassage:
                              prev.assistedInPassage || didModeProvideAssistance(item.id),
                          }
                        : prev,
                    )
                  }
                  className={`${r.secondaryBtn} ${
                    continuousSession.recallMode === item.id ? r.secondaryBtnActive : ""
                  }`}
                >
                  {item.label}
                </button>
              ))}

              <button
                type="button"
                onClick={() => setShowTranslation((prev) => !prev)}
                className={`${r.secondaryBtn} ${showTranslation ? r.secondaryBtnActive : ""}`}
              >
                <span>{showTranslation ? "Hide Translation" : "Translation"}</span>
              </button>

              {!isChapterLoading && continuousVerses.length > 0 ? (
                <button
                  type="button"
                  onClick={() =>
                    setContinuousSession((prev) => {
                      if (!prev) return prev;
                      const currentlyHidden =
                        prev.recallMode !== "visible" && !prev.revealedForCompare;
                      if (currentlyHidden) {
                        return { ...prev, revealedForCompare: true };
                      }
                      return {
                        ...prev,
                        recallMode: prev.recallMode === "visible" ? "blindfold" : prev.recallMode,
                        revealedForCompare: false,
                      };
                    })
                  }
                  className={r.secondaryBtn}
                >
                  {continuousSession.recallMode !== "visible" &&
                  !continuousSession.revealedForCompare ? (
                    <>
                      <Eye size={15} />
                      <span>Reveal</span>
                    </>
                  ) : (
                    <>
                      <EyeOff size={15} />
                      <span>Hide</span>
                    </>
                  )}
                </button>
              ) : null}
            </div>

            {continuousSession.recallMode !== "visible" && !continuousSession.revealedForCompare ? (
              <div className={r.controlRow}>
                <button
                  type="button"
                  onClick={() =>
                    setContinuousSession((prev) =>
                      prev ? { ...prev, revealedForCompare: true } : prev,
                    )
                  }
                  className={r.primaryBtn}
                >
                  <Eye size={15} />
                  <span>Reveal Passage &amp; Compare</span>
                </button>
              </div>
            ) : null}

            <div className={r.passageList}>
              {isChapterLoading ? (
                <p className={r.mutedCopy}>Loading consecutive Quran verses…</p>
              ) : chapterLoadError ? (
                <p className={r.mutedCopy}>
                  Could not load Surah text right now. Check your connection and retry.
                </p>
              ) : continuousVerses.length === 0 ? (
                <p className={r.mutedCopy}>No verses matched this portion slice.</p>
              ) : (
                continuousVerses.map((verse) => {
                  const text =
                    studioPrefs.scriptVariant === "indopak"
                      ? verse.textIndopak || verse.textUthmani
                      : verse.textUthmani;
                  const masked = maskArabicForRecall(
                    text,
                    continuousSession.recallMode,
                    continuousSession.revealedForCompare,
                  );
                  const isFlagged = continuousSession.flaggedSlipKeys.includes(verse.verseKey);

                  return (
                    <div
                      key={verse.verseKey}
                      className={`${r.passageRow} ${isFlagged ? r.passageRowFlagged : ""}`}
                    >
                      <div className={r.passageRowHead}>
                        <span className={r.eyebrow}>{verse.verseKey}</span>
                        <div className={r.controlRow}>
                          <button
                            type="button"
                            onClick={() => playVerseUrl(verse.audioUrl)}
                            className={r.secondaryBtn}
                            aria-label={`Listen to ${verse.verseKey}`}
                          >
                            <Volume2 size={14} />
                            <span>Listen</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleFlagSlip(verse.verseKey)}
                            className={`${r.secondaryBtn} ${
                              isFlagged ? r.secondaryBtnActive : ""
                            }`}
                            aria-pressed={isFlagged}
                          >
                            <Flag size={14} />
                            <span>{isFlagged ? "Slip flagged" : "Flag slip"}</span>
                          </button>
                        </div>
                      </div>

                      <div
                        className={r.arabicDisplay}
                        style={{
                          padding: "4px 0",
                          fontSize: `${studioPrefs.arabicFontRem}rem`,
                          fontFamily:
                            studioPrefs.scriptVariant === "indopak"
                              ? "var(--font-indopak), var(--font-noto-arabic), serif"
                              : "var(--font-uthmanic-hafs), var(--font-noto-arabic), serif",
                        }}
                      >
                        {masked.isHidden ? (
                          <>
                            {masked.visiblePrefix ? <span>{masked.visiblePrefix} </span> : null}
                            <span
                              className={
                                continuousSession.recallMode === "blur" ? r.arabicBlur : ""
                              }
                              style={{
                                opacity:
                                  continuousSession.recallMode === "blindfold" ||
                                  continuousSession.recallMode === "first-words"
                                    ? 0.45
                                    : undefined,
                              }}
                            >
                              {continuousSession.recallMode === "first-words"
                                ? masked.maskedRemainder
                                    .split(/\s+/)
                                    .filter(Boolean)
                                    .map(() => "•••")
                                    .join(" ")
                                : masked.maskedRemainder}
                            </span>
                          </>
                        ) : (
                          <span>{text}</span>
                        )}
                      </div>

                      {showTranslation && verse.translationText ? (
                        <p
                          className={r.mutedCopy}
                          style={{ fontSize: `${studioPrefs.translationFontRem}rem` }}
                        >
                          {verse.translationText}
                        </p>
                      ) : null}
                    </div>
                  );
                })
              )}
            </div>

            {continuousSession.recallMode === "visible" ||
            continuousSession.revealedForCompare ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <span className={r.mutedCopy}>
                  End-of-session portion assessment ({continuousSession.flaggedSlipKeys.length} slip
                  {continuousSession.flaggedSlipKeys.length === 1 ? "" : "s"} flagged ·{" "}
                  {continuousSession.assistedInPassage ? "Assisted/Reading pass" : "Unaided Full Recall"}
                  ):
                </span>
                <div
                  className={r.passageAssessGrid}
                  role="group"
                  aria-label="Portion-level self-assessment"
                >
                  {REVIEW_CHOICE_META.map((choice) => (
                    <button
                      key={choice.rating}
                      type="button"
                      onClick={() => handleSaveContinuousAssessment(choice.rating)}
                      className={r.secondaryBtn}
                      style={{
                        flexDirection: "column",
                        alignItems: "flex-start",
                        padding: "10px 12px",
                        height: "auto",
                      }}
                    >
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                        <Check size={14} />
                        <strong>{choice.label}</strong>
                      </span>
                      <span className={r.metricHint} style={{ textAlign: "left" }}>
                        {choice.description}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </section>
        )
      ) : session ? (
        session.completed ? (
          <section className={r.panel} aria-label="Revision session summary">
            <div className={r.panelHeader}>
              <div>
                <span className={r.eyebrow}>Revision Complete</span>
                <h2 className={r.panelTitle}>
                  Revised {session.ratedKeys.length} ayah{session.ratedKeys.length === 1 ? "" : "s"} in{" "}
                  {activeSessionSurahName ?? `Surah ${session.primaryChapterId}`}
                </h2>
                <p className={r.mutedCopy} style={{ marginTop: 4 }}>
                  {allQueueTargets.length > 0
                    ? `${allQueueTargets.length} ayah${allQueueTargets.length === 1 ? "" : "s"} still queued in this view.`
                    : "All caught up in this revision view."}
                </p>
              </div>
              <CheckCircle2 size={22} style={{ color: "var(--status-success)" }} />
            </div>

            <div className={r.summaryStrip}>
              <div className={r.metricTile}>
                <span className={r.metricLabel}>From Memory</span>
                <strong className={r.metricValue}>{session.independentCount}</strong>
                <span className={r.metricHint}>Recalled without hints</span>
              </div>
              <div className={r.metricTile}>
                <span className={r.metricLabel}>With Hints</span>
                <strong className={r.metricValue}>{session.assistedCount}</strong>
                <span className={r.metricHint}>Checked text or hints</span>
              </div>
              <div className={r.metricTile}>
                <span className={r.metricLabel}>Needs Another Pass</span>
                <strong className={r.metricValue}>{session.againCount}</strong>
                <span className={r.metricHint}>Kept ready to review</span>
              </div>
            </div>

            <div className={r.controlRow}>
              <button
                type="button"
                className={r.primaryBtn}
                onClick={() => setSession(null)}
              >
                <span>Back to Revision</span>
              </button>
              <Link href="/" className={r.secondaryBtn}>
                <span>Return to Today</span>
              </Link>
            </div>
          </section>
        ) : (
          <section className={r.panel} aria-label="Active revision session">
            <div className={r.sessionMetaRow}>
              <div>
                <span className={r.eyebrow}>
                  Revising {activeSessionSurahName ?? `Surah ${session.primaryChapterId}`} · Ayah{" "}
                  {currentTarget?.verseNumber} ({session.cursor + 1} / {session.targets.length})
                </span>
                <p className={r.mutedCopy}>{currentTarget?.dueLabel}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (session.ratedKeys.length === 0) {
                    stopAudio();
                    setSession(null);
                  } else {
                    handleFinishEarly();
                  }
                }}
                className={r.secondaryBtn}
              >
                Back to Revision
              </button>
            </div>

            <div className={r.progressTrack} aria-hidden="true">
              <div
                className={r.progressFill}
                style={{
                  width: `${Math.round(((session.cursor + 1) / session.targets.length) * 100)}%`,
                }}
              />
            </div>

            {/* Minimal Recall & Study Controls */}
            <div className={r.sessionControlRow}>
              <select
                aria-label="Flashcard view mode"
                className={r.sessionSelect}
                value={recallLevel}
                onChange={(e) => {
                  const nextMode = e.target.value as RecallLevel;
                  const prevWasAssisted = didModeProvideAssistance(recallLevel) || revealed;
                  setRecallLevel(nextMode);
                  setRevealed(nextMode === "visible");
                  if (prevWasAssisted || didModeProvideAssistance(nextMode)) {
                    setAssistedInVerse(true);
                  }
                }}
              >
                {RECALL_DESCRIPTIONS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleTogglePlayAudio}
                className={`${r.secondaryBtn} ${audioStatus === "playing" ? r.secondaryBtnActive : ""}`}
                disabled={isChapterLoading || !currentVerseItem}
              >
                <Volume2 size={15} />
                <span>
                  {audioStatus === "loading"
                    ? "Loading…"
                    : audioStatus === "playing"
                      ? "Stop"
                      : "Listen"}
                </span>
              </button>

              {!isChapterLoading && Boolean(arabicText) ? (
                <button
                  type="button"
                  onClick={() => {
                    if (maskedView.isHidden) {
                      handleRevealCheck();
                    } else if (recallLevel === "visible") {
                      setRecallLevel("blindfold");
                      setRevealed(false);
                    } else {
                      setRevealed(false);
                    }
                  }}
                  className={r.secondaryBtn}
                  aria-label={
                    maskedView.isHidden
                      ? `Reveal ayah ${currentTarget?.verseKey}`
                      : `Hide ayah ${currentTarget?.verseKey}`
                  }
                >
                  {maskedView.isHidden ? (
                    <>
                      <Eye size={15} />
                      <span>Reveal</span>
                    </>
                  ) : (
                    <>
                      <EyeOff size={15} />
                      <span>Hide</span>
                    </>
                  )}
                </button>
              ) : null}

              <button
                type="button"
                onClick={() => setShowTranslation((prev) => !prev)}
                className={`${r.secondaryBtn} ${showTranslation ? r.secondaryBtnActive : ""}`}
              >
                <span>{showTranslation ? "Hide Translation" : "Translation"}</span>
              </button>
            </div>

            {audioStatus === "error" && audioErrorMsg ? (
              <div className={r.cueBox} role="status">
                <AlertCircle size={14} style={{ verticalAlign: "text-bottom", marginRight: 6 }} />
                {audioErrorMsg}
              </div>
            ) : null}

            {/* Central Verse Recall Canvas */}
            <div className={r.sessionCanvas}>
              {isChapterLoading ? (
                <p className={r.mutedCopy}>Loading authentic Quran text…</p>
              ) : chapterLoadError ? (
                <p className={r.mutedCopy}>
                  Could not load Surah text right now. Check your connection and retry.
                </p>
              ) : currentVerseItem && arabicText ? (
                <>
                  <div
                    className={r.arabicDisplay}
                    style={{
                      fontSize: `${studioPrefs.arabicFontRem}rem`,
                      fontFamily:
                        studioPrefs.scriptVariant === "indopak"
                          ? "var(--font-indopak), var(--font-noto-arabic), serif"
                          : "var(--font-uthmanic-hafs), var(--font-noto-arabic), serif",
                    }}
                  >
                    {maskedView.isHidden ? (
                      <>
                        {maskedView.visiblePrefix ? (
                          <span>{maskedView.visiblePrefix} </span>
                        ) : null}
                        <span
                          className={recallLevel === "blur" ? r.arabicBlur : ""}
                          style={{
                            opacity:
                              recallLevel === "blindfold" || recallLevel === "first-words"
                                ? 0.45
                                : undefined,
                          }}
                        >
                          {recallLevel === "first-words"
                            ? maskedView.maskedRemainder
                                .split(/\s+/)
                                .filter(Boolean)
                                .map(() => "•••")
                                .join(" ")
                            : maskedView.maskedRemainder}
                        </span>
                      </>
                    ) : (
                      <span>{arabicText}</span>
                    )}
                  </div>

                  {!revealed && recallLevel !== "visible" ? null : null}

                  {showTranslation && currentVerseItem.translationText ? (
                    <p
                      className={r.mutedCopy}
                      style={{ fontSize: `${studioPrefs.translationFontRem}rem` }}
                    >
                      {currentVerseItem.translationText}
                    </p>
                  ) : null}

                  {currentVerseItem.mutashabihat ? (
                    <div className={r.cueBox}>
                      <strong>
                        {currentVerseItem.mutashabihat.verseKey === "2:35" ||
                        currentVerseItem.mutashabihat.verseKey === "2:255" ||
                        currentVerseItem.mutashabihat.verseKey === "109:3"
                          ? "Parallel verse comparison"
                          : "Ayah transition cue"}
                        {" · "}cf. {currentVerseItem.mutashabihat.similarVerseKey}:
                      </strong>{" "}
                      {currentVerseItem.mutashabihat.note}
                    </div>
                  ) : null}
                </>
              ) : (
                <p className={r.mutedCopy}>Verse not available in this Surah slice.</p>
              )}
            </div>

            {/* Contextual 5-Step Self-Assessment */}
            {currentTarget ? (
              <ContextualRecallGrading
                verseKey={currentTarget.verseKey}
                recallLevel={recallLevel}
                isRevealedForCompare={revealed}
                isAssistedAttempt={assistedInVerse}
                savedRating={session.stepSavedRating}
                reviewRecord={reviews[currentTarget.verseKey]}
                hasNextAyah={true}
                hideHeaderToggle={true}
                onHideCard={() => setRevealed(false)}
                onSwitchToRecall={() => {
                  setRecallLevel("blindfold");
                  setRevealed(false);
                }}
                onRevealToCompare={handleRevealCheck}
                onSelectGrade={handleGradeVerse}
                onStartFreshAttempt={() => {
                  setRevealed(false);
                  setAssistedInVerse(didModeProvideAssistance(recallLevel));
                  setSession({ ...session, stepSavedRating: null });
                }}
                onContinueNext={handleAdvanceNextInSession}
              />
            ) : null}

            <div className={r.sessionFooterNav}>
              <button
                type="button"
                disabled={session.cursor <= 0}
                onClick={handleStepPrevInSession}
                className={r.secondaryBtn}
              >
                <ChevronLeft size={15} />
                <span>Previous</span>
              </button>
              <span className={r.mutedCopy} style={{ fontVariantNumeric: "tabular-nums" }}>
                {session.cursor + 1} / {session.targets.length}
              </span>
              <button
                type="button"
                onClick={handleAdvanceNextInSession}
                className={r.secondaryBtn}
              >
                <span>{session.cursor + 1 >= session.targets.length ? "Finish" : "Next"}</span>
                <ChevronRight size={15} />
              </button>
            </div>
          </section>
        )
      ) : (
        <>
          {/* Compact Revision Queue Selector */}
          <div className={r.queueSelectRow}>
            <label htmlFor="revision-queue-select" className={r.mutedCopy} style={{ fontWeight: 500 }}>
              View
            </label>
            <select
              id="revision-queue-select"
              aria-label="Choose revision queue"
              value={activeTab}
              onChange={(e) => setActiveTab(e.target.value as RevisionTab)}
              className={r.queueSelect}
            >
              {(
                [
                  { id: "due", label: "Due Today", count: counts.dueCount },
                  { id: "sabqi", label: "Recently Studied", count: counts.sabqiCount },
                  {
                    id: "manzil",
                    label: "Long-Term Review",
                    count: counts.manzilAssessedCount + counts.declaredPortionCount,
                  },
                  { id: "weak", label: "Needs Practice", count: counts.weakCount },
                  { id: "mistake-recovery", label: "Mistakes", count: counts.mistakeCount },
                  { id: "custom", label: "Custom & Random Plan", count: 0 },
                  { id: "inventory", label: "Already Memorised", count: counts.declaredPortionCount },
                ] as Array<{ id: RevisionTab; label: string; count: number }>
              ).map((q) => (
                <option key={q.id} value={q.id}>
                  {q.count > 0 ? `${q.label} (${q.count})` : q.label}
                </option>
              ))}
            </select>
            {!manualTabSelected ? (
              <span className={r.eyebrow}>Auto-selected</span>
            ) : activeTab !== autoRecommendedTab ? (
              <button
                type="button"
                onClick={() => setManualTabSelected(false)}
                className={r.secondaryBtn}
                style={{ minHeight: 34, padding: "0 10px", fontSize: "0.8rem" }}
              >
                Auto Plan
              </button>
            ) : null}
          </div>

          {/* Inventory Manager Tab */}
          {activeTab === "inventory" ? (
            <section className={r.panel} aria-label="Self-reported memorisation inventory">
              <div className={r.panelHeader}>
                <div>
                  <h2 className={r.panelTitle}>Already Memorised Quran</h2>
                  <p className={r.mutedCopy}>
                    Add full Juz / Parah, Surahs, or ayah ranges you already memorised to include them
                    in long-term revision.
                  </p>
                </div>
              </div>

              <div className={r.controlRow}>
                {(["juz", "surah", "range"] as const).map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => setInvAddKind(kind)}
                    className={`${r.secondaryBtn} ${
                      invAddKind === kind ? r.secondaryBtnActive : ""
                    }`}
                  >
                    {kind === "juz"
                      ? "Full Juz / Parah"
                      : kind === "surah"
                        ? "Complete Surah"
                        : "Partial Surah Range"}
                  </button>
                ))}
              </div>

              <div className={r.controlRow}>
                {invAddKind === "juz" ? (
                  <select
                    aria-label="Choose Juz / Parah to declare memorised"
                    value={invJuz}
                    onChange={(e) => setInvJuz(Number(e.target.value))}
                    className={r.selectInput}
                  >
                    {JUZ_SUMMARY_RANGES.map(([, title], idx) => (
                      <option key={idx + 1} value={idx + 1}>
                        Juz / Parah {idx + 1} · {title}
                      </option>
                    ))}
                  </select>
                ) : (
                  <>
                    <select
                      aria-label="Choose Surah to declare memorised"
                      value={invChapterId}
                      onChange={(e) => setInvChapterId(Number(e.target.value))}
                      className={r.selectInput}
                    >
                      {QURAN_SURAH_META.map((surah) => (
                        <option key={surah.id} value={surah.id}>
                          {surah.id}. {surah.nameSimple} ({surah.versesCount} ayahs)
                        </option>
                      ))}
                    </select>
                    {invAddKind === "range" ? (
                      <>
                        <label className={r.mutedCopy}>
                          From{" "}
                          <input
                            type="number"
                            min={1}
                            max={QURAN_SURAH_META[invChapterId - 1]?.versesCount ?? 286}
                            value={invStartVerse}
                            onChange={(e) => setInvStartVerse(Number(e.target.value) || 1)}
                            className={r.numInput}
                          />
                        </label>
                        <label className={r.mutedCopy}>
                          To{" "}
                          <input
                            type="number"
                            min={1}
                            max={QURAN_SURAH_META[invChapterId - 1]?.versesCount ?? 286}
                            value={invEndVerse}
                            onChange={(e) => setInvEndVerse(Number(e.target.value) || 1)}
                            className={r.numInput}
                          />
                        </label>
                      </>
                    ) : null}
                  </>
                )}

                <button type="button" onClick={handleAddPortion} className={r.primaryBtn}>
                  <Plus size={16} />
                  <span>Add to Inventory</span>
                </button>
              </div>

              {inventory.portions.length === 0 ? (
                <p className={r.mutedCopy}>
                  No portions added yet. Add a Juz / Parah or Surah above to feed your daily
                  long-term review queue.
                </p>
              ) : (
                <div className={r.inventoryList}>
                  {inventory.portions.map((portion) => (
                    <div key={portion.id} className={r.inventoryRow}>
                      <div>
                        <strong style={{ color: "var(--text-primary)", fontSize: "0.92rem" }}>
                          {portion.label}
                        </strong>
                        <div className={r.metricHint}>Saved in Already Memorised</div>
                      </div>
                      <div className={r.controlRow}>
                        <button
                          type="button"
                          onClick={() =>
                            startRevisionSession(
                              "manzil",
                              portion.chapterId ?? undefined,
                            )
                          }
                          className={r.secondaryBtn}
                        >
                          <span>Revise</span>
                          <ArrowRight size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const sel = buildContinuousPortionSelection({
                              kind: portion.kind === "juz" ? "juz" : "surah",
                              chapterId: portion.chapterId,
                              startVerse: portion.startVerse,
                              endVerse: portion.endVerse,
                              juzNumber: portion.juzNumber,
                            });
                            startContinuousSession(sel, "blindfold");
                          }}
                          className={r.secondaryBtn}
                        >
                          <span>Continuous Pass</span>
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove ${portion.label}`}
                          onClick={() => {
                            onUpdateInventory(removeDeclaredPortion(inventory, portion.id));
                            onNotice("Removed portion from inventory.", "success");
                          }}
                          className={r.secondaryBtn}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          ) : (
            /* Selected Revision Queue Launch Card */
            <section className={r.panel} aria-label="Start revision session">
              {activeTab === "custom" ? (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  <div className={r.controlRow}>
                    <QuranPortionPicker
                      portion={
                        customKind === "juz"
                          ? buildPortionFromJuz(customJuz, customChapterId)
                          : buildPortionFromSurah(customChapterId, customStartVerse, customEndVerse)
                      }
                      allowRange
                      onChange={(next) => {
                        setCustomKind(next.kind);
                        setCustomChapterId(next.chapterId);
                        setCustomStartVerse(next.startVerse);
                        setCustomEndVerse(next.endVerse);
                        if (next.juzNumber) setCustomJuz(next.juzNumber);
                        onSelectPortion?.(next);
                      }}
                      triggerAriaLabel="Choose Surah, Juz / Parah, or ayah range for revision"
                    />
                    <button
                      type="button"
                      onClick={() => handleApplyRandomPlan(false)}
                      className={r.secondaryBtn}
                    >
                      <Shuffle size={15} />
                      <span>Random Plan</span>
                    </button>
                  </div>
                </div>
              ) : null}

              {surahGroups.length > 0 ? (
                <>
                  <div className={r.panelHeader}>
                    <span className={r.mutedCopy}>
                      <strong>{allQueueTargets.length}</strong> ayah
                      {allQueueTargets.length === 1 ? "" : "s"} across{" "}
                      <strong>{surahGroups.length}</strong> Surah
                      {surahGroups.length === 1 ? "" : "s"}
                    </span>

                    <div className={r.controlRow}>
                      {activeTab === "custom" ? (
                        <button
                          type="button"
                          onClick={() =>
                            startContinuousSession(
                              buildContinuousPortionSelection(
                                customKind === "surah"
                                  ? {
                                      kind: "surah",
                                      chapterId: customChapterId,
                                      startVerse: customStartVerse,
                                      endVerse: customEndVerse,
                                    }
                                  : { kind: "juz", juzNumber: customJuz },
                              ),
                              "visible",
                            )
                          }
                          className={r.secondaryBtn}
                        >
                          <BookOpen size={15} />
                          <span>Continuous Pass</span>
                        </button>
                      ) : activeTab === "manzil" && previewQueue ? (
                        <button
                          type="button"
                          onClick={() =>
                            startContinuousSession(
                              buildContinuousPortionSelection({
                                kind: "surah",
                                chapterId: previewQueue.primaryChapterId,
                                startVerse: 1,
                                endVerse:
                                  QURAN_SURAH_META[previewQueue.primaryChapterId - 1]?.versesCount ??
                                  30,
                              }),
                              "blindfold",
                            )
                          }
                          className={r.secondaryBtn}
                        >
                          <BookOpen size={15} />
                          <span>Continuous Pass</span>
                        </button>
                      ) : null}
                      <button
                        type="button"
                        disabled={startingShuffle}
                        onClick={() => void handleStartShuffledTest(allQueueTargets)}
                        className={r.primaryBtn}
                      >
                        <Shuffle size={15} />
                        <span>{startingShuffle ? "Preparing…" : "Quick Review Test"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          startRevisionSession(
                            activeTab,
                            allQueueTargets[0]!.chapterId,
                            allQueueTargets,
                          )
                        }
                        className={r.secondaryBtn}
                      >
                        <RotateCcw size={15} />
                        <span>Start Revision</span>
                      </button>
                    </div>
                  </div>

                  {/* Surah-Grouped Revision List (1 entry per Surah; tap Surah to inspect its ayahs) */}
                  <div className={r.inventoryList} aria-label="Queued revision Surahs">
                    {surahGroups.map((group) => {
                      const isExpanded = Boolean(expandedSurahs[group.chapterId]);
                      return (
                        <div
                          key={group.chapterId}
                          style={{
                            borderRadius: 12,
                            border: "1px solid var(--border-subtle)",
                            background: "var(--bg-soft)",
                            overflow: "hidden",
                          }}
                        >
                          <div
                            className={r.inventoryRow}
                            style={{ border: "none", background: "transparent" }}
                          >
                            <button
                              type="button"
                              aria-expanded={isExpanded}
                              onClick={() =>
                                setExpandedSurahs((prev) => ({
                                  ...prev,
                                  [group.chapterId]: !prev[group.chapterId],
                                }))
                              }
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 10,
                                background: "transparent",
                                border: "none",
                                padding: 0,
                                textAlign: "left",
                                cursor: "pointer",
                                color: "inherit",
                                flex: "1 1 200px",
                              }}
                            >
                              {isExpanded ? (
                                <ChevronDown size={16} style={{ color: "var(--text-muted)", flexShrink: 0 }} />
                              ) : (
                                <ChevronRight size={16} style={{ color: "var(--text-muted)", flexShrink: 0 }} />
                              )}
                              <div>
                                <strong style={{ color: "var(--text-primary)", fontSize: "0.95rem" }}>
                                  {group.chapterId}. {group.surahName}
                                </strong>
                                <div className={r.metricHint}>
                                  {group.targets.length} ayah{group.targets.length === 1 ? "" : "s"} ·{" "}
                                  Ayahs {group.rangeSummary}
                                </div>
                              </div>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                startRevisionSession(activeTab, group.chapterId, group.targets)
                              }
                              className={r.secondaryBtn}
                            >
                              <span>Revise</span>
                              <ArrowRight size={14} />
                            </button>
                          </div>

                          {isExpanded ? (
                            <div
                              style={{
                                borderTop: "1px solid var(--border-subtle)",
                                padding: "8px 14px 12px",
                                display: "flex",
                                flexDirection: "column",
                                gap: 6,
                              }}
                            >
                              {group.targets.map((target) => {
                                const rev = reviews[target.verseKey];
                                return (
                                  <div
                                    key={target.verseKey}
                                    style={{
                                      display: "flex",
                                      alignItems: "center",
                                      justifyContent: "space-between",
                                      gap: 10,
                                      padding: "6px 8px",
                                      borderRadius: 8,
                                      background: "var(--bg-surface)",
                                    }}
                                  >
                                    <div>
                                      <strong style={{ color: "var(--text-primary)", fontSize: "0.86rem" }}>
                                        Ayah {target.verseKey}
                                      </strong>
                                      <div className={r.metricHint}>
                                        {rev
                                          ? `${rev.masteryPercent}% · Next: ${formatReviewDueDate(rev.dueAt, rev.intervalDays)}`
                                          : target.dueLabel}
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        startRevisionSession(
                                          activeTab,
                                          group.chapterId,
                                          group.targets,
                                          target.verseKey,
                                        )
                                      }
                                      className={r.secondaryBtn}
                                      style={{ minHeight: 34, padding: "0 12px", fontSize: "0.8rem" }}
                                    >
                                      <span>Revise</span>
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : (
                <div className={r.controlRow}>
                  <span className={r.mutedCopy}>
                    {activeTab === "manzil"
                      ? "No long-term items yet. Add a Juz / Parah or Surah under Already Memorised."
                      : activeTab === "mistake-recovery"
                        ? "No Practice mistakes queued right now."
                        : "Nothing waiting in this view right now."}
                  </span>
                  {activeTab === "manzil" ? (
                    <button
                      type="button"
                      onClick={() => setActiveTab("inventory")}
                      className={r.secondaryBtn}
                    >
                      <Layers size={15} />
                      <span>Add Memorised Quran</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onOpenHifzStudio(activeChapterId || 1, 1)}
                      className={r.secondaryBtn}
                    >
                      <BookOpen size={15} />
                      <span>Open Memorise</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleApplyRandomPlan(true)}
                    className={r.primaryBtn}
                  >
                    <Shuffle size={15} />
                    <span>Random Revision</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("custom")}
                    className={r.secondaryBtn}
                  >
                    <Headphones size={15} />
                    <span>Pick Custom Range</span>
                  </button>
                </div>
              )}

              {(activeTab === "manzil" || activeTab === "custom") && portionLogs.length > 0 ? (
                <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid var(--border-subtle)" }}>
                  {recommendedPortions[0] ? (
                    <div
                      className={r.inventoryRow}
                      style={{ marginBottom: 10, borderColor: "var(--accent)" }}
                    >
                      <div>
                        <span className={r.eyebrow}>Recommended Follow-up Portion</span>
                        <div>
                          <strong style={{ color: "var(--text-primary)", fontSize: "0.9rem" }}>
                            {recommendedPortions[0].portionLabel}
                          </strong>
                        </div>
                        <div className={r.metricHint}>
                          Prior pass rated {getReviewChoiceLabel(recommendedPortions[0].selfAssessment)} · Next pass:{" "}
                          {formatReviewDueDate(
                            recommendedPortions[0].recommendedNextReviewAt,
                            recommendedPortions[0].recommendedDays,
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const entry = recommendedPortions[0]!;
                          startContinuousSession(
                            buildContinuousPortionSelection(
                              entry.juzNumber
                                ? {
                                    kind: "juz",
                                    juzNumber: entry.juzNumber,
                                    chapterId: entry.chapterId,
                                  }
                                : {
                                    kind: "surah",
                                    chapterId: entry.chapterId,
                                    startVerse: entry.startVerse,
                                    endVerse: entry.endVerse,
                                  },
                            ),
                            entry.recallMode,
                          );
                        }}
                        className={r.primaryBtn}
                      >
                        <RotateCcw size={14} />
                        <span>Start Recommended Pass</span>
                      </button>
                    </div>
                  ) : null}
                  <span className={r.eyebrow}>Recent Portion Assessments</span>
                  <div className={r.inventoryList} style={{ marginTop: 8 }}>
                    {portionLogs.slice(0, 4).map((entry) => (
                      <div key={entry.id} className={r.inventoryRow}>
                        <div>
                          <strong style={{ color: "var(--text-primary)", fontSize: "0.88rem" }}>
                            {entry.portionLabel}
                          </strong>
                          <div className={r.metricHint}>
                            Rated {getReviewChoiceLabel(entry.selfAssessment)} · Next pass:{" "}
                            {formatReviewDueDate(entry.recommendedNextReviewAt, entry.recommendedDays)}
                            {entry.mistakeVerseKeys.length > 0
                              ? ` · ${entry.mistakeVerseKeys.length} slip${entry.mistakeVerseKeys.length === 1 ? "" : "s"} flagged`
                              : ""}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            startContinuousSession(
                              buildContinuousPortionSelection(
                                entry.juzNumber
                                  ? {
                                      kind: "juz",
                                      juzNumber: entry.juzNumber,
                                      chapterId: entry.chapterId,
                                    }
                                  : {
                                      kind: "surah",
                                      chapterId: entry.chapterId,
                                      startVerse: entry.startVerse,
                                      endVerse: entry.endVerse,
                                    },
                              ),
                              entry.recallMode,
                            )
                          }
                          className={r.secondaryBtn}
                        >
                          <span>Revisit Portion</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </section>
          )}
        </>
      )}
    </div>
  );
}

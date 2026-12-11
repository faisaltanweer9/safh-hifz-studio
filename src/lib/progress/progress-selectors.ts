import {
  computeQuranAnalytics,
  QURAN_TOTAL_AYAHS,
  type QuranHifzAnalytics,
} from "@/lib/hifz-analytics";
import type { VerseReviewRecord } from "@/lib/hifz-engine";
import {
  getExamAccuracySummary,
  type ExerciseAttemptRecord,
  type ExerciseType,
} from "@/lib/hifz-exam";
import {
  selectActivityStreak,
  selectDailyCompletionHistory,
  selectRemainingFreezes,
  selectTodayTree,
} from "@/lib/oasis/selectors";
import type { OasisStateV3 } from "@/lib/oasis/types";
import {
  countSelfReportedAyahs,
  type MemorisationInventoryState,
} from "@/lib/progress/memorisation-inventory";

export interface QuranCoverageTiers {
  notStarted: number;
  studied: number;
  independentlyRecalled: number;
  retained: number;
  dueForRevision: number;
  totalAyahs: number;
}

export interface ExercisePerformanceRow {
  exerciseType: ExerciseType;
  label: string;
  attemptsCount: number;
  correctCount: number;
  incorrectCount: number;
  assistedCount: number;
  uncertainCount: number;
  skippedCount: number;
  accuracyDisplay: string;
  isSpeechExperimental: boolean;
}

export interface PersonalProgressSnapshot {
  overview: {
    uniqueAyahsStudied: number;
    ayahsRetained: number;
    selfReportedAyahs: number;
    declaredPortionsCount: number;
    reviewsDue: number;
    currentActivityStreak: number;
    longestActivityStreak: number;
    remainingFreezes: number;
    recordedListeningLabel: string;
  };
  coverage: QuranCoverageTiers;
  quranAnalytics: QuranHifzAnalytics;
  memoryLab: {
    overallAccuracyDisplay: string;
    overallCaption: string;
    byExercise: ExercisePerformanceRow[];
    hasAnyAttempts: boolean;
  };
  listening: {
    totalMinutesLabel: string;
    totalSeconds: number;
    completedAyahs: number;
    twoMinuteBlocks: number;
  };
  oasisHistory: {
    completedTrees: number;
    legacyTrees: number;
    todayDrops: number;
    todayStage: number;
    frozenDaysCount: number;
  };
}

const EXERCISE_METADATA: Array<{ type: ExerciseType; label: string; isSpeech?: boolean }> = [
  { type: "verse-builder", label: "Sequence / Verse Builder" },
  { type: "continue-ayah", label: "Next Ayah Spotter" },
  { type: "listen-select", label: "Listening Recognition" },
  { type: "mutashabihat", label: "Mutashabihat Guard" },
  { type: "missing-words", label: "Missing Words" },
  { type: "identify-surah", label: "Identify Surah" },
  { type: "recite-memory", label: "Recite from Memory", isSpeech: true },
];

/**
 * Validated retention requires SM-2 masteryPercent >= 80 AND >= 2 spaced repetitions
 * (or >= 3 day interval), never treating reading/listening/MCQ alone as retained.
 */
export function classifyQuranCoverageTiers(
  reviews: Record<string, VerseReviewRecord>,
  nowMs = Date.now(),
): QuranCoverageTiers {
  let retained = 0;
  let independentlyRecalled = 0;
  let studied = 0;
  let dueForRevision = 0;

  const seenKeys = new Set<string>();
  for (const rec of Object.values(reviews)) {
    if (!rec.verseKey || seenKeys.has(rec.verseKey)) continue;
    seenKeys.add(rec.verseKey);

    const isDue = new Date(rec.dueAt).getTime() <= nowMs;
    if (isDue) dueForRevision += 1;

    if (rec.masteryPercent >= 80 && (rec.repetitions >= 2 || rec.intervalDays >= 3)) {
      retained += 1;
    } else if ((rec.independentCount ?? 0) > 0 || rec.lastPracticeType === "independent-recall") {
      independentlyRecalled += 1;
    } else {
      studied += 1;
    }
  }

  const touchedTotal = retained + independentlyRecalled + studied;
  return {
    notStarted: Math.max(0, QURAN_TOTAL_AYAHS - touchedTotal),
    studied,
    independentlyRecalled,
    retained,
    dueForRevision,
    totalAyahs: QURAN_TOTAL_AYAHS,
  };
}

export function buildMemoryLabPerformance(attempts: ExerciseAttemptRecord[]): {
  overallAccuracyDisplay: string;
  overallCaption: string;
  byExercise: ExercisePerformanceRow[];
  hasAnyAttempts: boolean;
} {
  const firstAttempts = attempts.filter((a) => a.isFirstAttempt);
  const totalCorrect = firstAttempts.filter((a) => a.outcome === "correct").length;
  const totalEligible = firstAttempts.filter(
    (a) => a.outcome === "correct" || a.outcome === "incorrect",
  ).length;
  const overall = getExamAccuracySummary(totalCorrect, totalEligible);

  const byExercise: ExercisePerformanceRow[] = EXERCISE_METADATA.map((meta) => {
    const rows = attempts.filter((a) => a.exerciseType === meta.type);
    const correctCount = rows.filter((a) => a.outcome === "correct").length;
    const incorrectCount = rows.filter((a) => a.outcome === "incorrect").length;
    const uncertainCount = rows.filter((a) => a.outcome === "uncertain").length;
    const skippedCount = rows.filter((a) => a.outcome === "skipped").length;
    const assistedCount = rows.filter(
      (a) => a.hintsUsed > 0 || a.revealedBeforeAnswer || a.audioAssisted,
    ).length;

    const eligibleDenominator = correctCount + incorrectCount;
    const accuracyDisplay =
      eligibleDenominator > 0
        ? `${Math.round((correctCount / eligibleDenominator) * 100)}%`
        : "No attempts yet";

    return {
      exerciseType: meta.type,
      label: meta.label,
      attemptsCount: rows.length,
      correctCount,
      incorrectCount,
      assistedCount,
      uncertainCount,
      skippedCount,
      accuracyDisplay,
      isSpeechExperimental: Boolean(meta.isSpeech),
    };
  });

  return {
    overallAccuracyDisplay: overall.hasAttempts ? overall.displayValue : "No attempts yet",
    overallCaption: overall.caption,
    byExercise,
    hasAnyAttempts: attempts.length > 0,
  };
}

export function selectPersonalProgressSnapshot(input: {
  reviews: Record<string, VerseReviewRecord>;
  activityLog: Record<string, number>;
  oasisState: OasisStateV3;
  attempts: ExerciseAttemptRecord[];
  inventory?: MemorisationInventoryState;
  nowMs?: number;
}): PersonalProgressSnapshot {
  const nowMs = input.nowMs ?? Date.now();
  const quranAnalytics = computeQuranAnalytics(
    input.reviews,
    input.activityLog,
    0, // Never fabricate active days from streak counters
    nowMs,
  );
  const coverage = classifyQuranCoverageTiers(input.reviews, nowMs);
  const streak = selectActivityStreak(input.oasisState);
  const freezes = selectRemainingFreezes(input.oasisState);
  const todayTree = selectTodayTree(input.oasisState);
  const completionHistory = selectDailyCompletionHistory(input.oasisState);
  const memoryLab = buildMemoryLabPerformance(input.attempts);

  const totalListenSecs = input.oasisState.listeningTotals.totalSecondsListened;
  const recordedListeningLabel =
    totalListenSecs <= 0
      ? "—"
      : totalListenSecs < 60
        ? `${Math.round(totalListenSecs)}s`
        : `${Math.round(totalListenSecs / 60)} min`;

  const selfReportedAyahs = input.inventory ? countSelfReportedAyahs(input.inventory) : 0;
  const declaredPortionsCount = input.inventory ? input.inventory.portions.length : 0;

  return {
    overview: {
      uniqueAyahsStudied:
        coverage.studied + coverage.independentlyRecalled + coverage.retained,
      ayahsRetained: coverage.retained,
      selfReportedAyahs,
      declaredPortionsCount,
      reviewsDue: coverage.dueForRevision,
      currentActivityStreak: streak.current,
      longestActivityStreak: streak.longest,
      remainingFreezes: freezes.remaining,
      recordedListeningLabel,
    },
    coverage,
    quranAnalytics,
    memoryLab,
    listening: {
      totalMinutesLabel: recordedListeningLabel,
      totalSeconds: Math.round(totalListenSecs),
      completedAyahs: input.oasisState.listeningTotals.completedAyahs,
      twoMinuteBlocks: input.oasisState.listeningTotals.twoMinuteBlocks,
    },
    oasisHistory: {
      completedTrees: completionHistory.totalCompletedTrees,
      legacyTrees: completionHistory.legacyTreesCount,
      todayDrops: todayTree.drops,
      todayStage: todayTree.stage,
      frozenDaysCount: freezes.usedDates.length,
    },
  };
}

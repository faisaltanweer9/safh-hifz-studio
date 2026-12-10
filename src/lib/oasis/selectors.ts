import { buildHistoricalForestSlots, buildSingleTodayTreeSlot, getGrowthMetrics, getSpeciesById } from "./catalog";
import { getHistoricalCompletedTrees } from "./daily-engine";
import { OASIS_DAILY_TARGET_DROPS } from "./reward-policy";
import type {
  OasisActivityLedgerEntry,
  OasisCompletedTreeRecord,
  OasisContributions,
  OasisStateV3,
} from "./types";

export function selectTodayTree(state: OasisStateV3) {
  const { today } = state;
  const metrics = getGrowthMetrics(today.drops);
  return {
    date: today.date,
    species: getSpeciesById(today.speciesId),
    stage: metrics.currentStage,
    stageName: metrics.currentStageInfo.nameEn,
    drops: today.drops,
    dropsTarget: OASIS_DAILY_TARGET_DROPS,
    dropsRemaining: metrics.dropsRemainingForTree,
    completed: today.completed,
    customName: today.customName,
    privateIntention: today.privateIntention,
    slot: buildSingleTodayTreeSlot(today),
  };
}

export function selectTodayActivity(state: OasisStateV3): {
  date: string;
  entries: OasisActivityLedgerEntry[];
  distinctAyahsStudiedCount: number;
  listeningSecondsToday: number;
  dhikrTapsToday: number;
  hadActiveActivityToday: boolean;
} {
  const entries = state.activityLedger.filter(
    (entry) => entry.localDate === state.today.date,
  );
  return {
    date: state.today.date,
    entries,
    distinctAyahsStudiedCount: state.today.distinctAyahsStudiedToday.length,
    listeningSecondsToday: Math.round(state.today.listeningSecondsToday),
    dhikrTapsToday: state.dhikr.todayDate === state.today.date ? state.dhikr.todayCount : 0,
    hadActiveActivityToday: state.activityStreak.lastActiveDate === state.today.date,
  };
}

export function selectActivityStreak(state: OasisStateV3) {
  return {
    current: state.activityStreak.current,
    longest: state.activityStreak.longest,
    lastActiveDate: state.activityStreak.lastActiveDate,
    frozenDates: state.activityStreak.freezesUsedDates,
    isActiveToday: state.activityStreak.lastActiveDate === state.today.date,
  };
}

export function selectRemainingFreezes(state: OasisStateV3) {
  return {
    remaining: state.activityStreak.freezesRemaining,
    usedDates: state.activityStreak.freezesUsedDates,
  };
}

export function selectHistoricalForest(state: OasisStateV3): {
  trees: OasisCompletedTreeRecord[];
  slots: ReturnType<typeof buildHistoricalForestSlots>;
  totalHistoricalTrees: number;
} {
  const trees = getHistoricalCompletedTrees(state);
  return {
    trees,
    slots: buildHistoricalForestSlots(trees),
    totalHistoricalTrees: trees.length,
  };
}

export function selectActivityContributionBreakdown(
  state: OasisStateV3,
): OasisContributions {
  return state.today.contributions;
}

export function selectDailyCompletionHistory(state: OasisStateV3): {
  completedDates: string[];
  frozenDates: string[];
  totalCompletedTrees: number;
  legacyTreesCount: number;
} {
  const completedDates = state.completedTrees
    .map((t) => t.completionDate)
    .filter((d): d is string => Boolean(d));
  return {
    completedDates,
    frozenDates: state.activityStreak.freezesUsedDates,
    totalCompletedTrees: state.completedTrees.length,
    legacyTreesCount: state.completedTrees.filter((t) => t.isLegacy).length,
  };
}

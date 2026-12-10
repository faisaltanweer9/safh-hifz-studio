import { getLocalDateKey } from "@/lib/hifz-analytics";
import {
  emptyContributions,
  getTreeSpeciesForSlot,
  hashStringSeed,
} from "./catalog";
import { migrateLegacyOasisToV2 } from "./migration";
import {
  buildDhikrCycleEventId,
  getPolicyDropsForEvent,
  isEligibleRewardEvent,
  OASIS_DAILY_TARGET_DROPS,
  OASIS_DHIKR_REPS_PER_DROP,
  OASIS_POLICY_VERSION,
  type RewardEventInput,
} from "./reward-policy";
import type {
  OasisCompletedTreeRecord,
  OasisStateV2,
  OasisTreeStreakState,
} from "./types";

export const OASIS_STATE_V2_KEY = "safh_oasis_state_v2";
export const LEGACY_DROPS_KEY = "safh_oasis_drops_v1";
export const LEGACY_TASBIH_KEY = "safh_oasis_tasbih_v1";
const BROADCAST_CHANNEL_NAME = "safh_oasis_sync";

function getYesterdayKey(now: Date): string {
  const prev = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  return getLocalDateKey(prev);
}

/** Ensures yesterday's completed tree exists exactly once in permanent records. */
function appendCompletedTreeUnique(
  trees: OasisCompletedTreeRecord[],
  record: OasisCompletedTreeRecord,
): OasisCompletedTreeRecord[] {
  if (trees.some((t) => t.treeId === record.treeId)) {
    return trees;
  }
  return [...trees, record];
}

/** Computes visible streak safely without mutating historical records on read. */
export function resolveEffectiveTreeStreak(
  streak: OasisTreeStreakState,
  now = new Date(),
): OasisTreeStreakState {
  const todayKey = getLocalDateKey(now);
  const yesterdayKey = getYesterdayKey(now);
  if (
    streak.lastCompletedDate === todayKey ||
    streak.lastCompletedDate === yesterdayKey
  ) {
    return streak;
  }
  if (streak.current === 0) return streak;
  return {
    ...streak,
    current: 0,
  };
}

export function createFreshDailyState(now = new Date()): OasisStateV2 {
  return migrateLegacyOasisToV2({
    legacyDrops: 0,
    legacyTasbihTaps: 0,
    now,
  });
}

/**
 * Rolls state across local midnight boundaries or later sessions cleanly.
 * Never invents trees for incomplete previous days and never duplicates completed trees.
 */
export function rolloverIfNewDay(
  state: OasisStateV2,
  now = new Date(),
): OasisStateV2 {
  const todayKey = getLocalDateKey(now);
  const yesterdayKey = getYesterdayKey(now);

  // Guard against backward clock/timezone shift so completed today tree isn't erased/duplicated
  if (todayKey <= state.today.date) {
    const effectiveStreak = resolveEffectiveTreeStreak(state.treeStreak, now);
    if (effectiveStreak.current !== state.treeStreak.current) {
      return {
        ...state,
        treeStreak: effectiveStreak,
        updatedAt: now.toISOString(),
      };
    }
    return state;
  }

  let nextCompletedTrees = state.completedTrees;
  if (state.today.completed) {
    const prevTreeId = state.today.completedTreeId ?? `daily:${state.today.date}`;
    const existingIdx = nextCompletedTrees.findIndex((t) => t.treeId === prevTreeId);
    if (existingIdx < 0) {
      nextCompletedTrees = appendCompletedTreeUnique(nextCompletedTrees, {
        treeId: prevTreeId,
        completionDate: state.today.date,
        isLegacy: false,
        speciesId: state.today.speciesId,
        slotIndex: nextCompletedTrees.length,
        variationSeed: state.today.variationSeed,
        contributingSummary: { ...state.today.contributions },
        dhikrCyclesContributed: state.today.contributions.dhikr,
        policyVersion: OASIS_POLICY_VERSION,
      });
    }
  }

  const nextSpecies = getTreeSpeciesForSlot(nextCompletedTrees.length);
  const effectiveStreak = resolveEffectiveTreeStreak(state.treeStreak, now);
  const resetStreak =
    state.today.date === yesterdayKey && effectiveStreak.lastCompletedDate === yesterdayKey
      ? effectiveStreak
      : { ...effectiveStreak, current: 0 };

  return {
    ...state,
    today: {
      date: todayKey,
      speciesId: nextSpecies.id,
      variationSeed: hashStringSeed(`daily:${todayKey}`),
      drops: 0,
      completed: false,
      completedTreeId: null,
      excessDropsAfterComplete: 0,
      contributions: emptyContributions(),
    },
    completedTrees: nextCompletedTrees,
    treeStreak: resetStreak,
    dhikr: {
      ...state.dhikr,
      todayCount: 0,
      todayDate: todayKey,
      undoAvailable: false,
    },
    updatedAt: now.toISOString(),
  };
}

function pruneProcessedEvents(events: Record<string, string>): Record<string, string> {
  const entries = Object.entries(events);
  if (entries.length <= 450) return events;
  return Object.fromEntries(entries.slice(entries.length - 400));
}

export interface RewardApplicationResult {
  state: OasisStateV2;
  awardedDrops: number;
  recordedExcess: number;
  completedNow: boolean;
  duplicate: boolean;
  ineligible: boolean;
}

/**
 * Processes any eligible activity event idempotently under the daily 10-drop / 1-tree policy.
 * Always keeps Dhikr separate from Quran learningTotals and Hifz statistics.
 */
export function applyRewardEvent(
  inputState: OasisStateV2,
  event: RewardEventInput,
  now = new Date(),
): RewardApplicationResult {
  const state = rolloverIfNewDay(inputState, now);

  if (!isEligibleRewardEvent(event)) {
    return {
      state,
      awardedDrops: 0,
      recordedExcess: 0,
      completedNow: false,
      duplicate: false,
      ineligible: true,
    };
  }

  if (state.processedEventIds[event.eventId]) {
    return {
      state,
      awardedDrops: 0,
      recordedExcess: 0,
      completedNow: false,
      duplicate: true,
      ineligible: false,
    };
  }

  const rawDrops = getPolicyDropsForEvent(event);
  const todayKey = state.today.date;
  const yesterdayKey = getYesterdayKey(now);

  const nextProcessed = pruneProcessedEvents({
    ...state.processedEventIds,
    [event.eventId]: now.toISOString(),
  });

  // Track authentic Quran learning totals separately from Dhikr
  const nextLearningTotals = { ...state.learningTotals };
  if (event.category === "hifz") nextLearningTotals.hifzSessions += 1;
  else if (event.category === "revision") nextLearningTotals.revisionSessions += 1;
  else if (event.category === "exam") nextLearningTotals.examSessions += 1;
  else if (event.category === "khatam") nextLearningTotals.khatamJuzCompleted += 1;

  const remainingCapacity = state.today.completed
    ? 0
    : Math.max(0, OASIS_DAILY_TARGET_DROPS - state.today.drops);
  const appliedDrops = Math.min(rawDrops, remainingCapacity);
  const excessDrops = Math.max(0, rawDrops - appliedDrops);
  const nextDrops = state.today.drops + appliedDrops;

  const nextContributions = { ...state.today.contributions };
  nextContributions[event.category] += appliedDrops;

  let nextCompleted = state.today.completed;
  let nextCompletedTreeId = state.today.completedTreeId;
  let nextCompletedTrees = state.completedTrees;
  let nextStreak = state.treeStreak;
  let completedNow = false;

  if (!state.today.completed && nextDrops >= OASIS_DAILY_TARGET_DROPS) {
    completedNow = true;
    nextCompleted = true;
    const treeId = `daily:${todayKey}`;
    nextCompletedTreeId = treeId;

    const alreadyRecorded = nextCompletedTrees.some((t) => t.treeId === treeId);
    if (!alreadyRecorded) {
      nextCompletedTrees = appendCompletedTreeUnique(nextCompletedTrees, {
        treeId,
        completionDate: todayKey,
        isLegacy: false,
        speciesId: state.today.speciesId,
        slotIndex: nextCompletedTrees.length,
        variationSeed: state.today.variationSeed,
        contributingSummary: { ...nextContributions },
        dhikrCyclesContributed: nextContributions.dhikr,
        policyVersion: OASIS_POLICY_VERSION,
      });
    }

    if (state.treeStreak.lastCompletedDate !== todayKey) {
      const nextCurr =
        state.treeStreak.lastCompletedDate === yesterdayKey
          ? state.treeStreak.current + 1
          : 1;
      nextStreak = {
        current: nextCurr,
        longest: Math.max(state.treeStreak.longest, nextCurr),
        lastCompletedDate: todayKey,
      };
    }
  }

  return {
    state: {
      ...state,
      today: {
        ...state.today,
        drops: Math.min(OASIS_DAILY_TARGET_DROPS, nextDrops),
        completed: nextCompleted,
        completedTreeId: nextCompletedTreeId,
        excessDropsAfterComplete: state.today.excessDropsAfterComplete + excessDrops,
        contributions: nextContributions,
      },
      completedTrees: nextCompletedTrees,
      processedEventIds: nextProcessed,
      treeStreak: nextStreak,
      learningTotals: nextLearningTotals,
      updatedAt: now.toISOString(),
    },
    awardedDrops: appliedDrops,
    recordedExcess: excessDrops,
    completedNow,
    duplicate: false,
    ineligible: false,
  };
}

/**
 * Records 1 authentic Dhikr repetition. Every newly reached 33rd cycle awards +1 daily
 * tree drop idempotently (even post-10 it records excess calmly without minting a 2nd tree).
 */
export function recordDhikrRepetition(
  inputState: OasisStateV2,
  phraseId: string,
  now = new Date(),
): RewardApplicationResult & { reachedCycle: boolean } {
  let state = rolloverIfNewDay(inputState, now);
  const todayKey = state.today.date;

  const nextTotalReps = state.dhikr.totalRepetitions + 1;
  const rawCycleBucket = Math.floor(nextTotalReps / OASIS_DHIKR_REPS_PER_DROP);
  const nextCycleTaps = nextTotalReps % OASIS_DHIKR_REPS_PER_DROP;
  const nextTodayCount =
    (state.dhikr.todayDate === todayKey ? state.dhikr.todayCount : 0) + 1;

  const existingHistIdx = state.dhikr.history.findIndex(
    (h) => h.date === todayKey && h.phraseId === phraseId,
  );
  const nextHistory =
    existingHistIdx >= 0
      ? state.dhikr.history.map((h, i) =>
          i === existingHistIdx
            ? {
                ...h,
                count: h.count + 1,
                cyclesCompleted: Math.floor((h.count + 1) / OASIS_DHIKR_REPS_PER_DROP),
              }
            : h,
        )
      : [
          {
            date: todayKey,
            phraseId,
            count: 1,
            cyclesCompleted: 0,
          },
          ...state.dhikr.history,
        ].slice(0, 90);

  const reachedNewCreditedCycle =
    nextCycleTaps === 0 && rawCycleBucket > state.dhikr.highestCreditedCycle;

  state = {
    ...state,
    dhikr: {
      ...state.dhikr,
      totalRepetitions: nextTotalReps,
      currentCycleTaps: nextCycleTaps,
      selectedPhraseId: phraseId,
      highestCreditedCycle: reachedNewCreditedCycle
        ? rawCycleBucket
        : state.dhikr.highestCreditedCycle,
      todayCount: nextTodayCount,
      todayDate: todayKey,
      history: nextHistory,
      undoAvailable: true,
      lastTapCycleBucket: rawCycleBucket,
    },
    updatedAt: now.toISOString(),
  };

  if (reachedNewCreditedCycle) {
    const res = applyRewardEvent(
      state,
      {
        eventId: buildDhikrCycleEventId(rawCycleBucket),
        category: "dhikr",
        summaryLabel: `33x ${phraseId}`,
        meaningfulUnits: OASIS_DHIKR_REPS_PER_DROP,
      },
      now,
    );
    return {
      ...res,
      reachedCycle: true,
    };
  }

  return {
    state,
    awardedDrops: 0,
    recordedExcess: 0,
    completedNow: false,
    duplicate: false,
    ineligible: false,
    reachedCycle: false,
  };
}

/**
 * 1-step Undo for accidental Dhikr tap.
 * Preserves `highestCreditedCycle` so undoing and re-tapping tap #33 cannot farm an extra drop.
 */
export function undoLastDhikrRepetition(
  inputState: OasisStateV2,
  now = new Date(),
): OasisStateV2 {
  const state = rolloverIfNewDay(inputState, now);
  if (!state.dhikr.undoAvailable || state.dhikr.totalRepetitions <= 0) {
    return state;
  }

  const todayKey = state.today.date;
  const nextTotalReps = Math.max(0, state.dhikr.totalRepetitions - 1);
  const nextCycleTaps = nextTotalReps % OASIS_DHIKR_REPS_PER_DROP;
  const nextTodayCount =
    state.dhikr.todayDate === todayKey
      ? Math.max(0, state.dhikr.todayCount - 1)
      : 0;

  const phraseId = state.dhikr.selectedPhraseId;
  const nextHistory = state.dhikr.history
    .map((h) => {
      if (h.date === todayKey && h.phraseId === phraseId) {
        const nextC = Math.max(0, h.count - 1);
        return {
          ...h,
          count: nextC,
          cyclesCompleted: Math.floor(nextC / OASIS_DHIKR_REPS_PER_DROP),
        };
      }
      return h;
    })
    .filter((h) => h.count > 0);

  return {
    ...state,
    dhikr: {
      ...state.dhikr,
      totalRepetitions: nextTotalReps,
      currentCycleTaps: nextCycleTaps,
      todayCount: nextTodayCount,
      history: nextHistory,
      undoAvailable: false,
    },
    updatedAt: now.toISOString(),
  };
}

/**
 * STRICT HISTORICAL FOREST RULE:
 * Today's tree (whether growing 0..9 or completed 10/10 today) MUST NEVER appear
 * inside My Forest before the next calendar day!
 */
export function getHistoricalCompletedTrees(
  state: OasisStateV2,
): OasisCompletedTreeRecord[] {
  const todayKey = state.today.date;
  return state.completedTrees.filter(
    (tree) => tree.completionDate === null || tree.completionDate < todayKey,
  );
}

/**
 * Merges two snapshots cleanly across tabs:
 * - Newer calendar day wins for `today`, otherwise merges processed events & higher drops up to 10.
 * - Deduplicates `completedTrees` by `treeId`.
 */
export function mergeOasisStates(
  a: OasisStateV2,
  b: OasisStateV2,
): OasisStateV2 {
  const treeMap = new Map<string, OasisCompletedTreeRecord>();
  for (const t of a.completedTrees) treeMap.set(t.treeId, t);
  for (const t of b.completedTrees) {
    if (!treeMap.has(t.treeId)) treeMap.set(t.treeId, t);
  }
  const mergedTrees = Array.from(treeMap.values()).sort(
    (x, y) => x.slotIndex - y.slotIndex,
  );

  const mergedContributions =
    a.today.date === b.today.date
      ? {
          hifz: Math.max(a.today.contributions.hifz, b.today.contributions.hifz),
          revision: Math.max(a.today.contributions.revision, b.today.contributions.revision),
          exam: Math.max(a.today.contributions.exam, b.today.contributions.exam),
          dhikr: Math.max(a.today.contributions.dhikr, b.today.contributions.dhikr),
          khatam: Math.max(a.today.contributions.khatam, b.today.contributions.khatam),
          legacy: Math.max(a.today.contributions.legacy, b.today.contributions.legacy),
        }
      : null;

  const summedMergedDrops = mergedContributions
    ? Math.min(
        OASIS_DAILY_TARGET_DROPS,
        mergedContributions.hifz +
          mergedContributions.revision +
          mergedContributions.exam +
          mergedContributions.dhikr +
          mergedContributions.khatam +
          mergedContributions.legacy,
      )
    : 0;

  const primaryToday =
    a.today.date > b.today.date
      ? a.today
      : b.today.date > a.today.date
        ? b.today
        : {
            ...a.today,
            drops: Math.min(
              OASIS_DAILY_TARGET_DROPS,
              Math.max(a.today.drops, b.today.drops, summedMergedDrops),
            ),
            completed:
              a.today.completed ||
              b.today.completed ||
              summedMergedDrops >= OASIS_DAILY_TARGET_DROPS,
            completedTreeId:
              a.today.completedTreeId ??
              b.today.completedTreeId ??
              (summedMergedDrops >= OASIS_DAILY_TARGET_DROPS ? `daily:${a.today.date}` : null),
            excessDropsAfterComplete: Math.max(
              a.today.excessDropsAfterComplete,
              b.today.excessDropsAfterComplete,
            ),
            contributions: mergedContributions!,
          };

  if (
    a.today.date === b.today.date &&
    primaryToday.completed &&
    primaryToday.completedTreeId &&
    !treeMap.has(primaryToday.completedTreeId)
  ) {
    mergedTrees.push({
      treeId: primaryToday.completedTreeId,
      completionDate: primaryToday.date,
      isLegacy: false,
      speciesId: primaryToday.speciesId,
      slotIndex: mergedTrees.length,
      variationSeed: primaryToday.variationSeed,
      contributingSummary: { ...primaryToday.contributions },
      dhikrCyclesContributed: primaryToday.contributions.dhikr,
      policyVersion: OASIS_POLICY_VERSION,
    });
  }

  const mergedEvents = pruneProcessedEvents({
    ...a.processedEventIds,
    ...b.processedEventIds,
  });

  const newerDhikr = a.dhikr.totalRepetitions >= b.dhikr.totalRepetitions ? a.dhikr : b.dhikr;

  return {
    version: 2,
    today: primaryToday,
    completedTrees: mergedTrees,
    processedEventIds: mergedEvents,
    treeStreak: {
      current: Math.max(a.treeStreak.current, b.treeStreak.current),
      longest: Math.max(a.treeStreak.longest, b.treeStreak.longest),
      lastCompletedDate:
        (a.treeStreak.lastCompletedDate ?? "") >= (b.treeStreak.lastCompletedDate ?? "")
          ? a.treeStreak.lastCompletedDate
          : b.treeStreak.lastCompletedDate,
    },
    dhikr: {
      ...newerDhikr,
      highestCreditedCycle: Math.max(
        a.dhikr.highestCreditedCycle,
        b.dhikr.highestCreditedCycle,
      ),
    },
    learningTotals: {
      hifzSessions: Math.max(a.learningTotals.hifzSessions, b.learningTotals.hifzSessions),
      revisionSessions: Math.max(a.learningTotals.revisionSessions, b.learningTotals.revisionSessions),
      examSessions: Math.max(a.learningTotals.examSessions, b.learningTotals.examSessions),
      khatamJuzCompleted: Math.max(
        a.learningTotals.khatamJuzCompleted,
        b.learningTotals.khatamJuzCompleted,
      ),
    },
    migration: a.migration ?? b.migration,
    updatedAt: a.updatedAt >= b.updatedAt ? a.updatedAt : b.updatedAt,
  };
}

/** Loads v2 state or performs non-destructive v1 -> v2 migration once on client. */
export function loadOrMigrateOasisState(now = new Date()): OasisStateV2 {
  if (typeof window === "undefined") {
    return createFreshDailyState(now);
  }
  try {
    const rawV2 = window.localStorage.getItem(OASIS_STATE_V2_KEY);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as OasisStateV2;
      if (parsed && parsed.version === 2 && parsed.today?.date) {
        const rolled = rolloverIfNewDay(parsed, now);
        if (rolled !== parsed) {
          window.localStorage.setItem(OASIS_STATE_V2_KEY, JSON.stringify(rolled));
        }
        return rolled;
      }
    }

    const legacyDropsRaw = window.localStorage.getItem(LEGACY_DROPS_KEY);
    const legacyTasbihRaw = window.localStorage.getItem(LEGACY_TASBIH_KEY);
    const legacyDrops = legacyDropsRaw ? Number(legacyDropsRaw) : 0;
    const legacyTasbihTaps = legacyTasbihRaw ? Number(legacyTasbihRaw) : 0;

    const migrated = migrateLegacyOasisToV2({
      legacyDrops,
      legacyTasbihTaps,
      now,
    });
    window.localStorage.setItem(OASIS_STATE_V2_KEY, JSON.stringify(migrated));
    return migrated;
  } catch {
    return createFreshDailyState(now);
  }
}

export function broadcastOasisState(state: OasisStateV2) {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return;
  try {
    const ch = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
    ch.postMessage(state);
    ch.close();
  } catch {
    // Ignore unsupported BroadcastChannel contexts cleanly
  }
}

/**
 * Serialized browser mutation helper using Web Locks API when available,
 * reading latest localStorage state, merging, writing, and notifying open tabs.
 */
export async function commitOasisMutation<T>(
  mutator: (latest: OasisStateV2) => { state: OasisStateV2; meta: T },
): Promise<{ state: OasisStateV2; meta: T }> {
  const runCommit = () => {
    const latest = loadOrMigrateOasisState(new Date());
    const result = mutator(latest);
    const rolled = rolloverIfNewDay(result.state, new Date());
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(OASIS_STATE_V2_KEY, JSON.stringify(rolled));
        broadcastOasisState(rolled);
        return { state: rolled, meta: result.meta };
      } catch {
        return { state: rolled, meta: result.meta };
      }
    }
    return { state: rolled, meta: result.meta };
  };

  if (typeof navigator !== "undefined" && navigator.locks?.request) {
    return navigator.locks.request("safh_oasis_v2_lock", async () => runCommit());
  }
  return runCommit();
}

export function subscribeOasisCrossTab(
  onRemoteState: (state: OasisStateV2) => void,
): () => void {
  if (typeof window === "undefined") return () => {};

  const handleStorage = (ev: StorageEvent) => {
    if (ev.key !== OASIS_STATE_V2_KEY || !ev.newValue) return;
    try {
      const parsed = JSON.parse(ev.newValue) as OasisStateV2;
      if (parsed && parsed.version === 2) {
        onRemoteState(rolloverIfNewDay(parsed, new Date()));
      }
    } catch {
      // Ignore malformed payload
    }
  };

  window.addEventListener("storage", handleStorage);

  let channel: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== "undefined") {
    try {
      channel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      channel.onmessage = (ev: MessageEvent<OasisStateV2>) => {
        if (ev.data && ev.data.version === 2) {
          onRemoteState(rolloverIfNewDay(ev.data, new Date()));
        }
      };
    } catch {
      channel = null;
    }
  }

  return () => {
    window.removeEventListener("storage", handleStorage);
    channel?.close();
  };
}

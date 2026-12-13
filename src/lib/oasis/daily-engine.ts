import { getLocalDateKey } from "@/lib/hifz-analytics";
import {
  emptyContributions,
  getTreeSpeciesForSlot,
  hashStringSeed,
} from "./catalog";
import { migrateLegacyOasisToV3, upgradeV2ToV3 } from "./migration";
import {
  buildAyahEngagementEventId,
  buildDhikrCycleEventId,
  buildHadithReadEventId,
  buildListenAyahEventId,
  buildListenDurationEventId,
  getPolicyDropsForEvent,
  isEligibleRewardEvent,
  OASIS_DAILY_TARGET_DROPS,
  OASIS_DHIKR_REPS_PER_DROP,
  OASIS_LISTEN_TWO_MINUTES_SECONDS,
  OASIS_POLICY_VERSION,
  OASIS_REWARD_POLICY,
  type RewardEventInput,
} from "./reward-policy";
import type {
  OasisActivityLedgerEntry,
  OasisCompletedTreeRecord,
  OasisContributions,
  OasisStateV3,
} from "./types";

export const OASIS_STATE_V3_KEY = "safh_oasis_state_v3";
export const OASIS_STATE_V2_KEY = "safh_oasis_state_v2";
export const LEGACY_DROPS_KEY = "safh_oasis_drops_v1";
export const LEGACY_TASBIH_KEY = "safh_oasis_tasbih_v1";
const BROADCAST_CHANNEL_NAME = "safh_oasis_sync";

function addDaysToDateKey(dateKey: string, offsetDays: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y || 2026, (m || 1) - 1, (d || 1) + offsetDays);
  return getLocalDateKey(dt);
}

function enumerateMissedDates(startInclusive: string, endExclusive: string): string[] {
  const out: string[] = [];
  let cursor = startInclusive;
  let guard = 0;
  while (cursor < endExclusive && guard < 60) {
    out.push(cursor);
    cursor = addDaysToDateKey(cursor, 1);
    guard += 1;
  }
  return out;
}

function appendCompletedTreeUnique(
  trees: OasisCompletedTreeRecord[],
  record: OasisCompletedTreeRecord,
): OasisCompletedTreeRecord[] {
  if (trees.some((t) => t.treeId === record.treeId)) {
    return trees;
  }
  return [...trees, record];
}

export function createFreshDailyState(now = new Date()): OasisStateV3 {
  return migrateLegacyOasisToV3({
    legacyDrops: 0,
    legacyTasbihTaps: 0,
    now,
  });
}

/**
 * Reconciles midnight rollovers, archives yesterday's completed tree (at most once),
 * and consumes available streak freezes automatically on missed calendar days
 * without ever fabricating fake activity or completed trees.
 */
export function rolloverIfNewDay(
  state: OasisStateV3,
  now = new Date(),
): OasisStateV3 {
  const todayKey = getLocalDateKey(now);

  // Guard against backward clock/timezone shift so active/completed state isn't lost
  if (todayKey <= state.today.date) {
    return state;
  }

  let nextCompletedTrees = state.completedTrees;
  let nextTreeStats = state.treeCompletionStats;
  if (state.today.completed) {
    const prevTreeId = state.today.completedTreeId ?? `daily:${state.today.date}`;
    if (!nextCompletedTrees.some((t) => t.treeId === prevTreeId)) {
      nextCompletedTrees = appendCompletedTreeUnique(nextCompletedTrees, {
        treeId: prevTreeId,
        completionDate: state.today.date,
        isLegacy: false,
        speciesId: state.today.speciesId,
        slotIndex: nextCompletedTrees.length,
        variationSeed: state.today.variationSeed,
        customName: state.today.customName,
        privateIntention: state.today.privateIntention,
        contributingSummary: { ...state.today.contributions },
        dhikrCyclesContributed: state.today.contributions.dhikr,
        policyVersion: OASIS_POLICY_VERSION,
      });
      nextTreeStats = {
        totalCompletedTrees: nextCompletedTrees.length,
        lastCompletedDate: state.today.date,
      };
    }
  }

  // Reconcile missed full calendar days cleanly in [prevTodayDate .. todayKey - 1]
  let streakCurr = state.activityStreak.current;
  let freezesRem = state.activityStreak.freezesRemaining;
  const frozenDates = [...state.activityStreak.freezesUsedDates];
  const lastActive = state.activityStreak.lastActiveDate;

  if (streakCurr > 0) {
    const candidateDays = enumerateMissedDates(state.today.date, todayKey);
    for (const day of candidateDays) {
      if (day === lastActive || frozenDates.includes(day)) {
        continue;
      }
      if (freezesRem > 0) {
        freezesRem -= 1;
        frozenDates.push(day);
      } else {
        streakCurr = 0;
        break;
      }
    }
  }

  const nextSpecies = getTreeSpeciesForSlot(nextCompletedTrees.length);

  return {
    ...state,
    today: {
      date: todayKey,
      speciesId: nextSpecies.id,
      variationSeed: hashStringSeed(`daily:${todayKey}`),
      drops: 0,
      completed: false,
      completedTreeId: null,
      customName: null,
      privateIntention: null,
      excessDropsAfterComplete: 0,
      contributions: emptyContributions(),
      distinctAyahsStudiedToday: [],
      hifzBatchesCreditedToday: 0,
      listeningSecondsToday: 0,
      listeningBlocksCreditedToday: 0,
      listeningWindowAyahCredit: 0,
    },
    completedTrees: nextCompletedTrees,
    activityStreak: {
      current: streakCurr,
      longest: state.activityStreak.longest,
      lastActiveDate: state.activityStreak.lastActiveDate,
      freezesRemaining: freezesRem,
      freezesUsedDates: frozenDates.slice(-90),
    },
    treeCompletionStats: nextTreeStats,
    dhikr: {
      ...state.dhikr,
      todayCount: 0,
      todayDate: todayKey,
      countsByPhrase: {},
      undoAvailable: false,
    },
    updatedAt: now.toISOString(),
  };
}

function pruneProcessedEvents(events: Record<string, string>): Record<string, string> {
  const entries = Object.entries(events);
  if (entries.length <= 500) return events;
  return Object.fromEntries(entries.slice(entries.length - 420));
}

function appendLedgerEntry(
  ledger: OasisActivityLedgerEntry[],
  entry: OasisActivityLedgerEntry,
): OasisActivityLedgerEntry[] {
  return [...ledger, entry].slice(-300);
}

export interface RewardApplicationResult {
  state: OasisStateV3;
  awardedDrops: number;
  recordedExcess: number;
  overlapDeducted: number;
  completedNow: boolean;
  duplicate: boolean;
  ineligible: boolean;
}

/**
 * Canonical activity & reward engine.
 * - Keeps activity ledger recording separate from daily drop caps.
 * - Deducts overlapping listen_ayah credits when finishing a 2-minute listening block.
 * - Maintains independent activityStreak on any meaningful activity (<10 drops included).
 * - Clamps Today's Tree strictly to 10 drops and 1 completed tree per calendar day.
 */
export function applyRewardEvent(
  inputState: OasisStateV3,
  event: RewardEventInput,
  now = new Date(),
): RewardApplicationResult {
  const state = rolloverIfNewDay(inputState, now);

  if (!isEligibleRewardEvent(event)) {
    return {
      state,
      awardedDrops: 0,
      recordedExcess: 0,
      overlapDeducted: 0,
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
      overlapDeducted: 0,
      completedNow: false,
      duplicate: true,
      ineligible: false,
    };
  }

  const todayKey = state.today.date;
  const yesterdayKey = addDaysToDateKey(todayKey, -1);

  const countTodayEventsForCat = state.activityLedger.filter(
    (entry) => entry.localDate === todayKey && entry.category === event.category,
  ).length;
  const maxEventsForCat = OASIS_REWARD_POLICY.dailyMaxEvents[event.category];
  const underDailyCatLimit = countTodayEventsForCat < maxEventsForCat;

  let rawDrops = underDailyCatLimit ? getPolicyDropsForEvent(event) : 0;
  let overlapDeducted = 0;
  let nextWindowAyahCredit = state.today.listeningWindowAyahCredit;

  if (event.category === "listen_duration" && rawDrops > 0) {
    overlapDeducted = Math.min(rawDrops, nextWindowAyahCredit);
    rawDrops = Math.max(0, rawDrops - overlapDeducted);
    nextWindowAyahCredit = 0;
  }

  const remainingCapacity = state.today.completed
    ? 0
    : Math.max(0, OASIS_DAILY_TARGET_DROPS - state.today.drops);
  const appliedDrops = Math.min(rawDrops, remainingCapacity);
  const excessDrops = Math.max(0, rawDrops - appliedDrops);
  const nextDrops = state.today.drops + appliedDrops;

  if (event.category === "listen_ayah" && appliedDrops > 0) {
    nextWindowAyahCredit += appliedDrops;
  }

  const nextContributions = { ...state.today.contributions };
  nextContributions[event.category] += appliedDrops;

  // Separate authentic activity totals cleanly (Dhikr NEVER increments learningTotals)
  const nextLearning = { ...state.learningTotals };
  const nextListening = { ...state.listeningTotals };
  const nextHadith = { ...state.hadithTotals };

  if (event.category === "hifz") nextLearning.hifzSessions += 1;
  else if (event.category === "revision") nextLearning.revisionSessions += 1;
  else if (event.category === "exam") nextLearning.examSessions += 1;
  else if (event.category === "khatam") nextLearning.khatamJuzCompleted += 1;
  else if (event.category === "listen_ayah") nextListening.completedAyahs += 1;
  else if (event.category === "listen_duration") nextListening.twoMinuteBlocks += 1;
  else if (event.category === "hadith") nextHadith.articlesRead += 1;

  // Independent activity streak: ANY genuine eligible activity preserves/advances streak today
  let nextActivityStreak = state.activityStreak;
  if (state.activityStreak.lastActiveDate !== todayKey) {
    const yesterdayCovered =
      state.activityStreak.lastActiveDate === yesterdayKey ||
      state.activityStreak.freezesUsedDates.includes(yesterdayKey);
    const nextCurr =
      yesterdayCovered && state.activityStreak.current > 0
        ? state.activityStreak.current + 1
        : 1;
    nextActivityStreak = {
      ...state.activityStreak,
      current: nextCurr,
      longest: Math.max(state.activityStreak.longest, nextCurr),
      lastActiveDate: todayKey,
    };
  }

  let nextCompleted = state.today.completed;
  let nextCompletedTreeId = state.today.completedTreeId;
  let nextCompletedTrees = state.completedTrees;
  let nextTreeStats = state.treeCompletionStats;
  let completedNow = false;

  if (!state.today.completed && nextDrops >= OASIS_DAILY_TARGET_DROPS) {
    completedNow = true;
    nextCompleted = true;
    const treeId = `daily:${todayKey}`;
    nextCompletedTreeId = treeId;

    if (!nextCompletedTrees.some((t) => t.treeId === treeId)) {
      nextCompletedTrees = appendCompletedTreeUnique(nextCompletedTrees, {
        treeId,
        completionDate: todayKey,
        isLegacy: false,
        speciesId: state.today.speciesId,
        slotIndex: nextCompletedTrees.length,
        variationSeed: state.today.variationSeed,
        customName: state.today.customName,
        privateIntention: state.today.privateIntention,
        contributingSummary: { ...nextContributions },
        dhikrCyclesContributed: nextContributions.dhikr,
        policyVersion: OASIS_POLICY_VERSION,
      });
    }
    nextTreeStats = {
      totalCompletedTrees: nextCompletedTrees.length,
      lastCompletedDate: todayKey,
    };
  }

  const nextProcessed = pruneProcessedEvents({
    ...state.processedEventIds,
    [event.eventId]: now.toISOString(),
  });

  const nextLedger = appendLedgerEntry(state.activityLedger, {
    eventId: event.eventId,
    category: event.category,
    localDate: todayKey,
    occurredAt: now.toISOString(),
    meaningfulUnits: event.meaningfulUnits,
    rawEligibleDrops: rawDrops,
    dropsApplied: appliedDrops,
    excessDrops,
    overlapCreditDeducted: overlapDeducted,
    sourceRef: event.sourceRef,
    summaryLabel: event.summaryLabel,
  });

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
        listeningWindowAyahCredit: nextWindowAyahCredit,
      },
      completedTrees: nextCompletedTrees,
      processedEventIds: nextProcessed,
      activityLedger: nextLedger,
      activityStreak: nextActivityStreak,
      treeCompletionStats: nextTreeStats,
      learningTotals: nextLearning,
      listeningTotals: nextListening,
      hadithTotals: nextHadith,
      updatedAt: now.toISOString(),
    },
    awardedDrops: appliedDrops,
    recordedExcess: excessDrops,
    overlapDeducted,
    completedNow,
    duplicate: false,
    ineligible: false,
  };
}

/**
 * Canonical per-ayah daily engagement ledger:
 * - First meaningful engagement with a distinct ayah in a calendar day (full audio,
 *   WBW audio coverage, memorisation, or recall/revision) earns +1 drop automatically.
 * - Same ayah within the same calendar day is deduplicated across all engagement modes
 *   while authentic distinct-ayah metrics continue recording even past 10/10 drops.
 */
export function recordAyahEngagement(
  inputState: OasisStateV3,
  verseKey: string,
  kind: "hifz" | "wbw" | "revision" | "exam" = "hifz",
  now = new Date(),
): RewardApplicationResult {
  const rolled = rolloverIfNewDay(inputState, now);
  const cleanedKey = verseKey.trim();
  if (!cleanedKey) {
    return {
      state: rolled,
      awardedDrops: 0,
      recordedExcess: 0,
      overlapDeducted: 0,
      completedNow: false,
      duplicate: false,
      ineligible: true,
    };
  }

  const alreadyRecordedStudied = rolled.today.distinctAyahsStudiedToday.includes(cleanedKey);
  const nextDistinct = alreadyRecordedStudied
    ? rolled.today.distinctAyahsStudiedToday
    : [...rolled.today.distinctAyahsStudiedToday, cleanedKey];

  const updatedState: OasisStateV3 = alreadyRecordedStudied
    ? rolled
    : {
        ...rolled,
        today: {
          ...rolled.today,
          distinctAyahsStudiedToday: nextDistinct,
        },
        learningTotals: {
          ...rolled.learningTotals,
          distinctAyahsStudied: rolled.learningTotals.distinctAyahsStudied + 1,
        },
        updatedAt: now.toISOString(),
      };

  const canonicalEventId = buildAyahEngagementEventId(rolled.today.date, cleanedKey);
  if (updatedState.processedEventIds[canonicalEventId]) {
    return {
      state: updatedState,
      awardedDrops: 0,
      recordedExcess: 0,
      overlapDeducted: 0,
      completedNow: false,
      duplicate: true,
      ineligible: false,
    };
  }

  const category = kind === "revision" ? "revision" : "hifz";
  const summaryLabel =
    kind === "revision"
      ? `Recalled ayah ${cleanedKey}`
      : kind === "exam"
        ? `Practiced ayah ${cleanedKey}`
        : kind === "wbw"
          ? `Word-by-word practice (${cleanedKey})`
          : `Studied ayah ${cleanedKey}`;

  return applyRewardEvent(
    updatedState,
    {
      eventId: canonicalEventId,
      category,
      meaningfulUnits: 1,
      dropsOverride: 1,
      sourceRef: cleanedKey,
      summaryLabel,
    },
    now,
  );
}

/**
 * Records a meaningful studied/recalled ayah engagement today (+1 drop per distinct ayah,
 * deduplicated per ayah within the same local calendar day).
 */
export function recordStudiedAyahProgress(
  inputState: OasisStateV3,
  verseKey: string,
  now = new Date(),
): RewardApplicationResult {
  return recordAyahEngagement(inputState, verseKey, "hifz", now);
}

/**
 * Records verified Quran audio playback seconds & completed ayahs.
 * Deduplicates overlapping 1-ayah (+1) and 2-minute (+2) listening rewards cleanly.
 */
export function recordListeningProgress(
  inputState: OasisStateV3,
  input: {
    verseKey: string;
    deltaSeconds: number;
    ayahCompleted: boolean;
  },
  now = new Date(),
): {
  state: OasisStateV3;
  totalDropsAwarded: number;
} {
  let state = rolloverIfNewDay(inputState, now);
  const safeDelta = Number.isFinite(input.deltaSeconds)
    ? Math.max(0, Math.min(2, input.deltaSeconds))
    : 0;
  let totalDropsAwarded = 0;

  if (safeDelta > 0) {
    state = {
      ...state,
      today: {
        ...state.today,
        listeningSecondsToday: state.today.listeningSecondsToday + safeDelta,
      },
      listeningTotals: {
        ...state.listeningTotals,
        totalSecondsListened: state.listeningTotals.totalSecondsListened + safeDelta,
      },
      updatedAt: now.toISOString(),
    };
  }

  if (input.ayahCompleted && input.verseKey) {
    const cleanedKey = input.verseKey.trim();
    const listenEventId = buildListenAyahEventId(state.today.date, cleanedKey);
    const canonicalAyahId = buildAyahEngagementEventId(state.today.date, cleanedKey);

    if (!state.processedEventIds[listenEventId]) {
      if (state.processedEventIds[canonicalAyahId]) {
        // Ayah already earned its daily drop via memorisation/WBW/revision:
        // record authentic listening telemetry without awarding a duplicate drop.
        state = {
          ...state,
          processedEventIds: pruneProcessedEvents({
            ...state.processedEventIds,
            [listenEventId]: now.toISOString(),
          }),
          listeningTotals: {
            ...state.listeningTotals,
            completedAyahs: state.listeningTotals.completedAyahs + 1,
          },
          updatedAt: now.toISOString(),
        };
      } else {
        const ayahRes = applyRewardEvent(
          state,
          {
            eventId: listenEventId,
            category: "listen_ayah",
            meaningfulUnits: 1,
            sourceRef: cleanedKey,
            summaryLabel: `Listened complete ayah ${cleanedKey}`,
          },
          now,
        );
        state = {
          ...ayahRes.state,
          processedEventIds: pruneProcessedEvents({
            ...ayahRes.state.processedEventIds,
            [canonicalAyahId]: now.toISOString(),
          }),
        };
        totalDropsAwarded += ayahRes.awardedDrops;
      }
    }
  }

  const completedBlocks = Math.floor(
    state.today.listeningSecondsToday / OASIS_LISTEN_TWO_MINUTES_SECONDS,
  );
  if (completedBlocks > state.today.listeningBlocksCreditedToday) {
    const blockIdx = state.today.listeningBlocksCreditedToday;
    const withBlock: OasisStateV3 = {
      ...state,
      today: {
        ...state.today,
        listeningBlocksCreditedToday: completedBlocks,
      },
    };
    const durRes = applyRewardEvent(
      withBlock,
      {
        eventId: buildListenDurationEventId(state.today.date, blockIdx),
        category: "listen_duration",
        meaningfulUnits: OASIS_LISTEN_TWO_MINUTES_SECONDS,
        sourceRef: input.verseKey || undefined,
        summaryLabel: `2 minutes Quran listening (#${blockIdx + 1})`,
      },
      now,
    );
    state = durRes.state;
    totalDropsAwarded += durRes.awardedDrops;
  }

  return { state, totalDropsAwarded };
}

export function recordHadithRead(
  inputState: OasisStateV3,
  verseKey: string,
  now = new Date(),
): RewardApplicationResult {
  const rolled = rolloverIfNewDay(inputState, now);
  return applyRewardEvent(
    rolled,
    {
      eventId: buildHadithReadEventId(rolled.today.date, verseKey),
      category: "hadith",
      meaningfulUnits: 1,
      sourceRef: verseKey,
      summaryLabel: `Read authentic Hadith reference (${verseKey})`,
    },
    now,
  );
}

/** Records 1 authentic Dhikr repetition without polluting Hifz/Quran analytics. */
export function recordDhikrRepetition(
  inputState: OasisStateV3,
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

  const prevCountsByPhrase =
    state.dhikr.todayDate === todayKey ? (state.dhikr.countsByPhrase ?? {}) : {};
  const nextCountsByPhrase = {
    ...prevCountsByPhrase,
    [phraseId]: (prevCountsByPhrase[phraseId] ?? 0) + 1,
  };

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
      countsByPhrase: nextCountsByPhrase,
      lastTappedPhraseId: phraseId,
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
    overlapDeducted: 0,
    completedNow: false,
    duplicate: false,
    ineligible: false,
    reachedCycle: false,
  };
}

export function undoLastDhikrRepetition(
  inputState: OasisStateV3,
  now = new Date(),
): OasisStateV3 {
  const state = rolloverIfNewDay(inputState, now);
  if (!state.dhikr.undoAvailable || state.dhikr.totalRepetitions <= 0) {
    return state;
  }

  const todayKey = state.today.date;
  const nextTotalReps = Math.max(0, state.dhikr.totalRepetitions - 1);
  const nextCycleTaps = nextTotalReps % OASIS_DHIKR_REPS_PER_DROP;
  const nextTodayCount =
    state.dhikr.todayDate === todayKey ? Math.max(0, state.dhikr.todayCount - 1) : 0;

  const phraseId = state.dhikr.lastTappedPhraseId || state.dhikr.selectedPhraseId;
  const prevPhraseCount =
    state.dhikr.todayDate === todayKey ? (state.dhikr.countsByPhrase?.[phraseId] ?? 0) : 0;
  const nextCountsByPhrase = {
    ...(state.dhikr.todayDate === todayKey ? (state.dhikr.countsByPhrase ?? {}) : {}),
    [phraseId]: Math.max(0, prevPhraseCount - 1),
  };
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
      countsByPhrase: nextCountsByPhrase,
      history: nextHistory,
      undoAvailable: false,
    },
    updatedAt: now.toISOString(),
  };
}

/** Updates Today's optional personal name & private intention cleanly (kept strictly local/private). */
export function updateTodayTreePersonalization(
  inputState: OasisStateV3,
  patch: { customName?: string | null; privateIntention?: string | null },
  now = new Date(),
): OasisStateV3 {
  const state = rolloverIfNewDay(inputState, now);
  const cleanName =
    patch.customName !== undefined
      ? patch.customName?.trim().slice(0, 60) || null
      : state.today.customName;
  const cleanIntention =
    patch.privateIntention !== undefined
      ? patch.privateIntention?.trim().slice(0, 240) || null
      : state.today.privateIntention;

  const updatedTrees = state.today.completedTreeId
    ? state.completedTrees.map((t) =>
        t.treeId === state.today.completedTreeId
          ? { ...t, customName: cleanName, privateIntention: cleanIntention }
          : t,
      )
    : state.completedTrees;

  return {
    ...state,
    today: {
      ...state.today,
      customName: cleanName,
      privateIntention: cleanIntention,
    },
    completedTrees: updatedTrees,
    updatedAt: now.toISOString(),
  };
}

export function updateHistoricalTreePersonalization(
  inputState: OasisStateV3,
  treeId: string,
  patch: { customName?: string | null; privateIntention?: string | null },
  now = new Date(),
): OasisStateV3 {
  const state = rolloverIfNewDay(inputState, now);
  const updatedTrees = state.completedTrees.map((t) => {
    if (t.treeId !== treeId) return t;
    const cleanName =
      patch.customName !== undefined
        ? patch.customName?.trim().slice(0, 60) || null
        : t.customName;
    const cleanIntention =
      patch.privateIntention !== undefined
        ? patch.privateIntention?.trim().slice(0, 240) || null
        : t.privateIntention;
    return { ...t, customName: cleanName, privateIntention: cleanIntention };
  });

  return {
    ...state,
    completedTrees: updatedTrees,
    updatedAt: now.toISOString(),
  };
}

/** Returns strictly historical trees (excluding Today's active OR completed tree before midnight). */
export function getHistoricalCompletedTrees(state: OasisStateV3): OasisCompletedTreeRecord[] {
  return state.completedTrees.filter(
    (t) => t.completionDate === null || t.completionDate < state.today.date,
  );
}

/** Safe multi-tab state merge combining processed events, ledger, freezes, and contributions. */
export function mergeOasisStates(a: OasisStateV3, b: OasisStateV3): OasisStateV3 {
  const treeMap = new Map<string, OasisCompletedTreeRecord>();
  for (const t of [...a.completedTrees, ...b.completedTrees]) {
    const existing = treeMap.get(t.treeId);
    if (!existing) {
      treeMap.set(t.treeId, t);
    } else {
      treeMap.set(t.treeId, {
        ...existing,
        customName: existing.customName ?? t.customName,
        privateIntention: existing.privateIntention ?? t.privateIntention,
      });
    }
  }
  const mergedTrees = Array.from(treeMap.values()).map((t, idx) => ({
    ...t,
    slotIndex: idx,
  }));

  const sameToday = a.today.date === b.today.date;
  const mergedContrib: OasisContributions = sameToday
    ? {
        hifz: Math.max(a.today.contributions.hifz, b.today.contributions.hifz),
        revision: Math.max(a.today.contributions.revision, b.today.contributions.revision),
        exam: Math.max(a.today.contributions.exam, b.today.contributions.exam),
        listen_ayah: Math.max(
          a.today.contributions.listen_ayah,
          b.today.contributions.listen_ayah,
        ),
        listen_duration: Math.max(
          a.today.contributions.listen_duration,
          b.today.contributions.listen_duration,
        ),
        hadith: Math.max(a.today.contributions.hadith, b.today.contributions.hadith),
        dhikr: Math.max(a.today.contributions.dhikr, b.today.contributions.dhikr),
        khatam: Math.max(a.today.contributions.khatam, b.today.contributions.khatam),
        legacy: Math.max(a.today.contributions.legacy, b.today.contributions.legacy),
      }
    : a.today.date > b.today.date
      ? a.today.contributions
      : b.today.contributions;

  const summedMergedDrops = Math.min(
    OASIS_DAILY_TARGET_DROPS,
    mergedContrib.hifz +
      mergedContrib.revision +
      mergedContrib.exam +
      mergedContrib.listen_ayah +
      mergedContrib.listen_duration +
      mergedContrib.hadith +
      mergedContrib.dhikr +
      mergedContrib.khatam +
      mergedContrib.legacy,
  );

  const newest = a.updatedAt >= b.updatedAt ? a : b;
  const older = newest === a ? b : a;

  const mergedToday = !sameToday
    ? a.today.date > b.today.date
      ? a.today
      : b.today
    : {
        ...newest.today,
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
        customName: newest.today.customName ?? older.today.customName,
        privateIntention: newest.today.privateIntention ?? older.today.privateIntention,
        distinctAyahsStudiedToday: Array.from(
          new Set([...a.today.distinctAyahsStudiedToday, ...b.today.distinctAyahsStudiedToday]),
        ),
        hifzBatchesCreditedToday: Math.max(
          a.today.hifzBatchesCreditedToday,
          b.today.hifzBatchesCreditedToday,
        ),
        listeningSecondsToday: Math.max(
          a.today.listeningSecondsToday,
          b.today.listeningSecondsToday,
        ),
        listeningBlocksCreditedToday: Math.max(
          a.today.listeningBlocksCreditedToday,
          b.today.listeningBlocksCreditedToday,
        ),
        contributions: mergedContrib,
      };

  const ledgerMap = new Map<string, OasisActivityLedgerEntry>();
  for (const item of [...a.activityLedger, ...b.activityLedger]) {
    if (!ledgerMap.has(item.eventId)) ledgerMap.set(item.eventId, item);
  }
  const mergedLedger = Array.from(ledgerMap.values()).slice(-300);
  const frozenUnion = Array.from(
    new Set([...a.activityStreak.freezesUsedDates, ...b.activityStreak.freezesUsedDates]),
  ).sort();

  const newerDhikr =
    a.dhikr.totalRepetitions >= b.dhikr.totalRepetitions ? a.dhikr : b.dhikr;

  return {
    version: OASIS_POLICY_VERSION,
    today: mergedToday,
    completedTrees: mergedTrees,
    processedEventIds: pruneProcessedEvents({
      ...a.processedEventIds,
      ...b.processedEventIds,
    }),
    activityLedger: mergedLedger,
    activityStreak: {
      current: Math.max(a.activityStreak.current, b.activityStreak.current),
      longest: Math.max(a.activityStreak.longest, b.activityStreak.longest),
      lastActiveDate:
        (a.activityStreak.lastActiveDate ?? "") >= (b.activityStreak.lastActiveDate ?? "")
          ? a.activityStreak.lastActiveDate
          : b.activityStreak.lastActiveDate,
      freezesRemaining: Math.min(
        a.activityStreak.freezesRemaining,
        b.activityStreak.freezesRemaining,
      ),
      freezesUsedDates: frozenUnion,
    },
    treeCompletionStats: {
      totalCompletedTrees: mergedTrees.length,
      lastCompletedDate:
        (a.treeCompletionStats.lastCompletedDate ?? "") >=
        (b.treeCompletionStats.lastCompletedDate ?? "")
          ? a.treeCompletionStats.lastCompletedDate
          : b.treeCompletionStats.lastCompletedDate,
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
      revisionSessions: Math.max(
        a.learningTotals.revisionSessions,
        b.learningTotals.revisionSessions,
      ),
      examSessions: Math.max(a.learningTotals.examSessions, b.learningTotals.examSessions),
      khatamJuzCompleted: Math.max(
        a.learningTotals.khatamJuzCompleted,
        b.learningTotals.khatamJuzCompleted,
      ),
      distinctAyahsStudied: Math.max(
        a.learningTotals.distinctAyahsStudied,
        b.learningTotals.distinctAyahsStudied,
      ),
    },
    listeningTotals: {
      completedAyahs: Math.max(
        a.listeningTotals.completedAyahs,
        b.listeningTotals.completedAyahs,
      ),
      totalSecondsListened: Math.max(
        a.listeningTotals.totalSecondsListened,
        b.listeningTotals.totalSecondsListened,
      ),
      twoMinuteBlocks: Math.max(
        a.listeningTotals.twoMinuteBlocks,
        b.listeningTotals.twoMinuteBlocks,
      ),
    },
    hadithTotals: {
      articlesRead: Math.max(a.hadithTotals.articlesRead, b.hadithTotals.articlesRead),
    },
    migration: a.migration ?? b.migration,
    updatedAt: new Date().toISOString(),
  };
}

export function loadOrMigrateOasisState(now = new Date()): OasisStateV3 {
  if (typeof window === "undefined") {
    return createFreshDailyState(now);
  }
  try {
    const rawV3 = window.localStorage.getItem(OASIS_STATE_V3_KEY);
    if (rawV3) {
      const parsed = JSON.parse(rawV3) as OasisStateV3;
      if (parsed && parsed.version === OASIS_POLICY_VERSION && parsed.today?.date) {
        const rolled = rolloverIfNewDay(parsed, now);
        if (rolled !== parsed) {
          window.localStorage.setItem(OASIS_STATE_V3_KEY, JSON.stringify(rolled));
        }
        return rolled;
      }
    }

    const rawV2 = window.localStorage.getItem(OASIS_STATE_V2_KEY);
    if (rawV2) {
      const parsedV2 = JSON.parse(rawV2) as Record<string, unknown>;
      if (parsedV2 && parsedV2.version === 2) {
        const upgraded = rolloverIfNewDay(upgradeV2ToV3(parsedV2, now), now);
        window.localStorage.setItem(OASIS_STATE_V3_KEY, JSON.stringify(upgraded));
        return upgraded;
      }
    }

    const legacyDropsRaw = window.localStorage.getItem(LEGACY_DROPS_KEY);
    const legacyTasbihRaw = window.localStorage.getItem(LEGACY_TASBIH_KEY);
    const migrated = migrateLegacyOasisToV3({
      legacyDrops: legacyDropsRaw ? Number(legacyDropsRaw) : 0,
      legacyTasbihTaps: legacyTasbihRaw ? Number(legacyTasbihRaw) : 0,
      now,
    });
    window.localStorage.setItem(OASIS_STATE_V3_KEY, JSON.stringify(migrated));
    return migrated;
  } catch {
    return createFreshDailyState(now);
  }
}

export function broadcastOasisState(state: OasisStateV3) {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return;
  try {
    const ch = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
    ch.postMessage(state);
    ch.close();
  } catch {
    // Ignore unsupported BroadcastChannel contexts cleanly
  }
}

export async function commitOasisMutation<T>(
  mutator: (latest: OasisStateV3) => { state: OasisStateV3; meta: T },
): Promise<{ state: OasisStateV3; meta: T }> {
  const runCommit = () => {
    const latest = loadOrMigrateOasisState(new Date());
    const result = mutator(latest);
    const rolled = rolloverIfNewDay(result.state, new Date());
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(OASIS_STATE_V3_KEY, JSON.stringify(rolled));
        broadcastOasisState(rolled);
        return { state: rolled, meta: result.meta };
      } catch {
        return { state: rolled, meta: result.meta };
      }
    }
    return { state: rolled, meta: result.meta };
  };

  if (typeof navigator !== "undefined" && navigator.locks?.request) {
    return navigator.locks.request("safh_oasis_v3_lock", async () => runCommit());
  }
  return runCommit();
}

export function subscribeOasisCrossTab(
  onRemoteState: (state: OasisStateV3) => void,
): () => void {
  if (typeof window === "undefined") return () => {};

  const handleStorage = (ev: StorageEvent) => {
    if (ev.key !== OASIS_STATE_V3_KEY || !ev.newValue) return;
    try {
      const parsed = JSON.parse(ev.newValue) as OasisStateV3;
      if (parsed && parsed.version === OASIS_POLICY_VERSION) {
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
      channel.onmessage = (ev: MessageEvent<OasisStateV3>) => {
        if (ev.data && ev.data.version === OASIS_POLICY_VERSION) {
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

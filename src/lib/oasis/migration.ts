import { getLocalDateKey } from "@/lib/hifz-analytics";
import {
  emptyContributions,
  getTreeSpeciesForSlot,
  hashStringSeed,
} from "./catalog";
import {
  OASIS_DAILY_TARGET_DROPS,
  OASIS_DHIKR_REPS_PER_DROP,
  OASIS_INITIAL_STREAK_FREEZES,
  OASIS_POLICY_VERSION,
} from "./reward-policy";
import type {
  OasisCompletedTreeRecord,
  OasisContributions,
  OasisStateV3,
} from "./types";

export interface LegacyOasisMigrationInput {
  legacyDrops: number;
  legacyTasbihTaps: number;
  now?: Date;
}

function normalizeContributions(raw: Partial<OasisContributions> | undefined): OasisContributions {
  return {
    ...emptyContributions(),
    hifz: Math.max(0, Number(raw?.hifz ?? 0)),
    revision: Math.max(0, Number(raw?.revision ?? 0)),
    exam: Math.max(0, Number(raw?.exam ?? 0)),
    listen_ayah: Math.max(0, Number(raw?.listen_ayah ?? 0)),
    listen_duration: Math.max(0, Number(raw?.listen_duration ?? 0)),
    hadith: Math.max(0, Number(raw?.hadith ?? 0)),
    dhikr: Math.max(0, Number(raw?.dhikr ?? 0)),
    khatam: Math.max(0, Number(raw?.khatam ?? 0)),
    legacy: Math.max(0, Number(raw?.legacy ?? 0)),
  };
}

/**
 * Non-destructive, idempotent migration from legacy cumulative v1 (`safh_oasis_drops_v1`)
 * into canonical daily Oasis state v3. Never fabricates planting dates or streaks,
 * awards 2 initial streak freezes, and preserves <10 residual as Today's seed credit.
 */
export function migrateLegacyOasisToV3(input: LegacyOasisMigrationInput): OasisStateV3 {
  const now = input.now ?? new Date();
  const todayKey = getLocalDateKey(now);

  const safeDrops = Number.isFinite(input.legacyDrops)
    ? Math.max(0, Math.floor(input.legacyDrops))
    : 0;
  const safeTasbih = Number.isFinite(input.legacyTasbihTaps)
    ? Math.max(0, Math.min(OASIS_DHIKR_REPS_PER_DROP - 1, Math.floor(input.legacyTasbihTaps)))
    : 0;

  const legacyTreesCount = Math.floor(safeDrops / OASIS_DAILY_TARGET_DROPS);
  const residualDrops = safeDrops % OASIS_DAILY_TARGET_DROPS;

  const completedTrees: OasisCompletedTreeRecord[] = [];
  for (let i = 0; i < legacyTreesCount; i++) {
    const species = getTreeSpeciesForSlot(i);
    const treeId = `legacy:${String(i + 1).padStart(4, "0")}`;
    completedTrees.push({
      treeId,
      completionDate: null,
      isLegacy: true,
      speciesId: species.id,
      slotIndex: i,
      variationSeed: hashStringSeed(treeId),
      customName: null,
      privateIntention: null,
      contributingSummary: {
        ...emptyContributions(),
        legacy: OASIS_DAILY_TARGET_DROPS,
      },
      dhikrCyclesContributed: 0,
      policyVersion: 1,
    });
  }

  const todaySpecies = getTreeSpeciesForSlot(legacyTreesCount);
  const todayContrib = emptyContributions();
  todayContrib.legacy = residualDrops;

  return {
    version: OASIS_POLICY_VERSION,
    today: {
      date: todayKey,
      speciesId: todaySpecies.id,
      variationSeed: hashStringSeed(`daily:${todayKey}`),
      drops: residualDrops,
      completed: false,
      completedTreeId: null,
      customName: null,
      privateIntention: null,
      excessDropsAfterComplete: 0,
      contributions: todayContrib,
      distinctAyahsStudiedToday: [],
      hifzBatchesCreditedToday: 0,
      listeningSecondsToday: 0,
      listeningBlocksCreditedToday: 0,
      listeningWindowAyahCredit: 0,
    },
    completedTrees,
    processedEventIds: {},
    activityLedger: [],
    activityStreak: {
      current: 0,
      longest: 0,
      lastActiveDate: null,
      freezesRemaining: OASIS_INITIAL_STREAK_FREEZES,
      freezesUsedDates: [],
    },
    treeCompletionStats: {
      totalCompletedTrees: legacyTreesCount,
      lastCompletedDate: null,
    },
    dhikr: {
      totalRepetitions: safeTasbih,
      currentCycleTaps: safeTasbih,
      selectedPhraseId: "subhanallah_wabihamdihi",
      highestCreditedCycle: 0,
      todayCount: 0,
      todayDate: todayKey,
      countsByPhrase: {},
      history: [],
      undoAvailable: false,
      lastTapCycleBucket: 0,
    },
    learningTotals: {
      hifzSessions: 0,
      revisionSessions: 0,
      examSessions: 0,
      khatamJuzCompleted: 0,
      distinctAyahsStudied: 0,
    },
    listeningTotals: {
      completedAyahs: 0,
      totalSecondsListened: 0,
      twoMinuteBlocks: 0,
    },
    hadithTotals: {
      articlesRead: 0,
    },
    migration: {
      version: 3,
      sourceLegacyDrops: safeDrops,
      legacyTreesCount,
      legacyResidualDrops: residualDrops,
      migratedAt: now.toISOString(),
    },
    updatedAt: now.toISOString(),
  };
}

/** Backwards-compatible alias for earlier v2 migration call sites/tests. */
export const migrateLegacyOasisToV2 = migrateLegacyOasisToV3;

/** Upgrades an existing v2 state cleanly without losing trees, Dhikr, or genuine streaks. */
export function upgradeV2ToV3(rawV2: Record<string, unknown>, now = new Date()): OasisStateV3 {
  const todayObj = (rawV2.today as Record<string, unknown> | undefined) ?? {};
  const oldCompleted = Array.isArray(rawV2.completedTrees)
    ? (rawV2.completedTrees as Array<Record<string, unknown>>)
    : [];
  const oldStreak = (rawV2.treeStreak as Record<string, unknown> | undefined) ?? {};
  const oldDhikr = (rawV2.dhikr as Record<string, unknown> | undefined) ?? {};
  const oldLearning = (rawV2.learningTotals as Record<string, unknown> | undefined) ?? {};
  const todayDate = typeof todayObj.date === "string" ? todayObj.date : getLocalDateKey(now);

  const completedTrees: OasisCompletedTreeRecord[] = oldCompleted.map((t, idx) => ({
    treeId: typeof t.treeId === "string" ? t.treeId : `migrated:${idx}`,
    completionDate: typeof t.completionDate === "string" ? t.completionDate : null,
    isLegacy: Boolean(t.isLegacy),
    speciesId:
      typeof t.speciesId === "string"
        ? (t.speciesId as OasisCompletedTreeRecord["speciesId"])
        : getTreeSpeciesForSlot(idx).id,
    slotIndex: typeof t.slotIndex === "number" ? t.slotIndex : idx,
    variationSeed: typeof t.variationSeed === "number" ? t.variationSeed : 0.42,
    customName: null,
    privateIntention: null,
    contributingSummary: normalizeContributions(
      t.contributingSummary as Partial<OasisContributions> | undefined,
    ),
    dhikrCyclesContributed: Number(t.dhikrCyclesContributed ?? 0),
    policyVersion: Number(t.policyVersion ?? 2),
  }));

  const datedTrees = completedTrees.filter((t) => t.completionDate);
  const lastCompletedDate =
    datedTrees.length > 0
      ? datedTrees[datedTrees.length - 1]!.completionDate
      : typeof oldStreak.lastCompletedDate === "string"
        ? oldStreak.lastCompletedDate
        : null;

  const todayDrops = Math.max(0, Math.min(10, Number(todayObj.drops ?? 0)));
  const todayHadRealActivity =
    todayDrops > Number((todayObj.contributions as { legacy?: number } | undefined)?.legacy ?? 0) ||
    Number(oldDhikr.todayCount ?? 0) > 0;

  const prevStreakCurr = Math.max(0, Number(oldStreak.current ?? 0));
  const prevLastDate =
    typeof oldStreak.lastCompletedDate === "string" ? oldStreak.lastCompletedDate : null;
  const lastActiveDate = todayHadRealActivity ? todayDate : prevLastDate;
  const activeStreakCurr = todayHadRealActivity ? Math.max(1, prevStreakCurr) : prevStreakCurr;

  return {
    version: OASIS_POLICY_VERSION,
    today: {
      date: todayDate,
      speciesId:
        typeof todayObj.speciesId === "string"
          ? (todayObj.speciesId as OasisStateV3["today"]["speciesId"])
          : getTreeSpeciesForSlot(completedTrees.length).id,
      variationSeed: typeof todayObj.variationSeed === "number" ? todayObj.variationSeed : 0.5,
      drops: todayDrops,
      completed: Boolean(todayObj.completed),
      completedTreeId:
        typeof todayObj.completedTreeId === "string" ? todayObj.completedTreeId : null,
      customName: null,
      privateIntention: null,
      excessDropsAfterComplete: Math.max(0, Number(todayObj.excessDropsAfterComplete ?? 0)),
      contributions: normalizeContributions(
        todayObj.contributions as Partial<OasisContributions> | undefined,
      ),
      distinctAyahsStudiedToday: [],
      hifzBatchesCreditedToday: 0,
      listeningSecondsToday: 0,
      listeningBlocksCreditedToday: 0,
      listeningWindowAyahCredit: 0,
    },
    completedTrees,
    processedEventIds:
      (rawV2.processedEventIds as Record<string, string> | undefined) ?? {},
    activityLedger: [],
    activityStreak: {
      current: activeStreakCurr,
      longest: Math.max(Number(oldStreak.longest ?? 0), activeStreakCurr),
      lastActiveDate,
      freezesRemaining: OASIS_INITIAL_STREAK_FREEZES,
      freezesUsedDates: [],
    },
    treeCompletionStats: {
      totalCompletedTrees: completedTrees.length,
      lastCompletedDate,
    },
    dhikr: {
      totalRepetitions: Number(oldDhikr.totalRepetitions ?? 0),
      currentCycleTaps: Number(oldDhikr.currentCycleTaps ?? 0),
      selectedPhraseId:
        typeof oldDhikr.selectedPhraseId === "string"
          ? oldDhikr.selectedPhraseId
          : "subhanallah_wabihamdihi",
      highestCreditedCycle: Number(oldDhikr.highestCreditedCycle ?? 0),
      todayCount: Number(oldDhikr.todayCount ?? 0),
      todayDate: typeof oldDhikr.todayDate === "string" ? oldDhikr.todayDate : todayDate,
      countsByPhrase:
        (oldDhikr.countsByPhrase as Record<string, number> | undefined) ?? {},
      history: Array.isArray(oldDhikr.history)
        ? (oldDhikr.history as OasisStateV3["dhikr"]["history"])
        : [],
      undoAvailable: Boolean(oldDhikr.undoAvailable),
      lastTapCycleBucket: Number(oldDhikr.lastTapCycleBucket ?? 0),
    },
    learningTotals: {
      hifzSessions: Number(oldLearning.hifzSessions ?? 0),
      revisionSessions: Number(oldLearning.revisionSessions ?? 0),
      examSessions: Number(oldLearning.examSessions ?? 0),
      khatamJuzCompleted: Number(oldLearning.khatamJuzCompleted ?? 0),
      distinctAyahsStudied: 0,
    },
    listeningTotals: {
      completedAyahs: 0,
      totalSecondsListened: 0,
      twoMinuteBlocks: 0,
    },
    hadithTotals: {
      articlesRead: 0,
    },
    migration: (rawV2.migration as OasisStateV3["migration"]) ?? null,
    updatedAt: now.toISOString(),
  };
}

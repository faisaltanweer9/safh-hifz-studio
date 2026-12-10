import { getLocalDateKey } from "@/lib/hifz-analytics";
import {
  emptyContributions,
  getTreeSpeciesForSlot,
  hashStringSeed,
} from "./catalog";
import { OASIS_DHIKR_REPS_PER_DROP, OASIS_DROPS_PER_TREE } from "./daily-constants";
import type { OasisCompletedTreeRecord, OasisStateV2 } from "./types";

export interface LegacyOasisMigrationInput {
  legacyDrops: number;
  legacyTasbihTaps: number;
  now?: Date;
}

/**
 * Non-destructive, idempotent migration from legacy cumulative v1 (`safh_oasis_drops_v1`)
 * into the One Day, One Tree v2 model. Never fabricates planting dates or streaks,
 * and preserves residual (<10) progress as Today's opening seed credit.
 */
export function migrateLegacyOasisToV2(input: LegacyOasisMigrationInput): OasisStateV2 {
  const now = input.now ?? new Date();
  const todayKey = getLocalDateKey(now);

  const safeDrops = Number.isFinite(input.legacyDrops)
    ? Math.max(0, Math.floor(input.legacyDrops))
    : 0;
  const safeTasbih = Number.isFinite(input.legacyTasbihTaps)
    ? Math.max(0, Math.min(OASIS_DHIKR_REPS_PER_DROP - 1, Math.floor(input.legacyTasbihTaps)))
    : 0;

  const legacyTreesCount = Math.floor(safeDrops / OASIS_DROPS_PER_TREE);
  const residualDrops = safeDrops % OASIS_DROPS_PER_TREE;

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
      contributingSummary: {
        ...emptyContributions(),
        legacy: OASIS_DROPS_PER_TREE,
      },
      dhikrCyclesContributed: 0,
      policyVersion: 1,
    });
  }

  const todaySpecies = getTreeSpeciesForSlot(legacyTreesCount);
  const todayContrib = emptyContributions();
  todayContrib.legacy = residualDrops;

  return {
    version: 2,
    today: {
      date: todayKey,
      speciesId: todaySpecies.id,
      variationSeed: hashStringSeed(`daily:${todayKey}`),
      drops: residualDrops,
      completed: false,
      completedTreeId: null,
      excessDropsAfterComplete: 0,
      contributions: todayContrib,
    },
    completedTrees,
    processedEventIds: {},
    treeStreak: {
      current: 0,
      longest: 0,
      lastCompletedDate: null,
    },
    dhikr: {
      totalRepetitions: safeTasbih,
      currentCycleTaps: safeTasbih,
      selectedPhraseId: "subhanallah_wabihamdihi",
      highestCreditedCycle: 0,
      todayCount: 0,
      todayDate: todayKey,
      history: [],
      undoAvailable: false,
      lastTapCycleBucket: 0,
    },
    learningTotals: {
      hifzSessions: 0,
      revisionSessions: 0,
      examSessions: 0,
      khatamJuzCompleted: 0,
    },
    migration: {
      version: 2,
      sourceLegacyDrops: safeDrops,
      legacyTreesCount,
      legacyResidualDrops: residualDrops,
      migratedAt: now.toISOString(),
    },
    updatedAt: now.toISOString(),
  };
}

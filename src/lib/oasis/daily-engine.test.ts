import { describe, expect, it } from "vitest";

import {
  buildExampleForestRecords,
  buildHistoricalForestSlots,
  buildSingleTodayTreeSlot,
  GROWTH_STAGES,
  OASIS_SPECIES_CATALOG,
} from "./catalog";
import { computeSafeTreeScale, TREE_MAX_UNSCALED_CROWN_HEIGHT } from "./tree-painter";
import {
  applyRewardEvent,
  createFreshDailyState,
  mergeOasisStates,
  recordAyahEngagement,
  recordDhikrRepetition,
  recordHadithRead,
  recordListeningProgress,
  recordStudiedAyahProgress,
  rolloverIfNewDay,
  undoLastDhikrRepetition,
  updateTodayTreePersonalization,
} from "./daily-engine";
import { filterVisibleTreeSlots, hitTestTreeSlot } from "./forest-controller";
import { migrateLegacyOasisToV3, upgradeV2ToV3 } from "./migration";
import {
  buildExamSessionEventId,
  buildKhatamJuzEventId,
  buildRevisionBatchEventId,
  DHIKR_PHRASES,
  OASIS_POLICY_VERSION,
} from "./reward-policy";
import {
  selectActivityContributionBreakdown,
  selectActivityStreak,
  selectDailyCompletionHistory,
  selectHistoricalForest,
  selectRemainingFreezes,
  selectTodayActivity,
  selectTodayTree,
} from "./selectors";
import type { OasisCompletedTreeRecord } from "./types";

const DAY_1 = new Date("2026-12-10T10:00:00");
const DAY_2 = new Date("2026-12-11T09:00:00");
const DAY_3 = new Date("2026-12-12T09:00:00");
const DAY_5 = new Date("2026-12-14T09:00:00");
const DAY_7 = new Date("2026-12-16T09:00:00");

describe("Jannah Oasis: Volume 04 Unified Activity Engine & Freezes", () => {
  it("1. New user begins with one seed at stage 0 and 2 initial streak freezes", () => {
    const state = createFreshDailyState(DAY_1);
    const today = selectTodayTree(state);
    expect(today.date).toBe("2026-12-10");
    expect(today.stage).toBe(0);
    expect(today.drops).toBe(0);
    expect(today.completed).toBe(false);
    expect(selectRemainingFreezes(state).remaining).toBe(2);
    expect(selectHistoricalForest(state).totalHistoricalTrees).toBe(0);
  });

  it("2. One completed ayah listening event yields +1 and 2-min listening deduplicates overlapping ayah drops", () => {
    let state = createFreshDailyState(DAY_1);

    // 45s into ayah 67:1 -> not yet completed, no duration block
    let res = recordListeningProgress(
      state,
      { verseKey: "67:1", deltaSeconds: 2, ayahCompleted: false },
      DAY_1,
    );
    state = res.state;
    expect(res.totalDropsAwarded).toBe(0);

    // Complete ayah 67:1 -> +1 drop
    res = recordListeningProgress(
      state,
      { verseKey: "67:1", deltaSeconds: 2, ayahCompleted: true },
      DAY_1,
    );
    state = res.state;
    expect(res.totalDropsAwarded).toBe(1);
    expect(state.today.drops).toBe(1);
    expect(state.listeningTotals.completedAyahs).toBe(1);

    // Replay same ayah 67:1 same day -> deduplicated (+0)
    res = recordListeningProgress(
      state,
      { verseKey: "67:1", deltaSeconds: 2, ayahCompleted: true },
      DAY_1,
    );
    state = res.state;
    expect(res.totalDropsAwarded).toBe(0);

    // Reach 120s total playback (simulating 58 ticks x 2s = 116s + previous 6s = 122s)
    let awardedInDuration = 0;
    for (let i = 0; i < 58; i++) {
      const tick = recordListeningProgress(
        state,
        { verseKey: "67:2", deltaSeconds: 2, ayahCompleted: false },
        DAY_1,
      );
      state = tick.state;
      awardedInDuration += tick.totalDropsAwarded;
    }
    // Since listen_ayah already awarded +1 inside this 120s window, 2-min block awards net +1 (total = +2, NOT +3!)
    expect(awardedInDuration).toBe(1);
    expect(state.today.drops).toBe(2);
    expect(state.listeningTotals.twoMinuteBlocks).toBe(1);
  });

  it("3. Canonical per-ayah reward: 1 distinct ayah earns +1 drop with same-day cross-mode deduplication", () => {
    let state = createFreshDailyState(DAY_1);

    // First ayah studied -> immediately earns +1 drop (no 5-ayah gate!)
    const first = recordAyahEngagement(state, "67:1", "hifz", DAY_1);
    state = first.state;
    expect(first.awardedDrops).toBe(1);
    expect(state.today.drops).toBe(1);
    expect(selectTodayActivity(state).distinctAyahsStudiedCount).toBe(1);

    // Re-engaging same ayah via WBW or full audio or revision same day -> 0 extra drops
    const dupWbw = recordAyahEngagement(state, "67:1", "wbw", DAY_1);
    state = dupWbw.state;
    expect(dupWbw.awardedDrops).toBe(0);
    expect(dupWbw.duplicate).toBe(true);

    const dupRev = recordAyahEngagement(state, "67:1", "revision", DAY_1);
    state = dupRev.state;
    expect(dupRev.awardedDrops).toBe(0);

    const dupExam = recordAyahEngagement(state, "67:1", "exam", DAY_1);
    state = dupExam.state;
    expect(dupExam.awardedDrops).toBe(0);

    const freshExam = recordAyahEngagement(state, "67:4", "exam", DAY_1);
    expect(freshExam.awardedDrops).toBe(1);

    const dupListen = recordListeningProgress(
      state,
      { verseKey: "67:1", deltaSeconds: 2, ayahCompleted: true },
      DAY_1,
    );
    state = dupListen.state;
    expect(dupListen.totalDropsAwarded).toBe(0);
    // Listening telemetry still counts completed ayah accurately!
    expect(state.listeningTotals.completedAyahs).toBe(1);

    // Distinct new ayah via WBW -> +1 drop (total = 2)
    const second = recordAyahEngagement(state, "67:2", "wbw", DAY_1);
    state = second.state;
    expect(second.awardedDrops).toBe(1);
    expect(state.today.drops).toBe(2);

    // Distinct new ayah listened first -> +1 via listen_ayah (3), then studying same 67:3 same day -> +0
    const thirdListen = recordListeningProgress(
      state,
      { verseKey: "67:3", deltaSeconds: 2, ayahCompleted: true },
      DAY_1,
    );
    state = thirdListen.state;
    expect(thirdListen.totalDropsAwarded).toBe(1);
    const thirdStudy = recordStudiedAyahProgress(state, "67:3", DAY_1);
    state = thirdStudy.state;
    expect(thirdStudy.awardedDrops).toBe(0);
    expect(selectTodayActivity(state).distinctAyahsStudiedCount).toBe(3);
  });

  it("4-5. Meaningful Hadith reading (+1), Dhikr-only completion, and mixed daily progression", () => {
    // Pure Dhikr-only daily completion keeps Quran learningTotals untouched
    let dhikrOnly = createFreshDailyState(DAY_1);
    for (let i = 0; i < 330; i++) {
      dhikrOnly = recordDhikrRepetition(dhikrOnly, "subhanallah_wabihamdihi", DAY_1).state;
    }
    expect(dhikrOnly.today.drops).toBe(10);
    expect(dhikrOnly.today.completed).toBe(true);
    expect(dhikrOnly.learningTotals.hifzSessions).toBe(0);
    expect(dhikrOnly.learningTotals.distinctAyahsStudied).toBe(0);

    // Mixed activities contributing to the same seed
    let mixed = createFreshDailyState(DAY_1);
    mixed = recordHadithRead(mixed, "67:1", DAY_1).state; // +1
    mixed = recordHadithRead(mixed, "67:1", DAY_1).state; // dup -> +0
    expect(mixed.today.drops).toBe(1);
    expect(mixed.hadithTotals.articlesRead).toBe(1);

    for (const vk of ["67:1", "67:2"]) {
      mixed = recordStudiedAyahProgress(mixed, vk, DAY_1).state; // +2
    }
    mixed = applyRewardEvent(
      mixed,
      {
        eventId: buildRevisionBatchEventId("2026-12-10", "r1"),
        category: "revision",
        meaningfulUnits: 2,
        summaryLabel: "Revision",
      },
      DAY_1,
    ).state; // +2
    mixed = applyRewardEvent(
      mixed,
      {
        eventId: buildExamSessionEventId("lab-1"),
        category: "exam",
        meaningfulUnits: 3,
        summaryLabel: "Memory Lab",
      },
      DAY_1,
    ).state; // +2
    mixed = applyRewardEvent(
      mixed,
      {
        eventId: buildKhatamJuzEventId("ramadan", 29),
        category: "khatam",
        meaningfulUnits: 1,
        summaryLabel: "Juz 29",
      },
      DAY_1,
    ).state; // +3 -> total 10!

    expect(mixed.today.drops).toBe(10);
    expect(mixed.today.completed).toBe(true);
    const contrib = selectActivityContributionBreakdown(mixed);
    expect(contrib.hadith + contrib.hifz + contrib.revision + contrib.exam + contrib.khatam).toBe(10);
  });

  it("6-11. Partial activity maintains independent activityStreak; 10/10 completes 1 tree visible only after rollover", () => {
    let state = createFreshDailyState(DAY_1);

    // Day 1: ONLY 1 listening ayah (+1/10 drops — partial day, incomplete tree!)
    state = recordListeningProgress(
      state,
      { verseKey: "67:1", deltaSeconds: 2, ayahCompleted: true },
      DAY_1,
    ).state;
    expect(state.today.drops).toBe(1);
    expect(selectActivityStreak(state).current).toBe(1);
    expect(state.completedTrees).toHaveLength(0);

    // Day 2: Incomplete Day 1 does NOT mint a completed tree, yet activityStreak remains 1!
    state = rolloverIfNewDay(state, DAY_2);
    expect(state.today.drops).toBe(0);
    expect(selectHistoricalForest(state).totalHistoricalTrees).toBe(0);
    expect(selectActivityStreak(state).current).toBe(1);

    // Complete Day 2 tree via Khatam (+3) + 2 exams (+4) + 2 revisions (+4 clamped to 3 = 10)
    state = applyRewardEvent(
      state,
      { eventId: "d2:k1", category: "khatam", meaningfulUnits: 1, summaryLabel: "Juz 1" },
      DAY_2,
    ).state;
    state = applyRewardEvent(
      state,
      { eventId: "d2:e1", category: "exam", meaningfulUnits: 3, summaryLabel: "Lab 1" },
      DAY_2,
    ).state;
    state = applyRewardEvent(
      state,
      { eventId: "d2:e2", category: "exam", meaningfulUnits: 3, summaryLabel: "Lab 2" },
      DAY_2,
    ).state;
    state = applyRewardEvent(
      state,
      { eventId: "d2:r1", category: "revision", meaningfulUnits: 2, summaryLabel: "Rev 1" },
      DAY_2,
    ).state;
    state = applyRewardEvent(
      state,
      { eventId: "d2:r2", category: "revision", meaningfulUnits: 2, summaryLabel: "Rev 2" },
      DAY_2,
    ).state;

    expect(state.today.drops).toBe(10);
    expect(state.today.completed).toBe(true);
    // Activity streak incremented independently on consecutive active Day 2 (2 != 1 tree)
    expect(selectActivityStreak(state).current).toBe(2);
    expect(state.treeCompletionStats.totalCompletedTrees).toBe(1);

    // Today's completed tree remains on Today's Tree and MUST NOT appear in My Forest yet
    expect(selectTodayTree(state).completed).toBe(true);
    expect(selectHistoricalForest(state).totalHistoricalTrees).toBe(0);

    // Extra Dhikr post-10 continues counting phrase-specifically without spawning a 2nd tree
    for (let i = 0; i < 33; i++) {
      state = recordDhikrRepetition(state, "astaghfirullah", DAY_2).state;
    }
    state = recordDhikrRepetition(state, "subhanallah_wabihamdihi", DAY_2).state;
    expect(state.dhikr.todayCount).toBe(34);
    expect(state.dhikr.countsByPhrase?.astaghfirullah).toBe(33);
    expect(state.dhikr.countsByPhrase?.subhanallah_wabihamdihi).toBe(1);
    expect(state.completedTrees).toHaveLength(1);

    // Undo after tap maintains anti-farming highestCreditedCycle and phrase count
    state = undoLastDhikrRepetition(state, DAY_2);
    expect(state.dhikr.countsByPhrase?.subhanallah_wabihamdihi).toBe(0);
    expect(state.dhikr.currentCycleTaps).toBe(0);

    // Rollover to Day 3: Yesterday's completed tree enters My Forest once; Day 3 starts at 0
    state = rolloverIfNewDay(state, DAY_3);
    expect(state.today.date).toBe("2026-12-12");
    expect(state.today.drops).toBe(0);
    expect(selectHistoricalForest(state).totalHistoricalTrees).toBe(1);
    expect(selectHistoricalForest(state).trees[0]?.completionDate).toBe("2026-12-11");
  });

  it("12-14. Auto-consumes streak freezes on missed days without minting trees; historical trees survive resets", () => {
    let state = createFreshDailyState(DAY_1);
    // Complete Day 1 cleanly
    for (let i = 0; i < 330; i++) {
      state = recordDhikrRepetition(state, "subhanallah_wabihamdihi", DAY_1).state;
    }
    state = rolloverIfNewDay(state, DAY_2); // Active Day 1 done; now Day 2 morning (streak=1, freezes=2, forest=1)
    expect(selectHistoricalForest(state).totalHistoricalTrees).toBe(1);
    expect(selectRemainingFreezes(state).remaining).toBe(2);

    // User misses Day 2 and Day 3 (2 full missed days) and returns on Day 5 (2026-12-14)
    state = rolloverIfNewDay(state, DAY_5);
    // Days 2026-12-11 & 2026-12-12 consume both freezes; 2026-12-13 resets streak!
    expect(selectRemainingFreezes(state).remaining).toBe(0);
    expect(selectRemainingFreezes(state).usedDates).toEqual(["2026-12-11", "2026-12-12"]);
    expect(selectActivityStreak(state).current).toBe(0);
    expect(selectActivityStreak(state).longest).toBe(1);
    // Frozen days NEVER mint a tree; historical tree from Day 1 survives intact!
    expect(selectHistoricalForest(state).totalHistoricalTrees).toBe(1);

    // Verify 1 single missed day scenario specifically preserves streak & consumes 1 freeze:
    let singleMiss = createFreshDailyState(DAY_1);
    singleMiss = recordHadithRead(singleMiss, "67:1", DAY_1).state; // Active Day 1 -> streak=1
    singleMiss = rolloverIfNewDay(singleMiss, DAY_3); // Skipped DAY_2 (1 missed day)
    expect(selectActivityStreak(singleMiss).current).toBe(1);
    expect(selectRemainingFreezes(singleMiss).remaining).toBe(1);
    expect(selectRemainingFreezes(singleMiss).usedDates).toEqual(["2026-12-11"]);
    expect(selectHistoricalForest(singleMiss).totalHistoricalTrees).toBe(0);
  });

  it("15-16. Preserves private intentions cleanly, supports v1/v2 -> v3 migration, and handles 500-tree forests", () => {
    let state = createFreshDailyState(DAY_1);
    state = updateTodayTreePersonalization(
      state,
      {
        customName: "Al-Mulk Sanctuary",
        privateIntention: "Memorize with steady tajwid before Fajr",
      },
      DAY_1,
    );
    expect(selectTodayTree(state).customName).toBe("Al-Mulk Sanctuary");
    expect(selectTodayTree(state).privateIntention).toBe(
      "Memorize with steady tajwid before Fajr",
    );

    // Legacy v1 -> v3 migration
    const v3FromLegacy = migrateLegacyOasisToV3({
      legacyDrops: 24,
      legacyTasbihTaps: 12,
      now: DAY_1,
    });
    expect(v3FromLegacy.completedTrees).toHaveLength(2);
    expect(v3FromLegacy.today.drops).toBe(4);
    expect(v3FromLegacy.activityStreak.freezesRemaining).toBe(2);

    // v2 -> v3 upgrade
    const v3FromV2 = upgradeV2ToV3(
      {
        version: 2,
        today: {
          date: "2026-12-10",
          speciesId: "ajwaPalm",
          variationSeed: 0.3,
          drops: 5,
          completed: false,
          contributions: { hifz: 4, dhikr: 1 },
        },
        completedTrees: [],
        treeStreak: { current: 2, longest: 4, lastCompletedDate: "2026-12-09" },
        dhikr: { totalRepetitions: 10, currentCycleTaps: 10, todayCount: 10, todayDate: "2026-12-10" },
        learningTotals: { hifzSessions: 2, revisionSessions: 0, examSessions: 1, khatamJuzCompleted: 0 },
      },
      DAY_1,
    );
    expect(v3FromV2.version).toBe(3);
    expect(v3FromV2.today.drops).toBe(5);
    expect(v3FromV2.activityStreak.current).toBe(2);
    expect(v3FromV2.activityStreak.freezesRemaining).toBe(2);
    expect(selectDailyCompletionHistory(v3FromLegacy).legacyTreesCount).toBe(2);

    // Multi-tab safe merge preserves freezes & distinct contributions
    const branchA = recordHadithRead(createFreshDailyState(DAY_1), "67:1", DAY_1).state;
    const branchB = applyRewardEvent(
      createFreshDailyState(DAY_1),
      { eventId: "tabB:exam", category: "exam", meaningfulUnits: 3, summaryLabel: "Lab" },
      DAY_1,
    ).state;
    const merged = mergeOasisStates(branchA, branchB);
    expect(merged.today.drops).toBe(3);

    // 50/100/500 forest scaling & hit test
    const records: OasisCompletedTreeRecord[] = Array.from({ length: 500 }, (_, idx) => ({
      treeId: `daily:synthetic-${idx}`,
      completionDate: "2026-11-01",
      isLegacy: false,
      speciesId: OASIS_SPECIES_CATALOG[idx % OASIS_SPECIES_CATALOG.length]!.id,
      slotIndex: idx,
      variationSeed: ((idx * 37) % 100) / 100,
      customName: null,
      privateIntention: null,
      contributingSummary: {
        hifz: 4,
        revision: 2,
        exam: 2,
        listen_ayah: 1,
        listen_duration: 1,
        hadith: 0,
        dhikr: 0,
        khatam: 0,
        legacy: 0,
      },
      dhikrCyclesContributed: 0,
      policyVersion: OASIS_POLICY_VERSION,
    }));
    const slots = buildHistoricalForestSlots(records);
    const visible = filterVisibleTreeSlots(slots, 3200, 1200, 150);
    expect(visible.length).toBeGreaterThan(0);
    expect(visible.length).toBeLessThan(15);
    const first = visible[0]!;
    const hit = hitTestTreeSlot(
      visible,
      first.worldX - 3200,
      Math.round(460 * first.groundYRatio) - 24,
      3200,
      460,
    );
    expect(hit?.treeId).toBe(first.treeId);

    // Suppress unused DAY_7 check cleanly
    expect(DAY_7 > DAY_5).toBe(true);
  });

  it("16. Volume 08 religious & stage integrity: species-independent stages & no unverified 33-count claims", () => {
    expect(GROWTH_STAGES).toHaveLength(11);
    expect(GROWTH_STAGES[0]?.nameEn).toBe("Seed");
    expect(GROWTH_STAGES[10]?.nameEn).toBe("Fully Grown");
    for (const s of GROWTH_STAGES) {
      expect(s.nameEn.toLowerCase()).not.toContain("pine");
      expect(s.nameEn.toLowerCase()).not.toContain("palm");
      expect(s.nameEn.toLowerCase()).not.toContain("jannah");
    }
    for (const phrase of DHIKR_PHRASES) {
      if (
        phrase.sourceNote.includes("6405") ||
        phrase.sourceNote.includes("3464") ||
        phrase.sourceNote.includes("3462") ||
        phrase.id === "astaghfirullah"
      ) {
        expect(phrase.recommendedReps).toBeNull();
      }
    }
  });

  it("17. Responsive tree framing keeps all 15 species and stages 0-10 inside canvas bounds across viewports", () => {
    expect(OASIS_SPECIES_CATALOG).toHaveLength(15);
    const viewports = [
      { label: "today-mobile", width: 288, height: 185, topMargin: 12 },
      { label: "today-desktop", width: 420, height: 210, topMargin: 12 },
      { label: "stage-mobile", width: 288, height: 240, topMargin: 12 },
      { label: "stage-desktop", width: 680, height: 360, topMargin: 12 },
      { label: "fullscreen-hud", width: 390, height: 780, topMargin: 62 },
    ];
    for (const species of OASIS_SPECIES_CATALOG) {
      for (let stage = 0; stage <= 10; stage++) {
        const fakeToday = createFreshDailyState(DAY_1).today;
        fakeToday.speciesId = species.id;
        fakeToday.drops = stage;
        const slot = buildSingleTodayTreeSlot(fakeToday);
        for (const vp of viewports) {
          const gy = Math.round(vp.height * slot.groundYRatio);
          const safeScale = computeSafeTreeScale(slot.scale, gy, vp.height, vp.width, {
            topMarginPx: vp.topMargin,
          });
          const crownTopY = gy - TREE_MAX_UNSCALED_CROWN_HEIGHT * safeScale;
          expect(crownTopY).toBeGreaterThanOrEqual(vp.topMargin - 0.5);
          expect(safeScale).toBeGreaterThanOrEqual(0.38);
          expect(safeScale).toBeLessThanOrEqual(slot.scale);
        }
      }
    }
  });

  it("18. Example Forest builds 30 deterministic multi-species preview trees without altering real state", () => {
    const baseState = createFreshDailyState(DAY_1);
    const previewTrees = buildExampleForestRecords("2026-12-12");
    expect(previewTrees).toHaveLength(30);
    const distinctSpecies = new Set(previewTrees.map((t) => t.speciesId));
    expect(distinctSpecies.size).toBe(15);
    expect(baseState.completedTrees).toHaveLength(0);
    expect(baseState.today.drops).toBe(0);
  });
});

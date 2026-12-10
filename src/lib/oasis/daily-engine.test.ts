import { describe, expect, it } from "vitest";

import {
  buildHistoricalForestSlots,
  buildSingleTodayTreeSlot,
  getGrowthMetrics,
  OASIS_SPECIES_CATALOG,
} from "./catalog";
import {
  applyRewardEvent,
  createFreshDailyState,
  getHistoricalCompletedTrees,
  mergeOasisStates,
  recordDhikrRepetition,
  rolloverIfNewDay,
  undoLastDhikrRepetition,
} from "./daily-engine";
import { filterVisibleTreeSlots, hitTestTreeSlot } from "./forest-controller";
import { migrateLegacyOasisToV2 } from "./migration";
import {
  buildExamSessionEventId,
  buildHifzSessionEventId,
  buildKhatamJuzEventId,
  buildRevisionBatchEventId,
  OASIS_POLICY_VERSION,
} from "./reward-policy";
import type { OasisCompletedTreeRecord, OasisStateV2 } from "./types";

const DAY_1 = new Date("2026-12-10T10:00:00");
const DAY_2 = new Date("2026-12-11T09:00:00");
const DAY_4 = new Date("2026-12-13T09:00:00");

describe("Jannah Oasis: One Day, One Tree Daily Engine", () => {
  it("1. New user starts today at stage 0/10 with deterministic assigned species", () => {
    const state = createFreshDailyState(DAY_1);
    expect(state.today.date).toBe("2026-12-10");
    expect(state.today.drops).toBe(0);
    expect(state.today.completed).toBe(false);
    expect(state.completedTrees).toHaveLength(0);
    expect(OASIS_SPECIES_CATALOG.some((s) => s.id === state.today.speciesId)).toBe(true);

    const todaySlot = buildSingleTodayTreeSlot(state.today);
    expect(todaySlot.stage).toBe(0);
    expect(todaySlot.species.id).toBe(state.today.speciesId);
  });

  it("2. Eligible learning activities grow today's tree and reject insufficient clicks", () => {
    let state = createFreshDailyState(DAY_1);

    // Reject < 2 ayahs studied
    const tooSmallHifz = applyRewardEvent(
      state,
      {
        eventId: buildHifzSessionEventId("2026-12-10", 67, "tiny"),
        category: "hifz",
        meaningfulUnits: 1,
        summaryLabel: "Too short",
      },
      DAY_1,
    );
    expect(tooSmallHifz.ineligible).toBe(true);
    expect(tooSmallHifz.state.today.drops).toBe(0);

    // Eligible Hifz +2
    const hifzRes = applyRewardEvent(
      state,
      {
        eventId: buildHifzSessionEventId("2026-12-10", 67, "s1"),
        category: "hifz",
        meaningfulUnits: 3,
        summaryLabel: "Hifz Al-Mulk",
      },
      DAY_1,
    );
    state = hifzRes.state;
    expect(hifzRes.awardedDrops).toBe(2);
    expect(state.today.drops).toBe(2);
    expect(state.today.contributions.hifz).toBe(2);

    // Eligible Exam +2 & Khatam +3
    state = applyRewardEvent(
      state,
      {
        eventId: buildExamSessionEventId("lab-1"),
        category: "exam",
        meaningfulUnits: 3,
        summaryLabel: "Memory Lab",
      },
      DAY_1,
    ).state;
    state = applyRewardEvent(
      state,
      {
        eventId: buildKhatamJuzEventId("ramadan", 29),
        category: "khatam",
        meaningfulUnits: 1,
        summaryLabel: "Juz 29",
      },
      DAY_1,
    ).state;
    expect(state.today.drops).toBe(7);
    expect(getGrowthMetrics(state.today.drops).currentStage).toBe(7);
  });

  it("3. Every 33 Dhikr repetitions earns +1 daily drop & maintains undo anti-farming", () => {
    let state = createFreshDailyState(DAY_1);
    for (let i = 0; i < 32; i++) {
      const r = recordDhikrRepetition(state, "subhanallah_wabihamdihi", DAY_1);
      state = r.state;
      expect(r.awardedDrops).toBe(0);
    }
    const thirtyThird = recordDhikrRepetition(state, "subhanallah_wabihamdihi", DAY_1);
    state = thirtyThird.state;
    expect(thirtyThird.reachedCycle).toBe(true);
    expect(thirtyThird.awardedDrops).toBe(1);
    expect(state.today.drops).toBe(1);
    expect(state.dhikr.highestCreditedCycle).toBe(1);

    // Undo tap #33 -> 32, then re-tap #33: must NOT award a second drop!
    state = undoLastDhikrRepetition(state, DAY_1);
    expect(state.dhikr.currentCycleTaps).toBe(32);
    const retap = recordDhikrRepetition(state, "subhanallah_wabihamdihi", DAY_1);
    state = retap.state;
    expect(retap.awardedDrops).toBe(0);
    expect(state.today.drops).toBe(1);
  });

  it("4-7. Mixed completion, post-10/10 daily cap, and duplicate event idempotency", () => {
    let state = createFreshDailyState(DAY_1);
    const initialSpecies = state.today.speciesId;

    // 2 Hifz (+4) + 1 Revision (+2) + 1 Khatam (+3) = 9
    state = applyRewardEvent(
      state,
      { eventId: "hifz:1", category: "hifz", meaningfulUnits: 2, summaryLabel: "Sabaq" },
      DAY_1,
    ).state;
    state = applyRewardEvent(
      state,
      { eventId: "hifz:2", category: "hifz", meaningfulUnits: 2, summaryLabel: "Sabaq 2" },
      DAY_1,
    ).state;
    state = applyRewardEvent(
      state,
      {
        eventId: buildRevisionBatchEventId("2026-12-10", "b0"),
        category: "revision",
        meaningfulUnits: 2,
        summaryLabel: "Sabqi",
      },
      DAY_1,
    ).state;
    state = applyRewardEvent(
      state,
      { eventId: "khatam:29", category: "khatam", meaningfulUnits: 1, summaryLabel: "Juz 29" },
      DAY_1,
    ).state;
    expect(state.today.drops).toBe(9);
    expect(state.today.speciesId).toBe(initialSpecies);

    // 33 Dhikr completes 10/10
    for (let i = 0; i < 33; i++) {
      state = recordDhikrRepetition(state, "astaghfirullah", DAY_1).state;
    }
    expect(state.today.drops).toBe(10);
    expect(state.today.completed).toBe(true);
    expect(state.treeStreak.current).toBe(1);
    expect(state.completedTrees).toHaveLength(1);
    // Still today -> excluded from historical My Forest until tomorrow!
    expect(getHistoricalCompletedTrees(state)).toHaveLength(0);

    // Post-10 learning still records stats & excess without minting 2nd tree
    const extraExam = applyRewardEvent(
      state,
      { eventId: "exam:extra", category: "exam", meaningfulUnits: 4, summaryLabel: "Extra lab" },
      DAY_1,
    );
    state = extraExam.state;
    expect(extraExam.awardedDrops).toBe(0);
    expect(extraExam.recordedExcess).toBe(2);
    expect(state.today.drops).toBe(10);
    expect(state.completedTrees).toHaveLength(1);
    expect(state.learningTotals.examSessions).toBe(1);

    // Duplicate event replay must do nothing
    const dup = applyRewardEvent(
      state,
      { eventId: "hifz:1", category: "hifz", meaningfulUnits: 2, summaryLabel: "Replay" },
      DAY_1,
    );
    expect(dup.duplicate).toBe(true);
    expect(dup.awardedDrops).toBe(0);
  });

  it("8-11. Midnight rollover moves yesterday into My Forest, skips incomplete days, and resets missed streaks", () => {
    // Complete Day 1
    let state = createFreshDailyState(DAY_1);
    const day1Species = state.today.speciesId;
    for (let i = 1; i <= 5; i++) {
      state = applyRewardEvent(
        state,
        { eventId: `d1:hifz:${i}`, category: "hifz", meaningfulUnits: 2, summaryLabel: "Study" },
        DAY_1,
      ).state;
    }
    expect(state.today.completed).toBe(true);

    // Rollover to Day 2: Day 1 tree enters historical Forest exactly once; Day 2 starts 0/10
    state = rolloverIfNewDay(state, DAY_2);
    expect(state.today.date).toBe("2026-12-11");
    expect(state.today.drops).toBe(0);
    expect(state.today.completed).toBe(false);
    expect(state.treeStreak.current).toBe(1);

    const historicalOnDay2 = getHistoricalCompletedTrees(state);
    expect(historicalOnDay2).toHaveLength(1);
    expect(historicalOnDay2[0]?.completionDate).toBe("2026-12-10");
    expect(historicalOnDay2[0]?.speciesId).toBe(day1Species);

    // Leave Day 2 incomplete (2 drops), then jump to Day 4 (missed Day 3)
    state = applyRewardEvent(
      state,
      { eventId: "d2:hifz:1", category: "hifz", meaningfulUnits: 2, summaryLabel: "Partial" },
      DAY_2,
    ).state;
    state = rolloverIfNewDay(state, DAY_4);

    expect(state.today.date).toBe("2026-12-13");
    expect(state.today.drops).toBe(0);
    // Incomplete Day 2 MUST NOT mint a tree; Day 1 tree stays permanently!
    expect(getHistoricalCompletedTrees(state)).toHaveLength(1);
    // Missed days reset current consecutive streak cleanly without deleting longest or trees
    expect(state.treeStreak.current).toBe(0);
    expect(state.treeStreak.longest).toBe(1);
  });

  it("12. Dhikr-only completion never inflates Quran learningTotals", () => {
    let state = createFreshDailyState(DAY_1);
    for (let i = 0; i < 330; i++) {
      state = recordDhikrRepetition(state, "subhanallah_alazim", DAY_1).state;
    }
    expect(state.today.drops).toBe(10);
    expect(state.today.completed).toBe(true);
    expect(state.learningTotals).toEqual({
      hifzSessions: 0,
      revisionSessions: 0,
      examSessions: 0,
      khatamJuzCompleted: 0,
    });
  });

  it("13. Non-destructive v1 -> v2 migration preserves legacy trees & <=9 residual without inventing dates", () => {
    const migrated = migrateLegacyOasisToV2({
      legacyDrops: 26,
      legacyTasbihTaps: 14,
      now: DAY_1,
    });
    expect(migrated.completedTrees).toHaveLength(2);
    expect(migrated.completedTrees.every((t) => t.isLegacy && t.completionDate === null)).toBe(true);
    expect(migrated.today.drops).toBe(6);
    expect(migrated.today.contributions.legacy).toBe(6);
    expect(migrated.treeStreak.current).toBe(0);
    expect(migrated.dhikr.currentCycleTaps).toBe(14);
    expect(getHistoricalCompletedTrees(migrated)).toHaveLength(2);
  });

  it("14. Multi-tab merge combines processed events & distinct category drops safely", () => {
    const base = createFreshDailyState(DAY_1);
    const tabA = applyRewardEvent(
      base,
      { eventId: "tabA:hifz", category: "hifz", meaningfulUnits: 2, summaryLabel: "Hifz" },
      DAY_1,
    ).state;
    const tabB = applyRewardEvent(
      base,
      { eventId: "tabB:exam", category: "exam", meaningfulUnits: 3, summaryLabel: "Exam" },
      DAY_1,
    ).state;

    const merged = mergeOasisStates(tabA, tabB);
    expect(merged.today.drops).toBe(4);
    expect(merged.today.contributions.hifz).toBe(2);
    expect(merged.today.contributions.exam).toBe(2);
    expect(merged.processedEventIds["tabA:hifz"]).toBeTruthy();
    expect(merged.processedEventIds["tabB:exam"]).toBeTruthy();
  });

  it("15-16. Species continuity across stages and 50/100/500 tree forest culling & hit-testing", () => {
    for (const count of [50, 100, 500]) {
      const records: OasisCompletedTreeRecord[] = Array.from({ length: count }, (_, idx) => ({
        treeId: `daily:synthetic-${idx}`,
        completionDate: idx < count - 5 ? "2026-11-01" : "2026-12-01",
        isLegacy: false,
        speciesId: OASIS_SPECIES_CATALOG[idx % OASIS_SPECIES_CATALOG.length]!.id,
        slotIndex: idx,
        variationSeed: ((idx * 37) % 100) / 100,
        contributingSummary: { hifz: 4, revision: 2, exam: 2, dhikr: 2, khatam: 0, legacy: 0 },
        dhikrCyclesContributed: 2,
        policyVersion: OASIS_POLICY_VERSION,
      }));

      const slots = buildHistoricalForestSlots(records);
      expect(slots).toHaveLength(count);
      const visible = filterVisibleTreeSlots(slots, 3200, 1200, 150);
      expect(visible.length).toBeGreaterThan(0);
      expect(visible.length).toBeLessThan(15);

      const firstVisible = visible[0]!;
      const screenX = firstVisible.worldX - 3200;
      const groundY = Math.round(460 * firstVisible.groundYRatio) - 24;
      const hit = hitTestTreeSlot(visible, screenX, groundY, 3200, 460);
      expect(hit?.treeId).toBe(firstVisible.treeId);
    }

    // State mock for TS compiler clarity
    const state: OasisStateV2 = createFreshDailyState(DAY_1);
    const s0 = buildSingleTodayTreeSlot(state.today);
    const s10 = buildSingleTodayTreeSlot({ ...state.today, drops: 10, completed: true });
    expect(s0.species.id).toBe(s10.species.id);
    expect(s0.stage).toBe(0);
    expect(s10.stage).toBe(10);
  });
});

import { describe, expect, it } from "vitest";

import {
  applyCircleSliceAction,
  buildGuidedPortionKey,
  calculateOasisProgress,
  computeGuidedSessionOutcome,
  computeKhatamGoalPlan,
  computeNextSm2Review,
  createOpenKhatamCircle,
  createSeededKhatamCircle,
  didModeProvideAssistance,
  formatReviewDueDate,
  GUIDED_SESSION_LEGACY_KEY,
  GUIDED_STAGES,
  HIFZ_SESSION_TRACKS,
  getCircleStats,
  getCumulativeConnectBounds,
  getJuzStartChapterId,
  getOasisForestSummary,
  getPausedGuidedSessions,
  getReviewChoiceLabel,
  isVerseDueForReview,
  loadActorGuidedSessionsMap,
  maskArabicForRecall,
  normalizeCircleId,
  normalizeGuidedStageId,
  removeGuidedSessionFromMap,
  resolveGuidedStorageKey,
  REVIEW_CHOICE_META,
  saveActorGuidedSessionsMap,
  selectBestGuidedSessionForChapter,
  upsertGuidedSessionInMap,
  type PersistedGuidedSession,
} from "@/lib/hifz-engine";

describe("maskArabicForRecall", () => {
  const sample = "تَبَـٰرَكَ ٱلَّذِى بِيَدِهِ ٱلْمُلْكُ";

  it("shows complete ayah in visible mode or when revealed", () => {
    expect(maskArabicForRecall(sample, "visible", false)).toEqual({
      isHidden: false,
      maskedRemainder: "",
      visiblePrefix: sample,
    });
    expect(maskArabicForRecall(sample, "blindfold", true).isHidden).toBe(false);
  });

  it("keeps opening two words in first-words mode", () => {
    const res = maskArabicForRecall(sample, "first-words", false);
    expect(res.visiblePrefix).toBe("تَبَـٰرَكَ ٱلَّذِى");
    expect(res.maskedRemainder).toBe("بِيَدِهِ ٱلْمُلْكُ");
    expect(res.isHidden).toBe(true);
  });

  it("masks all words in blindfold mode", () => {
    const res = maskArabicForRecall(sample, "blindfold", false);
    expect(res.visiblePrefix).toBe("");
    expect(res.maskedRemainder).toBe("••• ••• ••• •••");
    expect(res.isHidden).toBe(true);
  });
});

describe("computeNextSm2Review", () => {
  it("increases interval and mastery on good and mastered ratings", () => {
    const now = new Date("2026-12-09T12:00:00Z");
    const good = computeNextSm2Review(undefined, "good", now);
    expect(good.dropsEarned).toBe(1);
    expect(good.record.intervalDays).toBe(1);

    const mastered = computeNextSm2Review(good.record, "mastered", now);
    expect(mastered.dropsEarned).toBe(2);
    expect(mastered.record.masteryPercent).toBe(100);
    expect(mastered.record.intervalDays).toBeGreaterThanOrEqual(3);
  });

  it("resets repetition and awards 0 drops on again", () => {
    const now = new Date("2026-12-09T12:00:00Z");
    const again = computeNextSm2Review(
      {
        dueAt: now.toISOString(),
        easeFactor: 2.5,
        intervalDays: 6,
        lastRatedAt: now.toISOString(),
        masteryPercent: 90,
        repetitions: 3,
        verseKey: "67:1",
      },
      "again",
      now,
    );
    expect(again.dropsEarned).toBe(0);
    expect(again.record.intervalDays).toBe(1);
    expect(again.record.repetitions).toBe(0);
    expect(isVerseDueForReview(again.record, now)).toBe(true);
    expect(isVerseDueForReview(undefined, now)).toBe(false);
    expect(again.record.lastPracticeType).toBe("revision-needed");
  });

  it("distinguishes assisted vs independent recall without losing SM-2 scheduling", () => {
    const now = new Date("2026-12-10T10:00:00Z");
    const assisted = computeNextSm2Review(undefined, "good", now, {
      assisted: true,
      recallLevel: "blur",
    });
    expect(assisted.record.lastPracticeType).toBe("assisted-recall");
    expect(assisted.record.assistedCount).toBe(1);
    expect(assisted.record.independentCount).toBe(0);

    const independent = computeNextSm2Review(assisted.record, "good", now, {
      assisted: false,
      recallLevel: "blindfold",
    });
    expect(independent.record.lastPracticeType).toBe("independent-recall");
    expect(independent.record.independentCount).toBe(1);
    expect(independent.record.assistedCount).toBe(1);
  });

  it("defines 4 traditional guided stages (Listen, Repeat, Recall, Connect) and cumulative bounds", () => {
    expect(GUIDED_STAGES.map((stage) => stage.id)).toEqual([
      "listen",
      "repeat",
      "recall",
      "connect",
    ]);
    expect(normalizeGuidedStageId("understand")).toBe("repeat");
    expect(normalizeGuidedStageId("memorise")).toBe("repeat");
    expect(normalizeGuidedStageId("verify")).toBe("connect");
    expect(normalizeGuidedStageId("retain")).toBe("connect");

    expect(getCumulativeConnectBounds(1, 3, 1)).toEqual({ from: 1, to: 1, isRangeLink: false });
    expect(getCumulativeConnectBounds(1, 3, 2)).toEqual({ from: 1, to: 2, isRangeLink: true });
    expect(getCumulativeConnectBounds(1, 3, 3)).toEqual({ from: 1, to: 3, isRangeLink: true });
    // Flexible 4-ayah connection grouping for longer Surahs/portions
    expect(getCumulativeConnectBounds(1, 30, 5)).toEqual({ from: 5, to: 5, isRangeLink: false });
    expect(getCumulativeConnectBounds(1, 30, 6)).toEqual({ from: 5, to: 6, isRangeLink: true });
    expect(getCumulativeConnectBounds(1, 30, 8)).toEqual({ from: 5, to: 8, isRangeLink: true });

    const outcome = computeGuidedSessionOutcome(
      {
        track: "sabaq",
        studiedKeys: ["67:1", "67:2"],
        assistedKeys: ["67:2"],
        independentKeys: ["67:1"],
        revisionKeys: ["67:3"],
        skippedStages: ["repeat"],
      },
      {
        "67:1": {
          verseKey: "67:1",
          intervalDays: 3,
          easeFactor: 2.54,
          repetitions: 2,
          masteryPercent: 64,
          lastRatedAt: "2026-12-10T10:00:00Z",
          dueAt: "2026-12-13T10:00:00Z",
        },
        "67:3": {
          verseKey: "67:3",
          intervalDays: 1,
          easeFactor: 2.3,
          repetitions: 0,
          masteryPercent: 15,
          lastRatedAt: "2026-12-10T10:00:00Z",
          dueAt: "2026-12-11T10:00:00Z",
        },
      },
      ["67:1", "67:2", "67:3"],
    );

    expect(outcome).toEqual({
      ayahsStudied: 3,
      independentRecalls: 1,
      assistedRecalls: 1,
      revisionNeeded: 1,
      skippedStageCount: 1,
      nextScheduledDays: 1,
    });

    expect(HIFZ_SESSION_TRACKS.map((t) => [t.id, t.suggestedAyahs, t.suggestedRepetitions])).toEqual([
      ["sabaq", 3, 5],
      ["sabqi", 5, 3],
      ["manzil", 7, 1],
    ]);
  });
});

describe("calculateOasisProgress & circles", () => {
  it("computes trees planted and stage progression cleanly", () => {
    const oasis = calculateOasisProgress(25);
    expect(oasis.treesPlanted).toBe(2);
    expect(oasis.currentTreeDrops).toBe(5);
    expect(oasis.dropsToNextTree).toBe(5);
    expect(oasis.stageIndex).toBe(2);

    const forest = getOasisForestSummary(2, 5);
    expect(forest.level).toBe(2);
    expect(forest.biomeTitle).toBe("Emergent Grove");
    expect(forest.streakBonusTrees).toBe(1);
    expect(forest.forestTreeCount).toBe(3);

    const highForest = getOasisForestSummary(4, 14);
    expect(highForest.level).toBe(4);
    expect(highForest.forestTreeCount).toBe(8);

    const peakForest = getOasisForestSummary(10, 21);
    expect(peakForest.level).toBe(5);
    expect(peakForest.biomeTitle).toBe("Steadfast Canopy");
    expect(peakForest.tiers).toHaveLength(5);
    expect(peakForest.tiers.every((t) => t.unlocked)).toBe(true);
  });

  it("computes seeded khatam circle counts accurately", () => {
    const circle = createSeededKhatamCircle();
    const stats = getCircleStats(circle);
    expect(stats.total).toBe(30);
    expect(stats.completed).toBe(11);
    expect(stats.claimed).toBe(3);
    expect(stats.open).toBe(16);

    expect(getJuzStartChapterId(29)).toBe(67);
    expect(getJuzStartChapterId(30)).toBe(78);

    const plan = computeKhatamGoalPlan(circle, "Faisal T.", 10);
    expect(plan.remainingJuz).toBe(19);
    expect(plan.dailyPagesNeeded).toBe(38);
    expect(plan.directedJuz?.juz).toBe(29);
    expect(plan.directedChapterId).toBe(67);
    expect(plan.recommendedGoalPayload).toEqual({
      category: "QURAN",
      period: "daily",
      targetAmount: 38,
      type: "PAGES",
    });
  });

  it("normalizes circle codes and applies claim/complete/release transitions cleanly", () => {
    expect(normalizeCircleId(" Family Khatam 1447! ")).toBe("family-khatam-1447");
    let openCircle = createOpenKhatamCircle("family-khatam", "Family Khatam");
    expect(getCircleStats(openCircle).open).toBe(30);

    openCircle = applyCircleSliceAction(openCircle, {
      action: "claim",
      juzNumber: 9,
      participantName: "Faisal",
    });
    expect(openCircle.slices[8].status).toBe("claimed");
    expect(openCircle.slices[8].claimedBy).toBe("Faisal");

    openCircle = applyCircleSliceAction(openCircle, {
      action: "complete",
      juzNumber: 9,
      participantName: "Faisal",
    });
    expect(openCircle.slices[8].status).toBe("completed");

    openCircle = applyCircleSliceAction(openCircle, {
      action: "release",
      juzNumber: 9,
    });
    expect(openCircle.slices[8].status).toBe("open");
    expect(openCircle.slices[8].claimedBy).toBeNull();
  });

  it("persists multiple paused guided sessions across different Surahs without overwriting", () => {
    const emptyLog = {
      track: "sabaq" as const,
      studiedKeys: ["67:1"],
      assistedKeys: [],
      independentKeys: [],
      revisionKeys: [],
      skippedStages: [],
    };
    const mulkKey = buildGuidedPortionKey(67, 1, 3);
    const jummahKey = buildGuidedPortionKey(62, 1, 4);

    const s1: PersistedGuidedSession = {
      portionKey: mulkKey,
      chapterId: 67,
      studioMode: "guided",
      sessionId: "g-67",
      sessionTrack: "sabaq",
      guidedRecallMethod: "first-words",
      guidedRunning: true,
      guidedCompleted: false,
      stageId: "connect",
      guidedStageIdx: 3,
      currentAyahNumber: 2,
      repetitionsCompleted: 3,
      connectedUpToAyah: 2,
      rangeStart: 1,
      rangeEnd: 3,
      loopTarget: 5,
      practiceLog: emptyLog,
      consistencyLogged: false,
      updatedAt: "2026-12-12T10:00:00Z",
    };
    const s2: PersistedGuidedSession = {
      ...s1,
      portionKey: jummahKey,
      chapterId: 62,
      sessionId: "g-62",
      stageId: "repeat",
      guidedStageIdx: 1,
      currentAyahNumber: 2,
      rangeStart: 1,
      rangeEnd: 4,
      updatedAt: "2026-12-12T11:00:00Z",
    };

    let store = upsertGuidedSessionInMap({}, s1);
    store = upsertGuidedSessionInMap(store, s2);

    expect(Object.keys(store)).toHaveLength(2);
    expect(selectBestGuidedSessionForChapter(store, 67)?.stageId).toBe("connect");
    expect(selectBestGuidedSessionForChapter(store, 62)?.stageId).toBe("repeat");
    expect(getPausedGuidedSessions(store, jummahKey).map((x) => x.chapterId)).toEqual([67]);

    store = removeGuidedSessionFromMap(store, jummahKey);
    expect(selectBestGuidedSessionForChapter(store, 67)?.portionKey).toBe(mulkKey);
    expect(selectBestGuidedSessionForChapter(store, 62)).toBeNull();

    // Actor isolation on shared browser: guest, user-a, user-b remain independent
    const backing = new Map<string, string>();
    const storageMock = {
      getItem: (k: string) => backing.get(k) ?? null,
      setItem: (k: string, v: string) => void backing.set(k, v),
      removeItem: (k: string) => void backing.delete(k),
    };
    // Legacy guest session migrates additively only into guest without leaking into user-a or user-b
    storageMock.setItem(
      GUIDED_SESSION_LEGACY_KEY,
      JSON.stringify({
        chapterId: 1,
        rangeStart: 1,
        rangeEnd: 3,
        stageId: "understand",
        currentAyahNumber: 2,
        guidedRunning: true,
        practiceLog: {
          studiedKeys: ["1:1"],
          assistedKeys: ["1:1"],
          independentKeys: [],
          revisionKeys: [],
          skippedStages: [],
        },
      }),
    );

    const guestLoaded = loadActorGuidedSessionsMap("guest", storageMock);
    expect(Object.keys(guestLoaded)).toEqual(["1:1-3"]);
    expect(guestLoaded["1:1-3"].stageId).toBe("repeat");
    expect(guestLoaded["1:1-3"].practiceLog.assistedKeys).toEqual(["1:1"]);
    expect(storageMock.getItem(GUIDED_SESSION_LEGACY_KEY)).toBeTruthy();

    expect(loadActorGuidedSessionsMap("user-a-hash", storageMock)).toEqual({});
    saveActorGuidedSessionsMap("user-a-hash", { [mulkKey]: s1 }, storageMock);
    saveActorGuidedSessionsMap("user-b-hash", { [jummahKey]: s2 }, storageMock);

    expect(resolveGuidedStorageKey("user-a-hash")).not.toBe(resolveGuidedStorageKey("user-b-hash"));
    expect(Object.keys(loadActorGuidedSessionsMap("user-a-hash", storageMock))).toEqual([mulkKey]);
    expect(Object.keys(loadActorGuidedSessionsMap("user-b-hash", storageMock))).toEqual([jummahKey]);
    expect(Object.keys(loadActorGuidedSessionsMap("guest", storageMock))).toEqual(["1:1-3"]);
  });

  it("maps natural self-assessment labels to SM-2 enums and preserves assistance across modes", () => {
    expect(REVIEW_CHOICE_META.map((c) => c.label)).toEqual([
      "I need more practice",
      "I remembered with difficulty",
      "I remembered correctly",
      "I remembered confidently",
    ]);
    expect(getReviewChoiceLabel("mastered")).toBe("I remembered confidently");
    const now = new Date("2026-12-11T10:00:00Z");
    const easy = computeNextSm2Review(undefined, "mastered", now, {
      assisted: false,
      recallLevel: "blindfold",
    });
    expect(easy.record.intervalDays).toBe(4);
    expect(easy.record.lastPracticeType).toBe("independent-recall");
    expect(formatReviewDueDate(easy.record.dueAt, easy.record.intervalDays)).toContain("(4d)");

    expect(didModeProvideAssistance("blindfold")).toBe(false);
    expect(didModeProvideAssistance("first-words")).toBe(true);
    expect(didModeProvideAssistance("blur")).toBe(true);
    expect(didModeProvideAssistance("visible")).toBe(true);
  });
});

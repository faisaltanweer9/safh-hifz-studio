import { describe, expect, it } from "vitest";

import type { VerseReviewRecord } from "@/lib/hifz-engine";
import type { ExerciseAttemptRecord } from "@/lib/hifz-exam";
import { createFreshDailyState, recordHadithRead, recordListeningProgress, rolloverIfNewDay } from "@/lib/oasis/daily-engine";
import { aggregateLearningActivity, buildConsistencyHeatmap } from "./activity-aggregation";
import { applyActivityToDailyPlan, buildAdaptiveDailyPlan } from "./daily-plan";
import {
  buildMemoryLabPerformance,
  classifyQuranCoverageTiers,
  selectPersonalProgressSnapshot,
} from "./progress-selectors";

const DAY_1 = new Date("2026-12-10T10:00:00");
const DAY_3 = new Date("2026-12-12T10:00:00");

describe("Volume 05 Today & Personal Progress", () => {
  it("prioritizes due revision over heavy new memorisation backlog in Adaptive Daily Plan", () => {
    const overdueReviews: Record<string, VerseReviewRecord> = {};
    for (let i = 1; i <= 12; i++) {
      overdueReviews[`67:${i}`] = {
        verseKey: `67:${i}`,
        intervalDays: 1,
        easeFactor: 2.3,
        repetitions: 1,
        masteryPercent: 45,
        lastRatedAt: "2026-12-08T09:00:00Z",
        dueAt: "2026-12-09T09:00:00Z",
      };
    }

    const activePlan = buildAdaptiveDailyPlan({
      date: "2026-12-10",
      profile: "active-hifz",
      budgetMinutes: 15,
      activeChapterId: 67,
      reviews: overdueReviews,
      nowMs: DAY_1.getTime(),
    });

    // Heavy revision backlog (>= 10 due) suppresses Sabaq new ayahs and puts Sabqi first
    expect(activePlan.items[0]?.category).toBe("sabqi");
    expect(activePlan.items.some((i) => i.category === "sabaq")).toBe(false);

    // Reader without memorisation history gets clean reading & listening focus
    const readerPlan = buildAdaptiveDailyPlan({
      date: "2026-12-10",
      profile: "reader",
      budgetMinutes: 15,
      activeChapterId: 18,
      reviews: {},
      nowMs: DAY_1.getTime(),
    });
    expect(readerPlan.items).toHaveLength(1);
    expect(readerPlan.items[0]?.category).toBe("reading-listening");
    expect(readerPlan.items[0]?.targetChapterId).toBe(18);
  });

  it("distinguishes 5 coverage tiers without counting single MCQ/reading as retained", () => {
    const now = DAY_1.getTime();
    const reviews: Record<string, VerseReviewRecord> = {
      "67:1": {
        verseKey: "67:1",
        intervalDays: 6,
        easeFactor: 2.5,
        repetitions: 2,
        masteryPercent: 90,
        lastRatedAt: "2026-12-09T09:00:00Z",
        dueAt: "2026-12-15T09:00:00Z",
        independentCount: 2,
      },
      "67:2": {
        verseKey: "67:2",
        intervalDays: 1,
        easeFactor: 2.4,
        repetitions: 1,
        masteryPercent: 85, // < 2 repetitions & < 3d -> NOT yet retained!
        lastRatedAt: "2026-12-10T09:00:00Z",
        dueAt: "2026-12-11T09:00:00Z",
        lastPracticeType: "independent-recall",
        independentCount: 1,
      },
      "67:3": {
        verseKey: "67:3",
        intervalDays: 1,
        easeFactor: 2.2,
        repetitions: 0,
        masteryPercent: 40,
        lastRatedAt: "2026-12-08T09:00:00Z",
        dueAt: "2026-12-09T09:00:00Z",
        lastPracticeType: "assisted-recall",
      },
    };

    const tiers = classifyQuranCoverageTiers(reviews, now);
    expect(tiers.retained).toBe(1);
    expect(tiers.independentlyRecalled).toBe(1);
    expect(tiers.studied).toBe(1);
    expect(tiers.dueForRevision).toBe(1);
    expect(tiers.notStarted).toBe(6233);
  });

  it("computes Memory Lab accuracy strictly from eligible answers and discloses 0 attempts honestly", () => {
    const empty = buildMemoryLabPerformance([]);
    expect(empty.overallAccuracyDisplay).toBe("No attempts yet");
    expect(empty.hasAnyAttempts).toBe(false);

    const attempts: ExerciseAttemptRecord[] = [
      {
        attemptId: "a1",
        questionId: "q1",
        exerciseType: "verse-builder",
        verseKeys: ["67:1"],
        outcome: "correct",
        evidenceType: "assisted-reconstruction",
        hintsUsed: 1,
        revealedBeforeAnswer: false,
        audioAssisted: false,
        isFirstAttempt: true,
        timestamp: "2026-12-10T10:00:00Z",
        sessionId: "s1",
      },
      {
        attemptId: "a2",
        questionId: "q2",
        exerciseType: "recite-memory",
        verseKeys: ["67:2"],
        outcome: "uncertain",
        evidenceType: "experimental-speech",
        hintsUsed: 0,
        revealedBeforeAnswer: false,
        audioAssisted: false,
        isFirstAttempt: true,
        timestamp: "2026-12-10T10:01:00Z",
        sessionId: "s1",
      },
    ];

    const perf = buildMemoryLabPerformance(attempts);
    expect(perf.overallAccuracyDisplay).toBe("100%");
    const vb = perf.byExercise.find((e) => e.exerciseType === "verse-builder");
    expect(vb?.assistedCount).toBe(1);
    expect(vb?.accuracyDisplay).toBe("100%");
    const speech = perf.byExercise.find((e) => e.exerciseType === "recite-memory");
    expect(speech?.uncertainCount).toBe(1);
    expect(speech?.isSpeechExperimental).toBe(true);
    expect(speech?.accuracyDisplay).toBe("No attempts yet");
  });

  it("distinguishes frozen streak days from active learning days in heatmap & aggregation", () => {
    let oasis = createFreshDailyState(DAY_1);
    oasis = recordHadithRead(oasis, "67:1", DAY_1).state;
    oasis = recordListeningProgress(
      oasis,
      { verseKey: "67:1", deltaSeconds: 2, ayahCompleted: true },
      DAY_1,
    ).state;
    // Skip DAY_2 (2026-12-11) -> triggers freeze on 2026-12-11
    oasis = rolloverIfNewDay(oasis, DAY_3);

    const cells = buildConsistencyHeatmap(oasis, {}, DAY_3, 14);
    const frozenCell = cells.find((c) => c.dateKey === "2026-12-11");
    const activeCell = cells.find((c) => c.dateKey === "2026-12-10");
    expect(frozenCell?.frozen).toBe(true);
    expect(frozenCell?.eventsCount).toBe(0);
    expect(activeCell?.eventsCount).toBeGreaterThan(0);

    const agg7 = aggregateLearningActivity(oasis, {}, "7d", DAY_3);
    expect(agg7.activeDaysCount).toBe(1);
    expect(agg7.hasSufficientData).toBe(true);

    const snapshot = selectPersonalProgressSnapshot({
      reviews: {},
      activityLog: {},
      oasisState: oasis,
      attempts: [],
      nowMs: DAY_3.getTime(),
    });
    expect(snapshot.overview.currentActivityStreak).toBe(1);
    expect(snapshot.overview.remainingFreezes).toBe(1);
    expect(snapshot.oasisHistory.frozenDaysCount).toBe(1);
  });

  it("auto-recognises qualifying canonical activity in daily plan while preserving skipped items", () => {
    const basePlan = buildAdaptiveDailyPlan({
      date: "2026-12-10",
      profile: "active-hifz",
      budgetMinutes: 15,
      activeChapterId: 67,
      reviews: {},
      nowMs: DAY_1.getTime(),
    });

    const withSkipped = {
      ...basePlan,
      items: basePlan.items.map((item) =>
        item.category === "memory-lab" ? { ...item, status: "skipped" as const } : item,
      ),
    };

    const matched = applyActivityToDailyPlan(withSkipped, {
      date: "2026-12-10",
      todayCategories: new Set(["exam", "hifz", "listen_ayah"]),
    });

    const labItem = matched.items.find((i) => i.category === "memory-lab");
    const sabaqItem = matched.items.find((i) => i.category === "sabaq");
    const listenItem = matched.items.find((i) => i.category === "reading-listening");

    expect(labItem?.status).toBe("skipped"); // Preserved user skip!
    expect(sabaqItem?.status).toBe("completed");
    expect(listenItem?.status).toBe("completed");
  });

  it("prioritizes due or struggled continuous portion assessments in Adaptive Daily Plan without fabricating ayah mastery", () => {
    const portionPlan = buildAdaptiveDailyPlan({
      date: "2026-12-10",
      profile: "active-hifz",
      budgetMinutes: 20,
      activeChapterId: 67,
      reviews: {},
      portionLogs: [
        {
          id: "portion-test-1",
          portionKey: "surah:78:1-40",
          portionLabel: "78. An-Naba (All 40 ayahs)",
          chapterId: 78,
          startVerse: 1,
          endVerse: 40,
          verseCount: 40,
          recallMode: "blindfold",
          assisted: false,
          selfAssessment: "hard",
          mistakeVerseKeys: ["78:18"],
          reviewedAt: "2026-12-09T10:00:00Z",
          recommendedNextReviewAt: "2026-12-12T10:00:00Z",
          recommendedDays: 3,
        },
      ],
      nowMs: DAY_1.getTime(),
    });

    const manzilTask = portionPlan.items.find((item) => item.category === "manzil");
    expect(manzilTask).toBeDefined();
    expect(manzilTask?.targetRoute).toBe("/revision");
    expect(manzilTask?.targetChapterId).toBe(78);
    expect(manzilTask?.title).toContain("An-Naba");
    expect(classifyQuranCoverageTiers({}, DAY_1.getTime()).retained).toBe(0);
  });

  it("aligns beginner default Surah, includes Sabaq in 5-minute budget, and scopes completion to matching Surah", () => {
    const fiveMinPlan = buildAdaptiveDailyPlan({
      date: "2026-12-10",
      profile: "beginner",
      budgetMinutes: 5,
      activeChapterId: 1,
      reviews: {},
      nowMs: DAY_1.getTime(),
    });
    expect(fiveMinPlan.items.some((i) => i.category === "sabaq")).toBe(true);
    expect(fiveMinPlan.items[0]?.targetChapterId).toBe(1);

    const mulkDueReviews: Record<string, VerseReviewRecord> = {
      "67:1": {
        verseKey: "67:1",
        intervalDays: 1,
        easeFactor: 2.5,
        repetitions: 1,
        masteryPercent: 45,
        lastRatedAt: "2026-12-08T09:00:00Z",
        dueAt: "2026-12-09T09:00:00Z",
      },
    };
    const mulkPlan = buildAdaptiveDailyPlan({
      date: "2026-12-10",
      profile: "active-hifz",
      budgetMinutes: 15,
      activeChapterId: 67,
      reviews: mulkDueReviews,
      nowMs: DAY_1.getTime(),
    });

    // Rating an unrelated Surah (1: Al-Fatihah) must NOT auto-complete Surah 67 (Al-Mulk) revision
    const afterUnrelated = applyActivityToDailyPlan(mulkPlan, {
      date: "2026-12-10",
      todayCategories: new Set(["revision"]),
      ratedDueOrRecentToday: true,
      revisedChapters: new Set([1]),
      studiedChapters: new Set([1]),
    });
    expect(afterUnrelated.items.find((i) => i.category === "sabqi")?.status).toBe("pending");

    const afterMatching = applyActivityToDailyPlan(mulkPlan, {
      date: "2026-12-10",
      todayCategories: new Set(["revision"]),
      ratedDueOrRecentToday: true,
      revisedChapters: new Set([67]),
    });
    expect(afterMatching.items.find((i) => i.category === "sabqi")?.status).toBe("completed");

    // Verse-range scoped portion (e.g. 78:1-5) must require matching verses inside range
    const scopedPlan = buildAdaptiveDailyPlan({
      date: "2026-12-10",
      profile: "active-hifz",
      budgetMinutes: 15,
      activeChapterId: 78,
      reviews: {},
      portionLogs: [
        {
          id: "p-range-1",
          portionKey: "surah:78:1-5",
          portionLabel: "78. An-Naba (1–5)",
          chapterId: 78,
          startVerse: 1,
          endVerse: 5,
          verseCount: 5,
          recallMode: "blindfold",
          assisted: false,
          selfAssessment: "hard",
          mistakeVerseKeys: [],
          reviewedAt: "2026-12-09T10:00:00Z",
          recommendedNextReviewAt: "2026-12-10T09:00:00Z",
          recommendedDays: 1,
        },
      ],
      nowMs: DAY_1.getTime(),
    });
    const afterOutsideRange = applyActivityToDailyPlan(scopedPlan, {
      date: "2026-12-10",
      todayCategories: new Set(["revision"]),
      revisedChapters: new Set([78]),
      revisedVerseKeys: new Set(["78:25"]),
    });
    expect(afterOutsideRange.items.find((i) => i.category === "manzil")?.status).toBe("pending");

    const afterInsideRange = applyActivityToDailyPlan(scopedPlan, {
      date: "2026-12-10",
      todayCategories: new Set(["revision"]),
      revisedChapters: new Set([78]),
      revisedVerseKeys: new Set(["78:3"]),
    });
    expect(afterInsideRange.items.find((i) => i.category === "manzil")?.status).toBe("completed");
  });
});

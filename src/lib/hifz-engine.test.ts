import { describe, expect, it } from "vitest";

import {
  applyCircleSliceAction,
  calculateOasisProgress,
  computeKhatamGoalPlan,
  computeNextSm2Review,
  createOpenKhatamCircle,
  createSeededKhatamCircle,
  getCircleStats,
  getJuzStartChapterId,
  getOasisForestSummary,
  isVerseDueForReview,
  maskArabicForRecall,
  normalizeCircleId,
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
});

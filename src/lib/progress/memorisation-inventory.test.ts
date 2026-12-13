import { describe, expect, it } from "vitest";

import { isEligibleRewardEvent } from "@/lib/oasis/reward-policy";
import {
  addDeclaredPortion,
  buildContinuousPortionSelection,
  buildRevisionSessionTargets,
  buildRevisionSurahGroups,
  computeRevisionOverviewCounts,
  countSelfReportedAyahs,
  createEmptyInventoryState,
  DEFAULT_REVISION_PREFERENCES,
  formatCompactVerseRanges,
  getJuzVerseSegments,
  isManzilRecord,
  isSabqiRecord,
  isWeakAssessedRecord,
  recordPortionRevisionAssessment,
  removeDeclaredPortion,
} from "./memorisation-inventory";
import type { VerseReviewRecord } from "@/lib/hifz-engine";

describe("memorisation-inventory & revision queue integrity", () => {
  it("expands Juz 30 to exact Surahs 78–114 and deduplicates overlapping Surah declarations", () => {
    const segs = getJuzVerseSegments(30);
    expect(segs[0]).toEqual({ chapterId: 78, startVerse: 1, endVerse: 40 });
    expect(segs[segs.length - 1]).toEqual({ chapterId: 114, startVerse: 1, endVerse: 6 });

    let inv = createEmptyInventoryState();
    inv = addDeclaredPortion(inv, { kind: "juz", juzNumber: 30 });
    const juz30Ayahs = countSelfReportedAyahs(inv);
    expect(juz30Ayahs).toBe(564);

    // Adding Al-Ikhlas (already inside Juz 30) must NOT double-count 4 ayahs
    inv = addDeclaredPortion(inv, { kind: "surah", chapterId: 112 });
    expect(countSelfReportedAyahs(inv)).toBe(564);

    inv = removeDeclaredPortion(inv, "juz:30");
    expect(countSelfReportedAyahs(inv)).toBe(4);
  });

  it("never classifies unassessed verses as weak and never dumps thousands of due rows from declared Juz", () => {
    let inv = createEmptyInventoryState();
    inv = addDeclaredPortion(inv, { kind: "juz", juzNumber: 29 });
    inv = addDeclaredPortion(inv, { kind: "juz", juzNumber: 30 });

    const reviews: Record<string, VerseReviewRecord> = {}; // Zero assessed reviews

    const counts = computeRevisionOverviewCounts({
      reviews,
      inventory: inv,
      targetedTasks: [],
      prefs: DEFAULT_REVISION_PREFERENCES,
    });

    expect(counts.dueCount).toBe(0);
    expect(counts.weakCount).toBe(0);
    expect(counts.declaredSelfReportedAyahs).toBeGreaterThan(900);

    const dueSession = buildRevisionSessionTargets({
      mode: "due",
      reviews,
      inventory: inv,
      targetedTasks: [],
      prefs: DEFAULT_REVISION_PREFERENCES,
    });
    expect(dueSession.targets).toHaveLength(0);

    // Manzil produces a bounded, chapter-focused slice (default capacity = 10)
    const manzilSession = buildRevisionSessionTargets({
      mode: "manzil",
      reviews,
      inventory: inv,
      targetedTasks: [],
      prefs: { ...DEFAULT_REVISION_PREFERENCES, dailyRevisionCapacity: 8 },
    });
    expect(manzilSession.targets.length).toBeGreaterThan(0);
    expect(manzilSession.targets.length).toBeLessThanOrEqual(8);
    expect(manzilSession.targets[0]?.origin).toBe("declared-inventory");
  });

  it("respects configurable Sabqi window and Manzil threshold cleanly", () => {
    const now = new Date("2026-12-11T12:00:00.000Z");
    const recentRec: VerseReviewRecord = {
      verseKey: "67:1",
      intervalDays: 3,
      easeFactor: 2.5,
      repetitions: 2,
      masteryPercent: 72,
      lastRatedAt: "2026-12-09T10:00:00.000Z", // 2 days ago
      dueAt: "2026-12-12T10:00:00.000Z",
    };
    const oldManzilRec: VerseReviewRecord = {
      verseKey: "1:1",
      intervalDays: 21,
      easeFactor: 2.7,
      repetitions: 4,
      masteryPercent: 95,
      lastRatedAt: "2026-11-20T10:00:00.000Z",
      dueAt: "2026-12-11T10:00:00.000Z",
    };
    const weakRec: VerseReviewRecord = {
      verseKey: "67:5",
      intervalDays: 1,
      easeFactor: 2.1,
      repetitions: 0,
      masteryPercent: 35,
      lastRatedAt: "2026-12-05T10:00:00.000Z",
      dueAt: "2026-12-06T10:00:00.000Z",
      lastPracticeType: "revision-needed",
    };

    expect(isSabqiRecord(recentRec, { sabqiWindowDays: 3, manzilMinIntervalDays: 14, dailyRevisionCapacity: 10 }, now.getTime())).toBe(true);
    expect(isSabqiRecord(recentRec, { sabqiWindowDays: 14, manzilMinIntervalDays: 14, dailyRevisionCapacity: 10 }, now.getTime())).toBe(true);
    expect(isManzilRecord(oldManzilRec, { sabqiWindowDays: 7, manzilMinIntervalDays: 14, dailyRevisionCapacity: 10 })).toBe(true);
    expect(isManzilRecord(oldManzilRec, { sabqiWindowDays: 7, manzilMinIntervalDays: 30, dailyRevisionCapacity: 10 })).toBe(true); // 4 reps >= 3 && >= 80%
    expect(isWeakAssessedRecord(weakRec)).toBe(true);
    expect(isWeakAssessedRecord(oldManzilRec)).toBe(false);
  });

  it("supports continuous Surah/Juz portion revision honestly without fabricating per-ayah SM-2 mastery", () => {
    const juzSel = buildContinuousPortionSelection({ kind: "juz", juzNumber: 30, chapterId: 112 });
    expect(juzSel.chapterId).toBe(112);
    expect(juzSel.startVerse).toBe(1);
    expect(juzSel.endVerse).toBe(4);
    expect(juzSel.verseCount).toBe(4);

    const surahSel = buildContinuousPortionSelection({
      kind: "surah",
      chapterId: 67,
      startVerse: 1,
      endVerse: 15,
    });
    expect(surahSel.portionKey).toBe("surah:67:1-15");
    expect(surahSel.verseCount).toBe(15);

    const now = new Date("2026-12-11T10:00:00Z");
    const logs1 = recordPortionRevisionAssessment(
      [],
      {
        id: "cont-1",
        selection: surahSel,
        recallMode: "blindfold",
        assisted: false,
        selfAssessment: "mastered",
        mistakeVerseKeys: ["67:9"],
      },
      now,
    );
    expect(logs1).toHaveLength(1);
    expect(logs1[0]?.recommendedDays).toBe(14);
    expect(logs1[0]?.mistakeVerseKeys).toEqual(["67:9"]);

    // Duplicate ID writes are safely deduplicated
    const logsDup = recordPortionRevisionAssessment(
      logs1,
      {
        id: "cont-1",
        selection: surahSel,
        recallMode: "blindfold",
        assisted: false,
        selfAssessment: "good",
      },
      now,
    );
    expect(logsDup).toHaveLength(1);

    // Existing Oasis revision eligibility threshold (>= 2 ayahs) applies cleanly without fake verse events
    expect(
      isEligibleRewardEvent({
        eventId: "revision:2026-12-11:single",
        category: "revision",
        summaryLabel: "1 ayah",
        meaningfulUnits: 1,
      }),
    ).toBe(false);
    expect(
      isEligibleRewardEvent({
        eventId: "revision:2026-12-11:cont-1",
        category: "revision",
        summaryLabel: surahSel.portionLabel,
        meaningfulUnits: surahSel.verseCount,
      }),
    ).toBe(true);
  });

  it("groups multiple queued ayahs per Surah cleanly into a single expandable entry", () => {
    expect(formatCompactVerseRanges([28, 2, 4, 3, 9, 8])).toBe("2–4, 8–9, 28");

    const now = new Date("2026-12-13T10:00:00Z");
    const reviews: Record<string, VerseReviewRecord> = {
      "12:2": {
        verseKey: "12:2",
        intervalDays: 1,
        easeFactor: 2.5,
        repetitions: 1,
        masteryPercent: 32,
        lastRatedAt: "2026-12-12T10:00:00Z",
        dueAt: "2026-12-13T09:00:00Z",
      },
      "12:3": {
        verseKey: "12:3",
        intervalDays: 1,
        easeFactor: 2.5,
        repetitions: 1,
        masteryPercent: 32,
        lastRatedAt: "2026-12-12T10:00:00Z",
        dueAt: "2026-12-13T09:00:00Z",
      },
      "12:28": {
        verseKey: "12:28",
        intervalDays: 1,
        easeFactor: 2.2,
        repetitions: 1,
        masteryPercent: 30,
        lastRatedAt: "2026-12-12T10:00:00Z",
        dueAt: "2026-12-13T09:00:00Z",
      },
      "1:7": {
        verseKey: "1:7",
        intervalDays: 1,
        easeFactor: 2.5,
        repetitions: 1,
        masteryPercent: 44,
        lastRatedAt: "2026-12-12T10:00:00Z",
        dueAt: "2026-12-13T09:30:00Z",
      },
    };

    const groups = buildRevisionSurahGroups({
      mode: "due",
      reviews,
      inventory: createEmptyInventoryState(now),
      targetedTasks: [],
      prefs: DEFAULT_REVISION_PREFERENCES,
      now,
    });

    expect(groups).toHaveLength(2);
    expect(groups[0]).toMatchObject({
      chapterId: 12,
      surahName: "Yusuf",
      rangeSummary: "2–3, 28",
    });
    expect(groups[0]!.targets).toHaveLength(3);
    expect(groups[1]).toMatchObject({
      chapterId: 1,
      surahName: "Al-Fatihah",
      rangeSummary: "7",
    });
  });
});

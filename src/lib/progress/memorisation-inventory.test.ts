import { describe, expect, it } from "vitest";

import {
  addDeclaredPortion,
  buildRevisionSessionTargets,
  computeRevisionOverviewCounts,
  countSelfReportedAyahs,
  createEmptyInventoryState,
  DEFAULT_REVISION_PREFERENCES,
  getJuzVerseSegments,
  isManzilRecord,
  isSabqiRecord,
  isWeakAssessedRecord,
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
});

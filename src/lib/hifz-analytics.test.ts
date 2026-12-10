import { describe, expect, it } from "vitest";

import {
  computeActivityHeatmap,
  computeQuranAnalytics,
  getJuzForChapterVerse,
  JUZ_BOUNDARIES,
  QURAN_SURAH_META,
  QURAN_TOTAL_AYAHS,
} from "@/lib/hifz-analytics";
import { type VerseReviewRecord } from "@/lib/hifz-engine";

describe("hifz analytics and heatmaps", () => {
  it("sums all 114 surahs and all 30 juz accurately to 6236 ayahs", () => {
    const surahSum = QURAN_SURAH_META.reduce((sum, s) => sum + s.versesCount, 0);
    expect(QURAN_SURAH_META).toHaveLength(114);
    expect(surahSum).toBe(QURAN_TOTAL_AYAHS);

    const empty = computeQuranAnalytics({});
    expect(empty.juzs).toHaveLength(30);
    const juzSum = empty.juzs.reduce((sum, j) => sum + j.totalAyahs, 0);
    expect(juzSum).toBe(QURAN_TOTAL_AYAHS);
    expect(JUZ_BOUNDARIES).toHaveLength(30);
  });

  it("maps boundary ayahs to the exact Quran Juz", () => {
    expect(getJuzForChapterVerse(1, 1)).toBe(1);
    expect(getJuzForChapterVerse(2, 141)).toBe(1);
    expect(getJuzForChapterVerse(2, 142)).toBe(2);
    expect(getJuzForChapterVerse(67, 1)).toBe(29);
    expect(getJuzForChapterVerse(78, 1)).toBe(30);
    expect(getJuzForChapterVerse(114, 6)).toBe(30);
  });

  it("computes surah, juz, and whole-Quran heat levels and due counters accurately", () => {
    const now = Date.parse("2026-12-10T10:00:00Z");
    const reviews: Record<string, VerseReviewRecord> = {};
    // Complete Surah 112 (Al-Ikhlas, 4 verses) at 95%
    for (let v = 1; v <= 4; v++) {
      reviews[`112:${v}`] = {
        verseKey: `112:${v}`,
        intervalDays: 12,
        easeFactor: 2.5,
        repetitions: 3,
        masteryPercent: 95,
        lastRatedAt: "2026-12-09T10:00:00Z",
        dueAt: "2026-12-21T10:00:00Z",
      };
    }
    // Partial overdue ayah in Surah 67 (Juz 29)
    reviews["67:1"] = {
      verseKey: "67:1",
      intervalDays: 1,
      easeFactor: 1.8,
      repetitions: 1,
      masteryPercent: 35,
      lastRatedAt: "2026-12-08T10:00:00Z",
      dueAt: "2026-12-09T10:00:00Z",
    };

    const result = computeQuranAnalytics(reviews, { "2026-12-10": 6 }, 3, now);
    expect(result.wholeQuran.masteredAyahs).toBe(4);
    expect(result.wholeQuran.learningAyahs).toBe(1);
    expect(result.wholeQuran.dueAyahs).toBe(1);
    expect(result.wholeQuran.completedSurahs).toBe(1);
    expect(result.wholeQuran.activeSurahs).toBe(2);
    expect(result.wholeQuran.maxIntervalDays).toBe(12);

    const ikhlas = result.surahs[111];
    expect(ikhlas.nameSimple).toBe("Al-Ikhlas");
    expect(ikhlas.heatLevel).toBe(4);
    expect(ikhlas.coveragePercent).toBe(100);

    const juz29 = result.juzs[28];
    expect(juz29.juzNumber).toBe(29);
    expect(juz29.dueCount).toBe(1);
    expect(juz29.heatLevel).toBe(1);

    const juz30 = result.juzs[29];
    expect(juz30.juzNumber).toBe(30);
    expect(juz30.masteredCount).toBe(4);
  });

  it("builds an 84-day activity heatmap honoring streakDays and logged actions", () => {
    const now = Date.parse("2026-12-10T10:00:00Z");
    const cells = computeActivityHeatmap({ "2026-12-10": 12 }, 3, now, 84);
    expect(cells).toHaveLength(84);
    const last = cells[83];
    expect(last.count).toBe(12);
    expect(last.level).toBe(4);
    expect(cells[81].count).toBeGreaterThanOrEqual(1);
  });
});

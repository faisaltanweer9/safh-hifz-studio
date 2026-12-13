import { describe, expect, it } from "vitest";

import {
  buildCircleSyncSignature,
  countLastSevenActiveDays,
} from "@/lib/circles/progress-sync";
import {
  buildPortionFromJuz,
  buildPortionFromSurah,
  doesVerseMatchScope,
  parseCircleGoalPortion,
} from "@/lib/hifz-portion";
import type { OasisActivityLedgerEntry } from "@/lib/oasis/types";

function makeLedgerEntry(
  overrides: Partial<OasisActivityLedgerEntry> & {
    eventId: string;
    localDate: string;
    meaningfulUnits: number;
    summaryLabel: string;
  },
): OasisActivityLedgerEntry {
  return {
    category: "hifz",
    occurredAt: `${overrides.localDate}T10:00:00Z`,
    rawEligibleDrops: 1,
    dropsApplied: 1,
    excessDrops: 0,
    overlapCreditDeducted: 0,
    ...overrides,
  };
}

describe("Checkpoint B shared Quran portions and 7-day Circle progress helpers", () => {
  it("builds valid Surah and Juz portions from authoritative Quran metadata", () => {
    const fatihah = buildPortionFromSurah(1);
    expect(fatihah.chapterId).toBe(1);
    expect(fatihah.startVerse).toBe(1);
    expect(fatihah.endVerse).toBe(7);
    expect(fatihah.label).toContain("Al-Fatihah");

    const range = buildPortionFromSurah(67, 5, 12);
    expect(range.chapterId).toBe(67);
    expect(range.startVerse).toBe(5);
    expect(range.endVerse).toBe(12);

    const juz30 = buildPortionFromJuz(30);
    expect(juz30.kind).toBe("juz");
    expect(juz30.juzNumber).toBe(30);
    expect(juz30.chapterId).toBe(78);
    expect(juz30.startVerse).toBe(1);
    expect(juz30.endVerse).toBe(40);

    const juz30Ikhlas = buildPortionFromJuz(30, 112);
    expect(juz30Ikhlas.chapterId).toBe(112);
    expect(juz30Ikhlas.endVerse).toBe(4);
    expect(juz30Ikhlas.label).toContain("Juz / Parah 30");

    const juz22 = buildPortionFromJuz(22);
    expect(juz22.kind).toBe("juz");
    expect(juz22.juzNumber).toBe(22);
    expect(juz22.chapterId).toBe(33);
    expect(juz22.startVerse).toBe(31);
    expect(juz22.endVerse).toBe(73);
    expect(juz22.label).toContain("Juz / Parah 22");

    const juz13 = buildPortionFromJuz(13);
    expect(juz13.kind).toBe("juz");
    expect(juz13.juzNumber).toBe(13);
    expect(juz13.chapterId).toBe(12);
    expect(juz13.startVerse).toBe(53);
    expect(juz13.endVerse).toBe(111);

    const yasin = buildPortionFromSurah(36);
    expect(yasin.kind).toBe("surah");
    expect(yasin.chapterId).toBe(36);
    expect(yasin.startVerse).toBe(1);
    expect(yasin.endVerse).toBe(83);
  });

  it("matches verses strictly within chapter and optional verse range bounds", () => {
    expect(doesVerseMatchScope("67:3", 67, 1, 5)).toBe(true);
    expect(doesVerseMatchScope("67:12", 67, 1, 5)).toBe(false);
    expect(doesVerseMatchScope("1:3", 67, 1, 5)).toBe(false);
    expect(doesVerseMatchScope("1:3", 1)).toBe(true);
  });

  it("extracts supported Quran portions from Circle goals without failing generic goals", () => {
    expect(parseCircleGoalPortion("Finish Juz 30 before Ramadan")?.juzNumber).toBe(30);
    expect(parseCircleGoalPortion("Memorise Al-Mulk 1-10 together")).toMatchObject({
      chapterId: 67,
    });
    expect(parseCircleGoalPortion("Revise 67:1-15")).toMatchObject({
      chapterId: 67,
      startVerse: 1,
      endVerse: 15,
    });
    expect(parseCircleGoalPortion("Assigned Juz", { type: "khatam", assignedJuz: 18 })).toMatchObject({
      juzNumber: 18,
    });
    expect(parseCircleGoalPortion("Consistent daily Quran reading")).toBeNull();
  });

  it("counts distinct active days strictly within the trailing 7-day window", () => {
    const ledger: OasisActivityLedgerEntry[] = [
      makeLedgerEntry({
        eventId: "e-outside",
        localDate: "2026-12-04",
        meaningfulUnits: 5,
        summaryLabel: "Day -7 (outside window)",
      }),
      makeLedgerEntry({
        eventId: "e-zero",
        localDate: "2026-12-06",
        category: "dhikr",
        meaningfulUnits: 0,
        summaryLabel: "Zero unit entry",
      }),
      makeLedgerEntry({
        eventId: "e-1",
        localDate: "2026-12-05",
        meaningfulUnits: 2,
        summaryLabel: "Inclusive boundary day -6",
      }),
      makeLedgerEntry({
        eventId: "e-2a",
        localDate: "2026-12-11",
        meaningfulUnits: 3,
        summaryLabel: "Today session 1",
      }),
      makeLedgerEntry({
        eventId: "e-2b",
        localDate: "2026-12-11",
        category: "revision",
        meaningfulUnits: 4,
        summaryLabel: "Today session 2 (same day deduplicated)",
      }),
    ];

    expect(countLastSevenActiveDays(ledger, "2026-12-11")).toBe(2);

    const sigA = buildCircleSyncSignature({
      circleId: "c1",
      dateKey: "2026-12-11",
      qualifiedToday: true,
      completedDaysLast7: 2,
      focusAreaLabel: "67. Al-Mulk (30 ayahs)",
    });
    const sigB = buildCircleSyncSignature({
      circleId: "c1",
      dateKey: "2026-12-11",
      qualifiedToday: true,
      completedDaysLast7: 2,
      focusAreaLabel: "67. Al-Mulk (30 ayahs)",
    });
    expect(sigA).toBe(sigB);
  });
});

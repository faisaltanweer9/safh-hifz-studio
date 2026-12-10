import { type VerseReviewRecord } from "@/lib/hifz-engine";

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export type HeatLevel = 0 | 1 | 2 | 3 | 4;

export interface SurahMeta {
  id: number;
  nameSimple: string;
  versesCount: number;
}

export interface JuzBoundary {
  juzNumber: number;
  name: string;
  startChapter: number;
  startVerse: number;
}

export interface SurahAnalyticsItem {
  id: number;
  nameSimple: string;
  versesCount: number;
  masteredCount: number;
  learningCount: number;
  dueCount: number;
  touchedCount: number;
  avgMastery: number;
  coveragePercent: number;
  heatLevel: HeatLevel;
  juzNumbers: number[];
}

export interface JuzAnalyticsItem {
  juzNumber: number;
  name: string;
  startVerseKey: string;
  endVerseKey: string;
  totalAyahs: number;
  masteredCount: number;
  learningCount: number;
  dueCount: number;
  touchedCount: number;
  avgMastery: number;
  coveragePercent: number;
  heatLevel: HeatLevel;
  surahIds: number[];
}

export interface ActivityDayCell {
  dateKey: string;
  label: string;
  count: number;
  level: HeatLevel;
}

export interface QuranHifzAnalytics {
  wholeQuran: {
    totalAyahs: number;
    masteredAyahs: number;
    learningAyahs: number;
    touchedAyahs: number;
    dueAyahs: number;
    weakAyahs: number;
    coveragePercent: number;
    masteryPercent: number;
    avgMasteryScore: number;
    maxIntervalDays: number;
    completedSurahs: number;
    activeSurahs: number;
    completedJuz: number;
  };
  surahs: SurahAnalyticsItem[];
  juzs: JuzAnalyticsItem[];
  breakdown: {
    mastered: number;
    good: number;
    weak: number;
    dueNow: number;
  };
  dailyCells: ActivityDayCell[];
}

export const QURAN_TOTAL_AYAHS = 6236;

export const QURAN_SURAH_META: SurahMeta[] = [
  { id: 1, nameSimple: "Al-Fatihah", versesCount: 7 },
  { id: 2, nameSimple: "Al-Baqarah", versesCount: 286 },
  { id: 3, nameSimple: "Ali 'Imran", versesCount: 200 },
  { id: 4, nameSimple: "An-Nisa", versesCount: 176 },
  { id: 5, nameSimple: "Al-Ma'idah", versesCount: 120 },
  { id: 6, nameSimple: "Al-An'am", versesCount: 165 },
  { id: 7, nameSimple: "Al-A'raf", versesCount: 206 },
  { id: 8, nameSimple: "Al-Anfal", versesCount: 75 },
  { id: 9, nameSimple: "At-Tawbah", versesCount: 129 },
  { id: 10, nameSimple: "Yunus", versesCount: 109 },
  { id: 11, nameSimple: "Hud", versesCount: 123 },
  { id: 12, nameSimple: "Yusuf", versesCount: 111 },
  { id: 13, nameSimple: "Ar-Ra'd", versesCount: 43 },
  { id: 14, nameSimple: "Ibrahim", versesCount: 52 },
  { id: 15, nameSimple: "Al-Hijr", versesCount: 99 },
  { id: 16, nameSimple: "An-Nahl", versesCount: 128 },
  { id: 17, nameSimple: "Al-Isra", versesCount: 111 },
  { id: 18, nameSimple: "Al-Kahf", versesCount: 110 },
  { id: 19, nameSimple: "Maryam", versesCount: 98 },
  { id: 20, nameSimple: "Taha", versesCount: 135 },
  { id: 21, nameSimple: "Al-Anbya", versesCount: 112 },
  { id: 22, nameSimple: "Al-Hajj", versesCount: 78 },
  { id: 23, nameSimple: "Al-Mu'minun", versesCount: 118 },
  { id: 24, nameSimple: "An-Nur", versesCount: 64 },
  { id: 25, nameSimple: "Al-Furqan", versesCount: 77 },
  { id: 26, nameSimple: "Ash-Shu'ara", versesCount: 227 },
  { id: 27, nameSimple: "An-Naml", versesCount: 93 },
  { id: 28, nameSimple: "Al-Qasas", versesCount: 88 },
  { id: 29, nameSimple: "Al-'Ankabut", versesCount: 69 },
  { id: 30, nameSimple: "Ar-Rum", versesCount: 60 },
  { id: 31, nameSimple: "Luqman", versesCount: 34 },
  { id: 32, nameSimple: "As-Sajdah", versesCount: 30 },
  { id: 33, nameSimple: "Al-Ahzab", versesCount: 73 },
  { id: 34, nameSimple: "Saba", versesCount: 54 },
  { id: 35, nameSimple: "Fatir", versesCount: 45 },
  { id: 36, nameSimple: "Ya-Sin", versesCount: 83 },
  { id: 37, nameSimple: "As-Saffat", versesCount: 182 },
  { id: 38, nameSimple: "Sad", versesCount: 88 },
  { id: 39, nameSimple: "Az-Zumar", versesCount: 75 },
  { id: 40, nameSimple: "Ghafir", versesCount: 85 },
  { id: 41, nameSimple: "Fussilat", versesCount: 54 },
  { id: 42, nameSimple: "Ash-Shuraa", versesCount: 53 },
  { id: 43, nameSimple: "Az-Zukhruf", versesCount: 89 },
  { id: 44, nameSimple: "Ad-Dukhan", versesCount: 59 },
  { id: 45, nameSimple: "Al-Jathiyah", versesCount: 37 },
  { id: 46, nameSimple: "Al-Ahqaf", versesCount: 35 },
  { id: 47, nameSimple: "Muhammad", versesCount: 38 },
  { id: 48, nameSimple: "Al-Fath", versesCount: 29 },
  { id: 49, nameSimple: "Al-Hujurat", versesCount: 18 },
  { id: 50, nameSimple: "Qaf", versesCount: 45 },
  { id: 51, nameSimple: "Adh-Dhariyat", versesCount: 60 },
  { id: 52, nameSimple: "At-Tur", versesCount: 49 },
  { id: 53, nameSimple: "An-Najm", versesCount: 62 },
  { id: 54, nameSimple: "Al-Qamar", versesCount: 55 },
  { id: 55, nameSimple: "Ar-Rahman", versesCount: 78 },
  { id: 56, nameSimple: "Al-Waqi'ah", versesCount: 96 },
  { id: 57, nameSimple: "Al-Hadid", versesCount: 29 },
  { id: 58, nameSimple: "Al-Mujadila", versesCount: 22 },
  { id: 59, nameSimple: "Al-Hashr", versesCount: 24 },
  { id: 60, nameSimple: "Al-Mumtahanah", versesCount: 13 },
  { id: 61, nameSimple: "As-Saf", versesCount: 14 },
  { id: 62, nameSimple: "Al-Jumu'ah", versesCount: 11 },
  { id: 63, nameSimple: "Al-Munafiqun", versesCount: 11 },
  { id: 64, nameSimple: "At-Taghabun", versesCount: 18 },
  { id: 65, nameSimple: "At-Talaq", versesCount: 12 },
  { id: 66, nameSimple: "At-Tahrim", versesCount: 12 },
  { id: 67, nameSimple: "Al-Mulk", versesCount: 30 },
  { id: 68, nameSimple: "Al-Qalam", versesCount: 52 },
  { id: 69, nameSimple: "Al-Haqqah", versesCount: 52 },
  { id: 70, nameSimple: "Al-Ma'arij", versesCount: 44 },
  { id: 71, nameSimple: "Nuh", versesCount: 28 },
  { id: 72, nameSimple: "Al-Jinn", versesCount: 28 },
  { id: 73, nameSimple: "Al-Muzzammil", versesCount: 20 },
  { id: 74, nameSimple: "Al-Muddaththir", versesCount: 56 },
  { id: 75, nameSimple: "Al-Qiyamah", versesCount: 40 },
  { id: 76, nameSimple: "Al-Insan", versesCount: 31 },
  { id: 77, nameSimple: "Al-Mursalat", versesCount: 50 },
  { id: 78, nameSimple: "An-Naba", versesCount: 40 },
  { id: 79, nameSimple: "An-Nazi'at", versesCount: 46 },
  { id: 80, nameSimple: "'Abasa", versesCount: 42 },
  { id: 81, nameSimple: "At-Takwir", versesCount: 29 },
  { id: 82, nameSimple: "Al-Infitar", versesCount: 19 },
  { id: 83, nameSimple: "Al-Mutaffifin", versesCount: 36 },
  { id: 84, nameSimple: "Al-Inshiqaq", versesCount: 25 },
  { id: 85, nameSimple: "Al-Buruj", versesCount: 22 },
  { id: 86, nameSimple: "At-Tariq", versesCount: 17 },
  { id: 87, nameSimple: "Al-A'la", versesCount: 19 },
  { id: 88, nameSimple: "Al-Ghashiyah", versesCount: 26 },
  { id: 89, nameSimple: "Al-Fajr", versesCount: 30 },
  { id: 90, nameSimple: "Al-Balad", versesCount: 20 },
  { id: 91, nameSimple: "Ash-Shams", versesCount: 15 },
  { id: 92, nameSimple: "Al-Layl", versesCount: 21 },
  { id: 93, nameSimple: "Ad-Duhaa", versesCount: 11 },
  { id: 94, nameSimple: "Ash-Sharh", versesCount: 8 },
  { id: 95, nameSimple: "At-Tin", versesCount: 8 },
  { id: 96, nameSimple: "Al-'Alaq", versesCount: 19 },
  { id: 97, nameSimple: "Al-Qadr", versesCount: 5 },
  { id: 98, nameSimple: "Al-Bayyinah", versesCount: 8 },
  { id: 99, nameSimple: "Az-Zalzalah", versesCount: 8 },
  { id: 100, nameSimple: "Al-'Adiyat", versesCount: 11 },
  { id: 101, nameSimple: "Al-Qari'ah", versesCount: 11 },
  { id: 102, nameSimple: "At-Takathur", versesCount: 8 },
  { id: 103, nameSimple: "Al-'Asr", versesCount: 3 },
  { id: 104, nameSimple: "Al-Humazah", versesCount: 9 },
  { id: 105, nameSimple: "Al-Fil", versesCount: 5 },
  { id: 106, nameSimple: "Quraysh", versesCount: 4 },
  { id: 107, nameSimple: "Al-Ma'un", versesCount: 7 },
  { id: 108, nameSimple: "Al-Kawthar", versesCount: 3 },
  { id: 109, nameSimple: "Al-Kafirun", versesCount: 6 },
  { id: 110, nameSimple: "An-Nasr", versesCount: 3 },
  { id: 111, nameSimple: "Al-Masad", versesCount: 5 },
  { id: 112, nameSimple: "Al-Ikhlas", versesCount: 4 },
  { id: 113, nameSimple: "Al-Falaq", versesCount: 5 },
  { id: 114, nameSimple: "An-Nas", versesCount: 6 },
];

export const JUZ_BOUNDARIES: JuzBoundary[] = [
  { juzNumber: 1, name: "Alif Lam Meem", startChapter: 1, startVerse: 1 },
  { juzNumber: 2, name: "Sayaqool", startChapter: 2, startVerse: 142 },
  { juzNumber: 3, name: "Tilkar-Rusul", startChapter: 2, startVerse: 253 },
  { juzNumber: 4, name: "Lan Tanalu", startChapter: 3, startVerse: 93 },
  { juzNumber: 5, name: "Wal-Muhsanat", startChapter: 4, startVerse: 24 },
  { juzNumber: 6, name: "La Yuhibbullah", startChapter: 4, startVerse: 148 },
  { juzNumber: 7, name: "Wa Idha Sami'u", startChapter: 5, startVerse: 82 },
  { juzNumber: 8, name: "Wa Law Annana", startChapter: 6, startVerse: 111 },
  { juzNumber: 9, name: "Qalal-Mala'u", startChapter: 7, startVerse: 88 },
  { juzNumber: 10, name: "Wa'lamu", startChapter: 8, startVerse: 41 },
  { juzNumber: 11, name: "Yata'adhiruna", startChapter: 9, startVerse: 93 },
  { juzNumber: 12, name: "Wa Ma Min Dabbah", startChapter: 11, startVerse: 6 },
  { juzNumber: 13, name: "Wa Ma Ubarri'u", startChapter: 12, startVerse: 53 },
  { juzNumber: 14, name: "Rubama", startChapter: 15, startVerse: 1 },
  { juzNumber: 15, name: "Subhanalladhi", startChapter: 17, startVerse: 1 },
  { juzNumber: 16, name: "Qal Alam", startChapter: 18, startVerse: 75 },
  { juzNumber: 17, name: "Iqtaraba", startChapter: 21, startVerse: 1 },
  { juzNumber: 18, name: "Qad Aflaha", startChapter: 23, startVerse: 1 },
  { juzNumber: 19, name: "Wa Qalalladhina", startChapter: 25, startVerse: 21 },
  { juzNumber: 20, name: "A'man Khalaq", startChapter: 27, startVerse: 56 },
  { juzNumber: 21, name: "Utlu Ma Uhiya", startChapter: 29, startVerse: 46 },
  { juzNumber: 22, name: "Wa Man Yaqnut", startChapter: 33, startVerse: 31 },
  { juzNumber: 23, name: "Wa Ma Liya", startChapter: 36, startVerse: 28 },
  { juzNumber: 24, name: "Faman Azlamu", startChapter: 39, startVerse: 32 },
  { juzNumber: 25, name: "Ilayhi Yuraddu", startChapter: 41, startVerse: 47 },
  { juzNumber: 26, name: "Ha Meem", startChapter: 46, startVerse: 1 },
  { juzNumber: 27, name: "Qala Fama Khatbukum", startChapter: 51, startVerse: 31 },
  { juzNumber: 28, name: "Qad Sami'a", startChapter: 58, startVerse: 1 },
  { juzNumber: 29, name: "Tabarakalladhi", startChapter: 67, startVerse: 1 },
  { juzNumber: 30, name: "'Amma Yatasa'alun", startChapter: 78, startVerse: 1 },
];

function compareChapterVerse(aCh: number, aV: number, bCh: number, bV: number): number {
  if (aCh !== bCh) return aCh - bCh;
  return aV - bV;
}

export function getJuzForChapterVerse(chapterId: number, verseNumber: number): number {
  let matched = 1;
  for (const b of JUZ_BOUNDARIES) {
    if (compareChapterVerse(chapterId, verseNumber, b.startChapter, b.startVerse) >= 0) {
      matched = b.juzNumber;
    } else {
      break;
    }
  }
  return matched;
}

export function parseVerseKey(verseKey: string): { chapterId: number; verseNumber: number } | null {
  const match = /^(\d+):(\d+)$/.exec(verseKey.trim());
  if (!match) return null;
  const chapterId = Number(match[1]);
  const verseNumber = Number(match[2]);
  if (chapterId < 1 || chapterId > 114 || verseNumber < 1) return null;
  return { chapterId, verseNumber };
}

function getHeatLevel(coveragePercent: number, touchedCount: number): HeatLevel {
  if (touchedCount === 0) return 0;
  if (coveragePercent >= 99.5) return 4;
  if (coveragePercent >= 60) return 3;
  if (coveragePercent >= 25) return 2;
  return 1;
}

const JUZ_COUNTS_AND_RANGES: Array<{
  juzNumber: number;
  startVerseKey: string;
  endVerseKey: string;
  totalAyahs: number;
  surahIds: number[];
}> = (() => {
  const counts = new Array<number>(30).fill(0);
  const firstKeys = new Array<string>(30).fill("");
  const lastKeys = new Array<string>(30).fill("");
  const surahSets = Array.from({ length: 30 }, () => new Set<number>());

  for (const surah of QURAN_SURAH_META) {
    for (let v = 1; v <= surah.versesCount; v++) {
      const juz = getJuzForChapterVerse(surah.id, v);
      const idx = juz - 1;
      const key = `${surah.id}:${v}`;
      counts[idx] += 1;
      if (!firstKeys[idx]) firstKeys[idx] = key;
      lastKeys[idx] = key;
      surahSets[idx].add(surah.id);
    }
  }

  return JUZ_BOUNDARIES.map((b, idx) => ({
    juzNumber: b.juzNumber,
    startVerseKey: firstKeys[idx],
    endVerseKey: lastKeys[idx],
    totalAyahs: counts[idx],
    surahIds: Array.from(surahSets[idx]),
  }));
})();

const SURAH_TO_JUZ_NUMBERS: number[][] = QURAN_SURAH_META.map((surah) => {
  const startJuz = getJuzForChapterVerse(surah.id, 1);
  const endJuz = getJuzForChapterVerse(surah.id, surah.versesCount);
  const list: number[] = [];
  for (let j = startJuz; j <= endJuz; j++) list.push(j);
  return list;
});

export function computeActivityHeatmap(
  activityLog: Record<string, number>,
  streakDays = 0,
  nowMs = Date.now(),
  totalDays = 84,
): ActivityDayCell[] {
  const enriched = { ...activityLog };
  if (streakDays > 0) {
    for (let offset = 0; offset < Math.min(streakDays, totalDays); offset++) {
      const date = new Date(nowMs - offset * 86_400_000);
      const key = getLocalDateKey(date);
      if (!enriched[key] || enriched[key] < 1) {
        enriched[key] = 1;
      }
    }
  }

  const cells: ActivityDayCell[] = [];
  for (let offset = totalDays - 1; offset >= 0; offset--) {
    const date = new Date(nowMs - offset * 86_400_000);
    const key = getLocalDateKey(date);
    const count = Math.max(0, Math.floor(enriched[key] ?? 0));
    const level: HeatLevel =
      count === 0 ? 0 : count <= 2 ? 1 : count <= 5 ? 2 : count <= 10 ? 3 : 4;
    const label = date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
    cells.push({ dateKey: key, label, count, level });
  }
  return cells;
}

export function computeQuranAnalytics(
  reviews: Record<string, VerseReviewRecord>,
  activityLog: Record<string, number> = {},
  streakDays = 0,
  nowMs = Date.now(),
): QuranHifzAnalytics {
  const surahBuckets = QURAN_SURAH_META.map(() => ({
    mastered: 0,
    learning: 0,
    due: 0,
    touched: 0,
    masterySum: 0,
  }));

  const juzBuckets = JUZ_BOUNDARIES.map(() => ({
    mastered: 0,
    learning: 0,
    due: 0,
    touched: 0,
    masterySum: 0,
  }));

  let masteredAyahs = 0;
  let learningAyahs = 0;
  let dueAyahs = 0;
  let weakAyahs = 0;
  let totalMasteryScore = 0;
  let maxIntervalDays = 0;
  let breakdownMastered = 0;
  let breakdownGood = 0;
  let breakdownWeak = 0;

  for (const record of Object.values(reviews)) {
    const parsed = parseVerseKey(record.verseKey);
    if (!parsed) continue;
    const surahMeta = QURAN_SURAH_META[parsed.chapterId - 1];
    if (!surahMeta || parsed.verseNumber > surahMeta.versesCount) continue;

    const juzIdx = getJuzForChapterVerse(parsed.chapterId, parsed.verseNumber) - 1;
    const surahIdx = parsed.chapterId - 1;

    const mastery = Math.max(0, Math.min(100, record.masteryPercent));
    const isMastered = mastery >= 80;
    const isDue = new Date(record.dueAt).getTime() <= nowMs;

    if (isMastered) {
      masteredAyahs += 1;
      breakdownMastered += 1;
    } else {
      learningAyahs += 1;
      if (mastery >= 50) {
        breakdownGood += 1;
      } else {
        breakdownWeak += 1;
        weakAyahs += 1;
      }
    }

    if (isDue) dueAyahs += 1;
    totalMasteryScore += mastery;
    if (record.intervalDays > maxIntervalDays) {
      maxIntervalDays = record.intervalDays;
    }

    for (const bucket of [surahBuckets[surahIdx], juzBuckets[juzIdx]]) {
      bucket.touched += 1;
      bucket.masterySum += mastery;
      if (isMastered) bucket.mastered += 1;
      else bucket.learning += 1;
      if (isDue) bucket.due += 1;
    }
  }

  const surahs: SurahAnalyticsItem[] = QURAN_SURAH_META.map((surah, idx) => {
    const b = surahBuckets[idx];
    // Partial mastery contribution blends mastered + weighted learning so heat reflects real knowledge
    const effectiveCoverage = Math.min(
      100,
      Math.round(((b.masterySum / 100) / surah.versesCount) * 1000) / 10,
    );
    const exactMasteredPercent = Math.round((b.mastered / surah.versesCount) * 1000) / 10;
    return {
      id: surah.id,
      nameSimple: surah.nameSimple,
      versesCount: surah.versesCount,
      masteredCount: b.mastered,
      learningCount: b.learning,
      dueCount: b.due,
      touchedCount: b.touched,
      avgMastery: b.touched > 0 ? Math.round(b.masterySum / b.touched) : 0,
      coveragePercent: exactMasteredPercent,
      heatLevel: getHeatLevel(
        exactMasteredPercent === 100 ? 100 : effectiveCoverage,
        b.touched,
      ),
      juzNumbers: SURAH_TO_JUZ_NUMBERS[idx],
    };
  });

  const juzs: JuzAnalyticsItem[] = JUZ_BOUNDARIES.map((boundary, idx) => {
    const info = JUZ_COUNTS_AND_RANGES[idx];
    const b = juzBuckets[idx];
    const effectiveCoverage = Math.min(
      100,
      Math.round(((b.masterySum / 100) / info.totalAyahs) * 1000) / 10,
    );
    const exactMasteredPercent = Math.round((b.mastered / info.totalAyahs) * 1000) / 10;
    return {
      juzNumber: boundary.juzNumber,
      name: boundary.name,
      startVerseKey: info.startVerseKey,
      endVerseKey: info.endVerseKey,
      totalAyahs: info.totalAyahs,
      masteredCount: b.mastered,
      learningCount: b.learning,
      dueCount: b.due,
      touchedCount: b.touched,
      avgMastery: b.touched > 0 ? Math.round(b.masterySum / b.touched) : 0,
      coveragePercent: exactMasteredPercent,
      heatLevel: getHeatLevel(
        exactMasteredPercent === 100 ? 100 : effectiveCoverage,
        b.touched,
      ),
      surahIds: info.surahIds,
    };
  });

  const touchedAyahs = masteredAyahs + learningAyahs;

  return {
    wholeQuran: {
      totalAyahs: QURAN_TOTAL_AYAHS,
      masteredAyahs,
      learningAyahs,
      touchedAyahs,
      dueAyahs,
      weakAyahs,
      coveragePercent: Math.round((touchedAyahs / QURAN_TOTAL_AYAHS) * 1000) / 10,
      masteryPercent: Math.round((masteredAyahs / QURAN_TOTAL_AYAHS) * 1000) / 10,
      avgMasteryScore:
        touchedAyahs > 0 ? Math.round(totalMasteryScore / touchedAyahs) : 0,
      maxIntervalDays,
      completedSurahs: surahs.filter((s) => s.masteredCount === s.versesCount).length,
      activeSurahs: surahs.filter((s) => s.touchedCount > 0).length,
      completedJuz: juzs.filter((j) => j.masteredCount === j.totalAyahs).length,
    },
    surahs,
    juzs,
    breakdown: {
      mastered: breakdownMastered,
      good: breakdownGood,
      weak: breakdownWeak,
      dueNow: dueAyahs,
    },
    dailyCells: computeActivityHeatmap(activityLog, streakDays, nowMs),
  };
}

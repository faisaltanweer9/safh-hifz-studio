import { QURAN_SURAH_META } from "@/lib/hifz-analytics";
import { getJuzStartChapterId } from "@/lib/hifz-engine";
import { getJuzVerseSegments } from "@/lib/progress/memorisation-inventory";

export const LAST_VIEWED_STORAGE_KEY = "safh_last_viewed_v1";
export const SHARED_PORTION_STORAGE_KEY = "safh_selected_portion_v1";

export interface SharedQuranPortion {
  kind: "surah" | "juz";
  chapterId: number;
  startVerse: number;
  endVerse: number;
  juzNumber?: number;
  label: string;
}

export interface LastViewedPosition {
  chapterId: number;
  nameSimple: string;
  verseNumber: number;
  updatedAt: string;
}

export function clampChapterId(chapterId: number | undefined | null): number {
  const num = Number(chapterId);
  if (!Number.isFinite(num)) return 1;
  return Math.max(1, Math.min(114, Math.floor(num)));
}

export function clampJuzNumber(juzNumber: number | undefined | null): number {
  const num = Number(juzNumber);
  if (!Number.isFinite(num)) return 1;
  return Math.max(1, Math.min(30, Math.floor(num)));
}

export function buildPortionFromSurah(
  chapterId: number,
  startVerse?: number,
  endVerse?: number,
): SharedQuranPortion {
  const safeChapter = clampChapterId(chapterId);
  const meta = QURAN_SURAH_META[safeChapter - 1] ?? QURAN_SURAH_META[0]!;
  const maxVerse = meta.versesCount;
  const safeStart = Math.max(
    1,
    Math.min(maxVerse, Math.floor(Number(startVerse) || 1)),
  );
  const safeEnd = Math.max(
    safeStart,
    Math.min(maxVerse, Math.floor(Number(endVerse) || maxVerse)),
  );
  const isFullChapter = safeStart === 1 && safeEnd === maxVerse;
  return {
    kind: "surah",
    chapterId: safeChapter,
    startVerse: safeStart,
    endVerse: safeEnd,
    label: isFullChapter
      ? `${safeChapter}. ${meta.nameSimple} (${maxVerse} ayahs)`
      : `${safeChapter}. ${meta.nameSimple} (${safeStart}–${safeEnd})`,
  };
}

export function buildPortionFromJuz(
  juzNumber: number,
  preferredChapterId?: number,
): SharedQuranPortion {
  const safeJuz = clampJuzNumber(juzNumber);
  const segments = getJuzVerseSegments(safeJuz);
  const fallbackCh = getJuzStartChapterId(safeJuz);
  const matchedSegment =
    (preferredChapterId
      ? segments.find((seg) => seg.chapterId === preferredChapterId)
      : undefined) ?? segments[0];
  const chapterId = matchedSegment?.chapterId ?? fallbackCh;
  const meta = QURAN_SURAH_META[chapterId - 1] ?? QURAN_SURAH_META[0]!;
  const startVerse = matchedSegment?.startVerse ?? 1;
  const endVerse = matchedSegment?.endVerse ?? meta.versesCount;

  return {
    kind: "juz",
    chapterId,
    startVerse,
    endVerse,
    juzNumber: safeJuz,
    label: `Juz / Parah ${safeJuz} · ${meta.nameSimple} (${startVerse}–${endVerse})`,
  };
}

export function normalizeSharedPortion(
  input: Partial<SharedQuranPortion> | null | undefined,
  fallbackChapterId = 1,
): SharedQuranPortion {
  if (!input || typeof input !== "object") {
    return buildPortionFromSurah(fallbackChapterId);
  }
  if (input.kind === "juz" && input.juzNumber) {
    return buildPortionFromJuz(input.juzNumber, input.chapterId);
  }
  return buildPortionFromSurah(
    input.chapterId ?? fallbackChapterId,
    input.startVerse,
    input.endVerse,
  );
}

/**
 * Checks whether a canonical verse key ("chapter:verse") falls within a target chapter
 * and optional inclusive verse bounds. Used to prevent unrelated Quran study from completing
 * unrelated scoped tasks.
 */
export function doesVerseMatchScope(
  verseKey: string,
  targetChapterId: number,
  startVerse?: number,
  endVerse?: number,
): boolean {
  const [chRaw, vRaw] = verseKey.split(":");
  const ch = Number(chRaw);
  const verse = Number(vRaw);
  if (!Number.isInteger(ch) || !Number.isInteger(verse) || ch !== targetChapterId) {
    return false;
  }
  if (typeof startVerse === "number" && Number.isFinite(startVerse) && verse < startVerse) {
    return false;
  }
  if (typeof endVerse === "number" && Number.isFinite(endVerse) && verse > endVerse) {
    return false;
  }
  return true;
}

const normalizeNameForLookup = (value: string): string =>
  value.toLowerCase().replace(/[^a-z0-9]/g, "");

/**
 * Best-effort parser extracting a Quran Juz or Surah from an existing Circle goal label
 * (or Khatam assignment) so users can launch Hifz Studio cleanly on that shared portion.
 * Returns null if the goal label does not specify a concrete Quran portion.
 */
export function parseCircleGoalPortion(
  goalLabel: string,
  options?: {
    type?: "learning" | "khatam";
    assignedJuz?: number | null;
  },
): SharedQuranPortion | null {
  if (options?.type === "khatam" && options.assignedJuz) {
    return buildPortionFromJuz(options.assignedJuz);
  }

  const text = goalLabel.trim();
  if (!text) return null;

  const juzMatch = /\bjuz\s*(?:#|no\.?)?\s*(\d{1,2})\b/i.exec(text);
  if (juzMatch) {
    const juz = Number(juzMatch[1]);
    if (juz >= 1 && juz <= 30) {
      return buildPortionFromJuz(juz);
    }
  }

  const surahNumMatch = /\bsurah\s*(?:#|no\.?)?\s*(\d{1,3})\b/i.exec(text);
  if (surahNumMatch) {
    const ch = Number(surahNumMatch[1]);
    if (ch >= 1 && ch <= 114) {
      return buildPortionFromSurah(ch);
    }
  }

  const rangeMatch = /\b(\d{1,3}):(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?\b/.exec(text);
  if (rangeMatch) {
    const ch = Number(rangeMatch[1]);
    const vStart = Number(rangeMatch[2]);
    const vEnd = rangeMatch[3] ? Number(rangeMatch[3]) : vStart;
    if (ch >= 1 && ch <= 114) {
      return buildPortionFromSurah(ch, vStart, vEnd);
    }
  }

  const normalizedGoal = normalizeNameForLookup(text);
  // Match longest Surah names first so e.g. "An-Nisa" isn't shadowed by shorter tokens
  const sortedMeta = [...QURAN_SURAH_META].sort(
    (a, b) => b.nameSimple.length - a.nameSimple.length,
  );
  for (const surah of sortedMeta) {
    const normalizedSurah = normalizeNameForLookup(surah.nameSimple);
    if (normalizedSurah.length >= 3 && normalizedGoal.includes(normalizedSurah)) {
      return buildPortionFromSurah(surah.id);
    }
  }

  return null;
}

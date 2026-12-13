import {
  getLocalDateKey,
  JUZ_BOUNDARIES,
  parseVerseKey,
  QURAN_SURAH_META,
} from "@/lib/hifz-analytics";
import {
  isVerseDueForReview,
  type RecallLevel,
  type ReviewRating,
  type VerseReviewRecord,
} from "@/lib/hifz-engine";
import type { TargetedPracticeTask } from "@/lib/hifz-exam";

export const MEMORISATION_INVENTORY_KEY = "safh_memorisation_inventory_v1";
export const REVISION_PREFS_STORAGE_KEY = "safh_revision_prefs_v1";
export const PORTION_REVISION_LOGS_KEY = "safh_portion_revision_logs_v1";

export type RevisionSessionStyle = "ayah" | "continuous";

export interface ContinuousPortionSelection {
  portionKey: string;
  portionLabel: string;
  chapterId: number;
  startVerse: number;
  endVerse: number;
  verseCount: number;
  juzNumber?: number;
}

export interface PortionRevisionAssessmentRecord {
  id: string;
  portionKey: string;
  portionLabel: string;
  chapterId: number;
  startVerse: number;
  endVerse: number;
  verseCount: number;
  juzNumber?: number;
  recallMode: RecallLevel;
  assisted: boolean;
  selfAssessment: ReviewRating;
  mistakeVerseKeys: string[];
  reviewedAt: string;
  recommendedNextReviewAt: string;
  recommendedDays: number;
}

export type RevisionMode =
  | "due"
  | "sabqi"
  | "manzil"
  | "weak"
  | "mistake-recovery"
  | "custom";

export interface DeclaredPortion {
  id: string;
  kind: "juz" | "surah" | "range";
  juzNumber?: number;
  chapterId?: number;
  startVerse?: number;
  endVerse?: number;
  label: string;
  addedAt: string;
}

export interface MemorisationInventoryState {
  version: 1;
  portions: DeclaredPortion[];
  updatedAt: string;
}

export interface RevisionPreferences {
  sabqiWindowDays: 3 | 7 | 14;
  manzilMinIntervalDays: 14 | 30 | 60;
  dailyRevisionCapacity: number;
}

export interface VerseRangeSegment {
  chapterId: number;
  startVerse: number;
  endVerse: number;
}

export interface RevisionQueueTarget {
  verseKey: string;
  chapterId: number;
  verseNumber: number;
  origin: "assessed-due" | "sabqi" | "manzil-review" | "declared-inventory" | "weak" | "mistake-recovery" | "custom";
  dueLabel: string;
}

export interface RevisionOverviewCounts {
  dueCount: number;
  sabqiCount: number;
  manzilAssessedCount: number;
  weakCount: number;
  mistakeCount: number;
  declaredSelfReportedAyahs: number;
  declaredPortionCount: number;
}

export const DEFAULT_REVISION_PREFERENCES: RevisionPreferences = {
  sabqiWindowDays: 7,
  manzilMinIntervalDays: 14,
  dailyRevisionCapacity: 10,
};

export function createEmptyInventoryState(now = new Date()): MemorisationInventoryState {
  return {
    version: 1,
    portions: [],
    updatedAt: now.toISOString(),
  };
}

export function loadMemorisationInventory(): MemorisationInventoryState {
  if (typeof window === "undefined") return createEmptyInventoryState();
  try {
    const raw = localStorage.getItem(MEMORISATION_INVENTORY_KEY);
    if (!raw) return createEmptyInventoryState();
    const parsed = JSON.parse(raw) as Partial<MemorisationInventoryState>;
    if (!Array.isArray(parsed.portions)) return createEmptyInventoryState();
    return {
      version: 1,
      portions: parsed.portions.filter(
        (item): item is DeclaredPortion =>
          Boolean(item && typeof item.id === "string" && typeof item.label === "string"),
      ),
      updatedAt:
        typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return createEmptyInventoryState();
  }
}

export function saveMemorisationInventory(state: MemorisationInventoryState): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(MEMORISATION_INVENTORY_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadRevisionPreferences(): RevisionPreferences {
  if (typeof window === "undefined") return DEFAULT_REVISION_PREFERENCES;
  try {
    const raw = localStorage.getItem(REVISION_PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_REVISION_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<RevisionPreferences>;
    return {
      sabqiWindowDays:
        parsed.sabqiWindowDays === 3 ||
        parsed.sabqiWindowDays === 7 ||
        parsed.sabqiWindowDays === 14
          ? parsed.sabqiWindowDays
          : 7,
      manzilMinIntervalDays:
        parsed.manzilMinIntervalDays === 14 ||
        parsed.manzilMinIntervalDays === 30 ||
        parsed.manzilMinIntervalDays === 60
          ? parsed.manzilMinIntervalDays
          : 14,
      dailyRevisionCapacity:
        typeof parsed.dailyRevisionCapacity === "number" &&
        parsed.dailyRevisionCapacity >= 3 &&
        parsed.dailyRevisionCapacity <= 30
          ? Math.round(parsed.dailyRevisionCapacity)
          : 10,
    };
  } catch {
    return DEFAULT_REVISION_PREFERENCES;
  }
}

export function saveRevisionPreferences(prefs: RevisionPreferences): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(REVISION_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors
  }
}

export function getJuzVerseSegments(juzNumber: number): VerseRangeSegment[] {
  const safeJuz = Math.max(1, Math.min(30, Math.floor(juzNumber)));
  const startBoundary = JUZ_BOUNDARIES[safeJuz - 1]!;
  const nextBoundary = JUZ_BOUNDARIES[safeJuz];

  const startCh = startBoundary.startChapter;
  const startV = startBoundary.startVerse;

  let endCh = 114;
  let endV = QURAN_SURAH_META[113]!.versesCount;
  if (nextBoundary) {
    if (nextBoundary.startVerse > 1) {
      endCh = nextBoundary.startChapter;
      endV = nextBoundary.startVerse - 1;
    } else {
      endCh = nextBoundary.startChapter - 1;
      endV = QURAN_SURAH_META[endCh - 1]?.versesCount ?? 1;
    }
  }

  const segments: VerseRangeSegment[] = [];
  for (let ch = startCh; ch <= endCh; ch += 1) {
    const maxV = QURAN_SURAH_META[ch - 1]?.versesCount ?? 1;
    const segStart = ch === startCh ? startV : 1;
    const segEnd = ch === endCh ? Math.min(maxV, endV) : maxV;
    if (segStart <= segEnd) {
      segments.push({ chapterId: ch, startVerse: segStart, endVerse: segEnd });
    }
  }
  return segments;
}

export function expandPortionToVerseRanges(portion: DeclaredPortion): VerseRangeSegment[] {
  if (portion.kind === "juz" && portion.juzNumber) {
    return getJuzVerseSegments(portion.juzNumber);
  }
  if (portion.kind === "surah" && portion.chapterId) {
    const meta = QURAN_SURAH_META[portion.chapterId - 1];
    if (!meta) return [];
    return [{ chapterId: meta.id, startVerse: 1, endVerse: meta.versesCount }];
  }
  if (portion.kind === "range" && portion.chapterId) {
    const meta = QURAN_SURAH_META[portion.chapterId - 1];
    if (!meta) return [];
    const s = Math.max(1, Math.min(meta.versesCount, Math.floor(portion.startVerse ?? 1)));
    const e = Math.max(s, Math.min(meta.versesCount, Math.floor(portion.endVerse ?? meta.versesCount)));
    return [{ chapterId: meta.id, startVerse: s, endVerse: e }];
  }
  return [];
}

function mergeChapterIntervals(segments: VerseRangeSegment[]): Map<number, Array<[number, number]>> {
  const byChapter = new Map<number, Array<[number, number]>>();
  for (const seg of segments) {
    const list = byChapter.get(seg.chapterId) ?? [];
    list.push([seg.startVerse, seg.endVerse]);
    byChapter.set(seg.chapterId, list);
  }
  for (const [ch, list] of byChapter.entries()) {
    list.sort((a, b) => a[0] - b[0]);
    const merged: Array<[number, number]> = [];
    for (const [start, end] of list) {
      const last = merged[merged.length - 1];
      if (!last || start > last[1] + 1) {
        merged.push([start, end]);
      } else {
        last[1] = Math.max(last[1], end);
      }
    }
    byChapter.set(ch, merged);
  }
  return byChapter;
}

/**
 * Counts unique ayahs covered by self-reported memorisation inventory without
 * fabricating review history or double-counting overlapping Juz/Surah selections.
 */
export function countSelfReportedAyahs(inventory: MemorisationInventoryState): number {
  const allSegments = inventory.portions.flatMap(expandPortionToVerseRanges);
  const merged = mergeChapterIntervals(allSegments);
  let total = 0;
  for (const ranges of merged.values()) {
    for (const [s, e] of ranges) {
      total += e - s + 1;
    }
  }
  return total;
}

export function addDeclaredPortion(
  inventory: MemorisationInventoryState,
  input:
    | { kind: "juz"; juzNumber: number }
    | { kind: "surah"; chapterId: number }
    | { kind: "range"; chapterId: number; startVerse: number; endVerse: number },
  now = new Date(),
): MemorisationInventoryState {
  let id = "";
  let label = "";
  let newPortion: DeclaredPortion;

  if (input.kind === "juz") {
    const juzNum = Math.max(1, Math.min(30, Math.floor(input.juzNumber)));
    const boundary = JUZ_BOUNDARIES[juzNum - 1];
    id = `juz:${juzNum}`;
    label = boundary ? `Juz ${juzNum} · ${boundary.name}` : `Juz ${juzNum}`;
    newPortion = {
      id,
      kind: "juz",
      juzNumber: juzNum,
      label,
      addedAt: now.toISOString(),
    };
  } else if (input.kind === "surah") {
    const meta = QURAN_SURAH_META[input.chapterId - 1];
    if (!meta) return inventory;
    id = `surah:${meta.id}`;
    label = `Surah ${meta.id} · ${meta.nameSimple} (${meta.versesCount} ayahs)`;
    newPortion = {
      id,
      kind: "surah",
      chapterId: meta.id,
      label,
      addedAt: now.toISOString(),
    };
  } else {
    const meta = QURAN_SURAH_META[input.chapterId - 1];
    if (!meta) return inventory;
    const s = Math.max(1, Math.min(meta.versesCount, Math.floor(input.startVerse)));
    const e = Math.max(s, Math.min(meta.versesCount, Math.floor(input.endVerse)));
    id = `range:${meta.id}:${s}-${e}`;
    label = `${meta.nameSimple} ${s}–${e}`;
    newPortion = {
      id,
      kind: "range",
      chapterId: meta.id,
      startVerse: s,
      endVerse: e,
      label,
      addedAt: now.toISOString(),
    };
  }

  if (inventory.portions.some((p) => p.id === id)) {
    return inventory;
  }

  return {
    version: 1,
    portions: [...inventory.portions, newPortion],
    updatedAt: now.toISOString(),
  };
}

export function removeDeclaredPortion(
  inventory: MemorisationInventoryState,
  portionId: string,
  now = new Date(),
): MemorisationInventoryState {
  return {
    version: 1,
    portions: inventory.portions.filter((p) => p.id !== portionId),
    updatedAt: now.toISOString(),
  };
}

export function isSabqiRecord(
  record: VerseReviewRecord,
  prefs: RevisionPreferences,
  nowMs = Date.now(),
): boolean {
  const ratedMs = Date.parse(record.lastRatedAt);
  if (Number.isNaN(ratedMs)) return false;
  const ageDays = Math.max(0, (nowMs - ratedMs) / (24 * 60 * 60 * 1000));
  return ageDays <= prefs.sabqiWindowDays && record.intervalDays < prefs.manzilMinIntervalDays;
}

export function isManzilRecord(
  record: VerseReviewRecord,
  prefs: RevisionPreferences,
): boolean {
  return (
    record.intervalDays >= prefs.manzilMinIntervalDays ||
    (record.repetitions >= 3 && record.masteryPercent >= 80)
  );
}

/**
 * Unassessed verses NEVER qualify as weak verses — only explicitly rated verses
 * with low recall strength (< 60%) or rated "again" appear in Weak Verses.
 */
export function isWeakAssessedRecord(record: VerseReviewRecord): boolean {
  return record.masteryPercent < 60 || record.lastPracticeType === "revision-needed";
}

export function computeRevisionOverviewCounts(input: {
  reviews: Record<string, VerseReviewRecord>;
  inventory: MemorisationInventoryState;
  targetedTasks: TargetedPracticeTask[];
  prefs: RevisionPreferences;
  now?: Date;
}): RevisionOverviewCounts {
  const now = input.now ?? new Date();
  const nowMs = now.getTime();
  const records = Object.values(input.reviews);

  return {
    dueCount: records.filter((r) => isVerseDueForReview(r, now)).length,
    sabqiCount: records.filter((r) => isSabqiRecord(r, input.prefs, nowMs)).length,
    manzilAssessedCount: records.filter((r) => isManzilRecord(r, input.prefs)).length,
    weakCount: records.filter((r) => isWeakAssessedRecord(r)).length,
    mistakeCount: input.targetedTasks.filter((t) => !t.resolved).length,
    declaredSelfReportedAyahs: countSelfReportedAyahs(input.inventory),
    declaredPortionCount: input.inventory.portions.length,
  };
}

/**
 * Builds a bounded, chapter-grouped Revision Studio session queue without ever
 * dumping thousands of immediately overdue rows from declared Juz inventory.
 */
export function buildRevisionSessionTargets(input: {
  mode: RevisionMode;
  reviews: Record<string, VerseReviewRecord>;
  inventory: MemorisationInventoryState;
  targetedTasks: TargetedPracticeTask[];
  prefs: RevisionPreferences;
  preferredChapterId?: number | null;
  customSelection?:
    | { kind: "surah"; chapterId: number; startVerse: number; endVerse: number }
    | { kind: "juz"; juzNumber: number };
  now?: Date;
}): {
  primaryChapterId: number;
  targets: RevisionQueueTarget[];
  totalAvailableInMode: number;
} {
  const now = input.now ?? new Date();
  const nowMs = now.getTime();
  const capacity = Math.max(3, Math.min(30, input.prefs.dailyRevisionCapacity || 10));
  const records = Object.values(input.reviews);

  const pickChapterBounded = (
    candidates: RevisionQueueTarget[],
  ): { primaryChapterId: number; targets: RevisionQueueTarget[]; totalAvailableInMode: number } => {
    if (candidates.length === 0) {
      return {
        primaryChapterId: input.preferredChapterId ?? 67,
        targets: [],
        totalAvailableInMode: 0,
      };
    }

    const chosenChapter =
      input.preferredChapterId &&
      candidates.some((item) => item.chapterId === input.preferredChapterId)
        ? input.preferredChapterId
        : candidates[0]!.chapterId;

    const sameChapter = candidates
      .filter((item) => item.chapterId === chosenChapter)
      .slice(0, capacity);

    return {
      primaryChapterId: chosenChapter,
      targets: sameChapter,
      totalAvailableInMode: candidates.length,
    };
  };

  if (input.mode === "due") {
    const dueCandidates = records
      .filter((r) => isVerseDueForReview(r, now))
      .sort((a, b) => a.dueAt.localeCompare(b.dueAt) || a.masteryPercent - b.masteryPercent)
      .map((r): RevisionQueueTarget | null => {
        const parsed = parseVerseKey(r.verseKey);
        if (!parsed) return null;
        return {
          verseKey: r.verseKey,
          chapterId: parsed.chapterId,
          verseNumber: parsed.verseNumber,
          origin: "assessed-due",
          dueLabel: r.repetitions === 0 ? "Needs first full recall" : "Scheduled review due",
        };
      })
      .filter((item): item is RevisionQueueTarget => item !== null);
    return pickChapterBounded(dueCandidates);
  }

  if (input.mode === "sabqi") {
    const sabqiCandidates = records
      .filter((r) => isSabqiRecord(r, input.prefs, nowMs))
      .sort((a, b) => {
        const aDue = isVerseDueForReview(a, now) ? 0 : 1;
        const bDue = isVerseDueForReview(b, now) ? 0 : 1;
        return aDue - bDue || b.lastRatedAt.localeCompare(a.lastRatedAt);
      })
      .map((r): RevisionQueueTarget | null => {
        const parsed = parseVerseKey(r.verseKey);
        if (!parsed) return null;
        return {
          verseKey: r.verseKey,
          chapterId: parsed.chapterId,
          verseNumber: parsed.verseNumber,
          origin: "sabqi",
          dueLabel: `Recent (within ${input.prefs.sabqiWindowDays}d)`,
        };
      })
      .filter((item): item is RevisionQueueTarget => item !== null);
    return pickChapterBounded(sabqiCandidates);
  }

  if (input.mode === "weak") {
    const weakCandidates = records
      .filter((r) => isWeakAssessedRecord(r))
      .sort((a, b) => a.masteryPercent - b.masteryPercent)
      .map((r): RevisionQueueTarget | null => {
        const parsed = parseVerseKey(r.verseKey);
        if (!parsed) return null;
        return {
          verseKey: r.verseKey,
          chapterId: parsed.chapterId,
          verseNumber: parsed.verseNumber,
          origin: "weak",
          dueLabel: "Strengthen weak recall",
        };
      })
      .filter((item): item is RevisionQueueTarget => item !== null);
    return pickChapterBounded(weakCandidates);
  }

  if (input.mode === "mistake-recovery") {
    const unresolved = input.targetedTasks.filter((t) => !t.resolved);
    const mistakeCandidates = unresolved
      .map((t): RevisionQueueTarget | null => {
        const parsed = parseVerseKey(t.verseKey);
        if (!parsed) return null;
        return {
          verseKey: t.verseKey,
          chapterId: parsed.chapterId,
          verseNumber: parsed.verseNumber,
          origin: "mistake-recovery",
          dueLabel: t.reason || "Memory Lab follow-up",
        };
      })
      .filter((item): item is RevisionQueueTarget => item !== null);
    return pickChapterBounded(mistakeCandidates);
  }

  if (input.mode === "custom" && input.customSelection) {
    if (input.customSelection.kind === "surah") {
      const meta = QURAN_SURAH_META[input.customSelection.chapterId - 1];
      if (!meta) {
        return { primaryChapterId: 67, targets: [], totalAvailableInMode: 0 };
      }
      const s = Math.max(1, Math.min(meta.versesCount, input.customSelection.startVerse));
      const e = Math.max(s, Math.min(meta.versesCount, input.customSelection.endVerse));
      const customList: RevisionQueueTarget[] = [];
      for (let v = s; v <= e && customList.length < capacity; v += 1) {
        customList.push({
          verseKey: `${meta.id}:${v}`,
          chapterId: meta.id,
          verseNumber: v,
          origin: "custom",
          dueLabel: `Custom · ${meta.nameSimple} ${s}–${e}`,
        });
      }
      return {
        primaryChapterId: meta.id,
        targets: customList,
        totalAvailableInMode: e - s + 1,
      };
    }

    const segments = getJuzVerseSegments(input.customSelection.juzNumber);
    const preferredSeg =
      segments.find((seg) => seg.chapterId === input.preferredChapterId) ?? segments[0];
    if (!preferredSeg) {
      return { primaryChapterId: 1, targets: [], totalAvailableInMode: 0 };
    }
    const juzList: RevisionQueueTarget[] = [];
    for (
      let v = preferredSeg.startVerse;
      v <= preferredSeg.endVerse && juzList.length < capacity;
      v += 1
    ) {
      juzList.push({
        verseKey: `${preferredSeg.chapterId}:${v}`,
        chapterId: preferredSeg.chapterId,
        verseNumber: v,
        origin: "custom",
        dueLabel: `Juz ${input.customSelection.juzNumber} selection`,
      });
    }
    const totalJuzAyahs = segments.reduce((sum, seg) => sum + (seg.endVerse - seg.startVerse + 1), 0);
    return {
      primaryChapterId: preferredSeg.chapterId,
      targets: juzList,
      totalAvailableInMode: totalJuzAyahs,
    };
  }

  // Manzil mode: combine assessed long-term reviews + bounded daily slice from self-reported inventory
  const assessedManzil = records
    .filter((r) => isManzilRecord(r, input.prefs))
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt))
    .map((r): RevisionQueueTarget | null => {
      const parsed = parseVerseKey(r.verseKey);
      if (!parsed) return null;
      return {
        verseKey: r.verseKey,
        chapterId: parsed.chapterId,
        verseNumber: parsed.verseNumber,
        origin: "manzil-review",
        dueLabel: `Manzil cycle (${r.intervalDays}d interval)`,
      };
    })
    .filter((item): item is RevisionQueueTarget => item !== null);

  if (assessedManzil.length > 0 && !input.preferredChapterId) {
    return pickChapterBounded(assessedManzil);
  }

  const allInventorySegments = input.inventory.portions.flatMap(expandPortionToVerseRanges);
  if (allInventorySegments.length === 0) {
    return pickChapterBounded(assessedManzil);
  }

  // Pick a deterministic daily Surah rotation from the Hafiz's declared inventory, bounded to daily capacity
  const dayKey = getLocalDateKey(now);
  const dayNum = Number(dayKey.replace(/-/g, "")) || 1;
  const mergedMap = mergeChapterIntervals(allInventorySegments);
  const availableChapters = Array.from(mergedMap.keys()).sort((a, b) => a - b);

  const selectedChapter =
    input.preferredChapterId && mergedMap.has(input.preferredChapterId)
      ? input.preferredChapterId
      : availableChapters[dayNum % availableChapters.length]!;

  const chapterIntervals = mergedMap.get(selectedChapter) ?? [];
  const inventoryTargets: RevisionQueueTarget[] = [];
  for (const [s, e] of chapterIntervals) {
    for (let v = s; v <= e && inventoryTargets.length < capacity; v += 1) {
      inventoryTargets.push({
        verseKey: `${selectedChapter}:${v}`,
        chapterId: selectedChapter,
        verseNumber: v,
        origin: "declared-inventory",
        dueLabel: "From your memorised inventory",
      });
    }
    if (inventoryTargets.length >= capacity) break;
  }

  const totalDeclared = countSelfReportedAyahs(input.inventory);
  return {
    primaryChapterId: selectedChapter,
    targets: inventoryTargets.length > 0 ? inventoryTargets : assessedManzil.slice(0, capacity),
    totalAvailableInMode: assessedManzil.length + totalDeclared,
  };
}

/**
 * Computes conservative portion-level interval suggestions for consecutive reading/recitation.
 * Portion-level assessments never fabricate individual VerseReviewRecord mastery rows.
 */
export function getRecommendedPortionIntervalDays(
  rating: ReviewRating,
  assisted: boolean,
): number {
  if (rating === "again") return 1;
  if (rating === "hard") return 3;
  if (rating === "good") return assisted ? 4 : 7;
  // "mastered" (displayed as Easy in UI)
  return assisted ? 7 : 14;
}

export function buildContinuousPortionSelection(input: {
  kind: "surah" | "juz";
  chapterId?: number;
  startVerse?: number;
  endVerse?: number;
  juzNumber?: number;
}): ContinuousPortionSelection {
  if (input.kind === "juz") {
    const safeJuz = Math.max(1, Math.min(30, Math.floor(input.juzNumber ?? 30)));
    const segments = getJuzVerseSegments(safeJuz);
    const chosen =
      (input.chapterId ? segments.find((s) => s.chapterId === input.chapterId) : undefined) ??
      segments[0]!;
    const meta = QURAN_SURAH_META[chosen.chapterId - 1];
    const start = chosen.startVerse;
    const end = chosen.endVerse;
    return {
      portionKey: `juz:${safeJuz}:ch${chosen.chapterId}:${start}-${end}`,
      portionLabel: `Juz ${safeJuz} · ${chosen.chapterId}. ${meta?.nameSimple ?? `Surah ${chosen.chapterId}`} (${start}–${end})`,
      chapterId: chosen.chapterId,
      startVerse: start,
      endVerse: end,
      verseCount: Math.max(1, end - start + 1),
      juzNumber: safeJuz,
    };
  }

  const safeChapter = Math.max(1, Math.min(114, Math.floor(input.chapterId ?? 67)));
  const meta = QURAN_SURAH_META[safeChapter - 1] ?? QURAN_SURAH_META[66]!;
  const start = Math.max(1, Math.min(meta.versesCount, Math.floor(input.startVerse ?? 1)));
  const end = Math.max(start, Math.min(meta.versesCount, Math.floor(input.endVerse ?? meta.versesCount)));
  return {
    portionKey: `surah:${meta.id}:${start}-${end}`,
    portionLabel:
      start === 1 && end === meta.versesCount
        ? `${meta.id}. ${meta.nameSimple} (All ${meta.versesCount} ayahs)`
        : `${meta.id}. ${meta.nameSimple} (Ayahs ${start}–${end})`,
    chapterId: meta.id,
    startVerse: start,
    endVerse: end,
    verseCount: end - start + 1,
  };
}

export function loadPortionRevisionLogs(): PortionRevisionAssessmentRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(PORTION_REVISION_LOGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is PortionRevisionAssessmentRecord =>
        Boolean(entry && typeof entry.id === "string" && typeof entry.portionKey === "string"),
    );
  } catch {
    return [];
  }
}

export function savePortionRevisionLogs(logs: PortionRevisionAssessmentRecord[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(PORTION_REVISION_LOGS_KEY, JSON.stringify(logs.slice(0, 100)));
  } catch {
    // Ignore storage quota errors
  }
}

export function recordPortionRevisionAssessment(
  existing: PortionRevisionAssessmentRecord[],
  input: {
    id: string;
    selection: ContinuousPortionSelection;
    recallMode: RecallLevel;
    assisted: boolean;
    selfAssessment: ReviewRating;
    mistakeVerseKeys?: string[];
  },
  now = new Date(),
): PortionRevisionAssessmentRecord[] {
  if (existing.some((item) => item.id === input.id)) {
    return existing;
  }
  const recommendedDays = getRecommendedPortionIntervalDays(
    input.selfAssessment,
    input.assisted,
  );
  const nextDate = new Date(now.getTime() + recommendedDays * 24 * 60 * 60 * 1000);
  const entry: PortionRevisionAssessmentRecord = {
    id: input.id,
    portionKey: input.selection.portionKey,
    portionLabel: input.selection.portionLabel,
    chapterId: input.selection.chapterId,
    startVerse: input.selection.startVerse,
    endVerse: input.selection.endVerse,
    verseCount: input.selection.verseCount,
    juzNumber: input.selection.juzNumber,
    recallMode: input.recallMode,
    assisted: input.assisted,
    selfAssessment: input.selfAssessment,
    mistakeVerseKeys: Array.from(new Set(input.mistakeVerseKeys ?? [])),
    reviewedAt: now.toISOString(),
    recommendedNextReviewAt: nextDate.toISOString(),
    recommendedDays,
  };
  return [entry, ...existing].slice(0, 100);
}

/**
 * Selects the latest continuous portion assessments that are either due for revision
 * or flagged for follow-up ("again" / "hard"), without manufacturing per-ayah mastery.
 */
export function getRecommendedPortionsFromLogs(
  logs: PortionRevisionAssessmentRecord[],
  nowMs = Date.now(),
): PortionRevisionAssessmentRecord[] {
  if (!Array.isArray(logs) || logs.length === 0) return [];
  const latestByPortion = new Map<string, PortionRevisionAssessmentRecord>();
  const sortedNewestFirst = [...logs].sort((a, b) =>
    b.reviewedAt.localeCompare(a.reviewedAt),
  );
  for (const entry of sortedNewestFirst) {
    if (!latestByPortion.has(entry.portionKey)) {
      latestByPortion.set(entry.portionKey, entry);
    }
  }

  const urgencyRank = (rating: ReviewRating): number => {
    if (rating === "again") return 0;
    if (rating === "hard") return 1;
    if (rating === "good") return 2;
    return 3;
  };

  return Array.from(latestByPortion.values())
    .filter((entry) => {
      const dueMs = new Date(entry.recommendedNextReviewAt).getTime();
      const isDue = Number.isFinite(dueMs) && dueMs <= nowMs;
      return isDue || entry.selfAssessment === "again" || entry.selfAssessment === "hard";
    })
    .sort((a, b) => {
      const aDue = new Date(a.recommendedNextReviewAt).getTime() <= nowMs ? 0 : 1;
      const bDue = new Date(b.recommendedNextReviewAt).getTime() <= nowMs ? 0 : 1;
      if (aDue !== bDue) return aDue - bDue;
      const rankDiff = urgencyRank(a.selfAssessment) - urgencyRank(b.selfAssessment);
      if (rankDiff !== 0) return rankDiff;
      return a.recommendedNextReviewAt.localeCompare(b.recommendedNextReviewAt);
    });
}

export interface RevisionSurahGroup {
  chapterId: number;
  surahName: string;
  rangeSummary: string;
  targets: RevisionQueueTarget[];
}

/**
 * Formats an arbitrary set of ayah numbers in a Surah into concise human ranges
 * (e.g. [2, 3, 4, 8, 9, 28] -> "2–4, 8–9, 28").
 */
export function formatCompactVerseRanges(verseNumbers: number[]): string {
  const uniqueSorted = Array.from(
    new Set(verseNumbers.filter((n) => Number.isInteger(n) && n >= 1)),
  ).sort((a, b) => a - b);
  if (uniqueSorted.length === 0) return "";
  const parts: string[] = [];
  let start = uniqueSorted[0]!;
  let end = start;
  for (let i = 1; i < uniqueSorted.length; i += 1) {
    const val = uniqueSorted[i]!;
    if (val === end + 1) {
      end = val;
    } else {
      parts.push(start === end ? `${start}` : `${start}–${end}`);
      start = val;
      end = val;
    }
  }
  parts.push(start === end ? `${start}` : `${start}–${end}`);
  return parts.join(", ");
}

/**
 * Groups all queued ayahs for a Revision mode cleanly by Surah (one entry per Surah),
 * preserving priority ordering so a learner sees each Surah once regardless of how
 * many scattered ayahs inside it are due.
 */
export function buildRevisionSurahGroups(input: {
  mode: RevisionMode;
  reviews: Record<string, VerseReviewRecord>;
  inventory: MemorisationInventoryState;
  targetedTasks: TargetedPracticeTask[];
  prefs: RevisionPreferences;
  customSelection?:
    | { kind: "surah"; chapterId: number; startVerse: number; endVerse: number }
    | { kind: "juz"; juzNumber: number };
  now?: Date;
}): RevisionSurahGroup[] {
  const now = input.now ?? new Date();
  const nowMs = now.getTime();
  const records = Object.values(input.reviews);
  let candidates: RevisionQueueTarget[] = [];

  if (input.mode === "due") {
    candidates = records
      .filter((r) => isVerseDueForReview(r, now))
      .sort((a, b) => a.dueAt.localeCompare(b.dueAt) || a.masteryPercent - b.masteryPercent)
      .map((r): RevisionQueueTarget | null => {
        const parsed = parseVerseKey(r.verseKey);
        if (!parsed) return null;
        return {
          verseKey: r.verseKey,
          chapterId: parsed.chapterId,
          verseNumber: parsed.verseNumber,
          origin: "assessed-due",
          dueLabel: r.repetitions === 0 ? "Needs first full recall" : "Scheduled review due",
        };
      })
      .filter((item): item is RevisionQueueTarget => item !== null);
  } else if (input.mode === "sabqi") {
    candidates = records
      .filter((r) => isSabqiRecord(r, input.prefs, nowMs))
      .sort((a, b) => {
        const aDue = isVerseDueForReview(a, now) ? 0 : 1;
        const bDue = isVerseDueForReview(b, now) ? 0 : 1;
        return aDue - bDue || b.lastRatedAt.localeCompare(a.lastRatedAt);
      })
      .map((r): RevisionQueueTarget | null => {
        const parsed = parseVerseKey(r.verseKey);
        if (!parsed) return null;
        return {
          verseKey: r.verseKey,
          chapterId: parsed.chapterId,
          verseNumber: parsed.verseNumber,
          origin: "sabqi",
          dueLabel: `Studied within ${input.prefs.sabqiWindowDays}d`,
        };
      })
      .filter((item): item is RevisionQueueTarget => item !== null);
  } else if (input.mode === "weak") {
    candidates = records
      .filter((r) => isWeakAssessedRecord(r))
      .sort((a, b) => a.masteryPercent - b.masteryPercent)
      .map((r): RevisionQueueTarget | null => {
        const parsed = parseVerseKey(r.verseKey);
        if (!parsed) return null;
        return {
          verseKey: r.verseKey,
          chapterId: parsed.chapterId,
          verseNumber: parsed.verseNumber,
          origin: "weak",
          dueLabel: "Needs practice",
        };
      })
      .filter((item): item is RevisionQueueTarget => item !== null);
  } else if (input.mode === "mistake-recovery") {
    candidates = input.targetedTasks
      .filter((t) => !t.resolved)
      .map((t): RevisionQueueTarget | null => {
        const parsed = parseVerseKey(t.verseKey);
        if (!parsed) return null;
        return {
          verseKey: t.verseKey,
          chapterId: parsed.chapterId,
          verseNumber: parsed.verseNumber,
          origin: "mistake-recovery",
          dueLabel: t.reason || "Practice mistake follow-up",
        };
      })
      .filter((item): item is RevisionQueueTarget => item !== null);
  } else if (input.mode === "custom" && input.customSelection) {
    const built = buildRevisionSessionTargets({ ...input });
    candidates = built.targets;
  } else {
    // Long-Term Review ("manzil"): assessed long-term records + declared portions grouped cleanly by Surah
    const assessed = records
      .filter((r) => isManzilRecord(r, input.prefs))
      .sort((a, b) => a.dueAt.localeCompare(b.dueAt))
      .map((r): RevisionQueueTarget | null => {
        const parsed = parseVerseKey(r.verseKey);
        if (!parsed) return null;
        return {
          verseKey: r.verseKey,
          chapterId: parsed.chapterId,
          verseNumber: parsed.verseNumber,
          origin: "manzil-review",
          dueLabel: `Long-term cycle (${r.intervalDays}d)`,
        };
      })
      .filter((item): item is RevisionQueueTarget => item !== null);

    const seenKeys = new Set(assessed.map((item) => item.verseKey));
    const capacity = Math.max(3, Math.min(30, input.prefs.dailyRevisionCapacity || 10));
    const allInventorySegments = input.inventory.portions.flatMap(expandPortionToVerseRanges);
    const mergedMap = mergeChapterIntervals(allInventorySegments);
    const declaredTargets: RevisionQueueTarget[] = [];
    for (const [chId, intervals] of Array.from(mergedMap.entries()).sort((a, b) => a[0] - b[0])) {
      let addedForChapter = 0;
      for (const [s, e] of intervals) {
        for (let v = s; v <= e && addedForChapter < capacity; v += 1) {
          const vk = `${chId}:${v}`;
          if (seenKeys.has(vk)) continue;
          seenKeys.add(vk);
          declaredTargets.push({
            verseKey: vk,
            chapterId: chId,
            verseNumber: v,
            origin: "declared-inventory",
            dueLabel: "From already-memorised Quran",
          });
          addedForChapter += 1;
        }
        if (addedForChapter >= capacity) break;
      }
    }
    candidates = [...assessed, ...declaredTargets];
  }

  const byChapter = new Map<number, RevisionQueueTarget[]>();
  const chapterOrder: number[] = [];
  for (const target of candidates) {
    let bucket = byChapter.get(target.chapterId);
    if (!bucket) {
      bucket = [];
      byChapter.set(target.chapterId, bucket);
      chapterOrder.push(target.chapterId);
    }
    if (!bucket.some((existing) => existing.verseKey === target.verseKey)) {
      bucket.push(target);
    }
  }

  return chapterOrder.map((chapterId) => {
    const items = (byChapter.get(chapterId) ?? []).slice().sort((a, b) => a.verseNumber - b.verseNumber);
    const meta = QURAN_SURAH_META[chapterId - 1];
    return {
      chapterId,
      surahName: meta?.nameSimple ?? `Surah ${chapterId}`,
      rangeSummary: formatCompactVerseRanges(items.map((item) => item.verseNumber)),
      targets: items,
    };
  });
}

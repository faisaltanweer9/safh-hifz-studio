import { QURAN_SURAH_META } from "@/lib/hifz-analytics";
import type { VerseReviewRecord } from "@/lib/hifz-engine";
import type { PracticeSkillSelection } from "@/lib/hifz-exam";
import {
  getRecommendedPortionsFromLogs,
  type PortionRevisionAssessmentRecord,
} from "@/lib/progress/memorisation-inventory";

export type LearnerProfileId = "reader" | "beginner" | "active-hifz" | "hafiz";
export type DailyDurationPreset = 5 | 15 | 30;
export type DailyPlanCategory = "sabqi" | "manzil" | "sabaq" | "memory-lab" | "reading-listening";
export type DailyPlanItemStatus = "pending" | "completed" | "skipped";

export interface DailyPlanItem {
  id: string;
  category: DailyPlanCategory;
  title: string;
  subtitle: string;
  estimatedMinutes: number;
  status: DailyPlanItemStatus;
  targetRoute: "/" | "/hifz" | "/revision" | "/exam";
  targetChapterId: number;
  targetVerseNumber?: number;
  examSkill?: PracticeSkillSelection;
}

export interface DailyPlanState {
  date: string;
  profile: LearnerProfileId;
  budgetMinutes: number;
  items: DailyPlanItem[];
  updatedAt: string;
}

export const DAILY_PLAN_STORAGE_KEY = "safh_daily_plan_v1";

export const LEARNER_PROFILES: Array<{
  id: LearnerProfileId;
  label: string;
  description: string;
}> = [
  {
    id: "reader",
    label: "Quran Reader",
    description: "Listening, Tadabbur & steady daily recitation flow",
  },
  {
    id: "beginner",
    label: "Beginning Memorisation",
    description: "Short Surahs & gentle repetition with light review",
  },
  {
    id: "active-hifz",
    label: "Active Hifz Learner",
    description: "Balanced Sabaq, Sabqi due review & Memory Lab recall",
  },
  {
    id: "hafiz",
    label: "Revision-Focused Hafiz",
    description: "Manzil & Sabqi retention priority before any new ayahs",
  },
];

function getSurahName(chapterId: number): string {
  return QURAN_SURAH_META[chapterId - 1]?.nameSimple ?? `Surah ${chapterId}`;
}

function parseChapterVerse(key: string): { chapterId: number; verseNumber: number } | null {
  const [ch, v] = key.split(":").map(Number);
  if (!ch || !v) return null;
  return { chapterId: ch, verseNumber: v };
}

/**
 * Deterministically builds an adaptive daily plan strictly from real SM-2 records,
 * due reviews, weak ayahs, active Surah, and user preferences — never overloading new
 * memorisation when substantial revision is due.
 */
export function buildAdaptiveDailyPlan(input: {
  date: string;
  profile: LearnerProfileId;
  budgetMinutes: number;
  activeChapterId: number;
  lastStudied?: { chapterId: number; verseNumber: number; nameSimple?: string } | null;
  reviews: Record<string, VerseReviewRecord>;
  portionLogs?: PortionRevisionAssessmentRecord[];
  preserveEditsFrom?: DailyPlanState | null;
  nowMs?: number;
}): DailyPlanState {
  const nowMs = input.nowMs ?? Date.now();
  const safeBudget = Math.max(5, Math.min(90, Math.round(input.budgetMinutes || 15)));
  const allReviews = Object.values(input.reviews);
  const recommendedPortions = getRecommendedPortionsFromLogs(input.portionLogs ?? [], nowMs);

  const dueRecords = allReviews
    .filter((r) => new Date(r.dueAt).getTime() <= nowMs)
    .sort((a, b) => a.masteryPercent - b.masteryPercent || a.dueAt.localeCompare(b.dueAt));

  const weakRecords = allReviews
    .filter((r) => r.masteryPercent < 60)
    .sort((a, b) => a.masteryPercent - b.masteryPercent);

  const manzilRecords = allReviews
    .filter((r) => r.intervalDays >= 7 || r.masteryPercent >= 80)
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt));

  const fallbackChapter =
    input.lastStudied?.chapterId ??
    (input.profile === "beginner" ? 78 : input.activeChapterId || 67);
  const fallbackVerse = input.lastStudied?.verseNumber ?? 1;

  const items: DailyPlanItem[] = [];
  let allocated = 0;

  // 1. Prioritize Due Revision (Sabqi) whenever pending — prevents overloading new memorisation
  if (dueRecords.length > 0 && input.profile !== "reader") {
    const firstDue = parseChapterVerse(dueRecords[0]!.verseKey);
    const dueCh = firstDue?.chapterId ?? fallbackChapter;
    const dueVerse = firstDue?.verseNumber ?? 1;
    const mins = dueRecords.length >= 6 ? Math.min(15, Math.round(safeBudget * 0.5)) : Math.min(10, safeBudget);
    items.push({
      id: "plan-sabqi",
      category: "sabqi",
      title: `Revise ${dueRecords.length} due ayah${dueRecords.length === 1 ? "" : "s"} in ${getSurahName(dueCh)}`,
      subtitle: "Sabqi · Prioritized due spaced-repetition recall",
      estimatedMinutes: Math.max(3, mins),
      status: "pending",
      targetRoute: "/revision",
      targetChapterId: dueCh,
      targetVerseNumber: dueVerse,
    });
    allocated += mins;
  }

  // 2. Older Retention (Manzil) & Due Continuous Portion Assessments
  if (
    allocated < safeBudget &&
    (input.profile === "hafiz" || input.profile === "active-hifz") &&
    (manzilRecords.length >= 3 || recommendedPortions.length > 0)
  ) {
    const topPortion = recommendedPortions[0];
    const prioritizePortion =
      topPortion &&
      (manzilRecords.length < 3 ||
        topPortion.selfAssessment === "again" ||
        topPortion.selfAssessment === "hard" ||
        new Date(topPortion.recommendedNextReviewAt).getTime() <= nowMs);

    if (prioritizePortion && topPortion) {
      const mins = Math.min(12, Math.max(4, safeBudget - allocated));
      items.push({
        id: "plan-manzil",
        category: "manzil",
        title: `Revise portion · ${topPortion.portionLabel}`,
        subtitle:
          topPortion.mistakeVerseKeys.length > 0
            ? `Continuous portion follow-up (${topPortion.mistakeVerseKeys.length} slip${topPortion.mistakeVerseKeys.length === 1 ? "" : "s"} flagged)`
            : `Continuous portion review · due from your prior ${topPortion.selfAssessment === "mastered" ? "Easy" : topPortion.selfAssessment} assessment`,
        estimatedMinutes: mins,
        status: "pending",
        targetRoute: "/revision",
        targetChapterId: topPortion.chapterId,
        targetVerseNumber: topPortion.startVerse,
      });
      allocated += mins;
    } else if (manzilRecords.length >= 3) {
      const oldest = parseChapterVerse(manzilRecords[0]!.verseKey);
      const ch = oldest?.chapterId ?? fallbackChapter;
      const mins = Math.min(10, safeBudget - allocated);
      items.push({
        id: "plan-manzil",
        category: "manzil",
        title: `Manzil cycle · ${getSurahName(ch)}`,
        subtitle: `${manzilRecords.length} retained ayahs ready for strengthening`,
        estimatedMinutes: Math.max(3, mins),
        status: "pending",
        targetRoute: "/revision",
        targetChapterId: ch,
        targetVerseNumber: oldest?.verseNumber ?? 1,
      });
      allocated += mins;
    }
  }

  // 3. Quran Reading & Listening (core for Readers, gentle complement for others)
  if (input.profile === "reader" || allocated < safeBudget) {
    const mins =
      input.profile === "reader"
        ? Math.min(20, safeBudget)
        : Math.min(5, Math.max(2, safeBudget - allocated));
    items.push({
      id: "plan-listen-read",
      category: "reading-listening",
      title: `Listen & read ${getSurahName(fallbackChapter)} from ayah ${fallbackVerse}`,
      subtitle:
        input.profile === "reader"
          ? "Reflective recitation with live Tafsir & Hadith context"
          : "Warm up ear & pacing before recall",
      estimatedMinutes: Math.max(2, mins),
      status: "pending",
      targetRoute: "/",
      targetChapterId: fallbackChapter,
      targetVerseNumber: fallbackVerse,
    });
    allocated += mins;
  }

  // 4. Memory Lab targeted drill on weak/due ayahs
  if (allocated < safeBudget && input.profile !== "reader") {
    const targetCh =
      (weakRecords[0] ? parseChapterVerse(weakRecords[0].verseKey)?.chapterId : undefined) ??
      fallbackChapter;
    const mins = Math.min(7, Math.max(3, safeBudget - allocated));
    items.push({
      id: "plan-memory-lab",
      category: "memory-lab",
      title: `Memory Lab · ${getSurahName(targetCh)}`,
      subtitle:
        weakRecords.length > 0
          ? `${weakRecords.length} ayah${weakRecords.length === 1 ? "" : "s"} below 60% recall`
          : "Interactive sequence & next-ayah recall check",
      estimatedMinutes: mins,
      status: "pending",
      targetRoute: "/exam",
      targetChapterId: targetCh,
      examSkill: weakRecords.length > 0 ? "mistake-recovery" : "mixed",
    });
    allocated += mins;
  }

  // 5. New Memorisation (Sabaq) ONLY if revision load is modest (< 10 due) and profile isn't pure Hafiz revision
  const heavyRevisionBacklog = dueRecords.length >= 10;
  if (
    !heavyRevisionBacklog &&
    allocated < safeBudget &&
    (input.profile === "beginner" || input.profile === "active-hifz")
  ) {
    const sabaqMins = Math.max(3, safeBudget - allocated);
    items.push({
      id: "plan-sabaq",
      category: "sabaq",
      title: `Memorise new lines in ${getSurahName(fallbackChapter)}`,
      subtitle:
        input.profile === "beginner"
          ? "Sabaq · 2–3 new ayahs with Word-by-Word audio"
          : "Sabaq · Controlled new ayahs alongside due queue",
      estimatedMinutes: sabaqMins,
      status: "pending",
      targetRoute: "/",
      targetChapterId: fallbackChapter,
      targetVerseNumber: fallbackVerse,
    });
  }

  let orderedItems = items;
  if (input.preserveEditsFrom && input.preserveEditsFrom.date === input.date) {
    const prevById = new Map(input.preserveEditsFrom.items.map((item, idx) => [item.id, { item, idx }]));
    orderedItems = items
      .map((item, fallbackIdx) => {
        const prev = prevById.get(item.id);
        return {
          sortRank: prev ? prev.idx : 100 + fallbackIdx,
          nextItem: prev ? { ...item, status: prev.item.status } : item,
        };
      })
      .sort((a, b) => a.sortRank - b.sortRank)
      .map((x) => x.nextItem);
  }

  return {
    date: input.date,
    profile: input.profile,
    budgetMinutes: safeBudget,
    items: orderedItems,
    updatedAt: new Date(nowMs).toISOString(),
  };
}

/**
 * Automatically recognises completed plan items when matching canonical today activity exists
 * (never overrides manually skipped items and never fabricates learning records).
 */
export function applyActivityToDailyPlan(
  plan: DailyPlanState,
  input: {
    date: string;
    todayCategories: Set<string>;
    ratedDueOrRecentToday?: boolean;
  },
): DailyPlanState {
  if (plan.date !== input.date) return plan;

  let changed = false;
  const nextItems = plan.items.map((item) => {
    if (item.status !== "pending") return item;
    let matched = false;
    if (item.category === "sabaq" && input.todayCategories.has("hifz")) {
      matched = true;
    } else if (
      (item.category === "sabqi" || item.category === "manzil") &&
      (input.todayCategories.has("revision") || Boolean(input.ratedDueOrRecentToday))
    ) {
      matched = true;
    } else if (item.category === "memory-lab" && input.todayCategories.has("exam")) {
      matched = true;
    } else if (
      item.category === "reading-listening" &&
      (input.todayCategories.has("listen_ayah") ||
        input.todayCategories.has("listen_duration") ||
        input.todayCategories.has("hadith") ||
        input.todayCategories.has("hifz"))
    ) {
      matched = true;
    }
    if (!matched) return item;
    changed = true;
    return { ...item, status: "completed" as const };
  });

  if (!changed) return plan;
  return {
    ...plan,
    items: nextItems,
    updatedAt: new Date().toISOString(),
  };
}

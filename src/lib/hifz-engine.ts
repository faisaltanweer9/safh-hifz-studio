export type RecallLevel = "visible" | "first-words" | "blur" | "blindfold";
export type ScriptVariant = "uthmani" | "indopak";
export type ReviewRating = "again" | "hard" | "good" | "mastered";

export type PracticeAssessmentState =
  | "studied"
  | "assisted-recall"
  | "independent-recall"
  | "revision-needed"
  | "retained";

export interface VerseReviewRecord {
  verseKey: string;
  intervalDays: number;
  easeFactor: number;
  repetitions: number;
  masteryPercent: number;
  lastRatedAt: string;
  dueAt: string;
  lastPracticeType?: PracticeAssessmentState;
  independentCount?: number;
  assistedCount?: number;
}

export interface MutashabihatHint {
  verseKey: string;
  similarVerseKey: string;
  kind?: "mutashabihat" | "transition";
  note: string;
  focusDifference: string;
}

export interface OasisProgress {
  totalDrops: number;
  treesPlanted: number;
  currentTreeDrops: number;
  dropsPerTree: number;
  progressPercent: number;
  dropsToNextTree: number;
  stageIndex: number;
  stageTitle: string;
  hadithCue: string;
}

export interface OasisLevelTier {
  level: number;
  biomeTitle: string;
  minTrees: number;
  minStreakDays: number;
  forestRangeLabel: string;
  unlocked?: boolean;
  isCurrent?: boolean;
}

export interface OasisForestSummary {
  level: number;
  biomeTitle: string;
  forestTreeCount: number;
  streakBonusTrees: number;
  nextLevelHint: string;
  tiers: OasisLevelTier[];
}

export interface JuzSlice {
  juz: number;
  label: string;
  range: string;
  startChapterId?: number;
  claimedBy: string | null;
  status: "open" | "claimed" | "completed";
  updatedAt?: string;
}

export interface KhatamGoalPlan {
  completedJuz: number;
  claimedJuz: number;
  openJuz: number;
  remainingJuz: number;
  remainingPages: number;
  targetDays: number;
  dailyPagesNeeded: number;
  myClaimedCount: number;
  myCompletedCount: number;
  directedJuz: JuzSlice | null;
  directedChapterId: number;
  recommendedGoalPayload: {
    category: "QURAN";
    period: "daily";
    targetAmount: number;
    type: "PAGES";
  };
}

export interface KhatamCircleState {
  id: string;
  name: string;
  organizer: string;
  subtitle: string;
  slices: JuzSlice[];
}

export const DROPS_PER_TREE = 10;

export const DEFAULT_RECITER_ID = "6";

export const RECITER_OPTIONS = [
  {
    id: "6",
    name: "Shaykh Mahmoud Khalil Al-Husary",
    shortName: "Shaykh Al-Husary",
    style: "Tajweed Classic · Default",
  },
  {
    id: "12",
    name: "Shaykh Mahmoud Khalil Al-Husary (Muallim)",
    shortName: "Shaykh Al-Husary (Muallim)",
    style: "Teacher Pace · Kids & Hifz",
  },
  {
    id: "yasser-dosari",
    name: "Shaykh Yasser Al-Dosari",
    shortName: "Shaykh Yasser Al-Dosari",
    style: "Haramain Recitation",
  },
  {
    id: "7",
    name: "Shaykh Mishary Rashid Alafasy",
    shortName: "Shaykh Alafasy",
    style: "Clear Hifz Pace",
  },
  {
    id: "2",
    name: "Shaykh Abdul Basit Abdul Samad",
    shortName: "Shaykh Abdul Basit",
    style: "Murattal · Precision",
  },
  {
    id: "9",
    name: "Shaykh Muhammad Siddiq Al-Minshawi",
    shortName: "Shaykh Al-Minshawi",
    style: "Murattal · Classic",
  },
  {
    id: "5",
    name: "Shaykh Hani Ar-Rifai",
    shortName: "Shaykh Ar-Rifai",
    style: "Warm · Reflective",
  },
] as const;

export const TRANSLATION_OPTIONS = [
  { id: 20, name: "Saheeh International" },
  { id: 85, name: "M.A.S. Abdel Haleem" },
  { id: 84, name: "Mufti Taqi Usmani" },
] as const;

export const RAMADAN_HIFZ_PRESETS = [
  { chapterId: 67, title: "Al-Mulk", subtitle: "30 ayahs · Nightly Recitation", tag: "Most Popular" },
  { chapterId: 18, title: "Al-Kahf", subtitle: "First 10 ayahs · Sahih Muslim 809", tag: "Ramadan Goal" },
  { chapterId: 36, title: "Ya-Sin", subtitle: "83 ayahs · Makkan Surah", tag: "Makkan" },
  { chapterId: 55, title: "Ar-Rahman", subtitle: "78 ayahs · Mutashabihat Guard", tag: "Rhythm" },
  { chapterId: 78, title: "An-Naba", subtitle: "40 ayahs · Juz 'Amma Opener", tag: "Juz 30" },
  { chapterId: 1, title: "Al-Fatihah", subtitle: "7 ayahs · Pillar of Salah", tag: "Foundation" },
  { chapterId: 112, title: "Al-Ikhlas", subtitle: "4 ayahs · One-third of Quran", tag: "Quick Win" },
] as const;

export const MUTASHABIHAT_HINTS: Record<string, MutashabihatHint> = {
  "1:6": {
    verseKey: "1:6",
    similarVerseKey: "1:7",
    kind: "transition",
    note: "Distinguish 'ihdina' (direct petition) before 'sirat alladhina an'amta alayhim'.",
    focusDifference: "اِهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ vs صِرَاطَ الَّذِينَ أَنْعَمْتَ",
  },
  "2:35": {
    verseKey: "2:35",
    similarVerseKey: "7:19",
    kind: "mutashabihat",
    note: "In Al-Baqarah 2:35 it uses 'wa kula minha raghadan haythu shi'tuma' (with raghadan); Al-A'raf 7:19 omits 'raghadan'.",
    focusDifference: "رَغَدًا حَيْثُ شِئْتُمَا (2:35) vs فَكُلَا مِنْ حَيْثُ شِئْتُمَا (7:19)",
  },
  "2:255": {
    verseKey: "2:255",
    similarVerseKey: "3:2",
    kind: "mutashabihat",
    note: "Ayat al-Kursi begins with 'Allahu la ilaha illa huwa al-Hayyul-Qayyum', followed immediately by 'la ta'khudhuhu sinatun wa la nawm'.",
    focusDifference: "لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ",
  },
  "55:13": {
    verseKey: "55:13",
    similarVerseKey: "55:16",
    kind: "mutashabihat",
    note: "Ar-Rahman repeats 'Fabi-ayyi ala-i Rabbikuma tukadhdhiban' 31 times — anchor the exact preceding blessing each time.",
    focusDifference: "Anchor the ayah right before each refrain to stay on count.",
  },
  "67:1": {
    verseKey: "67:1",
    similarVerseKey: "67:2",
    kind: "transition",
    note: "Keep the ending sequence crisp: 'wa Huwa 'ala kulli shay'in Qadir' precedes 'Alladhi khalaqa al-mawta wal-hayah'.",
    focusDifference: "عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ → الَّذِي خَلَقَ الْمَوْتَ",
  },
  "67:14": {
    verseKey: "67:14",
    similarVerseKey: "67:13",
    kind: "transition",
    note: "Notice the transition from 'Alimun bidhatis-sudur' (67:13) to 'Ala ya'lamu man khalaq, wa Huwal-Latiful-Khabir' (67:14).",
    focusDifference: "عَلِيمٌ بِذَاتِ الصُّدُورِ → أَلَا يَعْلَمُ مَنْ خَلَقَ",
  },
  "109:3": {
    verseKey: "109:3",
    similarVerseKey: "109:5",
    kind: "mutashabihat",
    note: "Al-Kafirun echoes 109:3 and 109:5 with identical wording: 'Wa la antum 'abiduna ma a'bud', while 109:4 uses 'ana 'abidun ma 'abadtum'.",
    focusDifference: "109:3 & 109:5 identical vs 109:4",
  },
  "112:3": {
    verseKey: "112:3",
    similarVerseKey: "112:4",
    kind: "transition",
    note: "Crisp ending distinction: 'Lam yalid wa lam yulad' leads into 'wa lam yakun lahu kufuwan ahad'.",
    focusDifference: "لَمْ يَلِدْ وَلَمْ يُولَدْ → كُفُوًا أَحَدٌ",
  },
};

export function maskArabicForRecall(
  arabicText: string,
  level: RecallLevel,
  revealed: boolean,
): { visiblePrefix: string; maskedRemainder: string; isHidden: boolean } {
  const trimmed = arabicText.trim();
  if (!trimmed || level === "visible" || revealed) {
    return { visiblePrefix: trimmed, maskedRemainder: "", isHidden: false };
  }

  const words = trimmed.split(/\s+/).filter(Boolean);
  if (level === "first-words") {
    const prefixCount = Math.min(2, Math.max(1, words.length));
    return {
      visiblePrefix: words.slice(0, prefixCount).join(" "),
      maskedRemainder: words.slice(prefixCount).join(" "),
      isHidden: words.length > prefixCount,
    };
  }

  if (level === "blur") {
    return {
      visiblePrefix: "",
      maskedRemainder: trimmed,
      isHidden: true,
    };
  }

  return {
    visiblePrefix: "",
    maskedRemainder: words.map(() => "•••").join(" "),
    isHidden: true,
  };
}

export interface Sm2ReviewOptions {
  assisted?: boolean;
  recallLevel?: RecallLevel;
}

export function computeNextSm2Review(
  prev: VerseReviewRecord | undefined,
  rating: ReviewRating,
  now = new Date(),
  options: Sm2ReviewOptions = {},
): { record: VerseReviewRecord; dropsEarned: number } {
  const prevEase = prev?.easeFactor ?? 2.5;
  const prevInterval = prev?.intervalDays ?? 0;
  const prevReps = prev?.repetitions ?? 0;
  const prevMastery = prev?.masteryPercent ?? 20;
  const prevIndependent = prev?.independentCount ?? 0;
  const prevAssisted = prev?.assistedCount ?? 0;

  let easeFactor = prevEase;
  let intervalDays = 1;
  let repetitions = prevReps;
  let masteryPercent = prevMastery;
  let dropsEarned = 1;

  if (rating === "again") {
    easeFactor = Math.max(1.3, Number((prevEase - 0.2).toFixed(2)));
    intervalDays = 1;
    repetitions = 0;
    masteryPercent = Math.max(15, prevMastery - 10);
    dropsEarned = 0;
  } else if (rating === "hard") {
    easeFactor = Math.max(1.4, Number((prevEase - 0.1).toFixed(2)));
    intervalDays = prevReps === 0 ? 1 : Math.max(1, Math.round(prevInterval * 1.2));
    repetitions = prevReps + 1;
    masteryPercent = Math.min(85, prevMastery + 12);
    dropsEarned = 1;
  } else if (rating === "good") {
    easeFactor = Number(Math.min(2.8, prevEase + 0.04).toFixed(2));
    intervalDays =
      prevReps === 0 ? 1 : prevReps === 1 ? 3 : Math.round(Math.max(1, prevInterval) * easeFactor);
    repetitions = prevReps + 1;
    masteryPercent = Math.min(95, prevMastery + 22);
    dropsEarned = 1;
  } else {
    easeFactor = Number(Math.min(3.0, prevEase + 0.12).toFixed(2));
    intervalDays =
      prevReps === 0 ? 4 : Math.round(Math.max(2, prevInterval) * easeFactor * 1.25);
    repetitions = prevReps + 1;
    masteryPercent = 100;
    dropsEarned = 2;
  }

  const dueDate = new Date(now.getTime() + intervalDays * 24 * 60 * 60 * 1000);
  const usedAssistance = Boolean(options.assisted) || options.recallLevel === "visible";

  let lastPracticeType: PracticeAssessmentState;
  let independentCount = prevIndependent;
  let assistedCount = prevAssisted;

  if (rating === "again") {
    lastPracticeType = "revision-needed";
  } else if (usedAssistance) {
    lastPracticeType = "assisted-recall";
    assistedCount += 1;
  } else if (prevReps >= 2 && rating !== "hard" && masteryPercent >= 80) {
    lastPracticeType = "retained";
    independentCount += 1;
  } else {
    lastPracticeType = "independent-recall";
    independentCount += 1;
  }

  return {
    dropsEarned,
    record: {
      verseKey: prev?.verseKey ?? "",
      intervalDays,
      easeFactor,
      repetitions,
      masteryPercent,
      lastRatedAt: now.toISOString(),
      dueAt: dueDate.toISOString(),
      lastPracticeType,
      independentCount,
      assistedCount,
    },
  };
}

export function isVerseDueForReview(
  record: VerseReviewRecord | undefined,
  now = new Date(),
): boolean {
  if (!record) return false;
  if (record.repetitions === 0 || record.masteryPercent < 60) return true;
  const dueMs = Date.parse(record.dueAt);
  if (Number.isNaN(dueMs)) return false;
  return dueMs <= now.getTime();
}

export function calculateOasisProgress(totalDrops: number): OasisProgress {
  const safeDrops = Math.max(0, Math.floor(totalDrops));
  const treesPlanted = Math.floor(safeDrops / DROPS_PER_TREE);
  const currentTreeDrops = safeDrops % DROPS_PER_TREE;
  const progressPercent = Math.round((currentTreeDrops / DROPS_PER_TREE) * 100);
  const dropsToNextTree = DROPS_PER_TREE - currentTreeDrops;

  let stageIndex = 0;
  let stageTitle = "First Seed";
  if (currentTreeDrops >= 8) {
    stageIndex = 3;
    stageTitle = "Flowering Palm";
  } else if (currentTreeDrops >= 5) {
    stageIndex = 2;
    stageTitle = "Young Sapling";
  } else if (currentTreeDrops >= 2) {
    stageIndex = 1;
    stageTitle = "Nurtured Sprout";
  }

  return {
    totalDrops: safeDrops,
    treesPlanted,
    currentTreeDrops,
    dropsPerTree: DROPS_PER_TREE,
    progressPercent,
    dropsToNextTree,
    stageIndex,
    stageTitle,
    hadithCue:
      "A calm visual reflection of daily Hifz review, dhikr habits, and steady consistency.",
  };
}

export const OASIS_LEVEL_TIERS: OasisLevelTier[] = [
  {
    level: 1,
    biomeTitle: "Quiet Seedling",
    minTrees: 0,
    minStreakDays: 0,
    forestRangeLabel: "Focal Tree",
  },
  {
    level: 2,
    biomeTitle: "Emergent Grove",
    minTrees: 1,
    minStreakDays: 3,
    forestRangeLabel: "1–3 Forest Trees",
  },
  {
    level: 3,
    biomeTitle: "Flourishing Orchard",
    minTrees: 3,
    minStreakDays: 7,
    forestRangeLabel: "4–6 Forest Trees",
  },
  {
    level: 4,
    biomeTitle: "Deep-Rooted Sanctuary",
    minTrees: 6,
    minStreakDays: 14,
    forestRangeLabel: "7–9 Forest Trees",
  },
  {
    level: 5,
    biomeTitle: "Steadfast Canopy",
    minTrees: 10,
    minStreakDays: 21,
    forestRangeLabel: "10+ Full Forest",
  },
];

export function getOasisForestSummary(
  treesPlanted: number,
  streakDays: number,
): OasisForestSummary {
  const safeTrees = Math.max(0, Math.floor(treesPlanted));
  const safeStreak = Math.max(0, Math.floor(streakDays));
  const streakBonusTrees = Math.floor(safeStreak / 3);
  const forestTreeCount = Math.min(10, safeTrees + streakBonusTrees);

  let currentTier = OASIS_LEVEL_TIERS[0];
  for (const tier of OASIS_LEVEL_TIERS) {
    if (safeTrees >= tier.minTrees || safeStreak >= tier.minStreakDays) {
      currentTier = tier;
    }
  }

  const nextTier = OASIS_LEVEL_TIERS.find((t) => t.level === currentTier.level + 1);
  const nextLevelHint = nextTier
    ? `Log ${Math.max(0, nextTier.minTrees - safeTrees)} more garden tree${
        nextTier.minTrees - safeTrees === 1 ? "" : "s"
      } (or ${nextTier.minStreakDays}-day streak) to reach Stage ${nextTier.level} · ${
        nextTier.biomeTitle
      }.`
    : "All 5 symbolic consistency stages reached — keep tending your daily revision cadence.";

  const tiers: OasisLevelTier[] = OASIS_LEVEL_TIERS.map((tier) => ({
    ...tier,
    unlocked: safeTrees >= tier.minTrees || safeStreak >= tier.minStreakDays,
    isCurrent: tier.level === currentTier.level,
  }));

  return {
    level: currentTier.level,
    biomeTitle: currentTier.biomeTitle,
    forestTreeCount,
    streakBonusTrees,
    nextLevelHint,
    tiers,
  };
}

const JUZ_START_CHAPTERS: number[] = [
  1, 2, 2, 3, 4, 4, 5, 6, 7, 8,
  9, 11, 12, 15, 17, 18, 21, 23, 25, 27,
  29, 33, 36, 39, 41, 46, 51, 58, 67, 78,
];

export function getJuzStartChapterId(juz: number): number {
  const safeIdx = Math.max(0, Math.min(29, Math.floor(juz) - 1));
  return JUZ_START_CHAPTERS[safeIdx] ?? 1;
}

export const JUZ_SUMMARY_RANGES: Array<[string, string]> = [
  ["Al-Fatihah 1 — Al-Baqarah 141", "Alif Lam Meem"],
  ["Al-Baqarah 142 — 252", "Sayaqool"],
  ["Al-Baqarah 253 — Ali 'Imran 92", "Tilkar-Rusul"],
  ["Ali 'Imran 93 — An-Nisa 23", "Lan Tanaalu"],
  ["An-Nisa 24 — 147", "Wal-Muhsanat"],
  ["An-Nisa 148 — Al-Ma'idah 81", "La Yuhibbullah"],
  ["Al-Ma'idah 82 — Al-An'am 110", "Wa Idha Sami'u"],
  ["Al-An'am 111 — Al-A'raf 87", "Wa Law Annana"],
  ["Al-A'raf 88 — Al-Anfal 40", "Qalal-Mala'u"],
  ["Al-Anfal 41 — At-Tawbah 92", "Wa'lamu"],
  ["At-Tawbah 93 — Hud 5", "Ya'tadhiruna"],
  ["Hud 6 — Yusuf 52", "Wa Ma Min Dabbah"],
  ["Yusuf 53 — Ibrahim 52", "Wa Ma Ubarri'u"],
  ["Al-Hijr 1 — An-Nahl 128", "Rubama"],
  ["Al-Isra 1 — Al-Kahf 74", "Subhanalladhi"],
  ["Al-Kahf 75 — Ta-Ha 135", "Qala Alam"],
  ["Al-Anbiya 1 — Al-Hajj 78", "Iqtaraba"],
  ["Al-Mu'minun 1 — Al-Furqan 20", "Qad Aflaha"],
  ["Al-Furqan 21 — An-Naml 55", "Wa Qalalladhina"],
  ["An-Naml 56 — Al-'Ankabut 45", "Amman Khalaqa"],
  ["Al-'Ankabut 46 — Al-Ahzab 30", "Utlu Ma Uhiya"],
  ["Al-Ahzab 31 — Ya-Sin 27", "Wa Man Yaqnut"],
  ["Ya-Sin 28 — Az-Zumar 31", "Wa Ma Liya"],
  ["Az-Zumar 32 — Fussilat 46", "Fa Man Azlamu"],
  ["Fussilat 47 — Al-Jathiyah 37", "Ilayhi Yuraddu"],
  ["Al-Ahqaf 1 — Adh-Dhariyat 30", "Ha-Meem"],
  ["Adh-Dhariyat 31 — Al-Hadid 29", "Qala Fa Ma Khatbukum"],
  ["Al-Mujadila 1 — At-Tahrim 12", "Qad Sami'allahu"],
  ["Al-Mulk 1 — Al-Mursalat 50", "Tabarakalladhi"],
  ["An-Naba 1 — An-Nas 6", "'Amma Yatasa'alun"],
];

export function normalizeCircleId(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return cleaned || "ramadan-khatam";
}

function formatCircleTitle(circleId: string): string {
  return circleId
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function createOpenKhatamCircle(
  id = "ramadan-khatam",
  name?: string,
  organizer = "Safh Community",
): KhatamCircleState {
  const safeId = normalizeCircleId(id);
  const resolvedName = name?.trim() || formatCircleTitle(safeId) || "Ramadan Khatam Circle";

  return {
    id: safeId,
    name: resolvedName,
    organizer: organizer.trim() || "Safh Community",
    subtitle: "Share this circle code or invite link so friends & family claim and finish all 30 Juz together.",
    slices: JUZ_SUMMARY_RANGES.map(([range, label], idx) => {
      const juz = idx + 1;
      return {
        juz,
        label,
        range,
        startChapterId: getJuzStartChapterId(juz),
        claimedBy: null,
        status: "open",
      };
    }),
  };
}

export function applyCircleSliceAction(
  circle: KhatamCircleState,
  input: {
    action: "claim" | "complete" | "release";
    juzNumber: number;
    participantName?: string;
  },
): KhatamCircleState {
  const safeJuz = Math.max(1, Math.min(30, Math.floor(input.juzNumber)));
  const actor = input.participantName?.trim() || "Guest Memorizer";
  const now = new Date().toISOString();

  return {
    ...circle,
    slices: circle.slices.map((slice) => {
      if (slice.juz !== safeJuz) return slice;
      if (input.action === "claim") {
        return {
          ...slice,
          claimedBy: actor,
          status: "claimed",
          updatedAt: now,
        };
      }
      if (input.action === "complete") {
        return {
          ...slice,
          claimedBy: slice.claimedBy || actor,
          status: "completed",
          updatedAt: now,
        };
      }
      return {
        ...slice,
        claimedBy: null,
        status: "open",
        updatedAt: now,
      };
    }),
  };
}

export function createSeededKhatamCircle(
  id = "ramadan-global-1447",
  name = "Ramadan Global Hifz & Khatam Circle",
): KhatamCircleState {
  const preclaimedNames: Record<number, { who: string; done: boolean }> = {
    1: { who: "Faisal T.", done: true },
    2: { who: "Amina K.", done: true },
    3: { who: "Bilal S.", done: true },
    4: { who: "Maryam H.", done: true },
    5: { who: "Omar Z.", done: true },
    6: { who: "Zainab R.", done: true },
    7: { who: "Tariq N.", done: true },
    8: { who: "Hana M.", done: true },
    9: { who: "Yusuf A.", done: false },
    10: { who: "Khadija B.", done: true },
    11: { who: "Ibrahim D.", done: false },
    18: { who: "Sara W.", done: true },
    29: { who: "Faisal T.", done: false },
    30: { who: "Safh Youth Halaqah", done: true },
  };

  return {
    id,
    name,
    organizer: "Safh Community · Buildathon Showcase",
    subtitle: "Claim 1 Juz this week so we finish a complete collective Khatam together before Eid.",
    slices: JUZ_SUMMARY_RANGES.map(([range, label], idx) => {
      const juz = idx + 1;
      const preset = preclaimedNames[juz];
      return {
        juz,
        label,
        range,
        startChapterId: getJuzStartChapterId(juz),
        claimedBy: preset ? preset.who : null,
        status: preset ? (preset.done ? "completed" : "claimed") : "open",
      };
    }),
  };
}

export function getCircleStats(circle: KhatamCircleState) {
  const total = circle.slices.length;
  const completed = circle.slices.filter((s) => s.status === "completed").length;
  const claimed = circle.slices.filter((s) => s.status === "claimed").length;
  const open = total - completed - claimed;
  const completionPercent = Math.round(((completed + claimed * 0.5) / total) * 100);
  return {
    total,
    completed,
    claimed,
    open,
    completionPercent,
  };
}

export function computeKhatamGoalPlan(
  circle: KhatamCircleState,
  participantName: string,
  targetDays = 10,
): KhatamGoalPlan {
  const stats = getCircleStats(circle);
  const safeDays = Math.max(1, Math.min(60, Math.floor(targetDays)));
  const normalizedName = participantName.trim().toLowerCase();

  const myClaimedSlices = circle.slices.filter(
    (s) =>
      s.status === "claimed" &&
      Boolean(normalizedName) &&
      (s.claimedBy ?? "").trim().toLowerCase() === normalizedName,
  );
  const myCompletedCount = circle.slices.filter(
    (s) =>
      s.status === "completed" &&
      Boolean(normalizedName) &&
      (s.claimedBy ?? "").trim().toLowerCase() === normalizedName,
  ).length;

  const remainingJuz = Math.max(0, stats.total - stats.completed);
  const remainingPages = remainingJuz * 20;
  const dailyPagesNeeded =
    remainingPages === 0 ? 1 : Math.max(1, Math.ceil(remainingPages / safeDays));

  const directedJuz =
    myClaimedSlices[0] ??
    circle.slices.find((s) => s.status === "claimed") ??
    circle.slices.find((s) => s.status === "open") ??
    null;

  const directedChapterId = directedJuz
    ? directedJuz.startChapterId ?? getJuzStartChapterId(directedJuz.juz)
    : 1;

  return {
    completedJuz: stats.completed,
    claimedJuz: stats.claimed,
    openJuz: stats.open,
    remainingJuz,
    remainingPages,
    targetDays: safeDays,
    dailyPagesNeeded,
    myClaimedCount: myClaimedSlices.length,
    myCompletedCount,
    directedJuz,
    directedChapterId,
    recommendedGoalPayload: {
      category: "QURAN",
      period: "daily",
      targetAmount: dailyPagesNeeded,
      type: "PAGES",
    },
  };
}

export type GuidedSessionStageId = "listen" | "repeat" | "recall" | "connect";

export interface GuidedStageDefinition {
  id: GuidedSessionStageId;
  order: number;
  label: string;
  summary: string;
}

export const GUIDED_STAGES: readonly GuidedStageDefinition[] = [
  {
    id: "listen",
    order: 1,
    label: "Listen",
    summary: "Hear the ayah clearly with steady recitation and word meaning before reciting.",
  },
  {
    id: "repeat",
    order: 2,
    label: "Repeat",
    summary: "Recite along cleanly with deliberate repetitions until the flow feels steady.",
  },
  {
    id: "recall",
    order: 3,
    label: "Recall",
    summary: "Recite the ayah from memory, then reveal and compare carefully.",
  },
  {
    id: "connect",
    order: 4,
    label: "Connect",
    summary: "Link this ayah with the previous ayahs in order so the passage flows together.",
  },
] as const;

export function normalizeGuidedStageId(raw: string | undefined): GuidedSessionStageId {
  if (raw === "listen" || raw === "repeat" || raw === "recall" || raw === "connect") {
    return raw;
  }
  if (raw === "understand" || raw === "memorise") return "repeat";
  if (raw === "verify" || raw === "retain") return "connect";
  return "listen";
}

export function getGuidedStageIndex(stageId: GuidedSessionStageId): number {
  const idx = GUIDED_STAGES.findIndex((s) => s.id === stageId);
  return idx >= 0 ? idx : 0;
}

export const GUIDED_CONNECT_GROUP_SIZE = 4;

export function getCumulativeConnectBounds(
  rangeStart: number,
  rangeEnd: number,
  currentAyahNumber: number,
): { from: number; to: number; isRangeLink: boolean } {
  const safeStart = Math.max(1, Math.floor(rangeStart));
  const safeEnd = Math.max(safeStart, Math.floor(rangeEnd));
  const safeCurrent = Math.max(safeStart, Math.min(safeEnd, Math.floor(currentAyahNumber)));
  const span = safeEnd - safeStart + 1;
  // For longer portions (e.g. a whole Surah or Juz), connect flexible 4-ayah groups rather than repeating 1..25
  const groupStart =
    span > 5
      ? safeStart +
        Math.floor((safeCurrent - safeStart) / GUIDED_CONNECT_GROUP_SIZE) *
          GUIDED_CONNECT_GROUP_SIZE
      : safeStart;
  return {
    from: groupStart,
    to: safeCurrent,
    isRangeLink: safeCurrent > groupStart,
  };
}

export type HifzSessionTrack = "sabaq" | "sabqi" | "manzil";

export interface HifzSessionTrackMeta {
  id: HifzSessionTrack;
  label: string;
  subtitle: string;
  suggestedAyahs: number;
  suggestedRepetitions: number;
  suggestedRecall: RecallLevel;
}

export const HIFZ_SESSION_TRACKS: readonly HifzSessionTrackMeta[] = [
  {
    id: "sabaq",
    label: "Sabaq (New)",
    subtitle: "Memorise new ayahs cleanly with guided loops and recall checks.",
    suggestedAyahs: 3,
    suggestedRepetitions: 5,
    suggestedRecall: "first-words",
  },
  {
    id: "sabqi",
    label: "Sabqi (Recent)",
    subtitle: "Strengthen recently memorised ayahs from the past week.",
    suggestedAyahs: 5,
    suggestedRepetitions: 3,
    suggestedRecall: "blur",
  },
  {
    id: "manzil",
    label: "Manzil (Retention)",
    subtitle: "Verify older memorised passages from memory.",
    suggestedAyahs: 7,
    suggestedRepetitions: 1,
    suggestedRecall: "blindfold",
  },
] as const;

export interface GuidedPracticeLog {
  track?: HifzSessionTrack;
  studiedKeys: string[];
  assistedKeys: string[];
  independentKeys: string[];
  revisionKeys: string[];
  skippedStages: GuidedSessionStageId[];
}

export interface GuidedSessionOutcome {
  ayahsStudied: number;
  independentRecalls: number;
  assistedRecalls: number;
  revisionNeeded: number;
  skippedStageCount: number;
  nextScheduledDays: number | null;
}

export function computeGuidedSessionOutcome(
  log: GuidedPracticeLog,
  reviews: Record<string, VerseReviewRecord>,
  rangeVerseKeys: string[],
): GuidedSessionOutcome {
  const independentSet = new Set(log.independentKeys);
  const assistedSet = new Set(log.assistedKeys);
  const revisionSet = new Set(log.revisionKeys);
  const studiedSet = new Set([
    ...log.studiedKeys,
    ...log.independentKeys,
    ...log.assistedKeys,
    ...log.revisionKeys,
  ]);

  let minInterval: number | null = null;
  for (const key of rangeVerseKeys) {
    const rec = reviews[key];
    if (rec && Number.isFinite(rec.intervalDays)) {
      minInterval = minInterval === null ? rec.intervalDays : Math.min(minInterval, rec.intervalDays);
    }
  }

  return {
    ayahsStudied: studiedSet.size,
    independentRecalls: independentSet.size,
    assistedRecalls: assistedSet.size,
    revisionNeeded: revisionSet.size,
    skippedStageCount: log.skippedStages.length,
    nextScheduledDays: minInterval,
  };
}

export interface PersistedGuidedSession {
  portionKey: string;
  chapterId: number;
  studioMode: "adaptive" | "guided";
  sessionId: string;
  sessionTrack: HifzSessionTrack;
  guidedRecallMethod: RecallLevel;
  guidedRunning: boolean;
  guidedCompleted: boolean;
  stageId: GuidedSessionStageId;
  guidedStageIdx: number;
  currentAyahNumber: number;
  repetitionsCompleted: number;
  connectedUpToAyah: number;
  rangeStart: number;
  rangeEnd: number;
  loopTarget: number;
  practiceLog: GuidedPracticeLog;
  consistencyLogged: boolean;
  updatedAt: string;
}

export const GUIDED_SESSIONS_V2_KEY = "safh_guided_sessions_v2";
export const GUIDED_SESSION_LEGACY_KEY = "safh_guided_session_v1";

export function normalizeActorKey(actorKey?: string | null): string {
  const trimmed = String(actorKey ?? "").trim();
  return trimmed ? trimmed : "guest";
}

export function resolveGuidedStorageKey(actorKey?: string | null): string {
  return `${GUIDED_SESSIONS_V2_KEY}::${normalizeActorKey(actorKey)}`;
}

export function migrateLegacyGuidedSessionEntry(
  rawLegacy: unknown,
): PersistedGuidedSession | null {
  if (!rawLegacy || typeof rawLegacy !== "object") return null;
  const parsed = rawLegacy as Partial<PersistedGuidedSession> & { stageId?: string };
  if (!parsed.chapterId || (!parsed.guidedRunning && !parsed.guidedCompleted)) return null;
  const rs = Math.max(1, parsed.rangeStart ?? 1);
  const re = Math.max(rs, parsed.rangeEnd ?? 3);
  const stageId = normalizeGuidedStageId(
    parsed.stageId ??
      (typeof parsed.guidedStageIdx === "number"
        ? ["listen", "understand", "memorise", "recall", "verify", "retain"][parsed.guidedStageIdx]
        : "listen"),
  );
  return {
    portionKey: buildGuidedPortionKey(parsed.chapterId, rs, re),
    chapterId: parsed.chapterId,
    studioMode: parsed.studioMode === "guided" ? "guided" : "adaptive",
    sessionId: parsed.sessionId || `guided-${parsed.chapterId}`,
    sessionTrack:
      parsed.sessionTrack === "sabqi" || parsed.sessionTrack === "manzil"
        ? parsed.sessionTrack
        : "sabaq",
    guidedRecallMethod:
      parsed.guidedRecallMethod === "blur" || parsed.guidedRecallMethod === "blindfold"
        ? parsed.guidedRecallMethod
        : "first-words",
    guidedRunning: Boolean(parsed.guidedRunning),
    guidedCompleted: Boolean(parsed.guidedCompleted),
    stageId,
    guidedStageIdx: getGuidedStageIndex(stageId),
    currentAyahNumber: Math.max(rs, parsed.currentAyahNumber ?? rs),
    repetitionsCompleted: Math.max(0, parsed.repetitionsCompleted ?? 0),
    connectedUpToAyah: Math.max(rs, parsed.connectedUpToAyah ?? rs),
    rangeStart: rs,
    rangeEnd: re,
    loopTarget: Math.max(1, parsed.loopTarget ?? 3),
    practiceLog: {
      studiedKeys: Array.isArray(parsed.practiceLog?.studiedKeys) ? parsed.practiceLog.studiedKeys : [],
      assistedKeys: Array.isArray(parsed.practiceLog?.assistedKeys)
        ? parsed.practiceLog.assistedKeys
        : [],
      independentKeys: Array.isArray(parsed.practiceLog?.independentKeys)
        ? parsed.practiceLog.independentKeys
        : [],
      revisionKeys: Array.isArray(parsed.practiceLog?.revisionKeys)
        ? parsed.practiceLog.revisionKeys
        : [],
      skippedStages: Array.isArray(parsed.practiceLog?.skippedStages)
        ? parsed.practiceLog.skippedStages.map((s) => normalizeGuidedStageId(String(s)))
        : [],
      track: parsed.practiceLog?.track,
    },
    consistencyLogged: Boolean(parsed.consistencyLogged),
    updatedAt: parsed.updatedAt || new Date().toISOString(),
  };
}

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

export function loadActorGuidedSessionsMap(
  actorKey: string | null | undefined,
  storage: Pick<StorageLike, "getItem">,
): Record<string, PersistedGuidedSession> {
  const actorId = normalizeActorKey(actorKey);
  const actorStorageKey = resolveGuidedStorageKey(actorId);
  try {
    const rawActor = storage.getItem(actorStorageKey);
    if (rawActor) {
      const parsed = JSON.parse(rawActor) as Record<string, PersistedGuidedSession>;
      if (parsed && typeof parsed === "object") {
        return parsed;
      }
    }

    // Additive, non-destructive migration for guest only (never bleed guest legacy data into a distinct signed-in user)
    if (actorId === "guest") {
      const rawV2 = storage.getItem(GUIDED_SESSIONS_V2_KEY);
      if (rawV2) {
        const parsedV2 = JSON.parse(rawV2) as Record<string, PersistedGuidedSession>;
        if (parsedV2 && typeof parsedV2 === "object") {
          return parsedV2;
        }
      }
      const rawLegacy = storage.getItem(GUIDED_SESSION_LEGACY_KEY);
      if (rawLegacy) {
        const migrated = migrateLegacyGuidedSessionEntry(JSON.parse(rawLegacy));
        if (migrated) {
          return { [migrated.portionKey]: migrated };
        }
      }
    }
  } catch {
    // Ignore storage read/parse errors
  }
  return {};
}

export function saveActorGuidedSessionsMap(
  actorKey: string | null | undefined,
  map: Record<string, PersistedGuidedSession>,
  storage: Pick<StorageLike, "getItem" | "setItem" | "removeItem">,
): void {
  const actorId = normalizeActorKey(actorKey);
  const actorStorageKey = resolveGuidedStorageKey(actorId);
  try {
    storage.setItem(actorStorageKey, JSON.stringify(map));
    if (actorId === "guest") {
      const mostRecent = getPausedGuidedSessions(map)[0] ?? Object.values(map)[0] ?? null;
      if (mostRecent && mostRecent.guidedRunning && !mostRecent.guidedCompleted) {
        storage.setItem(GUIDED_SESSION_LEGACY_KEY, JSON.stringify(mostRecent));
      } else if (!mostRecent) {
        storage.removeItem(GUIDED_SESSION_LEGACY_KEY);
      }
    }
  } catch {
    // Ignore storage errors
  }
}

export function buildGuidedPortionKey(chapterId: number, rangeStart: number, rangeEnd: number): string {
  const safeStart = Math.max(1, Math.floor(rangeStart));
  const safeEnd = Math.max(safeStart, Math.floor(rangeEnd));
  return `${Math.max(1, Math.floor(chapterId))}:${safeStart}-${safeEnd}`;
}

export function upsertGuidedSessionInMap(
  existingMap: Record<string, PersistedGuidedSession>,
  entry: PersistedGuidedSession,
): Record<string, PersistedGuidedSession> {
  return {
    ...existingMap,
    [entry.portionKey]: entry,
  };
}

export function removeGuidedSessionFromMap(
  existingMap: Record<string, PersistedGuidedSession>,
  portionKey: string,
): Record<string, PersistedGuidedSession> {
  const next = { ...existingMap };
  delete next[portionKey];
  return next;
}

export function selectBestGuidedSessionForChapter(
  sessionsMap: Record<string, PersistedGuidedSession>,
  chapterId: number,
  preferredPortion?: { startVerse: number; endVerse: number } | null,
): PersistedGuidedSession | null {
  const candidates = Object.values(sessionsMap)
    .filter((item) => item && item.chapterId === chapterId && (item.guidedRunning || item.guidedCompleted))
    .sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));

  if (preferredPortion) {
    const exactKey = buildGuidedPortionKey(
      chapterId,
      preferredPortion.startVerse,
      preferredPortion.endVerse,
    );
    const exact = sessionsMap[exactKey];
    if (exact && (exact.guidedRunning || exact.guidedCompleted)) {
      return exact;
    }
  }

  return candidates.find((c) => c.guidedRunning && !c.guidedCompleted) ?? candidates[0] ?? null;
}

export function getPausedGuidedSessions(
  sessionsMap: Record<string, PersistedGuidedSession>,
  excludePortionKey?: string,
): PersistedGuidedSession[] {
  return Object.values(sessionsMap)
    .filter(
      (item) =>
        item &&
        item.guidedRunning &&
        !item.guidedCompleted &&
        (!excludePortionKey || item.portionKey !== excludePortionKey),
    )
    .sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
}

export interface ReviewChoiceMeta {
  rating: ReviewRating;
  label: string;
  description: string;
  tone: "again" | "hard" | "good" | "easy";
}

export const REVIEW_CHOICE_META: readonly ReviewChoiceMeta[] = [
  {
    rating: "again",
    label: "I need more practice",
    description: "Repeat again in today's session",
    tone: "again",
  },
  {
    rating: "hard",
    label: "I remembered with difficulty",
    description: "Schedules a shorter review interval",
    tone: "hard",
  },
  {
    rating: "good",
    label: "I remembered correctly",
    description: "Schedules standard spaced review",
    tone: "good",
  },
  {
    rating: "mastered",
    label: "I remembered confidently",
    description: "Extends spaced retention interval",
    tone: "easy",
  },
] as const;

export function getReviewChoiceLabel(rating: ReviewRating): string {
  return REVIEW_CHOICE_META.find((item) => item.rating === rating)?.label ?? rating;
}

export function didModeProvideAssistance(level: RecallLevel): boolean {
  return level !== "blindfold";
}

export function formatReviewDueDate(
  dueAtIso: string | undefined,
  intervalDays?: number,
): string {
  if (!dueAtIso) {
    return intervalDays ? `in ${intervalDays}d` : "scheduled";
  }
  const parsed = new Date(dueAtIso);
  if (Number.isNaN(parsed.getTime())) {
    return intervalDays ? `in ${intervalDays}d` : "scheduled";
  }
  const dateLabel = parsed.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  return intervalDays && intervalDays > 0 ? `${dateLabel} (${intervalDays}d)` : dateLabel;
}

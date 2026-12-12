import type {
  GrowthChapterInfo,
  GrowthStageInfo,
  OasisCompletedTreeRecord,
  OasisContributions,
  OasisSpeciesId,
  OasisSpeciesInfo,
  OasisTodayTreeState,
  OasisTreeSlot,
  OasisV4Metrics,
} from "./types";

export const OASIS_DROPS_PER_TREE = 10;
export const OASIS_MAX_STAGE = 10;

export const GROWTH_CHAPTERS: GrowthChapterInfo[] = [
  {
    id: 1,
    title: "Seed & Sprout",
    rangeLabel: "Stage 0–3",
    minLevel: 0,
    maxLevel: 3,
    stagesLabel: "Seed, First Sprout, Growing Seedling, Young Shoot",
  },
  {
    id: 2,
    title: "Sapling Growth",
    rangeLabel: "Stage 4–6",
    minLevel: 4,
    maxLevel: 6,
    stagesLabel: "Rooted Sapling, Developing Trunk, Young Tree",
  },
  {
    id: 3,
    title: "Mature Canopy",
    rangeLabel: "Stage 7–9",
    minLevel: 7,
    maxLevel: 9,
    stagesLabel: "Branching Canopy, Blossoming Tree, Fruitful Canopy",
  },
  {
    id: 4,
    title: "Fully Grown",
    rangeLabel: "Stage 10/10",
    minLevel: 10,
    maxLevel: 10,
    stagesLabel: "Entered into My Forest on the following day",
  },
];

export const GROWTH_STAGES: GrowthStageInfo[] = [
  { stage: 0, chapterId: 1, nameEn: "Seed", shortLabel: "Seed" },
  { stage: 1, chapterId: 1, nameEn: "First Sprout", shortLabel: "Sprout" },
  { stage: 2, chapterId: 1, nameEn: "Growing Seedling", shortLabel: "Seedling" },
  { stage: 3, chapterId: 1, nameEn: "Young Shoot", shortLabel: "Shoot" },
  { stage: 4, chapterId: 2, nameEn: "Rooted Sapling", shortLabel: "Sapling" },
  { stage: 5, chapterId: 2, nameEn: "Developing Trunk", shortLabel: "Trunk" },
  { stage: 6, chapterId: 2, nameEn: "Young Tree", shortLabel: "Young Tree" },
  { stage: 7, chapterId: 3, nameEn: "Branching Canopy", shortLabel: "Canopy" },
  { stage: 8, chapterId: 3, nameEn: "Blossoming Tree", shortLabel: "Blossom" },
  { stage: 9, chapterId: 3, nameEn: "Fruitful Canopy", shortLabel: "Fruiting" },
  { stage: 10, chapterId: 4, nameEn: "Fully Grown", shortLabel: "Fully Grown" },
];

export const OASIS_SPECIES_CATALOG: OasisSpeciesInfo[] = [
  {
    id: "ajwaPalm",
    index: 0,
    nameEn: "Date Palm",
    nameAr: "نَخْلَةٌ طَيِّبَة",
    reference: "Reflective reading: Jami` at-Tirmidhi (3464)",
    ayahOrHadith:
      "مَنْ قَالَ: سُبْحَانَ اللَّهِ الْعَظِيمِ وَبِحَمْدِهِ غُرِسَتْ لَهُ نَخْلَةٌ فِي الْجَنَّةِ",
    reflectionEn:
      "Symbolic tall date palm encouraging patient steadiness cultivated day by day.",
    accentHex: "#D4A853",
  },
  {
    id: "firdawsPomegranate",
    index: 1,
    nameEn: "Pomegranate Tree",
    nameAr: "شَجَرَةُ الرُّمَّان",
    reference: "Reflective reading: Surah Ar-Rahman (55:68)",
    ayahOrHadith: "فِيهِمَا فَاكِهَةٌ وَنَخْلٌ وَرُمَّانٌ",
    reflectionEn:
      "Symbolic orchard pomegranate inspired by Surah Ar-Rahman's botanical imagery.",
    accentHex: "#E57373",
  },
  {
    id: "sinaiOlive",
    index: 2,
    nameEn: "Olive Tree",
    nameAr: "شَجَرَةُ الزَّيْتُون",
    reference: "Reflective reading: Surah An-Nur (24:35)",
    ayahOrHadith:
      "يُوقَدُ مِن شَجَرَةٍ مُّبَارَكَةٍ زَيْتُونَةٍ لَّا شَرْقِيَّةٍ وَلَا غَرْبِيَّةٍ",
    reflectionEn:
      "Balanced evergreen olive tree reflecting clarity built through steady revision.",
    accentHex: "#4ADE80",
  },
  {
    id: "kawtharVine",
    index: 3,
    nameEn: "Orchard Grapevine",
    nameAr: "كَرْمَةُ الأَعْنَاب",
    reference: "Reflective reading: Surah An-Naba (78:31-32)",
    ayahOrHadith: "إِنَّ لِلْمُتَّقِينَ مَفَازًا • حَدَائِقَ وَأَعْنَابًا",
    reflectionEn:
      "Arched trellis shade beside calm water reminding you to connect consecutive verses.",
    accentHex: "#C084FC",
  },
  {
    id: "sidratAlMuntaha",
    index: 4,
    nameEn: "Mountain Cedar",
    nameAr: "شَجَرَةُ السِّدْر",
    reference: "Reflective reading: Surah Al-Waqi'ah (56:28)",
    ayahOrHadith: "فِي سِدْرٍ مَّخْضُودٍ",
    reflectionEn:
      "Broad branching cedar inviting stillness and focused contemplation.",
    accentHex: "#2DD4BF",
  },
  {
    id: "atTinFig",
    index: 5,
    nameEn: "Fig Tree",
    nameAr: "شَجَرَةُ التِّين",
    reference: "Reflective reading: Surah At-Tin (95:1)",
    ayahOrHadith: "وَالتِّينِ وَالزَّيْتُونِ",
    reflectionEn:
      "Symbolic fig tree reminding learners of patient maturity across sustained cycles.",
    accentHex: "#A78BFA",
  },
  {
    id: "talhAcacia",
    index: 6,
    nameEn: "Acacia Canopy",
    nameAr: "شَجَرَةُ الطَّلْح",
    reference: "Reflective reading: Surah Al-Waqi'ah (56:29)",
    ayahOrHadith: "وَطَلْحٍ مَّنضُودٍ",
    reflectionEn:
      "Wide layered acacia boughs honoring a steady daily study rhythm.",
    accentHex: "#FBBF24",
  },
  {
    id: "thornlessSidr",
    index: 7,
    nameEn: "Thornless Lote Tree",
    nameAr: "سِدْرٌ مَخْضُود",
    reference: "Reflective reading: Surah Al-Waqi'ah (56:28)",
    ayahOrHadith: "فِي سِدْرٍ مَّخْضُودٍ",
    reflectionEn:
      "Smooth shaded branches reflecting gentler friction as familiarity deepens.",
    accentHex: "#34D399",
  },
  {
    id: "extendedShade",
    index: 8,
    nameEn: "Shaded Canopy Tree",
    nameAr: "شَجَرَةُ الظِّلّ",
    reference: "Reflective reading: Surah Al-Waqi'ah (56:30)",
    ayahOrHadith: "وَظِلٍّ مَّمْدُودٍ",
    reflectionEn:
      "Long cascading boughs symbolizing calm, unbroken consistency.",
    accentHex: "#10B981",
  },
  {
    id: "camphorBlossom",
    index: 9,
    nameEn: "White Blossom Tree",
    nameAr: "زَهْرُ الكَافُور",
    reference: "Reflective reading: Surah Al-Insan (76:5)",
    ayahOrHadith: "إِنَّ الْأَبْرَارَ يَشْرَبُونَ مِن كَأْسٍ كَانَ مِزَاجُهَا كَافُورًا",
    reflectionEn:
      "Pale silver bark and cool white blossoms beside clear water.",
    accentHex: "#7DD3FC",
  },
  {
    id: "zanjabilBloom",
    index: 10,
    nameEn: "Amber Blossom Tree",
    nameAr: "زَهْرُ السَّلْسَبِيل",
    reference: "Reflective reading: Surah Al-Insan (76:17-18)",
    ayahOrHadith:
      "وَيُسْقَوْنَ فِيهَا كَأْسًا كَانَ مِزَاجُهَا زَنجَبِيلًا • عَيْنًا فِيهَا تُسَمَّىٰ سَلْسَبِيلًا",
    reflectionEn:
      "Warm coral-amber blossoms celebrating sustained recall effort.",
    accentHex: "#FB7185",
  },
  {
    id: "rayhanBasil",
    index: 11,
    nameEn: "Sweet Basil Shrub",
    nameAr: "نَبْتَةُ الرَّيْحَان",
    reference: "Reflective reading: Surah Al-Waqi'ah (56:89)",
    ayahOrHadith: "فَرَوْحٌ وَرَيْحَانٌ وَجَنَّتُ نَعِيمٍ",
    reflectionEn:
      "Fragrant green foliage symbolizing calm steadiness of heart.",
    accentHex: "#38BDF8",
  },
  {
    id: "afnanBoughs",
    index: 12,
    nameEn: "Twin Cypress",
    nameAr: "أَفْنَانُ السَّرْو",
    reference: "Reflective reading: Surah Ar-Rahman (55:48)",
    ayahOrHadith: "ذَوَاتَا أَفْنَانٍ",
    reflectionEn:
      "Twin evergreens representing new memorisation paired with steady revision.",
    accentHex: "#22C55E",
  },
  {
    id: "tasbihSeedlings",
    index: 13,
    nameEn: "Desert Palm",
    nameAr: "نَخْلَةُ الوَاحَة",
    reference: "Reflective reading: Jami` at-Tirmidhi (3462)",
    ayahOrHadith:
      "أَنَّ الْجَنَّةَ طَيِّبَةُ التُّرْبَةِ عَذْبَةُ الْمَاءِ • وَأَنَّ غِرَاسَهَا سُبْحَانَ اللَّهِ وَالْحَمْدُ لِلَّهِ وَلَا إِلَهَ إِلَّا اللَّهُ وَاللَّهُ أَكْبَرُ",
    reflectionEn:
      "Warm golden palm fronds honoring mindful remembrance pauses.",
    accentHex: "#EAB308",
  },
  {
    id: "tubaCanopy",
    index: 14,
    nameEn: "Sunlit Canopy Tree",
    nameAr: "شَجَرَةُ الظِّلَالِ الوَارِفَة",
    reference: "Reflective reading: Surah Ar-Ra'd (13:29)",
    ayahOrHadith:
      "الَّذِينَ آمَنُوا وَعَمِلُوا الصَّالِحَاتِ طُوبَىٰ لَهُمْ وَحُسْنُ مَآبٍ",
    reflectionEn:
      "Broad sunlit canopy marking each fifteen-species seasonal cycle.",
    accentHex: "#F59E0B",
  },
];

export function getSpeciesById(id: OasisSpeciesId): OasisSpeciesInfo {
  return (
    OASIS_SPECIES_CATALOG.find((s) => s.id === id) ?? OASIS_SPECIES_CATALOG[0]!
  );
}

export function hashStringSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffledCycleOrder(cycle: number, len: number): number[] {
  if (cycle <= 0) {
    return Array.from({ length: len }, (_, i) => i);
  }
  const makeOrder = (c: number) => {
    const arr = Array.from({ length: len }, (_, i) => i);
    const rng = mulberry32(c * 7919 + 42);
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = arr[i]!;
      arr[i] = arr[j]!;
      arr[j] = tmp;
    }
    return arr;
  };

  const prevLast = cycle === 1 ? len - 1 : makeOrder(cycle - 1)[len - 1]!;
  const order = makeOrder(cycle);
  if (order[0] === prevLast && len > 1) {
    const swapIdx = Math.floor(len / 2);
    const tmp = order[0]!;
    order[0] = order[swapIdx]!;
    order[swapIdx] = tmp;
  }
  return order;
}

export function getTreeSpeciesForSlot(slotIndex: number): OasisSpeciesInfo {
  const len = OASIS_SPECIES_CATALOG.length;
  if (slotIndex < 0) return OASIS_SPECIES_CATALOG[0]!;
  if (slotIndex < len) return OASIS_SPECIES_CATALOG[slotIndex]!;
  const cycle = Math.floor(slotIndex / len);
  const pos = slotIndex % len;
  const order = shuffledCycleOrder(cycle, len);
  return OASIS_SPECIES_CATALOG[order[pos]!]!;
}

export function getTierForSlot(slotIndex: number): number {
  return (slotIndex < 0 ? 0 : Math.floor(slotIndex / OASIS_SPECIES_CATALOG.length)) + 1;
}

export function formatRomanTier(tier: number): string {
  const romans = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
  if (tier >= 1 && tier <= romans.length) return romans[tier - 1]!;
  return `T${tier}`;
}

export function getGrowthMetrics(dropsInTree: number): OasisV4Metrics {
  const clampedDrops = Math.max(0, Math.min(OASIS_DROPS_PER_TREE, Math.floor(dropsInTree)));
  const currentStage = clampedDrops;
  const currentStageInfo = GROWTH_STAGES[currentStage] ?? GROWTH_STAGES[0]!;
  const nextStageInfo =
    GROWTH_STAGES[Math.min(OASIS_MAX_STAGE, currentStage + 1)] ??
    GROWTH_STAGES[OASIS_MAX_STAGE]!;

  return {
    plantedDrops: clampedDrops,
    plantedTreesCount: clampedDrops >= OASIS_DROPS_PER_TREE ? 1 : 0,
    activeDropsInCurrentTree: clampedDrops,
    dropsPerTree: OASIS_DROPS_PER_TREE,
    currentStage,
    currentStageInfo,
    nextStageInfo,
    progressRatio: clampedDrops / OASIS_DROPS_PER_TREE,
    dropsRemainingForTree: OASIS_DROPS_PER_TREE - clampedDrops,
  };
}

export const TREE_WORLD_SPACING = 190;
export const TREE_WORLD_LEFT_PADDING = 150;

export function emptyContributions(): OasisContributions {
  return {
    hifz: 0,
    revision: 0,
    exam: 0,
    listen_ayah: 0,
    listen_duration: 0,
    hadith: 0,
    dhikr: 0,
    khatam: 0,
    legacy: 0,
  };
}

/**
 * Generates an isolated, read-only 30-day illustrative tree collection covering all 15
 * botanical species for My Forest demonstrations without modifying any personal records.
 */
export function buildExampleForestRecords(
  anchorDateKey = "2026-12-12",
): OasisCompletedTreeRecord[] {
  const [y, m, d] = anchorDateKey.split("-").map(Number);
  const baseDate = new Date(Date.UTC(y || 2026, (m || 12) - 1, d || 12));
  const out: OasisCompletedTreeRecord[] = [];

  for (let i = 0; i < 30; i += 1) {
    const dt = new Date(baseDate.getTime() - (30 - i) * 24 * 60 * 60 * 1000);
    const completionDate = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(
      2,
      "0",
    )}-${String(dt.getUTCDate()).padStart(2, "0")}`;
    const species = getTreeSpeciesForSlot(i);
    const treeId = `example-preview:${String(i + 1).padStart(2, "0")}`;
    const mode = i % 4;
    const contributingSummary: OasisContributions = {
      ...emptyContributions(),
      hifz: mode === 0 ? 5 : mode === 1 ? 3 : 2,
      revision: mode === 1 ? 4 : mode === 2 ? 2 : 1,
      exam: mode === 2 ? 2 : 1,
      listen_ayah: mode === 3 ? 2 : 1,
      listen_duration: mode === 3 ? 2 : 0,
      hadith: i % 5 === 0 ? 1 : 0,
      dhikr: mode === 0 ? 3 : 1,
      khatam: i % 10 === 9 ? 3 : 0,
    };

    out.push({
      treeId,
      completionDate,
      isLegacy: false,
      speciesId: species.id,
      slotIndex: i,
      variationSeed: hashStringSeed(treeId),
      customName: i === 29 ? "Al-Mulk Milestone" : i === 0 ? "Day 1 Beginning" : null,
      privateIntention: null,
      contributingSummary,
      dhikrCyclesContributed: contributingSummary.dhikr,
      policyVersion: 3,
    });
  }

  return out;
}

export function formatOasisCalendarDate(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return dateKey;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/** Builds a centered single-tree slot exclusively for the Today's Tree viewport. */
export function buildSingleTodayTreeSlot(today: OasisTodayTreeState): OasisTreeSlot {
  const species = getSpeciesById(today.speciesId);
  return {
    slotIndex: 0,
    treeId: today.completedTreeId ?? `daily:${today.date}`,
    treeNumber: 1,
    species,
    tier: 1,
    tierRoman: "I",
    status: today.completed ? "rooted" : "growing",
    isLegacy: false,
    completionDate: today.completed ? today.date : null,
    customName: today.customName ?? null,
    privateIntention: today.privateIntention ?? null,
    stage: Math.max(0, Math.min(OASIS_MAX_STAGE, today.drops)),
    dropsInTree: today.drops,
    worldX: 480,
    groundYRatio: 0.705,
    scale: 1.15,
    seed: today.variationSeed,
    variationSeed: today.variationSeed,
    contributingSummary: today.contributions,
  };
}

/**
 * Builds panoramic world slots strictly from historical completed trees
 * (never including Today's active or completed tree before midnight rollover).
 */
export function buildHistoricalForestSlots(
  records: OasisCompletedTreeRecord[],
): OasisTreeSlot[] {
  return records.map((rec, idx) => {
    const species = getSpeciesById(rec.speciesId);
    const tier = getTierForSlot(idx);
    const vary = rec.variationSeed;
    // Organic riverbank depth & horizontal jitter avoiding mechanical grid repetition
    const jitter = idx === 0 ? 0 : Math.sin(idx * 2.31 + vary * 4) * 28;
    const worldX = TREE_WORLD_LEFT_PADDING + idx * TREE_WORLD_SPACING + jitter;
    const groundYRatio = 0.655 + ((Math.sin(idx * 1.87 + vary * 3) + 1) * 0.5) * 0.055;
    const scale = 0.84 + vary * 0.24;

    return {
      slotIndex: idx,
      treeId: rec.treeId,
      treeNumber: idx + 1,
      species,
      tier,
      tierRoman: formatRomanTier(tier),
      status: "rooted",
      isLegacy: rec.isLegacy,
      completionDate: rec.completionDate,
      customName: rec.customName ?? null,
      privateIntention: rec.privateIntention ?? null,
      stage: OASIS_MAX_STAGE,
      dropsInTree: OASIS_DROPS_PER_TREE,
      worldX,
      groundYRatio,
      scale,
      seed: idx * 1.618 + vary,
      variationSeed: vary,
      contributingSummary: rec.contributingSummary,
    };
  });
}

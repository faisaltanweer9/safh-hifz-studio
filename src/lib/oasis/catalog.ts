import type {
  GrowthChapterInfo,
  GrowthStageInfo,
  OasisSpeciesId,
  OasisSpeciesInfo,
  OasisTreeSlot,
  OasisV4Metrics,
} from "./types";

export const OASIS_DROPS_PER_TREE = 10;
export const OASIS_MAX_STAGE = 10;

export const GROWTH_CHAPTERS: GrowthChapterInfo[] = [
  {
    id: 1,
    title: "Seed & Sprout",
    rangeLabel: "Stage 1–3",
    minLevel: 1,
    maxLevel: 3,
    stagesLabel: "First Sprout, Growing Seedling, Nurtured Plant",
  },
  {
    id: 2,
    title: "Strong Sapling",
    rangeLabel: "Stage 4–6",
    minLevel: 4,
    maxLevel: 6,
    stagesLabel: "Strong Roots, Young Tree, Sturdy Pine",
  },
  {
    id: 3,
    title: "Date Palm & Blossom",
    rangeLabel: "Stage 7–9",
    minLevel: 7,
    maxLevel: 9,
    stagesLabel: "Date Palm, Blossoming Tree, Fruiting Canopy",
  },
  {
    id: 4,
    title: "Rooted Sanctuary Tree",
    rangeLabel: "Stage 10/10",
    minLevel: 10,
    maxLevel: 10,
    stagesLabel: "Rooted in your continuous landscape",
  },
];

export const GROWTH_STAGES: GrowthStageInfo[] = [
  { stage: 0, chapterId: 1, nameEn: "Seed of Intention", shortLabel: "Seed" },
  { stage: 1, chapterId: 1, nameEn: "First Sprout", shortLabel: "Sprout" },
  { stage: 2, chapterId: 1, nameEn: "Growing Seedling", shortLabel: "Seedling" },
  { stage: 3, chapterId: 1, nameEn: "Nurtured Plant", shortLabel: "Plant" },
  { stage: 4, chapterId: 2, nameEn: "Strong Roots", shortLabel: "Roots" },
  { stage: 5, chapterId: 2, nameEn: "Young Tree", shortLabel: "Young Tree" },
  { stage: 6, chapterId: 2, nameEn: "Sturdy Pine", shortLabel: "Pine" },
  { stage: 7, chapterId: 3, nameEn: "Date Palm", shortLabel: "Palm" },
  { stage: 8, chapterId: 3, nameEn: "Blossoming Tree", shortLabel: "Blossom" },
  { stage: 9, chapterId: 3, nameEn: "Fruiting Canopy", shortLabel: "Fruiting" },
  { stage: 10, chapterId: 4, nameEn: "Jannah Tree", shortLabel: "Jannah Tree" },
];

export const OASIS_SPECIES_CATALOG: OasisSpeciesInfo[] = [
  {
    id: "ajwaPalm",
    index: 0,
    nameEn: "Date Palm of Ajwa",
    nameAr: "نَخْلَةُ العَجْوَة",
    reference: "Jami` at-Tirmidhi (3464)",
    ayahOrHadith:
      "مَنْ قَالَ: سُبْحَانَ اللَّهِ الْعَظِيمِ وَبِحَمْدِهِ غُرِسَتْ لَهُ نَخْلَةٌ فِي الْجَنَّةِ",
    reflectionEn:
      "A symbol of tall endurance and steady remembrance reflected in daily Quran consistency.",
    accentHex: "#D4A853",
  },
  {
    id: "firdawsPomegranate",
    index: 1,
    nameEn: "Pomegranate of Firdaws",
    nameAr: "رُمَّانُ الفِرْدَوْس",
    reference: "Surah Ar-Rahman (55:68)",
    ayahOrHadith: "فِيهِمَا فَاكِهَةٌ وَنَخْلٌ وَرُمَّانٌ",
    reflectionEn:
      "Inspired by Ar-Rahman's imagery of abundant fruitfulness following patient cultivation.",
    accentHex: "#E57373",
  },
  {
    id: "sinaiOlive",
    index: 2,
    nameEn: "Blessed Sinai Olive",
    nameAr: "زَيْتُونَةٍ مُبَارَكَة",
    reference: "Surah An-Nur (24:35)",
    ayahOrHadith:
      "يُوقَدُ مِن شَجَرَةٍ مُّبَارَكَةٍ زَيْتُونَةٍ لَّا شَرْقِيَّةٍ وَلَا غَرْبِيَّةٍ",
    reflectionEn:
      "Balanced and steady, reflecting clarity built through quiet daily revision.",
    accentHex: "#4ADE80",
  },
  {
    id: "kawtharVine",
    index: 3,
    nameEn: "Vine of Kawthar",
    nameAr: "أَعْنَابُ الكَوْثَر",
    reference: "Surah An-Naba (78:31-32)",
    ayahOrHadith: "إِنَّ لِلْمُتَّقِينَ مَفَازًا • حَدَائِقَ وَأَعْنَابًا",
    reflectionEn:
      "Arched shade beside flowing water reminding you to link consecutive passages cleanly.",
    accentHex: "#C084FC",
  },
  {
    id: "sidratAlMuntaha",
    index: 4,
    nameEn: "Sidrat al-Muntaha Cedar",
    nameAr: "سِدْرَةُ المُنْتَهَى",
    reference: "Surah An-Najm (53:14-15)",
    ayahOrHadith: "عِندَ سِدْرَةِ الْمُنتَهَىٰ • عِندَهَا جَنَّةُ الْمَأْوَىٰ",
    reflectionEn:
      "Broad branching structure symbolizing calm stillness and focused contemplation.",
    accentHex: "#2DD4BF",
  },
  {
    id: "atTinFig",
    index: 5,
    nameEn: "Blessed Fig of At-Tin",
    nameAr: "التِّينُ المُبَارَك",
    reference: "Surah At-Tin (95:1)",
    ayahOrHadith: "وَالتِّينِ وَالزَّيْتُونِ",
    reflectionEn:
      "A reminder of patient seasonal maturity across sustained Hifz cycles.",
    accentHex: "#A78BFA",
  },
  {
    id: "talhAcacia",
    index: 6,
    nameEn: "Clustered Talh Canopy",
    nameAr: "طَلْحٍ مَّنضُود",
    reference: "Surah Al-Waqi'ah (56:29)",
    ayahOrHadith: "وَطَلْحٍ مَّنضُودٍ",
    reflectionEn:
      "Layered umbrella boughs honoring structured, repeatable daily study.",
    accentHex: "#FBBF24",
  },
  {
    id: "thornlessSidr",
    index: 7,
    nameEn: "Thornless Lote Tree",
    nameAr: "سِدْرٍ مَّخْضُود",
    reference: "Surah Al-Waqi'ah (56:28)",
    ayahOrHadith: "فِي سِدْرٍ مَّخْضُودٍ",
    reflectionEn:
      "Smooth shaded branches reflecting gentler friction as familiarity deepens.",
    accentHex: "#34D399",
  },
  {
    id: "extendedShade",
    index: 8,
    nameEn: "Tree of Extended Shade",
    nameAr: "ظِلٍّ مَّمْدُود",
    reference: "Surah Al-Waqi'ah (56:30) • Bukhari 3252",
    ayahOrHadith:
      "وَظِلٍّ مَّمْدُودٍ • إِنَّ فِي الْجَنَّةِ لَشَجَرَةً يَسِيرُ الرَّاكِبُ فِي ظِلِّهَا مِائَةَ عَامٍ",
    reflectionEn:
      "Long weeping boughs echoing unbroken calm over extended revision streaks.",
    accentHex: "#10B981",
  },
  {
    id: "camphorBlossom",
    index: 9,
    nameEn: "Camphor Spring Blossom",
    nameAr: "مِزَاجُ كَافُور",
    reference: "Surah Al-Insan (76:5)",
    ayahOrHadith: "إِنَّ الْأَبْرَارَ يَشْرَبُونَ مِن كَأْسٍ كَانَ مِزَاجُهَا كَافُورًا",
    reflectionEn:
      "Cool pale bark and serene blossoms beside clear sanctuary water.",
    accentHex: "#7DD3FC",
  },
  {
    id: "zanjabilBloom",
    index: 10,
    nameEn: "Salsabil Blossom",
    nameAr: "شَجَرَةُ الزَّنْجَبِيل",
    reference: "Surah Al-Insan (76:17-18)",
    ayahOrHadith:
      "وَيُسْقَوْنَ فِيهَا كَأْسًا كَانَ مِزَاجُهَا زَنجَبِيلًا • عَيْنًا فِيهَا تُسَمَّىٰ سَلْسَبِيلًا",
    reflectionEn:
      "Warm coral-amber blossoms celebrating sustained recall effort.",
    accentHex: "#FB7185",
  },
  {
    id: "rayhanBasil",
    index: 11,
    nameEn: "Sweet Rayhan",
    nameAr: "رَوْحٌ وَرَيْحَان",
    reference: "Surah Al-Waqi'ah (56:89)",
    ayahOrHadith: "فَرَوْحٌ وَرَيْحَانٌ وَجَنَّتُ نَعِيمٍ",
    reflectionEn:
      "Sculpted fragrant shrub symbolizing calm steadiness of heart and memory.",
    accentHex: "#38BDF8",
  },
  {
    id: "afnanBoughs",
    index: 12,
    nameEn: "Twin Springs Cypress",
    nameAr: "ذَوَاتَا أَفْنَان",
    reference: "Surah Ar-Rahman (55:48)",
    ayahOrHadith: "ذَوَاتَا أَفْنَانٍ",
    reflectionEn:
      "Twin upright evergreens representing Sabaq paired with Sabqi revision.",
    accentHex: "#22C55E",
  },
  {
    id: "tasbihSeedlings",
    index: 13,
    nameEn: "Seedlings of Tasbih",
    nameAr: "غِرَاسُ الجَنَّة",
    reference: "Jami` at-Tirmidhi (3462)",
    ayahOrHadith:
      "أَنَّ الْجَنَّةَ طَيِّبَةُ التُّرْبَةِ عَذْبَةُ الْمَاءِ • وَأَنَّ غِرَاسَهَا سُبْحَانَ اللَّهِ وَالْحَمْدُ لِلَّهِ وَلَا إِلَهَ إِلَّا اللَّهُ وَاللَّهُ أَكْبَرُ",
    reflectionEn:
      "Warm sunlit fronds honoring mindful pauses throughout the day.",
    accentHex: "#EAB308",
  },
  {
    id: "tubaCanopy",
    index: 14,
    nameEn: "Tree of Tuba",
    nameAr: "شَجَرَةُ طُوبَى",
    reference: "Surah Ar-Ra'd (13:29)",
    ayahOrHadith:
      "الَّذِينَ آمَنُوا وَعَمِلُوا الصَّالِحَاتِ طُوبَىٰ لَهُمْ وَحُسْنُ مَآبٍ",
    reflectionEn:
      "The fifteen-species cycle capstone reflecting deep cumulative consistency.",
    accentHex: "#F59E0B",
  },
];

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

/** Deterministic O(1) species mapper matching Flutter GardenScreen cycle anti-repeat rules. */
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

export function getGrowthMetrics(plantedDrops: number): OasisV4Metrics {
  const safeDrops = Math.max(0, Math.floor(plantedDrops));
  const plantedTreesCount = Math.floor(safeDrops / OASIS_DROPS_PER_TREE);
  const activeDropsInCurrentTree =
    safeDrops === 0 ? 0 : safeDrops % OASIS_DROPS_PER_TREE;
  const currentStage = Math.min(OASIS_MAX_STAGE, activeDropsInCurrentTree);
  const currentStageInfo = GROWTH_STAGES[currentStage] ?? GROWTH_STAGES[0]!;
  const nextStageInfo =
    GROWTH_STAGES[Math.min(OASIS_MAX_STAGE, currentStage + 1)] ??
    GROWTH_STAGES[OASIS_MAX_STAGE]!;

  return {
    plantedDrops: safeDrops,
    plantedTreesCount,
    activeDropsInCurrentTree,
    dropsPerTree: OASIS_DROPS_PER_TREE,
    currentStage,
    currentStageInfo,
    nextStageInfo,
    progressRatio: activeDropsInCurrentTree / OASIS_DROPS_PER_TREE,
    dropsRemainingForTree: OASIS_DROPS_PER_TREE - activeDropsInCurrentTree,
  };
}

export const TREE_WORLD_SPACING = 175;
export const TREE_WORLD_LEFT_PADDING = 130;

/**
 * Builds deterministic spatial positions along the river meadow so completed trees stay
 * rooted at stable world coordinates while the active growing tree stands in clear view.
 */
export function buildForestWorldSlots(
  plantedTreesCount: number,
  activeStage: number,
  activeDropsInTree: number,
): OasisTreeSlot[] {
  const totalSlots = Math.max(1, plantedTreesCount + 1);
  const slots: OasisTreeSlot[] = [];

  for (let i = 0; i < totalSlots; i++) {
    const isGrowing = i === plantedTreesCount;
    const species = getTreeSpeciesForSlot(i);
    const tier = getTierForSlot(i);
    // Subtle organic horizontal stagger so the grove feels natural rather than a rigid ruler
    const jitter = i === 0 ? 0 : Math.sin(i * 2.17) * 18;
    const worldX = TREE_WORLD_LEFT_PADDING + i * TREE_WORLD_SPACING + jitter;
    // Gently undulating meadow depth along the riverbank (growing tree on slight prominence)
    const groundYRatio = isGrowing
      ? 0.695
      : 0.655 + ((Math.sin(i * 1.73) + 1) * 0.5) * 0.045;
    const scale = isGrowing
      ? 1.06
      : 0.78 + ((Math.cos(i * 2.41) + 1) * 0.5) * 0.12;

    slots.push({
      slotIndex: i,
      treeNumber: i + 1,
      species,
      tier,
      tierRoman: formatRomanTier(tier),
      status: isGrowing ? "growing" : "rooted",
      stage: isGrowing ? Math.max(0, Math.min(OASIS_MAX_STAGE, activeStage)) : OASIS_MAX_STAGE,
      dropsInTree: isGrowing ? activeDropsInTree : OASIS_DROPS_PER_TREE,
      worldX,
      groundYRatio,
      scale,
      seed: i * 1.618 + 0.35,
    });
  }

  return slots;
}

export type { OasisSpeciesId };

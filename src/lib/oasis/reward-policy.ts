import type { OasisRewardCategory } from "./types";

export interface DhikrPhraseOption {
  id: string;
  arabic: string;
  transliteration: string;
  meaningEn: string;
  sourceNote: string;
}

export const OASIS_DAILY_TARGET_DROPS = 10;
export const OASIS_DHIKR_REPS_PER_DROP = 33;
export const OASIS_POLICY_VERSION = 2;

export const OASIS_REWARD_POLICY = {
  dailyTargetDrops: OASIS_DAILY_TARGET_DROPS,
  maxCompletedTreesPerDay: 1,
  dhikrRepsPerDrop: OASIS_DHIKR_REPS_PER_DROP,
  awards: {
    hifzSession: 2,
    revisionSession: 2,
    examSession: 2,
    dhikrCycle33: 1,
    khatamJuz: 3,
  },
  thresholds: {
    minHifzAyahsStudied: 2,
    minRevisionItems: 2,
    minExamAttempts: 3,
  },
} as const;

export const DHIKR_PHRASES: DhikrPhraseOption[] = [
  {
    id: "subhanallah_wabihamdihi",
    arabic: "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ",
    transliteration: "SubhanAllahi wa bihamdihi",
    meaningEn: "Glory and praise be to Allah",
    sourceNote: "Sahih al-Bukhari 6405 • 33 repetitions nurture +1 daily drop",
  },
  {
    id: "subhanallah_alazim",
    arabic: "سُبْحَانَ اللَّهِ الْعَظِيمِ وَبِحَمْدِهِ",
    transliteration: "SubhanAllahil-Azim wa bihamdihi",
    meaningEn: "Glory be to Allah the Supreme, and praise Him",
    sourceNote: "Jami` at-Tirmidhi 3464 • Cited in Ajwa Palm reflection",
  },
  {
    id: "astaghfirullah",
    arabic: "أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ",
    transliteration: "Astaghfirullah al-Azim",
    meaningEn: "I seek forgiveness from Allah, the Supreme",
    sourceNote: "Quiet daily remembrance • 33 repetitions = +1 daily drop",
  },
  {
    id: "alhamdulillah_allahu_akbar",
    arabic: "سُبْحَانَ اللَّهِ وَالْحَمْدُ لِلَّهِ وَلَا إِلَهَ إِلَّا اللَّهُ وَاللَّهُ أَكْبَرُ",
    transliteration: "SubhanAllah, Alhamdulillah, La ilaha illallah, Allahu Akbar",
    meaningEn: "Glory, praise, oneness, and greatness belong to Allah",
    sourceNote: "Jami` at-Tirmidhi 3462 • Cited in Seedlings of Tasbih reflection",
  },
];

export interface RewardEventInput {
  eventId: string;
  category: Exclude<OasisRewardCategory, "legacy">;
  drops?: number;
  summaryLabel: string;
  /** Optional quantity used to reject trivial / empty button clicks cleanly. */
  meaningfulUnits?: number;
}

export function isEligibleRewardEvent(input: RewardEventInput): boolean {
  if (!input.eventId.trim()) return false;
  if (input.category === "hifz") {
    return (input.meaningfulUnits ?? 0) >= OASIS_REWARD_POLICY.thresholds.minHifzAyahsStudied;
  }
  if (input.category === "revision") {
    return (input.meaningfulUnits ?? 0) >= OASIS_REWARD_POLICY.thresholds.minRevisionItems;
  }
  if (input.category === "exam") {
    return (input.meaningfulUnits ?? 0) >= OASIS_REWARD_POLICY.thresholds.minExamAttempts;
  }
  if (input.category === "khatam") {
    return (input.meaningfulUnits ?? 1) >= 1;
  }
  if (input.category === "dhikr") {
    return (input.meaningfulUnits ?? 0) >= OASIS_DHIKR_REPS_PER_DROP;
  }
  return false;
}

export function getPolicyDropsForEvent(input: RewardEventInput): number {
  switch (input.category) {
    case "hifz":
      return OASIS_REWARD_POLICY.awards.hifzSession;
    case "revision":
      return OASIS_REWARD_POLICY.awards.revisionSession;
    case "exam":
      return OASIS_REWARD_POLICY.awards.examSession;
    case "khatam":
      return OASIS_REWARD_POLICY.awards.khatamJuz;
    case "dhikr":
      return OASIS_REWARD_POLICY.awards.dhikrCycle33;
  }
}

export function buildHifzSessionEventId(dateKey: string, chapterId: number, sessionId: string): string {
  return `hifz:${dateKey}:ch${chapterId}:${sessionId}`;
}

export function buildRevisionBatchEventId(dateKey: string, batchKey: string): string {
  return `revision:${dateKey}:${batchKey}`;
}

export function buildExamSessionEventId(sessionId: string): string {
  return `exam:${sessionId}`;
}

export function buildKhatamJuzEventId(circleId: string, juzNumber: number): string {
  return `khatam:${circleId}:juz-${juzNumber}`;
}

export function buildDhikrCycleEventId(cycleIndex: number): string {
  return `dhikr:cycle-${cycleIndex}`;
}

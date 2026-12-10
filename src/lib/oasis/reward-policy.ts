import type { OasisRewardCategory } from "./types";

export interface DhikrPhraseOption {
  id: string;
  arabic: string;
  transliteration: string;
  meaningEn: string;
  purposeEn: string;
  virtueSummary: string;
  recommendedReps: number | null;
  sourceNote: string;
}

export const OASIS_DAILY_TARGET_DROPS = 10;
export const OASIS_DHIKR_REPS_PER_DROP = 33;
export const OASIS_INITIAL_STREAK_FREEZES = 2;
export const OASIS_LISTEN_TWO_MINUTES_SECONDS = 120;
export const OASIS_POLICY_VERSION = 3;

export const OASIS_REWARD_POLICY = {
  dailyTargetDrops: OASIS_DAILY_TARGET_DROPS,
  maxCompletedTreesPerDay: 1,
  initialStreakFreezes: OASIS_INITIAL_STREAK_FREEZES,
  dhikrRepsPerDrop: OASIS_DHIKR_REPS_PER_DROP,
  awards: {
    hifz: 2, // 5 distinct studied or recalled ayahs
    revision: 2, // Completed revision session
    exam: 2, // Completed Memory Lab session
    listen_ayah: 1, // Complete Quran ayah listened
    listen_duration: 2, // Two minutes of verified Quran listening
    hadith: 1, // Meaningful Hadith reading
    dhikr: 1, // Every 33 Dhikr repetitions
    khatam: 3, // Completed assigned Khatam Juz
  },
  thresholds: {
    minHifzDistinctAyahs: 5,
    minRevisionItems: 2,
    minExamAttempts: 3,
    minListeningSecondsBlock: OASIS_LISTEN_TWO_MINUTES_SECONDS,
    minAyahProgressRatio: 0.85,
  },
  dailyMaxEvents: {
    hifz: 2, // Up to 10 distinct ayahs (+4 drops)
    revision: 2, // +4 drops
    exam: 2, // +4 drops
    listen_ayah: 2, // +2 drops (shared with listen_duration window anti-overlap)
    listen_duration: 2, // +4 drops net
    hadith: 2, // +2 drops
    khatam: 3, // Unlimited per distinct Juz, 1 per (circle, juz)
    dhikr: 100, // Activity continues indefinitely; drops capped at 10/day
  },
} as const;

export const DHIKR_PHRASES: DhikrPhraseOption[] = [
  {
    id: "subhanallah_wabihamdihi",
    arabic: "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ",
    transliteration: "SubhanAllahi wa bihamdihi",
    meaningEn: "Glory and praise be to Allah.",
    purposeEn: "Daily glorification and quiet gratitude before or after memorisation.",
    virtueSummary:
      "Reported in Sahih al-Bukhari (6405) among the most beloved words of daily remembrance.",
    recommendedReps: 33,
    sourceNote: "Sahih al-Bukhari 6405 • 33-cycle tasbih",
  },
  {
    id: "subhanallah_alazim",
    arabic: "سُبْحَانَ اللَّهِ الْعَظِيمِ وَبِحَمْدِهِ",
    transliteration: "SubhanAllahil-Azim wa bihamdihi",
    meaningEn: "Glory be to Allah the Supreme, and praise Him.",
    purposeEn: "Pausing to glorify Allah with humility during study intervals.",
    virtueSummary:
      "Reported in Jami` at-Tirmidhi (3464) mentioning a date palm planted for those who recite it.",
    recommendedReps: 33,
    sourceNote: "Jami` at-Tirmidhi 3464 • Botanical Ajwa reflection",
  },
  {
    id: "astaghfirullah",
    arabic: "أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ",
    transliteration: "Astaghfirullah al-Azim",
    meaningEn: "I seek forgiveness from Allah, the Supreme.",
    purposeEn: "Seeking renewal of heart and clarity after slips or lapses in routine.",
    virtueSummary:
      "Established prophetic practice of regular istighfar throughout the day.",
    recommendedReps: 33,
    sourceNote: "Authentic istighfar • Personal 33-cycle count",
  },
  {
    id: "alhamdulillah_allahu_akbar",
    arabic: "سُبْحَانَ اللَّهِ وَالْحَمْدُ لِلَّهِ وَلَا إِلَهَ إِلَّا اللَّهُ وَاللَّهُ أَكْبَرُ",
    transliteration: "SubhanAllah, Alhamdulillah, La ilaha illallah, Allahu Akbar",
    meaningEn: "Glory, praise, oneness, and greatness belong to Allah.",
    purposeEn: "Comprehensive remembrance uniting tasbih, tahmid, tahlil, and takbir.",
    virtueSummary:
      "Reported in Jami` at-Tirmidhi (3462) describing these phrases as plantings of Paradise.",
    recommendedReps: 33,
    sourceNote: "Jami` at-Tirmidhi 3462 • Seedlings of Tasbih",
  },
];

export interface RewardEventInput {
  eventId: string;
  category: Exclude<OasisRewardCategory, "legacy">;
  summaryLabel: string;
  meaningfulUnits: number;
  sourceRef?: string;
}

export function isEligibleRewardEvent(input: RewardEventInput): boolean {
  if (!input.eventId.trim()) return false;
  switch (input.category) {
    case "hifz":
      return input.meaningfulUnits >= OASIS_REWARD_POLICY.thresholds.minHifzDistinctAyahs;
    case "revision":
      return input.meaningfulUnits >= OASIS_REWARD_POLICY.thresholds.minRevisionItems;
    case "exam":
      return input.meaningfulUnits >= OASIS_REWARD_POLICY.thresholds.minExamAttempts;
    case "listen_ayah":
      return input.meaningfulUnits >= 1;
    case "listen_duration":
      return input.meaningfulUnits >= OASIS_REWARD_POLICY.thresholds.minListeningSecondsBlock;
    case "hadith":
      return input.meaningfulUnits >= 1;
    case "dhikr":
      return input.meaningfulUnits >= OASIS_DHIKR_REPS_PER_DROP;
    case "khatam":
      return input.meaningfulUnits >= 1;
  }
}

export function getPolicyDropsForEvent(input: RewardEventInput): number {
  return OASIS_REWARD_POLICY.awards[input.category];
}

export function buildHifzBatchEventId(dateKey: string, batchIndex: number): string {
  return `hifz:${dateKey}:b${batchIndex}`;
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

export function buildListenAyahEventId(dateKey: string, verseKey: string): string {
  return `listen_ayah:${dateKey}:${verseKey}`;
}

export function buildListenDurationEventId(dateKey: string, blockIndex: number): string {
  return `listen_2m:${dateKey}:w${blockIndex}`;
}

export function buildHadithReadEventId(dateKey: string, verseKey: string): string {
  return `hadith:${dateKey}:${verseKey}`;
}

export function buildKhatamJuzEventId(
  circleId: string,
  juzNumber: number,
  roundId = "round-1",
  actorId = "local",
): string {
  return `khatam:${circleId}:${roundId}:${actorId}:juz-${juzNumber}`;
}

export function buildDhikrCycleEventId(cycleIndex: number): string {
  return `dhikr:cycle-${cycleIndex}`;
}

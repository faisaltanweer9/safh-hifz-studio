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
    hifz: 1, // +1 drop per distinct ayah engagement (audio, WBW, memorisation, recall)
    revision: 2, // Completed revision session (or +1 via dropsOverride per single ayah)
    exam: 2, // Completed Practice session
    listen_ayah: 1, // Complete Quran ayah listened
    listen_duration: 2, // Two minutes of verified Quran listening
    hadith: 1, // Meaningful Hadith reading
    dhikr: 1, // Every 33 Dhikr repetitions
    khatam: 3, // Completed assigned Khatam Juz
  },
  thresholds: {
    minHifzDistinctAyahs: 1,
    minRevisionItems: 2,
    minExamAttempts: 3,
    minListeningSecondsBlock: OASIS_LISTEN_TWO_MINUTES_SECONDS,
    minAyahProgressRatio: 0.85,
  },
  dailyMaxEvents: {
    hifz: 10, // Up to 10 distinct ayahs per day
    revision: 10, // +1 per revised ayah or batch
    exam: 2, // +4 drops
    listen_ayah: 10, // +1 per distinct completed ayah (deduplicated per ayah & with 2-min block)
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
      "Mentioned in Sahih al-Bukhari (6405) with 100 daily repetitions; Safh uses a 33-tap pacing cycle strictly for app watering.",
    recommendedReps: null,
    sourceNote: "Sahih al-Bukhari 6405 (no 33-count rule)",
  },
  {
    id: "subhanallah_alazim",
    arabic: "سُبْحَانَ اللَّهِ الْعَظِيمِ وَبِحَمْدِهِ",
    transliteration: "SubhanAllahil-Azim wa bihamdihi",
    meaningEn: "Glory be to Allah the Supreme, and praise Him.",
    purposeEn: "Pausing to glorify Allah with humility during study intervals.",
    virtueSummary:
      "Reported in Jami` at-Tirmidhi (3464) without specifying a fixed 33-repetition count.",
    recommendedReps: null,
    sourceNote: "Jami` at-Tirmidhi 3464",
  },
  {
    id: "astaghfirullah",
    arabic: "أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ",
    transliteration: "Astaghfirullah al-Azim",
    meaningEn: "I seek forgiveness from Allah, the Supreme.",
    purposeEn: "Seeking renewal of heart and clarity after slips or lapses in routine.",
    virtueSummary:
      "Established Prophetic remembrance (istighfar) encouraged abundantly without a specific 33-count rule.",
    recommendedReps: null,
    sourceNote: "General Sunnah istighfar",
  },
  {
    id: "alhamdulillah_allahu_akbar",
    arabic: "سُبْحَانَ اللَّهِ وَالْحَمْدُ لِلَّهِ وَلَا إِلَهَ إِلَّا اللَّهُ وَاللَّهُ أَكْبَرُ",
    transliteration: "SubhanAllah, Alhamdulillah, La ilaha illallah, Allahu Akbar",
    meaningEn: "Glory, praise, oneness, and greatness belong to Allah.",
    purposeEn: "Comprehensive remembrance uniting tasbih, tahmid, tahlil, and takbir.",
    virtueSummary:
      "Reported in Jami` at-Tirmidhi (3462) without a 33-repetition specification.",
    recommendedReps: null,
    sourceNote: "Jami` at-Tirmidhi 3462",
  },
];

export interface RewardEventInput {
  eventId: string;
  category: Exclude<OasisRewardCategory, "legacy">;
  summaryLabel: string;
  meaningfulUnits: number;
  sourceRef?: string;
  dropsOverride?: number;
}

export function isEligibleRewardEvent(input: RewardEventInput): boolean {
  if (!input.eventId.trim()) return false;
  switch (input.category) {
    case "hifz":
      return input.meaningfulUnits >= OASIS_REWARD_POLICY.thresholds.minHifzDistinctAyahs;
    case "revision":
      return typeof input.dropsOverride === "number"
        ? input.meaningfulUnits >= 1
        : input.meaningfulUnits >= OASIS_REWARD_POLICY.thresholds.minRevisionItems;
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
  if (typeof input.dropsOverride === "number" && Number.isFinite(input.dropsOverride)) {
    return Math.max(0, Math.min(OASIS_DAILY_TARGET_DROPS, Math.floor(input.dropsOverride)));
  }
  return OASIS_REWARD_POLICY.awards[input.category];
}

export function buildAyahEngagementEventId(dateKey: string, verseKey: string): string {
  return `ayah:${dateKey}:${verseKey.trim()}`;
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

export type OasisEnvironmentMode = "daylight" | "sunset" | "moonlight";

export type OasisSpeciesId =
  | "ajwaPalm"
  | "firdawsPomegranate"
  | "sinaiOlive"
  | "kawtharVine"
  | "sidratAlMuntaha"
  | "atTinFig"
  | "talhAcacia"
  | "thornlessSidr"
  | "extendedShade"
  | "camphorBlossom"
  | "zanjabilBloom"
  | "rayhanBasil"
  | "afnanBoughs"
  | "tasbihSeedlings"
  | "tubaCanopy";

export interface OasisSpeciesInfo {
  id: OasisSpeciesId;
  index: number;
  nameEn: string;
  nameAr: string;
  reference: string;
  ayahOrHadith: string;
  reflectionEn: string;
  accentHex: string;
}

export interface GrowthStageInfo {
  stage: number; // 0..10
  chapterId: 1 | 2 | 3 | 4;
  nameEn: string;
  shortLabel: string;
}

export interface GrowthChapterInfo {
  id: 1 | 2 | 3 | 4;
  title: string;
  rangeLabel: string;
  minLevel: number;
  maxLevel: number;
  stagesLabel: string;
}

export type OasisRewardCategory =
  | "hifz"
  | "revision"
  | "exam"
  | "listen_ayah"
  | "listen_duration"
  | "hadith"
  | "dhikr"
  | "khatam"
  | "legacy";

export interface OasisContributions {
  hifz: number;
  revision: number;
  exam: number;
  listen_ayah: number;
  listen_duration: number;
  hadith: number;
  dhikr: number;
  khatam: number;
  legacy: number;
}

export interface OasisCompletedTreeRecord {
  treeId: string; // "daily:YYYY-MM-DD" or "legacy:0000"
  completionDate: string | null; // YYYY-MM-DD or null for migrated legacy trees
  isLegacy: boolean;
  speciesId: OasisSpeciesId;
  slotIndex: number;
  variationSeed: number;
  customName: string | null; // Personal optional name (private)
  privateIntention: string | null; // Strictly private personal intention
  contributingSummary: OasisContributions;
  dhikrCyclesContributed: number;
  policyVersion: number;
}

export interface OasisTodayTreeState {
  date: string; // Local YYYY-MM-DD
  speciesId: OasisSpeciesId;
  variationSeed: number;
  drops: number; // 0..10 clamped daily progress
  completed: boolean;
  completedTreeId: string | null;
  customName: string | null;
  privateIntention: string | null;
  excessDropsAfterComplete: number;
  contributions: OasisContributions;
  /** Tracking distinct ayahs meaningfully studied/recalled today without awarding on 1-ayah spam. */
  distinctAyahsStudiedToday: string[];
  /** Number of 5-ayah batches already converted into hifz events today. */
  hifzBatchesCreditedToday: number;
  /** Accumulated verified Quran listening seconds today (excludes seeking jumps). */
  listeningSecondsToday: number;
  /** Total 2-minute playback blocks completed today. */
  listeningBlocksCreditedToday: number;
  /** listen_ayah drops awarded within the active unfinished 2-minute window (deducted to avoid double counting). */
  listeningWindowAyahCredit: number;
}

export interface OasisDhikrHistoryEntry {
  date: string; // YYYY-MM-DD
  phraseId: string;
  count: number;
  cyclesCompleted: number;
}

export interface OasisDhikrState {
  totalRepetitions: number;
  currentCycleTaps: number; // 0..32
  selectedPhraseId: string;
  highestCreditedCycle: number;
  todayCount: number;
  todayDate: string;
  countsByPhrase?: Record<string, number>;
  lastTappedPhraseId?: string;
  history: OasisDhikrHistoryEntry[];
  undoAvailable: boolean;
  lastTapCycleBucket: number;
}

export interface OasisActivityStreakState {
  current: number;
  longest: number;
  lastActiveDate: string | null;
  freezesRemaining: number;
  freezesUsedDates: string[];
}

export interface OasisTreeCompletionStats {
  totalCompletedTrees: number;
  lastCompletedDate: string | null;
}

export interface OasisLearningTotals {
  hifzSessions: number;
  revisionSessions: number;
  examSessions: number;
  khatamJuzCompleted: number;
  distinctAyahsStudied: number;
}

export interface OasisListeningTotals {
  completedAyahs: number;
  totalSecondsListened: number;
  twoMinuteBlocks: number;
}

export interface OasisHadithTotals {
  articlesRead: number;
}

export interface OasisActivityLedgerEntry {
  eventId: string;
  category: OasisRewardCategory;
  localDate: string;
  occurredAt: string;
  meaningfulUnits: number;
  rawEligibleDrops: number;
  dropsApplied: number;
  excessDrops: number;
  overlapCreditDeducted: number;
  sourceRef?: string;
  summaryLabel: string;
}

export interface OasisMigrationInfo {
  version: 2 | 3;
  sourceLegacyDrops: number;
  legacyTreesCount: number;
  legacyResidualDrops: number;
  migratedAt: string;
}

export interface OasisStateV3 {
  version: 3;
  today: OasisTodayTreeState;
  completedTrees: OasisCompletedTreeRecord[];
  processedEventIds: Record<string, string>; // eventId -> date ISO
  activityLedger: OasisActivityLedgerEntry[];
  activityStreak: OasisActivityStreakState;
  treeCompletionStats: OasisTreeCompletionStats;
  dhikr: OasisDhikrState;
  learningTotals: OasisLearningTotals;
  listeningTotals: OasisListeningTotals;
  hadithTotals: OasisHadithTotals;
  migration: OasisMigrationInfo | null;
  updatedAt: string;
}

/** Compatibility alias for consumers referring to canonical daily Oasis state. */
export type OasisStateV2 = OasisStateV3;

export interface OasisTreeSlot {
  slotIndex: number;
  treeId: string;
  treeNumber: number;
  species: OasisSpeciesInfo;
  tier: number;
  tierRoman: string;
  status: "rooted" | "growing";
  isLegacy: boolean;
  completionDate: string | null;
  customName: string | null;
  privateIntention: string | null;
  stage: number; // 0..10
  dropsInTree: number; // 0..10
  worldX: number;
  groundYRatio: number;
  scale: number;
  seed: number;
  variationSeed: number;
  contributingSummary: OasisContributions;
}

export interface OasisV4Metrics {
  plantedDrops: number;
  plantedTreesCount: number;
  activeDropsInCurrentTree: number;
  dropsPerTree: number;
  currentStage: number;
  currentStageInfo: GrowthStageInfo;
  nextStageInfo: GrowthStageInfo;
  progressRatio: number;
  dropsRemainingForTree: number;
}

export interface CanvasPerfTelemetry {
  fps: number;
  avgFrameMs: number;
  visibleTreesDrawn: number;
  totalWorldTrees: number;
  dpr: number;
  reducedMotion: boolean;
}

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
  | "dhikr"
  | "khatam"
  | "legacy";

export interface OasisContributions {
  hifz: number;
  revision: number;
  exam: number;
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
  excessDropsAfterComplete: number;
  contributions: OasisContributions;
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
  history: OasisDhikrHistoryEntry[];
  undoAvailable: boolean;
  lastTapCycleBucket: number;
}

export interface OasisTreeStreakState {
  current: number;
  longest: number;
  lastCompletedDate: string | null;
}

export interface OasisLearningTotals {
  hifzSessions: number;
  revisionSessions: number;
  examSessions: number;
  khatamJuzCompleted: number;
}

export interface OasisMigrationInfo {
  version: 2;
  sourceLegacyDrops: number;
  legacyTreesCount: number;
  legacyResidualDrops: number;
  migratedAt: string;
}

export interface OasisStateV2 {
  version: 2;
  today: OasisTodayTreeState;
  completedTrees: OasisCompletedTreeRecord[];
  processedEventIds: Record<string, string>; // eventId -> date ISO
  treeStreak: OasisTreeStreakState;
  dhikr: OasisDhikrState;
  learningTotals: OasisLearningTotals;
  migration: OasisMigrationInfo | null;
  updatedAt: string;
}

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

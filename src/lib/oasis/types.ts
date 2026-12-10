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

export interface OasisTreeSlot {
  slotIndex: number; // 0-based
  treeNumber: number; // 1-based
  species: OasisSpeciesInfo;
  tier: number;
  tierRoman: string;
  status: "rooted" | "growing";
  stage: number; // 0..10 for growing; 10 for rooted
  dropsInTree: number; // 0..10
  worldX: number;
  groundYRatio: number; // normalized ground depth band
  scale: number;
  seed: number;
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

import type { ChapterSummary, HifzVerseItem } from "@/lib/hifz-data";
import {
  isVerseDueForReview,
  type ScriptVariant,
  type VerseReviewRecord,
} from "@/lib/hifz-engine";

export type ExamMode = "sequence" | "spotter" | "cloze" | "voice";

export type ExerciseType =
  | "verse-builder"
  | "listen-select"
  | "continue-ayah"
  | "mutashabihat"
  | "missing-words"
  | "identify-surah"
  | "ayah-match"
  | "arrange-ayahs"
  | "blind-recall"
  | "recite-memory"
  | "mistake-recovery"
  | "mixed-challenge";

export type ExerciseEvidenceType =
  | "assisted-reconstruction"
  | "auditory-recognition"
  | "transition-recognition"
  | "discrimination"
  | "partial-retrieval"
  | "independent-self-reported"
  | "targeted-practice"
  | "context-recognition"
  | "association"
  | "passage-reconstruction"
  | "experimental-speech";

export type ExerciseOutcome = "correct" | "incorrect" | "skipped" | "uncertain";

export interface ExerciseAttemptRecord {
  attemptId: string;
  questionId: string;
  exerciseType: ExerciseType;
  verseKeys: string[];
  outcome: ExerciseOutcome;
  evidenceType: ExerciseEvidenceType;
  hintsUsed: number;
  revealedBeforeAnswer: boolean;
  audioAssisted: boolean;
  isFirstAttempt: boolean;
  timestamp: string;
  sessionId: string;
}

export interface TargetedPracticeTask {
  id: string;
  verseKey: string;
  exerciseType: ExerciseType;
  reason: string;
  createdAt: string;
  resolved: boolean;
  consecutiveCleanSessions?: number;
  cleanSessionIds?: string[];
}

export interface ListenSelectChallenge {
  questionId: string;
  verseKey: string;
  audioUrl: string;
  options: Array<{
    id: string;
    arabicText: string;
    revealLabel: string;
  }>;
  correctOptionId: string;
}

export interface MutashabihatChallenge {
  questionId: string;
  verseKey: string;
  similarVerseKey: string;
  note: string;
  focusDifference: string;
  promptLabel: string;
  options: Array<{
    id: string;
    arabicText: string;
    revealLabel: string;
  }>;
  correctOptionId: string;
}

export interface SequenceTileChallenge {
  verseKey: string;
  translationHint: string;
  audioUrl: string | null;
  orderedChunks: string[];
  shuffledChunks: Array<{ id: string; text: string }>;
}

export interface ClozeChallenge {
  verseKey: string;
  translationHint: string;
  audioUrl: string | null;
  prefixWords: string;
  suffixWords: string;
  missingWord: string;
  options: string[];
}

export interface SpotterChallengeOption {
  id: string;
  primary: string;
  secondary: string;
  /** Revealed only after the learner submits an answer to prevent spoilers. */
  revealLabel?: string;
}

export interface SpotterChallenge {
  kind: "next-ayah" | "surah-identify";
  promptLabel: string;
  anchorArabic: string;
  anchorKey: string;
  audioUrl: string | null;
  options: SpotterChallengeOption[];
  correctOptionId: string;
}

export interface VoiceMatchResult {
  accuracyPercent: number;
  passed: boolean;
  matchedCount: number;
  totalWords: number;
  wordResults: Array<{ word: string; matched: boolean }>;
  normalizedSpoken: string;
}

/**
 * Normalizes Arabic text for comparison by removing tashkeel, tatweel,
 * punctuation, and unifying alef/ya/ta-marbuta forms cleanly.
 */
export interface ExamAccuracySummary {
  hasAttempts: boolean;
  percent: number | null;
  displayValue: string;
  caption: string;
}

export function getExamAccuracySummary(
  correct: number,
  total: number,
): ExamAccuracySummary {
  const safeTotal = Number.isFinite(total) ? Math.max(0, Math.floor(total)) : 0;
  if (safeTotal <= 0) {
    return {
      hasAttempts: false,
      percent: null,
      displayValue: "Not assessed yet",
      caption: "0/0 attempts",
    };
  }
  const safeCorrect = Number.isFinite(correct)
    ? Math.max(0, Math.min(safeTotal, Math.floor(correct)))
    : 0;
  const percent = Math.round((safeCorrect / safeTotal) * 100);
  return {
    hasAttempts: true,
    percent,
    displayValue: `${percent}%`,
    caption: `${safeCorrect}/${safeTotal} passed`,
  };
}

export function normalizeArabicForComparison(
  input: string,
  daggerAlefAsAlif = true,
): string {
  const daggerFixed = daggerAlefAsAlif
    ? input.replace(/\u0640?\u0670/g, "ا")
    : input.replace(/\u0640?\u0670/g, "");

  return daggerFixed
    .replace(/[\u064B-\u065F\u06D6-\u06ED\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[^\u0621-\u064A\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function scoreRecitationMatch(
  targetArabic: string,
  spokenArabic: string,
): VoiceMatchResult {
  const displayWords = targetArabic.trim().split(/\s+/).filter(Boolean);
  const normA = displayWords.map((w) => normalizeArabicForComparison(w, true));
  const normB = displayWords.map((w) => normalizeArabicForComparison(w, false));
  const normalizedSpoken = normalizeArabicForComparison(spokenArabic, true);
  const spokenTokens = normalizedSpoken.split(/\s+/).filter(Boolean);

  if (displayWords.length === 0) {
    return {
      accuracyPercent: 0,
      passed: false,
      matchedCount: 0,
      totalWords: 0,
      wordResults: [],
      normalizedSpoken,
    };
  }

  let cursor = 0;
  let matchedCount = 0;

  const wordResults = displayWords.map((word, idx) => {
    const tA = normA[idx];
    const tB = normB[idx];
    if (!tA && !tB) {
      return { word, matched: true };
    }

    const matchesToken = (token: string) => token === tA || token === tB;

    const windowEnd = Math.min(spokenTokens.length, cursor + 4);
    let foundAt = -1;
    for (let j = cursor; j < windowEnd; j++) {
      if (matchesToken(spokenTokens[j])) {
        foundAt = j;
        break;
      }
    }

    if (foundAt !== -1) {
      cursor = foundAt + 1;
      matchedCount += 1;
      return { word, matched: true };
    }

    if (spokenTokens.some(matchesToken)) {
      matchedCount += 1;
      return { word, matched: true };
    }

    return { word, matched: false };
  });

  const accuracyPercent = Math.round((matchedCount / displayWords.length) * 100);
  return {
    accuracyPercent,
    passed: accuracyPercent >= 70,
    matchedCount,
    totalWords: displayWords.length,
    wordResults,
    normalizedSpoken,
  };
}

function seededShuffle<T>(items: T[], seed: number): T[] {
  const copy = [...items];
  let s = Math.abs(seed) + 1;
  for (let i = copy.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = s % (i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function buildSequenceTileChallenge(
  verse: HifzVerseItem,
  seed = 1,
  scriptVariant: ScriptVariant = "uthmani",
  granularity: "phrase" | "word" = "phrase",
): SequenceTileChallenge {
  const sourceText =
    scriptVariant === "indopak" && verse.textIndopak.trim()
      ? verse.textIndopak
      : verse.textUthmani;
  const words = sourceText.trim().split(/\s+/).filter(Boolean);
  // Standard/supported starts with 4–6 phrase chunks; challenge uses individual words
  const targetChunkCount =
    granularity === "word" || words.length <= 5
      ? words.length
      : Math.min(6, Math.ceil(words.length / 2));
  const chunkSize = Math.max(1, Math.ceil(words.length / Math.max(1, targetChunkCount)));

  const orderedChunks: string[] = [];
  for (let i = 0; i < words.length; i += chunkSize) {
    orderedChunks.push(words.slice(i, i + chunkSize).join(" "));
  }

  const tagged = orderedChunks.map((text, idx) => ({
    id: `${verse.verseKey}-tile-${idx}`,
    text,
  }));

  let shuffled = seededShuffle(tagged, seed + verse.verseNumber * 17);
  if (
    shuffled.length > 1 &&
    shuffled.every((item, idx) => item.text === orderedChunks[idx])
  ) {
    shuffled = [...shuffled.slice(1), shuffled[0]];
  }

  return {
    verseKey: verse.verseKey,
    translationHint: verse.translationText,
    audioUrl: verse.audioUrl,
    orderedChunks,
    shuffledChunks: shuffled,
  };
}

export function buildClozeWordChallenge(
  verses: HifzVerseItem[],
  targetIndex: number,
  seed = 1,
  scriptVariant: ScriptVariant = "uthmani",
  maxOptions = 4,
): ClozeChallenge | null {
  if (verses.length === 0) return null;
  const safeIdx = ((targetIndex % verses.length) + verses.length) % verses.length;
  const verse = verses[safeIdx];
  const getText = (v: HifzVerseItem) =>
    scriptVariant === "indopak" && v.textIndopak.trim() ? v.textIndopak : v.textUthmani;
  const words = getText(verse).trim().split(/\s+/).filter(Boolean);
  if (words.length < 2) return null;

  // Prefer substantive word (>= 3 chars normalized) away from index 0 when available
  const candidateIndexes = words
    .map((w, i) => ({ i, len: normalizeArabicForComparison(w).length }))
    .filter((entry) => entry.len >= 3 && entry.i > 0);

  const chosenIndex =
    candidateIndexes.length > 0
      ? candidateIndexes[(seed + verse.verseNumber) % candidateIndexes.length].i
      : Math.min(words.length - 1, 1);

  const missingWord = words[chosenIndex];
  const missingNorm = normalizeArabicForComparison(missingWord);
  const prefixWords = words.slice(0, chosenIndex).join(" ");
  const suffixWords = words.slice(chosenIndex + 1).join(" ");

  const distractorPool: string[] = [];
  for (const other of verses) {
    const otherWords = getText(other).trim().split(/\s+/).filter(Boolean);
    for (const w of otherWords) {
      const wNorm = normalizeArabicForComparison(w);
      if (
        wNorm.length >= 2 &&
        wNorm !== missingNorm &&
        !distractorPool.some((d) => normalizeArabicForComparison(d) === wNorm)
      ) {
        distractorPool.push(w);
      }
    }
  }

  // Strictly authentic Quran words only: require at least 1 real distractor from loaded verses
  if (distractorPool.length === 0) {
    return null;
  }

  const distractorCount = Math.max(1, Math.min(3, Math.floor(maxOptions) - 1));
  const pickedDistractors = seededShuffle(distractorPool, seed + chosenIndex * 13).slice(
    0,
    distractorCount,
  );
  const options = seededShuffle([missingWord, ...pickedDistractors], seed + verse.verseNumber * 31);

  return {
    verseKey: verse.verseKey,
    translationHint: verse.translationText,
    audioUrl: verse.audioUrl,
    prefixWords,
    suffixWords,
    missingWord,
    options,
  };
}

export function buildSpotterChallenge(
  verses: HifzVerseItem[],
  chapter: ChapterSummary,
  allChapters: ChapterSummary[],
  targetIndex: number,
  seed = 1,
  scriptVariant: ScriptVariant = "uthmani",
): SpotterChallenge | null {
  if (verses.length === 0) return null;
  const safeIdx = ((targetIndex % verses.length) + verses.length) % verses.length;
  const getText = (v: HifzVerseItem) =>
    scriptVariant === "indopak" && v.textIndopak.trim() ? v.textIndopak : v.textUthmani;
  const canDoNextAyah = verses.length >= 5 && safeIdx < verses.length - 1;
  const chooseNextAyah = canDoNextAyah && seed % 2 === 0;

  if (chooseNextAyah) {
    const anchor = verses[safeIdx];
    const nextVerse = verses[safeIdx + 1];
    const nextNorm = normalizeArabicForComparison(getText(nextVerse));
    const distractors = seededShuffle(
      verses.filter(
        (v) =>
          v.verseKey !== nextVerse.verseKey &&
          v.verseKey !== anchor.verseKey &&
          normalizeArabicForComparison(getText(v)) !== nextNorm,
      ),
      seed + anchor.verseNumber * 7,
    ).slice(0, 3);

    if (distractors.length === 0) return null;

    const options = seededShuffle([nextVerse, ...distractors], seed + 19).map((v) => ({
      id: v.verseKey,
      primary: getText(v),
      secondary: "",
      revealLabel: `Ayah ${v.verseKey}`,
    }));

    return {
      kind: "next-ayah",
      promptLabel: `Which ayah immediately follows ${anchor.verseKey}?`,
      anchorArabic: getText(anchor),
      anchorKey: anchor.verseKey,
      audioUrl: anchor.audioUrl,
      options,
      correctOptionId: nextVerse.verseKey,
    };
  }

  const anchor = verses[safeIdx];
  const pool =
    allChapters.length >= 4
      ? allChapters
      : [
          { id: 1, nameSimple: "Al-Fatihah", nameArabic: "الفاتحة", translatedName: "The Opener", versesCount: 7, revelationPlace: "makkah" },
          { id: 18, nameSimple: "Al-Kahf", nameArabic: "الكهف", translatedName: "The Cave", versesCount: 110, revelationPlace: "makkah" },
          { id: 36, nameSimple: "Ya-Sin", nameArabic: "يس", translatedName: "Ya Sin", versesCount: 83, revelationPlace: "makkah" },
          { id: 67, nameSimple: "Al-Mulk", nameArabic: "الملك", translatedName: "The Sovereignty", versesCount: 30, revelationPlace: "makkah" },
          { id: 112, nameSimple: "Al-Ikhlas", nameArabic: "الإخلاص", translatedName: "The Sincerity", versesCount: 4, revelationPlace: "makkah" },
        ];

  const wrongChapters = seededShuffle(
    pool.filter((c) => c.id !== chapter.id),
    seed + anchor.verseNumber * 23,
  ).slice(0, 3);

  const options = seededShuffle([chapter, ...wrongChapters], seed + 41).map((c) => ({
    id: String(c.id),
    primary: `${c.nameSimple} · ${c.nameArabic}`,
    secondary: c.translatedName || `Surah ${c.id}`,
    revealLabel: `Surah ${c.id} · ${c.translatedName || c.nameSimple}`,
  }));

  return {
    kind: "surah-identify",
    promptLabel: "Identify which Surah this ayah belongs to:",
    anchorArabic: getText(anchor),
    anchorKey: `Hint: ${anchor.translationText ? anchor.translationText.slice(0, 72) + "..." : "Listen to the Qari clue"}`,
    audioUrl: anchor.audioUrl,
    options,
    correctOptionId: String(chapter.id),
  };
}

export function buildListenSelectChallenge(
  verses: HifzVerseItem[],
  targetIndex: number,
  seed = 1,
  scriptVariant: ScriptVariant = "uthmani",
  maxOptions = 4,
): ListenSelectChallenge | null {
  if (verses.length < 2) return null;
  const safeIdx = ((targetIndex % verses.length) + verses.length) % verses.length;
  const target = verses[safeIdx];
  if (!target?.audioUrl) return null;

  const getText = (v: HifzVerseItem) =>
    scriptVariant === "indopak" && v.textIndopak.trim() ? v.textIndopak : v.textUthmani;
  const targetNorm = normalizeArabicForComparison(getText(target));

  const distinctDistractors: HifzVerseItem[] = [];
  const seenNorms = new Set<string>([targetNorm]);
  const neededDistractors = Math.max(1, Math.min(3, Math.floor(maxOptions) - 1));
  for (const candidate of seededShuffle(verses, seed + target.verseNumber * 11)) {
    if (candidate.verseKey === target.verseKey) continue;
    const norm = normalizeArabicForComparison(getText(candidate));
    if (!norm || seenNorms.has(norm)) continue;
    seenNorms.add(norm);
    distinctDistractors.push(candidate);
    if (distinctDistractors.length >= neededDistractors) break;
  }

  if (distinctDistractors.length === 0) return null;

  const options = seededShuffle([target, ...distinctDistractors], seed + 53).map((v) => ({
    id: v.verseKey,
    arabicText: getText(v),
    revealLabel: `Ayah ${v.verseKey}`,
  }));

  return {
    questionId: `listen-select:${target.verseKey}:${seed}`,
    verseKey: target.verseKey,
    audioUrl: target.audioUrl,
    options,
    correctOptionId: target.verseKey,
  };
}

export function buildMutashabihatChallenge(
  verses: HifzVerseItem[],
  targetIndex: number,
  seed = 1,
  scriptVariant: ScriptVariant = "uthmani",
  maxOptions = 4,
): MutashabihatChallenge | null {
  if (verses.length < 2) return null;
  const ordered = [
    ...verses.slice(targetIndex),
    ...verses.slice(0, targetIndex),
  ];
  const anchor = ordered.find((v) => Boolean(v.mutashabihat));
  if (!anchor?.mutashabihat) return null;

  const getText = (v: HifzVerseItem) =>
    scriptVariant === "indopak" && v.textIndopak.trim() ? v.textIndopak : v.textUthmani;
  const anchorNorm = normalizeArabicForComparison(getText(anchor));

  const similarVerse = verses.find(
    (v) => v.verseKey === anchor.mutashabihat?.similarVerseKey,
  );
  const pool = seededShuffle(
    verses.filter(
      (v) =>
        v.verseKey !== anchor.verseKey &&
        v.verseKey !== similarVerse?.verseKey &&
        normalizeArabicForComparison(getText(v)) !== anchorNorm,
    ),
    seed + anchor.verseNumber * 29,
  );

  const distractorLimit = Math.max(1, Math.min(3, Math.floor(maxOptions) - 1));
  const distractors: HifzVerseItem[] = [];
  if (
    similarVerse &&
    normalizeArabicForComparison(getText(similarVerse)) !== anchorNorm
  ) {
    distractors.push(similarVerse);
  }
  for (const cand of pool) {
    if (distractors.length >= distractorLimit) break;
    distractors.push(cand);
  }

  if (distractors.length === 0) return null;

  const options = seededShuffle([anchor, ...distractors], seed + 71).map((v) => ({
    id: v.verseKey,
    arabicText: getText(v),
    revealLabel: `Ayah ${v.verseKey}`,
  }));

  return {
    questionId: `mutashabihat:${anchor.verseKey}:${seed}`,
    verseKey: anchor.verseKey,
    similarVerseKey: anchor.mutashabihat.similarVerseKey,
    note: anchor.mutashabihat.note,
    focusDifference: anchor.mutashabihat.focusDifference,
    promptLabel: `Select the ayah that carries the highlighted distinction (paired against another verse).`,
    options,
    correctOptionId: anchor.verseKey,
  };
}

/**
 * Spoiler-free canonical continuation generator (strictly within Surah bounds).
 * Never emits verse keys before submission.
 */
export function buildContinueAyahChallenge(
  verses: HifzVerseItem[],
  targetIndex: number,
  seed = 1,
  scriptVariant: ScriptVariant = "uthmani",
  maxOptions = 3,
): SpotterChallenge | null {
  if (verses.length < 2) return null;
  const safeIdx = ((targetIndex % verses.length) + verses.length) % verses.length;
  // Last verse has no canonical intra-Surah continuation
  if (safeIdx >= verses.length - 1) return null;

  const getText = (v: HifzVerseItem) =>
    scriptVariant === "indopak" && v.textIndopak.trim() ? v.textIndopak : v.textUthmani;

  const anchor = verses[safeIdx];
  const nextVerse = verses[safeIdx + 1];
  const nextNorm = normalizeArabicForComparison(getText(nextVerse));
  const seenNorms = new Set<string>([nextNorm]);

  const distinctDistractors: HifzVerseItem[] = [];
  const distractorLimit = Math.max(1, Math.min(3, Math.floor(maxOptions) - 1));
  for (const candidate of seededShuffle(verses, seed + anchor.verseNumber * 7)) {
    if (candidate.verseKey === nextVerse.verseKey || candidate.verseKey === anchor.verseKey) {
      continue;
    }
    const norm = normalizeArabicForComparison(getText(candidate));
    if (!norm || seenNorms.has(norm)) continue;
    seenNorms.add(norm);
    distinctDistractors.push(candidate);
    if (distinctDistractors.length >= distractorLimit) break;
  }

  if (distinctDistractors.length === 0) return null;

  const options = seededShuffle([nextVerse, ...distinctDistractors], seed + 19).map((v) => ({
    id: v.verseKey,
    primary: getText(v),
    secondary: "",
    revealLabel: `Ayah ${v.verseKey}`,
  }));

  return {
    kind: "next-ayah",
    promptLabel: "Which ayah comes next?",
    anchorArabic: getText(anchor),
    anchorKey: `${anchor.verseKey} → ${nextVerse.verseKey}`,
    audioUrl: anchor.audioUrl,
    options,
    correctOptionId: nextVerse.verseKey,
  };
}

/**
 * Identifies source Surah for non-ambiguous verses (excludes short repeated passages < 3 words).
 */
export function buildIdentifySurahChallenge(
  verses: HifzVerseItem[],
  chapter: ChapterSummary,
  allChapters: ChapterSummary[],
  targetIndex: number,
  seed = 1,
  scriptVariant: ScriptVariant = "uthmani",
  maxOptions = 3,
): SpotterChallenge | null {
  if (verses.length === 0) return null;
  const getText = (v: HifzVerseItem) =>
    scriptVariant === "indopak" && v.textIndopak.trim() ? v.textIndopak : v.textUthmani;

  const safeIdx = ((targetIndex % verses.length) + verses.length) % verses.length;
  const ordered = [...verses.slice(safeIdx), ...verses.slice(0, safeIdx)];
  const anchor = ordered.find((v) => getText(v).trim().split(/\s+/).filter(Boolean).length >= 3);
  if (!anchor) return null;

  const pool =
    allChapters.length >= 4
      ? allChapters
      : [
          { id: 1, nameSimple: "Al-Fatihah", nameArabic: "الفاتحة", translatedName: "The Opener", versesCount: 7, revelationPlace: "makkah" },
          { id: 18, nameSimple: "Al-Kahf", nameArabic: "الكهف", translatedName: "The Cave", versesCount: 110, revelationPlace: "makkah" },
          { id: 36, nameSimple: "Ya-Sin", nameArabic: "يس", translatedName: "Ya Sin", versesCount: 83, revelationPlace: "makkah" },
          { id: 67, nameSimple: "Al-Mulk", nameArabic: "الملك", translatedName: "The Sovereignty", versesCount: 30, revelationPlace: "makkah" },
          { id: 112, nameSimple: "Al-Ikhlas", nameArabic: "الإخلاص", translatedName: "The Sincerity", versesCount: 4, revelationPlace: "makkah" },
        ];

  const wrongLimit = Math.max(1, Math.min(3, Math.floor(maxOptions) - 1));
  const wrongChapters = seededShuffle(
    pool.filter((c) => c.id !== chapter.id),
    seed + anchor.verseNumber * 23,
  ).slice(0, wrongLimit);

  if (wrongChapters.length === 0) return null;

  const options = seededShuffle([chapter, ...wrongChapters], seed + 41).map((c) => ({
    id: String(c.id),
    primary: `${c.nameSimple} · ${c.nameArabic}`,
    secondary: "",
    revealLabel: `Surah ${c.id} · ${c.translatedName || c.nameSimple}`,
  }));

  return {
    kind: "surah-identify",
    promptLabel: "Which Surah does this ayah belong to?",
    anchorArabic: getText(anchor),
    anchorKey: anchor.verseKey,
    audioUrl: anchor.audioUrl,
    options,
    correctOptionId: String(chapter.id),
  };
}

export function appendExerciseAttempt(
  existing: ExerciseAttemptRecord[],
  candidate: ExerciseAttemptRecord,
): ExerciseAttemptRecord[] {
  if (existing.some((item) => item.attemptId === candidate.attemptId)) {
    return existing;
  }
  return [...existing, candidate];
}

export function enqueueTargetedPracticeTask(
  existing: TargetedPracticeTask[],
  input: {
    verseKey: string;
    exerciseType: ExerciseType;
    reason: string;
    now?: Date;
  },
): TargetedPracticeTask[] {
  const existingIdx = existing.findIndex(
    (item) =>
      !item.resolved &&
      item.verseKey === input.verseKey &&
      item.exerciseType === input.exerciseType,
  );
  if (existingIdx >= 0) {
    return existing;
  }
  return [
    {
      id: `${input.verseKey}:${input.exerciseType}:${(input.now ?? new Date()).getTime()}`,
      verseKey: input.verseKey,
      exerciseType: input.exerciseType,
      reason: input.reason,
      createdAt: (input.now ?? new Date()).toISOString(),
      resolved: false,
      consecutiveCleanSessions: 0,
      cleanSessionIds: [],
    },
    ...existing,
  ];
}

/**
 * Resolves a targeted practice item only after 2 unassisted first-attempt successes
 * across 2 distinct practice sessions (never certifies memorisation mastery).
 */
export function recordTargetedPracticeOutcome(
  existing: TargetedPracticeTask[],
  input: {
    verseKey: string;
    exerciseType: ExerciseType;
    sessionId: string;
    outcome: ExerciseOutcome;
    assisted: boolean;
    reason: string;
    now?: Date;
  },
): TargetedPracticeTask[] {
  if (input.outcome === "incorrect") {
    const idx = existing.findIndex(
      (item) => item.verseKey === input.verseKey && item.exerciseType === input.exerciseType,
    );
    if (idx < 0) {
      return enqueueTargetedPracticeTask(existing, input);
    }
    return existing.map((item, i) =>
      i === idx
        ? {
            ...item,
            resolved: false,
            consecutiveCleanSessions: 0,
            cleanSessionIds: [],
            reason: input.reason,
          }
        : item,
    );
  }

  if (input.outcome !== "correct" || input.assisted) {
    return existing;
  }

  return existing.map((item) => {
    if (
      item.resolved ||
      item.verseKey !== input.verseKey ||
      item.exerciseType !== input.exerciseType
    ) {
      return item;
    }
    const prevIds = item.cleanSessionIds ?? [];
    if (prevIds.includes(input.sessionId)) {
      return item;
    }
    const nextIds = [...prevIds, input.sessionId];
    const nextCount = (item.consecutiveCleanSessions ?? 0) + 1;
    return {
      ...item,
      cleanSessionIds: nextIds,
      consecutiveCleanSessions: nextCount,
      resolved: nextCount >= 2,
    };
  });
}

export type ExerciseDifficulty = "supported" | "standard" | "challenge";

export type PracticeSkillSelection =
  | "mixed"
  | "verse-builder"
  | "listen-select"
  | "continue-ayah"
  | "mutashabihat"
  | "missing-words"
  | "mistake-recovery"
  | "identify-surah"
  | "recite-memory";

export type PracticeQuestion =
  | {
      questionId: string;
      exerciseType: "verse-builder";
      verseKeys: string[];
      evidenceType: ExerciseEvidenceType;
      skillLabel: string;
      promptTitle: string;
      hintText: string | null;
      difficulty: ExerciseDifficulty;
      requeueCount: number;
      challenge: SequenceTileChallenge;
    }
  | {
      questionId: string;
      exerciseType: "listen-select";
      verseKeys: string[];
      evidenceType: ExerciseEvidenceType;
      skillLabel: string;
      promptTitle: string;
      hintText: string | null;
      difficulty: ExerciseDifficulty;
      requeueCount: number;
      challenge: ListenSelectChallenge;
    }
  | {
      questionId: string;
      exerciseType: "continue-ayah";
      verseKeys: string[];
      evidenceType: ExerciseEvidenceType;
      skillLabel: string;
      promptTitle: string;
      hintText: string | null;
      difficulty: ExerciseDifficulty;
      requeueCount: number;
      challenge: SpotterChallenge;
    }
  | {
      questionId: string;
      exerciseType: "mutashabihat";
      verseKeys: string[];
      evidenceType: ExerciseEvidenceType;
      skillLabel: string;
      promptTitle: string;
      hintText: string | null;
      difficulty: ExerciseDifficulty;
      requeueCount: number;
      challenge: MutashabihatChallenge;
    }
  | {
      questionId: string;
      exerciseType: "missing-words";
      verseKeys: string[];
      evidenceType: ExerciseEvidenceType;
      skillLabel: string;
      promptTitle: string;
      hintText: string | null;
      difficulty: ExerciseDifficulty;
      requeueCount: number;
      challenge: ClozeChallenge;
    }
  | {
      questionId: string;
      exerciseType: "identify-surah";
      verseKeys: string[];
      evidenceType: ExerciseEvidenceType;
      skillLabel: string;
      promptTitle: string;
      hintText: string | null;
      difficulty: ExerciseDifficulty;
      requeueCount: number;
      challenge: SpotterChallenge;
    }
  | {
      questionId: string;
      exerciseType: "recite-memory";
      verseKeys: string[];
      evidenceType: ExerciseEvidenceType;
      skillLabel: string;
      promptTitle: string;
      hintText: string | null;
      difficulty: ExerciseDifficulty;
      requeueCount: number;
      verse: HifzVerseItem;
    };

export interface AdaptiveDifficultyState {
  streakBySkill: Record<string, number>;
}

export function getDifficultyForSkill(
  state: AdaptiveDifficultyState,
  skill: ExerciseType,
): ExerciseDifficulty {
  const streak = state.streakBySkill[skill] ?? 0;
  if (streak >= 2) return "challenge";
  if (streak <= -2) return "supported";
  return "standard";
}

export function updateAdaptiveDifficulty(
  state: AdaptiveDifficultyState,
  skill: ExerciseType,
  outcome: ExerciseOutcome,
  assisted: boolean,
  isFirstAttempt: boolean,
): AdaptiveDifficultyState {
  if (!isFirstAttempt || outcome === "skipped" || outcome === "uncertain") {
    return state;
  }
  const prev = state.streakBySkill[skill] ?? 0;
  const next =
    outcome === "correct" && !assisted
      ? prev >= 0
        ? prev + 1
        : 1
      : outcome === "incorrect"
        ? prev <= 0
          ? prev - 1
          : -1
        : prev;

  return {
    streakBySkill: {
      ...state.streakBySkill,
      [skill]: Math.max(-4, Math.min(4, next)),
    },
  };
}

function buildQuestionForExercise(input: {
  skill: Exclude<PracticeSkillSelection, "mixed" | "mistake-recovery">;
  verses: HifzVerseItem[];
  verseIndex: number;
  chapter: ChapterSummary;
  allChapters: ChapterSummary[];
  scriptVariant: ScriptVariant;
  seed: number;
  difficulty: ExerciseDifficulty;
}): PracticeQuestion | null {
  const { skill, verses, verseIndex, chapter, allChapters, scriptVariant, seed, difficulty } =
    input;
  const verse = verses[verseIndex];
  if (!verse) return null;

  const choiceCount = difficulty === "challenge" ? 4 : 3;

  if (skill === "verse-builder") {
    const granularity = difficulty === "challenge" ? "word" : "phrase";
    const challenge = buildSequenceTileChallenge(verse, seed, scriptVariant, granularity);
    if (challenge.orderedChunks.length < 2) return null;
    return {
      questionId: `lab:verse-builder:${verse.verseKey}:${seed}`,
      exerciseType: "verse-builder",
      verseKeys: [verse.verseKey],
      evidenceType: "assisted-reconstruction",
      skillLabel: "Verse Builder",
      promptTitle: "Arrange the ayah in order",
      hintText: verse.translationText || null,
      difficulty,
      requeueCount: 0,
      challenge,
    };
  }

  if (skill === "listen-select") {
    const challenge = buildListenSelectChallenge(verses, verseIndex, seed, scriptVariant, choiceCount);
    if (!challenge) return null;
    return {
      questionId: `lab:listen-select:${challenge.verseKey}:${seed}`,
      exerciseType: "listen-select",
      verseKeys: [challenge.verseKey],
      evidenceType: "auditory-recognition",
      skillLabel: "Listen & Select",
      promptTitle: "Which ayah is recited?",
      hintText: null,
      difficulty,
      requeueCount: 0,
      challenge,
    };
  }

  if (skill === "continue-ayah") {
    const challenge = buildContinueAyahChallenge(verses, verseIndex, seed, scriptVariant, choiceCount);
    if (!challenge) return null;
    return {
      questionId: `lab:continue-ayah:${verse.verseKey}:${seed}`,
      exerciseType: "continue-ayah",
      verseKeys: [verse.verseKey, challenge.correctOptionId],
      evidenceType: "transition-recognition",
      skillLabel: "Next Ayah",
      promptTitle: "Which ayah comes next?",
      hintText: verse.translationText || null,
      difficulty,
      requeueCount: 0,
      challenge,
    };
  }

  if (skill === "mutashabihat") {
    const challenge = buildMutashabihatChallenge(verses, verseIndex, seed, scriptVariant, choiceCount);
    if (!challenge) return null;
    return {
      questionId: `lab:mutashabihat:${challenge.verseKey}:${seed}`,
      exerciseType: "mutashabihat",
      verseKeys: [challenge.verseKey, challenge.similarVerseKey],
      evidenceType: "discrimination",
      skillLabel: "Mutashabihat",
      promptTitle: "Distinguish the matching verse",
      hintText: challenge.note,
      difficulty,
      requeueCount: 0,
      challenge,
    };
  }

  if (skill === "missing-words") {
    const challenge = buildClozeWordChallenge(verses, verseIndex, seed, scriptVariant, choiceCount);
    if (!challenge) return null;
    return {
      questionId: `lab:missing-words:${challenge.verseKey}:${seed}`,
      exerciseType: "missing-words",
      verseKeys: [challenge.verseKey],
      evidenceType: "partial-retrieval",
      skillLabel: "Missing Words",
      promptTitle: "Complete the ayah",
      hintText: verse.translationText || null,
      difficulty,
      requeueCount: 0,
      challenge,
    };
  }

  if (skill === "identify-surah") {
    const challenge = buildIdentifySurahChallenge(
      verses,
      chapter,
      allChapters,
      verseIndex,
      seed,
      scriptVariant,
      choiceCount,
    );
    if (!challenge) return null;
    return {
      questionId: `lab:identify-surah:${verse.verseKey}:${seed}`,
      exerciseType: "identify-surah",
      verseKeys: [verse.verseKey],
      evidenceType: "context-recognition",
      skillLabel: "Identify Surah",
      promptTitle: "Which Surah does this ayah belong to?",
      hintText: null,
      difficulty,
      requeueCount: 0,
      challenge,
    };
  }

  // recite-memory (experimental speech + self-report fallback)
  return {
    questionId: `lab:recite-memory:${verse.verseKey}:${seed}`,
    exerciseType: "recite-memory",
    verseKeys: [verse.verseKey],
    evidenceType: "experimental-speech",
    skillLabel: "Recite from Memory",
    promptTitle: "Recite the ayah aloud or type from memory",
    hintText: verse.translationText || null,
    difficulty,
    requeueCount: 0,
    verse,
  };
}

const MIXED_P0_SKILLS: Array<Exclude<PracticeSkillSelection, "mixed" | "mistake-recovery" | "identify-surah" | "recite-memory">> = [
  "verse-builder",
  "listen-select",
  "continue-ayah",
  "missing-words",
  "mutashabihat",
];

export function buildPracticeSessionQueue(input: {
  skill: PracticeSkillSelection;
  verses: HifzVerseItem[];
  chapter: ChapterSummary;
  allChapters: ChapterSummary[];
  reviews: Record<string, VerseReviewRecord>;
  targetedTasks: TargetedPracticeTask[];
  questionCount: number;
  scriptVariant: ScriptVariant;
  difficultyState?: AdaptiveDifficultyState;
  seed?: number;
}): PracticeQuestion[] {
  const {
    skill,
    verses,
    chapter,
    allChapters,
    reviews,
    targetedTasks,
    questionCount,
    scriptVariant,
    difficultyState = { streakBySkill: {} },
    seed = 1,
  } = input;

  if (verses.length === 0 || questionCount <= 0) return [];
  const targetLen = Math.max(1, Math.min(20, Math.floor(questionCount)));

  if (skill === "mistake-recovery") {
    const unresolvedInScope = targetedTasks.filter(
      (task) => !task.resolved && verses.some((v) => v.verseKey === task.verseKey),
    );
    const queue: PracticeQuestion[] = [];
    for (let i = 0; i < unresolvedInScope.length && queue.length < targetLen; i++) {
      const task = unresolvedInScope[i];
      const vIdx = verses.findIndex((v) => v.verseKey === task.verseKey);
      if (vIdx < 0) continue;
      const preferredSkill: Exclude<PracticeSkillSelection, "mixed" | "mistake-recovery"> =
        task.exerciseType === "listen-select" ||
        task.exerciseType === "continue-ayah" ||
        task.exerciseType === "mutashabihat" ||
        task.exerciseType === "missing-words" ||
        task.exerciseType === "identify-surah" ||
        task.exerciseType === "recite-memory"
          ? task.exerciseType
          : "verse-builder";

      const candidate =
        buildQuestionForExercise({
          skill: preferredSkill,
          verses,
          verseIndex: vIdx,
          chapter,
          allChapters,
          scriptVariant,
          seed: seed + i * 7,
          difficulty: getDifficultyForSkill(difficultyState, preferredSkill),
        }) ??
        buildQuestionForExercise({
          skill: "verse-builder",
          verses,
          verseIndex: vIdx,
          chapter,
          allChapters,
          scriptVariant,
          seed: seed + i * 7,
          difficulty: "supported",
        });

      if (candidate) {
        queue.push({ ...candidate, skillLabel: `Recovery · ${candidate.skillLabel}` });
      }
    }
    return queue;
  }

  if (skill === "mutashabihat") {
    const queue: PracticeQuestion[] = [];
    const hintIndices = verses
      .map((v, idx) => (v.mutashabihat ? idx : -1))
      .filter((idx) => idx >= 0);
    for (let i = 0; i < hintIndices.length && queue.length < targetLen; i++) {
      const q = buildQuestionForExercise({
        skill: "mutashabihat",
        verses,
        verseIndex: hintIndices[i],
        chapter,
        allChapters,
        scriptVariant,
        seed: seed + i * 11,
        difficulty: getDifficultyForSkill(difficultyState, "mutashabihat"),
      });
      if (q && !queue.some((existing) => existing.questionId === q.questionId)) {
        queue.push(q);
      }
    }
    return queue;
  }

  if (skill !== "mixed") {
    const queue: PracticeQuestion[] = [];
    for (let step = 0; step < verses.length && queue.length < targetLen; step++) {
      const vIdx = (seed + step) % verses.length;
      const q = buildQuestionForExercise({
        skill,
        verses,
        verseIndex: vIdx,
        chapter,
        allChapters,
        scriptVariant,
        seed: seed + step * 5,
        difficulty: getDifficultyForSkill(difficultyState, skill),
      });
      if (q && !queue.some((existing) => existing.verseKeys[0] === q.verseKeys[0])) {
        queue.push(q);
      }
    }
    return queue;
  }

  // Adaptive Mixed Practice: 50% due/weak mistakes, 30% recent reviews, 20% new practice (redistribute cleanly)
  const unresolvedKeys = new Set(
    targetedTasks.filter((t) => !t.resolved).map((t) => t.verseKey),
  );
  const weakOrDueIndices: number[] = [];
  const recentIndices: number[] = [];
  const newIndices: number[] = [];

  verses.forEach((v, idx) => {
    const rec = reviews[v.verseKey];
    if (unresolvedKeys.has(v.verseKey) || (rec && (rec.masteryPercent < 60 || isVerseDueForReview(rec)))) {
      weakOrDueIndices.push(idx);
    } else if (rec) {
      recentIndices.push(idx);
    } else {
      newIndices.push(idx);
    }
  });

  const dueQuota = Math.round(targetLen * 0.5);
  const recentQuota = Math.round(targetLen * 0.3);
  const orderedIndices: number[] = [
    ...weakOrDueIndices.slice(0, dueQuota),
    ...recentIndices.slice(0, recentQuota),
    ...newIndices,
    ...weakOrDueIndices.slice(dueQuota),
    ...recentIndices.slice(recentQuota),
  ].filter((idx, pos, arr) => arr.indexOf(idx) === pos);

  const queue: PracticeQuestion[] = [];
  let skillCursor = 0;

  for (let i = 0; i < orderedIndices.length * 2 && queue.length < targetLen; i++) {
    const vIdx = orderedIndices[i % orderedIndices.length];
    let built: PracticeQuestion | null = null;
    for (let attempt = 0; attempt < MIXED_P0_SKILLS.length; attempt++) {
      const candidateSkill =
        MIXED_P0_SKILLS[(skillCursor + attempt) % MIXED_P0_SKILLS.length];
      if (candidateSkill === "mutashabihat" && !verses[vIdx]?.mutashabihat) {
        continue;
      }
      const q = buildQuestionForExercise({
        skill: candidateSkill,
        verses,
        verseIndex: vIdx,
        chapter,
        allChapters,
        scriptVariant,
        seed: seed + i * 13 + attempt,
        difficulty: getDifficultyForSkill(difficultyState, candidateSkill),
      });
      if (q && !queue.some((existing) => existing.questionId === q.questionId)) {
        built = q;
        skillCursor = (skillCursor + attempt + 1) % MIXED_P0_SKILLS.length;
        break;
      }
    }
    if (built) {
      queue.push(built);
    }
  }

  return queue.slice(0, targetLen);
}

/**
 * Requeues a missed question >= 2 intervening items later (max 1 retry per question).
 */
export function requeueMissedPracticeQuestion(
  queue: PracticeQuestion[],
  currentIndex: number,
  question: PracticeQuestion,
): PracticeQuestion[] {
  if (question.requeueCount >= 1) return queue;
  const insertAt = Math.min(queue.length, currentIndex + 3);
  const retryCopy: PracticeQuestion = {
    ...question,
    questionId: `${question.questionId}:retry`,
    skillLabel: `Retry · ${question.skillLabel}`,
    requeueCount: question.requeueCount + 1,
  };
  return [...queue.slice(0, insertAt), retryCopy, ...queue.slice(insertAt)];
}

export interface PracticeSessionSummary {
  attemptedCount: number;
  gradedFirstAttempts: number;
  correctFirstAttempts: number;
  assistedCount: number;
  skippedCount: number;
  uncertainCount: number;
  reviewVerseKeys: string[];
  accuracy: ExamAccuracySummary;
}

export function computePracticeSessionSummary(
  attempts: ExerciseAttemptRecord[],
  sessionId?: string,
): PracticeSessionSummary {
  const scoped = sessionId
    ? attempts.filter((a) => a.sessionId === sessionId)
    : attempts;

  const uniqueQuestions = new Set(scoped.map((a) => a.questionId));
  let gradedFirstAttempts = 0;
  let correctFirstAttempts = 0;
  let assistedCount = 0;
  let skippedCount = 0;
  let uncertainCount = 0;
  const reviewSet = new Set<string>();

  for (const item of scoped) {
    if (item.outcome === "skipped") {
      skippedCount += 1;
      continue;
    }
    if (item.outcome === "uncertain") {
      uncertainCount += 1;
      continue;
    }
    if (item.hintsUsed > 0 || item.revealedBeforeAnswer) {
      assistedCount += 1;
    }
    if (item.outcome === "incorrect") {
      for (const k of item.verseKeys) {
        if (/^\d+:\d+$/.test(k)) reviewSet.add(k);
      }
    }
    if (item.isFirstAttempt) {
      gradedFirstAttempts += 1;
      if (item.outcome === "correct") {
        correctFirstAttempts += 1;
      }
    }
  }

  return {
    attemptedCount: uniqueQuestions.size,
    gradedFirstAttempts,
    correctFirstAttempts,
    assistedCount,
    skippedCount,
    uncertainCount,
    reviewVerseKeys: Array.from(reviewSet),
    accuracy: getExamAccuracySummary(correctFirstAttempts, gradedFirstAttempts),
  };
}

/**
 * Evaluates a submitted PracticeQuestion answer cleanly with zero duplicate logic.
 */
export function evaluatePracticeQuestionAnswer(input: {
  question: PracticeQuestion;
  selectedTileIds: string[];
  selectedOptionId: string | null;
  spokenText: string;
  scriptVariant: ScriptVariant;
}): {
  outcome: ExerciseOutcome;
  detail: string;
  voiceResult: VoiceMatchResult | null;
} {
  const { question, selectedTileIds, selectedOptionId, spokenText, scriptVariant } = input;

  if (question.exerciseType === "verse-builder") {
    const { challenge } = question;
    const chosenWords = selectedTileIds.map(
      (id) => challenge.shuffledChunks.find((c) => c.id === id)?.text ?? "",
    );
    const exactMatch =
      chosenWords.length === challenge.orderedChunks.length &&
      chosenWords.every((t, idx) => t === challenge.orderedChunks[idx]);
    return {
      outcome: exactMatch ? "correct" : "incorrect",
      detail: exactMatch
        ? `Canonical reference: ${challenge.verseKey}`
        : `Reference ${challenge.verseKey} · Canonical order: ${challenge.orderedChunks.join(" ")}`,
      voiceResult: null,
    };
  }

  if (question.exerciseType === "missing-words") {
    const { challenge } = question;
    const exactMatch = selectedOptionId === challenge.missingWord;
    const refSuffix = question.verseKeys.join(", ");
    return {
      outcome: exactMatch ? "correct" : "incorrect",
      detail: exactMatch
        ? `Reference: ${refSuffix}`
        : `Reference ${refSuffix} · Correct word: ${challenge.missingWord}`,
      voiceResult: null,
    };
  }

  if (
    question.exerciseType === "listen-select" ||
    question.exerciseType === "continue-ayah" ||
    question.exerciseType === "mutashabihat" ||
    question.exerciseType === "identify-surah"
  ) {
    const { challenge } = question;
    const picked = challenge.options.find((opt) => opt.id === selectedOptionId);
    const correctOpt = challenge.options.find((opt) => opt.id === challenge.correctOptionId);
    const exactMatch = Boolean(picked && picked.id === challenge.correctOptionId);
    const refSuffix = question.verseKeys.join(", ");
    const answerPreview =
      correctOpt?.revealLabel ||
      ("arabicText" in (correctOpt ?? {}) ? (correctOpt as { arabicText: string }).arabicText : "") ||
      ("primary" in (correctOpt ?? {}) ? (correctOpt as { primary: string }).primary : "");
    return {
      outcome: exactMatch ? "correct" : "incorrect",
      detail: exactMatch
        ? `Reference: ${refSuffix}`
        : `Reference ${refSuffix} · Correct answer: ${answerPreview}`,
      voiceResult: null,
    };
  }

  if (question.exerciseType === "recite-memory") {
    const targetArabic =
      scriptVariant === "indopak" && question.verse.textIndopak
        ? question.verse.textIndopak
        : question.verse.textUthmani;
    const evaluation = scoreRecitationMatch(targetArabic, spokenText);
    return {
      outcome: evaluation.passed ? "correct" : "incorrect",
      detail: `Reference ${question.verse.verseKey} · Word sequence similarity: ${evaluation.accuracyPercent}%`,
      voiceResult: evaluation,
    };
  }

  return { outcome: "incorrect", detail: "", voiceResult: null };
}

const REVISION_SHUFFLE_SKILLS: Array<
  Exclude<PracticeSkillSelection, "mixed" | "mistake-recovery" | "identify-surah">
> = ["verse-builder", "missing-words", "continue-ayah", "listen-select", "recite-memory"];

/**
 * Builds a shuffled multi-verse mixed question queue specifically scoped to
 * a learner's active revision targets across one or more Surahs.
 */
export function buildShuffledRevisionQuestions(input: {
  targets: Array<{ verseKey: string; chapterId: number; verseNumber: number }>;
  chaptersById: Record<number, { chapter: ChapterSummary; verses: HifzVerseItem[] }>;
  allChapters: ChapterSummary[];
  scriptVariant: ScriptVariant;
  seed?: number;
  maxQuestions?: number;
}): PracticeQuestion[] {
  const {
    targets,
    chaptersById,
    allChapters,
    scriptVariant,
    seed = 1,
    maxQuestions = 10,
  } = input;

  if (targets.length === 0 || maxQuestions <= 0) return [];
  const shuffledTargets = seededShuffle(targets, seed);
  const queue: PracticeQuestion[] = [];
  let skillOffset = 0;

  for (let i = 0; i < shuffledTargets.length && queue.length < maxQuestions; i++) {
    const target = shuffledTargets[i]!;
    const payload = chaptersById[target.chapterId];
    if (!payload || payload.verses.length === 0) continue;
    const verseIndex = payload.verses.findIndex(
      (v) => v.verseKey === target.verseKey || v.verseNumber === target.verseNumber,
    );
    if (verseIndex < 0) continue;

    for (let attempt = 0; attempt < REVISION_SHUFFLE_SKILLS.length; attempt++) {
      const skill =
        REVISION_SHUFFLE_SKILLS[(skillOffset + attempt) % REVISION_SHUFFLE_SKILLS.length]!;
      const q = buildQuestionForExercise({
        skill,
        verses: payload.verses,
        verseIndex,
        chapter: payload.chapter,
        allChapters,
        scriptVariant,
        seed: seed + i * 17 + attempt * 3,
        difficulty: "standard",
      });
      if (q) {
        queue.push(q);
        skillOffset = (skillOffset + attempt + 1) % REVISION_SHUFFLE_SKILLS.length;
        break;
      }
    }
  }

  return queue;
}

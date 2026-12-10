import type { ChapterSummary, HifzVerseItem } from "@/lib/hifz-data";
import type { ScriptVariant } from "@/lib/hifz-engine";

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
): SequenceTileChallenge {
  const sourceText =
    scriptVariant === "indopak" && verse.textIndopak.trim()
      ? verse.textIndopak
      : verse.textUthmani;
  const words = sourceText.trim().split(/\s+/).filter(Boolean);
  // Group words into 4 to 6 clean phrase chunks so tile ordering stays brisk
  const targetChunkCount = words.length <= 5 ? words.length : Math.min(6, Math.ceil(words.length / 2));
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

  const pickedDistractors = seededShuffle(distractorPool, seed + chosenIndex * 13).slice(0, 3);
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
  for (const candidate of seededShuffle(verses, seed + target.verseNumber * 11)) {
    if (candidate.verseKey === target.verseKey) continue;
    const norm = normalizeArabicForComparison(getText(candidate));
    if (!norm || seenNorms.has(norm)) continue;
    seenNorms.add(norm);
    distinctDistractors.push(candidate);
    if (distinctDistractors.length >= 3) break;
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

  const distractors: HifzVerseItem[] = [];
  if (
    similarVerse &&
    normalizeArabicForComparison(getText(similarVerse)) !== anchorNorm
  ) {
    distractors.push(similarVerse);
  }
  for (const cand of pool) {
    if (distractors.length >= 3) break;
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
    promptLabel: `Which authentic ayah matches the verified Mutashabihat checkpoint paired with ${anchor.mutashabihat.similarVerseKey}?`,
    options,
    correctOptionId: anchor.verseKey,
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
    },
    ...existing,
  ];
}

import type { ChapterSummary, HifzVerseItem } from "@/lib/hifz-data";

export type ExamMode = "sequence" | "spotter" | "cloze" | "voice";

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
): SequenceTileChallenge {
  const words = verse.textUthmani.trim().split(/\s+/).filter(Boolean);
  // Group words into 4 to 6 clean phrase chunks so Duolingo tile ordering stays brisk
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
): ClozeChallenge | null {
  if (verses.length === 0) return null;
  const safeIdx = ((targetIndex % verses.length) + verses.length) % verses.length;
  const verse = verses[safeIdx];
  const words = verse.textUthmani.trim().split(/\s+/).filter(Boolean);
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
    const otherWords = other.textUthmani.trim().split(/\s+/).filter(Boolean);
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

  const fallbackDistractors = ["ٱلْعَـٰلَمِينَ", "ٱلرَّحِيمِ", "ٱلْمُفْلِحُونَ", "قَدِيرٌ", "عَلِيمٌ"];
  for (const fb of fallbackDistractors) {
    if (
      distractorPool.length < 6 &&
      normalizeArabicForComparison(fb) !== missingNorm &&
      !distractorPool.includes(fb)
    ) {
      distractorPool.push(fb);
    }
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
): SpotterChallenge | null {
  if (verses.length === 0) return null;
  const safeIdx = ((targetIndex % verses.length) + verses.length) % verses.length;
  const canDoNextAyah = verses.length >= 5 && safeIdx < verses.length - 1;
  const chooseNextAyah = canDoNextAyah && seed % 2 === 0;

  if (chooseNextAyah) {
    const anchor = verses[safeIdx];
    const nextVerse = verses[safeIdx + 1];
    const distractors = seededShuffle(
      verses.filter((v) => v.verseKey !== nextVerse.verseKey && v.verseKey !== anchor.verseKey),
      seed + anchor.verseNumber * 7,
    ).slice(0, 3);

    const options = seededShuffle([nextVerse, ...distractors], seed + 19).map((v) => ({
      id: v.verseKey,
      primary: v.textUthmani,
      secondary: "",
      revealLabel: `Ayah ${v.verseKey}`,
    }));

    return {
      kind: "next-ayah",
      promptLabel: `Which ayah immediately follows ${anchor.verseKey}?`,
      anchorArabic: anchor.textUthmani,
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
    anchorArabic: anchor.textUthmani,
    anchorKey: `Hint: ${anchor.translationText ? anchor.translationText.slice(0, 72) + "..." : "Listen to the Qari clue"}`,
    audioUrl: anchor.audioUrl,
    options,
    correctOptionId: String(chapter.id),
  };
}

import { describe, expect, it } from "vitest";

import {
  appendExerciseAttempt,
  buildClozeWordChallenge,
  buildContinueAyahChallenge,
  buildIdentifySurahChallenge,
  buildListenSelectChallenge,
  buildMutashabihatChallenge,
  buildPracticeSessionQueue,
  buildSequenceTileChallenge,
  buildShuffledRevisionQuestions,
  buildSpotterChallenge,
  computePracticeSessionSummary,
  enqueueTargetedPracticeTask,
  evaluatePracticeQuestionAnswer,
  getDifficultyForSkill,
  getExamAccuracySummary,
  normalizeArabicForComparison,
  recordTargetedPracticeOutcome,
  requeueMissedPracticeQuestion,
  scoreRecitationMatch,
  updateAdaptiveDifficulty,
} from "@/lib/hifz-exam";
import type { HifzVerseItem } from "@/lib/hifz-data";

const SAMPLE_VERSES: HifzVerseItem[] = [
  {
    id: "67:1",
    verseKey: "67:1",
    verseNumber: 1,
    textUthmani: "تَبَـٰرَكَ ٱلَّذِى بِيَدِهِ ٱلْمُلْكُ وَهُوَ عَلَىٰ كُلِّ شَىْءٍ قَدِيرٌ",
    textIndopak: "تبارك الذي بيده الملك وهو على كل شيء قدير",
    translationText: "Blessed is He in whose hand is dominion.",
    audioUrl: "https://verses.quran.com/Alafasy/mp3/067001.mp3",
    segments: [],
    words: [],
    pageNumber: 562,
    juzNumber: 29,
    mutashabihat: null,
  },
  {
    id: "67:2",
    verseKey: "67:2",
    verseNumber: 2,
    textUthmani: "ٱلَّذِى خَلَقَ ٱلْمَوْتَ وَٱلْحَيَوٰةَ لِيَبْلُوَكُمْ أَيُّكُمْ أَحْسَنُ عَمَلًا",
    textIndopak: "الذي خلق الموت والحياة ليبلوكم أيكم أحسن عملا",
    translationText: "He who created death and life.",
    audioUrl: "https://verses.quran.com/Alafasy/mp3/067002.mp3",
    segments: [],
    words: [],
    pageNumber: 562,
    juzNumber: 29,
    mutashabihat: null,
  },
  {
    id: "67:3",
    verseKey: "67:3",
    verseNumber: 3,
    textUthmani: "ٱلَّذِى خَلَقَ سَبْعَ سَمَـٰوَٰتٍ طِبَاقًا",
    textIndopak: "الذي خلق سبع سماوات طباقا",
    translationText: "Who created seven heavens in layers.",
    audioUrl: "https://verses.quran.com/Alafasy/mp3/067003.mp3",
    segments: [],
    words: [],
    pageNumber: 562,
    juzNumber: 29,
    mutashabihat: null,
  },
  {
    id: "67:4",
    verseKey: "67:4",
    verseNumber: 4,
    textUthmani: "ثُمَّ ٱرْجِعِ ٱلْبَصَرَ كَرَّتَيْنِ يَنقَلِبْ إِلَيْكَ ٱلْبَصَرُ خَاسِئًا",
    textIndopak: "ثم ارجع البصر كرتين ينقلب إليك البصر خاسئا",
    translationText: "Then return your vision twice again.",
    audioUrl: "https://verses.quran.com/Alafasy/mp3/067004.mp3",
    segments: [],
    words: [],
    pageNumber: 562,
    juzNumber: 29,
    mutashabihat: null,
  },
  {
    id: "67:5",
    verseKey: "67:5",
    verseNumber: 5,
    textUthmani: "وَلَقَدْ زَيَّنَّا ٱلسَّمَآءَ ٱلدُّنْيَا بِمَصَـٰبِيحَ",
    textIndopak: "ولقد زينا السماء الدنيا بمصابيح",
    translationText: "And We have certainly beautified the nearest heaven with lamps.",
    audioUrl: "https://verses.quran.com/Alafasy/mp3/067005.mp3",
    segments: [],
    words: [],
    pageNumber: 562,
    juzNumber: 29,
    mutashabihat: null,
  },
];

describe("normalizeArabicForComparison & scoreRecitationMatch", () => {
  it("strips diacritics and normalizes alef/tatweel accurately", () => {
    const clean = normalizeArabicForComparison("تَبَـٰرَكَ ٱلَّذِى بِيَدِهِ ٱلْمُلْكُ");
    expect(clean).toBe("تبارك الذي بيده الملك");

    const altRahman = normalizeArabicForComparison("ٱلرَّحْمَـٰنِ", false);
    expect(altRahman).toBe("الرحمن");
  });

  it("scores spoken Arabic transcript accurately against Uthmani verse", () => {
    const res = scoreRecitationMatch(
      SAMPLE_VERSES[0].textUthmani,
      "تبارك الذي بيده الملك وهو على كل شيء قدير",
    );
    expect(res.accuracyPercent).toBeGreaterThanOrEqual(85);
    expect(res.passed).toBe(true);
  });

  it("scores partial/incorrect spoken transcript proportionally", () => {
    const res = scoreRecitationMatch(SAMPLE_VERSES[0].textUthmani, "تبارك فقط");
    expect(res.passed).toBe(false);
    expect(res.accuracyPercent).toBeLessThan(50);
  });
});

describe("Hifz exam generators", () => {
  it("builds Duolingo sequence tile challenges cleanly", () => {
    const seq = buildSequenceTileChallenge(SAMPLE_VERSES[0], 3);
    expect(seq.orderedChunks.length).toBeGreaterThanOrEqual(3);
    expect(seq.shuffledChunks).toHaveLength(seq.orderedChunks.length);
  });

  it("builds 4-option cloze word challenge containing the authentic word", () => {
    const cloze = buildClozeWordChallenge(SAMPLE_VERSES, 0, 2);
    expect(cloze).not.toBeNull();
    expect(cloze?.options).toHaveLength(4);
    expect(cloze?.options).toContain(cloze?.missingWord);
  });

  it("builds next-ayah and surah-identify spotter challenges", () => {
    const ch = {
      id: 67,
      nameSimple: "Al-Mulk",
      nameArabic: "الملك",
      translatedName: "The Sovereignty",
      versesCount: 30,
      revelationPlace: "makkah",
    };
    const nextQ = buildSpotterChallenge(SAMPLE_VERSES, ch, [], 0, 2);
    expect(nextQ?.kind).toBe("next-ayah");
    expect(nextQ?.correctOptionId).toBe("67:2");
    expect(nextQ?.options).toHaveLength(4);
    expect(nextQ?.options.every((o) => o.secondary === "")).toBe(true);
    expect(nextQ?.options.find((o) => o.id === "67:2")?.revealLabel).toBe("Ayah 67:2");

    const surahQ = buildSpotterChallenge(SAMPLE_VERSES, ch, [], 0, 1);
    expect(surahQ?.kind).toBe("surah-identify");
    expect(surahQ?.correctOptionId).toBe("67");
  });

  it("never fabricates cloze distractors when insufficient authentic words exist", () => {
    const single = [{ ...SAMPLE_VERSES[0], textUthmani: "تَبَـٰرَكَ تَبَـٰرَكَ", textIndopak: "تبارك تبارك" }];
    expect(buildClozeWordChallenge(single, 0, 1)).toBeNull();
  });

  it("builds listen-select challenge from authentic audio verses and hides key in arabicText", () => {
    const challenge = buildListenSelectChallenge(SAMPLE_VERSES, 0, 2);
    expect(challenge).not.toBeNull();
    expect(challenge?.correctOptionId).toBe("67:1");
    expect(challenge?.options).toHaveLength(4);
    expect(challenge?.options.some((o) => o.id === "67:1")).toBe(true);
    expect(challenge?.options.every((o) => !o.arabicText.includes("67:"))).toBe(true);

    const noAudio = [{ ...SAMPLE_VERSES[0], audioUrl: null }, SAMPLE_VERSES[1]];
    expect(buildListenSelectChallenge(noAudio, 0, 2)).toBeNull();
  });

  it("builds verified mutashabihat challenge only when real mutashabihat metadata exists", () => {
    expect(buildMutashabihatChallenge(SAMPLE_VERSES, 0, 1)).toBeNull();

    const withHint: HifzVerseItem[] = [
      {
        ...SAMPLE_VERSES[0],
        mutashabihat: {
          verseKey: "67:1",
          similarVerseKey: "67:2",
          note: "Observe the opening sequence distinction between Dominion and Creation.",
          focusDifference: "تَبَـٰرَكَ ٱلَّذِى vs ٱلَّذِى خَلَقَ",
        },
      },
      ...SAMPLE_VERSES.slice(1),
    ];

    const challenge = buildMutashabihatChallenge(withHint, 0, 1, "indopak");
    expect(challenge).not.toBeNull();
    expect(challenge?.correctOptionId).toBe("67:1");
    expect(challenge?.similarVerseKey).toBe("67:2");
    expect(challenge?.options.some((o) => o.id === "67:2")).toBe(true);
    expect(challenge?.options[0]?.arabicText).not.toContain("ـ");
  });

  it("deduplicates exercise attempts and unresolved targeted practice tasks", () => {
    const first = {
      attemptId: "guided-1:memorise:67:1",
      questionId: "verse-builder:67:1",
      sessionId: "guided-1",
      exerciseType: "verse-builder" as const,
      verseKeys: ["67:1"],
      evidenceType: "assisted-reconstruction" as const,
      outcome: "incorrect" as const,
      hintsUsed: 0,
      revealedBeforeAnswer: false,
      audioAssisted: false,
      isFirstAttempt: true,
      timestamp: "2026-12-10T10:00:00Z",
    };
    const once = appendExerciseAttempt([], first);
    const dup = appendExerciseAttempt(once, { ...first, outcome: "correct" });
    expect(dup).toHaveLength(1);
    expect(dup[0]?.outcome).toBe("incorrect");

    const q1 = enqueueTargetedPracticeTask([], {
      verseKey: "67:1",
      exerciseType: "verse-builder",
      reason: "Needs sequence practice",
      now: new Date("2026-12-10T10:00:00Z"),
    });
    const q2 = enqueueTargetedPracticeTask(q1, {
      verseKey: "67:1",
      exerciseType: "verse-builder",
      reason: "Duplicate check",
      now: new Date("2026-12-10T10:01:00Z"),
    });
    expect(q2).toHaveLength(1);
  });

  it("reports 'Not assessed yet' when 0/0 exam attempts and calculates accurate % once attempted", () => {
    expect(getExamAccuracySummary(0, 0)).toEqual({
      hasAttempts: false,
      percent: null,
      displayValue: "Not assessed yet",
      caption: "0/0 attempts",
    });

    expect(getExamAccuracySummary(0, 3)).toEqual({
      hasAttempts: true,
      percent: 0,
      displayValue: "0%",
      caption: "0/3 passed",
    });

    expect(getExamAccuracySummary(3, 4)).toEqual({
      hasAttempts: true,
      percent: 75,
      displayValue: "75%",
      caption: "3/4 passed",
    });
  });

  it("assigns distinct IDs to repeated identical Arabic tokens and supports phrase vs word granularity", () => {
    const repeatedVerse: HifzVerseItem = {
      ...SAMPLE_VERSES[0],
      verseKey: "55:13",
      textUthmani: "فَبِأَىِّ ءَالَآءِ رَبِّكُمَا تُكَذِّبَانِ رَبِّكُمَا",
      textIndopak: "فبأي آلاء ربكما تكذبان ربكما",
    };
    const wordMode = buildSequenceTileChallenge(repeatedVerse, 2, "uthmani", "word");
    const ids = wordMode.shuffledChunks.map((c) => c.id);
    expect(new Set(ids).size).toBe(wordMode.orderedChunks.length);
    expect(wordMode.orderedChunks.length).toBeGreaterThanOrEqual(4);

    const phraseMode = buildSequenceTileChallenge(SAMPLE_VERSES[0], 2, "uthmani", "phrase");
    expect(phraseMode.orderedChunks.length).toBeLessThanOrEqual(6);
    expect(phraseMode.orderedChunks.length).toBeLessThan(
      buildSequenceTileChallenge(SAMPLE_VERSES[0], 2, "uthmani", "word").orderedChunks.length,
    );
  });

  it("enforces last-verse bounds and hides spoilers pre-submit in buildContinueAyahChallenge", () => {
    const ch = {
      id: 67,
      nameSimple: "Al-Mulk",
      nameArabic: "الملك",
      translatedName: "The Sovereignty",
      versesCount: 30,
      revelationPlace: "makkah",
    };

    // Last verse has no next ayah -> must return null instead of wrapping across surahs
    expect(buildContinueAyahChallenge(SAMPLE_VERSES, SAMPLE_VERSES.length - 1, 1)).toBeNull();

    const q = buildContinueAyahChallenge(SAMPLE_VERSES, 0, 2, "uthmani", 4);
    expect(q).not.toBeNull();
    expect(q?.correctOptionId).toBe("67:2");
    expect(q?.options).toHaveLength(4);
    expect(q?.options.every((o) => o.secondary === "" && !o.primary.includes("67:"))).toBe(true);
    expect(q?.options.find((o) => o.id === "67:2")?.revealLabel).toBe("Ayah 67:2");

    // Excludes < 3 word passages in Identify Surah
    const shortVerses: HifzVerseItem[] = [
      { ...SAMPLE_VERSES[0], verseKey: "36:1", textUthmani: "يس", textIndopak: "يس" },
    ];
    expect(buildIdentifySurahChallenge(shortVerses, ch, [], 0, 1)).toBeNull();
  });

  it("adapts difficulty cleanly after 2 unassisted passes or 2 misses and caps in-session requeue", () => {
    let diff = updateAdaptiveDifficulty(
      { streakBySkill: {} },
      "verse-builder",
      "correct",
      false,
      true,
    );
    expect(getDifficultyForSkill(diff, "verse-builder")).toBe("standard");
    // Assisted pass must not escalate to challenge
    diff = updateAdaptiveDifficulty(diff, "verse-builder", "correct", true, true);
    expect(getDifficultyForSkill(diff, "verse-builder")).toBe("standard");
    // Two unassisted passes promote to challenge
    diff = updateAdaptiveDifficulty(diff, "verse-builder", "correct", false, true);
    diff = updateAdaptiveDifficulty(diff, "verse-builder", "correct", false, true);
    expect(getDifficultyForSkill(diff, "verse-builder")).toBe("challenge");

    // Two misses drop to supported
    let missDiff = updateAdaptiveDifficulty(
      { streakBySkill: {} },
      "listen-select",
      "incorrect",
      false,
      true,
    );
    missDiff = updateAdaptiveDifficulty(missDiff, "listen-select", "incorrect", false, true);
    expect(getDifficultyForSkill(missDiff, "listen-select")).toBe("supported");

    // Skipped must not change tier
    const sameDiff = updateAdaptiveDifficulty(missDiff, "listen-select", "skipped", false, true);
    expect(getDifficultyForSkill(sameDiff, "listen-select")).toBe("supported");
  });

  it("builds adaptive queue without fake weaknesses and enforces 2-session targeted recovery", () => {
    const ch = {
      id: 67,
      nameSimple: "Al-Mulk",
      nameArabic: "الملك",
      translatedName: "The Sovereignty",
      versesCount: 30,
      revelationPlace: "makkah",
    };

    // Empty targeted tasks -> mistake-recovery skill cleanly returns []
    expect(
      buildPracticeSessionQueue({
        skill: "mistake-recovery",
        verses: SAMPLE_VERSES,
        chapter: ch,
        allChapters: [ch],
        reviews: {},
        targetedTasks: [],
        questionCount: 5,
        scriptVariant: "uthmani",
      }),
    ).toEqual([]);

    // Daily mixed queue fills cleanly for new users without review records
    const mixedQueue = buildPracticeSessionQueue({
      skill: "mixed",
      verses: SAMPLE_VERSES,
      chapter: ch,
      allChapters: [ch],
      reviews: {},
      targetedTasks: [],
      questionCount: 5,
      scriptVariant: "uthmani",
    });
    expect(mixedQueue.length).toBeGreaterThanOrEqual(3);
    expect(mixedQueue.length).toBeLessThanOrEqual(5);

    // Requeue inserts >= 2 intervening items later and caps at 1 retry
    if (mixedQueue.length >= 4) {
      const requeued = requeueMissedPracticeQuestion(mixedQueue, 0, mixedQueue[0]!);
      expect(requeued).toHaveLength(mixedQueue.length + 1);
      expect(requeued[3]?.requeueCount).toBe(1);
      expect(requeueMissedPracticeQuestion(requeued, 3, requeued[3]!)).toHaveLength(requeued.length);
    }

    // Mistake recovery takes 2 unassisted passes across 2 distinct sessions
    let tasks = recordTargetedPracticeOutcome([], {
      verseKey: "67:1",
      exerciseType: "verse-builder",
      sessionId: "lab-s0",
      outcome: "incorrect",
      assisted: false,
      reason: "Needs sequence pass",
    });
    expect(tasks[0]?.resolved).toBe(false);

    // Same session assisted pass -> still unresolved, count stays 0
    tasks = recordTargetedPracticeOutcome(tasks, {
      verseKey: "67:1",
      exerciseType: "verse-builder",
      sessionId: "lab-s1",
      outcome: "correct",
      assisted: true,
      reason: "Assisted pass",
    });
    expect(tasks[0]?.consecutiveCleanSessions).toBe(0);

    // First clean session
    tasks = recordTargetedPracticeOutcome(tasks, {
      verseKey: "67:1",
      exerciseType: "verse-builder",
      sessionId: "lab-s1",
      outcome: "correct",
      assisted: false,
      reason: "Clean pass 1",
    });
    expect(tasks[0]?.resolved).toBe(false);
    expect(tasks[0]?.consecutiveCleanSessions).toBe(1);

    // Duplicate success inside same session does NOT double-credit
    tasks = recordTargetedPracticeOutcome(tasks, {
      verseKey: "67:1",
      exerciseType: "verse-builder",
      sessionId: "lab-s1",
      outcome: "correct",
      assisted: false,
      reason: "Duplicate same session",
    });
    expect(tasks[0]?.resolved).toBe(false);

    // Second distinct clean session resolves cleanly
    tasks = recordTargetedPracticeOutcome(tasks, {
      verseKey: "67:1",
      exerciseType: "verse-builder",
      sessionId: "lab-s2",
      outcome: "correct",
      assisted: false,
      reason: "Clean pass 2",
    });
    expect(tasks[0]?.resolved).toBe(true);
    expect(tasks[0]?.consecutiveCleanSessions).toBe(2);
  });

  it("excludes skipped and uncertain attempts from first-attempt accuracy summary", () => {
    const summary = computePracticeSessionSummary(
      [
        {
          attemptId: "a1",
          sessionId: "lab-1",
          questionId: "q1",
          exerciseType: "verse-builder",
          verseKeys: ["67:1"],
          outcome: "skipped",
          evidenceType: "assisted-reconstruction",
          hintsUsed: 0,
          revealedBeforeAnswer: false,
          audioAssisted: false,
          isFirstAttempt: true,
          timestamp: "2026-12-10T10:00:00Z",
        },
        {
          attemptId: "a2",
          sessionId: "lab-1",
          questionId: "q2",
          exerciseType: "recite-memory",
          verseKeys: ["67:2"],
          outcome: "uncertain",
          evidenceType: "independent-self-reported",
          hintsUsed: 0,
          revealedBeforeAnswer: false,
          audioAssisted: false,
          isFirstAttempt: true,
          timestamp: "2026-12-10T10:01:00Z",
        },
      ],
      "lab-1",
    );

    expect(summary.attemptedCount).toBe(2);
    expect(summary.gradedFirstAttempts).toBe(0);
    expect(summary.accuracy.displayValue).toBe("Not assessed yet");
  });

  it("builds a shuffled multi-verse revision queue and evaluates submissions cleanly", () => {
    const ch = {
      id: 67,
      nameSimple: "Al-Mulk",
      nameArabic: "الملك",
      translatedName: "The Sovereignty",
      versesCount: 30,
      revelationPlace: "makkah",
    };
    const targets = SAMPLE_VERSES.map((v) => ({
      verseKey: v.verseKey,
      chapterId: 67,
      verseNumber: v.verseNumber,
    }));

    const questionsA = buildShuffledRevisionQuestions({
      targets,
      chaptersById: { 67: { chapter: ch, verses: SAMPLE_VERSES } },
      allChapters: [ch],
      scriptVariant: "uthmani",
      seed: 17,
      maxQuestions: SAMPLE_VERSES.length,
    });
    const questionsB = buildShuffledRevisionQuestions({
      targets,
      chaptersById: { 67: { chapter: ch, verses: SAMPLE_VERSES } },
      allChapters: [ch],
      scriptVariant: "uthmani",
      seed: 89,
      maxQuestions: SAMPLE_VERSES.length,
    });

    expect(questionsA).toHaveLength(SAMPLE_VERSES.length);
    expect(questionsB).toHaveLength(SAMPLE_VERSES.length);
    expect(questionsA.map((q) => q.verseKeys[0])).not.toEqual(
      questionsB.map((q) => q.verseKeys[0]),
    );

    const builderQ = questionsA.find((q) => q.exerciseType === "verse-builder");
    if (builderQ && builderQ.exerciseType === "verse-builder") {
      const orderedIds = builderQ.challenge.orderedChunks.map(
        (text) => builderQ.challenge.shuffledChunks.find((c) => c.text === text)?.id ?? "",
      );
      const passEval = evaluatePracticeQuestionAnswer({
        question: builderQ,
        selectedTileIds: orderedIds,
        selectedOptionId: null,
        spokenText: "",
        scriptVariant: "uthmani",
      });
      expect(passEval.outcome).toBe("correct");

      const failEval = evaluatePracticeQuestionAnswer({
        question: builderQ,
        selectedTileIds: [...orderedIds].reverse(),
        selectedOptionId: null,
        spokenText: "",
        scriptVariant: "uthmani",
      });
      expect(failEval.outcome).toBe("incorrect");
    }
  });
});

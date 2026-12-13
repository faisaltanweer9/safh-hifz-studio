import "server-only";

import { getConfig } from "@/lib/env";
import { MUTASHABIHAT_HINTS, type MutashabihatHint } from "@/lib/hifz-engine";
import {
  normalizeIndopakNastaleeqVerse,
  normalizeIndopakNastaleeqWord,
  normalizeQpcHafsVerse,
  normalizeQpcHafsWord,
} from "@/lib/quran-script";
import { createClients } from "@/lib/sdk";
import type { StoredSession } from "@/lib/session/store";

export interface ChapterSummary {
  id: number;
  nameSimple: string;
  nameArabic: string;
  translatedName: string;
  versesCount: number;
  revelationPlace: string;
}

export interface HifzWordItem {
  position: number;
  textUthmani: string;
  textIndopak: string;
  translation: string;
  transliteration: string;
  audioUrl: string | null;
}

export interface HifzVerseItem {
  id: string;
  verseKey: string;
  verseNumber: number;
  textUthmani: string;
  textIndopak: string;
  translationText: string;
  audioUrl: string | null;
  segments: Array<[number, number, number]>; // [wordPosition, startMs, endMs]
  words: HifzWordItem[];
  pageNumber: number | null;
  juzNumber: number | null;
  mutashabihat: MutashabihatHint | null;
}

export interface HifzChapterPayload {
  chapter: ChapterSummary;
  recitationId: string;
  translationId: number;
  source: "quran-foundation-live" | "demo-offline-pack";
  sourceNotice: string | null;
  verses: HifzVerseItem[];
}

export interface HadithInsightItem {
  collection: string;
  hadithNumber: string;
  title: string;
  excerpt: string;
}

export interface AnswerInsightItem {
  question: string;
  answer: string;
  answeredBy?: string;
}

export interface QiraatInsightItem {
  position: number;
  explanation: string;
  variants: string[];
}

export interface TafsirPayload {
  verseKey: string;
  tafsirName: string;
  paragraphs: string[];
  hadiths?: HadithInsightItem[];
  answers?: AnswerInsightItem[];
  qiraatJunctures?: QiraatInsightItem[];
  source: "quran-foundation-live" | "fallback";
}

const AUDIO_BASE_URL = "https://verses.quran.com/";
const WBW_AUDIO_BASE_URL = "https://audio.qurancdn.com/";

const RECITER_FOLDER_FALLBACK: Record<string, string> = {
  "2": "https://verses.quran.com/AbdulBaset/Murattal/mp3/",
  "5": "https://verses.quran.com/Rifai/mp3/",
  "6": "https://mirrors.quranicaudio.com/everyayah/Husary_64kbps/",
  "7": "https://verses.quran.com/Alafasy/mp3/",
  "9": "https://verses.quran.com/Minshawi/Murattal/mp3/",
  "12": "https://mirrors.quranicaudio.com/everyayah/Husary_Muallim_128kbps/",
  "yasser-dosari": "https://mirrors.quranicaudio.com/everyayah/Yasser_Ad-Dussary_128kbps/",
};

const FALLBACK_CHAPTERS: ChapterSummary[] = [
  { id: 1, nameSimple: "Al-Fatihah", nameArabic: "الفاتحة", translatedName: "The Opener", versesCount: 7, revelationPlace: "makkah" },
  { id: 2, nameSimple: "Al-Baqarah", nameArabic: "البقرة", translatedName: "The Cow", versesCount: 286, revelationPlace: "madinah" },
  { id: 18, nameSimple: "Al-Kahf", nameArabic: "الكهف", translatedName: "The Cave", versesCount: 110, revelationPlace: "makkah" },
  { id: 36, nameSimple: "Ya-Sin", nameArabic: "يس", translatedName: "Ya Sin", versesCount: 83, revelationPlace: "makkah" },
  { id: 55, nameSimple: "Ar-Rahman", nameArabic: "الرحمن", translatedName: "The Beneficent", versesCount: 78, revelationPlace: "madinah" },
  { id: 67, nameSimple: "Al-Mulk", nameArabic: "الملك", translatedName: "The Sovereignty", versesCount: 30, revelationPlace: "makkah" },
  { id: 78, nameSimple: "An-Naba", nameArabic: "النبإ", translatedName: "The Tidings", versesCount: 40, revelationPlace: "makkah" },
  { id: 109, nameSimple: "Al-Kafirun", nameArabic: "الكافرون", translatedName: "The Disbelievers", versesCount: 6, revelationPlace: "makkah" },
  { id: 112, nameSimple: "Al-Ikhlas", nameArabic: "الإخلاص", translatedName: "The Sincerity", versesCount: 4, revelationPlace: "makkah" },
  { id: 113, nameSimple: "Al-Falaq", nameArabic: "الفلق", translatedName: "The Daybreak", versesCount: 5, revelationPlace: "makkah" },
  { id: 114, nameSimple: "An-Nas", nameArabic: "الناس", translatedName: "Mankind", versesCount: 6, revelationPlace: "makkah" },
];

const FALLBACK_VERSES: Record<number, HifzVerseItem[]> = {
  1: [
    { id: "1:1", verseKey: "1:1", verseNumber: 1, textUthmani: "بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ", textIndopak: "بسم الله الرحمن الرحيم", translationText: "In the name of Allah, the Entirely Merciful, the Especially Merciful.", audioUrl: "https://verses.quran.com/Alafasy/mp3/001001.mp3", segments: [], words: [], pageNumber: 1, juzNumber: 1, mutashabihat: null },
    { id: "1:2", verseKey: "1:2", verseNumber: 2, textUthmani: "ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَـٰلَمِينَ", textIndopak: "الحمد لله رب العالمين", translationText: "[All] praise is [due] to Allah, Lord of the worlds -", audioUrl: "https://verses.quran.com/Alafasy/mp3/001002.mp3", segments: [], words: [], pageNumber: 1, juzNumber: 1, mutashabihat: null },
    { id: "1:3", verseKey: "1:3", verseNumber: 3, textUthmani: "ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ", textIndopak: "الرحمن الرحيم", translationText: "The Entirely Merciful, the Especially Merciful,", audioUrl: "https://verses.quran.com/Alafasy/mp3/001003.mp3", segments: [], words: [], pageNumber: 1, juzNumber: 1, mutashabihat: null },
    { id: "1:4", verseKey: "1:4", verseNumber: 4, textUthmani: "مَـٰلِكِ يَوْمِ ٱلدِّينِ", textIndopak: "مالك يوم الدين", translationText: "Sovereign of the Day of Recompense.", audioUrl: "https://verses.quran.com/Alafasy/mp3/001004.mp3", segments: [], words: [], pageNumber: 1, juzNumber: 1, mutashabihat: null },
    { id: "1:5", verseKey: "1:5", verseNumber: 5, textUthmani: "إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ", textIndopak: "إياك نعبد وإياك نستعين", translationText: "It is You we worship and You we ask for help.", audioUrl: "https://verses.quran.com/Alafasy/mp3/001005.mp3", segments: [], words: [], pageNumber: 1, juzNumber: 1, mutashabihat: null },
    { id: "1:6", verseKey: "1:6", verseNumber: 6, textUthmani: "ٱهْدِنَا ٱلصِّرَٰطَ ٱلْمُسْتَقِيمَ", textIndopak: "اهدنا الصراط المستقيم", translationText: "Guide us to the straight path -", audioUrl: "https://verses.quran.com/Alafasy/mp3/001006.mp3", segments: [], words: [], pageNumber: 1, juzNumber: 1, mutashabihat: MUTASHABIHAT_HINTS["1:6"] },
    { id: "1:7", verseKey: "1:7", verseNumber: 7, textUthmani: "صِرَٰطَ ٱلَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ ٱلْمَغْضُوبِ عَلَيْهِمْ وَلَا ٱلضَّآلِّينَ", textIndopak: "صراط الذين أنعمت عليهم غير المغضوب عليهم ولا الضالين", translationText: "The path of those upon whom You have bestowed favor, not of those who have evoked [Your] anger or of those who are astray.", audioUrl: "https://verses.quran.com/Alafasy/mp3/001007.mp3", segments: [], words: [], pageNumber: 1, juzNumber: 1, mutashabihat: null },
  ],
  67: [
    { id: "67:1", verseKey: "67:1", verseNumber: 1, textUthmani: "تَبَـٰرَكَ ٱلَّذِى بِيَدِهِ ٱلْمُلْكُ وَهُوَ عَلَىٰ كُلِّ شَىْءٍ قَدِيرٌ", textIndopak: "تبارك الذي بيده الملك وهو على كل شيء قدير", translationText: "Blessed is He in whose hand is dominion, and He is over all things competent -", audioUrl: "https://verses.quran.com/Alafasy/mp3/067001.mp3", segments: [], words: [], pageNumber: 562, juzNumber: 29, mutashabihat: MUTASHABIHAT_HINTS["67:1"] },
    { id: "67:2", verseKey: "67:2", verseNumber: 2, textUthmani: "ٱلَّذِى خَلَقَ ٱلْمَوْتَ وَٱلْحَيَوٰةَ لِيَبْلُوَكُمْ أَيُّكُمْ أَحْسَنُ عَمَلًا ۚ وَهُوَ ٱلْعَزِيزُ ٱلْغَفُورُ", textIndopak: "الذي خلق الموت والحياة ليبلوكم أيكم أحسن عملا وهو العزيز الغفور", translationText: "[He] who created death and life to test you [as to] which of you is best in deed - and He is the Exalted in Might, the Forgiving -", audioUrl: "https://verses.quran.com/Alafasy/mp3/067002.mp3", segments: [], words: [], pageNumber: 562, juzNumber: 29, mutashabihat: null },
    { id: "67:3", verseKey: "67:3", verseNumber: 3, textUthmani: "ٱلَّذِى خَلَقَ سَبْعَ سَمَـٰوَٰتٍ طِبَاقًا ۖ مَّا تَرَىٰ فِى خَلْقِ ٱلرَّحْمَـٰنِ مِن تَفَـٰوُتٍ", textIndopak: "الذي خلق سبع سماوات طباقا ما ترى في خلق الرحمن من تفاوت", translationText: "[And] who created seven heavens in layers. You do not see in the creation of the Most Merciful any inconsistency.", audioUrl: "https://verses.quran.com/Alafasy/mp3/067003.mp3", segments: [], words: [], pageNumber: 562, juzNumber: 29, mutashabihat: null },
    { id: "67:4", verseKey: "67:4", verseNumber: 4, textUthmani: "ثُمَّ ٱرْجِعِ ٱلْبَصَرَ كَرَّتَيْنِ يَنقَلِبْ إِلَيْكَ ٱلْبَصَرُ خَاسِئًا وَهُوَ حَسِيرٌ", textIndopak: "ثم ارجع البصر كرتين ينقلب إليك البصر خاسئا وهو حسير", translationText: "Then return [your] vision twice again. [Your] vision will return to you humbled while it is fatigued.", audioUrl: "https://verses.quran.com/Alafasy/mp3/067004.mp3", segments: [], words: [], pageNumber: 562, juzNumber: 29, mutashabihat: null },
    { id: "67:5", verseKey: "67:5", verseNumber: 5, textUthmani: "وَلَقَدْ زَيَّنَّا ٱلسَّمَآءَ ٱلدُّنْيَا بِمَصَـٰبِيحَ وَجَعَلْنَـٰهَا رُجُومًا لِّلشَّيَـٰطِينِ", textIndopak: "ولقد زينا السماء الدنيا بمصابيح وجعلناها رجوما للشياطين", translationText: "And We have certainly beautified the nearest heaven with lamps and have made [from] them what is thrown at the devils.", audioUrl: "https://verses.quran.com/Alafasy/mp3/067005.mp3", segments: [], words: [], pageNumber: 562, juzNumber: 29, mutashabihat: null },
  ],
  112: [
    { id: "112:1", verseKey: "112:1", verseNumber: 1, textUthmani: "قُلْ هُوَ ٱللَّهُ أَحَدٌ", textIndopak: "قل هو الله أحد", translationText: "Say, \"He is Allah, [who is] One,", audioUrl: "https://verses.quran.com/Alafasy/mp3/112001.mp3", segments: [], words: [], pageNumber: 604, juzNumber: 30, mutashabihat: null },
    { id: "112:2", verseKey: "112:2", verseNumber: 2, textUthmani: "ٱللَّهُ ٱلصَّمَدُ", textIndopak: "الله الصمد", translationText: "Allah, the Eternal Refuge.", audioUrl: "https://verses.quran.com/Alafasy/mp3/112002.mp3", segments: [], words: [], pageNumber: 604, juzNumber: 30, mutashabihat: null },
    { id: "112:3", verseKey: "112:3", verseNumber: 3, textUthmani: "لَمْ يَلِدْ وَلَمْ يُولَدْ", textIndopak: "لم يلد ولم يولد", translationText: "He neither begets nor is born,", audioUrl: "https://verses.quran.com/Alafasy/mp3/112003.mp3", segments: [], words: [], pageNumber: 604, juzNumber: 30, mutashabihat: MUTASHABIHAT_HINTS["112:3"] },
    { id: "112:4", verseKey: "112:4", verseNumber: 4, textUthmani: "وَلَمْ يَكُن لَّهُۥ كُفُوًا أَحَدٌۢ", textIndopak: "ولم يكن له كفوا أحد", translationText: "Nor is there to Him any equivalent.\"", audioUrl: "https://verses.quran.com/Alafasy/mp3/112004.mp3", segments: [], words: [], pageNumber: 604, juzNumber: 30, mutashabihat: null },
  ],
};

let cachedChapters: ChapterSummary[] | null = null;

const stripHtml = (input: unknown): string =>
  typeof input === "string"
    ? input
        .replace(/<sup[^>]*>.*?<\/sup>/gi, "")
        .replace(/<[^>]*>/g, "")
        .replace(/\s+/g, " ")
        .trim()
    : "";

const normalizeAudioUrl = (
  rawUrl: unknown,
  verseKey: string,
  recitationId = "6",
): string | null => {
  if (typeof rawUrl === "string" && rawUrl.trim()) {
    const trimmed = rawUrl
      .trim()
      .replace(
        /^https?:\/\/verses\.quran\.com\/(mirrors\.quranicaudio\.com|audio\.qurancdn\.com|everyayah\.com|download\.quranicaudio\.com)\//i,
        "https://$1/",
      );
    if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
      return trimmed;
    }
    if (trimmed.startsWith("//")) {
      return `https:${trimmed}`;
    }
    const clean = trimmed.replace(/^\/+/, "");
    if (
      /^(?:mirrors\.quranicaudio\.com|audio\.qurancdn\.com|verses\.quran\.com|everyayah\.com|download\.quranicaudio\.com)\//i.test(
        clean,
      )
    ) {
      return `https://${clean}`;
    }
    return `${AUDIO_BASE_URL}${clean}`;
  }
  const [ch, v] = verseKey.split(":");
  if (ch && v) {
    const base =
      RECITER_FOLDER_FALLBACK[recitationId] ??
      RECITER_FOLDER_FALLBACK["6"] ??
      "https://mirrors.quranicaudio.com/everyayah/Husary_64kbps/";
    const file = `${ch.padStart(3, "0")}${v.padStart(3, "0")}.mp3`;
    return base.startsWith("http://") || base.startsWith("https://")
      ? `${base}${file}`
      : `${AUDIO_BASE_URL}${base}${file}`;
  }
  return null;
};

const normalizeWbwAudioUrl = (rawUrl: unknown): string | null => {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) return null;
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) return trimmed;
  return `${WBW_AUDIO_BASE_URL}${trimmed.replace(/^\/+/, "")}`;
};

const hasConfiguredLiveCredentials = (): boolean => {
  try {
    const config = getConfig();
    return (
      Boolean(config.clientId) &&
      Boolean(config.clientSecret) &&
      !config.clientId.startsWith("local_confidential") &&
      !config.clientId.startsWith("your_")
    );
  } catch {
    return false;
  }
};

export async function loadChaptersDirectory(
  session: StoredSession,
): Promise<{ chapters: ChapterSummary[]; source: "quran-foundation-live" | "demo-offline-pack" }> {
  if (cachedChapters && cachedChapters.length === 114) {
    return { chapters: cachedChapters, source: "quran-foundation-live" };
  }

  if (!hasConfiguredLiveCredentials()) {
    return { chapters: FALLBACK_CHAPTERS, source: "demo-offline-pack" };
  }

  try {
    const { serverClient } = await createClients(session);
    const raw = await serverClient.content.v4.chapters.list();
    const list = Array.isArray(raw)
      ? raw
      : ((raw as { chapters?: unknown[]; data?: unknown[] })?.chapters ??
          (raw as { data?: unknown[] })?.data ??
          []);

    const mapped = (list as Array<Record<string, unknown>>)
      .map((ch) => ({
        id: Number(ch.id ?? 0),
        nameSimple: String(ch.nameSimple ?? ch.name_simple ?? `Surah ${ch.id}`),
        nameArabic: String(ch.nameArabic ?? ch.name_arabic ?? ""),
        translatedName: String(
          (ch.translatedName as { name?: string } | undefined)?.name ??
            (ch.translated_name as { name?: string } | undefined)?.name ??
            "",
        ),
        versesCount: Number(ch.versesCount ?? ch.verses_count ?? 0),
        revelationPlace: String(ch.revelationPlace ?? ch.revelation_place ?? "makkah"),
      }))
      .filter((ch) => ch.id >= 1 && ch.id <= 114);

    if (mapped.length > 0) {
      cachedChapters = mapped;
      return { chapters: mapped, source: "quran-foundation-live" };
    }
  } catch {
    // Fall back gracefully
  }

  return { chapters: FALLBACK_CHAPTERS, source: "demo-offline-pack" };
}

export async function loadHifzChapterData(
  session: StoredSession,
  chapterId: number,
  recitationId = "6",
  translationId = 20,
): Promise<HifzChapterPayload> {
  const safeChapterId = Math.max(1, Math.min(114, Math.floor(chapterId)));
  const safeTranslationId = [20, 84, 85, 19, 22].includes(translationId)
    ? translationId
    : 20;

  if (!hasConfiguredLiveCredentials()) {
    const chapter =
      FALLBACK_CHAPTERS.find((c) => c.id === safeChapterId) ?? FALLBACK_CHAPTERS[0];
    const baseVerses = FALLBACK_VERSES[chapter.id] ?? FALLBACK_VERSES[67];
    const verses = baseVerses.map((v) => ({
      ...v,
      audioUrl: normalizeAudioUrl(null, v.verseKey, recitationId) ?? v.audioUrl,
    }));
    return {
      chapter,
      recitationId,
      translationId: safeTranslationId,
      source: "demo-offline-pack",
      sourceNotice:
        "Offline starter pack active · sample Surahs available offline.",
      verses,
    };
  }

  try {
    const { serverClient } = await createClients(session);

    const chapterRaw = (await serverClient.content.v4.chapters.get(
      String(safeChapterId),
    )) as Record<string, unknown>;
    const chObj = (chapterRaw.chapter as Record<string, unknown> | undefined) ?? chapterRaw;

    const chapter: ChapterSummary = {
      id: Number(chObj.id ?? safeChapterId),
      nameSimple: String(chObj.nameSimple ?? chObj.name_simple ?? `Surah ${safeChapterId}`),
      nameArabic: String(chObj.nameArabic ?? chObj.name_arabic ?? ""),
      translatedName: String(
        (chObj.translatedName as { name?: string } | undefined)?.name ??
          (chObj.translated_name as { name?: string } | undefined)?.name ??
          "",
      ),
      versesCount: Number(chObj.versesCount ?? chObj.verses_count ?? 0),
      revelationPlace: String(chObj.revelationPlace ?? chObj.revelation_place ?? "makkah"),
    };

    const perPage = 50;
    const totalPages = Math.max(1, Math.min(6, Math.ceil((chapter.versesCount || 30) / perPage)));
    const pageIndexes = Array.from({ length: totalPages }, (_, i) => i + 1);

    const isNumericApiReciter = /^\d+$/.test(recitationId);
    const apiRecitationId = isNumericApiReciter ? recitationId : "6";

    const [verseResponses, audioResponse] = await Promise.all([
      Promise.all(
        pageIndexes.map((page) => {
          const queryOptions = {
            audio: apiRecitationId,
            fields: {
              textImlaei: true,
              textIndopak: true,
              textIndopakNastaleeq: true,
              textQpcHafs: true,
              textUthmani: true,
            },
            page,
            perPage,
            translationFields: {
              resourceId: true,
              text: true,
            },
            translations: [safeTranslationId],
            wordFields: {
              textImlaei: true,
              textIndopak: true,
              textIndopakNastaleeq: true,
              textQpcHafs: true,
              textUthmani: true,
            },
            words: true,
          };
          return serverClient.verses
            ? serverClient.verses.findByChapter(String(safeChapterId), queryOptions)
            : serverClient.content.v4.verses.byChapter(String(safeChapterId), queryOptions);
        }),
      ),
      isNumericApiReciter
        ? serverClient.content.v4.audio.verseRecitation
            .byChapter(safeChapterId, apiRecitationId, { perPage: 300 })
            .catch(() => null)
        : Promise.resolve(null),
    ]);

    const audioMap = new Map<string, string>();
    const rawAudioFiles = Array.isArray(
      (audioResponse as { audioFiles?: unknown[] } | null)?.audioFiles,
    )
      ? (audioResponse as { audioFiles: Array<Record<string, unknown>> }).audioFiles
      : [];
    for (const file of rawAudioFiles) {
      const key = String(file.verseKey ?? file.verse_key ?? "");
      const url = file.audioUrl ?? file.url;
      if (key && typeof url === "string") {
        const normalized = normalizeAudioUrl(url, key, recitationId);
        if (normalized) {
          audioMap.set(key, normalized);
        }
      }
    }

    const verses: HifzVerseItem[] = verseResponses
      .flatMap((res) =>
        Array.isArray(res)
          ? res
          : ((res as { verses?: unknown[]; data?: unknown[] })?.verses ??
              (res as { data?: unknown[] })?.data ??
              []),
      )
      .map((v) => {
        const verse = v as Record<string, unknown>;
        const verseNumber = Number(verse.verseNumber ?? verse.verse_number ?? 1);
        const verseKey = String(
          verse.verseKey ?? verse.verse_key ?? `${safeChapterId}:${verseNumber}`,
        );
        const translations = Array.isArray(verse.translations)
          ? (verse.translations as Array<Record<string, unknown>>)
          : [];
        const matchedTranslation =
          translations.find((t) => Number(t.resourceId) === safeTranslationId) ??
          translations[0];
        const rawText = stripHtml(matchedTranslation?.text ?? "");

        const rawAudioObj = verse.audio as
          | { url?: unknown; segments?: unknown[] }
          | undefined;
        const segments: Array<[number, number, number]> = Array.isArray(rawAudioObj?.segments)
          ? (rawAudioObj.segments as unknown[])
              .map((seg): [number, number, number] | null => {
                if (!Array.isArray(seg)) return null;
                if (seg.length >= 4) {
                  return [Number(seg[1]), Number(seg[2]), Number(seg[3])];
                }
                if (seg.length >= 3) {
                  return [Number(seg[0]), Number(seg[1]), Number(seg[2])];
                }
                return null;
              })
              .filter((item): item is [number, number, number] => Boolean(item))
          : [];

        const rawWords = Array.isArray(verse.words)
          ? (verse.words as Array<Record<string, unknown>>)
          : [];
        const words: HifzWordItem[] = rawWords
          .filter((w) => String(w.charTypeName ?? "word") !== "end")
          .map((w) => {
            const rawQpcWord =
              w.textQpcHafs ??
              w.text_qpc_hafs ??
              w.textUthmani ??
              w.text_uthmani ??
              w.textImlaei ??
              "";
            const rawIndopakWord =
              w.textIndopakNastaleeq ??
              w.text_indopak_nastaleeq ??
              w.textIndopak ??
              w.text_indopak ??
              w.textImlaei ??
              rawQpcWord;
            return {
              audioUrl: normalizeWbwAudioUrl(w.audioUrl ?? w.audio_url),
              position: Number(w.position ?? 0),
              textIndopak: normalizeIndopakNastaleeqWord(String(rawIndopakWord)),
              textUthmani: normalizeQpcHafsWord(String(rawQpcWord)),
              translation: String(
                (w.translation as { text?: string } | undefined)?.text ?? "",
              ),
              transliteration: String(
                (w.transliteration as { text?: string } | undefined)?.text ?? "",
              ),
            };
          })
          .filter((w) => Boolean(w.textUthmani));

        const textUthmani = normalizeQpcHafsVerse(
          String(
            verse.textQpcHafs ??
              verse.text_qpc_hafs ??
              verse.textUthmani ??
              verse.text_uthmani ??
              "",
          ),
        );
        const textIndopak = normalizeIndopakNastaleeqVerse(
          String(
            verse.textIndopakNastaleeq ??
              verse.text_indopak_nastaleeq ??
              verse.textIndopak ??
              verse.text_indopak ??
              verse.textImlaei ??
              verse.text_imlaei ??
              verse.textUthmaniSimple ??
              textUthmani,
          ),
        );

        return {
          id: String(verse.id ?? verseKey),
          verseKey,
          verseNumber,
          textUthmani,
          textIndopak,
          translationText: rawText,
          audioUrl: isNumericApiReciter
            ? audioMap.get(verseKey) ??
              normalizeAudioUrl(rawAudioObj?.url, verseKey, recitationId)
            : normalizeAudioUrl(null, verseKey, recitationId),
          segments: isNumericApiReciter ? segments : [],
          words,
          pageNumber: Number(verse.pageNumber ?? verse.page_number ?? 0) || null,
          juzNumber: Number(verse.juzNumber ?? verse.juz_number ?? 0) || null,
          mutashabihat: MUTASHABIHAT_HINTS[verseKey] ?? null,
        };
      });

    if (verses.length > 0) {
      return {
        chapter,
        recitationId,
        translationId: safeTranslationId,
        source: "quran-foundation-live",
        sourceNotice: null,
        verses,
      };
    }
  } catch (err) {
    const chapter =
      FALLBACK_CHAPTERS.find((c) => c.id === safeChapterId) ?? FALLBACK_CHAPTERS[0];
    const verses = (FALLBACK_VERSES[chapter.id] ?? FALLBACK_VERSES[67]).map((v) => ({
      ...v,
      audioUrl: normalizeAudioUrl(null, v.verseKey, recitationId) ?? v.audioUrl,
    }));
    return {
      chapter,
      recitationId,
      translationId: safeTranslationId,
      source: "demo-offline-pack",
      sourceNotice: `Resilient demo pack (${(err as Error).message || "API unavailable"}).`,
      verses,
    };
  }

  const fallbackChapter =
    FALLBACK_CHAPTERS.find((c) => c.id === safeChapterId) ?? FALLBACK_CHAPTERS[0];
  return {
    chapter: fallbackChapter,
    recitationId,
    translationId: safeTranslationId,
    source: "demo-offline-pack",
    sourceNotice: "Starter demo Surah pack.",
    verses: (FALLBACK_VERSES[fallbackChapter.id] ?? FALLBACK_VERSES[67]).map((v) => ({
      ...v,
      audioUrl: normalizeAudioUrl(null, v.verseKey, recitationId) ?? v.audioUrl,
    })),
  };
}

export async function loadVerseTafsir(
  session: StoredSession,
  verseKey: string,
  tafsirId = 169,
): Promise<TafsirPayload> {
  if (!hasConfiguredLiveCredentials()) {
    return {
      verseKey,
      tafsirName: "Tafsir Ibn Kathir (Preview)",
      paragraphs: [
        "Connect your Quran Foundation Production credentials to stream full Tafsir Ibn Kathir commentary for all 6,236 ayahs.",
      ],
      source: "fallback",
    };
  }

  try {
    const { serverClient } = await createClients(session);
    const [verseRes, hadithRes, answersRes, qiraatMatrixRes, qiraatRes] =
      await Promise.allSettled([
        serverClient.verses
          ? serverClient.verses.findByKey(verseKey, { tafsirs: [tafsirId] })
          : serverClient.content.v4.verses.byKey(verseKey, {
              tafsirs: [tafsirId],
            }),
        serverClient.content?.v4?.hadithReferences?.hadithsByAyah
          ? serverClient.content.v4.hadithReferences.hadithsByAyah(verseKey, {
              limit: 3,
            })
          : Promise.resolve(null),
        serverClient.content?.v4?.answers?.byAyah
          ? serverClient.content.v4.answers.byAyah(verseKey, { language: "en" })
          : Promise.resolve(null),
        serverClient.content?.v4?.qiraat?.matrix?.byVerse
          ? serverClient.content.v4.qiraat.matrix.byVerse(verseKey)
          : Promise.resolve(null),
        serverClient.content?.v4?.qiraat?.junctures?.byVerse
          ? serverClient.content.v4.qiraat.junctures.byVerse(verseKey, {
              include: "readings",
            })
          : Promise.resolve(null),
      ]);

    const hadiths: HadithInsightItem[] = [];
    if (hadithRes.status === "fulfilled" && hadithRes.value) {
      const rawHadiths = Array.isArray((hadithRes.value as { hadiths?: unknown[] }).hadiths)
        ? ((hadithRes.value as { hadiths: Array<Record<string, unknown>> }).hadiths ?? [])
        : [];
      for (const h of rawHadiths.slice(0, 3)) {
        const blocks = Array.isArray(h.hadith) ? (h.hadith as Array<Record<string, unknown>>) : [];
        const enBlock = blocks.find((b) => String(b.lang ?? "").toLowerCase() === "en") ?? blocks[0];
        const body = stripHtml(enBlock?.body ?? "");
        if (body) {
          hadiths.push({
            collection: String(h.collection ?? "Hadith"),
            hadithNumber: String(h.hadithNumber ?? ""),
            title: String(h.name ?? "Related Hadith"),
            excerpt: body.length > 260 ? `${body.slice(0, 257)}...` : body,
          });
        }
      }
    }

    const answers: AnswerInsightItem[] = [];
    if (answersRes.status === "fulfilled" && answersRes.value) {
      const rawQuestions = Array.isArray(
        (answersRes.value as { questions?: unknown[] }).questions,
      )
        ? ((answersRes.value as { questions: Array<Record<string, unknown>> }).questions ?? [])
        : [];
      for (const q of rawQuestions.slice(0, 2)) {
        const ansList = Array.isArray(q.answers)
          ? (q.answers as Array<Record<string, unknown>>)
          : [];
        const firstAns = stripHtml(ansList[0]?.body ?? q.summary ?? "");
        const questionText = stripHtml(q.body ?? "");
        if (questionText && firstAns) {
          answers.push({
            question: questionText,
            answer: firstAns.length > 260 ? `${firstAns.slice(0, 257)}...` : firstAns,
            answeredBy: ansList[0]?.answeredBy ? String(ansList[0].answeredBy) : undefined,
          });
        }
      }
    }

    const qiraatJunctures: QiraatInsightItem[] = [];
    if (qiraatMatrixRes.status === "fulfilled" && qiraatMatrixRes.value) {
      const top = qiraatMatrixRes.value as {
        data?: {
          readers?: Array<{ id?: number; name?: string; abbreviation?: string }>;
          junctures?: Array<Record<string, unknown>>;
        };
        readers?: Array<{ id?: number; name?: string; abbreviation?: string }>;
        junctures?: Array<Record<string, unknown>>;
      };
      const matrixPayload = top.data ?? top;
      const readerMap = new Map<number, string>();
      for (const r of matrixPayload.readers ?? []) {
        if (typeof r.id === "number") {
          readerMap.set(r.id, String(r.abbreviation || r.name || r.id));
        }
      }

      for (const j of (matrixPayload.junctures ?? []).slice(0, 3)) {
        const readings = Array.isArray(j.readings)
          ? (j.readings as Array<Record<string, unknown>>)
          : [];
        const variants = readings
          .map((r) => {
            const arabic = String(r.textUthmani ?? r.text ?? r.textImlaei ?? "").trim();
            if (!arabic) return "";
            const translit = r.transliteration ? ` (${String(r.transliteration).trim()})` : "";
            const matrixObj = r.matrix as { readers?: number[] } | undefined;
            const readersLabel =
              matrixObj?.readers && matrixObj.readers.length > 0
                ? ` — ${matrixObj.readers
                    .slice(0, 2)
                    .map((id) => readerMap.get(id) ?? String(id))
                    .join(", ")}`
                : "";
            return `${arabic}${translit}${readersLabel}`;
          })
          .filter(Boolean);
        const explanation = stripHtml(j.commentary ?? j.combinedTranslation ?? "");
        if (variants.length > 0 || explanation) {
          qiraatJunctures.push({
            position: Number(j.position ?? 0),
            explanation: explanation || "Canonical Qira'at variant reading",
            variants,
          });
        }
      }
    }

    if (qiraatJunctures.length === 0 && qiraatRes.status === "fulfilled" && qiraatRes.value) {
      const qiraatTop = qiraatRes.value as {
        data?: { junctures?: unknown[] };
        junctures?: unknown[];
      };
      const qiraatPayload = qiraatTop.data ?? qiraatTop;
      const rawJunctures = Array.isArray(qiraatPayload.junctures)
        ? (qiraatPayload.junctures as Array<Record<string, unknown>>)
        : [];
      for (const j of rawJunctures.slice(0, 3)) {
        const readings = Array.isArray(j.readings)
          ? (j.readings as Array<Record<string, unknown>>)
          : [];
        const variants = readings
          .map((r) => String(r.textUthmani ?? r.textImlaei ?? "").trim())
          .filter(Boolean);
        const explanation = stripHtml(j.explanation ?? "");
        if (variants.length > 0 || explanation) {
          qiraatJunctures.push({
            position: Number(j.position ?? 0),
            explanation: explanation || "Variant Qira'at reading juncture",
            variants,
          });
        }
      }
    }

    const verseRaw =
      verseRes.status === "fulfilled" ? (verseRes.value as Record<string, unknown>) : null;
    const verseObj = verseRaw
      ? ((verseRaw.verse as Record<string, unknown> | undefined) ?? verseRaw)
      : {};
    const tafsirs = Array.isArray(verseObj.tafsirs)
      ? (verseObj.tafsirs as Array<Record<string, unknown>>)
      : [];
    const rawHtml = String(tafsirs[0]?.text ?? "");

    const chunks = rawHtml
      .split(/<\/p>|<\/h[1-6]>/i)
      .map((chunk) => stripHtml(chunk))
      .filter((p) => p.length > 0)
      .slice(0, 8);

    if (chunks.length > 0 || hadiths.length > 0 || answers.length > 0 || qiraatJunctures.length > 0) {
      return {
        verseKey,
        tafsirName: "Tafsir Ibn Kathir (Abridged · Quran Foundation)",
        paragraphs:
          chunks.length > 0
            ? chunks
            : [`Insight loaded for ${verseKey}.`],
        hadiths,
        answers,
        qiraatJunctures,
        source: "quran-foundation-live",
      };
    }
  } catch {
    // Graceful fallback below
  }

  return {
    verseKey,
    tafsirName: "Tafsir Ibn Kathir",
    paragraphs: [`No tafsir excerpt returned for ${verseKey}.`],
    source: "fallback",
  };
}

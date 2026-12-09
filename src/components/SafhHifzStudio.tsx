"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Bookmark,
  BookOpenText,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Flame,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Sparkles,
  Volume2,
} from "lucide-react";
import useSWR from "swr";

import {
  isVerseDueForReview,
  maskArabicForRecall,
  RAMADAN_HIFZ_PRESETS,
  RECITER_OPTIONS,
  TRANSLATION_OPTIONS,
  type RecallLevel,
  type ReviewRating,
  type ScriptVariant,
  type VerseReviewRecord,
} from "@/lib/hifz-engine";
import type {
  ChapterSummary,
  HifzChapterPayload,
  HifzVerseItem,
  HifzWordItem,
  TafsirPayload,
} from "@/lib/hifz-data";

import styles from "./starter-shell.module.css";

interface SafhHifzStudioProps {
  activeChapterId: number;
  onSelectChapter: (chapterId: number) => void;
  reviews: Record<string, VerseReviewRecord>;
  onRateVerse: (verseKey: string, rating: ReviewRating) => void;
  totalDrops: number;
  treesPlanted: number;
  streakDays: number;
  isLoggedIn: boolean;
  onSaveBookmark: (chapterNumber: number, verseNumber: number) => Promise<void>;
  onNotice: (message: string, type?: "success" | "error") => void;
  stylesMap: typeof styles;
}

const fetchJson = async <T,>(url: string): Promise<T> => {
  const res = await fetch(url, { credentials: "include" });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
};

export default function SafhHifzStudio({
  activeChapterId,
  onSelectChapter,
  reviews,
  onRateVerse,
  totalDrops,
  treesPlanted,
  streakDays,
  isLoggedIn,
  onSaveBookmark,
  onNotice,
  stylesMap,
}: SafhHifzStudioProps) {
  // Default to crystal-clear Study View so Quran typography & translation shine immediately
  const [recallLevel, setRecallLevel] = useState<RecallLevel>("visible");
  const [scriptVariant, setScriptVariant] = useState<ScriptVariant>("uthmani");
  const [showTranslation, setShowTranslation] = useState(true);
  const [translationId, setTranslationId] = useState(20);
  const [reciterId, setReciterId] = useState("7");
  const [loopTarget, setLoopTarget] = useState(3);
  const [playbackSpeed, setPlaybackSpeed] = useState(1.0);
  const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});
  const [activeVerseIndex, setActiveVerseIndex] = useState(0);
  const [activeWordPosition, setActiveWordPosition] = useState<number | null>(null);
  const [inspectedWord, setInspectedWord] = useState<{
    verseKey: string;
    word: HifzWordItem;
  } | null>(null);
  const [openTafsirKey, setOpenTafsirKey] = useState<string | null>(null);
  const [tafsirCache, setTafsirCache] = useState<Record<string, TafsirPayload>>({});
  const [tafsirLoadingKey, setTafsirLoadingKey] = useState<string | null>(null);
  const [filterDueOnly, setFilterDueOnly] = useState(false);

  const [rangeStart, setRangeStart] = useState(1);
  const [rangeEnd, setRangeEnd] = useState(7);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentLoopCount, setCurrentLoopCount] = useState(1);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const wbwAudioRef = useRef<HTMLAudioElement | null>(null);

  const { data: chaptersData } = useSWR<{ chapters: ChapterSummary[]; source: string }>(
    "/api/chapters",
    fetchJson,
    { revalidateOnFocus: false },
  );

  const {
    data: hifzData,
    isLoading: isHifzLoading,
    isValidating: isHifzValidating,
  } = useSWR<HifzChapterPayload>(
    `/api/hifz/${activeChapterId}?reciter=${encodeURIComponent(
      reciterId,
    )}&translation=${translationId}`,
    fetchJson,
    { keepPreviousData: true, revalidateOnFocus: false },
  );

  const verses = useMemo(() => hifzData?.verses ?? [], [hifzData?.verses]);
  const chapters = useMemo(() => chaptersData?.chapters ?? [], [chaptersData?.chapters]);

  const dueVerseCount = useMemo(
    () => verses.filter((v) => isVerseDueForReview(reviews[v.verseKey])).length,
    [verses, reviews],
  );

  const displayedVerses = useMemo(() => {
    if (!filterDueOnly || dueVerseCount === 0) return verses;
    return verses.filter((v) => isVerseDueForReview(reviews[v.verseKey]));
  }, [verses, filterDueOnly, dueVerseCount, reviews]);

  useEffect(() => {
    setRevealedKeys({});
    setActiveVerseIndex(0);
    setActiveWordPosition(null);
    setInspectedWord(null);
    setOpenTafsirKey(null);
    setFilterDueOnly(false);
    setRangeStart(1);
    setRangeEnd(Math.min(7, verses.length || 7));
    setIsPlaying(false);
    setCurrentLoopCount(1);
    if (audioRef.current) {
      audioRef.current.pause();
    }
  }, [activeChapterId, verses.length]);

  const activeVerse: HifzVerseItem | undefined = verses[activeVerseIndex] ?? verses[0];

  const masteredInChapter = useMemo(
    () => verses.filter((v) => (reviews[v.verseKey]?.masteryPercent ?? 0) >= 80).length,
    [verses, reviews],
  );

  const chapterMasteryPercent = verses.length
    ? Math.round((masteredInChapter / verses.length) * 100)
    : 0;

  const playVerseAtIndex = (idx: number, resetLoop = true) => {
    const clamped = Math.max(0, Math.min(verses.length - 1, idx));
    const verse = verses[clamped];
    if (!verse?.audioUrl || !audioRef.current) {
      onNotice("Audio track unavailable for this ayah.", "error");
      return;
    }

    setActiveVerseIndex(clamped);
    setActiveWordPosition(null);
    if (resetLoop) {
      setCurrentLoopCount(1);
    }
    const audio = audioRef.current;
    if (audio.src !== verse.audioUrl) {
      audio.src = verse.audioUrl;
    }
    audio.playbackRate = playbackSpeed;
    audio
      .play()
      .then(() => setIsPlaying(true))
      .catch((err) => {
        setIsPlaying(false);
        onNotice(
          `Audio playback blocked or unavailable (${(err as Error).message || "tap Play again"}).`,
          "error",
        );
      });
  };

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed]);

  const handleTimeUpdate = () => {
    if (!audioRef.current || !activeVerse?.segments?.length) return;
    const ms = audioRef.current.currentTime * 1000;
    const seg = activeVerse.segments.find(([, start, end]) => ms >= start && ms <= end);
    setActiveWordPosition(seg ? seg[0] : null);
  };

  const handleAudioEnded = () => {
    setActiveWordPosition(null);
    if (currentLoopCount < loopTarget) {
      setCurrentLoopCount((prev) => prev + 1);
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
        audioRef.current.play().catch(() => setIsPlaying(false));
      }
      return;
    }

    const currentNumber = activeVerse?.verseNumber ?? 1;
    const minNumber = Math.min(rangeStart, rangeEnd);
    const maxNumber = Math.max(rangeStart, rangeEnd);

    if (currentNumber < maxNumber && activeVerseIndex + 1 < verses.length) {
      playVerseAtIndex(activeVerseIndex + 1, true);
    } else if (verses.length > 0) {
      const startIndex = Math.max(
        0,
        verses.findIndex((v) => v.verseNumber >= minNumber),
      );
      playVerseAtIndex(startIndex, true);
    } else {
      setIsPlaying(false);
    }
  };

  const togglePlayActive = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
      return;
    }
    playVerseAtIndex(activeVerseIndex, false);
  };

  const handleWordClick = (verseKey: string, word: HifzWordItem, e: React.MouseEvent) => {
    e.stopPropagation();
    setInspectedWord({ verseKey, word });
    if (word.audioUrl && wbwAudioRef.current) {
      wbwAudioRef.current.src = word.audioUrl;
      wbwAudioRef.current.play().catch(() => {
        // Optional silent ignore for single word tap
      });
    }
  };

  const toggleTafsir = async (verseKey: string) => {
    if (openTafsirKey === verseKey) {
      setOpenTafsirKey(null);
      return;
    }
    setOpenTafsirKey(verseKey);
    if (tafsirCache[verseKey]) return;

    setTafsirLoadingKey(verseKey);
    try {
      const payload = await fetchJson<TafsirPayload>(
        `/api/tafsir/${encodeURIComponent(verseKey)}`,
      );
      setTafsirCache((prev) => ({ ...prev, [verseKey]: payload }));
    } catch {
      onNotice(`Could not load Tafsir for ${verseKey}.`, "error");
    } finally {
      setTafsirLoadingKey(null);
    }
  };

  const toggleRevealVerse = (verseKey: string) => {
    setRevealedKeys((prev) => ({
      ...prev,
      [verseKey]: !prev[verseKey],
    }));
  };

  const revealAll = () => {
    const next: Record<string, boolean> = {};
    verses.forEach((v) => {
      next[v.verseKey] = true;
    });
    setRevealedKeys(next);
  };

  const sourceBadgeText = isHifzLoading || isHifzValidating
    ? "Syncing with Quran Foundation..."
    : hifzData?.source === "quran-foundation-live"
      ? "Live Quran Foundation API"
      : "Demo Offline Pack";

  return (
    <div className={stylesMap.studioStack}>
      <audio
        ref={audioRef}
        onTimeUpdate={handleTimeUpdate}
        onEnded={handleAudioEnded}
        onPause={() => setIsPlaying(false)}
        onPlay={() => setIsPlaying(true)}
      />
      <audio ref={wbwAudioRef} />

      {/* Flagship Hero Summary */}
      <section className={stylesMap.heroCard}>
        <div className={stylesMap.heroTopGrid}>
          <div className={stylesMap.heroTitleCol}>
            <span className={stylesMap.eyebrowPill}>
              <Sparkles size={13} /> Active-Recall Hifz Sanctuary · Powered by Quran Foundation
            </span>
            <h1 className={stylesMap.heroTitle}>
              {hifzData?.chapter.nameSimple ?? "Al-Mulk"}{" "}
              <span className={`arabic-script ${stylesMap.heroArabicTitle}`}>
                {hifzData?.chapter.nameArabic ?? "الملك"}
              </span>
            </h1>
            <p className={stylesMap.heroSubtitle}>
              {hifzData?.chapter.translatedName ?? "The Sovereignty"} ·{" "}
              {verses.length || hifzData?.chapter.versesCount || 30} ayahs ·{" "}
              <strong style={{ color: "var(--accent-emerald)" }}>{sourceBadgeText}</strong>
            </p>
            {hifzData?.sourceNotice ? (
              <p className={stylesMap.microNotice}>{hifzData.sourceNotice}</p>
            ) : null}
          </div>

          <div className={stylesMap.heroMetricGrid}>
            <div className={stylesMap.metricTile}>
              <span className={stylesMap.metricLabel}>SURAH MASTERY</span>
              <strong className={stylesMap.metricValue}>{chapterMasteryPercent}%</strong>
              <small>
                {masteredInChapter}/{verses.length || 30} mastered
              </small>
            </div>
            <div className={stylesMap.metricTile}>
              <span className={stylesMap.metricLabel}>JANNAH OASIS</span>
              <strong className={stylesMap.metricValue}>{treesPlanted} Trees</strong>
              <small>{totalDrops % 10}/10 drops to next</small>
            </div>
            <div className={stylesMap.metricTile}>
              <span className={stylesMap.metricLabel}>STREAK & DUE</span>
              <strong className={stylesMap.metricValue}>
                <Flame
                  size={16}
                  style={{ verticalAlign: "text-bottom", color: "var(--accent-gold)" }}
                />{" "}
                {streakDays}d
              </strong>
              <small>{dueVerseCount} due to review</small>
            </div>
          </div>
        </div>

        {/* Preset Surahs + 114 Surah Selector */}
        <div className={stylesMap.presetRow}>
          {RAMADAN_HIFZ_PRESETS.map((preset) => (
            <button
              key={preset.chapterId}
              type="button"
              onClick={() => onSelectChapter(preset.chapterId)}
              className={`${stylesMap.presetChip} ${
                activeChapterId === preset.chapterId ? stylesMap.presetChipActive : ""
              }`}
            >
              <span>
                {preset.chapterId}. {preset.title}
              </span>
              <small>{preset.tag}</small>
            </button>
          ))}

          <select
            aria-label="Choose any of 114 Surahs"
            className={stylesMap.selectControl}
            value={activeChapterId}
            onChange={(e) => onSelectChapter(Number(e.target.value))}
          >
            {chapters.map((ch) => (
              <option key={ch.id} value={ch.id}>
                {ch.id}. {ch.nameSimple} ({ch.versesCount}v)
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Studio Control Bar: Recall Depth + Translation/Script + Audio Loop */}
      <section className={stylesMap.controlDeck}>
        <div className={stylesMap.controlSplitRow}>
          <div className={stylesMap.controlGroup}>
            <span className={stylesMap.controlLabel}>MEMORIZATION MODE</span>
            <div className={stylesMap.segmentedRow}>
              {(
                [
                  ["visible", "Study (Full)"],
                  ["first-words", "First Words"],
                  ["blur", "Masked Recall"],
                  ["blindfold", "Blindfold Exam"],
                ] as Array<[RecallLevel, string]>
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setRecallLevel(key);
                    setRevealedKeys({});
                  }}
                  className={`${stylesMap.segBtn} ${
                    recallLevel === key ? stylesMap.segBtnActive : ""
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className={stylesMap.controlGroup}>
            <span className={stylesMap.controlLabel}>SCRIPT & TRANSLATION</span>
            <div className={stylesMap.segmentedRow}>
              <button
                type="button"
                onClick={() => setScriptVariant("uthmani")}
                className={`${stylesMap.segBtn} ${
                  scriptVariant === "uthmani" ? stylesMap.segBtnActive : ""
                }`}
              >
                Uthmani
              </button>
              <button
                type="button"
                onClick={() => setScriptVariant("indopak")}
                className={`${stylesMap.segBtn} ${
                  scriptVariant === "indopak" ? stylesMap.segBtnActive : ""
                }`}
              >
                Simple Script
              </button>
              <button
                type="button"
                onClick={() => setShowTranslation((prev) => !prev)}
                className={`${stylesMap.segBtn} ${showTranslation ? stylesMap.segBtnActive : ""}`}
              >
                {showTranslation ? <Eye size={14} /> : <EyeOff size={14} />} Translation
              </button>
              <select
                aria-label="Choose translation"
                className={stylesMap.selectControl}
                value={translationId}
                onChange={(e) => setTranslationId(Number(e.target.value))}
              >
                {TRANSLATION_OPTIONS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              {recallLevel !== "visible" ? (
                <>
                  <button type="button" onClick={revealAll} className={stylesMap.segBtn}>
                    Reveal All
                  </button>
                  <button
                    type="button"
                    onClick={() => setRevealedKeys({})}
                    className={stylesMap.segBtn}
                  >
                    <RotateCcw size={14} /> Hide Again
                  </button>
                </>
              ) : null}
            </div>
          </div>
        </div>

        <div className={stylesMap.controlGroupWide}>
          <div className={stylesMap.audioHeaderRow}>
            <span className={stylesMap.controlLabel}>
              QARI HIFZ AUDIO LOOP · {activeVerse?.verseKey ?? `${activeChapterId}:1`} (Loop{" "}
              {currentLoopCount}/{loopTarget}) {isPlaying ? "· Playing Live" : ""}
            </span>
            {dueVerseCount > 0 ? (
              <button
                type="button"
                onClick={() => setFilterDueOnly((prev) => !prev)}
                className={`${stylesMap.tinyPill} ${
                  filterDueOnly ? stylesMap.tinyPillActive : ""
                }`}
              >
                <Clock size={12} style={{ verticalAlign: "middle", marginRight: 4 }} />
                {filterDueOnly ? "Showing Due Only" : `Review ${dueVerseCount} Due`}
              </button>
            ) : null}
          </div>

          <div className={stylesMap.audioToolbar}>
            <button
              type="button"
              onClick={togglePlayActive}
              className={stylesMap.primaryCta}
            >
              {isPlaying ? <Pause size={16} /> : <Play size={16} />}
              {isPlaying ? "Pause" : "Play & Loop"}
            </button>

            <select
              aria-label="Select Qari reciter"
              className={stylesMap.selectControl}
              value={reciterId}
              onChange={(e) => setReciterId(e.target.value)}
            >
              {RECITER_OPTIONS.map((reciter) => (
                <option key={reciter.id} value={reciter.id}>
                  {reciter.name}
                </option>
              ))}
            </select>

            <div className={stylesMap.inlineBadgeGroup}>
              <Repeat size={14} />
              {[1, 3, 5, 10].map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => setLoopTarget(count)}
                  className={`${stylesMap.tinyPill} ${
                    loopTarget === count ? stylesMap.tinyPillActive : ""
                  }`}
                >
                  {count}×
                </button>
              ))}
            </div>

            <div className={stylesMap.inlineBadgeGroup}>
              <Volume2 size={14} />
              {[0.75, 1.0, 1.25].map((speed) => (
                <button
                  key={speed}
                  type="button"
                  onClick={() => setPlaybackSpeed(speed)}
                  className={`${stylesMap.tinyPill} ${
                    playbackSpeed === speed ? stylesMap.tinyPillActive : ""
                  }`}
                >
                  {speed}×
                </button>
              ))}
            </div>

            <div className={stylesMap.inlineBadgeGroup}>
              <span>Range</span>
              <input
                aria-label="Range start ayah"
                className={stylesMap.rangeInput}
                type="number"
                min={1}
                max={Math.max(1, verses.length)}
                value={rangeStart}
                onChange={(e) => setRangeStart(Math.max(1, Number(e.target.value) || 1))}
              />
              <span>–</span>
              <input
                aria-label="Range end ayah"
                className={stylesMap.rangeInput}
                type="number"
                min={1}
                max={Math.max(1, verses.length)}
                value={rangeEnd}
                onChange={(e) =>
                  setRangeEnd(Math.max(1, Number(e.target.value) || verses.length || 1))
                }
              />
            </div>
          </div>
        </div>
      </section>

      {/* Active Verse Cards */}
      <section className={stylesMap.verseList}>
        {isHifzLoading && verses.length === 0 ? (
          <div className={stylesMap.emptyCard}>Syncing Surah with Quran Foundation...</div>
        ) : (
          displayedVerses.map((verse) => {
            const actualIndex = verses.findIndex((v) => v.verseKey === verse.verseKey);
            const arabicRaw =
              scriptVariant === "indopak" ? verse.textIndopak : verse.textUthmani;
            const revealed = Boolean(revealedKeys[verse.verseKey]);
            const masked = maskArabicForRecall(arabicRaw, recallLevel, revealed);
            const review = reviews[verse.verseKey];
            const isCurrent = actualIndex === activeVerseIndex;
            const showWbwWords =
              (recallLevel === "visible" || revealed) && verse.words && verse.words.length > 0;
            const tafsir = tafsirCache[verse.verseKey];
            const isTafsirOpen = openTafsirKey === verse.verseKey;

            return (
              <article
                key={verse.verseKey}
                className={`${stylesMap.ayahCard} ${
                  isCurrent ? stylesMap.ayahCardActive : ""
                }`}
              >
                <div className={stylesMap.ayahCardHeader}>
                  <div className={stylesMap.ayahBadges}>
                    <span className={stylesMap.verseKeyBadge}>{verse.verseKey}</span>
                    {verse.juzNumber ? (
                      <span className={stylesMap.metaTag}>Juz {verse.juzNumber}</span>
                    ) : null}
                    {verse.pageNumber ? (
                      <span className={stylesMap.metaTag}>Page {verse.pageNumber}</span>
                    ) : null}
                    {review ? (
                      <span className={stylesMap.masteryBadge}>
                        <CheckCircle2 size={13} /> {review.masteryPercent}% · Next{" "}
                        {review.intervalDays}d
                      </span>
                    ) : null}
                  </div>

                  <div className={stylesMap.ayahTopActions}>
                    <button
                      type="button"
                      className={stylesMap.iconBtn}
                      onClick={() => playVerseAtIndex(actualIndex, true)}
                      title="Play & loop this ayah"
                    >
                      <Play size={14} /> Listen
                    </button>
                    <button
                      type="button"
                      className={`${stylesMap.iconBtn} ${
                        isTafsirOpen ? stylesMap.iconBtnActive : ""
                      }`}
                      onClick={() => void toggleTafsir(verse.verseKey)}
                    >
                      <BookOpenText size={14} /> Tafsir
                    </button>
                    {recallLevel !== "visible" ? (
                      <button
                        type="button"
                        className={stylesMap.iconBtn}
                        onClick={() => toggleRevealVerse(verse.verseKey)}
                      >
                        {revealed ? <EyeOff size={14} /> : <Eye size={14} />}
                        {revealed ? "Hide" : "Reveal"}
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className={stylesMap.iconBtn}
                      onClick={() => onSaveBookmark(activeChapterId, verse.verseNumber)}
                      title={
                        isLoggedIn
                          ? "Bookmark in Quran Foundation"
                          : "Save bookmark locally"
                      }
                    >
                      <Bookmark size={14} /> Save
                    </button>
                  </div>
                </div>

                {/* Arabic Quran Stage: Interactive Words when visible, Crisp Mask Pills when recalling */}
                <div
                  className={stylesMap.arabicStage}
                  onClick={() => {
                    if (recallLevel !== "visible") {
                      toggleRevealVerse(verse.verseKey);
                    }
                  }}
                  role={recallLevel !== "visible" ? "button" : undefined}
                  tabIndex={recallLevel !== "visible" ? 0 : undefined}
                  onKeyDown={(e) => {
                    if (recallLevel !== "visible" && (e.key === "Enter" || e.key === " ")) {
                      e.preventDefault();
                      toggleRevealVerse(verse.verseKey);
                    }
                  }}
                >
                  {showWbwWords ? (
                    <div className={stylesMap.wordFlowRtl}>
                      {verse.words.map((word) => {
                        const isWordHighlighted =
                          isCurrent && isPlaying && activeWordPosition === word.position;
                        const isInspected =
                          inspectedWord?.verseKey === verse.verseKey &&
                          inspectedWord.word.position === word.position;
                        return (
                          <button
                            key={word.position}
                            type="button"
                            onClick={(e) => handleWordClick(verse.verseKey, word, e)}
                            className={`arabic-script ${stylesMap.wordToken} ${
                              isWordHighlighted ? stylesMap.wordTokenActive : ""
                            } ${isInspected ? stylesMap.wordTokenSelected : ""}`}
                            title={
                              word.translation
                                ? `${word.transliteration} — ${word.translation} (Tap to hear)`
                                : "Tap to hear word"
                            }
                          >
                            {scriptVariant === "indopak"
                              ? word.textIndopak
                              : word.textUthmani}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className={stylesMap.maskedVerseLayout}>
                      <p className={`arabic-script ${stylesMap.arabicVerseText}`}>
                        {masked.visiblePrefix ? <span>{masked.visiblePrefix} </span> : null}
                      </p>
                      {masked.isHidden ? (
                        <div className={stylesMap.cleanMaskPlaceholder}>
                          <span>
                            {recallLevel === "first-words"
                              ? "Recite the rest of this ayah from memory..."
                              : recallLevel === "blur"
                                ? "Ayah hidden for recall test..."
                                : "Blindfold Exam — recite aloud"}
                          </span>
                          <strong>Tap to reveal & verify</strong>
                        </div>
                      ) : null}
                    </div>
                  )}
                </div>

                {/* Word-by-Word Pronunciation Tooltip Bar when a word is tapped */}
                {inspectedWord?.verseKey === verse.verseKey ? (
                  <div className={stylesMap.wbwBar}>
                    <span className={`arabic-script ${stylesMap.wbwArabic}`}>
                      {inspectedWord.word.textUthmani}
                    </span>
                    <div>
                      <strong>{inspectedWord.word.translation || "Word insight"}</strong>
                      {inspectedWord.word.transliteration ? (
                        <span className={stylesMap.wbwTranslit}>
                          {" "}
                          · <em>{inspectedWord.word.transliteration}</em>
                        </span>
                      ) : null}
                    </div>
                    <small className={stylesMap.muted}>Tap any word to hear pronunciation</small>
                  </div>
                ) : null}

                {showTranslation ? (
                  <p className={stylesMap.translationText}>
                    {verse.translationText ||
                      "Loading translation from Quran Foundation..."}
                  </p>
                ) : null}

                {/* Expandable Tafsir Drawer */}
                {isTafsirOpen ? (
                  <div className={stylesMap.tafsirDrawer}>
                    <div className={stylesMap.tafsirHeader}>
                      <strong>
                        <BookOpenText size={14} style={{ verticalAlign: "middle", marginRight: 6 }} />
                        {tafsir?.tafsirName ?? "Tafsir Ibn Kathir"}
                      </strong>
                      <button
                        type="button"
                        onClick={() => setOpenTafsirKey(null)}
                        className={stylesMap.tinyPill}
                      >
                        Close
                      </button>
                    </div>
                    {tafsirLoadingKey === verse.verseKey ? (
                      <p className={stylesMap.muted}>Loading authentic Tafsir...</p>
                    ) : (
                      (tafsir?.paragraphs ?? []).map((p, pIdx) => (
                        <p key={pIdx} className={stylesMap.tafsirParagraph}>
                          {p}
                        </p>
                      ))
                    )}
                  </div>
                ) : null}

                {/* Mutashabihat Warning */}
                {verse.mutashabihat ? (
                  <div className={stylesMap.mutashabihatBox}>
                    <div className={stylesMap.mutashabihatTitle}>
                      <AlertTriangle size={14} />
                      <span>
                        Mutashabihat Guard (cf. {verse.mutashabihat.similarVerseKey}):
                      </span>
                    </div>
                    <p>{verse.mutashabihat.note}</p>
                    <p className={`arabic-script ${stylesMap.mutashabihatArabic}`}>
                      {verse.mutashabihat.focusDifference}
                    </p>
                  </div>
                ) : null}

                {/* SM-2 Honest Recall Grading */}
                <div className={stylesMap.gradeDock}>
                  <span className={stylesMap.gradePrompt}>Rate your recall:</span>
                  <div className={stylesMap.gradeButtons}>
                    <button
                      type="button"
                      onClick={() => onRateVerse(verse.verseKey, "again")}
                      className={`${stylesMap.gradeBtn} ${stylesMap.gradeAgain}`}
                    >
                      Again (Re-queue)
                    </button>
                    <button
                      type="button"
                      onClick={() => onRateVerse(verse.verseKey, "hard")}
                      className={`${stylesMap.gradeBtn} ${stylesMap.gradeHard}`}
                    >
                      Hard (+1 Drop)
                    </button>
                    <button
                      type="button"
                      onClick={() => onRateVerse(verse.verseKey, "good")}
                      className={`${stylesMap.gradeBtn} ${stylesMap.gradeGood}`}
                    >
                      Good (+1 Drop)
                    </button>
                    <button
                      type="button"
                      onClick={() => onRateVerse(verse.verseKey, "mastered")}
                      className={`${stylesMap.gradeBtn} ${stylesMap.gradeMastered}`}
                    >
                      Mastered (+2 Drops)
                    </button>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}

"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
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
  maskArabicForRecall,
  RAMADAN_HIFZ_PRESETS,
  RECITER_OPTIONS,
  type RecallLevel,
  type ReviewRating,
  type ScriptVariant,
  type VerseReviewRecord,
} from "@/lib/hifz-engine";
import type { ChapterSummary, HifzChapterPayload, HifzVerseItem } from "@/lib/hifz-data";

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
  const [recallLevel, setRecallLevel] = useState<RecallLevel>("first-words");
  const [scriptVariant, setScriptVariant] = useState<ScriptVariant>("uthmani");
  const [showTranslation, setShowTranslation] = useState(true);
  const [reciterId, setReciterId] = useState("7");
  const [loopTarget, setLoopTarget] = useState(3);
  const [playbackSpeed, setPlaybackSpeed] = useState(1.0);
  const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});
  const [activeVerseIndex, setActiveVerseIndex] = useState(0);
  const [rangeStart, setRangeStart] = useState(1);
  const [rangeEnd, setRangeEnd] = useState(7);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentLoopCount, setCurrentLoopCount] = useState(1);

  const audioRef = useRef<HTMLAudioElement | null>(null);

  const { data: chaptersData } = useSWR<{ chapters: ChapterSummary[]; source: string }>(
    "/api/chapters",
    fetchJson,
    { revalidateOnFocus: false },
  );

  const {
    data: hifzData,
    isLoading: isHifzLoading,
  } = useSWR<HifzChapterPayload>(
    `/api/hifz/${activeChapterId}?reciter=${encodeURIComponent(reciterId)}`,
    fetchJson,
    { keepPreviousData: true, revalidateOnFocus: false },
  );

  const verses = useMemo(() => hifzData?.verses ?? [], [hifzData?.verses]);
  const chapters = useMemo(() => chaptersData?.chapters ?? [], [chaptersData?.chapters]);

  useEffect(() => {
    setRevealedKeys({});
    setActiveVerseIndex(0);
    setRangeStart(1);
    setRangeEnd(Math.min(7, verses.length || 7));
    setIsPlaying(false);
    setCurrentLoopCount(1);
    if (audioRef.current) {
      audioRef.current.pause();
    }
  }, [activeChapterId, verses.length]);

  const activeVerse: HifzVerseItem | undefined = verses[activeVerseIndex] ?? verses[0];

  const masteredInChapter = useMemo(() => {
    return verses.filter((v) => (reviews[v.verseKey]?.masteryPercent ?? 0) >= 80).length;
  }, [verses, reviews]);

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
      .catch(() => setIsPlaying(false));
  };

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed]);

  const handleAudioEnded = () => {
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
    if (!audioRef.current) {
      return;
    }
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
      return;
    }
    playVerseAtIndex(activeVerseIndex, false);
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

  return (
    <div className={stylesMap.studioStack}>
      <audio
        ref={audioRef}
        onEnded={handleAudioEnded}
        onPause={() => setIsPlaying(false)}
        onPlay={() => setIsPlaying(true)}
      />

      {/* Flagship Hero Summary */}
      <section className={stylesMap.heroCard}>
        <div className={stylesMap.heroTopRow}>
          <div>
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
              <strong style={{ color: "var(--accent-emerald)" }}>
                {hifzData?.source === "quran-foundation-live"
                  ? "Live Quran Foundation API"
                  : "Demo Offline Pack"}
              </strong>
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
                {masteredInChapter}/{verses.length} mastered
              </small>
            </div>
            <div className={stylesMap.metricTile}>
              <span className={stylesMap.metricLabel}>JANNAH OASIS</span>
              <strong className={stylesMap.metricValue}>{treesPlanted} Trees</strong>
              <small>{totalDrops % 10}/10 drops to next</small>
            </div>
            <div className={stylesMap.metricTile}>
              <span className={stylesMap.metricLabel}>CONSISTENCY</span>
              <strong className={stylesMap.metricValue}>
                <Flame size={16} style={{ verticalAlign: "text-bottom", color: "var(--accent-gold)" }} />{" "}
                {streakDays}d
              </strong>
              <small>SM-2 active recall</small>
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

      {/* Studio Control Bar: Recall Depth + Audio Loop + Script */}
      <section className={stylesMap.controlDeck}>
        <div className={stylesMap.controlGroup}>
          <span className={stylesMap.controlLabel}>BLINDFOLD RECALL DEPTH</span>
          <div className={stylesMap.segmentedRow}>
            {(
              [
                ["visible", "Visible"],
                ["first-words", "First Words"],
                ["blur", "Recall Blur"],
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
              IndoPak / Simple
            </button>
            <button
              type="button"
              onClick={() => setShowTranslation((prev) => !prev)}
              className={`${stylesMap.segBtn} ${showTranslation ? stylesMap.segBtnActive : ""}`}
            >
              {showTranslation ? <Eye size={14} /> : <EyeOff size={14} />} Meaning
            </button>
            <button
              type="button"
              onClick={revealAll}
              className={stylesMap.segBtn}
              title="Temporarily peek all ayahs"
            >
              Peek All
            </button>
            <button
              type="button"
              onClick={() => setRevealedKeys({})}
              className={stylesMap.segBtn}
              title="Re-mask all ayahs"
            >
              <RotateCcw size={14} /> Re-mask
            </button>
          </div>
        </div>

        <div className={stylesMap.controlGroupWide}>
          <span className={stylesMap.controlLabel}>
            QARI HIFZ AUDIO LOOP · {activeVerse?.verseKey ?? `${activeChapterId}:1`} (Loop{" "}
            {currentLoopCount}/{loopTarget})
          </span>
          <div className={stylesMap.audioToolbar}>
            <button
              type="button"
              onClick={togglePlayActive}
              className={stylesMap.primaryCta}
            >
              {isPlaying ? <Pause size={16} /> : <Play size={16} />}
              {isPlaying ? "Pause Recitation" : "Play & Loop"}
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
              <span>Range:</span>
              <input
                aria-label="Range start ayah"
                className={stylesMap.rangeInput}
                type="number"
                min={1}
                max={Math.max(1, verses.length)}
                value={rangeStart}
                onChange={(e) => setRangeStart(Math.max(1, Number(e.target.value) || 1))}
              />
              <span>→</span>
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
          <div className={stylesMap.emptyCard}>Loading Surah ayahs from Quran Foundation...</div>
        ) : (
          verses.map((verse, idx) => {
            const arabicRaw =
              scriptVariant === "indopak" ? verse.textIndopak : verse.textUthmani;
            const revealed = Boolean(revealedKeys[verse.verseKey]);
            const masked = maskArabicForRecall(arabicRaw, recallLevel, revealed);
            const review = reviews[verse.verseKey];
            const isCurrent = idx === activeVerseIndex;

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
                      onClick={() => playVerseAtIndex(idx, true)}
                      title="Play & loop this ayah"
                    >
                      <Play size={14} /> Listen
                    </button>
                    {recallLevel !== "visible" ? (
                      <button
                        type="button"
                        className={stylesMap.iconBtn}
                        onClick={() => toggleRevealVerse(verse.verseKey)}
                      >
                        {revealed ? <EyeOff size={14} /> : <Eye size={14} />}
                        {revealed ? "Hide" : "Tap to Peek"}
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className={stylesMap.iconBtn}
                      onClick={() =>
                        onSaveBookmark(activeChapterId, verse.verseNumber)
                      }
                      title={
                        isLoggedIn
                          ? "Bookmark in Quran Foundation"
                          : "Save bookmark locally (or sign in with Quran ID to sync)"
                      }
                    >
                      <Bookmark size={14} /> Save
                    </button>
                  </div>
                </div>

                {/* Arabic Quran Text Canvas with Recall Veil */}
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
                  <p className={`arabic-script ${stylesMap.arabicVerseText}`}>
                    {masked.visiblePrefix ? (
                      <span>{masked.visiblePrefix} </span>
                    ) : null}
                    {masked.isHidden ? (
                      <span
                        className={
                          recallLevel === "blindfold"
                            ? stylesMap.blindfoldText
                            : stylesMap.blurredText
                        }
                      >
                        {masked.maskedRemainder}
                      </span>
                    ) : null}
                  </p>
                  {masked.isHidden ? (
                    <span className={stylesMap.peekHint}>
                      Tap ayah to reveal & check your recall
                    </span>
                  ) : null}
                </div>

                {showTranslation && verse.translationText ? (
                  <p className={stylesMap.translationText}>{verse.translationText}</p>
                ) : null}

                {/* Mutashabihat (Similar Verse Trap Warning) */}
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

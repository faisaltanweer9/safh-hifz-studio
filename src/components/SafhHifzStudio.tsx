"use client";

import Link from "next/link";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  BarChart3,
  Bookmark,
  BookOpenText,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  Layers,
  LayoutList,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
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
  totalDrops?: number;
  treesPlanted?: number;
  streakDays?: number;
  directedJuzNumber?: number | null;
  isLoggedIn: boolean;
  onSaveBookmark: (chapterNumber: number, verseNumber: number) => Promise<void>;
  onNotice: (message: string, type?: "success" | "error") => void;
  stylesMap: typeof styles;
}

const ARABIC_DIGITS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];

const toArabicIndic = (num: number): string =>
  String(num)
    .split("")
    .map((ch) => ARABIC_DIGITS[Number(ch)] ?? ch)
    .join("");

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
  isLoggedIn,
  onSaveBookmark,
  onNotice,
  stylesMap,
}: SafhHifzStudioProps) {
  const [recallLevel, setRecallLevel] = useState<RecallLevel>("visible");
  const [viewMode, setViewMode] = useState<"list" | "focus">("focus");
  const [showWbwGloss, setShowWbwGloss] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [scriptVariant, setScriptVariant] = useState<ScriptVariant>("uthmani");
  const [showTranslation, setShowTranslation] = useState(true);
  const [showMutashabihat, setShowMutashabihat] = useState(true);
  const [arabicFontRem, setArabicFontRem] = useState(2.15);
  const [translationFontRem, setTranslationFontRem] = useState(0.98);
  const [lastStudied, setLastStudied] = useState<{
    chapterId: number;
    nameSimple: string;
    verseNumber: number;
  } | null>(null);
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
  const [lastRated, setLastRated] = useState<Record<string, ReviewRating>>({});

  const [rangeStart, setRangeStart] = useState(1);
  const [rangeEnd, setRangeEnd] = useState(7);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentLoopCount, setCurrentLoopCount] = useState(1);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const wbwAudioRef = useRef<HTMLAudioElement | null>(null);
  const pendingResumeVerseRef = useRef<number | null>(null);
  const prefsLoadedRef = useRef(false);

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

  const filteredVerses = useMemo(() => {
    if (!filterDueOnly || dueVerseCount === 0) return verses;
    return verses.filter((v) => isVerseDueForReview(reviews[v.verseKey]));
  }, [verses, filterDueOnly, dueVerseCount, reviews]);

  useEffect(() => {
    try {
      const savedPrefs = localStorage.getItem("safh_studio_prefs_v1");
      if (savedPrefs) {
        const parsed = JSON.parse(savedPrefs) as {
          scriptVariant?: ScriptVariant;
          showTranslation?: boolean;
          showWbwGloss?: boolean;
          showMutashabihat?: boolean;
          arabicFontRem?: number;
          translationFontRem?: number;
        };
        if (parsed.scriptVariant === "indopak" || parsed.scriptVariant === "uthmani") {
          setScriptVariant(parsed.scriptVariant);
        }
        if (typeof parsed.showTranslation === "boolean") {
          setShowTranslation(parsed.showTranslation);
        }
        if (typeof parsed.showWbwGloss === "boolean") {
          setShowWbwGloss(parsed.showWbwGloss);
        }
        if (typeof parsed.showMutashabihat === "boolean") {
          setShowMutashabihat(parsed.showMutashabihat);
        }
        if (typeof parsed.arabicFontRem === "number" && parsed.arabicFontRem >= 1.5 && parsed.arabicFontRem <= 3) {
          setArabicFontRem(parsed.arabicFontRem);
        }
        if (typeof parsed.translationFontRem === "number" && parsed.translationFontRem >= 0.8 && parsed.translationFontRem <= 1.5) {
          setTranslationFontRem(parsed.translationFontRem);
        }
      }
      const savedLast = localStorage.getItem("safh_last_studied_v1");
      if (savedLast) {
        const parsedLast = JSON.parse(savedLast) as {
          chapterId?: number;
          nameSimple?: string;
          verseNumber?: number;
        };
        if (parsedLast.chapterId && parsedLast.nameSimple && parsedLast.verseNumber) {
          setLastStudied({
            chapterId: parsedLast.chapterId,
            nameSimple: parsedLast.nameSimple,
            verseNumber: parsedLast.verseNumber,
          });
        }
      }
    } catch {
      // Ignore storage errors
    } finally {
      prefsLoadedRef.current = true;
    }
  }, []);

  useEffect(() => {
    if (!prefsLoadedRef.current) return;
    try {
      localStorage.setItem(
        "safh_studio_prefs_v1",
        JSON.stringify({
          scriptVariant,
          showTranslation,
          showWbwGloss,
          showMutashabihat,
          arabicFontRem,
          translationFontRem,
        }),
      );
    } catch {
      // Ignore storage errors
    }
  }, [
    scriptVariant,
    showTranslation,
    showWbwGloss,
    showMutashabihat,
    arabicFontRem,
    translationFontRem,
  ]);

  useEffect(() => {
    setRevealedKeys({});
    const targetVerseNum = pendingResumeVerseRef.current;
    if (targetVerseNum && verses.length > 0) {
      const idx = Math.max(0, Math.min(verses.length - 1, targetVerseNum - 1));
      setActiveVerseIndex(idx);
      pendingResumeVerseRef.current = null;
    } else {
      setActiveVerseIndex(0);
    }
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

  useEffect(() => {
    if (!prefsLoadedRef.current || !activeVerse || !hifzData?.chapter?.nameSimple) return;
    if (activeVerseIndex === 0 && activeChapterId === 67 && !lastStudied) return;
    const entry = {
      chapterId: activeChapterId,
      nameSimple: hifzData.chapter.nameSimple,
      verseNumber: activeVerse.verseNumber,
    };
    setLastStudied(entry);
    try {
      localStorage.setItem("safh_last_studied_v1", JSON.stringify(entry));
    } catch {
      // Ignore storage errors
    }
  }, [activeChapterId, activeVerse, activeVerseIndex, hifzData?.chapter?.nameSimple, lastStudied]);

  const displayedVerses = useMemo(() => {
    if (viewMode === "focus") {
      return activeVerse ? [activeVerse] : [];
    }
    return filteredVerses;
  }, [viewMode, activeVerse, filteredVerses]);

  const masteredInChapter = useMemo(
    () => verses.filter((v) => (reviews[v.verseKey]?.masteryPercent ?? 0) >= 80).length,
    [verses, reviews],
  );

  const chapterMasteryPercent = verses.length
    ? Math.round((masteredInChapter / verses.length) * 100)
    : 0;

  const activeReciterShort = useMemo(() => {
    const found = RECITER_OPTIONS.find((r) => r.id === reciterId);
    if (!found) return "Alafasy";
    return found.name.split(" ").slice(-1)[0] || found.name;
  }, [reciterId]);

  const playVerseAtIndex = useCallback(
    (idx: number, resetLoop = true) => {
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
    },
    [verses, playbackSpeed, onNotice],
  );

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed]);

  const togglePlayActive = useCallback(() => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
      return;
    }
    playVerseAtIndex(activeVerseIndex, false);
  }, [isPlaying, playVerseAtIndex, activeVerseIndex]);

  const toggleRevealVerse = useCallback((verseKey: string) => {
    setRevealedKeys((prev) => ({
      ...prev,
      [verseKey]: !prev[verseKey],
    }));
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (event.code === "Space" && verses.length > 0) {
        event.preventDefault();
        togglePlayActive();
      } else if (event.key === "ArrowRight" && verses.length > 0) {
        setActiveVerseIndex((prev) => Math.min(verses.length - 1, prev + 1));
      } else if (event.key === "ArrowLeft" && verses.length > 0) {
        setActiveVerseIndex((prev) => Math.max(0, prev - 1));
      } else if (
        (event.key === "r" || event.key === "R") &&
        activeVerse &&
        recallLevel !== "visible"
      ) {
        toggleRevealVerse(activeVerse.verseKey);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [verses.length, activeVerse, recallLevel, togglePlayActive, toggleRevealVerse]);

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

  const handleWordClick = (verseKey: string, word: HifzWordItem, e: React.MouseEvent) => {
    e.stopPropagation();
    setInspectedWord({ verseKey, word });
    if (word.audioUrl && wbwAudioRef.current) {
      wbwAudioRef.current.src = word.audioUrl;
      wbwAudioRef.current.play().catch(() => {
        // Optional silent ignore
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

  const revealAll = () => {
    const next: Record<string, boolean> = {};
    verses.forEach((v) => {
      next[v.verseKey] = true;
    });
    setRevealedKeys(next);
  };

  const sourceBadgeText = isHifzLoading || isHifzValidating
    ? "Syncing..."
    : hifzData?.source === "quran-foundation-live"
      ? "Live API"
      : "Offline Pack";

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

      {/* Calm, Focused Surah Header */}
      <section className={stylesMap.calmHeroCard}>
        <div className={stylesMap.calmHeroTop}>
          <div className={stylesMap.heroTitleCol}>
            <h1 className={stylesMap.heroTitle}>
              {hifzData?.chapter.nameSimple ?? "Al-Mulk"}{" "}
              <span className={`arabic-script ${stylesMap.heroArabicTitle}`}>
                {hifzData?.chapter.nameArabic ?? "الملك"}
              </span>
            </h1>
            <p className={stylesMap.heroSubtitle}>
              {hifzData?.chapter.translatedName ?? "The Sovereignty"} ·{" "}
              {verses.length || hifzData?.chapter.versesCount || 30} ayahs ·{" "}
              {masteredInChapter} mastered ({chapterMasteryPercent}%) ·{" "}
              <span className={stylesMap.liveSourceBadge}>{sourceBadgeText}</span>
            </p>
          </div>

          <div className={stylesMap.calmSurahControls}>
            <select
              aria-label="Choose any of 114 Surahs"
              className={stylesMap.selectControlCompact}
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
        </div>

        {/* Continue Pill only when user switched away from another Surah/Ayah */}
        {lastStudied &&
        (lastStudied.chapterId !== activeChapterId ||
          lastStudied.verseNumber !== (activeVerse?.verseNumber ?? 1)) ? (
          <div className={stylesMap.presetScrollRow} style={{ marginTop: 10 }}>
            <button
              type="button"
              className={stylesMap.continuePill}
              onClick={() => {
                if (lastStudied.chapterId === activeChapterId) {
                  setActiveVerseIndex(Math.max(0, lastStudied.verseNumber - 1));
                } else {
                  pendingResumeVerseRef.current = lastStudied.verseNumber;
                  onSelectChapter(lastStudied.chapterId);
                }
              }}
              title="Jump back to your last studied ayah"
            >
              <Clock size={12} />
              Continue: {lastStudied.nameSimple} · {lastStudied.chapterId}:{lastStudied.verseNumber}
            </button>
          </div>
        ) : null}

        <div className={stylesMap.progressTrack} style={{ height: 4, marginTop: 10 }}>
          <div
            className={stylesMap.progressFill}
            style={{ width: `${Math.max(2, chapterMasteryPercent)}%` }}
          />
        </div>
      </section>

      {/* Single Calm Studio Bar */}
      <section className={stylesMap.calmToolbar}>
        <div className={stylesMap.calmToolbarMain}>
          <div className={stylesMap.segmentedRow}>
            <button
              type="button"
              onClick={togglePlayActive}
              className={stylesMap.primaryCta}
              style={{ padding: "8px 14px" }}
            >
              {isPlaying ? <Pause size={14} /> : <Play size={14} />}
              {isPlaying ? "Pause" : "Play"}
            </button>

            {viewMode === "focus" && verses.length > 0 ? (
              <div className={stylesMap.inlineBadgeGroup} style={{ padding: "3px 5px", gap: 4 }}>
                <button
                  type="button"
                  disabled={activeVerseIndex <= 0}
                  onClick={() => setActiveVerseIndex((prev) => Math.max(0, prev - 1))}
                  className={stylesMap.tinyPill}
                  aria-label="Previous ayah"
                >
                  <ChevronLeft size={14} />
                </button>
                <span style={{ fontSize: "0.78rem", fontWeight: 700, padding: "0 4px" }}>
                  Ayah {(activeVerse?.verseNumber ?? activeVerseIndex + 1)} / {verses.length}
                </span>
                <button
                  type="button"
                  disabled={activeVerseIndex >= verses.length - 1}
                  onClick={() =>
                    setActiveVerseIndex((prev) => Math.min(verses.length - 1, prev + 1))
                  }
                  className={stylesMap.tinyPill}
                  aria-label="Next ayah"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            ) : (
              <span className={stylesMap.loopCounterChip}>
                {activeReciterShort} · {loopTarget}× · {activeVerse?.verseKey ?? `${activeChapterId}:1`}
              </span>
            )}
          </div>

          <div className={stylesMap.inlineBadgeGroup} style={{ padding: "3px 5px", gap: 3 }}>
            {(
              [
                ["visible", "Study"],
                ["first-words", "First Words"],
                ["blur", "Masked"],
                ["blindfold", "Blindfold"],
              ] as Array<[RecallLevel, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setRecallLevel(key);
                  setRevealedKeys({});
                }}
                className={`${stylesMap.tinyPill} ${
                  recallLevel === key ? stylesMap.tinyPillActive : ""
                }`}
              >
                {label}
              </button>
            ))}

            {recallLevel !== "visible" ? (
              <>
                <button type="button" onClick={revealAll} className={stylesMap.tinyPill}>
                  Reveal
                </button>
                <button
                  type="button"
                  onClick={() => setRevealedKeys({})}
                  className={stylesMap.tinyPill}
                  aria-label="Reset reveal"
                >
                  <RotateCcw size={12} style={{ verticalAlign: "middle" }} />
                </button>
              </>
            ) : null}
          </div>

          <div className={stylesMap.segmentedRow}>
            <button
              type="button"
              onClick={() => setOptionsOpen((prev) => !prev)}
              className={`${stylesMap.segBtn} ${optionsOpen ? stylesMap.segBtnActive : ""}`}
              aria-expanded={optionsOpen}
            >
              <SlidersHorizontal size={13} />
              Options
            </button>
          </div>
        </div>

        {/* Clean Collapsible Recitation & Typography Options Panel */}
        <AnimatePresence initial={false}>
          {optionsOpen ? (
            <motion.div
              key="studio-options"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              style={{ overflow: "hidden" }}
            >
              <div className={stylesMap.optionsDrawer}>
                <div className={stylesMap.optionBlock}>
                  <span className={stylesMap.controlLabel}>SCRIPT &amp; DISPLAY TOGGLES</span>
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
                      IndoPak
                    </button>
                    <select
                      aria-label="Choose translation"
                      className={stylesMap.selectControlCompact}
                      value={translationId}
                      onChange={(e) => setTranslationId(Number(e.target.value))}
                    >
                      {TRANSLATION_OPTIONS.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className={stylesMap.switchList}>
                    <div className={stylesMap.switchRow}>
                      <span>Translation Meaning</span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={showTranslation}
                        aria-label="Toggle translation meaning"
                        onClick={() => setShowTranslation((prev) => !prev)}
                        className={`${stylesMap.toggleSwitch} ${
                          showTranslation ? stylesMap.toggleSwitchOn : ""
                        }`}
                      >
                        <span className={stylesMap.toggleThumb} />
                      </button>
                    </div>
                    <div className={stylesMap.switchRow}>
                      <span>Word-by-Word Gloss</span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={showWbwGloss}
                        aria-label="Toggle word by word gloss"
                        onClick={() => setShowWbwGloss((prev) => !prev)}
                        className={`${stylesMap.toggleSwitch} ${
                          showWbwGloss ? stylesMap.toggleSwitchOn : ""
                        }`}
                      >
                        <span className={stylesMap.toggleThumb} />
                      </button>
                    </div>
                    <div className={stylesMap.switchRow}>
                      <span>Mutashabihat Guard</span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={showMutashabihat}
                        aria-label="Toggle Mutashabihat Guard"
                        onClick={() => setShowMutashabihat((prev) => !prev)}
                        className={`${stylesMap.toggleSwitch} ${
                          showMutashabihat ? stylesMap.toggleSwitchOn : ""
                        }`}
                      >
                        <span className={stylesMap.toggleThumb} />
                      </button>
                    </div>
                  </div>
                </div>

                <div className={stylesMap.optionBlock}>
                  <span className={stylesMap.controlLabel}>TYPOGRAPHY &amp; AUDIO LOOP</span>
                  <div className={stylesMap.fontSliderRow}>
                    <div className={stylesMap.fontSliderHeader}>
                      <span>Arabic Size</span>
                      <span>{arabicFontRem.toFixed(2)}rem</span>
                    </div>
                    <input
                      aria-label="Arabic font size"
                      type="range"
                      min={1.6}
                      max={2.8}
                      step={0.05}
                      value={arabicFontRem}
                      onChange={(e) => setArabicFontRem(Number(e.target.value))}
                      className={stylesMap.rangeSlider}
                    />
                  </div>
                  <div className={stylesMap.fontSliderRow}>
                    <div className={stylesMap.fontSliderHeader}>
                      <span>Translation Size</span>
                      <span>{translationFontRem.toFixed(2)}rem</span>
                    </div>
                    <input
                      aria-label="Translation font size"
                      type="range"
                      min={0.85}
                      max={1.35}
                      step={0.05}
                      value={translationFontRem}
                      onChange={(e) => setTranslationFontRem(Number(e.target.value))}
                      className={stylesMap.rangeSlider}
                    />
                  </div>
                  <div className={stylesMap.segmentedRow}>
                    <select
                      aria-label="Select Qari reciter"
                      className={stylesMap.selectControlCompact}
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
                      <span>Loop</span>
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
                      <span>Speed</span>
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
                      <span>Ayahs</span>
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
                  <div className={stylesMap.segmentedRow}>
                    <div className={stylesMap.inlineBadgeGroup} style={{ padding: "3px 5px", gap: 3 }}>
                      <button
                        type="button"
                        onClick={() => setViewMode("focus")}
                        className={`${stylesMap.tinyPill} ${
                          viewMode === "focus" ? stylesMap.tinyPillActive : ""
                        }`}
                      >
                        <Layers size={13} style={{ verticalAlign: "middle", marginRight: 4 }} />
                        Focus
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewMode("list")}
                        className={`${stylesMap.tinyPill} ${
                          viewMode === "list" ? stylesMap.tinyPillActive : ""
                        }`}
                      >
                        <LayoutList size={13} style={{ verticalAlign: "middle", marginRight: 4 }} />
                        List
                      </button>
                    </div>
                    {dueVerseCount > 0 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setViewMode("list");
                          setFilterDueOnly((prev) => !prev);
                        }}
                        className={`${stylesMap.segBtn} ${filterDueOnly ? stylesMap.segBtnActive : ""}`}
                      >
                        <Clock size={13} />
                        {filterDueOnly ? "Show All" : `${dueVerseCount} Due`}
                      </button>
                    ) : null}
                    <Link
                      href="/oasis?tab=analytics"
                      className={stylesMap.segBtn}
                    >
                      <BarChart3 size={13} />
                      Heatmap
                    </Link>
                  </div>
                  <div className={stylesMap.presetScrollRow}>
                    {RAMADAN_HIFZ_PRESETS.slice(0, 6).map((preset) => (
                      <button
                        key={preset.chapterId}
                        type="button"
                        onClick={() => onSelectChapter(preset.chapterId)}
                        className={`${stylesMap.quietChip} ${
                          activeChapterId === preset.chapterId ? stylesMap.quietChipActive : ""
                        }`}
                      >
                        {preset.chapterId}. {preset.title}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </section>

      {/* Centered Serene Bismillah Header */}
      {activeChapterId !== 1 &&
      activeChapterId !== 9 &&
      (viewMode === "list" || activeVerseIndex === 0) ? (
        <div className={`arabic-script ${stylesMap.bismillahHeader}`} aria-label="Bismillah">
          بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ
        </div>
      ) : null}

      {/* Calm Ayah List / Focus Card */}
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
                onClick={() => setActiveVerseIndex(actualIndex)}
                className={`${stylesMap.ayahCard} ${
                  isCurrent ? stylesMap.ayahCardActive : ""
                }`}
              >
                <div className={stylesMap.ayahCardHeader}>
                  <div className={stylesMap.ayahBadges}>
                    <span className={stylesMap.verseKeyBadge}>{verse.verseKey}</span>
                    {review ? (
                      <span className={stylesMap.calmMasteryText}>
                        <CheckCircle2 size={12} /> {review.masteryPercent}% · {review.intervalDays}d
                      </span>
                    ) : null}
                  </div>

                  <div className={stylesMap.ayahTopActions}>
                    <button
                      type="button"
                      className={stylesMap.iconBtn}
                      onClick={(e) => {
                        e.stopPropagation();
                        playVerseAtIndex(actualIndex, true);
                      }}
                    >
                      <Play size={13} /> Listen
                    </button>
                    <button
                      type="button"
                      className={`${stylesMap.iconBtn} ${
                        isTafsirOpen ? stylesMap.iconBtnActive : ""
                      }`}
                      onClick={(e) => {
                        e.stopPropagation();
                        void toggleTafsir(verse.verseKey);
                      }}
                    >
                      <BookOpenText size={13} /> Tafsir
                    </button>
                    {recallLevel !== "visible" ? (
                      <button
                        type="button"
                        className={stylesMap.iconBtn}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleRevealVerse(verse.verseKey);
                        }}
                      >
                        {revealed ? <EyeOff size={13} /> : <Eye size={13} />}
                        {revealed ? "Hide" : "Reveal"}
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className={stylesMap.iconBtn}
                      onClick={(e) => {
                        e.stopPropagation();
                        void onSaveBookmark(activeChapterId, verse.verseNumber);
                      }}
                      title={isLoggedIn ? "Bookmark in Quran Foundation" : "Save locally"}
                    >
                      <Bookmark size={13} />
                    </button>
                  </div>
                </div>

                {/* Arabic Quran Stage */}
                <div
                  className={stylesMap.arabicStage}
                  onClick={(e) => {
                    if (recallLevel !== "visible") {
                      e.stopPropagation();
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
                      {verse.words.map((word, wordIdx) => {
                        const isWordHighlighted =
                          isCurrent && isPlaying && activeWordPosition === word.position;
                        const isInspected =
                          inspectedWord?.verseKey === verse.verseKey &&
                          inspectedWord.word.position === word.position;
                        const isLastWord = wordIdx === verse.words.length - 1;

                        const tokenBtn = (
                          <motion.button
                            key={word.position}
                            type="button"
                            whileTap={{ scale: 0.95 }}
                            onClick={(e) => handleWordClick(verse.verseKey, word, e)}
                            className={`${stylesMap.wordTokenBtn} ${
                              isWordHighlighted ? stylesMap.wordTokenActive : ""
                            } ${isInspected ? stylesMap.wordTokenSelected : ""}`}
                            title={
                              word.translation
                                ? `${word.transliteration} — ${word.translation} (Tap to hear)`
                                : "Tap to hear word"
                            }
                          >
                            <span
                              className={`${
                                scriptVariant === "indopak"
                                  ? "arabic-script-indopak"
                                  : "arabic-script"
                              } ${stylesMap.wordArabicSpan}`}
                              style={{ fontSize: `${arabicFontRem}rem` }}
                            >
                              {scriptVariant === "indopak"
                                ? word.textIndopak
                                : word.textUthmani}
                            </span>
                            {showWbwGloss && word.translation ? (
                              <span className={stylesMap.wordGlossLabel}>{word.translation}</span>
                            ) : null}
                          </motion.button>
                        );

                        if (!isLastWord) {
                          return tokenBtn;
                        }

                        return (
                          <span key={word.position} className={stylesMap.lastWordWithRosette}>
                            {tokenBtn}
                            <span
                              className={`arabic-script ${stylesMap.ayahRosette}`}
                              aria-label={`Ayah ${verse.verseNumber}`}
                            >
                              {toArabicIndic(verse.verseNumber)}
                            </span>
                          </span>
                        );
                      })}
                    </div>
                  ) : (
                    <div className={stylesMap.maskedVerseLayout}>
                      <p
                        className={`${
                          scriptVariant === "indopak"
                            ? "arabic-script-indopak"
                            : "arabic-script"
                        } ${stylesMap.arabicVerseText}`}
                        style={{ fontSize: `${arabicFontRem}rem` }}
                      >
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
                          <strong>Tap to reveal &amp; verify</strong>
                        </div>
                      ) : null}
                    </div>
                  )}
                </div>

                {/* Word-by-Word Insight Bar */}
                <AnimatePresence mode="wait">
                  {inspectedWord?.verseKey === verse.verseKey ? (
                    <motion.div
                      key={`wbw-${verse.verseKey}-${inspectedWord.word.position}`}
                      initial={{ opacity: 0, y: -4, scale: 0.99 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -4, scale: 0.99 }}
                      transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                      className={stylesMap.wbwBar}
                    >
                      <button
                        type="button"
                        onClick={(e) =>
                          handleWordClick(verse.verseKey, inspectedWord.word, e)
                        }
                        className={stylesMap.wbwReplayBtn}
                        title="Replay word pronunciation"
                      >
                        <Play size={12} />
                        <span
                          className={`${
                            scriptVariant === "indopak"
                              ? "arabic-script-indopak"
                              : "arabic-script"
                          } ${stylesMap.wbwArabic}`}
                        >
                          {scriptVariant === "indopak"
                            ? inspectedWord.word.textIndopak
                            : inspectedWord.word.textUthmani}
                        </span>
                      </button>
                      <div className={stylesMap.wbwMeaningCenter}>
                        <strong>{inspectedWord.word.translation || "Word insight"}</strong>
                        {inspectedWord.word.transliteration ? (
                          <span className={stylesMap.wbwTranslit}>
                            {" "}
                            · <em>{inspectedWord.word.transliteration}</em>
                          </span>
                        ) : null}
                      </div>
                      <small className={stylesMap.muted}>Tap word to replay</small>
                    </motion.div>
                  ) : showWbwWords && viewMode === "focus" ? (
                    <div className={stylesMap.wbwHintRow}>
                      Tap any word above for pronunciation &amp; root meaning, or toggle{" "}
                      <strong>WBW Gloss</strong>.
                    </div>
                  ) : null}
                </AnimatePresence>

                {showTranslation ? (
                  <p
                    className={stylesMap.translationText}
                    style={{ fontSize: `${translationFontRem}rem` }}
                  >
                    {verse.translationText ||
                      "Loading translation from Quran Foundation..."}
                  </p>
                ) : null}

                {/* Expandable Tafsir Drawer */}
                <AnimatePresence initial={false}>
                  {isTafsirOpen ? (
                    <motion.div
                      key={`tafsir-${verse.verseKey}`}
                      initial={{ opacity: 0, height: 0, y: -4 }}
                      animate={{ opacity: 1, height: "auto", y: 0 }}
                      exit={{ opacity: 0, height: 0, y: -4 }}
                      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                      style={{ overflow: "hidden" }}
                      className={stylesMap.tafsirDrawer}
                    >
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
                        <>
                          {(tafsir?.paragraphs ?? []).map((p, pIdx) => (
                            <p key={pIdx} className={stylesMap.tafsirParagraph}>
                              {p}
                            </p>
                          ))}

                          {tafsir?.hadiths && tafsir.hadiths.length > 0 ? (
                            <div className={stylesMap.insightSubSection}>
                              <span className={stylesMap.controlLabel}>
                                AUTHENTIC HADITH REFERENCES
                              </span>
                              {tafsir.hadiths.map((h, hIdx) => (
                                <div key={hIdx} className={stylesMap.insightItem}>
                                  <strong>
                                    {h.collection} #{h.hadithNumber} · {h.title}
                                  </strong>
                                  <p>{h.excerpt}</p>
                                </div>
                              ))}
                            </div>
                          ) : null}

                          {tafsir?.answers && tafsir.answers.length > 0 ? (
                            <div className={stylesMap.insightSubSection}>
                              <span className={stylesMap.controlLabel}>AYAH Q&amp;A</span>
                              {tafsir.answers.map((ans, aIdx) => (
                                <div key={aIdx} className={stylesMap.insightItem}>
                                  <strong>{ans.question}</strong>
                                  <p>{ans.answer}</p>
                                </div>
                              ))}
                            </div>
                          ) : null}

                          {tafsir?.qiraatJunctures && tafsir.qiraatJunctures.length > 0 ? (
                            <div className={stylesMap.insightSubSection}>
                              <span className={stylesMap.controlLabel}>
                                QIRA&apos;AT JUNCTURES
                              </span>
                              {tafsir.qiraatJunctures.map((q, qIdx) => (
                                <div key={qIdx} className={stylesMap.insightItem}>
                                  <strong className="arabic-script" style={{ fontSize: "1.1rem" }}>
                                    {q.variants.join(" · ")}
                                  </strong>
                                  <p>{q.explanation}</p>
                                </div>
                              ))}
                            </div>
                          ) : null}
                        </>
                      )}
                    </motion.div>
                  ) : null}
                </AnimatePresence>

                {/* Quiet Mutashabihat Guard */}
                {showMutashabihat && verse.mutashabihat ? (
                  <div className={stylesMap.mutashabihatCalm}>
                    <div className={stylesMap.mutashabihatTitle}>
                      <AlertTriangle size={13} />
                      <span>
                        Mutashabihat Guard · cf. {verse.mutashabihat.similarVerseKey}
                      </span>
                    </div>
                    <p>{verse.mutashabihat.note}</p>
                    <p className={`arabic-script ${stylesMap.mutashabihatArabic}`}>
                      {verse.mutashabihat.focusDifference}
                    </p>
                  </div>
                ) : null}

                {/* Calm Neutral SM-2 Recall Rating */}
                <div className={stylesMap.gradeDock}>
                  <span className={stylesMap.gradePrompt}>
                    {lastRated[verse.verseKey] && review
                      ? `Rated ${lastRated[verse.verseKey]} · Next review in ${review.intervalDays}d`
                      : review
                        ? `Recall · ${review.masteryPercent}% mastery (${review.intervalDays}d)`
                        : "Rate your recall"}
                  </span>
                  <div className={stylesMap.gradeButtons}>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setLastRated((p) => ({ ...p, [verse.verseKey]: "again" }));
                        onRateVerse(verse.verseKey, "again");
                      }}
                      className={`${stylesMap.calmGradeBtn} ${stylesMap.calmGradeAgain} ${
                        lastRated[verse.verseKey] === "again" ? stylesMap.calmGradeAgainActive : ""
                      }`}
                    >
                      Again
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setLastRated((p) => ({ ...p, [verse.verseKey]: "hard" }));
                        onRateVerse(verse.verseKey, "hard");
                      }}
                      className={`${stylesMap.calmGradeBtn} ${
                        lastRated[verse.verseKey] === "hard" ? stylesMap.calmGradeNeutralActive : ""
                      }`}
                    >
                      Hard (+1)
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setLastRated((p) => ({ ...p, [verse.verseKey]: "good" }));
                        onRateVerse(verse.verseKey, "good");
                      }}
                      className={`${stylesMap.calmGradeBtn} ${stylesMap.calmGradeGood} ${
                        lastRated[verse.verseKey] === "good" ? stylesMap.calmGradeGoodActive : ""
                      }`}
                    >
                      Good (+1)
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setLastRated((p) => ({ ...p, [verse.verseKey]: "mastered" }));
                        onRateVerse(verse.verseKey, "mastered");
                      }}
                      className={`${stylesMap.calmGradeBtn} ${stylesMap.calmGradeMastered} ${
                        lastRated[verse.verseKey] === "mastered"
                          ? stylesMap.calmGradeMasteredActive
                          : ""
                      }`}
                    >
                      Mastered (+2)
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

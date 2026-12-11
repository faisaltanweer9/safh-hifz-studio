"use client";

import Link from "next/link";
import React, { useEffect, useMemo, useRef, useState } from "react";
import useSWR from "swr";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Eye,
  Headphones,
  Layers,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Volume2,
} from "lucide-react";

import { getLocalDateKey, QURAN_SURAH_META } from "@/lib/hifz-analytics";
import type { HifzChapterPayload, HifzVerseItem } from "@/lib/hifz-data";
import {
  JUZ_SUMMARY_RANGES,
  maskArabicForRecall,
  type RecallLevel,
  type ReviewRating,
  type ScriptVariant,
  type Sm2ReviewOptions,
  type VerseReviewRecord,
} from "@/lib/hifz-engine";
import type { TargetedPracticeTask } from "@/lib/hifz-exam";
import { buildRevisionBatchEventId } from "@/lib/oasis/reward-policy";
import {
  addDeclaredPortion,
  buildRevisionSessionTargets,
  computeRevisionOverviewCounts,
  loadRevisionPreferences,
  removeDeclaredPortion,
  type MemorisationInventoryState,
  type RevisionMode,
  type RevisionPreferences,
  type RevisionQueueTarget,
} from "@/lib/progress/memorisation-inventory";
import r from "./Revision.module.css";

interface RevisionWorkspaceProps {
  reviews: Record<string, VerseReviewRecord>;
  inventory: MemorisationInventoryState;
  targetedTasks: TargetedPracticeTask[];
  activeChapterId: number;
  onUpdateInventory: (next: MemorisationInventoryState) => void;
  onRateVerse: (verseKey: string, rating: ReviewRating, options?: Sm2ReviewOptions) => void;
  onCompleteRevisionBatch: (eventId: string, reviewedCount: number, summaryLabel: string) => void;
  onOpenHifzStudio: (chapterId: number, verseNumber?: number) => void;
  onNotice: (message: string, type?: "success" | "error") => void;
}

type RevisionTab = RevisionMode | "inventory";

interface StudioPrefsLite {
  scriptVariant: ScriptVariant;
  arabicFontRem: number;
  translationFontRem: number;
}

interface ActiveRevisionSession {
  id: string;
  mode: RevisionMode;
  primaryChapterId: number;
  targets: RevisionQueueTarget[];
  cursor: number;
  ratedKeys: string[];
  independentCount: number;
  assistedCount: number;
  againCount: number;
  minScheduledDays: number | null;
  completed: boolean;
  rewardDispatched: boolean;
}

const fetchHifzChapter = async (url: string): Promise<HifzChapterPayload> => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load Surah (${res.status}).`);
  return (await res.json()) as HifzChapterPayload;
};

const RECALL_DESCRIPTIONS: Array<{ id: RecallLevel; label: string; hint: string }> = [
  { id: "blindfold", label: "Blindfold", hint: "Recite completely from memory" },
  { id: "blur", label: "Blur", hint: "Text hidden softly until revealed" },
  { id: "first-words", label: "First Words", hint: "Shows 2 opening words as cue" },
  { id: "visible", label: "Visible", hint: "Read directly (counts as assisted)" },
];

export default function RevisionWorkspace({
  reviews,
  inventory,
  targetedTasks,
  activeChapterId,
  onUpdateInventory,
  onRateVerse,
  onCompleteRevisionBatch,
  onOpenHifzStudio,
  onNotice,
}: RevisionWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<RevisionTab>("due");
  const [revPrefs, setRevPrefs] = useState<RevisionPreferences>(() => loadRevisionPreferences());
  const [studioPrefs, setStudioPrefs] = useState<StudioPrefsLite>({
    scriptVariant: "uthmani",
    arabicFontRem: 2.15,
    translationFontRem: 1.0,
  });

  // Custom range selection state
  const [customKind, setCustomKind] = useState<"surah" | "juz">("surah");
  const [customChapterId, setCustomChapterId] = useState<number>(activeChapterId || 67);
  const [customStartVerse, setCustomStartVerse] = useState<number>(1);
  const [customEndVerse, setCustomEndVerse] = useState<number>(10);
  const [customJuz, setCustomJuz] = useState<number>(30);

  // Inventory builder state
  const [invAddKind, setInvAddKind] = useState<"juz" | "surah" | "range">("juz");
  const [invJuz, setInvJuz] = useState<number>(30);
  const [invChapterId, setInvChapterId] = useState<number>(67);
  const [invStartVerse, setInvStartVerse] = useState<number>(1);
  const [invEndVerse, setInvEndVerse] = useState<number>(15);

  // Active revision session state
  const [session, setSession] = useState<ActiveRevisionSession | null>(null);
  const [recallLevel, setRecallLevel] = useState<RecallLevel>("first-words");
  const [revealed, setRevealed] = useState(false);
  const [showTranslation, setShowTranslation] = useState(false);
  const [assistedInVerse, setAssistedInVerse] = useState(false);

  // Audio playback state
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const sessionSeqRef = useRef(0);
  const [audioStatus, setAudioStatus] = useState<"idle" | "loading" | "playing" | "error">("idle");
  const [audioErrorMsg, setAudioErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setRevPrefs(loadRevisionPreferences());
    try {
      const rawStudio = localStorage.getItem("safh_studio_prefs_v1");
      if (rawStudio) {
        const p = JSON.parse(rawStudio) as Partial<StudioPrefsLite>;
        setStudioPrefs({
          scriptVariant:
            p.scriptVariant === "indopak" || p.scriptVariant === "uthmani"
              ? p.scriptVariant
              : "uthmani",
          arabicFontRem:
            typeof p.arabicFontRem === "number" && p.arabicFontRem >= 1.5 && p.arabicFontRem <= 3
              ? p.arabicFontRem
              : 2.15,
          translationFontRem:
            typeof p.translationFontRem === "number" &&
            p.translationFontRem >= 0.8 &&
            p.translationFontRem <= 1.5
              ? p.translationFontRem
              : 1.0,
        });
      }
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    const meta = QURAN_SURAH_META[customChapterId - 1];
    if (meta) {
      setCustomEndVerse((prev) => Math.min(meta.versesCount, Math.max(1, prev)));
      setCustomStartVerse((prev) => Math.min(meta.versesCount, Math.max(1, prev)));
    }
  }, [customChapterId]);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
      audioRef.current = null;
    };
  }, []);

  const counts = useMemo(
    () =>
      computeRevisionOverviewCounts({
        reviews,
        inventory,
        targetedTasks,
        prefs: revPrefs,
      }),
    [reviews, inventory, targetedTasks, revPrefs],
  );

  const previewQueue = useMemo(() => {
    if (activeTab === "inventory") return null;
    return buildRevisionSessionTargets({
      mode: activeTab,
      reviews,
      inventory,
      targetedTasks,
      prefs: revPrefs,
      customSelection:
        activeTab === "custom"
          ? customKind === "surah"
            ? {
                kind: "surah",
                chapterId: customChapterId,
                startVerse: customStartVerse,
                endVerse: customEndVerse,
              }
            : { kind: "juz", juzNumber: customJuz }
          : undefined,
    });
  }, [
    activeTab,
    reviews,
    inventory,
    targetedTasks,
    revPrefs,
    customKind,
    customChapterId,
    customStartVerse,
    customEndVerse,
    customJuz,
  ]);

  const currentTarget = session ? session.targets[session.cursor] ?? null : null;
  const fetchChapterId = currentTarget?.chapterId ?? session?.primaryChapterId ?? null;

  const {
    data: chapterPayload,
    error: chapterLoadError,
    isLoading: isChapterLoading,
  } = useSWR<HifzChapterPayload>(
    fetchChapterId ? `/api/hifz/${fetchChapterId}?translation=20` : null,
    fetchHifzChapter,
    { revalidateOnFocus: false },
  );

  const currentVerseItem: HifzVerseItem | null = useMemo(() => {
    if (!chapterPayload || !currentTarget) return null;
    return (
      chapterPayload.verses.find(
        (v) => v.verseKey === currentTarget.verseKey || v.verseNumber === currentTarget.verseNumber,
      ) ?? null
    );
  }, [chapterPayload, currentTarget]);

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setAudioStatus("idle");
    setAudioErrorMsg(null);
  };

  const startRevisionSession = (
    modeOverride?: RevisionMode,
    preferredChapter?: number | null,
  ) => {
    const mode = modeOverride ?? (activeTab === "inventory" ? "manzil" : activeTab);
    const built = buildRevisionSessionTargets({
      mode,
      reviews,
      inventory,
      targetedTasks,
      prefs: revPrefs,
      preferredChapterId: preferredChapter ?? null,
      customSelection:
        mode === "custom"
          ? customKind === "surah"
            ? {
                kind: "surah",
                chapterId: customChapterId,
                startVerse: customStartVerse,
                endVerse: customEndVerse,
              }
            : { kind: "juz", juzNumber: customJuz }
          : undefined,
    });

    if (built.targets.length === 0) {
      onNotice("No ayahs matched that queue yet.", "error");
      return;
    }

    stopAudio();
    setRecallLevel(mode === "manzil" ? "blindfold" : "first-words");
    setRevealed(false);
    setShowTranslation(false);
    setAssistedInVerse(false);
    sessionSeqRef.current += 1;
    const suffix =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID().slice(0, 8)
        : `s${sessionSeqRef.current}`;
    setSession({
      id: `${mode}-${suffix}`,
      mode,
      primaryChapterId: built.primaryChapterId,
      targets: built.targets,
      cursor: 0,
      ratedKeys: [],
      independentCount: 0,
      assistedCount: 0,
      againCount: 0,
      minScheduledDays: null,
      completed: false,
      rewardDispatched: false,
    });
  };

  const handleRevealCheck = () => {
    setRevealed(true);
    if (recallLevel !== "visible") {
      setAssistedInVerse(true);
    }
  };

  const handleTogglePlayAudio = () => {
    if (audioStatus === "playing") {
      stopAudio();
      return;
    }
    const url = currentVerseItem?.audioUrl;
    if (!url) {
      setAudioStatus("error");
      setAudioErrorMsg("Audio file is unavailable for this ayah in the current mode.");
      return;
    }

    stopAudio();
    setAudioStatus("loading");
    setAudioErrorMsg(null);
    const audio = new Audio(url);
    audioRef.current = audio;

    audio.onplaying = () => setAudioStatus("playing");
    audio.onended = () => setAudioStatus("idle");
    audio.onerror = () => {
      setAudioStatus("error");
      setAudioErrorMsg("Could not stream reciter audio. Check your connection and retry.");
    };

    audio.play().catch(() => {
      setAudioStatus("error");
      setAudioErrorMsg("Playback did not start. Tap Play again to retry.");
    });
  };

  const handleGradeVerse = (rating: ReviewRating) => {
    if (!session || !currentTarget) return;
    const isAssisted = recallLevel === "visible" || assistedInVerse;
    onRateVerse(currentTarget.verseKey, rating, {
      assisted: isAssisted,
      recallLevel,
    });

    // Calculate approximate interval preview matching computeNextSm2Review
    const estDays = rating === "again" ? 1 : rating === "hard" ? 1 : rating === "good" ? 3 : 4;
    const nextRatedKeys = session.ratedKeys.includes(currentTarget.verseKey)
      ? session.ratedKeys
      : [...session.ratedKeys, currentTarget.verseKey];

    const isLast = session.cursor + 1 >= session.targets.length;
    const nextIndependent =
      rating !== "again" && !isAssisted
        ? session.independentCount + 1
        : session.independentCount;
    const nextAssisted =
      rating !== "again" && isAssisted ? session.assistedCount + 1 : session.assistedCount;
    const nextAgain = rating === "again" ? session.againCount + 1 : session.againCount;
    const nextMinDays =
      session.minScheduledDays === null ? estDays : Math.min(session.minScheduledDays, estDays);

    stopAudio();

    if (isLast) {
      const qualifiesForOasis = nextRatedKeys.length >= 2 && !session.rewardDispatched;
      if (qualifiesForOasis) {
        const eventId = buildRevisionBatchEventId(getLocalDateKey(), session.id);
        onCompleteRevisionBatch(
          eventId,
          nextRatedKeys.length,
          `Revision session (${nextRatedKeys.length} ayahs)`,
        );
      }
      setSession({
        ...session,
        ratedKeys: nextRatedKeys,
        independentCount: nextIndependent,
        assistedCount: nextAssisted,
        againCount: nextAgain,
        minScheduledDays: nextMinDays,
        completed: true,
        rewardDispatched: session.rewardDispatched || qualifiesForOasis,
      });
    } else {
      setRevealed(false);
      setAssistedInVerse(false);
      setShowTranslation(false);
      setSession({
        ...session,
        cursor: session.cursor + 1,
        ratedKeys: nextRatedKeys,
        independentCount: nextIndependent,
        assistedCount: nextAssisted,
        againCount: nextAgain,
        minScheduledDays: nextMinDays,
      });
    }
  };

  const handleFinishEarly = () => {
    if (!session) return;
    stopAudio();
    const qualifiesForOasis = session.ratedKeys.length >= 2 && !session.rewardDispatched;
    if (qualifiesForOasis) {
      const eventId = buildRevisionBatchEventId(getLocalDateKey(), session.id);
      onCompleteRevisionBatch(
        eventId,
        session.ratedKeys.length,
        `Revision session (${session.ratedKeys.length} ayahs)`,
      );
    }
    setSession({
      ...session,
      completed: true,
      rewardDispatched: session.rewardDispatched || qualifiesForOasis,
    });
  };

  const handleAddPortion = () => {
    let next = inventory;
    if (invAddKind === "juz") {
      next = addDeclaredPortion(inventory, { kind: "juz", juzNumber: invJuz });
    } else if (invAddKind === "surah") {
      next = addDeclaredPortion(inventory, { kind: "surah", chapterId: invChapterId });
    } else {
      next = addDeclaredPortion(inventory, {
        kind: "range",
        chapterId: invChapterId,
        startVerse: invStartVerse,
        endVerse: invEndVerse,
      });
    }
    if (next === inventory) {
      onNotice("That portion is already in your memorised inventory.", "error");
      return;
    }
    onUpdateInventory(next);
    onNotice("Added portion to your memorised inventory.", "success");
  };

  const arabicText =
    currentVerseItem &&
    (studioPrefs.scriptVariant === "indopak"
      ? currentVerseItem.textIndopak || currentVerseItem.textUthmani
      : currentVerseItem.textUthmani);

  const maskedView = useMemo(
    () =>
      arabicText
        ? maskArabicForRecall(arabicText, recallLevel, revealed)
        : { visiblePrefix: "", maskedRemainder: "", isHidden: false },
    [arabicText, recallLevel, revealed],
  );

  const activeSessionSurahName =
    session && QURAN_SURAH_META[session.primaryChapterId - 1]?.nameSimple;

  return (
    <div className={r.revisionRoot}>
      <header className={r.pageHeader}>
        <div>
          <span className={r.eyebrow}>Revision Studio</span>
          <h1 className={r.title}>Retain What You Memorised</h1>
          <p className={r.subtitle}>
            Structured review queues for due verses, recent memorisation (Sabqi), and long-term
            retention (Manzil). Self-assessed grades schedule your next spaced review cleanly.
          </p>
        </div>

        <div className={r.controlRow}>
          <Link href="/progress#quran-coverage" className={r.secondaryBtn}>
            <span>Quran Coverage</span>
          </Link>
          <Link href="/exam" className={r.secondaryBtn}>
            <span>Memory Lab</span>
          </Link>
          <Link href="/settings" className={r.secondaryBtn}>
            <SlidersHorizontal size={15} />
            <span>Sabqi {revPrefs.sabqiWindowDays}d · Manzil {revPrefs.manzilMinIntervalDays}d+</span>
          </Link>
        </div>
      </header>

      {/* Queue Overview Strip */}
      <section className={r.summaryStrip} aria-label="Revision queues summary">
        <article className={r.metricTile}>
          <span className={r.metricLabel}>Due Now</span>
          <strong className={r.metricValue}>{counts.dueCount}</strong>
          <span className={r.metricHint}>Assessed verses scheduled today</span>
        </article>
        <article className={r.metricTile}>
          <span className={r.metricLabel}>Recent (Sabqi)</span>
          <strong className={r.metricValue}>{counts.sabqiCount}</strong>
          <span className={r.metricHint}>Studied in last {revPrefs.sabqiWindowDays} days</span>
        </article>
        <article className={r.metricTile}>
          <span className={r.metricLabel}>Manzil Assessed</span>
          <strong className={r.metricValue}>{counts.manzilAssessedCount}</strong>
          <span className={r.metricHint}>{revPrefs.manzilMinIntervalDays}+ day intervals</span>
        </article>
        <article className={r.metricTile}>
          <span className={r.metricLabel}>Self-Reported Inventory</span>
          <strong className={r.metricValue}>{counts.declaredSelfReportedAyahs}</strong>
          <span className={r.metricHint}>
            {counts.declaredPortionCount} declared portion{counts.declaredPortionCount === 1 ? "" : "s"} (separate from assessed recall)
          </span>
        </article>
      </section>

      {/* Active Session Runner */}
      {session ? (
        session.completed ? (
          <section className={r.panel} aria-label="Revision session summary">
            <div className={r.panelHeader}>
              <div>
                <span className={r.eyebrow}>Session Summary</span>
                <h2 className={r.panelTitle}>
                  Completed {session.ratedKeys.length} ayah{session.ratedKeys.length === 1 ? "" : "s"} in{" "}
                  {activeSessionSurahName ?? `Surah ${session.primaryChapterId}`}
                </h2>
              </div>
              <CheckCircle2 size={22} style={{ color: "var(--status-success)" }} />
            </div>

            <div className={r.summaryStrip}>
              <div className={r.metricTile}>
                <span className={r.metricLabel}>Independent Recall</span>
                <strong className={r.metricValue}>{session.independentCount}</strong>
                <span className={r.metricHint}>Rated without revealing cues</span>
              </div>
              <div className={r.metricTile}>
                <span className={r.metricLabel}>Assisted Recall</span>
                <strong className={r.metricValue}>{session.assistedCount}</strong>
                <span className={r.metricHint}>Revealed or read directly</span>
              </div>
              <div className={r.metricTile}>
                <span className={r.metricLabel}>Needs Another Pass</span>
                <strong className={r.metricValue}>{session.againCount}</strong>
                <span className={r.metricHint}>Queued back within 1 day</span>
              </div>
              <div className={r.metricTile}>
                <span className={r.metricLabel}>Jannah Oasis</span>
                <strong className={r.metricValue}>
                  {session.rewardDispatched ? "+2 Drops" : `${session.ratedKeys.length}/2`}
                </strong>
                <span className={r.metricHint}>
                  {session.rewardDispatched
                    ? "Recorded in Today's Tree"
                    : "Rate 2+ ayahs for revision drop"}
                </span>
              </div>
            </div>

            <div className={r.controlRow}>
              <button
                type="button"
                className={r.primaryBtn}
                onClick={() => setSession(null)}
              >
                <span>Back to Revision Queues</span>
              </button>
              <Link href="/" className={r.secondaryBtn}>
                <span>Return to Today</span>
              </Link>
              <button
                type="button"
                className={r.secondaryBtn}
                onClick={() => onOpenHifzStudio(session.primaryChapterId, 1)}
              >
                <span>Open Surah in Hifz Studio</span>
              </button>
              <Link href="/exam" className={r.secondaryBtn}>
                <span>Test in Memory Lab</span>
              </Link>
              <Link href="/progress#quran-coverage" className={r.secondaryBtn}>
                <span>View Coverage</span>
              </Link>
            </div>
          </section>
        ) : (
          <section className={r.panel} aria-label="Active revision session">
            <div className={r.sessionMetaRow}>
              <div>
                <span className={r.eyebrow}>
                  {activeSessionSurahName ?? `Surah ${session.primaryChapterId}`} · Ayah{" "}
                  {currentTarget?.verseNumber} ({session.cursor + 1} of {session.targets.length})
                </span>
                <p className={r.mutedCopy}>
                  {currentTarget?.dueLabel} · Self-assessment schedules your next review (not
                  external Tajweed verification).
                </p>
              </div>
              <button type="button" onClick={handleFinishEarly} className={r.secondaryBtn}>
                Finish Session
              </button>
            </div>

            <div className={r.progressTrack} aria-hidden="true">
              <div
                className={r.progressFill}
                style={{
                  width: `${Math.round(((session.cursor + 1) / session.targets.length) * 100)}%`,
                }}
              />
            </div>

            {/* Recall visibility controls */}
            <div className={r.controlRow} role="group" aria-label="Recall masking level">
              {RECALL_DESCRIPTIONS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  title={item.hint}
                  onClick={() => {
                    setRecallLevel(item.id);
                    setRevealed(item.id === "visible");
                    if (item.id === "visible") setAssistedInVerse(true);
                  }}
                  className={`${r.secondaryBtn} ${
                    recallLevel === item.id ? r.secondaryBtnActive : ""
                  }`}
                >
                  {item.label}
                </button>
              ))}

              <button
                type="button"
                onClick={handleTogglePlayAudio}
                className={`${r.secondaryBtn} ${audioStatus === "playing" ? r.secondaryBtnActive : ""}`}
                disabled={isChapterLoading || !currentVerseItem}
              >
                <Volume2 size={15} />
                <span>
                  {audioStatus === "loading"
                    ? "Loading Audio…"
                    : audioStatus === "playing"
                      ? "Stop Audio"
                      : "Listen"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowTranslation((prev) => !prev)}
                className={`${r.secondaryBtn} ${showTranslation ? r.secondaryBtnActive : ""}`}
              >
                <span>{showTranslation ? "Hide Translation" : "Translation"}</span>
              </button>
            </div>

            {audioStatus === "error" && audioErrorMsg ? (
              <div className={r.cueBox} role="status">
                <AlertCircle size={14} style={{ verticalAlign: "text-bottom", marginRight: 6 }} />
                {audioErrorMsg}
              </div>
            ) : null}

            {/* Central Verse Recall Canvas */}
            <div className={r.sessionCanvas}>
              {isChapterLoading ? (
                <p className={r.mutedCopy}>Loading authentic Quran text…</p>
              ) : chapterLoadError ? (
                <p className={r.mutedCopy}>
                  Could not load Surah text right now. Check your connection and retry.
                </p>
              ) : currentVerseItem && arabicText ? (
                <>
                  <div
                    className={r.arabicDisplay}
                    style={{
                      fontSize: `${studioPrefs.arabicFontRem}rem`,
                      fontFamily:
                        studioPrefs.scriptVariant === "indopak"
                          ? "var(--font-indopak), var(--font-noto-arabic), serif"
                          : "var(--font-uthmanic-hafs), var(--font-noto-arabic), serif",
                    }}
                  >
                    {maskedView.isHidden ? (
                      <>
                        {maskedView.visiblePrefix ? (
                          <span>{maskedView.visiblePrefix} </span>
                        ) : null}
                        <span
                          className={recallLevel === "blur" ? r.arabicBlur : ""}
                          style={{ opacity: recallLevel === "blindfold" ? 0.45 : undefined }}
                        >
                          {maskedView.maskedRemainder}
                        </span>
                      </>
                    ) : (
                      <span>{arabicText}</span>
                    )}
                  </div>

                  {!revealed && recallLevel !== "visible" ? (
                    <div>
                      <button
                        type="button"
                        onClick={handleRevealCheck}
                        className={r.secondaryBtn}
                      >
                        <Eye size={15} />
                        <span>Reveal Text to Compare (marks assisted)</span>
                      </button>
                    </div>
                  ) : null}

                  {showTranslation && currentVerseItem.translationText ? (
                    <p
                      className={r.mutedCopy}
                      style={{ fontSize: `${studioPrefs.translationFontRem}rem` }}
                    >
                      {currentVerseItem.translationText}
                    </p>
                  ) : null}

                  {currentVerseItem.mutashabihat ? (
                    <div className={r.cueBox}>
                      <strong>
                        {currentVerseItem.mutashabihat.verseKey === "2:35" ||
                        currentVerseItem.mutashabihat.verseKey === "2:255" ||
                        currentVerseItem.mutashabihat.verseKey === "109:3"
                          ? "Parallel verse comparison"
                          : "Ayah transition cue"}
                        {" · "}cf. {currentVerseItem.mutashabihat.similarVerseKey}:
                      </strong>{" "}
                      {currentVerseItem.mutashabihat.note}
                    </div>
                  ) : null}
                </>
              ) : (
                <p className={r.mutedCopy}>Verse not available in this Surah slice.</p>
              )}
            </div>

            {/* Honest Self-Assessment Grading */}
            <div className={r.ratingRow}>
              <span className={r.mutedCopy}>
                {recallLevel === "visible" || assistedInVerse
                  ? "Grading with assistance visible"
                  : "Grading unassisted recall from memory"}
              </span>

              <div className={r.ratingBtns}>
                <button
                  type="button"
                  onClick={() => handleGradeVerse("again")}
                  className={`${r.rateBtn} ${r.rateBtnAgain}`}
                >
                  Again
                </button>
                <button
                  type="button"
                  onClick={() => handleGradeVerse("hard")}
                  className={r.rateBtn}
                >
                  Hard
                </button>
                <button
                  type="button"
                  onClick={() => handleGradeVerse("good")}
                  className={`${r.rateBtn} ${r.rateBtnGood}`}
                >
                  Good
                </button>
                <button
                  type="button"
                  onClick={() => handleGradeVerse("mastered")}
                  className={`${r.rateBtn} ${r.rateBtnGood}`}
                >
                  Mastered
                </button>
              </div>
            </div>
          </section>
        )
      ) : (
        <>
          {/* Mode Navigation Tabs */}
          <nav className={r.tabBar} aria-label="Revision categories">
            {(
              [
                { id: "due", label: "Due Reviews", count: counts.dueCount },
                { id: "sabqi", label: "Recent (Sabqi)", count: counts.sabqiCount },
                {
                  id: "manzil",
                  label: "Long-Term (Manzil)",
                  count: counts.manzilAssessedCount + counts.declaredPortionCount,
                },
                { id: "weak", label: "Weak Verses", count: counts.weakCount },
                { id: "mistake-recovery", label: "Mistake Recovery", count: counts.mistakeCount },
                { id: "custom", label: "Custom Range", count: null },
                {
                  id: "inventory",
                  label: "Memorised Inventory",
                  count: counts.declaredPortionCount,
                },
              ] as Array<{ id: RevisionTab; label: string; count: number | null }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`${r.tabBtn} ${activeTab === tab.id ? r.tabBtnActive : ""}`}
              >
                <span>{tab.label}</span>
                {tab.count !== null ? <span className={r.countBadge}>{tab.count}</span> : null}
              </button>
            ))}
          </nav>

          {/* Inventory Manager Tab */}
          {activeTab === "inventory" ? (
            <section className={r.panel} aria-label="Self-reported memorisation inventory">
              <div className={r.panelHeader}>
                <div>
                  <h2 className={r.panelTitle}>Previously Memorised Quran Inventory</h2>
                  <p className={r.mutedCopy}>
                    Declare full Juz, Surahs, or ayah ranges you already memorised before using
                    Safh. Stored separately from assessed retention — never fabricates historical
                    reviews or dumps thousands of overdue tasks.
                  </p>
                </div>
              </div>

              <div className={r.controlRow}>
                {(["juz", "surah", "range"] as const).map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => setInvAddKind(kind)}
                    className={`${r.secondaryBtn} ${
                      invAddKind === kind ? r.secondaryBtnActive : ""
                    }`}
                  >
                    {kind === "juz"
                      ? "Full Juz"
                      : kind === "surah"
                        ? "Complete Surah"
                        : "Partial Surah Range"}
                  </button>
                ))}
              </div>

              <div className={r.controlRow}>
                {invAddKind === "juz" ? (
                  <select
                    aria-label="Choose Juz to declare memorised"
                    value={invJuz}
                    onChange={(e) => setInvJuz(Number(e.target.value))}
                    className={r.selectInput}
                  >
                    {JUZ_SUMMARY_RANGES.map(([, title], idx) => (
                      <option key={idx + 1} value={idx + 1}>
                        Juz {idx + 1} · {title}
                      </option>
                    ))}
                  </select>
                ) : (
                  <>
                    <select
                      aria-label="Choose Surah to declare memorised"
                      value={invChapterId}
                      onChange={(e) => setInvChapterId(Number(e.target.value))}
                      className={r.selectInput}
                    >
                      {QURAN_SURAH_META.map((surah) => (
                        <option key={surah.id} value={surah.id}>
                          {surah.id}. {surah.nameSimple} ({surah.versesCount} ayahs)
                        </option>
                      ))}
                    </select>
                    {invAddKind === "range" ? (
                      <>
                        <label className={r.mutedCopy}>
                          From{" "}
                          <input
                            type="number"
                            min={1}
                            max={QURAN_SURAH_META[invChapterId - 1]?.versesCount ?? 286}
                            value={invStartVerse}
                            onChange={(e) => setInvStartVerse(Number(e.target.value) || 1)}
                            className={r.numInput}
                          />
                        </label>
                        <label className={r.mutedCopy}>
                          To{" "}
                          <input
                            type="number"
                            min={1}
                            max={QURAN_SURAH_META[invChapterId - 1]?.versesCount ?? 286}
                            value={invEndVerse}
                            onChange={(e) => setInvEndVerse(Number(e.target.value) || 1)}
                            className={r.numInput}
                          />
                        </label>
                      </>
                    ) : null}
                  </>
                )}

                <button type="button" onClick={handleAddPortion} className={r.primaryBtn}>
                  <Plus size={16} />
                  <span>Add to Inventory</span>
                </button>
              </div>

              {inventory.portions.length === 0 ? (
                <p className={r.mutedCopy}>
                  No self-reported portions added yet. Add a Juz or Surah above to feed your
                  manageable daily Manzil revision queue.
                </p>
              ) : (
                <div className={r.inventoryList}>
                  {inventory.portions.map((portion) => (
                    <div key={portion.id} className={r.inventoryRow}>
                      <div>
                        <strong style={{ color: "var(--text-primary)", fontSize: "0.92rem" }}>
                          {portion.label}
                        </strong>
                        <div className={r.metricHint}>Self-reported · Separate from assessed history</div>
                      </div>
                      <div className={r.controlRow}>
                        <button
                          type="button"
                          onClick={() =>
                            startRevisionSession(
                              "manzil",
                              portion.chapterId ?? undefined,
                            )
                          }
                          className={r.secondaryBtn}
                        >
                          <span>Revise Slice</span>
                          <ArrowRight size={14} />
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove ${portion.label}`}
                          onClick={() => {
                            onUpdateInventory(removeDeclaredPortion(inventory, portion.id));
                            onNotice("Removed portion from inventory.", "success");
                          }}
                          className={r.secondaryBtn}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          ) : (
            /* Selected Revision Queue Launch Card */
            <section className={r.panel} aria-label="Start revision session">
              <div className={r.panelHeader}>
                <div>
                  <h2 className={r.panelTitle}>
                    {activeTab === "due"
                      ? "Due Spaced Reviews"
                      : activeTab === "sabqi"
                        ? `Recent Memorisation · Sabqi (Last ${revPrefs.sabqiWindowDays} Days)`
                        : activeTab === "manzil"
                          ? "Long-Term Revision · Manzil"
                          : activeTab === "weak"
                            ? "Weak Verses (Below 60% Recall)"
                            : activeTab === "mistake-recovery"
                              ? "Mistake Recovery Queue"
                              : "Custom Revision Range"}
                  </h2>
                  <p className={r.mutedCopy}>
                    {activeTab === "due"
                      ? "Verses scheduled for review today based on your previous honest self-assessments."
                      : activeTab === "sabqi"
                        ? `Strengthens verses studied within the last ${revPrefs.sabqiWindowDays} days before they fade.`
                        : activeTab === "manzil"
                          ? "Rotates assessed long-term ayahs plus bounded daily batches from your self-reported Juz/Surah inventory."
                          : activeTab === "weak"
                            ? "Only verses explicitly graded below 60% or rated Again appear here — unassessed ayahs are never marked weak."
                            : activeTab === "mistake-recovery"
                              ? "Verses flagged from Memory Lab mistakes awaiting clean unassisted recall."
                              : "Pick any Surah range or Juz for a focused unassisted or assisted revision session."}
                  </p>
                </div>
              </div>

              {activeTab === "custom" ? (
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  <div className={r.controlRow}>
                    <button
                      type="button"
                      onClick={() => setCustomKind("surah")}
                      className={`${r.secondaryBtn} ${
                        customKind === "surah" ? r.secondaryBtnActive : ""
                      }`}
                    >
                      By Surah &amp; Ayah Range
                    </button>
                    <button
                      type="button"
                      onClick={() => setCustomKind("juz")}
                      className={`${r.secondaryBtn} ${
                        customKind === "juz" ? r.secondaryBtnActive : ""
                      }`}
                    >
                      By Juz (1–30)
                    </button>
                  </div>

                  {customKind === "surah" ? (
                    <div className={r.controlRow}>
                      <select
                        aria-label="Custom Surah selection"
                        value={customChapterId}
                        onChange={(e) => setCustomChapterId(Number(e.target.value))}
                        className={r.selectInput}
                      >
                        {QURAN_SURAH_META.map((surah) => (
                          <option key={surah.id} value={surah.id}>
                            {surah.id}. {surah.nameSimple} ({surah.versesCount} ayahs)
                          </option>
                        ))}
                      </select>
                      <label className={r.mutedCopy}>
                        Start{" "}
                        <input
                          type="number"
                          min={1}
                          max={QURAN_SURAH_META[customChapterId - 1]?.versesCount ?? 286}
                          value={customStartVerse}
                          onChange={(e) => setCustomStartVerse(Number(e.target.value) || 1)}
                          className={r.numInput}
                        />
                      </label>
                      <label className={r.mutedCopy}>
                        End{" "}
                        <input
                          type="number"
                          min={1}
                          max={QURAN_SURAH_META[customChapterId - 1]?.versesCount ?? 286}
                          value={customEndVerse}
                          onChange={(e) => setCustomEndVerse(Number(e.target.value) || 1)}
                          className={r.numInput}
                        />
                      </label>
                    </div>
                  ) : (
                    <div className={r.controlRow}>
                      <select
                        aria-label="Custom Juz selection"
                        value={customJuz}
                        onChange={(e) => setCustomJuz(Number(e.target.value))}
                        className={r.selectInput}
                      >
                        {JUZ_SUMMARY_RANGES.map(([rangeLabel, title], idx) => (
                          <option key={idx + 1} value={idx + 1}>
                            Juz {idx + 1} · {title} ({rangeLabel})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              ) : null}

              {previewQueue && previewQueue.targets.length > 0 ? (
                <div className={r.panelHeader}>
                  <span className={r.mutedCopy}>
                    Next session ready:{" "}
                    <strong>
                      {QURAN_SURAH_META[previewQueue.primaryChapterId - 1]?.nameSimple}
                    </strong>{" "}
                    · {previewQueue.targets.length} ayah
                    {previewQueue.targets.length === 1 ? "" : "s"} in queue (capped at{" "}
                    {revPrefs.dailyRevisionCapacity} per session)
                  </span>

                  <div className={r.controlRow}>
                    {activeTab === "mistake-recovery" ? (
                      <Link href="/exam" className={r.secondaryBtn}>
                        <Sparkles size={15} />
                        <span>Open in Memory Lab</span>
                      </Link>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => startRevisionSession(activeTab)}
                      className={r.primaryBtn}
                    >
                      <RotateCcw size={15} />
                      <span>Start Revision Session</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className={r.controlRow}>
                  <span className={r.mutedCopy}>
                    {activeTab === "manzil"
                      ? "No long-term items yet. Add a Juz or Surah under Memorised Inventory, or complete spaced reviews in Hifz Studio."
                      : activeTab === "mistake-recovery"
                        ? "No unresolved Memory Lab mistakes queued right now."
                        : "No ayahs currently waiting in this queue."}
                  </span>
                  {activeTab === "manzil" ? (
                    <button
                      type="button"
                      onClick={() => setActiveTab("inventory")}
                      className={r.secondaryBtn}
                    >
                      <Layers size={15} />
                      <span>Declare Memorised Inventory</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onOpenHifzStudio(activeChapterId || 67, 1)}
                      className={r.secondaryBtn}
                    >
                      <BookOpen size={15} />
                      <span>Study in Hifz Studio</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveTab("custom")}
                    className={r.secondaryBtn}
                  >
                    <Headphones size={15} />
                    <span>Pick Custom Range</span>
                  </button>
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}

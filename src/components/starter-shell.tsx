"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";

import { starterConfig } from "../../starter.config";
import AppShell from "@/components/shell/AppShell";
import PersonalProgressView from "@/components/progress/PersonalProgressView";
import SafhCirclesView from "@/components/SafhCirclesView";
import SafhExamView from "@/components/SafhExamView";
import SafhHifzStudio from "@/components/SafhHifzStudio";
import SafhOasisView from "@/components/SafhOasisView";
import SafhRoomsView from "@/components/SafhRoomsView";
import TodayView from "@/components/today/TodayView";
import { normalizeRoomId } from "@/lib/hifz-rooms";
import { getLocalDateKey, QURAN_SURAH_META } from "@/lib/hifz-analytics";
import type { ExerciseAttemptRecord } from "@/lib/hifz-exam";
import {
  buildAdaptiveDailyPlan,
  DAILY_PLAN_STORAGE_KEY,
  type DailyPlanState,
  type LearnerProfileId,
} from "@/lib/progress/daily-plan";
import {
  applyRewardEvent,
  commitOasisMutation,
  createFreshDailyState,
  loadOrMigrateOasisState,
  recordDhikrRepetition,
  recordHadithRead,
  recordListeningProgress,
  recordStudiedAyahProgress,
  rolloverIfNewDay,
  subscribeOasisCrossTab,
  undoLastDhikrRepetition,
  updateHistoricalTreePersonalization,
  updateTodayTreePersonalization,
} from "@/lib/oasis/daily-engine";
import {
  buildExamSessionEventId,
  buildHifzSessionEventId,
  buildKhatamJuzEventId,
  buildRevisionBatchEventId,
  type RewardEventInput,
} from "@/lib/oasis/reward-policy";
import type { OasisStateV3 } from "@/lib/oasis/types";
import {
  applyCircleSliceAction,
  computeKhatamGoalPlan,
  computeNextSm2Review,
  createOpenKhatamCircle,
  getCircleStats,
  getJuzStartChapterId,
  normalizeCircleId,
  RAMADAN_HIFZ_PRESETS,
  type KhatamCircleState,
  type ReviewRating,
  type Sm2ReviewOptions,
  type VerseReviewRecord,
} from "@/lib/hifz-engine";
import {
  buildGoalPayload,
  buildPreferencesPayload,
  getAuthActionView,
  getCollectionLabel,
  getListView,
  getReaderLoadingView,
  getRouteAccess,
  getUserProfileView,
  getDisplayRows,
  type StarterRoute,
} from "@/lib/page-model";
import type { BootstrapPayload, ReaderPayload, SearchItem } from "@/lib/types";

import styles from "./starter-shell.module.css";

type ToastType = "error" | "success";

interface Notice {
  message: string;
  type: ToastType;
}

interface SearchPayload {
  error: string | null;
  navigationItems: SearchItem[];
  query: string;
  verseItems: SearchItem[];
}

interface MutationResult<T = unknown> {
  data?: T;
  deletedId?: string;
  item?: T;
  message?: string;
  ok?: boolean;
  signedOut?: boolean;
}

const fetchJson = async <T,>(url: string): Promise<T> => {
  const response = await fetch(url, { credentials: "include" });
  const payload = (await response.json().catch(() => ({}))) as T;
  if (!response.ok) {
    throw payload;
  }
  return payload;
};

const mutationRequest = async <T,>(
  url: string,
  method: "DELETE" | "POST",
  body?: Record<string, unknown>,
): Promise<MutationResult<T>> => {
  const response = await fetch(url, {
    body: body ? JSON.stringify(body) : undefined,
    credentials: "include",
    headers: body ? { "content-type": "application/json" } : undefined,
    method,
  });

  const payload = (await response.json().catch(() => ({}))) as MutationResult<T>;
  if (!response.ok) {
    throw payload;
  }
  return payload;
};

const cx = (...classNames: Array<string | false | null | undefined>): string =>
  classNames.filter(Boolean).join(" ");

const getErrorMessage = (error: unknown, fallback: string): string => {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message) return message;
  }
  return fallback;
};

const getRouteFromPathname = (pathname: string): StarterRoute => {
  if (pathname.startsWith("/today")) return "today";
  if (pathname.startsWith("/progress")) return "progress";
  if (pathname.startsWith("/exam")) return "exam";
  if (pathname.startsWith("/oasis")) return "oasis";
  if (pathname.startsWith("/circles")) return "circles";
  if (pathname.startsWith("/read")) return "reader";
  if (pathname.startsWith("/search")) return "search";
  if (pathname.startsWith("/library")) return "library";
  if (pathname.startsWith("/goals")) return "goals";
  if (pathname.startsWith("/reflect")) return "reflect";
  if (pathname.startsWith("/settings")) return "settings";
  return "home";
};

const STORAGE_KEYS = {
  reviews: "safh_hifz_reviews_v1",
  drops: "safh_oasis_drops_v1",
  circle: "safh_khatam_circle_v1",
  circleId: "safh_khatam_circle_id_v1",
  participant: "safh_circle_participant_v1",
  theme: "safh_theme_v1",
  streak: "safh_streak_v1",
  streakDate: "safh_streak_date_v1",
  khatamDays: "safh_khatam_days_v1",
  roomId: "safh_room_id_v1",
  examAccuracy: "safh_exam_accuracy_v1",
  activityLog: "safh_activity_log_v1",
  lastStudied: "safh_last_studied_v1",
  exerciseAttempts: "safh_exercise_attempts_v1",
  accountOwner: "safh_account_owner_v1",
} as const;

export default function StarterShell() {
  const params = useParams<{ chapterId?: string }>();
  const pathname = usePathname();
  const router = useRouter();
  const route = useMemo(() => getRouteFromPathname(pathname), [pathname]);
  const activeReaderChapterId = route === "reader" ? params?.chapterId ?? "1" : "1";

  const {
    data,
    error: bootstrapError,
    isLoading,
    mutate,
  } = useSWR<BootstrapPayload>("/api/bootstrap", fetchJson, {
    revalidateOnFocus: false,
  });

  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [activeHifzChapterId, setActiveHifzChapterId] = useState(
    () => Number(starterConfig.defaults.chapterId) || 67,
  );
  const [reviews, setReviews] = useState<Record<string, VerseReviewRecord>>({});
  const [resumeTargetVerse, setResumeTargetVerse] = useState<number | null>(null);
  const [lastStudied, setLastStudied] = useState<{
    chapterId: number;
    nameSimple: string;
    verseNumber: number;
  } | null>(null);
  const [exerciseAttempts, setExerciseAttempts] = useState<ExerciseAttemptRecord[]>([]);
  const [dailyPlan, setDailyPlan] = useState<DailyPlanState>(() =>
    buildAdaptiveDailyPlan({
      date: getLocalDateKey(),
      profile: "active-hifz",
      budgetMinutes: 15,
      activeChapterId: Number(starterConfig.defaults.chapterId) || 67,
      reviews: {},
    }),
  );
  const [shellFocusMode, setShellFocusMode] = useState(false);
  const [oasisState, setOasisState] = useState<OasisStateV3>(() => createFreshDailyState());
  const [waterPulseKey, setWaterPulseKey] = useState(0);
  const [streakDays, setStreakDays] = useState(0);
  const [khatamTargetDays, setKhatamTargetDays] = useState(10);
  const [circlesTab, setCirclesTab] = useState<"rooms" | "khatam">("rooms");
  const [oasisTab, setOasisTab] = useState<"sanctuary" | "analytics">("sanctuary");
  const [activityLog, setActivityLog] = useState<Record<string, number>>({});
  const [roomId, setRoomId] = useState("ramadan-hifz-room");
  const [circleId, setCircleId] = useState("ramadan-khatam");
  const [circleNameHint, setCircleNameHint] = useState("");
  const [examAccuracy, setExamAccuracy] = useState(0);
  const [circle, setCircle] = useState<KhatamCircleState>(() =>
    createOpenKhatamCircle("ramadan-khatam", "Ramadan Khatam Circle"),
  );
  const [participantName, setParticipantName] = useState("Guest Memorizer");

  const [searchInput, setSearchInput] = useState("Al-Mulk");
  const [searchQuery, setSearchQuery] = useState("Al-Mulk");
  const [readerChapter, setReaderChapter] = useState(activeReaderChapterId);
  const [noteVerseKey, setNoteVerseKey] = useState("1:1");
  const [noteBody, setNoteBody] = useState("");
  const [bookmarkChapter, setBookmarkChapter] = useState("1");
  const [bookmarkVerse, setBookmarkVerse] = useState("1");
  const [collectionName, setCollectionName] = useState("");
  const [reflectionVerseKey, setReflectionVerseKey] = useState("1:1");
  const [reflectionBody, setReflectionBody] = useState("");
  const [goalCategory, setGoalCategory] = useState("QURAN");
  const [goalPeriod, setGoalPeriod] = useState("daily");
  const [goalTargetAmount, setGoalTargetAmount] = useState("2");
  const [goalType, setGoalType] = useState("PAGES");
  const [preferenceFontSize, setPreferenceFontSize] = useState("3");
  const [preferenceMushafLines, setPreferenceMushafLines] = useState("15");
  const [preferenceReciter, setPreferenceReciter] = useState("7");

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem(STORAGE_KEYS.theme);
      if (savedTheme === "light" || savedTheme === "dark") {
        setTheme(savedTheme);
        document.documentElement.setAttribute("data-theme", savedTheme);
      }

      const savedReviews = localStorage.getItem(STORAGE_KEYS.reviews);
      if (savedReviews) {
        setReviews(JSON.parse(savedReviews) as Record<string, VerseReviewRecord>);
      }

      const hydratedOasis = loadOrMigrateOasisState(new Date());
      setOasisState(hydratedOasis);

      const savedStreak = localStorage.getItem(STORAGE_KEYS.streak);
      if (savedStreak && Number.isFinite(Number(savedStreak))) {
        setStreakDays(Math.max(0, Math.floor(Number(savedStreak))));
      }

      const savedKhatamDays = localStorage.getItem(STORAGE_KEYS.khatamDays);
      if (savedKhatamDays && Number.isFinite(Number(savedKhatamDays))) {
        setKhatamTargetDays(Math.max(1, Math.min(60, Number(savedKhatamDays))));
      }

      const savedParticipant = localStorage.getItem(STORAGE_KEYS.participant);
      if (savedParticipant) {
        setParticipantName(savedParticipant);
      }

      const savedRoomId = localStorage.getItem(STORAGE_KEYS.roomId);
      if (savedRoomId) {
        setRoomId(normalizeRoomId(savedRoomId));
      }

      const savedCircleId = localStorage.getItem(STORAGE_KEYS.circleId);
      if (savedCircleId) {
        setCircleId(normalizeCircleId(savedCircleId));
      }

      const savedExamAcc = localStorage.getItem(STORAGE_KEYS.examAccuracy);
      if (savedExamAcc && Number.isFinite(Number(savedExamAcc))) {
        setExamAccuracy(Math.max(0, Math.min(100, Number(savedExamAcc))));
      }

      const savedActivity = localStorage.getItem(STORAGE_KEYS.activityLog);
      if (savedActivity) {
        setActivityLog(JSON.parse(savedActivity) as Record<string, number>);
      }

      const savedLastStudied = localStorage.getItem(STORAGE_KEYS.lastStudied);
      const parsedLast = savedLastStudied
        ? (JSON.parse(savedLastStudied) as {
            chapterId?: number;
            nameSimple?: string;
            verseNumber?: number;
          })
        : null;
      const hydratedLast =
        parsedLast?.chapterId && parsedLast?.verseNumber
          ? {
              chapterId: parsedLast.chapterId,
              nameSimple:
                parsedLast.nameSimple ??
                QURAN_SURAH_META[parsedLast.chapterId - 1]?.nameSimple ??
                `Surah ${parsedLast.chapterId}`,
              verseNumber: parsedLast.verseNumber,
            }
          : null;
      if (hydratedLast) {
        setLastStudied(hydratedLast);
      }

      const savedAttemptsRaw = localStorage.getItem(STORAGE_KEYS.exerciseAttempts);
      if (savedAttemptsRaw) {
        const parsedAttempts = JSON.parse(savedAttemptsRaw) as ExerciseAttemptRecord[];
        if (Array.isArray(parsedAttempts)) {
          setExerciseAttempts(parsedAttempts);
        }
      }

      const todayKeyForPlan = getLocalDateKey();
      const savedPlanRaw = localStorage.getItem(DAILY_PLAN_STORAGE_KEY);
      if (savedPlanRaw) {
        const parsedPlan = JSON.parse(savedPlanRaw) as DailyPlanState;
        if (parsedPlan && parsedPlan.date === todayKeyForPlan && Array.isArray(parsedPlan.items)) {
          setDailyPlan(parsedPlan);
        } else if (parsedPlan) {
          const freshPlan = buildAdaptiveDailyPlan({
            date: todayKeyForPlan,
            profile: parsedPlan.profile ?? "active-hifz",
            budgetMinutes: parsedPlan.budgetMinutes ?? 15,
            activeChapterId: hydratedLast?.chapterId ?? activeHifzChapterId,
            lastStudied: hydratedLast,
            reviews: savedReviews ? (JSON.parse(savedReviews) as Record<string, VerseReviewRecord>) : {},
          });
          setDailyPlan(freshPlan);
          localStorage.setItem(DAILY_PLAN_STORAGE_KEY, JSON.stringify(freshPlan));
        }
      } else {
        const initialPlan = buildAdaptiveDailyPlan({
          date: todayKeyForPlan,
          profile: "active-hifz",
          budgetMinutes: 15,
          activeChapterId: hydratedLast?.chapterId ?? activeHifzChapterId,
          lastStudied: hydratedLast,
          reviews: savedReviews ? (JSON.parse(savedReviews) as Record<string, VerseReviewRecord>) : {},
        });
        setDailyPlan(initialPlan);
      }

      const searchParams = new URLSearchParams(window.location.search);
      if (searchParams.get("tab") === "analytics") {
        setOasisTab("analytics");
      }
      const urlRoomId = searchParams.get("room");
      const urlCircleId = searchParams.get("circle");
      const urlCircleName = searchParams.get("name");
      const savedCircle = localStorage.getItem(STORAGE_KEYS.circle);

      if (urlRoomId) {
        const cleanedRoom = normalizeRoomId(urlRoomId);
        setRoomId(cleanedRoom);
        setCirclesTab("rooms");
        localStorage.setItem(STORAGE_KEYS.roomId, cleanedRoom);
      } else if (urlCircleId) {
        const cleanedCircle = normalizeCircleId(urlCircleId);
        setCircleId(cleanedCircle);
        if (urlCircleName) {
          setCircleNameHint(urlCircleName.trim());
        }
        setCirclesTab("khatam");
        localStorage.setItem(STORAGE_KEYS.circleId, cleanedCircle);
      }

      if (urlCircleId) {
        const cleanedCircle = normalizeCircleId(urlCircleId);
        if (savedCircle) {
          const parsed = JSON.parse(savedCircle) as KhatamCircleState;
          if (parsed.id === cleanedCircle) {
            setCircle(parsed);
            return;
          }
        }
        setCircle(
          createOpenKhatamCircle(
            cleanedCircle,
            urlCircleName || undefined,
          ),
        );
      } else if (savedCircle) {
        setCircle(JSON.parse(savedCircle) as KhatamCircleState);
      }
    } catch {
      // Ignore storage parsing errors
    }
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeOasisCrossTab((remote) => {
      setOasisState(remote);
    });
    const checkRollover = () => {
      setOasisState((prev) => rolloverIfNewDay(prev, new Date()));
    };
    const handleVisibility = () => {
      if (!document.hidden) checkRollover();
    };
    document.addEventListener("visibilitychange", handleVisibility);
    const interval = window.setInterval(checkRollover, 60_000);
    return () => {
      unsubscribe();
      document.removeEventListener("visibilitychange", handleVisibility);
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    if (route === "oasis" && typeof window !== "undefined") {
      const tabParam = new URLSearchParams(window.location.search).get("tab");
      setOasisTab(tabParam === "analytics" ? "analytics" : "sanctuary");
    }
    if (route !== "oasis" && route !== "exam" && route !== "home") {
      setShellFocusMode(false);
    }
  }, [route, pathname]);

  // Keep Today & Personal Progress fresh with Hifz Studio / Memory Lab writes across route transitions
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (route === "today" || route === "progress" || (route === "oasis" && oasisTab === "analytics")) {
      try {
        const rawLast = localStorage.getItem(STORAGE_KEYS.lastStudied);
        if (rawLast) {
          const p = JSON.parse(rawLast) as {
            chapterId?: number;
            nameSimple?: string;
            verseNumber?: number;
          };
          if (p.chapterId && p.verseNumber) {
            setLastStudied({
              chapterId: p.chapterId,
              nameSimple:
                p.nameSimple ??
                QURAN_SURAH_META[p.chapterId - 1]?.nameSimple ??
                `Surah ${p.chapterId}`,
              verseNumber: p.verseNumber,
            });
          }
        }
        const rawAtt = localStorage.getItem(STORAGE_KEYS.exerciseAttempts);
        if (rawAtt) {
          const parsed = JSON.parse(rawAtt) as ExerciseAttemptRecord[];
          if (Array.isArray(parsed)) setExerciseAttempts(parsed);
        }
      } catch {
        // Ignore storage read errors
      }
    }
  }, [route, oasisTab]);

  // Isolate user-scoped progress if a user explicitly switches to a different signed-in Quran ID
  useEffect(() => {
    if (!data?.isLoggedIn || typeof window === "undefined") return;
    const info = data.userInfo?.data as Record<string, unknown> | undefined;
    const nextOwner =
      (typeof info?.sub === "string" && info.sub) ||
      (typeof info?.email === "string" && info.email) ||
      null;
    if (!nextOwner) return;
    try {
      const prevOwner = localStorage.getItem(STORAGE_KEYS.accountOwner);
      if (prevOwner && prevOwner !== nextOwner) {
        localStorage.removeItem(STORAGE_KEYS.reviews);
        localStorage.removeItem(STORAGE_KEYS.lastStudied);
        localStorage.removeItem(STORAGE_KEYS.exerciseAttempts);
        localStorage.removeItem(DAILY_PLAN_STORAGE_KEY);
        localStorage.removeItem("safh_oasis_state_v3");
        setReviews({});
        setLastStudied(null);
        setExerciseAttempts([]);
        setOasisState(createFreshDailyState(new Date()));
      }
      localStorage.setItem(STORAGE_KEYS.accountOwner, nextOwner);
    } catch {
      // Ignore storage access failure
    }
  }, [data?.isLoggedIn, data?.userInfo?.data]);

  const persistDailyPlan = (next: DailyPlanState) => {
    setDailyPlan(next);
    try {
      localStorage.setItem(DAILY_PLAN_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage failure
    }
  };

  const regenerateDailyPlan = (
    profile: LearnerProfileId = dailyPlan.profile,
    budgetMinutes: number = dailyPlan.budgetMinutes,
  ) => {
    const next = buildAdaptiveDailyPlan({
      date: oasisState.today.date,
      profile,
      budgetMinutes,
      activeChapterId: activeHifzChapterId,
      lastStudied,
      reviews,
    });
    persistDailyPlan(next);
  };

  const handleTogglePlanItem = (
    itemId: string,
    status: "completed" | "skipped" | "pending",
  ) => {
    persistDailyPlan({
      ...dailyPlan,
      items: dailyPlan.items.map((item) =>
        item.id === itemId ? { ...item, status } : item,
      ),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleMovePlanItem = (itemId: string, direction: "up" | "down") => {
    const idx = dailyPlan.items.findIndex((i) => i.id === itemId);
    if (idx < 0) return;
    const swapIdx = direction === "up" ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= dailyPlan.items.length) return;
    const nextItems = [...dailyPlan.items];
    const tmp = nextItems[idx]!;
    nextItems[idx] = nextItems[swapIdx]!;
    nextItems[swapIdx] = tmp;
    persistDailyPlan({
      ...dailyPlan,
      items: nextItems,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleResumeStudioAt = (chapterId: number, verseNumber = 1) => {
    const surahName =
      QURAN_SURAH_META[chapterId - 1]?.nameSimple ?? `Surah ${chapterId}`;
    setActiveHifzChapterId(chapterId);
    setResumeTargetVerse(verseNumber);
    const nextLast = { chapterId, nameSimple: surahName, verseNumber };
    setLastStudied(nextLast);
    try {
      localStorage.setItem(STORAGE_KEYS.lastStudied, JSON.stringify(nextLast));
    } catch {
      // Ignore
    }
    router.push("/");
  };
  useEffect(() => {
    if (!data?.isLoggedIn) return;

    const info = data.userInfo?.data;
    if (info && participantName === "Guest Memorizer") {
      const displayName =
        (typeof info.name === "string" && info.name.trim()) ||
        (typeof info.first_name === "string" && info.first_name.trim()) ||
        (typeof info.firstName === "string" && info.firstName.trim()) ||
        (typeof info.email === "string" && info.email.split("@")[0]) ||
        "";
      if (displayName) {
        setParticipantName(displayName);
        try {
          localStorage.setItem(STORAGE_KEYS.participant, displayName);
        } catch {
          // Ignore
        }
      }
    }

    const remoteStreak = data.streakSummary?.currentStreakDays;
    if (typeof remoteStreak === "number" && remoteStreak > streakDays) {
      setStreakDays(remoteStreak);
      try {
        localStorage.setItem(STORAGE_KEYS.streak, String(remoteStreak));
      } catch {
        // Ignore
      }
    }
  }, [
    data?.isLoggedIn,
    data?.userInfo?.data,
    data?.streakSummary?.currentStreakDays,
    participantName,
    streakDays,
  ]);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem(STORAGE_KEYS.theme, next);
    } catch {
      // Ignore
    }
  };

  const pushNotice = (
    message: string,
    type: ToastType = "success",
    sticky = false,
  ) => {
    setNotice({ message, type });
    if (sticky) return;
    window.setTimeout(() => {
      setNotice((current) =>
        current?.message === message && current.type === type ? null : current,
      );
    }, 6000);
  };

  const markDailyStreakActive = (): number => {
    const todayKey = getLocalDateKey();
    let alreadyLogged = false;
    try {
      if (localStorage.getItem(STORAGE_KEYS.streakDate) === todayKey) {
        alreadyLogged = true;
      }
    } catch {
      // Ignore
    }
    if (alreadyLogged) {
      return streakDays;
    }
    const nextStreak = streakDays + 1;
    setStreakDays(nextStreak);
    try {
      localStorage.setItem(STORAGE_KEYS.streak, String(nextStreak));
      localStorage.setItem(STORAGE_KEYS.streakDate, todayKey);
    } catch {
      // Ignore
    }
    return nextStreak;
  };

  const recordDailyActivity = (weight = 1) => {
    const todayKey = getLocalDateKey();
    setActivityLog((prev) => {
      const next = {
        ...prev,
        [todayKey]: Math.max(0, (prev[todayKey] ?? 0) + weight),
      };
      try {
        localStorage.setItem(STORAGE_KEYS.activityLog, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  };

  const awardOasisEvent = (
    event: RewardEventInput,
    successNotice?: string,
    countAsQuranActivity = true,
  ) => {
    if (countAsQuranActivity) {
      markDailyStreakActive();
      recordDailyActivity(1);
    }
    void commitOasisMutation((latest) => {
      const result = applyRewardEvent(latest, event, new Date());
      return { state: result.state, meta: result };
    }).then(({ state, meta }) => {
      setOasisState(state);
      if (meta.awardedDrops > 0) {
        setWaterPulseKey((k) => k + 1);
      }
      if (!meta.duplicate && meta.ineligible) {
        pushNotice("Complete the minimum activity requirement before logging Oasis progress.", "error");
        return;
      }
      if (!meta.duplicate && successNotice) {
        pushNotice(
          meta.awardedDrops > 0
            ? successNotice
            : `${event.summaryLabel} recorded (Today's tree is already 10/10).`,
          "success",
        );
      }
    });
  };

  const handleSelectDhikrPhrase = (phraseId: string) => {
    void commitOasisMutation((latest) => ({
      state: {
        ...latest,
        dhikr: { ...latest.dhikr, selectedPhraseId: phraseId },
      },
      meta: null,
    })).then(({ state }) => setOasisState(state));
  };

  const handleTapDhikr = () => {
    void commitOasisMutation((latest) => {
      const res = recordDhikrRepetition(latest, latest.dhikr.selectedPhraseId, new Date());
      return { state: res.state, meta: res };
    }).then(({ state, meta }) => {
      setOasisState(state);
      if (meta.awardedDrops > 0) {
        setWaterPulseKey((k) => k + 1);
        pushNotice(
          "33 repetitions completed (+1 daily tree drop in Jannah Oasis).",
          "success",
        );
      }
    });
  };

  const handleUndoDhikr = () => {
    void commitOasisMutation((latest) => ({
      state: undoLastDhikrRepetition(latest),
      meta: null,
    })).then(({ state }) => setOasisState(state));
  };

  const handleMarkHadithRead = (verseKey: string) => {
    void commitOasisMutation((latest) => {
      const res = recordHadithRead(latest, verseKey, new Date());
      return { state: res.state, meta: res };
    }).then(({ state, meta }) => {
      setOasisState(state);
      if (meta.awardedDrops > 0) {
        setWaterPulseKey((k) => k + 1);
        pushNotice(`Hadith reading for ${verseKey} logged (+1 Oasis drop).`, "success");
      } else if (!meta.duplicate) {
        pushNotice(`Hadith reading for ${verseKey} recorded in your activity ledger.`, "success");
      }
    });
  };

  const handleRecordListening = (input: {
    verseKey: string;
    deltaSeconds: number;
    ayahCompleted: boolean;
  }) => {
    void commitOasisMutation((latest) => {
      const res = recordListeningProgress(latest, input, new Date());
      return { state: res.state, meta: res.totalDropsAwarded };
    }).then(({ state, meta: awarded }) => {
      setOasisState(state);
      if (awarded > 0) {
        setWaterPulseKey((k) => k + 1);
        pushNotice(
          `Quran listening logged (+${awarded} Oasis drop${awarded > 1 ? "s" : ""}).`,
          "success",
        );
      }
    });
  };

  const handleUpdateTodayPersonalization = (patch: {
    customName?: string | null;
    privateIntention?: string | null;
  }) => {
    void commitOasisMutation((latest) => ({
      state: updateTodayTreePersonalization(latest, patch, new Date()),
      meta: null,
    })).then(({ state }) => {
      setOasisState(state);
      pushNotice("Saved private tree intention.", "success");
    });
  };

  const handleUpdateHistoricalPersonalization = (
    treeId: string,
    patch: { customName?: string | null; privateIntention?: string | null },
  ) => {
    void commitOasisMutation((latest) => ({
      state: updateHistoricalTreePersonalization(latest, treeId, patch, new Date()),
      meta: null,
    })).then(({ state }) => {
      setOasisState(state);
      pushNotice("Updated historical tree note.", "success");
    });
  };

  const handleLegacyExamDrops = (drops: number, label: string) => {
    if (drops <= 0) return;
    const todayKey = getLocalDateKey();
    awardOasisEvent(
      {
        eventId: buildExamSessionEventId(`compat-${todayKey}-${label.slice(0, 24)}`),
        category: "exam",
        meaningfulUnits: 3,
        summaryLabel: label,
      },
      label,
      true,
    );
  };

  const logReadingSessionIfSignedIn = (chapterNumber: number, verseNumber: number) => {
    if (!data?.isLoggedIn) return;
    fetch("/api/reading-sessions", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chapterNumber, verseNumber }),
    }).catch(() => {
      // Non-blocking background sync
    });
  };

  const handleRateVerse = (
    verseKey: string,
    rating: ReviewRating,
    options?: Sm2ReviewOptions,
  ) => {
    const existing = reviews[verseKey] ?? {
      verseKey,
      intervalDays: 0,
      easeFactor: 2.5,
      repetitions: 0,
      masteryPercent: 20,
      lastRatedAt: new Date().toISOString(),
      dueAt: new Date().toISOString(),
    };
    const { record, dropsEarned } = computeNextSm2Review(
      existing,
      rating,
      new Date(),
      options,
    );
    const updatedRecord: VerseReviewRecord = { ...record, verseKey };

    const nextReviews = { ...reviews, [verseKey]: updatedRecord };
    setReviews(nextReviews);
    try {
      localStorage.setItem(STORAGE_KEYS.reviews, JSON.stringify(nextReviews));
    } catch {
      // Ignore
    }

    const todayKey = getLocalDateKey();
    const ratedTodayCount = Object.values(nextReviews).filter(
      (r) => r.lastRatedAt.slice(0, 10) === todayKey,
    ).length;

    // Count distinct studied/recalled ayahs in the unified Oasis ledger (5 distinct -> +2 drops)
    void commitOasisMutation((latest) => {
      const res = recordStudiedAyahProgress(latest, verseKey, new Date());
      return { state: res.state, meta: res };
    }).then(({ state, meta }) => {
      setOasisState(state);
      if (meta.awardedDrops > 0) {
        setWaterPulseKey((k) => k + 1);
        pushNotice(
          "5 distinct studied ayahs reached (+2 daily Oasis drops)!",
          "success",
        );
      }
    });

    if (dropsEarned > 0) {
      const [chStr, vStr] = verseKey.split(":");
      if (rating === "good" || rating === "mastered") {
        logReadingSessionIfSignedIn(Number(chStr) || 1, Number(vStr) || 1);
      }
      markDailyStreakActive();
      recordDailyActivity(1);
      if (ratedTodayCount >= 2) {
        const batchIdx = Math.floor((ratedTodayCount - 2) / 4);
        awardOasisEvent(
          {
            eventId: buildRevisionBatchEventId(todayKey, `batch-${batchIdx}`),
            category: "revision",
            meaningfulUnits: ratedTodayCount,
            sourceRef: verseKey,
            summaryLabel: `Revision session (${ratedTodayCount} ayahs)`,
          },
          `${verseKey} rated "${rating}" · Revision milestone (+2 daily Oasis drops)`,
          false,
        );
      } else {
        pushNotice(`${verseKey} rated "${rating}" (next review in ${updatedRecord.intervalDays}d).`, "success");
      }
    } else {
      recordDailyActivity(1);
      pushNotice(`${verseKey} scheduled for quick re-test tomorrow.`, "success");
    }
  };

  const handleSaveStudioBookmark = async (chapterNumber: number, verseNumber: number) => {
    if (data?.isLoggedIn) {
      await submitJson("/api/bookmarks", "POST", {
        chapterNumber: String(chapterNumber),
        verseNumber: String(verseNumber),
      });
      return;
    }
    pushNotice(
      `Saved ${chapterNumber}:${verseNumber} locally. Sign in with Quran ID anytime to sync.`,
      "success",
    );
  };

  const handleSaveStudioNote = async (verseKey: string, body: string): Promise<boolean> => {
    if (!data?.isLoggedIn) {
      return false;
    }
    const saved = await submitJson("/api/notes", "POST", { body, verseKey });
    return Boolean(saved);
  };

  const persistCircle = (nextCircle: KhatamCircleState) => {
    setCircle(nextCircle);
    try {
      localStorage.setItem(STORAGE_KEYS.circle, JSON.stringify(nextCircle));
    } catch {
      // Ignore
    }
  };

  const postCircleAction = async (
    targetId: string,
    payload: Record<string, unknown>,
  ) => {
    try {
      const response = await fetch(`/api/circles/${encodeURIComponent(targetId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = (await response.json()) as {
        ok?: boolean;
        persistence?: "redis" | "file" | "memory";
        circle?: KhatamCircleState;
      };
      if (response.ok && result.circle) {
        persistCircle(result.circle);
        if (targetId === circleId) {
          await mutateCircle(
            {
              ok: true,
              persistence: result.persistence ?? "file",
              circle: result.circle,
            },
            { revalidate: false },
          );
        }
        return result.circle;
      }
    } catch {
      // Keep local update if offline
    }
    return null;
  };

  const handleClaimJuz = (juzNumber: number) => {
    const claimer = participantName.trim() || "Guest Memorizer";
    const optimistic = applyCircleSliceAction(activeCircle, {
      action: "claim",
      juzNumber,
      participantName: claimer,
    });
    persistCircle(optimistic);
    void postCircleAction(activeCircle.id, {
      action: "claim",
      juzNumber,
      participantName: claimer,
      circleName: activeCircle.name,
    });
    pushNotice(`Juz ${juzNumber} claimed for ${claimer}!`, "success");
  };

  const handleCompleteJuz = (juzNumber: number) => {
    const actor = participantName.trim() || "Guest Memorizer";
    const optimistic = applyCircleSliceAction(activeCircle, {
      action: "complete",
      juzNumber,
      participantName: actor,
    });
    persistCircle(optimistic);
    void postCircleAction(activeCircle.id, {
      action: "complete",
      juzNumber,
      participantName: actor,
      circleName: activeCircle.name,
    });
    logReadingSessionIfSignedIn(getJuzStartChapterId(juzNumber), 1);
    awardOasisEvent(
      {
        eventId: buildKhatamJuzEventId(activeCircle.id, juzNumber),
        category: "khatam",
        meaningfulUnits: 1,
        summaryLabel: `Juz ${juzNumber} completed`,
      },
      `Masha'Allah! Juz ${juzNumber} completed (+3 daily Oasis drops & Khatam progress synced!)`,
      true,
    );
  };

  const handleReleaseJuz = (juzNumber: number) => {
    const optimistic = applyCircleSliceAction(activeCircle, {
      action: "release",
      juzNumber,
    });
    persistCircle(optimistic);
    void postCircleAction(activeCircle.id, {
      action: "release",
      juzNumber,
      circleName: activeCircle.name,
    });
    pushNotice(`Juz ${juzNumber} released back to Open.`, "success");
  };

  const handleOpenJuzInStudio = (juzNumber: number) => {
    const chapterId = getJuzStartChapterId(juzNumber);
    setActiveHifzChapterId(chapterId);
    pushNotice(`Directed to Juz ${juzNumber} (Surah ${chapterId}) in Hifz Studio.`, "success");
    router.push("/", { scroll: false });
  };

  const handleChangeKhatamTargetDays = (days: number) => {
    const safeDays = Math.max(1, Math.min(60, Math.floor(days)));
    setKhatamTargetDays(safeDays);
    try {
      localStorage.setItem(STORAGE_KEYS.khatamDays, String(safeDays));
    } catch {
      // Ignore
    }
  };

  const handleSyncKhatamGoal = async (dailyPagesTarget: number) => {
    const safePages = Math.max(1, Math.round(dailyPagesTarget));
    setGoalCategory("QURAN");
    setGoalPeriod("daily");
    setGoalTargetAmount(String(safePages));
    setGoalType("PAGES");

    if (!data?.isLoggedIn) {
      pushNotice(
        `Khatam Goal pace set to ${safePages} pages/day locally. Sign in with Quran ID to sync to your account!`,
        "success",
      );
      return;
    }

    await submitJson("/api/goals", "POST", {
      payload: {
        category: "QURAN",
        period: "daily",
        targetAmount: safePages,
        type: "PAGES",
      },
    });
  };

  const handleSelectCircleCode = async (codeOrName: string, displayTitle?: string) => {
    const cleanedId = normalizeCircleId(codeOrName);
    setCircleId(cleanedId);
    setCircleNameHint(displayTitle ?? "");
    try {
      localStorage.setItem(STORAGE_KEYS.circleId, cleanedId);
    } catch {
      // Ignore
    }

    const synced = await postCircleAction(cleanedId, {
      action: "create-circle",
      circleName: displayTitle,
      organizer: participantName.trim() || "Circle Organizer",
    });

    const finalCircle =
      synced ?? createOpenKhatamCircle(cleanedId, displayTitle, participantName);
    persistCircle(finalCircle);

    if (typeof window !== "undefined") {
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.set("circle", finalCircle.id);
      nextUrl.searchParams.set("name", finalCircle.name);
      window.history.replaceState({}, "", nextUrl.toString());
    }
    pushNotice(
      `Joined synced Khatam Circle "${finalCircle.name}" (code: ${finalCircle.id})!`,
      "success",
    );
  };

  const authAction = getAuthActionView(data ?? null);
  const routeAccess = getRouteAccess(route, data ?? null);
  const profileView = getUserProfileView(data ?? null);
  const notesView = getListView("note", data?.notes);
  const bookmarksView = getListView("bookmark", data?.bookmarks);
  const collectionsView = getListView("collection", data?.collections);
  const goalRows = getDisplayRows(data?.goals?.data);
  const preferenceRows = getDisplayRows(data?.preferences?.data);
  const userInfoRows = getDisplayRows(data?.userInfo?.data);
  const idTokenRows = getDisplayRows(data?.idTokenSummary);
  const quranReflectProfileRows = getDisplayRows(data?.quranReflect?.profile.data);

  const {
    data: searchData,
    error: searchError,
    isLoading: isSearchLoading,
  } = useSWR<SearchPayload>(
    route === "search" && searchQuery
      ? `/api/search?query=${encodeURIComponent(searchQuery)}`
      : null,
    fetchJson,
    { keepPreviousData: true, revalidateOnFocus: false },
  );

  const {
    data: circleApiData,
    isValidating: isSyncingCircle,
    mutate: mutateCircle,
  } = useSWR<{
    ok: boolean;
    persistence: "redis" | "file" | "memory";
    circle: KhatamCircleState;
  }>(
    route === "circles"
      ? `/api/circles/${encodeURIComponent(circleId)}${
          circleNameHint ? `?name=${encodeURIComponent(circleNameHint)}` : ""
        }`
      : null,
    fetchJson,
    { refreshInterval: 6000 },
  );

  const activeCircle = circleApiData?.circle ?? circle;

  useEffect(() => {
    if (circleApiData?.circle) {
      setCircle(circleApiData.circle);
      try {
        localStorage.setItem(STORAGE_KEYS.circle, JSON.stringify(circleApiData.circle));
      } catch {
        // Ignore
      }
    }
  }, [circleApiData?.circle]);

  const {
    data: readerData,
    error: readerError,
    isLoading: isReaderLoading,
    isValidating: isReaderValidating,
  } = useSWR<ReaderPayload>(
    route === "reader"
      ? `/api/reader/${encodeURIComponent(activeReaderChapterId || "1")}`
      : null,
    fetchJson,
    { keepPreviousData: true, revalidateOnFocus: false },
  );

  const readerView = getReaderLoadingView({
    hasError: Boolean(readerError),
    hasReaderResult: Boolean(readerData),
    isLoading: isReaderLoading || isReaderValidating,
  });

  useEffect(() => {
    setReaderChapter(activeReaderChapterId);
  }, [activeReaderChapterId]);

  useEffect(() => {
    if (data?.flashNotice?.message) {
      pushNotice(data.flashNotice.message, data.flashNotice.type);
    }
  }, [data?.flashNotice?.message, data?.flashNotice?.type]);

  useEffect(() => {
    if (data?.authError) {
      pushNotice(data.authError, "error", true);
    }
  }, [data?.authError]);

  const requireSession = (): boolean => {
    if (data?.isLoggedIn) return true;
    pushNotice("Sign in with Quran ID first to sync personal account items.", "error");
    return false;
  };

  const submitJson = async <T,>(
    url: string,
    method: "DELETE" | "POST",
    body?: Record<string, unknown>,
  ): Promise<MutationResult<T> | null> => {
    pushNotice("Saving...", "success");
    try {
      const response = await mutationRequest<T>(url, method, body);
      pushNotice(response.message ?? "Saved.", "success");
      await mutate();
      return response;
    } catch (error) {
      const payload = error as MutationResult;
      if (payload.signedOut) await mutate();
      pushNotice(payload.message ?? getErrorMessage(error, "Request failed."), "error");
      return null;
    }
  };

  const refreshUserSession = async () => {
    if (!requireSession()) return;
    await submitJson("/api/session/refresh", "POST");
  };

  const runSearch = () => {
    const nextQuery = searchInput.trim();
    setSearchQuery(nextQuery);
  };

  const openReaderChapter = () => {
    const normalizedChapter = readerChapter.trim() || "1";
    router.push(`/read/${encodeURIComponent(normalizedChapter)}`, { scroll: false });
  };

  const createNote = async () => {
    if (!requireSession()) return;
    const saved = await submitJson("/api/notes", "POST", { body: noteBody, verseKey: noteVerseKey });
    if (saved) setNoteBody("");
  };

  const deleteNote = async (noteId: string | null) => {
    if (!noteId) return;
    await submitJson(`/api/notes/${encodeURIComponent(noteId)}`, "DELETE");
  };

  const createBookmark = async () => {
    if (!requireSession()) return;
    await submitJson("/api/bookmarks", "POST", {
      chapterNumber: bookmarkChapter,
      verseNumber: bookmarkVerse,
    });
  };

  const deleteBookmark = async (bookmarkId: string | null) => {
    if (!bookmarkId) return;
    await submitJson(`/api/bookmarks/${encodeURIComponent(bookmarkId)}`, "DELETE");
  };

  const createCollection = async () => {
    if (!requireSession()) return;
    const saved = await submitJson("/api/collections", "POST", { name: collectionName });
    if (saved) setCollectionName("");
  };

  const deleteCollection = async (collectionId: string | null) => {
    if (!collectionId) return;
    await submitJson(`/api/collections/${encodeURIComponent(collectionId)}`, "DELETE");
  };

  const createReflection = async () => {
    if (!requireSession()) return;
    const saved = await submitJson("/api/reflections", "POST", {
      body: reflectionBody,
      verseKey: reflectionVerseKey,
    });
    if (saved) setReflectionBody("");
  };

  const submitGoalPayload = async () => {
    if (!requireSession()) return;
    const payload = buildGoalPayload({
      category: goalCategory,
      period: goalPeriod,
      targetAmount: goalTargetAmount,
      type: goalType,
    });
    if (!payload) {
      pushNotice("Enter a valid goal before saving.", "error");
      return;
    }
    await submitJson("/api/goals", "POST", { payload });
  };

  const submitPreferencesPayload = async () => {
    if (!requireSession()) return;
    const payload = buildPreferencesPayload({
      fontSize: preferenceFontSize,
      mushafLines: preferenceMushafLines,
      reciter: preferenceReciter,
    });
    if (!payload) {
      pushNotice("Enter valid preference values before saving.", "error");
      return;
    }
    await submitJson("/api/preferences", "POST", { payload });
  };

  const treesPlanted = oasisState.completedTrees.length;
  const totalDrops = oasisState.today.drops;
  const readHadithKeysToday = useMemo(
    () =>
      oasisState.activityLedger
        .filter((e) => e.localDate === oasisState.today.date && e.category === "hadith" && e.sourceRef)
        .map((e) => e.sourceRef!),
    [oasisState.activityLedger, oasisState.today.date],
  );
  const masteredCount = Object.values(reviews).filter((r) => r.masteryPercent >= 80).length;
  const activeSurahTitle =
    RAMADAN_HIFZ_PRESETS.find((p) => p.chapterId === activeHifzChapterId)?.title ??
    `Surah ${activeHifzChapterId}`;
  const circleStats = getCircleStats(activeCircle);
  const khatamPlan = useMemo(
    () => computeKhatamGoalPlan(activeCircle, participantName, khatamTargetDays),
    [activeCircle, participantName, khatamTargetDays],
  );

  const renderReader = () => (
    <>
      <section className={cx(styles.panel, styles.compact)}>
        <p className={styles.eyebrow}>Quran Foundation Reader</p>
        <h1 className={styles.heroTitle} style={{ marginTop: 4 }}>Read Any Surah</h1>
        <p className={styles.heroSubtitle}>
          Live Uthmani script & Saheeh International translation via Quran Foundation Content v4.
        </p>
        <div className={styles["inline-form"]} style={{ marginTop: 14 }}>
          <input
            aria-label="Chapter number"
            inputMode="numeric"
            onChange={(event) => setReaderChapter(event.target.value)}
            value={readerChapter}
          />
          <button className={styles["primary-button"]} onClick={openReaderChapter} type="button">
            Open Surah
          </button>
        </div>
      </section>

      {data?.contentPreview?.items?.length ? (
        <div className={styles["chapter-strip"]} aria-label="Chapter shortcuts">
          {data.contentPreview.items.map((chapter) => (
            <Link key={chapter.id} href={chapter.readerUrl} scroll={false}>
              {chapter.id}. {chapter.nameSimple}
            </Link>
          ))}
        </div>
      ) : null}

      <section className={styles.panel}>
        {readerView.showInitialLoading ? <p>Loading Surah...</p> : null}
        {readerView.showError ? (
          <p className={styles["error-text"]}>
            {getErrorMessage(readerError, "Reader data failed to load.")}
          </p>
        ) : null}
        {readerView.showReaderContent && readerData ? (
          <>
            <header className={styles["section-header"]}>
              <div>
                <p className={styles.eyebrow}>Surah {readerData.chapter.id}</p>
                <h2>{readerData.chapter.nameSimple}</h2>
                <p className={styles.muted}>{readerData.chapter.translatedName ?? "Quran Surah"}</p>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                {readerData.chapter.nameArabic ? (
                  <strong className="arabic-script" style={{ fontSize: "1.9rem", color: "var(--accent-gold)" }}>
                    {readerData.chapter.nameArabic}
                  </strong>
                ) : null}
                <button
                  type="button"
                  className={styles["primary-button"]}
                  onClick={() => {
                    setActiveHifzChapterId(readerData.chapter.id);
                    router.push("/");
                  }}
                >
                  Open in Hifz Studio
                </button>
              </div>
            </header>
            <div className={styles["verse-list"]}>
              {readerData.verses.map((verse) => (
                <article className={styles["verse-row"]} key={verse.id}>
                  <span className={styles.verseKeyBadge}>{verse.verseKey ?? "Verse"}</span>
                  <p className={styles["arabic-text"]}>{verse.arabicText}</p>
                  <p>{verse.translationText ?? "Translation loaded from Quran Foundation."}</p>
                </article>
              ))}
            </div>
          </>
        ) : null}
      </section>
    </>
  );

  const renderSearch = () => (
    <>
      <section className={cx(styles.panel, styles.compact)}>
        <p className={styles.eyebrow}>Quran Search</p>
        <h1 className={styles.heroTitle} style={{ marginTop: 4 }}>Search Surahs, Ayat & Keys</h1>
        <p className={styles.heroSubtitle}>
          Try Surah names (<em>Al-Kahf</em>, <em>Yaseen</em>), verse keys (<em>67:1</em>), or English themes (<em>mercy</em>, <em>dominion</em>).
        </p>
        <div className={styles["inline-form"]} style={{ marginTop: 14 }}>
          <input
            aria-label="Search query"
            style={{ minWidth: 260, flex: 1 }}
            onChange={(event) => setSearchInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") runSearch();
            }}
            placeholder="Search Al-Mulk, 67:1, dominion, mercy..."
            type="search"
            value={searchInput}
          />
          <button className={styles["primary-button"]} onClick={runSearch} type="button">
            Search
          </button>
        </div>
      </section>

      <section className={styles.panel}>
        <header className={styles["section-header"]}>
          <h2>{searchData?.query ? `Results for "${searchData.query}"` : "Enter a keyword to search"}</h2>
        </header>
        {isSearchLoading ? <p>Searching...</p> : null}
        {searchError ? <p className={styles["error-text"]}>{getErrorMessage(searchError, "Search failed.")}</p> : null}
        {searchData && !searchData.error ? (
          <div className={styles["results-grid"]}>
            <div>
              <h3>Surahs & Navigation</h3>
              {searchData.navigationItems.length ? (
                searchData.navigationItems.map((item, idx) => (
                  <Link className={styles["result-row"]} href={item.readerUrl ?? "/read/1"} key={idx} scroll={false}>
                    <strong>{item.label ?? "Result"}</strong>
                    <span className={styles.muted}>{item.subtitle ?? "Open in reader"}</span>
                  </Link>
                ))
              ) : (
                <p className={styles.muted}>No navigation matches for &ldquo;{searchData.query}&rdquo;.</p>
              )}
            </div>
            <div>
              <h3>Verses</h3>
              {searchData.verseItems.length ? (
                searchData.verseItems.map((item, idx) => (
                  <Link className={styles["result-row"]} href={item.readerUrl ?? "/read/1"} key={idx} scroll={false}>
                    <strong>{item.verseKey ?? "Verse"}</strong>
                    {item.arabicText ? <span className="arabic-script" style={{ fontSize: "1.3rem" }}>{item.arabicText}</span> : null}
                    <span>{item.text ?? "Open verse"}</span>
                  </Link>
                ))
              ) : (
                <p className={styles.muted}>Try searching a Surah name or key like 67:1 or 1:1.</p>
              )}
            </div>
          </div>
        ) : null}
      </section>
    </>
  );

  const renderLibrary = () => (
    <>
      <section className={cx(styles.panel, styles.compact)}>
        <p className={styles.eyebrow}>Quran ID Library Sync</p>
        <h1 className={styles.heroTitle}>Notes, Bookmarks & Collections</h1>
      </section>
      <section className={cx(styles["workspace-grid"], styles.three)}>
        <article className={cx(styles.panel, styles["tool-panel"])}>
          <h2>Notes</h2>
          <p className={styles.muted}>{notesView.message}</p>
          <input onChange={(e) => setNoteVerseKey(e.target.value)} placeholder="Verse key (e.g. 2:255)" value={noteVerseKey} />
          <textarea onChange={(e) => setNoteBody(e.target.value)} placeholder="Write a Hifz tip or note..." value={noteBody} />
          <button className={styles["primary-button"]} onClick={() => void createNote()} type="button">Save Note</button>
          {(data?.notes?.items ?? []).map((note) => (
            <div className={styles["item-row"]} key={note.id ?? note.body}>
              <div><strong>{note.ranges[0] ?? "Verse"}</strong><p>{note.body}</p></div>
              <button className={styles["danger-button"]} disabled={!note.id} onClick={() => void deleteNote(note.id)} type="button">Delete</button>
            </div>
          ))}
        </article>
        <article className={cx(styles.panel, styles["tool-panel"])}>
          <h2>Bookmarks</h2>
          <p className={styles.muted}>{bookmarksView.message}</p>
          <input inputMode="numeric" onChange={(e) => setBookmarkChapter(e.target.value)} placeholder="Chapter #" value={bookmarkChapter} />
          <input inputMode="numeric" onChange={(e) => setBookmarkVerse(e.target.value)} placeholder="Verse #" value={bookmarkVerse} />
          <button className={styles["primary-button"]} onClick={() => void createBookmark()} type="button">Save Bookmark</button>
          {(data?.bookmarks?.items ?? []).map((bookmark) => (
            <div className={styles["item-row"]} key={bookmark.id ?? bookmark.verseKey}>
              <Link href={bookmark.readerUrl ?? "/read/1"} scroll={false}>{bookmark.verseKey}</Link>
              <button className={styles["danger-button"]} disabled={!bookmark.id} onClick={() => void deleteBookmark(bookmark.id)} type="button">Delete</button>
            </div>
          ))}
        </article>
        <article className={cx(styles.panel, styles["tool-panel"])}>
          <h2>Collections</h2>
          <p className={styles.muted}>{collectionsView.message}</p>
          <input onChange={(e) => setCollectionName(e.target.value)} placeholder="Collection name" value={collectionName} />
          <button className={styles["primary-button"]} onClick={() => void createCollection()} type="button">Save Collection</button>
          {(data?.collections?.items ?? []).map((col) => (
            <div className={styles["item-row"]} key={col.id ?? col.name}>
              <div><strong>{col.name}</strong><p className={styles.muted}>{getCollectionLabel(col)}</p></div>
              <button className={styles["danger-button"]} disabled={!col.id} onClick={() => void deleteCollection(col.id)} type="button">Delete</button>
            </div>
          ))}
        </article>
      </section>
    </>
  );

  const renderReflect = () => (
    <>
      <section className={cx(styles.panel, styles.compact)}>
        <p className={styles.eyebrow}>QuranReflect</p>
        <h1 className={styles.heroTitle}>Reflections & Community Pondering</h1>
      </section>
      <section className={cx(styles["workspace-grid"], styles.two)}>
        <article className={cx(styles.panel, styles["tool-panel"])}>
          <h2>Post Reflection</h2>
          <input onChange={(e) => setReflectionVerseKey(e.target.value)} value={reflectionVerseKey} />
          <textarea onChange={(e) => setReflectionBody(e.target.value)} placeholder="Share what you pondered..." value={reflectionBody} />
          <button className={styles["primary-button"]} onClick={() => void createReflection()} type="button">Post Reflection</button>
        </article>
        <article className={cx(styles.panel, styles["tool-panel"])}>
          <h2>QuranReflect Profile</h2>
          {profileView.facts.map((fact) => (
            <div className={styles["fact-row"]} key={fact.label}><span>{fact.label}</span><strong>{fact.value}</strong></div>
          ))}
        </article>
      </section>
    </>
  );

  const renderGoals = () => (
    <>
      <section className={cx(styles.panel, styles.compact)}>
        <p className={styles.eyebrow}>Quran Foundation Sync</p>
        <h1 className={styles.heroTitle}>Daily Goals & Preferences</h1>
      </section>
      <section className={cx(styles["workspace-grid"], styles.two)}>
        <article className={cx(styles.panel, styles["tool-panel"])}>
          <h2>Reading Goal</h2>
          {goalRows.map((row) => <div className={styles["fact-row"]} key={row.label}><span>{row.label}</span><strong>{row.value}</strong></div>)}
          <select onChange={(e) => setGoalCategory(e.target.value)} value={goalCategory}>
            <option value="QURAN">Quran</option>
            <option value="MEMORIZATION">Memorization</option>
          </select>
          <select onChange={(e) => setGoalPeriod(e.target.value)} value={goalPeriod}>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
          </select>
          <input inputMode="numeric" onChange={(e) => setGoalTargetAmount(e.target.value)} type="number" value={goalTargetAmount} />
          <select onChange={(e) => setGoalType(e.target.value)} value={goalType}>
            <option value="PAGES">Pages</option>
            <option value="AYAH">Ayat</option>
          </select>
          <button className={styles["primary-button"]} onClick={() => void submitGoalPayload()} type="button">Save Goal</button>
        </article>
        <article className={cx(styles.panel, styles["tool-panel"])}>
          <h2>Preferences</h2>
          {preferenceRows.map((row) => <div className={styles["fact-row"]} key={row.label}><span>{row.label}</span><strong>{row.value}</strong></div>)}
          <input inputMode="numeric" onChange={(e) => setPreferenceFontSize(e.target.value)} type="number" value={preferenceFontSize} />
          <select onChange={(e) => setPreferenceMushafLines(e.target.value)} value={preferenceMushafLines}>
            <option value="15">15 lines</option>
            <option value="16">16 lines</option>
          </select>
          <input inputMode="numeric" onChange={(e) => setPreferenceReciter(e.target.value)} type="number" value={preferenceReciter} />
          <button className={styles["primary-button"]} onClick={() => void submitPreferencesPayload()} type="button">Save Preferences</button>
        </article>
      </section>
    </>
  );

  const renderSettings = () => (
    <section className={cx(styles["workspace-grid"], styles.two)}>
      <article className={cx(styles.panel, styles["tool-panel"])}>
        <h2>Session & OAuth2 Diagnostics</h2>
        {(data?.sessionFacts ?? []).map((fact) => (
          <div className={styles["fact-row"]} key={fact.label}><span>{fact.label}</span><strong>{fact.value}</strong></div>
        ))}
        <div className={styles["scope-list"]}>
          {(data?.grantedScopes ?? []).map((s) => (
            <span className={styles["scope-pill"]} key={s}>{s}</span>
          ))}
        </div>
      </article>
      <article className={cx(styles.panel, styles["tool-panel"])}>
        <h2>User Profile</h2>
        {userInfoRows.concat(idTokenRows, quranReflectProfileRows).map((row) => (
          <div className={styles["fact-row"]} key={row.label}><span>{row.label}</span><strong>{row.value}</strong></div>
        ))}
      </article>
    </section>
  );

  const handleSyncToQuranId = async () => {
    try {
      const response = await fetch("/api/user-sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chapterId: activeHifzChapterId,
          masteredCount,
          drops: totalDrops,
          streakDays,
        }),
      });
      const result = (await response.json()) as {
        ok?: boolean;
        error?: string;
        data?: { activityDayLogged?: boolean; readingSessionLogged?: boolean };
      };
      if (!response.ok || result.error) {
        pushNotice(result.error ?? "Could not sync to Quran ID right now.", "error");
        return;
      }
      await mutate();
      pushNotice(
        result.data?.readingSessionLogged || result.data?.activityDayLogged
          ? "Synced Hifz activity, streak & reading session with Quran ID!"
          : "Connected to Quran ID User Sync!",
        "success",
      );
    } catch {
      pushNotice("Could not reach Quran ID User Sync.", "error");
    }
  };

  const renderContent = () => {
    if (bootstrapError && !data) {
      return (
        <section className={styles.panel}>
          <p className={styles.eyebrow}>Quran Foundation</p>
          <h1 className={styles.heroTitle}>Could not connect to backend session.</h1>
          <button className={styles["primary-button"]} onClick={() => void mutate()} type="button">
            Retry
          </button>
        </section>
      );
    }

    if (route === "today") {
      return (
        <TodayView
          oasisState={oasisState}
          reviews={reviews}
          activeChapterId={activeHifzChapterId}
          lastStudied={lastStudied}
          plan={dailyPlan}
          theme={theme}
          isLoggedIn={Boolean(data?.isLoggedIn)}
          onChangeProfile={(prof) => regenerateDailyPlan(prof, dailyPlan.budgetMinutes)}
          onChangeBudget={(mins) => regenerateDailyPlan(dailyPlan.profile, mins)}
          onRegeneratePlan={() => regenerateDailyPlan()}
          onTogglePlanItem={handleTogglePlanItem}
          onMovePlanItem={handleMovePlanItem}
          onOpenPlanItem={(item) => {
            if (item.targetRoute === "/exam") {
              setActiveHifzChapterId(item.targetChapterId);
              router.push("/exam");
            } else {
              handleResumeStudioAt(item.targetChapterId, item.targetVerseNumber ?? 1);
            }
          }}
          onResumeStudio={handleResumeStudioAt}
        />
      );
    }

    if (route === "progress") {
      return (
        <PersonalProgressView
          reviews={reviews}
          activityLog={activityLog}
          oasisState={oasisState}
          attempts={exerciseAttempts}
          activeChapterId={activeHifzChapterId}
          isLoggedIn={Boolean(data?.isLoggedIn)}
          onOpenSurahInStudio={(chapterId) => handleResumeStudioAt(chapterId, 1)}
        />
      );
    }

    if (route === "exam") {
      return (
        <SafhExamView
          activeChapterId={activeHifzChapterId}
          onSelectChapter={setActiveHifzChapterId}
          reviews={reviews}
          treesPlanted={treesPlanted}
          totalDrops={totalDrops}
          onAddDrops={handleLegacyExamDrops}
          onRecordExamConsistency={(sessId, attemptsCount, label) => {
            awardOasisEvent(
              {
                eventId: buildExamSessionEventId(sessId),
                category: "exam",
                meaningfulUnits: attemptsCount,
                summaryLabel: label,
              },
              `${label} logged (+2 daily Oasis drops)`,
              true,
            );
          }}
          onExamAccuracyChange={setExamAccuracy}
          onToggleImmersiveSession={setShellFocusMode}
          onNotice={pushNotice}
          stylesMap={styles}
        />
      );
    }

    if (route === "oasis") {
      const showFullscreenSanctuary = oasisTab === "sanctuary" && shellFocusMode;
      return (
        <div className={styles.studioStack}>
          {!showFullscreenSanctuary ? (
            <div className={styles.segmentedRow}>
              <button
                type="button"
                onClick={() => setOasisTab("sanctuary")}
                className={`${styles.segBtn} ${
                  oasisTab === "sanctuary" ? styles.segBtnActive : ""
                }`}
              >
                Jannah Oasis &amp; Milestones
              </button>
              <button
                type="button"
                onClick={() => setOasisTab("analytics")}
                className={`${styles.segBtn} ${
                  oasisTab === "analytics" ? styles.segBtnActive : ""
                }`}
              >
                Quran &amp; 30-Juz Heatmap
              </button>
            </div>
          ) : null}

          {oasisTab === "sanctuary" ? (
            <SafhOasisView
              oasisState={oasisState}
              theme={theme}
              waterPulseKey={waterPulseKey}
              masteredAyahs={masteredCount}
              activeSurahTitle={activeSurahTitle}
              circleJuzCompleted={circleStats.completed}
              fullscreen={showFullscreenSanctuary}
              onFullscreenChange={setShellFocusMode}
              onSelectDhikrPhrase={handleSelectDhikrPhrase}
              onTapDhikr={handleTapDhikr}
              onUndoDhikr={handleUndoDhikr}
              onUpdateTodayPersonalization={handleUpdateTodayPersonalization}
              onUpdateHistoricalPersonalization={handleUpdateHistoricalPersonalization}
              onOpenQuranAnalytics={() => {
                setShellFocusMode(false);
                setOasisTab("analytics");
              }}
              onNotice={(msg) => pushNotice(msg, "success")}
            />
          ) : (
            <PersonalProgressView
              reviews={reviews}
              activityLog={activityLog}
              oasisState={oasisState}
              attempts={exerciseAttempts}
              activeChapterId={activeHifzChapterId}
              isLoggedIn={Boolean(data?.isLoggedIn)}
              onOpenSurahInStudio={(chapterId) => handleResumeStudioAt(chapterId, 1)}
            />
          )}
        </div>
      );
    }

    if (route === "circles") {
      return (
        <div className={styles.studioStack}>
          <div className={styles.segmentedRow}>
            <button
              type="button"
              onClick={() => setCirclesTab("rooms")}
              className={`${styles.segBtn} ${
                circlesTab === "rooms" ? styles.segBtnActive : ""
              }`}
            >
              Friend Rooms &amp; Competitions
            </button>
            <button
              type="button"
              onClick={() => setCirclesTab("khatam")}
              className={`${styles.segBtn} ${
                circlesTab === "khatam" ? styles.segBtnActive : ""
              }`}
            >
              30-Juz Khatam Circle
            </button>
          </div>

          {circlesTab === "rooms" ? (
            <SafhRoomsView
              roomId={roomId}
              onChangeRoomId={(nextId) => {
                const cleaned = normalizeRoomId(nextId);
                setRoomId(cleaned);
                try {
                  localStorage.setItem(STORAGE_KEYS.roomId, cleaned);
                } catch {
                  // Ignore
                }
              }}
              participantName={participantName}
              onChangeParticipantName={(val) => {
                setParticipantName(val);
                try {
                  localStorage.setItem(STORAGE_KEYS.participant, val);
                } catch {
                  // Ignore
                }
              }}
              activeSurahTitle={activeSurahTitle}
              ayahsMastered={masteredCount}
              totalDrops={totalDrops}
              treesPlanted={treesPlanted}
              streakDays={oasisState.activityStreak.current}
              examAccuracy={examAccuracy}
              onOpenHifzStudio={(chId) => {
                if (chId) setActiveHifzChapterId(chId);
                router.push("/", { scroll: false });
              }}
              onNotice={pushNotice}
              stylesMap={styles}
            />
          ) : (
            <SafhCirclesView
              circle={activeCircle}
              persistence={circleApiData?.persistence ?? "file"}
              isSyncingCircle={isSyncingCircle}
              participantName={participantName}
              targetDays={khatamTargetDays}
              isLoggedIn={Boolean(data?.isLoggedIn)}
              syncedGoalRows={goalRows}
              onChangeTargetDays={handleChangeKhatamTargetDays}
              onChangeParticipantName={(val) => {
                setParticipantName(val);
                try {
                  localStorage.setItem(STORAGE_KEYS.participant, val);
                } catch {
                  // Ignore
                }
              }}
              onSelectCircleCode={handleSelectCircleCode}
              onClaimJuz={handleClaimJuz}
              onCompleteJuz={handleCompleteJuz}
              onReleaseJuz={handleReleaseJuz}
              onOpenJuzInStudio={handleOpenJuzInStudio}
              onSyncKhatamGoal={handleSyncKhatamGoal}
              onNotice={pushNotice}
              stylesMap={styles}
            />
          )}
        </div>
      );
    }

    if (!routeAccess.canAccess) {
      return (
        <section className={styles.panel}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 10 }}>
            <Image
              src="/safh-logo.png"
              alt="Safh Hifz Studio"
              width={44}
              height={44}
              style={{ borderRadius: 12 }}
            />
            <div>
              <p className={styles.eyebrow}>Quran ID Required</p>
              <h1 className={styles.heroTitle}>Sign in with Quran Foundation to sync personal data.</h1>
            </div>
          </div>
          <p className={styles.muted}>{routeAccess.message}</p>
          <a className={styles["primary-action"]} href="/api/auth/start" style={{ marginTop: 12 }}>
            Sign in with Quran Foundation
          </a>
        </section>
      );
    }

    if (route === "reader") return renderReader();
    if (route === "search") return renderSearch();
    if (route === "library") return renderLibrary();
    if (route === "reflect") return renderReflect();
    if (route === "goals") return renderGoals();
    if (route === "settings") return renderSettings();

    return (
      <SafhHifzStudio
        activeChapterId={activeHifzChapterId}
        initialVerseNumber={resumeTargetVerse}
        onSelectChapter={setActiveHifzChapterId}
        reviews={reviews}
        onRateVerse={handleRateVerse}
        totalDrops={totalDrops}
        treesPlanted={treesPlanted}
        streakDays={oasisState.activityStreak.current}
        directedJuzNumber={khatamPlan.directedJuz?.juz ?? null}
        isLoggedIn={Boolean(data?.isLoggedIn)}
        remoteNotes={data?.notes?.items ?? []}
        isQuietCanvas={shellFocusMode}
        onToggleQuietCanvas={setShellFocusMode}
        onRecordSessionConsistency={(label, ayahsStudied, sessionKey) => {
          awardOasisEvent(
            {
              eventId: buildHifzSessionEventId(getLocalDateKey(), activeHifzChapterId, sessionKey),
              category: "hifz",
              meaningfulUnits: ayahsStudied,
              summaryLabel: `Hifz Studio session (${ayahsStudied} ayahs)`,
            },
            label,
            true,
          );
        }}
        readHadithKeys={readHadithKeysToday}
        onMarkHadithRead={handleMarkHadithRead}
        onRecordListeningProgress={handleRecordListening}
        onSaveBookmark={handleSaveStudioBookmark}
        onSaveNote={handleSaveStudioNote}
        onNotice={pushNotice}
        stylesMap={styles}
      />
    );
  };

  const currentSectionLabel =
    route === "today"
      ? "Today"
      : route === "progress"
        ? "Personal Progress"
        : route === "home"
          ? "Hifz Studio"
          : route === "exam"
            ? "Memory Lab"
            : route === "oasis"
              ? oasisTab === "analytics"
                ? "Personal Progress"
                : "Jannah Oasis"
              : route === "circles"
                ? "Circles"
                : route === "search"
                  ? "Search"
                  : route === "library"
                    ? "Library"
                    : route === "goals"
                      ? "Goals"
                      : route === "reflect"
                        ? "Reflections"
                        : route === "settings"
                          ? "Settings"
                          : "Surah Reader";

  const handleOpenSearch = (query: string) => {
    if (query) {
      setSearchInput(query);
      setSearchQuery(query);
    }
    router.push("/search");
  };

  return (
    <AppShell
      route={route}
      oasisTab={oasisTab}
      currentSectionLabel={currentSectionLabel}
      account={{
        isLoading: Boolean(isLoading && !data && !bootstrapError),
        isLoggedIn: Boolean(data?.isLoggedIn),
        sessionSummary: data?.sessionFacts?.[0]?.value ?? null,
        showLogin: authAction.showLogin,
        showRefresh: authAction.showRefresh,
        showLogout: authAction.showLogout,
      }}
      theme={theme}
      onToggleTheme={toggleTheme}
      onSyncProgress={() => void handleSyncToQuranId()}
      onRefreshSession={() => void refreshUserSession()}
      onOpenProgress={() => setOasisTab("analytics")}
      onOpenSearch={handleOpenSearch}
      focusMode={shellFocusMode}
      wideFocusMode={route === "oasis" && oasisTab === "sanctuary"}
      suppressFocusTopBar={route === "exam" || (route === "oasis" && oasisTab === "sanctuary")}
      onFocusModeChange={setShellFocusMode}
      noticeBanner={
        notice ? (
          <div
            className={cx(styles.notice, notice.type === "error" ? styles.error : styles.success)}
            style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}
          >
            <span>{notice.message}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className={styles.tinyPill}
              aria-label="Dismiss notification"
            >
              ✕
            </button>
          </div>
        ) : null
      }
    >
      {renderContent()}
    </AppShell>
  );
}

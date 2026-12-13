"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import useSWR from "swr";

import { starterConfig } from "../../starter.config";
import AppShell from "@/components/shell/AppShell";
import AdminFeedbackView from "@/components/admin/AdminFeedbackView";
import AuthAccessView from "@/components/auth/AuthAccessView";
import BetaIntroView from "@/components/beta/BetaIntroView";
import CirclesWorkspace from "@/components/circles/CirclesWorkspace";
import FeedbackThanksView from "@/components/feedback/FeedbackThanksView";
import FeedbackView from "@/components/feedback/FeedbackView";
import PublicResearchSummaryView from "@/components/feedback/PublicResearchSummaryView";
import ResearchSurveyView from "@/components/feedback/ResearchSurveyView";
import PersonalProgressView from "@/components/progress/PersonalProgressView";
import RevisionWorkspace, { type RevisionTab } from "@/components/revision/RevisionWorkspace";
import SettingsWorkspace from "@/components/settings/SettingsWorkspace";
import SafhExamView from "@/components/SafhExamView";
import SafhHifzStudio from "@/components/SafhHifzStudio";
import SafhOasisView from "@/components/SafhOasisView";
import TodayView from "@/components/today/TodayView";
import type { UnfinishedSessionSummary } from "@/components/today/ResumeLearning";
import {
  buildCircleSyncSignature,
  buildTrailingSevenDaysPresence,
  countLastSevenActiveDays,
} from "@/lib/circles/progress-sync";
import {
  type AuthorizedCircleView,
  type CirclePersistenceMode,
  type CircleType,
  type LearningObjective,
  type PublicInvitePreview,
  type SharedProgressSnapshot,
  toCircleTodayCommitment,
} from "@/lib/circles/types";
import { getLocalDateKey, QURAN_SURAH_META } from "@/lib/hifz-analytics";
import {
  buildPortionFromJuz,
  buildPortionFromSurah,
  LAST_VIEWED_STORAGE_KEY,
  normalizeSharedPortion,
  SHARED_PORTION_STORAGE_KEY,
  type SharedQuranPortion,
} from "@/lib/hifz-portion";
import type {
  ExerciseAttemptRecord,
  PracticeSkillSelection,
  TargetedPracticeTask,
} from "@/lib/hifz-exam";
import {
  applyActivityToDailyPlan,
  buildAdaptiveDailyPlan,
  DAILY_PLAN_STORAGE_KEY,
  type DailyPlanState,
  type LearnerProfileId,
} from "@/lib/progress/daily-plan";
import {
  createEmptyInventoryState,
  loadMemorisationInventory,
  loadPortionRevisionLogs,
  MEMORISATION_INVENTORY_KEY,
  saveMemorisationInventory,
  type MemorisationInventoryState,
} from "@/lib/progress/memorisation-inventory";
import { classifyQuranCoverageTiers } from "@/lib/progress/progress-selectors";
import {
  applyRewardEvent,
  commitOasisMutation,
  createFreshDailyState,
  loadOrMigrateOasisState,
  recordAyahEngagement,
  recordDhikrRepetition,
  recordHadithRead,
  recordListeningProgress,
  rolloverIfNewDay,
  subscribeOasisCrossTab,
  undoLastDhikrRepetition,
  updateHistoricalTreePersonalization,
  updateTodayTreePersonalization,
} from "@/lib/oasis/daily-engine";
import {
  buildExamSessionEventId,
  buildHifzSessionEventId,
  type RewardEventInput,
} from "@/lib/oasis/reward-policy";
import { selectTodayActivity } from "@/lib/oasis/selectors";
import type { OasisStateV3 } from "@/lib/oasis/types";
import {
  computeNextSm2Review,
  getGuidedStageIndex,
  getJuzStartChapterId,
  GUIDED_SESSIONS_V2_KEY,
  GUIDED_STAGES,
  loadActorGuidedSessionsMap,
  normalizeGuidedStageId,
  RAMADAN_HIFZ_PRESETS,
  resolveGuidedStorageKey,
  selectBestGuidedSessionForChapter,
  type ReviewRating,
  type ScriptVariant,
  type Sm2ReviewOptions,
  type VerseReviewRecord,
} from "@/lib/hifz-engine";
import { readStoredScriptVariant, SCRIPT_PREFS_EVENT } from "@/lib/quran-script";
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
import {
  BACKUP_SCHEMA_VERSION,
  collectLocalBackupEntries,
  computePerformanceFromEntries,
  emitBackupRestoredEvent,
  hasMeaningfulBackupData,
  mergeBackupEntries,
  parseSelectedPortionFallback,
  restoreBackupEntriesToStorage,
  SAFH_LOCAL_STATE_CHANGED_EVENT,
  type AccountBackupPerformance,
  type AccountBackupSnapshot,
  type BackupPersistenceMode,
} from "@/lib/account-backup";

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
  if (pathname === "/" || pathname.startsWith("/today")) return "today";
  if (pathname.startsWith("/hifz")) return "hifz";
  if (pathname.startsWith("/revision")) return "revision";
  if (pathname.startsWith("/progress")) return "progress";
  if (pathname.startsWith("/exam")) return "exam";
  if (pathname.startsWith("/oasis")) return "oasis";
  if (pathname.startsWith("/circles")) return "circles";
  if (pathname.startsWith("/beta")) return "beta";
  if (pathname.startsWith("/research")) return "research";
  if (pathname.startsWith("/feedback/research")) return "feedback-research";
  if (pathname.startsWith("/feedback/thanks")) return "feedback-thanks";
  if (pathname.startsWith("/feedback")) return "feedback";
  if (pathname.startsWith("/admin/feedback")) return "admin-feedback";
  if (pathname.startsWith("/read")) return "reader";
  if (pathname.startsWith("/search")) return "search";
  if (pathname.startsWith("/library")) return "library";
  if (pathname.startsWith("/goals")) return "goals";
  if (pathname.startsWith("/reflect")) return "reflect";
  if (pathname.startsWith("/settings")) return "settings";
  if (pathname.startsWith("/signin")) return "signin";
  return "today";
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
  onboarding: "safh_onboarding_v1",
  lastViewed: LAST_VIEWED_STORAGE_KEY,
  selectedPortion: SHARED_PORTION_STORAGE_KEY,
  dailyVerseActivity: "safh_daily_verse_activity_v1",
} as const;

const SSR_ANCHOR_DATE = new Date("2026-01-01T00:00:00.000Z");

interface DailyVerseActivityState {
  date: string;
  studiedKeys: string[];
  revisedKeys: string[];
  examKeys: string[];
}

export default function StarterShell() {
  const params = useParams<{ chapterId?: string; circleId?: string }>();
  const pathname = usePathname();
  const router = useRouter();
  const route = useMemo(() => getRouteFromPathname(pathname), [pathname]);
  const activeReaderChapterId = route === "reader" ? params?.chapterId ?? "1" : "1";
  const pathCircleId = route === "circles" ? params?.circleId ?? null : null;

  const {
    data,
    error: bootstrapError,
    isLoading,
    mutate,
  } = useSWR<BootstrapPayload>("/api/bootstrap", fetchJson, {
    revalidateOnFocus: false,
  });

  const actorKey =
    data?.isLoggedIn && data.accountIsolationKey ? data.accountIsolationKey : "guest";

  const [theme, setTheme] = useState<"dark" | "light">("light");
  const [scriptVariant, setScriptVariant] = useState<ScriptVariant>("uthmani");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [activeHifzChapterId, setActiveHifzChapterId] = useState(
    () => Number(starterConfig.defaults.chapterId) || 1,
  );
  const [selectedPortion, setSelectedPortion] = useState<SharedQuranPortion>(() =>
    buildPortionFromSurah(Number(starterConfig.defaults.chapterId) || 1),
  );
  const [dailyVerseActivity, setDailyVerseActivity] = useState<DailyVerseActivityState>({
    date: "2026-01-01",
    studiedKeys: [],
    revisedKeys: [],
    examKeys: [],
  });
  const [reviews, setReviews] = useState<Record<string, VerseReviewRecord>>({});
  const [resumeTargetVerse, setResumeTargetVerse] = useState<number | null>(null);
  const [lastStudied, setLastStudied] = useState<{
    chapterId: number;
    nameSimple: string;
    verseNumber: number;
  } | null>(null);
  const [unfinishedSession, setUnfinishedSession] =
    useState<UnfinishedSessionSummary | null>(null);
  const [pendingExamSkill, setPendingExamSkill] =
    useState<PracticeSkillSelection | null>(null);
  const [pendingRevisionTab, setPendingRevisionTab] =
    useState<RevisionTab | null>(null);
  const [exerciseAttempts, setExerciseAttempts] = useState<ExerciseAttemptRecord[]>([]);
  const [targetedTasks, setTargetedTasks] = useState<TargetedPracticeTask[]>([]);
  const [memorisationInventory, setMemorisationInventory] = useState<MemorisationInventoryState>(() =>
    createEmptyInventoryState(SSR_ANCHOR_DATE),
  );
  const [dailyPlanOptIn, setDailyPlanOptIn] = useState(false);
  const [dailyPlan, setDailyPlan] = useState<DailyPlanState>(() =>
    buildAdaptiveDailyPlan({
      date: "2026-01-01",
      profile: "active-hifz",
      budgetMinutes: 15,
      activeChapterId: Number(starterConfig.defaults.chapterId) || 1,
      reviews: {},
      nowMs: SSR_ANCHOR_DATE.getTime(),
    }),
  );
  const [shellFocusMode, setShellFocusMode] = useState(false);
  const [oasisInitialTab, setOasisInitialTab] = useState<string | null>(null);
  const [oasisPreviewExample, setOasisPreviewExample] = useState(false);
  const [oasisState, setOasisState] = useState<OasisStateV3>(() =>
    createFreshDailyState(SSR_ANCHOR_DATE),
  );
  const pushNotice = useCallback(
    (message: string, type: ToastType = "success", sticky = false) => {
      setNotice({ message, type });
      if (sticky) return;
      window.setTimeout(() => {
        setNotice((current) =>
          current?.message === message && current.type === type ? null : current,
        );
      }, 6000);
    },
    [],
  );

  const [cloudSyncState, setCloudSyncState] = useState<{
    status: "idle" | "restoring" | "syncing" | "synced" | "error" | "unavailable";
    lastSyncedAt: string | null;
    lastRestoredAt: string | null;
    persistenceMode: BackupPersistenceMode | null;
    errorMessage: string | null;
    cloudPerformance: AccountBackupPerformance | null;
  }>({
    status: "idle",
    lastSyncedAt: null,
    lastRestoredAt: null,
    persistenceMode: null,
    errorMessage: null,
    cloudPerformance: null,
  });
  const cloudReadyForActorRef = useRef<string | null>(null);
  const autoSyncTimerRef = useRef<number | null>(null);
  const lastQfUserSyncAtRef = useRef<number>(0);
  const suppressNextAutoSyncRef = useRef<boolean>(false);
  const lastSyncedCircleSigRef = useRef<Map<string, string>>(new Map());
  const [circleSyncRetryTick, setCircleSyncRetryTick] = useState(0);
  const [waterPulse, setWaterPulse] = useState<{ key: number; growMorph: boolean }>({
    key: 0,
    growMorph: true,
  });
  const triggerWaterPulse = useCallback((growMorph = true) => {
    setWaterPulse((prev) => ({ key: prev.key + 1, growMorph }));
  }, []);
  const [streakDays, setStreakDays] = useState(0);
  const [activityLog, setActivityLog] = useState<Record<string, number>>({});
  const [selectedCircleId, setSelectedCircleId] = useState<string | null>(null);
  const [inviteCodeFromUrl, setInviteCodeFromUrl] = useState("");
  const [unauthorizedCircleRequested, setUnauthorizedCircleRequested] = useState(false);
  const [, setExamAccuracy] = useState(0);
  const [participantName, setParticipantName] = useState("Learner");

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
  const [preferenceReciter, setPreferenceReciter] = useState("6");

  useEffect(() => {
    try {
      setScriptVariant(readStoredScriptVariant());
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

      const savedParticipant = localStorage.getItem(STORAGE_KEYS.participant);
      if (savedParticipant) {
        setParticipantName(savedParticipant);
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
      let derivedReviewCh = 0;
      if (hydratedLast) {
        setLastStudied(hydratedLast);
        setActiveHifzChapterId(hydratedLast.chapterId);
        setSelectedPortion(buildPortionFromSurah(hydratedLast.chapterId));
        setResumeTargetVerse(hydratedLast.verseNumber);
      } else if (savedReviews) {
        const parsedReviews = JSON.parse(savedReviews) as Record<string, VerseReviewRecord>;
        const latestRev = Object.values(parsedReviews).sort((a, b) =>
          b.lastRatedAt.localeCompare(a.lastRatedAt),
        )[0];
        const latestCh = latestRev ? Number(latestRev.verseKey.split(":")[0]) : 0;
        if (latestCh >= 1 && latestCh <= 114) {
          derivedReviewCh = latestCh;
          setActiveHifzChapterId(latestCh);
          setSelectedPortion(buildPortionFromSurah(latestCh));
        }
      }

      const savedPortionRaw = localStorage.getItem(STORAGE_KEYS.selectedPortion);
      if (savedPortionRaw) {
        const parsedPortion = normalizeSharedPortion(
          JSON.parse(savedPortionRaw) as Partial<SharedQuranPortion>,
          hydratedLast?.chapterId ?? (derivedReviewCh || 1),
        );
        setSelectedPortion(parsedPortion);
        setActiveHifzChapterId(parsedPortion.chapterId);
        if (
          !hydratedLast ||
          hydratedLast.chapterId !== parsedPortion.chapterId ||
          hydratedLast.verseNumber < parsedPortion.startVerse ||
          hydratedLast.verseNumber > parsedPortion.endVerse
        ) {
          setResumeTargetVerse(parsedPortion.startVerse);
        }
      }

      const todayForVerseActivity = getLocalDateKey();
      const savedVerseActivityRaw = localStorage.getItem(STORAGE_KEYS.dailyVerseActivity);
      if (savedVerseActivityRaw) {
        const parsedVA = JSON.parse(savedVerseActivityRaw) as Partial<DailyVerseActivityState>;
        if (parsedVA.date === todayForVerseActivity) {
          setDailyVerseActivity({
            date: todayForVerseActivity,
            studiedKeys: Array.isArray(parsedVA.studiedKeys) ? parsedVA.studiedKeys : [],
            revisedKeys: Array.isArray(parsedVA.revisedKeys) ? parsedVA.revisedKeys : [],
            examKeys: Array.isArray(parsedVA.examKeys) ? parsedVA.examKeys : [],
          });
        } else {
          setDailyVerseActivity({
            date: todayForVerseActivity,
            studiedKeys: [],
            revisedKeys: [],
            examKeys: [],
          });
        }
      } else {
        setDailyVerseActivity({
          date: todayForVerseActivity,
          studiedKeys: [],
          revisedKeys: [],
          examKeys: [],
        });
      }

      const savedPlanOptIn = localStorage.getItem("safh_daily_plan_optin_v1");
      setDailyPlanOptIn(savedPlanOptIn === "true");

      const savedAttemptsRaw = localStorage.getItem(STORAGE_KEYS.exerciseAttempts);
      if (savedAttemptsRaw) {
        const parsedAttempts = JSON.parse(savedAttemptsRaw) as ExerciseAttemptRecord[];
        if (Array.isArray(parsedAttempts)) {
          setExerciseAttempts(parsedAttempts);
        }
      }

      const hydratedInventory = loadMemorisationInventory();
      setMemorisationInventory(hydratedInventory);
      const savedTargetedRaw = localStorage.getItem("safh_targeted_practice_v1");
      if (savedTargetedRaw) {
        const parsedTargeted = JSON.parse(savedTargetedRaw) as TargetedPracticeTask[];
        if (Array.isArray(parsedTargeted)) {
          setTargetedTasks(parsedTargeted);
        }
      }

      const effectiveStartCh =
        hydratedLast?.chapterId ?? (derivedReviewCh || Number(starterConfig.defaults.chapterId) || 1);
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
            activeChapterId: effectiveStartCh,
            lastStudied: hydratedLast,
            reviews: savedReviews ? (JSON.parse(savedReviews) as Record<string, VerseReviewRecord>) : {},
            portionLogs: loadPortionRevisionLogs(),
          });
          setDailyPlan(freshPlan);
          localStorage.setItem(DAILY_PLAN_STORAGE_KEY, JSON.stringify(freshPlan));
        }
      } else {
        const initialPlan = buildAdaptiveDailyPlan({
          date: todayKeyForPlan,
          profile: "active-hifz",
          budgetMinutes: 15,
          activeChapterId: effectiveStartCh,
          lastStudied: hydratedLast,
          reviews: savedReviews ? (JSON.parse(savedReviews) as Record<string, VerseReviewRecord>) : {},
          portionLogs: loadPortionRevisionLogs(),
        });
        setDailyPlan(initialPlan);
      }

      const searchParams = new URLSearchParams(window.location.search);
      if (window.location.pathname === "/oasis") {
        const oasisTab = searchParams.get("tab");
        const isExample = searchParams.get("preview") === "example";
        setOasisPreviewExample(isExample);
        if (isExample) {
          setOasisInitialTab("forest");
        } else if (oasisTab === "dhikr" || oasisTab === "forest" || oasisTab === "journey") {
          setOasisInitialTab(oasisTab);
        }
      } else if (window.location.pathname === "/" || window.location.pathname === "/hifz") {
        const deepChapter = Number(searchParams.get("chapter") ?? searchParams.get("surah"));
        const deepVerse = Number(searchParams.get("verse") ?? searchParams.get("ayah"));
        const deepJuz = Number(searchParams.get("juz"));
        const deepStart = Number(searchParams.get("start"));
        const deepEnd = Number(searchParams.get("end"));
        const viewParam = searchParams.get("view");
        if ((deepChapter >= 1 && deepChapter <= 114) || viewParam === "hifz" || (deepJuz >= 1 && deepJuz <= 30)) {
          if (deepJuz >= 1 && deepJuz <= 30) {
            const juzPortion = buildPortionFromJuz(
              deepJuz,
              deepChapter >= 1 && deepChapter <= 114 ? deepChapter : undefined,
            );
            setSelectedPortion(juzPortion);
            setActiveHifzChapterId(juzPortion.chapterId);
          } else if (deepChapter >= 1 && deepChapter <= 114) {
            const chPortion = buildPortionFromSurah(
              deepChapter,
              deepStart >= 1 ? deepStart : undefined,
              deepEnd >= 1 ? deepEnd : undefined,
            );
            setSelectedPortion(chPortion);
            setActiveHifzChapterId(deepChapter);
          }
          if (deepVerse >= 1) {
            setResumeTargetVerse(deepVerse);
          }
        }
      }

      const urlInvite = searchParams.get("invite")?.trim();
      const urlCircleId = searchParams.get("circle")?.trim();
      const urlRoomId = searchParams.get("room")?.trim();
      if (urlInvite) {
        setInviteCodeFromUrl(urlInvite.toUpperCase());
      } else if (urlCircleId) {
        setSelectedCircleId(urlCircleId);
      } else if (urlRoomId) {
        setUnauthorizedCircleRequested(true);
      }
    } catch {
      // Ignore storage parsing errors
    }
  }, []);

  useEffect(() => {
    try {
      const actorSessions = loadActorGuidedSessionsMap(actorKey, localStorage);
      const activeEntry = Object.values(actorSessions)
        .filter((item) => item && item.guidedRunning && !item.guidedCompleted)
        .sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""))[0];
      if (activeEntry && activeEntry.chapterId >= 1 && activeEntry.chapterId <= 114) {
        const chMeta = QURAN_SURAH_META[activeEntry.chapterId - 1];
        const stageMeta =
          GUIDED_STAGES[getGuidedStageIndex(normalizeGuidedStageId(activeEntry.stageId))] ??
          GUIDED_STAGES[0];
        setUnfinishedSession({
          chapterId: activeEntry.chapterId,
          chapterName: chMeta?.nameSimple ?? `Surah ${activeEntry.chapterId}`,
          rangeStart: Math.max(1, activeEntry.rangeStart ?? 1),
          rangeEnd: Math.max(Math.max(1, activeEntry.rangeStart ?? 1), activeEntry.rangeEnd ?? 3),
          stageLabel: stageMeta.label,
        });
      } else {
        setUnfinishedSession(null);
      }
    } catch {
      // Ignore storage parsing errors
    }
  }, [actorKey]);

  useEffect(() => {
    try {
      const searchParams = new URLSearchParams(window.location.search);
      if (window.location.pathname === "/oasis" && searchParams.get("tab") === "analytics") {
        router.replace("/progress#quran-coverage");
      } else if (window.location.pathname === "/" || window.location.pathname === "/hifz") {
        const deepChapter = Number(searchParams.get("chapter") ?? searchParams.get("surah"));
        const deepJuz = Number(searchParams.get("juz"));
        const viewParam = searchParams.get("view");
        if (
          ((deepChapter >= 1 && deepChapter <= 114) ||
            viewParam === "hifz" ||
            (deepJuz >= 1 && deepJuz <= 30)) &&
          window.location.pathname === "/"
        ) {
          router.replace(`/hifz${window.location.search}`);
        }
      }
    } catch {
      // Ignore URL parsing errors
    }
  }, [router]);

  useEffect(() => {
    const syncScriptPref = () => setScriptVariant(readStoredScriptVariant());
    window.addEventListener(SCRIPT_PREFS_EVENT, syncScriptPref);
    return () => window.removeEventListener(SCRIPT_PREFS_EVENT, syncScriptPref);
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
    if (typeof window !== "undefined") {
      const searchParams = new URLSearchParams(window.location.search);
      if (route === "oasis") {
        const tabParam = searchParams.get("tab");
        if (tabParam === "analytics") {
          router.replace("/progress#quran-coverage");
          return;
        }
        if (tabParam === "dhikr" || tabParam === "forest" || tabParam === "journey") {
          setOasisInitialTab(tabParam);
        }
      } else if (route === "hifz" || route === "today") {
        const deepChapter = Number(searchParams.get("chapter") ?? searchParams.get("surah"));
        const deepVerse = Number(searchParams.get("verse") ?? searchParams.get("ayah"));
        const deepJuz = Number(searchParams.get("juz"));
        const deepStart = Number(searchParams.get("start"));
        const deepEnd = Number(searchParams.get("end"));
        const viewParam = searchParams.get("view");
        if ((deepChapter >= 1 && deepChapter <= 114) || viewParam === "hifz" || (deepJuz >= 1 && deepJuz <= 30)) {
          if (deepJuz >= 1 && deepJuz <= 30) {
            const juzPortion = buildPortionFromJuz(
              deepJuz,
              deepChapter >= 1 && deepChapter <= 114 ? deepChapter : undefined,
            );
            setSelectedPortion(juzPortion);
            setActiveHifzChapterId(juzPortion.chapterId);
          } else if (deepChapter >= 1 && deepChapter <= 114) {
            const chPortion = buildPortionFromSurah(
              deepChapter,
              deepStart >= 1 ? deepStart : undefined,
              deepEnd >= 1 ? deepEnd : undefined,
            );
            setSelectedPortion(chPortion);
            setActiveHifzChapterId(deepChapter);
          }
          if (deepVerse >= 1) {
            setResumeTargetVerse(deepVerse);
          }
          if (route === "today" && window.location.pathname === "/") {
            router.replace(`/hifz${window.location.search}`);
          }
        }
      }
    }
    if (route !== "oasis" && route !== "exam" && route !== "hifz" && route !== "reader") {
      setShellFocusMode(false);
    }
  }, [route, pathname, router]);

  useEffect(() => {
    const todayKey = oasisState.today.date;
    if (todayKey === "2026-01-01") return;
    const todayCategories = new Set(
      oasisState.activityLedger
        .filter((e) => e.localDate === todayKey)
        .map((e) => e.category),
    );
    const revisedChapters = new Set<number>();
    const studiedChapters = new Set<number>();
    const studiedVerseKeys = new Set<string>(
      dailyVerseActivity.date === todayKey ? dailyVerseActivity.studiedKeys : [],
    );
    const revisedVerseKeys = new Set<string>(
      dailyVerseActivity.date === todayKey ? dailyVerseActivity.revisedKeys : [],
    );
    const examVerseKeys = new Set<string>(
      dailyVerseActivity.date === todayKey ? dailyVerseActivity.examKeys : [],
    );
    const examChapters = new Set<number>();

    for (const r of Object.values(reviews)) {
      if (r.lastRatedAt.slice(0, 10) === todayKey) {
        const ch = Number(r.verseKey.split(":")[0]);
        if (ch >= 1 && ch <= 114) {
          revisedChapters.add(ch);
          studiedChapters.add(ch);
          revisedVerseKeys.add(r.verseKey);
          studiedVerseKeys.add(r.verseKey);
        }
      }
    }
    for (const key of studiedVerseKeys) {
      const ch = Number(key.split(":")[0]);
      if (ch >= 1 && ch <= 114) studiedChapters.add(ch);
    }
    for (const key of revisedVerseKeys) {
      const ch = Number(key.split(":")[0]);
      if (ch >= 1 && ch <= 114) revisedChapters.add(ch);
    }
    for (const key of examVerseKeys) {
      const ch = Number(key.split(":")[0]);
      if (ch >= 1 && ch <= 114) examChapters.add(ch);
    }

    const portionLogsToday = loadPortionRevisionLogs().filter(
      (p) => p.reviewedAt.slice(0, 10) === todayKey,
    );
    for (const p of portionLogsToday) {
      revisedChapters.add(p.chapterId);
      for (let v = p.startVerse; v <= p.endVerse; v += 1) {
        revisedVerseKeys.add(`${p.chapterId}:${v}`);
      }
    }

    if (
      todayCategories.size === 0 &&
      revisedChapters.size === 0 &&
      studiedVerseKeys.size === 0 &&
      examVerseKeys.size === 0
    ) {
      return;
    }
    setDailyPlan((prev) => {
      const updated = applyActivityToDailyPlan(prev, {
        date: todayKey,
        todayCategories,
        ratedDueOrRecentToday: revisedChapters.size > 0,
        studiedChapters,
        revisedChapters,
        examChapters,
        studiedVerseKeys,
        revisedVerseKeys,
        examVerseKeys,
      });
      if (updated !== prev) {
        try {
          localStorage.setItem(DAILY_PLAN_STORAGE_KEY, JSON.stringify(updated));
        } catch {
          // Ignore
        }
      }
      return updated;
    });
  }, [
    oasisState.activityLedger,
    oasisState.today.date,
    reviews,
    dailyVerseActivity,
  ]);

  // Keep Today & Personal Progress fresh with Hifz Studio / Memory Lab / Guided state across route transitions
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (route === "today" || route === "home" || route === "progress" || route === "revision") {
      try {
        setMemorisationInventory(loadMemorisationInventory());
        const rawTargeted = localStorage.getItem("safh_targeted_practice_v1");
        if (rawTargeted) {
          const parsedTargets = JSON.parse(rawTargeted) as TargetedPracticeTask[];
          if (Array.isArray(parsedTargets)) setTargetedTasks(parsedTargets);
        }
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
        const actorMap = loadActorGuidedSessionsMap(actorKey, localStorage);
        const activeEntry =
          selectBestGuidedSessionForChapter(actorMap, activeHifzChapterId) ??
          Object.values(actorMap)
            .filter((item) => item && item.guidedRunning && !item.guidedCompleted)
            .sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""))[0];
        if (
          activeEntry &&
          activeEntry.guidedRunning &&
          !activeEntry.guidedCompleted &&
          activeEntry.chapterId >= 1 &&
          activeEntry.chapterId <= 114
        ) {
          const chMeta = QURAN_SURAH_META[activeEntry.chapterId - 1];
          const stageMeta =
            GUIDED_STAGES[getGuidedStageIndex(normalizeGuidedStageId(activeEntry.stageId))] ??
            GUIDED_STAGES[0];
          setUnfinishedSession({
            chapterId: activeEntry.chapterId,
            chapterName: chMeta?.nameSimple ?? `Surah ${activeEntry.chapterId}`,
            rangeStart: Math.max(1, activeEntry.rangeStart ?? 1),
            rangeEnd: Math.max(
              Math.max(1, activeEntry.rangeStart ?? 1),
              activeEntry.rangeEnd ?? 3,
            ),
            stageLabel: stageMeta.label,
          });
        } else {
          setUnfinishedSession(null);
        }
        setScriptVariant(readStoredScriptVariant());
        const rawAtt = localStorage.getItem(STORAGE_KEYS.exerciseAttempts);
        if (rawAtt) {
          const parsed = JSON.parse(rawAtt) as ExerciseAttemptRecord[];
          if (Array.isArray(parsed)) setExerciseAttempts(parsed);
        }
      } catch {
        // Ignore storage read errors
      }
    }
  }, [route, actorKey, activeHifzChapterId]);

  const applyRestoredBackupToReactState = useCallback(
    (entries: Record<string, string>, targetActor: string) => {
      if (typeof window === "undefined") return;
      suppressNextAutoSyncRef.current = true;
      restoreBackupEntriesToStorage(entries, localStorage, targetActor);

      const savedTheme = entries.safh_theme_v1;
      if (savedTheme === "light" || savedTheme === "dark") {
        setTheme(savedTheme);
        document.documentElement.setAttribute("data-theme", savedTheme);
      }

      setScriptVariant(readStoredScriptVariant());

      if (entries.safh_hifz_reviews_v1) {
        try {
          setReviews(JSON.parse(entries.safh_hifz_reviews_v1) as Record<string, VerseReviewRecord>);
        } catch {
          // Ignore malformed reviews
        }
      }

      setOasisState(loadOrMigrateOasisState(new Date()));

      const restoredStreak = Number(entries.safh_streak_v1 ?? "0");
      if (Number.isFinite(restoredStreak)) {
        setStreakDays(Math.max(0, Math.floor(restoredStreak)));
      }

      if (entries.safh_activity_log_v1) {
        try {
          setActivityLog(JSON.parse(entries.safh_activity_log_v1) as Record<string, number>);
        } catch {
          // Ignore
        }
      }

      let restoredLastChapter = 0;
      if (entries.safh_last_studied_v1) {
        try {
          const parsedLast = JSON.parse(entries.safh_last_studied_v1) as {
            chapterId?: number;
            nameSimple?: string;
            verseNumber?: number;
          };
          if (parsedLast.chapterId && parsedLast.verseNumber) {
            restoredLastChapter = parsedLast.chapterId;
            setLastStudied({
              chapterId: parsedLast.chapterId,
              nameSimple:
                parsedLast.nameSimple ??
                QURAN_SURAH_META[parsedLast.chapterId - 1]?.nameSimple ??
                `Surah ${parsedLast.chapterId}`,
              verseNumber: parsedLast.verseNumber,
            });
            setResumeTargetVerse(parsedLast.verseNumber);
          }
        } catch {
          // Ignore
        }
      }

      if (entries.safh_selected_portion_v1) {
        const portion = parseSelectedPortionFallback(
          entries.safh_selected_portion_v1,
          restoredLastChapter || 1,
        );
        setSelectedPortion(portion);
        setActiveHifzChapterId(portion.chapterId);
        if (restoredLastChapter !== portion.chapterId) {
          setResumeTargetVerse(portion.startVerse);
        }
      } else if (restoredLastChapter >= 1) {
        setSelectedPortion(buildPortionFromSurah(restoredLastChapter));
        setActiveHifzChapterId(restoredLastChapter);
      }

      if (entries.safh_daily_verse_activity_v1) {
        try {
          const parsedDva = JSON.parse(entries.safh_daily_verse_activity_v1) as DailyVerseActivityState;
          if (parsedDva && typeof parsedDva.date === "string") {
            setDailyVerseActivity({
              date: parsedDva.date,
              studiedKeys: Array.isArray(parsedDva.studiedKeys) ? parsedDva.studiedKeys : [],
              revisedKeys: Array.isArray(parsedDva.revisedKeys) ? parsedDva.revisedKeys : [],
              examKeys: Array.isArray(parsedDva.examKeys) ? parsedDva.examKeys : [],
            });
          }
        } catch {
          // Ignore
        }
      }

      if (entries.safh_exercise_attempts_v1) {
        try {
          const parsedAtt = JSON.parse(entries.safh_exercise_attempts_v1) as ExerciseAttemptRecord[];
          if (Array.isArray(parsedAtt)) setExerciseAttempts(parsedAtt);
        } catch {
          // Ignore
        }
      }

      if (entries.safh_targeted_practice_v1) {
        try {
          const parsedTgt = JSON.parse(entries.safh_targeted_practice_v1) as TargetedPracticeTask[];
          if (Array.isArray(parsedTgt)) setTargetedTasks(parsedTgt);
        } catch {
          // Ignore
        }
      }

      setMemorisationInventory(loadMemorisationInventory());
      setDailyPlanOptIn(entries.safh_daily_plan_optin_v1 === "true");

      if (entries.safh_daily_plan_v1) {
        try {
          const parsedPlan = JSON.parse(entries.safh_daily_plan_v1) as DailyPlanState;
          if (parsedPlan && typeof parsedPlan.date === "string") {
            setDailyPlan(parsedPlan);
          }
        } catch {
          // Ignore
        }
      }

      if (entries.safh_circle_participant_v1) {
        setParticipantName(entries.safh_circle_participant_v1);
      }

      emitBackupRestoredEvent();
    },
    [],
  );

  const uploadAccountBackup = useCallback(
    async (opts?: {
      keepalive?: boolean;
      overrideEntries?: Record<string, string>;
      targetActorKey?: string;
    }): Promise<boolean> => {
      if (typeof window === "undefined") return false;
      const targetActor = opts?.targetActorKey ?? actorKey;
      if (!targetActor || targetActor === "guest") return false;

      const entries =
        opts?.overrideEntries ?? collectLocalBackupEntries(localStorage, targetActor);
      const performance = computePerformanceFromEntries(entries);
      const updatedAt = new Date().toISOString();

      setCloudSyncState((prev) => ({
        ...prev,
        status: "syncing",
        errorMessage: null,
        cloudPerformance: performance,
      }));

      try {
        const res = await fetch("/api/account-backup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          keepalive: Boolean(opts?.keepalive),
          body: JSON.stringify({
            schemaVersion: BACKUP_SCHEMA_VERSION,
            updatedAt,
            performance,
            data: entries,
          }),
        });
        const payload = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          updatedAt?: string;
          performance?: AccountBackupPerformance;
          persistenceMode?: BackupPersistenceMode;
          persistenceReady?: boolean;
          error?: string;
        };

        if (res.status === 503 || payload.persistenceReady === false) {
          setCloudSyncState((prev) => ({
            ...prev,
            status: "unavailable",
            persistenceMode: payload.persistenceMode ?? "unavailable",
            errorMessage: payload.error ?? "Cloud backup storage unavailable.",
          }));
          return false;
        }

        if (!res.ok || !payload.ok) {
          setCloudSyncState((prev) => ({
            ...prev,
            status: "error",
            errorMessage: payload.error ?? "Backup sync failed.",
          }));
          return false;
        }

        setCloudSyncState((prev) => ({
          ...prev,
          status: "synced",
          lastSyncedAt: payload.updatedAt ?? updatedAt,
          persistenceMode: payload.persistenceMode ?? prev.persistenceMode,
          errorMessage: null,
          cloudPerformance: payload.performance ?? performance,
        }));
        return true;
      } catch {
        setCloudSyncState((prev) => ({
          ...prev,
          status: "error",
          errorMessage: "Could not reach cloud backup server.",
        }));
        return false;
      }
    },
    [actorKey],
  );

  // Isolate user-scoped progress on account switches/sign-out AND auto-restore + merge on sign-in
  useEffect(() => {
    if (typeof window === "undefined" || isLoading) return;
    const nextOwner = data?.isLoggedIn && data.accountIsolationKey ? data.accountIsolationKey : "guest";
    let cancelled = false;

    const runAccountLifecycle = async () => {
      try {
        const prevOwner = localStorage.getItem(STORAGE_KEYS.accountOwner);
        const preSwitchLocalEntries =
          prevOwner === "guest" && nextOwner !== "guest"
            ? collectLocalBackupEntries(localStorage, "guest")
            : {};

        const switchingAwayFromSignedInUser = Boolean(
          prevOwner && prevOwner !== "guest" && prevOwner !== nextOwner,
        );
        if (switchingAwayFromSignedInUser) {
          cloudReadyForActorRef.current = null;
          lastSyncedCircleSigRef.current.clear();
          localStorage.removeItem(STORAGE_KEYS.reviews);
          localStorage.removeItem(STORAGE_KEYS.lastStudied);
          localStorage.removeItem(STORAGE_KEYS.lastViewed);
          localStorage.removeItem(STORAGE_KEYS.selectedPortion);
          localStorage.removeItem(STORAGE_KEYS.dailyVerseActivity);
          localStorage.removeItem(STORAGE_KEYS.exerciseAttempts);
          localStorage.removeItem(STORAGE_KEYS.activityLog);
          localStorage.removeItem(STORAGE_KEYS.streak);
          localStorage.removeItem(STORAGE_KEYS.streakDate);
          localStorage.removeItem(DAILY_PLAN_STORAGE_KEY);
          localStorage.removeItem(MEMORISATION_INVENTORY_KEY);
          localStorage.removeItem("safh_targeted_practice_v1");
          localStorage.removeItem("safh_guided_session_v1");
          localStorage.removeItem(GUIDED_SESSIONS_V2_KEY);
          localStorage.removeItem("safh_recorded_sessions_v1");
          localStorage.removeItem("safh_exam_accuracy_v1");
          localStorage.removeItem("safh_portion_revision_logs_v1");
          localStorage.removeItem("safh_studio_notes_v1");
          localStorage.removeItem("safh_oasis_state_v3");
          localStorage.removeItem("safh_oasis_state_v2");
          setReviews({});
          setActivityLog({});
          setStreakDays(0);
          setLastStudied(null);
          setUnfinishedSession(null);
          setExerciseAttempts([]);
          setTargetedTasks([]);
          setMemorisationInventory(createEmptyInventoryState(new Date()));
          setOasisState(createFreshDailyState(new Date()));
          setDailyVerseActivity({
            date: getLocalDateKey(),
            studiedKeys: [],
            revisedKeys: [],
            examKeys: [],
          });
        }
        localStorage.setItem(STORAGE_KEYS.accountOwner, nextOwner);

        if (nextOwner === "guest") {
          cloudReadyForActorRef.current = null;
          setCloudSyncState({
            status: "idle",
            lastSyncedAt: null,
            lastRestoredAt: null,
            persistenceMode: null,
            errorMessage: null,
            cloudPerformance: null,
          });
          return;
        }

        if (cloudReadyForActorRef.current === nextOwner) {
          return;
        }

        setCloudSyncState((prev) => ({
          ...prev,
          status: "restoring",
          errorMessage: null,
        }));

        const res = await fetch("/api/account-backup", { cache: "no-store" });
        if (cancelled) return;
        const payload = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          backup?: AccountBackupSnapshot | null;
          persistenceMode?: BackupPersistenceMode;
          persistenceReady?: boolean;
          error?: string;
        };

        if (!res.ok || !payload.ok) {
          cloudReadyForActorRef.current = nextOwner;
          setCloudSyncState((prev) => ({
            ...prev,
            status: "error",
            persistenceMode: payload.persistenceMode ?? null,
            errorMessage: payload.error ?? "Could not read cloud backup.",
          }));
          return;
        }

        if (!payload.persistenceReady) {
          cloudReadyForActorRef.current = nextOwner;
          setCloudSyncState((prev) => ({
            ...prev,
            status: "unavailable",
            persistenceMode: payload.persistenceMode ?? "unavailable",
            errorMessage: "Cloud backup requires Redis on production deployments.",
          }));
          return;
        }

        const currentLocalEntries =
          Object.keys(preSwitchLocalEntries).length > 0
            ? preSwitchLocalEntries
            : collectLocalBackupEntries(localStorage, nextOwner);
        const hasLocal = hasMeaningfulBackupData(currentLocalEntries);

        if (payload.backup && payload.backup.data) {
          const mergedEntries = hasLocal
            ? mergeBackupEntries({
                localEntries: currentLocalEntries,
                cloudEntries: payload.backup.data,
                localUpdatedAt: new Date().toISOString(),
                cloudUpdatedAt: payload.backup.updatedAt,
              })
            : payload.backup.data;

          applyRestoredBackupToReactState(mergedEntries, nextOwner);
          const perf = computePerformanceFromEntries(mergedEntries);
          cloudReadyForActorRef.current = nextOwner;

          setCloudSyncState({
            status: "synced",
            lastSyncedAt: payload.backup.updatedAt,
            lastRestoredAt: new Date().toISOString(),
            persistenceMode: payload.persistenceMode ?? null,
            errorMessage: null,
            cloudPerformance: perf,
          });

          // If local guest data merged into cloud, persist merged state cleanly right away
          if (hasLocal) {
            await uploadAccountBackup({
              overrideEntries: mergedEntries,
              targetActorKey: nextOwner,
            });
          } else {
            pushNotice("Restored your Quran ID progress, Jannah Tree & performance history.", "success");
          }
        } else {
          // Brand new Quran ID backup: immediately back up current local progress
          cloudReadyForActorRef.current = nextOwner;
          if (hasLocal) {
            await uploadAccountBackup({
              overrideEntries: currentLocalEntries,
              targetActorKey: nextOwner,
            });
            pushNotice("Backed up your device progress to your Quran ID.", "success");
          } else {
            setCloudSyncState({
              status: "synced",
              lastSyncedAt: null,
              lastRestoredAt: null,
              persistenceMode: payload.persistenceMode ?? null,
              errorMessage: null,
              cloudPerformance: computePerformanceFromEntries(currentLocalEntries),
            });
          }
        }
      } catch {
        cloudReadyForActorRef.current = nextOwner;
      }
    };

    void runAccountLifecycle();
    return () => {
      cancelled = true;
    };
  }, [
    isLoading,
    data?.isLoggedIn,
    data?.accountIsolationKey,
    applyRestoredBackupToReactState,
    uploadAccountBackup,
    pushNotice,
  ]);

  // Real-time debounced backup & performance sync whenever learning records change while signed in
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (actorKey === "guest" || cloudReadyForActorRef.current !== actorKey) return;

    const scheduleBackupSync = () => {
      if (suppressNextAutoSyncRef.current) {
        suppressNextAutoSyncRef.current = false;
        return;
      }
      if (autoSyncTimerRef.current) {
        window.clearTimeout(autoSyncTimerRef.current);
      }
      autoSyncTimerRef.current = window.setTimeout(() => {
        void uploadAccountBackup();
        const nowMs = Date.now();
        if (nowMs - lastQfUserSyncAtRef.current >= 45_000) {
          lastQfUserSyncAtRef.current = nowMs;
          void fetch("/api/user-sync", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              chapterId: activeHifzChapterId,
              masteredCount: Object.values(reviews).filter(
                (r) =>
                  r.lastPracticeType === "retained" ||
                  r.lastPracticeType === "independent-recall" ||
                  r.repetitions >= 3,
              ).length,
              drops: oasisState.today.drops,
              streakDays: oasisState.activityStreak.current,
            }),
          }).catch(() => {});
        }
      }, 900);
    };

    scheduleBackupSync();

    const onLocalChanged = () => scheduleBackupSync();
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        void uploadAccountBackup({ keepalive: true });
      }
    };

    window.addEventListener(SAFH_LOCAL_STATE_CHANGED_EVENT, onLocalChanged);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.removeEventListener(SAFH_LOCAL_STATE_CHANGED_EVENT, onLocalChanged);
      document.removeEventListener("visibilitychange", onVisibility);
      if (autoSyncTimerRef.current) {
        window.clearTimeout(autoSyncTimerRef.current);
      }
    };
  }, [
    actorKey,
    activeHifzChapterId,
    reviews,
    oasisState,
    exerciseAttempts,
    targetedTasks,
    activityLog,
    streakDays,
    lastStudied,
    memorisationInventory,
    dailyPlan,
    dailyPlanOptIn,
    selectedPortion,
    dailyVerseActivity,
    scriptVariant,
    theme,
    participantName,
    uploadAccountBackup,
  ]);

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
      portionLogs: loadPortionRevisionLogs(),
      preserveEditsFrom: dailyPlan,
    });
    persistDailyPlan(next);
  };

  const handleToggleDailyPlanOptIn = (enabled: boolean) => {
    setDailyPlanOptIn(enabled);
    try {
      localStorage.setItem("safh_daily_plan_optin_v1", enabled ? "true" : "false");
    } catch {
      // Ignore
    }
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

  // Navigate cleanly to Hifz Studio without fabricating lastStudied before actual study
  const handleSelectSharedPortion = useCallback((portion: SharedQuranPortion) => {
    setSelectedPortion(portion);
    setActiveHifzChapterId(portion.chapterId);
    setResumeTargetVerse(portion.startVerse);
    try {
      localStorage.setItem(STORAGE_KEYS.selectedPortion, JSON.stringify(portion));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const recordDailyVerseKeys = useCallback(
    (bucket: "studiedKeys" | "revisedKeys" | "examKeys", keys: string[]) => {
      if (!keys.length) return;
      const todayKey = getLocalDateKey();
      setDailyVerseActivity((prev) => {
        const base: DailyVerseActivityState =
          prev.date === todayKey
            ? prev
            : { date: todayKey, studiedKeys: [], revisedKeys: [], examKeys: [] };
        const merged = new Set(base[bucket]);
        let added = false;
        for (const k of keys) {
          if (k && !merged.has(k)) {
            merged.add(k);
            added = true;
          }
        }
        if (!added && prev.date === todayKey) return prev;
        const next: DailyVerseActivityState = {
          ...base,
          [bucket]: Array.from(merged),
        };
        try {
          localStorage.setItem(STORAGE_KEYS.dailyVerseActivity, JSON.stringify(next));
        } catch {
          // Ignore
        }
        return next;
      });
    },
    [],
  );

  const handleNavigateStudioAt = (
    chapterId: number,
    verseNumber = 1,
    juzNumber?: number,
  ) => {
    if (juzNumber) {
      const nextPortion = buildPortionFromJuz(juzNumber, chapterId);
      setActiveHifzChapterId(nextPortion.chapterId);
      setSelectedPortion(nextPortion);
      try {
        localStorage.setItem(STORAGE_KEYS.selectedPortion, JSON.stringify(nextPortion));
      } catch {
        // Ignore
      }
    } else {
      setActiveHifzChapterId(chapterId);
      setSelectedPortion((prev) => {
        const keepCurrent =
          prev.kind === "surah" &&
          prev.chapterId === chapterId &&
          verseNumber >= prev.startVerse &&
          verseNumber <= prev.endVerse;
        const next = keepCurrent ? prev : buildPortionFromSurah(chapterId);
        try {
          localStorage.setItem(STORAGE_KEYS.selectedPortion, JSON.stringify(next));
        } catch {
          // Ignore
        }
        return next;
      });
    }
    setResumeTargetVerse(verseNumber);
    router.push("/hifz");
  };

  const handleOpenReadingOnly = (chapterId: number) => {
    router.push(`/read/${chapterId}`);
  };
  useEffect(() => {
    if (!data?.isLoggedIn) return;

    const prof = data.accountProfile;
    if (prof && participantName === "Guest Memorizer") {
      const displayName =
        (prof.displayName && prof.displayName.trim()) ||
        (prof.username && prof.username.trim()) ||
        (prof.email && prof.email.split("@")[0]) ||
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
    data?.accountProfile,
    data?.streakSummary?.currentStreakDays,
    participantName,
    streakDays,
  ]);

  const toggleTheme = (target?: "dark" | "light") => {
    const next = target ?? (theme === "dark" ? "light" : "dark");
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem(STORAGE_KEYS.theme, next);
    } catch {
      // Ignore
    }
  };

  const handleClearLocalDeviceData = () => {
    try {
      localStorage.removeItem(STORAGE_KEYS.reviews);
      localStorage.removeItem(STORAGE_KEYS.lastStudied);
      localStorage.removeItem(STORAGE_KEYS.lastViewed);
      localStorage.removeItem(STORAGE_KEYS.selectedPortion);
      localStorage.removeItem(STORAGE_KEYS.dailyVerseActivity);
      localStorage.removeItem(STORAGE_KEYS.exerciseAttempts);
      localStorage.removeItem(STORAGE_KEYS.activityLog);
      localStorage.removeItem(STORAGE_KEYS.streak);
      localStorage.removeItem(STORAGE_KEYS.streakDate);
      localStorage.removeItem(DAILY_PLAN_STORAGE_KEY);
      localStorage.removeItem(MEMORISATION_INVENTORY_KEY);
      localStorage.removeItem(STORAGE_KEYS.onboarding);
      localStorage.removeItem("safh_targeted_practice_v1");
      localStorage.removeItem("safh_guided_session_v1");
      localStorage.removeItem(GUIDED_SESSIONS_V2_KEY);
      localStorage.removeItem(resolveGuidedStorageKey(actorKey));
      localStorage.removeItem("safh_daily_plan_optin_v1");
      localStorage.removeItem("safh_oasis_state_v3");
      localStorage.removeItem("safh_oasis_state_v2");
      setReviews({});
      setActivityLog({});
      setStreakDays(0);
      setLastStudied(null);
      setActiveHifzChapterId(1);
      setSelectedPortion(buildPortionFromSurah(1));
      setDailyVerseActivity({
        date: getLocalDateKey(),
        studiedKeys: [],
        revisedKeys: [],
        examKeys: [],
      });
      setUnfinishedSession(null);
      setDailyPlanOptIn(false);
      setExerciseAttempts([]);
      setTargetedTasks([]);
      setMemorisationInventory(createEmptyInventoryState(new Date()));
      setOasisState(createFreshDailyState(new Date()));
      pushNotice("Local learning history and Jannah Tree progress cleared on this device.", "success");
    } catch {
      pushNotice("Could not clear local storage in this browser.", "error");
    }
  };

  const markDailyStreakActive = useCallback((): number => {
    const todayKey = getLocalDateKey();
    let alreadyLogged = false;
    let storedStreak = 0;
    try {
      if (localStorage.getItem(STORAGE_KEYS.streakDate) === todayKey) {
        alreadyLogged = true;
      }
      const rawStreak = Number(localStorage.getItem(STORAGE_KEYS.streak) ?? "0");
      if (Number.isFinite(rawStreak) && rawStreak > 0) {
        storedStreak = Math.floor(rawStreak);
      }
    } catch {
      // Ignore
    }
    if (alreadyLogged) {
      return storedStreak;
    }
    let computedNext = storedStreak + 1;
    setStreakDays((prev) => {
      const next = Math.max(prev, storedStreak) + 1;
      computedNext = next;
      try {
        localStorage.setItem(STORAGE_KEYS.streak, String(next));
        localStorage.setItem(STORAGE_KEYS.streakDate, todayKey);
      } catch {
        // Ignore
      }
      return next;
    });
    return computedNext;
  }, []);

  const recordDailyActivity = useCallback((weight = 1) => {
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
  }, []);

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
        triggerWaterPulse(true);
      }
      if (!meta.duplicate && meta.ineligible) {
        pushNotice("Complete the minimum activity requirement before logging Jannah Tree progress.", "error");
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
      triggerWaterPulse(meta.awardedDrops > 0);
      if (meta.awardedDrops > 0) {
        pushNotice(
          "33 repetitions completed (+1 daily tree drop in Jannah Tree).",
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
        triggerWaterPulse(true);
        pushNotice(`Hadith reading for ${verseKey} logged (+1 Jannah Tree drop).`, "success");
      } else if (!meta.duplicate) {
        pushNotice(`Hadith reading for ${verseKey} recorded in your daily activity.`, "success");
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
        triggerWaterPulse(true);
        pushNotice(
          `Quran listening logged (+${awarded} Jannah Tree drop${awarded > 1 ? "s" : ""}).`,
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
    recordDailyVerseKeys("studiedKeys", [verseKey]);
    recordDailyVerseKeys("revisedKeys", [verseKey]);

    // Credit canonical per-ayah engagement once per distinct ayah per day (+1 drop).
    void commitOasisMutation((latest) => {
      const res = recordAyahEngagement(latest, verseKey, "revision", new Date());
      return { state: res.state, meta: res };
    }).then(({ state, meta }) => {
      setOasisState(state);
      if (meta.awardedDrops > 0) {
        triggerWaterPulse(true);
      }
    });

    const softLabel =
      rating === "again"
        ? "Again"
        : rating === "hard"
          ? "Hard"
          : rating === "good"
            ? "Good"
            : "Easy";
    if (dropsEarned > 0) {
      const [chStr, vStr] = verseKey.split(":");
      if (rating === "good" || rating === "mastered") {
        logReadingSessionIfSignedIn(Number(chStr) || 1, Number(vStr) || 1);
      }
      markDailyStreakActive();
      recordDailyActivity(1);
      pushNotice(`Saved ${verseKey} · ${softLabel} (next in ${updatedRecord.intervalDays}d)`, "success");
    } else {
      recordDailyActivity(1);
      pushNotice(`Saved ${verseKey} · ${softLabel} (re-test tomorrow)`, "success");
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

  const {
    data: circlesListData,
    error: circlesListError,
    isLoading: isCirclesLoading,
    mutate: mutateCirclesList,
  } = useSWR<{
    ok: boolean;
    circles: AuthorizedCircleView[];
    persistence: CirclePersistenceMode;
    persistenceAvailable: boolean;
    actor?: { isGuest: boolean; defaultDisplayName: string };
  }>(
    route === "circles" ||
      route === "today" ||
      route === "hifz" ||
      route === "revision" ||
      route === "exam" ||
      route === "reader" ||
      route === "oasis" ||
      route === "progress"
      ? "/api/circles"
      : null,
    fetchJson,
    {
      refreshInterval: route === "circles" ? 8000 : 0,
      revalidateOnFocus: route === "circles",
      revalidateOnReconnect: true,
    },
  );

  const circlesList = useMemo(
    () => circlesListData?.circles ?? [],
    [circlesListData?.circles],
  );
  const effectiveSelectedCircleId = pathCircleId ?? selectedCircleId;

  useEffect(() => {
    if (route !== "circles" || isCirclesLoading || !effectiveSelectedCircleId) {
      return;
    }
    const found = circlesList.some((item) => item.id === effectiveSelectedCircleId);
    setUnauthorizedCircleRequested(!found);
  }, [route, isCirclesLoading, effectiveSelectedCircleId, circlesList]);

  const parseCircleApiError = async (response: Response, fallback: string) => {
    const body = (await response.json().catch(() => ({}))) as { message?: string };
    return new Error(body.message || fallback);
  };

  const handleCreatePrivateCircle = async (payload: {
    name: string;
    description: string;
    type: CircleType;
    learningObjective: LearningObjective;
    goalLabel: string;
    targetDate: string | null;
    displayName: string;
    shareProgress: boolean;
  }): Promise<AuthorizedCircleView> => {
    const response = await fetch("/api/circles", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      throw await parseCircleApiError(response, "Unable to create circle.");
    }
    const result = (await response.json()) as { ok: boolean; circle: AuthorizedCircleView };
    await mutateCirclesList();
    setUnauthorizedCircleRequested(false);
    return result.circle;
  };

  const handleLookupCircleInvite = async (code: string): Promise<PublicInvitePreview> => {
    const response = await fetch(
      `/api/circles/invite/${encodeURIComponent(code.trim())}`,
      { credentials: "include", cache: "no-store" },
    );
    if (!response.ok) {
      throw await parseCircleApiError(response, "Invitation code is invalid.");
    }
    const result = (await response.json()) as { ok: boolean; preview: PublicInvitePreview };
    return result.preview;
  };

  const handleJoinCircleInvite = async (payload: {
    code: string;
    displayName: string;
    shareProgress: boolean;
  }): Promise<{ circle: AuthorizedCircleView; alreadyMember: boolean }> => {
    const response = await fetch("/api/circles/join", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      throw await parseCircleApiError(response, "Unable to join this circle.");
    }
    const result = (await response.json()) as {
      ok: boolean;
      circle: AuthorizedCircleView;
      alreadyMember: boolean;
    };
    await mutateCirclesList();
    setInviteCodeFromUrl("");
    setUnauthorizedCircleRequested(false);
    return { circle: result.circle, alreadyMember: Boolean(result.alreadyMember) };
  };

  const handleMutatePrivateCircle = async (
    targetCircleId: string,
    body: Record<string, unknown>,
  ): Promise<{
    circle: AuthorizedCircleView | null;
    deleted: boolean;
    left: boolean;
    khatamEventId: string | null;
    oasisAwardEligible: boolean;
  }> => {
    const response = await fetch(`/api/circles/${encodeURIComponent(targetCircleId)}`, {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      throw await parseCircleApiError(response, "Could not update circle.");
    }
    const result = (await response.json()) as {
      ok: boolean;
      circle: AuthorizedCircleView | null;
      deleted: boolean;
      left: boolean;
      khatamEventId: string | null;
      oasisAwardEligible: boolean;
    };

    if (
      body.action === "khatam-complete" &&
      result.oasisAwardEligible &&
      result.khatamEventId
    ) {
      const juzNumber = Number(body.juzNumber) || 1;
      logReadingSessionIfSignedIn(getJuzStartChapterId(juzNumber), 1);
      awardOasisEvent(
        {
          eventId: result.khatamEventId,
          category: "khatam",
          meaningfulUnits: 1,
          summaryLabel: `Juz / Parah ${juzNumber} completed`,
        },
        `Juz / Parah ${juzNumber} completed (+3 daily Jannah Tree drops).`,
        true,
      );
    }

    await mutateCirclesList();
    return {
      circle: result.circle,
      deleted: Boolean(result.deleted),
      left: Boolean(result.left),
      khatamEventId: result.khatamEventId ?? null,
      oasisAwardEligible: Boolean(result.oasisAwardEligible),
    };
  };

  const handleOpenJuzInStudio = (startChapterId: number, juzNumber: number) => {
    const juzPortion = buildPortionFromJuz(juzNumber, startChapterId);
    handleSelectSharedPortion(juzPortion);
    setResumeTargetVerse(juzPortion.startVerse);
    pushNotice(`Opened Juz / Parah ${juzNumber} in Hifz Studio.`, "success");
    router.push(`/hifz?juz=${juzNumber}&chapter=${juzPortion.chapterId}`, { scroll: false });
  };

  const handleOpenCircleGoalInStudio = (portion?: SharedQuranPortion | null) => {
    if (portion) {
      handleSelectSharedPortion(portion);
      setResumeTargetVerse(portion.startVerse);
      pushNotice(`Opened ${portion.label} in Hifz Studio.`, "success");
      const query = portion.juzNumber
        ? `?juz=${portion.juzNumber}&chapter=${portion.chapterId}`
        : `?chapter=${portion.chapterId}&start=${portion.startVerse}&end=${portion.endVerse}`;
      router.push(`/hifz${query}`, { scroll: false });
      return;
    }
    router.push("/hifz", { scroll: false });
  };

  const authAction = getAuthActionView(data ?? null);
  const routeAccess = getRouteAccess(route, data ?? null);
  const profileView = getUserProfileView(data ?? null);
  const notesView = getListView("note", data?.notes);
  const bookmarksView = getListView("bookmark", data?.bookmarks);
  const collectionsView = getListView("collection", data?.collections);
  const goalRows = getDisplayRows(data?.goals?.data);
  const preferenceRows = getDisplayRows(data?.preferences?.data);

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

  const autoSyncedReaderKeyRef = useRef<string | null>(null);

  useEffect(() => {
    setReaderChapter(activeReaderChapterId);
  }, [activeReaderChapterId]);

  // Automatically record genuine reading dwell on /read/[chapterId] toward Jannah Tree & streak
  useEffect(() => {
    if (route !== "reader" || !readerData?.chapter?.id || !readerData.verses?.length) {
      return;
    }
    const todayKey = getLocalDateKey();
    const dedupeSig = `${todayKey}:${readerData.chapter.id}`;
    if (autoSyncedReaderKeyRef.current === dedupeSig) {
      return;
    }
    const verseKeys = readerData.verses
      .slice(0, 3)
      .map((v) => v.verseKey)
      .filter((vk): vk is string => Boolean(vk && /^\d+:\d+$/.test(vk)));
    if (verseKeys.length === 0) return;

    const timer = window.setTimeout(() => {
      autoSyncedReaderKeyRef.current = dedupeSig;
      recordDailyVerseKeys("studiedKeys", verseKeys);
      void commitOasisMutation((latest) => {
        let curr = latest;
        let awarded = 0;
        const now = new Date();
        for (const vk of verseKeys) {
          const res = recordAyahEngagement(curr, vk, "hifz", now);
          curr = res.state;
          awarded += res.awardedDrops;
        }
        return { state: curr, meta: awarded };
      }).then(({ state, meta: awarded }) => {
        setOasisState(state);
        if (awarded > 0) {
          triggerWaterPulse(true);
          markDailyStreakActive();
          recordDailyActivity(1);
        }
      });
    }, 5500);

    return () => window.clearTimeout(timer);
  }, [
    route,
    readerData?.chapter?.id,
    readerData?.verses,
    recordDailyVerseKeys,
    triggerWaterPulse,
    markDailyStreakActive,
    recordDailyActivity,
  ]);

  useEffect(() => {
    if (data?.flashNotice?.message) {
      pushNotice(data.flashNotice.message, data.flashNotice.type);
    }
  }, [data?.flashNotice?.message, data?.flashNotice?.type, pushNotice]);

  useEffect(() => {
    if (data?.authError) {
      pushNotice(data.authError, "error", true);
    }
  }, [data?.authError, pushNotice]);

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
  const circlesSummary = useMemo(
    () => circlesList.map(toCircleTodayCommitment),
    [circlesList],
  );
  const myKhatamCompletedTotal = useMemo(
    () =>
      circlesList.reduce((acc, item) => acc + item.stats.myCompletedJuzCount, 0),
    [circlesList],
  );
  const directedJuzNumber = useMemo(() => {
    for (const item of circlesList) {
      if (item.type === "khatam" && item.stats.myAssignedJuz.length > 0) {
        return item.stats.myAssignedJuz[0] ?? null;
      }
    }
    return null;
  }, [circlesList]);
  const mySharedSnapshot: SharedProgressSnapshot = useMemo(() => {
    const todaySummary = selectTodayActivity(oasisState);
    const trailing7Days = buildTrailingSevenDaysPresence(
      oasisState.activityLedger,
      oasisState.today.date,
    );
    const activeWeekDays = countLastSevenActiveDays(
      oasisState.activityLedger,
      oasisState.today.date,
    );
    return {
      dateKey: oasisState.today.date,
      qualifiedToday: todaySummary.hadActiveActivityToday,
      completedDaysThisWeek: activeWeekDays,
      trailing7Days,
      focusAreaLabel: selectedPortion.label || activeSurahTitle,
      updatedAt: oasisState.today.date,
    };
  }, [oasisState, selectedPortion.label, activeSurahTitle]);

  // Reset pending Circle sync cache & refresh list when switching accounts or signing out
  useEffect(() => {
    lastSyncedCircleSigRef.current.clear();
    void mutateCirclesList();
  }, [actorKey, mutateCirclesList]);

  // Refresh Circle view & trigger pending upload check on reconnect or window focus
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleReconnectOrFocus = () => {
      setCircleSyncRetryTick((tick) => tick + 1);
      if (route === "circles") {
        void mutateCirclesList();
      }
    };
    window.addEventListener("online", handleReconnectOrFocus);
    window.addEventListener("focus", handleReconnectOrFocus);
    return () => {
      window.removeEventListener("online", handleReconnectOrFocus);
      window.removeEventListener("focus", handleReconnectOrFocus);
    };
  }, [route, mutateCirclesList]);

  // Global deduplicated background Circle progress sync:
  // Updates opted-in Circles right after genuine learning activity without requiring
  // users to open /circles first, never caches failed uploads as synced, and retries cleanly.
  useEffect(() => {
    if (oasisState.today.date === "2026-01-01" || circlesList.length === 0) return;

    const candidates: Array<{ circleId: string; sig: string }> = [];
    for (const circle of circlesList) {
      if (!circle.myShareProgress) {
        lastSyncedCircleSigRef.current.delete(circle.id);
        continue;
      }
      const sig = buildCircleSyncSignature({
        circleId: circle.id,
        dateKey: mySharedSnapshot.dateKey,
        qualifiedToday: mySharedSnapshot.qualifiedToday,
        completedDaysLast7: mySharedSnapshot.completedDaysThisWeek,
        trailing7Days: mySharedSnapshot.trailing7Days,
        focusAreaLabel: mySharedSnapshot.focusAreaLabel,
      });
      if (lastSyncedCircleSigRef.current.get(circle.id) !== sig) {
        candidates.push({ circleId: circle.id, sig });
      }
    }

    if (candidates.length === 0) return;

    let cancelled = false;
    let retryTimer: number | null = null;
    const timer = window.setTimeout(() => {
      void Promise.all(
        candidates.map(async ({ circleId, sig }) => {
          try {
            const response = await fetch(`/api/circles/${encodeURIComponent(circleId)}`, {
              method: "POST",
              credentials: "include",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({
                action: "sync-my-progress",
                snapshot: {
                  dateKey: mySharedSnapshot.dateKey,
                  qualifiedToday: mySharedSnapshot.qualifiedToday,
                  completedDaysThisWeek: mySharedSnapshot.completedDaysThisWeek,
                  trailing7Days: mySharedSnapshot.trailing7Days,
                  focusAreaLabel: mySharedSnapshot.focusAreaLabel,
                  updatedAt: new Date().toISOString(),
                },
              }),
            });
            if (response.ok) {
              lastSyncedCircleSigRef.current.set(circleId, sig);
              return true;
            }
            return false;
          } catch {
            return false;
          }
        }),
      ).then((outcomes) => {
        if (cancelled) return;
        const hadSuccess = outcomes.some(Boolean);
        const hadFailure = outcomes.some((ok) => !ok);
        if (hadSuccess && route === "circles") {
          void mutateCirclesList();
        }
        if (hadFailure) {
          retryTimer = window.setTimeout(() => {
            setCircleSyncRetryTick((tick) => tick + 1);
          }, 6000);
        }
      });
    }, 1200);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (retryTimer !== null) window.clearTimeout(retryTimer);
    };
  }, [
    circlesList,
    mySharedSnapshot,
    oasisState.today.date,
    route,
    mutateCirclesList,
    circleSyncRetryTick,
  ]);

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
                    router.push("/hifz");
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
                  <p
                    className={`${styles["arabic-text"]} ${
                      scriptVariant === "indopak" ? "arabic-script-indopak" : "arabic-script"
                    }`}
                  >
                    {scriptVariant === "indopak"
                      ? verse.textIndopak ?? verse.arabicText
                      : verse.arabicText}
                  </p>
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
                    {item.arabicText ? (
                      <span
                        className={
                          scriptVariant === "indopak" ? "arabic-script-indopak" : "arabic-script"
                        }
                        style={{ fontSize: "1.3rem" }}
                      >
                        {scriptVariant === "indopak"
                          ? item.arabicIndopak ?? item.arabicText
                          : item.arabicText}
                      </span>
                    ) : null}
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

  const coverageSnapshot = useMemo(() => classifyQuranCoverageTiers(reviews), [reviews]);

  const renderSettings = () => (
    <SettingsWorkspace
      theme={theme}
      onToggleTheme={(target) => toggleTheme(target)}
      isLoggedIn={Boolean(data?.isLoggedIn)}
      accountProfile={data?.accountProfile ?? null}
      syncStatus={data?.syncStatus ?? null}
      profileId={dailyPlan.profile}
      budgetMinutes={dailyPlan.budgetMinutes}
      dailyPlanOptIn={dailyPlanOptIn}
      onToggleDailyPlanOptIn={handleToggleDailyPlanOptIn}
      onChangeProfile={(prof) => regenerateDailyPlan(prof, dailyPlan.budgetMinutes)}
      onChangeBudget={(mins) => regenerateDailyPlan(dailyPlan.profile, mins)}
      localStats={{
        ayahsStudied:
          coverageSnapshot.studied +
          coverageSnapshot.independentlyRecalled +
          coverageSnapshot.retained,
        ayahsRetained: coverageSnapshot.retained,
        completedTrees: oasisState.treeCompletionStats.totalCompletedTrees,
        streakDays: oasisState.activityStreak.current,
      }}
      onRefreshSession={() => void refreshUserSession()}
      onSyncProgress={() => void handleSyncToQuranId()}
      onClearLocalData={handleClearLocalDeviceData}
      onSignOut={() => void handleSignOutWithBackup()}
      onNotice={pushNotice}
    />
  );

  const handleRestoreFromCloudBackup = useCallback(
    async (mode: "merge" | "replace" = "merge") => {
      if (typeof window === "undefined" || actorKey === "guest") return;
      setCloudSyncState((prev) => ({ ...prev, status: "restoring", errorMessage: null }));
      try {
        const res = await fetch("/api/account-backup", { cache: "no-store" });
        const payload = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          backup?: AccountBackupSnapshot | null;
          persistenceMode?: BackupPersistenceMode;
          error?: string;
        };
        if (!res.ok || !payload.ok) {
          pushNotice(payload.error ?? "Could not fetch cloud backup.", "error");
          setCloudSyncState((prev) => ({
            ...prev,
            status: "error",
            errorMessage: payload.error ?? "Restore failed.",
          }));
          return;
        }
        if (!payload.backup?.data) {
          pushNotice("No earlier cloud backup found yet—backing up your current progress now.", "success");
          await uploadAccountBackup();
          return;
        }
        const entriesToApply =
          mode === "merge"
            ? mergeBackupEntries({
                localEntries: collectLocalBackupEntries(localStorage, actorKey),
                cloudEntries: payload.backup.data,
                localUpdatedAt: new Date().toISOString(),
                cloudUpdatedAt: payload.backup.updatedAt,
              })
            : payload.backup.data;

        applyRestoredBackupToReactState(entriesToApply, actorKey);
        const perf = computePerformanceFromEntries(entriesToApply);
        setCloudSyncState({
          status: "synced",
          lastSyncedAt: payload.backup.updatedAt,
          lastRestoredAt: new Date().toISOString(),
          persistenceMode: payload.persistenceMode ?? null,
          errorMessage: null,
          cloudPerformance: perf,
        });
        if (mode === "merge") {
          await uploadAccountBackup({ overrideEntries: entriesToApply, targetActorKey: actorKey });
        }
        pushNotice("Restored your saved progress, Hifz memory & Jannah Tree.", "success");
      } catch {
        pushNotice("Could not reach cloud backup server.", "error");
      }
    },
    [actorKey, applyRestoredBackupToReactState, pushNotice, uploadAccountBackup],
  );

  const handleSignOutWithBackup = useCallback(async () => {
    if (actorKey !== "guest") {
      await Promise.race([
        uploadAccountBackup(),
        new Promise((resolve) => setTimeout(resolve, 1400)),
      ]);
    }
    window.location.href = "/api/auth/logout";
  }, [actorKey, uploadAccountBackup]);

  const handleSyncToQuranId = async () => {
    try {
      const backupOk = await uploadAccountBackup();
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
        if (backupOk) {
          pushNotice("Cloud progress backup saved; Quran Foundation sync hit a temporary limit.", "success");
          return;
        }
        pushNotice(result.error ?? "Could not sync to Quran ID right now.", "error");
        return;
      }
      await mutate();
      pushNotice(
        result.data?.readingSessionLogged || result.data?.activityDayLogged || backupOk
          ? "Backed up learning progress & synced performance with Quran ID!"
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

    if (route === "today" || route === "home") {
      return (
        <TodayView
          oasisState={oasisState}
          reviews={reviews}
          activeChapterId={activeHifzChapterId}
          lastStudied={lastStudied}
          unfinishedSession={unfinishedSession}
          plan={dailyPlan}
          dailyPlanOptIn={dailyPlanOptIn}
          onToggleDailyPlanOptIn={handleToggleDailyPlanOptIn}
          circlesSummary={circlesSummary}
          theme={theme}
          isLoggedIn={Boolean(data?.isLoggedIn)}
          isAuthLoading={Boolean(isLoading && !data && !bootstrapError)}
          syncStatus={data?.syncStatus ?? null}
          onChangeProfile={(prof) => regenerateDailyPlan(prof, dailyPlan.budgetMinutes)}
          onChangeBudget={(mins) => regenerateDailyPlan(dailyPlan.profile, mins)}
          onRegeneratePlan={() => regenerateDailyPlan()}
          onTogglePlanItem={handleTogglePlanItem}
          onMovePlanItem={handleMovePlanItem}
          onOpenPlanItem={(item) => {
            if (item.targetRoute === "/exam") {
              setActiveHifzChapterId(item.targetChapterId);
              const targetSkill = item.examSkill ?? "mixed";
              setPendingExamSkill(targetSkill);
              router.push(`/exam?skill=${encodeURIComponent(targetSkill)}&chapter=${item.targetChapterId}`);
            } else if (item.targetRoute === "/revision") {
              setActiveHifzChapterId(item.targetChapterId);
              const revTab: RevisionTab =
                item.category === "manzil"
                  ? "manzil"
                  : item.category === "sabqi"
                    ? "sabqi"
                    : "due";
              setPendingRevisionTab(revTab);
              router.push(`/revision?tab=${encodeURIComponent(revTab)}&chapter=${item.targetChapterId}`);
            } else {
              handleNavigateStudioAt(item.targetChapterId, item.targetVerseNumber ?? 1);
            }
          }}
          onResumeStudio={handleNavigateStudioAt}
          onBeginRevision={() => {
            setPendingRevisionTab("due");
            router.push("/revision?tab=due");
          }}
          onReadChapter={handleOpenReadingOnly}
        />
      );
    }

    if (route === "revision") {
      return (
        <RevisionWorkspace
          reviews={reviews}
          inventory={memorisationInventory}
          targetedTasks={targetedTasks}
          activeChapterId={activeHifzChapterId}
          selectedPortion={selectedPortion}
          initialTab={pendingRevisionTab}
          onSelectPortion={handleSelectSharedPortion}
          onRecordRevisedVerses={(keys) => recordDailyVerseKeys("revisedKeys", keys)}
          onUpdateInventory={(next) => {
            setMemorisationInventory(next);
            saveMemorisationInventory(next);
          }}
          onRateVerse={handleRateVerse}
          onCompleteRevisionBatch={(eventId, reviewedCount, summaryLabel, coveredVerseKeys) => {
            if (coveredVerseKeys && coveredVerseKeys.length > 0) {
              void commitOasisMutation((latest) => {
                let curr = latest;
                let totalAwarded = 0;
                const now = new Date();
                for (const vk of coveredVerseKeys) {
                  const res = recordAyahEngagement(curr, vk, "revision", now);
                  curr = res.state;
                  totalAwarded += res.awardedDrops;
                }
                return { state: curr, meta: totalAwarded };
              }).then(({ state, meta: awarded }) => {
                setOasisState(state);
                if (awarded > 0) {
                  triggerWaterPulse(true);
                  pushNotice(
                    `${summaryLabel} logged (+${awarded} daily Jannah Tree drop${awarded === 1 ? "" : "s"})`,
                    "success",
                  );
                } else {
                  pushNotice(`${summaryLabel} saved cleanly.`, "success");
                }
              });
              return;
            }
            awardOasisEvent(
              {
                eventId,
                category: "revision",
                meaningfulUnits: reviewedCount,
                summaryLabel,
              },
              `${summaryLabel} logged (+2 daily Jannah Tree drops)`,
              true,
            );
          }}
          onOpenHifzStudio={handleNavigateStudioAt}
          onNotice={pushNotice}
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
          inventory={memorisationInventory}
          activeChapterId={activeHifzChapterId}
          isLoggedIn={Boolean(data?.isLoggedIn)}
          onOpenSurahInStudio={(chapterId, verseNumber = 1, juzNumber) =>
            handleNavigateStudioAt(chapterId, verseNumber, juzNumber)
          }
          onOpenSurahTest={(chapterId) => {
            handleSelectSharedPortion(buildPortionFromSurah(chapterId));
            router.push("/exam");
          }}
        />
      );
    }

    if (route === "exam") {
      return (
        <SafhExamView
          activeChapterId={activeHifzChapterId}
          selectedPortion={selectedPortion}
          initialSkill={pendingExamSkill}
          onSelectChapter={(chId) => handleSelectSharedPortion(buildPortionFromSurah(chId))}
          onSelectPortion={handleSelectSharedPortion}
          onRecordExamVerses={(keys) => {
            recordDailyVerseKeys("examKeys", keys);
            if (!keys.length) return;
            void commitOasisMutation((latest) => {
              let curr = latest;
              let awarded = 0;
              const now = new Date();
              for (const vk of keys) {
                const res = recordAyahEngagement(curr, vk, "exam", now);
                curr = res.state;
                awarded += res.awardedDrops;
              }
              return { state: curr, meta: awarded };
            }).then(({ state, meta: awarded }) => {
              setOasisState(state);
              if (awarded > 0) {
                triggerWaterPulse(true);
                markDailyStreakActive();
                recordDailyActivity(1);
              }
            });
          }}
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
              `${label} logged (+2 daily Jannah Tree drops)`,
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
      return (
        <SafhOasisView
          oasisState={oasisState}
          theme={theme}
          waterPulseKey={waterPulse.key}
          waterPulseGrow={waterPulse.growMorph}
          masteredAyahs={masteredCount}
          activeSurahTitle={activeSurahTitle}
          circleJuzCompleted={myKhatamCompletedTotal}
          fullscreen={shellFocusMode}
          initialTab={oasisInitialTab}
          initialPreviewExample={oasisPreviewExample}
          onFullscreenChange={setShellFocusMode}
          onSelectDhikrPhrase={handleSelectDhikrPhrase}
          onTapDhikr={handleTapDhikr}
          onUndoDhikr={handleUndoDhikr}
          onUpdateTodayPersonalization={handleUpdateTodayPersonalization}
          onUpdateHistoricalPersonalization={handleUpdateHistoricalPersonalization}
          onNotice={(msg) => pushNotice(msg, "success")}
        />
      );
    }

    if (route === "beta") {
      return <BetaIntroView />;
    }

    if (route === "research") {
      return <PublicResearchSummaryView />;
    }

    if (route === "feedback-research") {
      return <ResearchSurveyView theme={theme} onNotice={pushNotice} />;
    }

    if (route === "feedback-thanks") {
      return (
        <Suspense fallback={null}>
          <FeedbackThanksView />
        </Suspense>
      );
    }

    if (route === "admin-feedback") {
      return <AdminFeedbackView />;
    }

    if (route === "feedback") {
      return <FeedbackView theme={theme} onNotice={pushNotice} />;
    }

    if (route === "circles") {
      return (
        <CirclesWorkspace
          circles={circlesList}
          selectedCircleId={effectiveSelectedCircleId}
          isLoading={isCirclesLoading}
          loadError={
            circlesListError
              ? getErrorMessage(circlesListError, "Could not load your circles.")
              : null
          }
          persistence={circlesListData?.persistence ?? "file"}
          persistenceAvailable={circlesListData?.persistenceAvailable ?? true}
          defaultDisplayName={
            circlesListData?.actor?.defaultDisplayName ||
            (participantName && participantName !== "Guest Memorizer"
              ? participantName
              : "Learner")
          }
          mySharedSnapshot={mySharedSnapshot}
          initialInviteCode={inviteCodeFromUrl}
          unauthorizedCircleRequested={unauthorizedCircleRequested}
          onSelectCircle={(nextCircleId) => {
            setSelectedCircleId(nextCircleId);
            setUnauthorizedCircleRequested(false);
            if (nextCircleId) {
              router.push(`/circles/${encodeURIComponent(nextCircleId)}`, {
                scroll: false,
              });
            } else {
              router.push("/circles", { scroll: false });
            }
          }}
          onRefresh={async () => {
            await mutateCirclesList();
          }}
          onCreateCircle={handleCreatePrivateCircle}
          onLookupInvite={handleLookupCircleInvite}
          onJoinInvite={handleJoinCircleInvite}
          onMutateCircle={handleMutatePrivateCircle}
          onOpenJuzInStudio={handleOpenJuzInStudio}
          onOpenHifzStudio={handleOpenCircleGoalInStudio}
          onNotice={pushNotice}
        />
      );
    }

    if (!routeAccess.canAccess) {
      return (
        <section className={styles.panel}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-start",
              gap: 10,
              marginBottom: 12,
            }}
          >
            <Image
              src="/safh-logo.png"
              alt="Safh Hifz Studio"
              width={44}
              height={44}
              style={{ borderRadius: 12 }}
            />
            <div>
              <p className={styles.eyebrow}>Quran ID Required</p>
              <h1 className={styles.heroTitle}>
                Sign in with your Quran ID to sync personal data.
              </h1>
            </div>
          </div>
          <p className={styles.muted}>
            {routeAccess.message} New to Quran ID? You can create a free account in seconds and
            return straight here.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 14 }}>
            <a className={styles["primary-action"]} href="/api/auth/start">
              Sign in with Quran ID
            </a>
            <Link className={styles["secondary-action"]} href="/signin">
              Create free account
            </Link>
            <Link className={styles["secondary-action"]} href="/today">
              Continue as Guest
            </Link>
          </div>
        </section>
      );
    }

    if (route === "signin") {
      const localLivePerformance: AccountBackupPerformance = {
        ayahsStudied:
          coverageSnapshot.studied +
          coverageSnapshot.independentlyRecalled +
          coverageSnapshot.retained,
        ayahsRetained: coverageSnapshot.retained,
        practiceAttempts: exerciseAttempts.length,
        practiceAccuracy:
          exerciseAttempts.length > 0
            ? Math.round(
                (exerciseAttempts.filter((a) => a.outcome === "correct").length /
                  exerciseAttempts.length) *
                  100,
              )
            : null,
        streakDays: oasisState.activityStreak.current,
        completedTrees: oasisState.treeCompletionStats.totalCompletedTrees,
        todayDrops: oasisState.today.drops,
        lastStudiedLabel: lastStudied
          ? `${lastStudied.nameSimple} ${lastStudied.chapterId}:${lastStudied.verseNumber}`
          : null,
      };
      return (
        <AuthAccessView
          isLoggedIn={Boolean(data?.isLoggedIn)}
          isAuthLoading={isLoading}
          accountProfile={data?.accountProfile ?? null}
          syncStatus={data?.syncStatus ?? null}
          cloudSyncState={cloudSyncState}
          livePerformance={localLivePerformance}
          onSyncProgress={() => void handleSyncToQuranId()}
          onRestoreBackup={() => void handleRestoreFromCloudBackup("merge")}
          onRefreshSession={() => void refreshUserSession()}
          onSignOut={() => void handleSignOutWithBackup()}
        />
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
        actorKey={actorKey}
        selectedPortion={selectedPortion}
        initialVerseNumber={resumeTargetVerse}
        onSelectChapter={(chId) => handleSelectSharedPortion(buildPortionFromSurah(chId))}
        onSelectPortion={handleSelectSharedPortion}
        onRecordStudiedVerse={(verseKey) => {
          recordDailyVerseKeys("studiedKeys", [verseKey]);
          void commitOasisMutation((latest) => {
            const res = recordAyahEngagement(latest, verseKey, "hifz", new Date());
            return { state: res.state, meta: res };
          }).then(({ state, meta }) => {
            setOasisState(state);
            if (meta.awardedDrops > 0) {
              triggerWaterPulse(true);
            }
          });
        }}
        onRecordWbwCoverage={(verseKey) => {
          recordDailyVerseKeys("studiedKeys", [verseKey]);
          void commitOasisMutation((latest) => {
            const res = recordAyahEngagement(latest, verseKey, "wbw", new Date());
            return { state: res.state, meta: res };
          }).then(({ state, meta }) => {
            setOasisState(state);
            if (meta.awardedDrops > 0) {
              triggerWaterPulse(true);
            }
          });
        }}
        reviews={reviews}
        onRateVerse={handleRateVerse}
        totalDrops={totalDrops}
        treesPlanted={treesPlanted}
        streakDays={oasisState.activityStreak.current}
        directedJuzNumber={directedJuzNumber}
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
    route === "today" || route === "home"
      ? "Today"
      : route === "progress"
        ? "Personal Progress"
        : route === "hifz"
          ? "Hifz Studio"
          : route === "revision"
            ? "Revision Studio"
            : route === "exam"
            ? "Tests"
            : route === "oasis"
              ? "Jannah Tree"
              : route === "circles"
                ? "Circles"
                : route === "beta"
                  ? "Overview"
                  : route === "research"
                    ? "User Research"
                  : route === "feedback-research"
                    ? "Usability Research"
                    : route === "feedback-thanks"
                      ? "Thank You"
                      : route === "admin-feedback"
                        ? "Research Admin"
                        : route === "feedback"
                          ? "Feedback"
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
                          : route === "signin"
                            ? data?.isLoggedIn
                              ? "Account & Sync"
                              : "Sign In"
                            : "Surah Reader";

  const showFocusAction = route === "hifz" || route === "reader";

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
      currentSectionLabel={currentSectionLabel}
      account={{
        isLoading: Boolean(isLoading && !data && !bootstrapError),
        isLoggedIn: Boolean(data?.isLoggedIn),
        sessionSummary:
          data?.accountProfile?.displayName ??
          data?.accountProfile?.email ??
          data?.sessionFacts?.[0]?.value ??
          null,
        showLogin: authAction.showLogin,
        showRefresh: authAction.showRefresh,
        showLogout: authAction.showLogout,
      }}
      theme={theme}
      onToggleTheme={() => toggleTheme()}
      onSyncProgress={() => void handleSyncToQuranId()}
      onRefreshSession={() => void refreshUserSession()}
      onSignOut={() => void handleSignOutWithBackup()}
      onOpenSearch={handleOpenSearch}
      focusMode={shellFocusMode}
      hasBottomDock={route === "hifz" || route === "reader"}
      showFocusAction={showFocusAction}
      wideFocusMode={route === "oasis"}
      suppressFocusTopBar={route === "exam" || route === "oasis"}
      onFocusModeChange={setShellFocusMode}
      noticeBanner={
        notice ? (
          <div
            role="status"
            aria-live="polite"
            className={cx(styles.notice, notice.type === "error" ? styles.error : styles.success)}
            style={{
              position: "fixed",
              top: 66,
              right: 18,
              zIndex: 60,
              maxWidth: "min(400px, calc(100vw - 32px))",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
              boxShadow: "0 10px 28px rgba(15, 23, 42, 0.14)",
              backdropFilter: "blur(8px)",
              margin: 0,
            }}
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

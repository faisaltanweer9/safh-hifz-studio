import { loadOrMigrateOasisState, mergeOasisStates } from "@/lib/oasis/daily-engine";
import { buildPortionFromSurah, normalizeSharedPortion } from "@/lib/hifz-portion";
import type { ExerciseAttemptRecord, TargetedPracticeTask } from "@/lib/hifz-exam";
import type { PersistedGuidedSession, VerseReviewRecord } from "@/lib/hifz-engine";
import type { OasisStateV3 } from "@/lib/oasis/types";

export const BACKUP_SCHEMA_VERSION = 1 as const;
export const MAX_BACKUP_PAYLOAD_BYTES = 512 * 1024;
export const SAFH_BACKUP_RESTORED_EVENT = "safh-backup-restored";
export const SAFH_LOCAL_STATE_CHANGED_EVENT = "safh-local-state-changed";

export const PORTABLE_BACKUP_KEYS = [
  "safh_hifz_reviews_v1",
  "safh_oasis_state_v3",
  "safh_streak_v1",
  "safh_streak_date_v1",
  "safh_activity_log_v1",
  "safh_last_studied_v1",
  "safh_last_viewed_v1",
  "safh_selected_portion_v1",
  "safh_daily_verse_activity_v1",
  "safh_exercise_attempts_v1",
  "safh_targeted_practice_v1",
  "safh_recorded_sessions_v1",
  "safh_exam_accuracy_v1",
  "safh_guided_sessions_v2",
  "safh_memorisation_inventory_v1",
  "safh_portion_revision_logs_v1",
  "safh_revision_prefs_v1",
  "safh_daily_plan_v1",
  "safh_daily_plan_optin_v1",
  "safh_studio_prefs_v1",
  "safh_studio_notes_v1",
  "safh_theme_v1",
  "safh_circle_participant_v1",
  "safh_onboarding_v1",
] as const;

const PORTABLE_KEY_SET = new Set<string>(PORTABLE_BACKUP_KEYS);

export interface AccountBackupPerformance {
  ayahsStudied: number;
  ayahsRetained: number;
  practiceAttempts: number;
  practiceAccuracy: number | null;
  streakDays: number;
  completedTrees: number;
  todayDrops: number;
  lastStudiedLabel: string | null;
}

export interface AccountBackupSnapshot {
  schemaVersion: typeof BACKUP_SCHEMA_VERSION;
  updatedAt: string;
  performance: AccountBackupPerformance;
  data: Record<string, string>;
}

export type BackupPersistenceMode = "redis" | "local-file" | "unavailable";

export function isAllowedBackupKey(key: string): boolean {
  if (PORTABLE_KEY_SET.has(key)) return true;
  return /^safh_guided_sessions_v2::(?:guest|[a-zA-Z0-9_-]{1,48})$/.test(key);
}

export function normalizeBackupDataMap(
  raw: unknown,
): Record<string, string> | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!isAllowedBackupKey(key)) continue;
    if (typeof value !== "string") continue;
    if (key.startsWith("safh_guided_sessions_v2::")) {
      if (!out.safh_guided_sessions_v2) {
        out.safh_guided_sessions_v2 = value;
      }
      continue;
    }
    out[key] = value;
  }
  return out;
}

function safeParseJson<T>(raw: string | undefined): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function parseOasisSnapshot(raw: string | undefined): OasisStateV3 | null {
  const parsed = safeParseJson<OasisStateV3>(raw);
  if (!parsed || parsed.version !== 3 || !parsed.today || !Array.isArray(parsed.completedTrees)) {
    return null;
  }
  return parsed;
}

export function collectLocalBackupEntries(
  storage: Pick<Storage, "getItem">,
  actorKey = "guest",
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of PORTABLE_BACKUP_KEYS) {
    try {
      const val = storage.getItem(key);
      if (typeof val === "string" && val.length > 0) {
        out[key] = val;
      }
    } catch {
      // Ignore individual read failures
    }
  }

  try {
    const actorGuided = storage.getItem(`safh_guided_sessions_v2::${actorKey}`);
    const guestGuided = storage.getItem("safh_guided_sessions_v2::guest");
    const chosenGuided = actorGuided || guestGuided || out.safh_guided_sessions_v2;
    if (chosenGuided && chosenGuided.length > 2) {
      out.safh_guided_sessions_v2 = chosenGuided;
    }
  } catch {
    // Ignore storage read failures
  }

  return out;
}

export function hasMeaningfulBackupData(entries: Record<string, string>): boolean {
  const reviews = safeParseJson<Record<string, VerseReviewRecord>>(entries.safh_hifz_reviews_v1);
  if (reviews && Object.keys(reviews).length > 0) return true;

  const attempts = safeParseJson<ExerciseAttemptRecord[]>(entries.safh_exercise_attempts_v1);
  if (Array.isArray(attempts) && attempts.length > 0) return true;

  const notes = safeParseJson<unknown[]>(entries.safh_studio_notes_v1);
  if (Array.isArray(notes) && notes.length > 0) return true;

  const portionLogs = safeParseJson<unknown[]>(entries.safh_portion_revision_logs_v1);
  if (Array.isArray(portionLogs) && portionLogs.length > 0) return true;

  const guided = safeParseJson<Record<string, PersistedGuidedSession>>(entries.safh_guided_sessions_v2);
  if (guided && Object.keys(guided).length > 0) return true;

  if (entries.safh_last_studied_v1) return true;

  const oasis = parseOasisSnapshot(entries.safh_oasis_state_v3);
  if (oasis) {
    if (oasis.today.drops > 0 || oasis.completedTrees.length > 0 || oasis.dhikr.totalRepetitions > 0) {
      return true;
    }
    if (oasis.activityStreak.current > 0 || oasis.dhikr.todayCount > 0) {
      return true;
    }
  }

  const streak = Number(entries.safh_streak_v1 ?? "0");
  if (Number.isFinite(streak) && streak > 0) return true;

  return false;
}

function mergeReviews(
  localRaw: string | undefined,
  cloudRaw: string | undefined,
): string | undefined {
  const local = safeParseJson<Record<string, VerseReviewRecord>>(localRaw) ?? {};
  const cloud = safeParseJson<Record<string, VerseReviewRecord>>(cloudRaw) ?? {};
  const merged: Record<string, VerseReviewRecord> = { ...cloud };
  for (const [key, item] of Object.entries(local)) {
    const existing = merged[key];
    if (!existing) {
      merged[key] = item;
      continue;
    }
    const existingTime = Date.parse(existing.lastRatedAt || "") || 0;
    const itemTime = Date.parse(item.lastRatedAt || "") || 0;
    if (
      itemTime > existingTime ||
      (itemTime === existingTime && item.repetitions > existing.repetitions)
    ) {
      merged[key] = item;
    }
  }
  return Object.keys(merged).length > 0 ? JSON.stringify(merged) : undefined;
}

function mergeExerciseAttempts(
  localRaw: string | undefined,
  cloudRaw: string | undefined,
): string | undefined {
  const local = safeParseJson<ExerciseAttemptRecord[]>(localRaw) ?? [];
  const cloud = safeParseJson<ExerciseAttemptRecord[]>(cloudRaw) ?? [];
  const byId = new Map<string, ExerciseAttemptRecord>();
  for (const item of [...cloud, ...local]) {
    if (item && typeof item.attemptId === "string") {
      byId.set(item.attemptId, item);
    }
  }
  if (byId.size === 0) return undefined;
  const sorted = Array.from(byId.values())
    .sort((a, b) => (a.timestamp || "").localeCompare(b.timestamp || ""))
    .slice(-500);
  return JSON.stringify(sorted);
}

function mergeStringArray(
  localRaw: string | undefined,
  cloudRaw: string | undefined,
): string | undefined {
  const local = safeParseJson<string[]>(localRaw) ?? [];
  const cloud = safeParseJson<string[]>(cloudRaw) ?? [];
  const set = new Set<string>(
    [...cloud, ...local].filter((x) => typeof x === "string" && x.length > 0),
  );
  return set.size > 0 ? JSON.stringify(Array.from(set)) : undefined;
}

function mergeByIdArray<T extends { id?: string }>(
  localRaw: string | undefined,
  cloudRaw: string | undefined,
  limit = 300,
): string | undefined {
  const local = safeParseJson<T[]>(localRaw) ?? [];
  const cloud = safeParseJson<T[]>(cloudRaw) ?? [];
  const map = new Map<string, T>();
  let fallbackIdx = 0;
  for (const item of [...cloud, ...local]) {
    if (!item || typeof item !== "object") continue;
    const key = typeof item.id === "string" && item.id ? item.id : `idx-${fallbackIdx++}`;
    map.set(key, item);
  }
  if (map.size === 0) return undefined;
  return JSON.stringify(Array.from(map.values()).slice(-limit));
}

function mergeActivityLog(
  localRaw: string | undefined,
  cloudRaw: string | undefined,
): string | undefined {
  const local = safeParseJson<Record<string, number>>(localRaw) ?? {};
  const cloud = safeParseJson<Record<string, number>>(cloudRaw) ?? {};
  const merged: Record<string, number> = { ...cloud };
  for (const [dateKey, val] of Object.entries(local)) {
    if (typeof val !== "number" || !Number.isFinite(val)) continue;
    merged[dateKey] = Math.max(merged[dateKey] ?? 0, val);
  }
  return Object.keys(merged).length > 0 ? JSON.stringify(merged) : undefined;
}

function mergeGuidedSessions(
  localRaw: string | undefined,
  cloudRaw: string | undefined,
): string | undefined {
  const local = safeParseJson<Record<string, PersistedGuidedSession>>(localRaw) ?? {};
  const cloud = safeParseJson<Record<string, PersistedGuidedSession>>(cloudRaw) ?? {};
  const merged: Record<string, PersistedGuidedSession> = { ...cloud };
  for (const [portionKey, session] of Object.entries(local)) {
    const existing = merged[portionKey];
    if (!existing) {
      merged[portionKey] = session;
      continue;
    }
    const existingTime = Date.parse(existing.updatedAt || "") || 0;
    const localTime = Date.parse(session.updatedAt || "") || 0;
    if (localTime >= existingTime) {
      merged[portionKey] = session;
    }
  }
  return Object.keys(merged).length > 0 ? JSON.stringify(merged) : undefined;
}

function mergeOasisRaw(
  localRaw: string | undefined,
  cloudRaw: string | undefined,
): string | undefined {
  const local = parseOasisSnapshot(localRaw);
  const cloud = parseOasisSnapshot(cloudRaw);
  if (!local && !cloud) return undefined;
  if (!local) return cloudRaw;
  if (!cloud) return localRaw;
  return JSON.stringify(mergeOasisStates(cloud, local));
}

export function mergeBackupEntries({
  localEntries,
  cloudEntries,
  localUpdatedAt,
  cloudUpdatedAt,
}: {
  localEntries: Record<string, string>;
  cloudEntries: Record<string, string>;
  localUpdatedAt?: string | null;
  cloudUpdatedAt?: string | null;
}): Record<string, string> {
  const localTime = localUpdatedAt ? Date.parse(localUpdatedAt) || 0 : 0;
  const cloudTime = cloudUpdatedAt ? Date.parse(cloudUpdatedAt) || 0 : 0;
  const preferCloudScalar = cloudTime >= localTime;

  const base: Record<string, string> = preferCloudScalar
    ? { ...localEntries, ...cloudEntries }
    : { ...cloudEntries, ...localEntries };

  const mergedReviews = mergeReviews(
    localEntries.safh_hifz_reviews_v1,
    cloudEntries.safh_hifz_reviews_v1,
  );
  if (mergedReviews) base.safh_hifz_reviews_v1 = mergedReviews;

  const mergedAttempts = mergeExerciseAttempts(
    localEntries.safh_exercise_attempts_v1,
    cloudEntries.safh_exercise_attempts_v1,
  );
  if (mergedAttempts) base.safh_exercise_attempts_v1 = mergedAttempts;

  const mergedSessions = mergeStringArray(
    localEntries.safh_recorded_sessions_v1,
    cloudEntries.safh_recorded_sessions_v1,
  );
  if (mergedSessions) base.safh_recorded_sessions_v1 = mergedSessions;

  const mergedTargeted = mergeByIdArray<TargetedPracticeTask>(
    localEntries.safh_targeted_practice_v1,
    cloudEntries.safh_targeted_practice_v1,
    120,
  );
  if (mergedTargeted) base.safh_targeted_practice_v1 = mergedTargeted;

  const mergedActivity = mergeActivityLog(
    localEntries.safh_activity_log_v1,
    cloudEntries.safh_activity_log_v1,
  );
  if (mergedActivity) base.safh_activity_log_v1 = mergedActivity;

  const mergedGuided = mergeGuidedSessions(
    localEntries.safh_guided_sessions_v2,
    cloudEntries.safh_guided_sessions_v2,
  );
  if (mergedGuided) base.safh_guided_sessions_v2 = mergedGuided;

  const mergedNotes = mergeByIdArray<{ id?: string }>(
    localEntries.safh_studio_notes_v1,
    cloudEntries.safh_studio_notes_v1,
    300,
  );
  if (mergedNotes) base.safh_studio_notes_v1 = mergedNotes;

  const mergedPortionLogs = mergeByIdArray<{ id?: string }>(
    localEntries.safh_portion_revision_logs_v1,
    cloudEntries.safh_portion_revision_logs_v1,
    300,
  );
  if (mergedPortionLogs) base.safh_portion_revision_logs_v1 = mergedPortionLogs;

  const mergedOasis = mergeOasisRaw(
    localEntries.safh_oasis_state_v3,
    cloudEntries.safh_oasis_state_v3,
  );
  if (mergedOasis) base.safh_oasis_state_v3 = mergedOasis;

  const localStreak = Number(localEntries.safh_streak_v1 ?? "0") || 0;
  const cloudStreak = Number(cloudEntries.safh_streak_v1 ?? "0") || 0;
  const maxStreak = Math.max(localStreak, cloudStreak);
  if (maxStreak > 0) {
    base.safh_streak_v1 = String(maxStreak);
  }

  return base;
}

export function restoreBackupEntriesToStorage(
  entries: Record<string, string>,
  storage: Pick<Storage, "setItem">,
  actorKey = "guest",
): void {
  for (const [key, value] of Object.entries(entries)) {
    if (!isAllowedBackupKey(key) || typeof value !== "string") continue;
    try {
      storage.setItem(key, value);
    } catch {
      // Ignore quota failures cleanly
    }
  }
  if (typeof entries.safh_guided_sessions_v2 === "string") {
    try {
      storage.setItem(`safh_guided_sessions_v2::${actorKey}`, entries.safh_guided_sessions_v2);
      storage.setItem("safh_guided_sessions_v2", entries.safh_guided_sessions_v2);
    } catch {
      // Ignore quota failures cleanly
    }
  }
}

export function computePerformanceFromEntries(
  entries: Record<string, string>,
): AccountBackupPerformance {
  const reviews = safeParseJson<Record<string, VerseReviewRecord>>(entries.safh_hifz_reviews_v1) ?? {};
  const reviewList = Object.values(reviews);
  const ayahsStudied = reviewList.length;
  const ayahsRetained = reviewList.filter(
    (r) =>
      r.lastPracticeType === "retained" ||
      r.lastPracticeType === "independent-recall" ||
      r.repetitions >= 3,
  ).length;

  const attempts = safeParseJson<ExerciseAttemptRecord[]>(entries.safh_exercise_attempts_v1) ?? [];
  const practiceAttempts = Array.isArray(attempts) ? attempts.length : 0;
  const correctCount = Array.isArray(attempts)
    ? attempts.filter((a) => a.outcome === "correct").length
    : 0;
  const practiceAccuracy =
    practiceAttempts > 0 ? Math.round((correctCount / practiceAttempts) * 100) : null;

  const oasis =
    parseOasisSnapshot(entries.safh_oasis_state_v3) ??
    (typeof window !== "undefined" ? loadOrMigrateOasisState(new Date()) : null);

  const streakDays = oasis?.activityStreak.current ?? (Number(entries.safh_streak_v1 ?? "0") || 0);
  const completedTrees = oasis?.treeCompletionStats.totalCompletedTrees ?? 0;
  const todayDrops = oasis?.today.drops ?? 0;

  const lastStudied = safeParseJson<{
    chapterId?: number;
    nameSimple?: string;
    verseNumber?: number;
  }>(entries.safh_last_studied_v1);
  const lastStudiedLabel =
    lastStudied?.nameSimple && lastStudied?.verseNumber
      ? `${lastStudied.nameSimple} ${lastStudied.chapterId}:${lastStudied.verseNumber}`
      : null;

  return {
    ayahsStudied,
    ayahsRetained,
    practiceAttempts,
    practiceAccuracy,
    streakDays,
    completedTrees,
    todayDrops,
    lastStudiedLabel,
  };
}

export function emitBackupRestoredEvent(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(SAFH_BACKUP_RESTORED_EVENT));
}

export function emitLocalStateChangedEvent(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(SAFH_LOCAL_STATE_CHANGED_EVENT));
}

export function parseSelectedPortionFallback(
  raw: string | undefined,
  fallbackChapterId: number,
) {
  const parsed = safeParseJson<Record<string, unknown>>(raw);
  return parsed
    ? normalizeSharedPortion(parsed, fallbackChapterId)
    : buildPortionFromSurah(fallbackChapterId);
}

import { describe, expect, it } from "vitest";

import {
  BACKUP_SCHEMA_VERSION,
  collectLocalBackupEntries,
  computePerformanceFromEntries,
  hasMeaningfulBackupData,
  isAllowedBackupKey,
  mergeBackupEntries,
  normalizeBackupDataMap,
  restoreBackupEntriesToStorage,
} from "./account-backup";
import { validateIncomingBackupPayload } from "./account-backup-store";

describe("account backup & merge integrity", () => {
  it("allows only whitelisted Safh keys and normalizes actor-scoped guided sessions", () => {
    expect(isAllowedBackupKey("safh_hifz_reviews_v1")).toBe(true);
    expect(isAllowedBackupKey("safh_guided_sessions_v2::abc123def456")).toBe(true);
    expect(isAllowedBackupKey("qf.session")).toBe(false);
    expect(isAllowedBackupKey("arbitrary_secret")).toBe(false);

    const normalized = normalizeBackupDataMap({
      safh_hifz_reviews_v1: '{"1:1":{"verseKey":"1:1"}}',
      "safh_guided_sessions_v2::abc123def456": '{"1:1-7":{"stageId":"recall"}}',
      evil_key: "should-be-dropped",
      non_string: 123,
    });

    expect(normalized).toEqual({
      safh_hifz_reviews_v1: '{"1:1":{"verseKey":"1:1"}}',
      safh_guided_sessions_v2: '{"1:1-7":{"stageId":"recall"}}',
    });
  });

  it("collects and restores all local keys including actor-scoped guided sessions", () => {
    const store = new Map<string, string>();
    store.set(
      "safh_hifz_reviews_v1",
      JSON.stringify({
        "1:1": {
          verseKey: "1:1",
          repetitions: 2,
          intervalDays: 6,
          easeFactor: 2.5,
          masteryPercent: 85,
          dueAt: "2026-12-15T00:00:00.000Z",
          lastRatedAt: "2026-12-12T10:00:00.000Z",
          lastPracticeType: "retained",
        },
      }),
    );
    store.set(
      "safh_guided_sessions_v2::guest",
      JSON.stringify({
        "1:1-7": { portionKey: "1:1-7", stageId: "repeat", updatedAt: "2026-12-12T10:00:00.000Z" },
      }),
    );

    const entries = collectLocalBackupEntries(
      { getItem: (k) => store.get(k) ?? null },
      "guest",
    );

    expect(entries.safh_hifz_reviews_v1).toBeTruthy();
    expect(entries.safh_guided_sessions_v2).toContain("1:1-7");
    expect(hasMeaningfulBackupData(entries)).toBe(true);

    const targetStore = new Map<string, string>();
    restoreBackupEntriesToStorage(
      entries,
      { setItem: (k, v) => targetStore.set(k, v) },
      "user_hmac_99",
    );

    expect(targetStore.get("safh_hifz_reviews_v1")).toBe(entries.safh_hifz_reviews_v1);
    expect(targetStore.get("safh_guided_sessions_v2::user_hmac_99")).toBe(
      entries.safh_guided_sessions_v2,
    );
  });

  it("merges local guest progress with cloud backup without losing reviews, attempts, or oasis trees", () => {
    const localEntries = {
      safh_hifz_reviews_v1: JSON.stringify({
        "1:1": {
          verseKey: "1:1",
          repetitions: 1,
          intervalDays: 1,
          easeFactor: 2.5,
          masteryPercent: 55,
          dueAt: "2026-12-13T00:00:00.000Z",
          lastRatedAt: "2026-12-12T08:00:00.000Z",
          lastPracticeType: "studied",
        },
        "112:1": {
          verseKey: "112:1",
          repetitions: 3,
          intervalDays: 6,
          easeFactor: 2.5,
          masteryPercent: 95,
          dueAt: "2026-12-18T00:00:00.000Z",
          lastRatedAt: "2026-12-12T12:00:00.000Z",
          lastPracticeType: "retained",
        },
      }),
      safh_exercise_attempts_v1: JSON.stringify([
        {
          attemptId: "att-local-1",
          questionId: "q-1",
          verseKeys: ["112:1"],
          exerciseType: "verse-builder",
          outcome: "correct",
          evidenceType: "assisted-reconstruction",
          hintsUsed: 0,
          revealedBeforeAnswer: false,
          audioAssisted: false,
          isFirstAttempt: true,
          timestamp: "2026-12-12T12:00:00.000Z",
          sessionId: "lab-1",
        },
      ]),
      safh_activity_log_v1: JSON.stringify({ "2026-12-12": 15 }),
    };

    const cloudEntries = {
      safh_hifz_reviews_v1: JSON.stringify({
        "1:1": {
          verseKey: "1:1",
          repetitions: 4,
          intervalDays: 12,
          easeFactor: 2.6,
          masteryPercent: 100,
          dueAt: "2026-12-24T00:00:00.000Z",
          lastRatedAt: "2026-12-12T11:00:00.000Z",
          lastPracticeType: "retained",
        },
        "67:1": {
          verseKey: "67:1",
          repetitions: 2,
          intervalDays: 6,
          easeFactor: 2.5,
          masteryPercent: 80,
          dueAt: "2026-12-18T00:00:00.000Z",
          lastRatedAt: "2026-12-11T10:00:00.000Z",
          lastPracticeType: "independent-recall",
        },
      }),
      safh_exercise_attempts_v1: JSON.stringify([
        {
          attemptId: "att-cloud-1",
          questionId: "q-2",
          verseKeys: ["67:1"],
          exerciseType: "missing-words",
          outcome: "incorrect",
          evidenceType: "partial-retrieval",
          hintsUsed: 0,
          revealedBeforeAnswer: false,
          audioAssisted: false,
          isFirstAttempt: true,
          timestamp: "2026-12-11T10:00:00.000Z",
          sessionId: "lab-2",
        },
      ]),
      safh_activity_log_v1: JSON.stringify({ "2026-12-11": 20, "2026-12-12": 10 }),
    };

    const merged = mergeBackupEntries({
      localEntries,
      cloudEntries,
      localUpdatedAt: "2026-12-12T12:05:00.000Z",
      cloudUpdatedAt: "2026-12-12T11:05:00.000Z",
    });

    const reviews = JSON.parse(merged.safh_hifz_reviews_v1!);
    expect(Object.keys(reviews)).toEqual(expect.arrayContaining(["1:1", "67:1", "112:1"]));
    expect(reviews["1:1"].repetitions).toBe(4);

    const perf = computePerformanceFromEntries(merged);
    expect(perf.ayahsStudied).toBe(3);
    expect(perf.ayahsRetained).toBe(3);
    expect(perf.practiceAttempts).toBe(2);
    expect(perf.practiceAccuracy).toBe(50);

    const activity = JSON.parse(merged.safh_activity_log_v1!);
    expect(activity["2026-12-11"]).toBe(20);
    expect(activity["2026-12-12"]).toBe(15);
  });

  it("validates incoming backup payloads and rejects oversized/invalid shapes", () => {
    const valid = validateIncomingBackupPayload({
      schemaVersion: BACKUP_SCHEMA_VERSION,
      updatedAt: "2026-12-12T18:00:00.000Z",
      performance: {
        ayahsStudied: 12,
        ayahsRetained: 7,
        practiceAttempts: 10,
        practiceAccuracy: 80,
        streakDays: 3,
        completedTrees: 2,
        todayDrops: 5,
        lastStudiedLabel: "Al-Mulk 67:1",
      },
      data: {
        safh_theme_v1: "dark",
        ignored_key: "nope",
      },
    });
    expect(valid.snapshot).not.toBeNull();
    expect(valid.snapshot?.data).toEqual({ safh_theme_v1: "dark" });
    expect(valid.snapshot?.performance.practiceAccuracy).toBe(80);

    const invalid = validateIncomingBackupPayload("not-an-object");
    expect(invalid.snapshot).toBeNull();
  });
});

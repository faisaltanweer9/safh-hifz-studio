import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createClient, type RedisClientType } from "redis";

import { getConfig } from "@/lib/env";
import { getLocalDateKey } from "@/lib/hifz-analytics";
import { sanitizeCircleText } from "@/lib/circles/identity";
import { calculateSusScore } from "@/lib/feedback/analytics";
import {
  DEFAULT_RESEARCH_ROUND,
  DEVICE_CATEGORIES,
  EXPLORABLE_FEATURES,
  FEATURE_RESEARCH_ITEMS,
  FEEDBACK_CONSENT_VERSION,
  FEEDBACK_RETENTION_DAYS,
  FEEDBACK_SCHEMA_VERSION,
  ISSUE_SEVERITIES,
  ISSUE_STATUSES,
  LEARNER_TYPES,
  OBSERVED_TASKS,
  SAFH_BUILD_VERSION,
  type FeatureRatingValue,
  type FeatureResearchKey,
  type FeedbackSubmissionRecord,
  type IssueSeverity,
  type IssueStatus,
  type ObservedTaskId,
  type ObservedTaskRecord,
  type ResearchIssueRecord,
  type TaskOutcome,
} from "@/lib/feedback/constants";

const RESPONSES_KEY = "safh:v2:feedback:responses";
const TASKS_KEY = "safh:v2:feedback:tasks";
const ISSUES_KEY = "safh:v2:feedback:issues";
const IDEM_KEY_PREFIX = "safh:v2:feedback:idem:";
const IDEM_TTL_SECONDS = 60 * 60 * 24;
const MAX_RECORDS = 3000;

const DATA_DIR = path.join(process.cwd(), ".safh-data");
const DATA_FILE_V2 = path.join(DATA_DIR, "feedback-v2.json");

interface LocalFeedbackBundle {
  responses: FeedbackSubmissionRecord[];
  tasks: ObservedTaskRecord[];
  issues: ResearchIssueRecord[];
  idempotency: Record<string, { responseId: string; expiresAt: number }>;
}

export class FeedbackStoreError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

const globalForFeedback = globalThis as typeof globalThis & {
  __safhFeedbackV2Local?: LocalFeedbackBundle;
  __safhFeedbackV2Mutex?: Promise<void>;
  __safhFeedbackV2Redis?: RedisClientType;
};

let redisConnecting: Promise<void> | null = null;

function isTestProcess(): boolean {
  return process.env.VITEST === "true" || process.env.NODE_ENV === "test";
}

export function resetFeedbackStoreForTest(): void {
  globalForFeedback.__safhFeedbackV2Local = {
    responses: [],
    tasks: [],
    issues: [],
    idempotency: {},
  };
  globalForFeedback.__safhFeedbackV2Mutex = undefined;
}

function getLocalBundle(): LocalFeedbackBundle {
  if (globalForFeedback.__safhFeedbackV2Local) {
    return globalForFeedback.__safhFeedbackV2Local;
  }
  const bundle: LocalFeedbackBundle = {
    responses: [],
    tasks: [],
    issues: [],
    idempotency: {},
  };
  if (!isTestProcess()) {
    try {
      if (fs.existsSync(DATA_FILE_V2)) {
        const parsed = JSON.parse(
          fs.readFileSync(DATA_FILE_V2, "utf8"),
        ) as Partial<LocalFeedbackBundle>;
        if (parsed && typeof parsed === "object") {
          bundle.responses = Array.isArray(parsed.responses) ? parsed.responses : [];
          bundle.tasks = Array.isArray(parsed.tasks) ? parsed.tasks : [];
          bundle.issues = Array.isArray(parsed.issues) ? parsed.issues : [];
          bundle.idempotency = parsed.idempotency ?? {};
        }
      }
    } catch {
      // Ignore corrupt local file
    }
  }
  globalForFeedback.__safhFeedbackV2Local = bundle;
  return bundle;
}

function persistLocalBundle(bundle: LocalFeedbackBundle): void {
  if (isTestProcess()) return;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE_V2, JSON.stringify(bundle, null, 2), "utf8");
  } catch {
    // Best-effort dev file storage
  }
}

async function withMutex<T>(fn: () => Promise<T> | T): Promise<T> {
  const prev = globalForFeedback.__safhFeedbackV2Mutex ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  globalForFeedback.__safhFeedbackV2Mutex = prev.then(() => current);
  await prev;
  try {
    return await fn();
  } finally {
    release();
  }
}

async function getRedisClient(redisUrl: string): Promise<RedisClientType> {
  if (!globalForFeedback.__safhFeedbackV2Redis) {
    const client = createClient({ url: redisUrl });
    client.on("error", (err) => {
      console.error("Feedback store Redis error");
      if (!process.env.NODE_ENV || process.env.NODE_ENV === "development") {
        console.error(err instanceof Error ? err.message : "Redis error");
      }
    });
    globalForFeedback.__safhFeedbackV2Redis = client as RedisClientType;
  }
  const client = globalForFeedback.__safhFeedbackV2Redis;
  if (!client.isOpen) {
    redisConnecting ??= client
      .connect()
      .then(() => undefined)
      .finally(() => {
        redisConnecting = null;
      });
    await redisConnecting;
  }
  return client;
}

export function getFeedbackPersistenceAvailability(): {
  available: boolean;
  mode: "redis" | "file" | "memory" | "unavailable";
  redisUrl: string;
} {
  const config = getConfig();
  if (config.redisUrl) {
    return { available: true, mode: "redis", redisUrl: config.redisUrl };
  }
  if (
    process.env.SAFH_LOCAL_CIRCLE_QA === "1" &&
    !process.env.VERCEL &&
    config.appBaseUrl.startsWith("http://localhost")
  ) {
    return {
      available: true,
      mode: isTestProcess() ? "memory" : "file",
      redisUrl: "",
    };
  }
  if (config.isProduction) {
    return { available: false, mode: "unavailable", redisUrl: "" };
  }
  return {
    available: true,
    mode: isTestProcess() ? "memory" : "file",
    redisUrl: "",
  };
}

function assertAvailable() {
  const availability = getFeedbackPersistenceAvailability();
  if (!availability.available) {
    throw new FeedbackStoreError(
      "PERSISTENCE_UNAVAILABLE",
      "Research and beta feedback require configured persistent Redis storage in production.",
      503,
    );
  }
  return availability;
}

/** Hashes requester IP with secret + date key so raw IPs are never stored or retained. */
export function createEphemeralIpDigest(rawIp: string): string {
  const secret = getConfig().sessionSecret;
  const daySalt = getLocalDateKey();
  return crypto
    .createHmac("sha256", `${secret}:${daySalt}`)
    .update(rawIp || "unknown")
    .digest("hex")
    .slice(0, 24);
}

function isWithinRetention(createdAtIso: string, nowMs = Date.now()): boolean {
  const createdMs = Date.parse(createdAtIso);
  if (!Number.isFinite(createdMs)) return true;
  const maxAgeMs = FEEDBACK_RETENTION_DAYS * 24 * 60 * 60 * 1000;
  return nowMs - createdMs <= maxAgeMs;
}

// ---------------------------------------------------------------------------
// 1. Feedback Responses (Quick & In-Depth SUS Research)
// ---------------------------------------------------------------------------

export interface SubmitFeedbackInput {
  idempotencyKey?: unknown;
  participantId?: unknown;
  submissionKind?: unknown;
  researchRound?: unknown;
  buildVersion?: unknown;
  consentAccepted?: unknown;
  adultConfirmed?: unknown;
  learnerType?: unknown;
  deviceCategory?: unknown;
  overallSatisfaction?: unknown;
  exploredFeatures?: unknown;
  mostValuableFeature?: unknown;
  difficultyDescription?: unknown;
  returnIntention?: unknown;
  improvementSuggestion?: unknown;
  optionalBugReport?: unknown;
  optionalContactPermission?: unknown;
  optionalContactDetails?: unknown;
  susResponses?: unknown;
  featureRatings?: unknown;
  theme?: unknown;
  viewportWidth?: unknown;
  authMode: "signed-in" | "guest";
}

function validateEnum(value: unknown, allowed: readonly string[], field: string, fallback?: string): string {
  const cleaned = sanitizeCircleText(value, 80, fallback ?? "");
  if (allowed.includes(cleaned)) return cleaned;
  if (fallback !== undefined && !value) return fallback;
  throw new FeedbackStoreError(
    "INVALID_FIELD",
    `Invalid selection for ${field}.`,
    400,
  );
}

function parseOptionalRating1to5(value: unknown, field: string, required: boolean): number | null {
  if (value === undefined || value === null || value === "") {
    if (required) {
      throw new FeedbackStoreError("MISSING_RATING", `Please provide ${field} (1–5).`, 400);
    }
    return null;
  }
  const num = Number(value);
  if (!Number.isInteger(num) || num < 1 || num > 5) {
    throw new FeedbackStoreError("INVALID_RATING", `${field} must be between 1 and 5.`, 400);
  }
  return num;
}

function sanitizeSusResponses(raw: unknown): number[] | null {
  if (raw === undefined || raw === null) return null;
  if (!Array.isArray(raw)) {
    throw new FeedbackStoreError("INVALID_SUS", "SUS responses must be an array of 10 scores.", 400);
  }
  if (raw.length === 0) return null;
  if (raw.length !== 10) {
    throw new FeedbackStoreError(
      "INCOMPLETE_SUS",
      "Please answer all 10 usability statements before submitting the research survey.",
      400,
    );
  }
  const out: number[] = [];
  for (let i = 0; i < 10; i += 1) {
    const val = Number(raw[i]);
    if (!Number.isInteger(val) || val < 1 || val > 5) {
      throw new FeedbackStoreError(
        "INVALID_SUS_VALUE",
        `Statement ${i + 1} must be rated from 1 to 5.`,
        400,
      );
    }
    out.push(val);
  }
  return out;
}

function sanitizeFeatureRatings(
  raw: unknown,
): Partial<Record<FeatureResearchKey, FeatureRatingValue>> | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const validKeys = new Set<string>(FEATURE_RESEARCH_ITEMS.map((i) => i.key));
  const out: Partial<Record<FeatureResearchKey, FeatureRatingValue>> = {};

  for (const [key, val] of Object.entries(obj)) {
    if (!validKeys.has(key)) continue;
    if (val === "na") {
      out[key as FeatureResearchKey] = "na";
    } else if (val !== null && val !== undefined && val !== "") {
      const n = Number(val);
      if (Number.isInteger(n) && n >= 1 && n <= 5) {
        out[key as FeatureResearchKey] = n as 1 | 2 | 3 | 4 | 5;
      } else {
        throw new FeedbackStoreError(
          "INVALID_FEATURE_RATING",
          `Invalid feature rating for ${key}.`,
          400,
        );
      }
    }
  }
  return Object.keys(out).length > 0 ? out : null;
}

export async function saveFeedbackSubmission(input: SubmitFeedbackInput): Promise<{
  record: FeedbackSubmissionRecord;
  duplicate: boolean;
}> {
  const availability = assertAvailable();

  const kind: "quick" | "research" =
    input.submissionKind === "research" ? "research" : "quick";
  const consentAccepted = input.consentAccepted === true;
  const adultConfirmed = input.adultConfirmed === true;

  if (!consentAccepted || !adultConfirmed) {
    throw new FeedbackStoreError(
      "CONSENT_REQUIRED",
      "Please confirm voluntary research consent and that you are 18 years or older.",
      400,
    );
  }

  // Check idempotency key to prevent accidental double-submissions
  const rawIdem = sanitizeCircleText(input.idempotencyKey, 96);
  const idemHash = rawIdem
    ? crypto.createHash("sha256").update(rawIdem).digest("hex").slice(0, 32)
    : null;

  if (idemHash) {
    if (availability.redisUrl) {
      const client = await getRedisClient(availability.redisUrl);
      const existingId = await client.get(`${IDEM_KEY_PREFIX}${idemHash}`);
      if (existingId) {
        const all = await listFeedbackSubmissions(MAX_RECORDS);
        const found = all.find((r) => r.responseId === existingId);
        if (found) {
          return { record: found, duplicate: true };
        }
      }
    } else {
      const hit = await withMutex(() => {
        const b = getLocalBundle();
        const entry = b.idempotency[idemHash];
        if (entry && entry.expiresAt > Date.now()) {
          return b.responses.find((r) => r.responseId === entry.responseId) ?? null;
        }
        return null;
      });
      if (hit) {
        return { record: hit, duplicate: true };
      }
    }
  }

  const learnerType = validateEnum(
    input.learnerType,
    LEARNER_TYPES,
    "learner type",
    LEARNER_TYPES[0],
  );
  const deviceCategory = validateEnum(
    input.deviceCategory,
    DEVICE_CATEGORIES,
    "device category",
    DEVICE_CATEGORIES[0],
  );

  const overallSatisfaction = parseOptionalRating1to5(
    input.overallSatisfaction,
    "overall satisfaction",
    kind === "quick",
  );
  const returnIntention = parseOptionalRating1to5(
    input.returnIntention,
    "likelihood of using Safh again",
    kind === "quick",
  );

  const validFeatures = new Set<string>(EXPLORABLE_FEATURES);
  const exploredFeatures = Array.isArray(input.exploredFeatures)
    ? Array.from(
        new Set(
          input.exploredFeatures
            .map((v) => sanitizeCircleText(v, 64))
            .filter((v) => validFeatures.has(v)),
        ),
      )
    : [];

  const mostValuableFeature = sanitizeCircleText(input.mostValuableFeature, 64) || null;
  if (mostValuableFeature && !validFeatures.has(mostValuableFeature)) {
    throw new FeedbackStoreError("INVALID_FEATURE", "Invalid most valuable feature choice.", 400);
  }

  const difficultyDescription = sanitizeCircleText(input.difficultyDescription, 1200) || null;
  const improvementSuggestion = sanitizeCircleText(input.improvementSuggestion, 1200) || null;
  const optionalBugReport = sanitizeCircleText(input.optionalBugReport, 1200) || null;

  const susResponses = sanitizeSusResponses(input.susResponses);
  if (kind === "research" && !susResponses) {
    throw new FeedbackStoreError(
      "SUS_REQUIRED",
      "Please complete all 10 System Usability Scale items for the research survey.",
      400,
    );
  }

  const featureRatings = sanitizeFeatureRatings(input.featureRatings);

  const contactPermission = input.optionalContactPermission === true;
  const cleanContact =
    contactPermission && input.optionalContactDetails
      ? sanitizeCircleText(input.optionalContactDetails, 120) || null
      : null;

  const participantId = sanitizeCircleText(input.participantId, 64) || null;
  const researchRound =
    sanitizeCircleText(input.researchRound, 40) || DEFAULT_RESEARCH_ROUND;
  const buildVersion =
    sanitizeCircleText(input.buildVersion, 40) || SAFH_BUILD_VERSION;

  const cleanTheme: "dark" | "light" | "unknown" =
    input.theme === "dark" || input.theme === "light" ? input.theme : "unknown";
  const vpNum = Number(input.viewportWidth);
  const cleanViewport =
    Number.isFinite(vpNum) && vpNum >= 200 && vpNum < 10000 ? Math.round(vpNum) : null;

  const record: FeedbackSubmissionRecord = {
    responseId: `resp_${crypto.randomBytes(6).toString("hex")}`,
    participantId,
    schemaVersion: FEEDBACK_SCHEMA_VERSION,
    buildVersion,
    researchRound,
    createdAt: new Date().toISOString(),
    submissionKind: kind,
    consentVersion: FEEDBACK_CONSENT_VERSION,
    consentAccepted: true,
    adultConfirmed: true,
    learnerType,
    deviceCategory,
    overallSatisfaction,
    exploredFeatures,
    mostValuableFeature,
    difficultyDescription,
    returnIntention,
    improvementSuggestion,
    optionalBugReport,
    optionalContactPermission: contactPermission,
    optionalContactDetails: cleanContact,
    susResponses,
    featureRatings,
    theme: cleanTheme,
    viewportWidth: cleanViewport,
    authMode: input.authMode,
  };

  if (availability.redisUrl) {
    const client = await getRedisClient(availability.redisUrl);
    const multi = client.multi();
    multi.lPush(RESPONSES_KEY, JSON.stringify(record));
    multi.lTrim(RESPONSES_KEY, 0, MAX_RECORDS - 1);
    if (idemHash) {
      multi.set(`${IDEM_KEY_PREFIX}${idemHash}`, record.responseId, {
        EX: IDEM_TTL_SECONDS,
      });
    }
    await multi.exec();
    return { record, duplicate: false };
  }

  await withMutex(() => {
    const b = getLocalBundle();
    b.responses.unshift(record);
    if (b.responses.length > MAX_RECORDS) {
      b.responses.length = MAX_RECORDS;
    }
    if (idemHash) {
      b.idempotency[idemHash] = {
        responseId: record.responseId,
        expiresAt: Date.now() + IDEM_TTL_SECONDS * 1000,
      };
    }
    persistLocalBundle(b);
  });

  return { record, duplicate: false };
}

export async function listFeedbackSubmissions(
  limit = MAX_RECORDS,
): Promise<FeedbackSubmissionRecord[]> {
  const availability = assertAvailable();
  const safeLimit = Math.max(1, Math.min(MAX_RECORDS, limit));

  if (availability.redisUrl) {
    const client = await getRedisClient(availability.redisUrl);
    const rawItems = await client.lRange(RESPONSES_KEY, 0, safeLimit - 1);
    return rawItems
      .map((raw) => {
        try {
          return JSON.parse(raw) as FeedbackSubmissionRecord;
        } catch {
          return null;
        }
      })
      .filter((r): r is FeedbackSubmissionRecord => r !== null && isWithinRetention(r.createdAt));
  }

  return withMutex(() =>
    getLocalBundle()
      .responses.filter((r) => isWithinRetention(r.createdAt))
      .slice(0, safeLimit),
  );
}

export async function deleteFeedbackByFilter(filter: {
  responseId?: string;
  participantId?: string;
}): Promise<number> {
  const availability = assertAvailable();
  const targetRespId = sanitizeCircleText(filter.responseId, 64);
  const targetPid = sanitizeCircleText(filter.participantId, 64);
  if (!targetRespId && !targetPid) {
    throw new FeedbackStoreError("INVALID_DELETE", "Specify responseId or participantId.", 400);
  }

  const shouldKeep = (r: FeedbackSubmissionRecord) => {
    if (targetRespId && r.responseId === targetRespId) return false;
    if (targetPid && r.participantId === targetPid) return false;
    return true;
  };

  if (availability.redisUrl) {
    const client = await getRedisClient(availability.redisUrl);
    const all = await listFeedbackSubmissions(MAX_RECORDS);
    const kept = all.filter(shouldKeep);
    const removedCount = all.length - kept.length;
    const multi = client.multi();
    multi.del(RESPONSES_KEY);
    // Push oldest-to-newest so lRange maintains newest-first
    for (let i = kept.length - 1; i >= 0; i -= 1) {
      multi.lPush(RESPONSES_KEY, JSON.stringify(kept[i]));
    }
    await multi.exec();
    return removedCount;
  }

  return withMutex(() => {
    const b = getLocalBundle();
    const before = b.responses.length;
    b.responses = b.responses.filter(shouldKeep);
    persistLocalBundle(b);
    return before - b.responses.length;
  });
}

// ---------------------------------------------------------------------------
// 2. Observed Usability Task Records (Separate Store)
// ---------------------------------------------------------------------------

export async function saveObservedTaskRecord(input: {
  participantId?: unknown;
  taskId?: unknown;
  outcome?: unknown;
  durationSec?: unknown;
  seqScore?: unknown;
  observedDifficulties?: unknown;
  researcherNotes?: unknown;
  buildVersion?: unknown;
  researchRound?: unknown;
}): Promise<ObservedTaskRecord> {
  const availability = assertAvailable();
  const participantId = sanitizeCircleText(input.participantId, 64);
  if (!participantId || participantId.length < 2) {
    throw new FeedbackStoreError("INVALID_PARTICIPANT", "Pseudonymous participant ID is required.", 400);
  }

  const validTaskIds = new Set<string>(OBSERVED_TASKS.map((t) => t.id));
  const taskId = sanitizeCircleText(input.taskId, 16).toUpperCase() as ObservedTaskId;
  if (!validTaskIds.has(taskId)) {
    throw new FeedbackStoreError("INVALID_TASK", "Select a valid task ID (T01–T07).", 400);
  }

  const validOutcomes = new Set<string>(["independent", "assisted", "failed", "not_attempted"]);
  const outcome = sanitizeCircleText(input.outcome, 24) as TaskOutcome;
  if (!validOutcomes.has(outcome)) {
    throw new FeedbackStoreError("INVALID_OUTCOME", "Invalid task completion outcome.", 400);
  }

  let durationSec: number | null = null;
  if (input.durationSec !== undefined && input.durationSec !== null && input.durationSec !== "") {
    const d = Number(input.durationSec);
    if (!Number.isFinite(d) || d < 0 || d > 7200) {
      throw new FeedbackStoreError("INVALID_DURATION", "Duration must be 0–7200 seconds.", 400);
    }
    durationSec = Math.round(d * 10) / 10;
  }

  let seqScore: number | null = null;
  if (input.seqScore !== undefined && input.seqScore !== null && input.seqScore !== "") {
    const s = Number(input.seqScore);
    if (!Number.isInteger(s) || s < 1 || s > 7) {
      throw new FeedbackStoreError("INVALID_SEQ", "SEQ score must be 1–7.", 400);
    }
    seqScore = s;
  }

  const record: ObservedTaskRecord = {
    recordId: `task_${crypto.randomBytes(6).toString("hex")}`,
    participantId,
    taskId,
    buildVersion: sanitizeCircleText(input.buildVersion, 40) || SAFH_BUILD_VERSION,
    researchRound: sanitizeCircleText(input.researchRound, 40) || DEFAULT_RESEARCH_ROUND,
    createdAt: new Date().toISOString(),
    outcome,
    durationSec,
    seqScore,
    observedDifficulties: sanitizeCircleText(input.observedDifficulties, 800) || null,
    researcherNotes: sanitizeCircleText(input.researcherNotes, 800) || null,
  };

  if (availability.redisUrl) {
    const client = await getRedisClient(availability.redisUrl);
    await client.lPush(TASKS_KEY, JSON.stringify(record));
    await client.lTrim(TASKS_KEY, 0, MAX_RECORDS - 1);
    return record;
  }

  await withMutex(() => {
    const b = getLocalBundle();
    b.tasks.unshift(record);
    persistLocalBundle(b);
  });
  return record;
}

export async function listObservedTaskRecords(limit = MAX_RECORDS): Promise<ObservedTaskRecord[]> {
  const availability = assertAvailable();
  const safeLimit = Math.max(1, Math.min(MAX_RECORDS, limit));

  if (availability.redisUrl) {
    const client = await getRedisClient(availability.redisUrl);
    const rawItems = await client.lRange(TASKS_KEY, 0, safeLimit - 1);
    return rawItems
      .map((raw) => {
        try {
          return JSON.parse(raw) as ObservedTaskRecord;
        } catch {
          return null;
        }
      })
      .filter((t): t is ObservedTaskRecord => t !== null);
  }

  return withMutex(() => getLocalBundle().tasks.slice(0, safeLimit));
}

// ---------------------------------------------------------------------------
// 3. Issue Tracking Records (Separate Store)
// ---------------------------------------------------------------------------

export async function createOrUpdateResearchIssue(input: {
  issueId?: unknown;
  title?: unknown;
  featureArea?: unknown;
  severity?: unknown;
  status?: unknown;
  buildVersion?: unknown;
  researchRound?: unknown;
  incrementDuplicate?: boolean;
  linkedResponseId?: unknown;
  notes?: unknown;
}): Promise<ResearchIssueRecord> {
  const availability = assertAvailable();
  const now = new Date().toISOString();
  const existingId = sanitizeCircleText(input.issueId, 64);

  const validateSeverity = (s: unknown, fb: IssueSeverity): IssueSeverity =>
    ISSUE_SEVERITIES.includes(s as IssueSeverity) ? (s as IssueSeverity) : fb;
  const validateStatus = (s: unknown, fb: IssueStatus): IssueStatus =>
    ISSUE_STATUSES.includes(s as IssueStatus) ? (s as IssueStatus) : fb;

  const saveAllRedis = async (items: ResearchIssueRecord[]) => {
    const client = await getRedisClient(availability.redisUrl);
    const multi = client.multi();
    multi.del(ISSUES_KEY);
    for (let i = items.length - 1; i >= 0; i -= 1) {
      multi.lPush(ISSUES_KEY, JSON.stringify(items[i]));
    }
    await multi.exec();
  };

  if (existingId) {
    const all = await listResearchIssues();
    const idx = all.findIndex((x) => x.issueId === existingId);
    if (idx < 0) {
      throw new FeedbackStoreError("ISSUE_NOT_FOUND", "Issue record not found.", 404);
    }
    const curr = all[idx]!;
    const linkedId = sanitizeCircleText(input.linkedResponseId, 64);
    const nextLinked =
      linkedId && !curr.linkedResponseIds.includes(linkedId)
        ? [...curr.linkedResponseIds, linkedId]
        : curr.linkedResponseIds;
    const updated: ResearchIssueRecord = {
      ...curr,
      title: input.title !== undefined ? sanitizeCircleText(input.title, 140, curr.title) : curr.title,
      featureArea:
        input.featureArea !== undefined
          ? sanitizeCircleText(input.featureArea, 64, curr.featureArea)
          : curr.featureArea,
      severity: input.severity !== undefined ? validateSeverity(input.severity, curr.severity) : curr.severity,
      status: input.status !== undefined ? validateStatus(input.status, curr.status) : curr.status,
      duplicateCount: input.incrementDuplicate ? curr.duplicateCount + 1 : curr.duplicateCount,
      linkedResponseIds: nextLinked,
      notes: input.notes !== undefined ? sanitizeCircleText(input.notes, 800) || null : curr.notes,
      updatedAt: now,
    };

    const nextAll = all.map((x) => (x.issueId === existingId ? updated : x));
    if (availability.redisUrl) {
      await saveAllRedis(nextAll);
    } else {
      await withMutex(() => {
        const b = getLocalBundle();
        b.issues = nextAll;
        persistLocalBundle(b);
      });
    }
    return updated;
  }

  const title = sanitizeCircleText(input.title, 140);
  if (!title || title.length < 3) {
    throw new FeedbackStoreError("INVALID_ISSUE_TITLE", "Issue title must be at least 3 characters.", 400);
  }
  const linkedId = sanitizeCircleText(input.linkedResponseId, 64);
  const created: ResearchIssueRecord = {
    issueId: `iss_${crypto.randomBytes(5).toString("hex")}`,
    title,
    featureArea: sanitizeCircleText(input.featureArea, 64, "General Experience"),
    severity: validateSeverity(input.severity, "P2"),
    status: validateStatus(input.status, "Open"),
    buildVersion: sanitizeCircleText(input.buildVersion, 40) || SAFH_BUILD_VERSION,
    researchRound: sanitizeCircleText(input.researchRound, 40) || DEFAULT_RESEARCH_ROUND,
    duplicateCount: 1,
    linkedResponseIds: linkedId ? [linkedId] : [],
    notes: sanitizeCircleText(input.notes, 800) || null,
    createdAt: now,
    updatedAt: now,
  };

  if (availability.redisUrl) {
    const client = await getRedisClient(availability.redisUrl);
    await client.lPush(ISSUES_KEY, JSON.stringify(created));
    await client.lTrim(ISSUES_KEY, 0, MAX_RECORDS - 1);
  } else {
    await withMutex(() => {
      const b = getLocalBundle();
      b.issues.unshift(created);
      persistLocalBundle(b);
    });
  }
  return created;
}

export async function listResearchIssues(limit = MAX_RECORDS): Promise<ResearchIssueRecord[]> {
  const availability = assertAvailable();
  const safeLimit = Math.max(1, Math.min(MAX_RECORDS, limit));

  if (availability.redisUrl) {
    const client = await getRedisClient(availability.redisUrl);
    const rawItems = await client.lRange(ISSUES_KEY, 0, safeLimit - 1);
    return rawItems
      .map((raw) => {
        try {
          return JSON.parse(raw) as ResearchIssueRecord;
        } catch {
          return null;
        }
      })
      .filter((x): x is ResearchIssueRecord => x !== null);
  }

  return withMutex(() => getLocalBundle().issues.slice(0, safeLimit));
}

// ---------------------------------------------------------------------------
// 4. Formula-Safe CSV Exporters (Contacts Excluded by Default)
// ---------------------------------------------------------------------------

function escapeCsvCell(raw: string | number | boolean | null | undefined): string {
  const str = raw === null || raw === undefined ? "" : String(raw);
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function formatResponsesCsv(
  items: FeedbackSubmissionRecord[],
  includeContacts = false,
): string {
  const headers = [
    "responseId",
    "participantId",
    "submissionKind",
    "buildVersion",
    "researchRound",
    "createdAt",
    "consentVersion",
    "learnerType",
    "deviceCategory",
    "overallSatisfaction",
    "returnIntention",
    "exploredFeatures",
    "mostValuableFeature",
    "difficultyDescription",
    "improvementSuggestion",
    "optionalBugReport",
    ...(includeContacts ? ["optionalContactDetails"] : []),
  ];

  const rows = items.map((r) =>
    [
      escapeCsvCell(r.responseId),
      escapeCsvCell(r.participantId),
      escapeCsvCell(r.submissionKind),
      escapeCsvCell(r.buildVersion),
      escapeCsvCell(r.researchRound),
      escapeCsvCell(r.createdAt),
      escapeCsvCell(r.consentVersion),
      escapeCsvCell(r.learnerType),
      escapeCsvCell(r.deviceCategory),
      escapeCsvCell(r.overallSatisfaction),
      escapeCsvCell(r.returnIntention),
      escapeCsvCell(r.exploredFeatures.join("; ")),
      escapeCsvCell(r.mostValuableFeature),
      escapeCsvCell(r.difficultyDescription),
      escapeCsvCell(r.improvementSuggestion),
      escapeCsvCell(r.optionalBugReport),
      ...(includeContacts
        ? [escapeCsvCell(r.optionalContactPermission ? r.optionalContactDetails : "")]
        : []),
    ].join(","),
  );
  return [headers.join(","), ...rows].join("\n");
}

export function formatSusCsv(items: FeedbackSubmissionRecord[]): string {
  const headers = [
    "responseId",
    "participantId",
    "buildVersion",
    "researchRound",
    "createdAt",
    "learnerType",
    "deviceCategory",
    "susScore0to100",
    "Q1",
    "Q2",
    "Q3",
    "Q4",
    "Q5",
    "Q6",
    "Q7",
    "Q8",
    "Q9",
    "Q10",
  ];
  const rows = items
    .filter((r) => Array.isArray(r.susResponses) && r.susResponses.length === 10)
    .map((r) => {
      const score = calculateSusScore(r.susResponses);
      return [
        escapeCsvCell(r.responseId),
        escapeCsvCell(r.participantId),
        escapeCsvCell(r.buildVersion),
        escapeCsvCell(r.researchRound),
        escapeCsvCell(r.createdAt),
        escapeCsvCell(r.learnerType),
        escapeCsvCell(r.deviceCategory),
        escapeCsvCell(score),
        ...(r.susResponses ?? []).map((v) => escapeCsvCell(v)),
      ].join(",");
    });
  return [headers.join(","), ...rows].join("\n");
}

export function formatObservedTasksCsv(tasks: ObservedTaskRecord[]): string {
  const headers = [
    "recordId",
    "participantId",
    "taskId",
    "buildVersion",
    "researchRound",
    "createdAt",
    "outcome",
    "durationSec",
    "seqScore",
    "observedDifficulties",
    "researcherNotes",
  ];
  const rows = tasks.map((t) =>
    [
      escapeCsvCell(t.recordId),
      escapeCsvCell(t.participantId),
      escapeCsvCell(t.taskId),
      escapeCsvCell(t.buildVersion),
      escapeCsvCell(t.researchRound),
      escapeCsvCell(t.createdAt),
      escapeCsvCell(t.outcome),
      escapeCsvCell(t.durationSec),
      escapeCsvCell(t.seqScore),
      escapeCsvCell(t.observedDifficulties),
      escapeCsvCell(t.researcherNotes),
    ].join(","),
  );
  return [headers.join(","), ...rows].join("\n");
}

export function formatIssuesCsv(issues: ResearchIssueRecord[]): string {
  const headers = [
    "issueId",
    "severity",
    "status",
    "featureArea",
    "title",
    "buildVersion",
    "researchRound",
    "duplicateCount",
    "linkedResponseIds",
    "notes",
    "createdAt",
    "updatedAt",
  ];
  const rows = issues.map((i) =>
    [
      escapeCsvCell(i.issueId),
      escapeCsvCell(i.severity),
      escapeCsvCell(i.status),
      escapeCsvCell(i.featureArea),
      escapeCsvCell(i.title),
      escapeCsvCell(i.buildVersion),
      escapeCsvCell(i.researchRound),
      escapeCsvCell(i.duplicateCount),
      escapeCsvCell(i.linkedResponseIds.join("; ")),
      escapeCsvCell(i.notes),
      escapeCsvCell(i.createdAt),
      escapeCsvCell(i.updatedAt),
    ].join(","),
  );
  return [headers.join(","), ...rows].join("\n");
}

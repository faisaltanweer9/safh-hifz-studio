import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createClient, type RedisClientType } from "redis";

import { getConfig } from "@/lib/env";
import { sanitizeCircleText } from "@/lib/circles/identity";
import {
  FEEDBACK_AREAS,
  FEEDBACK_CATEGORIES,
  RETURN_INTENTIONS,
  type FeedbackSubmissionRecord,
} from "@/lib/feedback/constants";

export { FEEDBACK_AREAS, FEEDBACK_CATEGORIES, RETURN_INTENTIONS, type FeedbackSubmissionRecord };

const FEEDBACK_REDIS_KEY = "safh:v1:feedback";
const FEEDBACK_MAX_ITEMS = 2000;
const DATA_DIR = path.join(process.cwd(), ".safh-data");
const DATA_FILE = path.join(DATA_DIR, "feedback.json");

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
  __safhFeedbackLocalList?: FeedbackSubmissionRecord[];
  __safhFeedbackMutex?: Promise<void>;
  __safhFeedbackRedis?: RedisClientType;
};

let redisConnecting: Promise<void> | null = null;

function isTestProcess(): boolean {
  return process.env.VITEST === "true" || process.env.NODE_ENV === "test";
}

export function resetFeedbackStoreForTest(): void {
  globalForFeedback.__safhFeedbackLocalList = [];
  globalForFeedback.__safhFeedbackMutex = undefined;
}

function getLocalFeedbackList(): FeedbackSubmissionRecord[] {
  if (globalForFeedback.__safhFeedbackLocalList) {
    return globalForFeedback.__safhFeedbackLocalList;
  }
  let initial: FeedbackSubmissionRecord[] = [];
  if (!isTestProcess()) {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const parsed = JSON.parse(fs.readFileSync(DATA_FILE, "utf8")) as unknown;
        if (Array.isArray(parsed)) {
          initial = parsed as FeedbackSubmissionRecord[];
        }
      }
    } catch {
      initial = [];
    }
  }
  globalForFeedback.__safhFeedbackLocalList = initial;
  return initial;
}

function persistLocalFeedbackList(items: FeedbackSubmissionRecord[]): void {
  if (isTestProcess()) return;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(items, null, 2), "utf8");
  } catch {
    // Best-effort dev file storage
  }
}

async function withMutex<T>(fn: () => Promise<T> | T): Promise<T> {
  const prev = globalForFeedback.__safhFeedbackMutex ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  globalForFeedback.__safhFeedbackMutex = prev.then(() => current);
  await prev;
  try {
    return await fn();
  } finally {
    release();
  }
}

async function getRedisClient(redisUrl: string): Promise<RedisClientType> {
  if (!globalForFeedback.__safhFeedbackRedis) {
    const client = createClient({ url: redisUrl });
    client.on("error", (err) => {
      console.error("Feedback store Redis error", err);
    });
    globalForFeedback.__safhFeedbackRedis = client as RedisClientType;
  }
  const client = globalForFeedback.__safhFeedbackRedis;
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

export async function saveFeedbackSubmission(input: {
  overallRating: unknown;
  valuableArea: unknown;
  category: unknown;
  comment: unknown;
  returnIntention: unknown;
  optionalContact?: unknown;
  theme?: unknown;
  viewportWidth?: unknown;
  authMode: "signed-in" | "guest";
}): Promise<FeedbackSubmissionRecord> {
  const availability = getFeedbackPersistenceAvailability();
  if (!availability.available) {
    throw new FeedbackStoreError(
      "PERSISTENCE_UNAVAILABLE",
      "Feedback collection requires configured persistent storage in production.",
      503,
    );
  }

  const ratingNum = Number(input.overallRating);
  if (!Number.isInteger(ratingNum) || ratingNum < 1 || ratingNum > 5) {
    throw new FeedbackStoreError(
      "INVALID_RATING",
      "Please select an overall rating between 1 and 5.",
      400,
    );
  }

  const cleanComment = sanitizeCircleText(input.comment, 1200);
  if (!cleanComment || cleanComment.length < 4) {
    throw new FeedbackStoreError(
      "INVALID_COMMENT",
      "Please share a brief note or observation (at least 4 characters).",
      400,
    );
  }

  const cleanArea = sanitizeCircleText(input.valuableArea, 64, "General Experience");
  const cleanCategory = sanitizeCircleText(input.category, 64, "General Feedback");
  const cleanReturn = sanitizeCircleText(input.returnIntention, 64, "Still exploring");
  const cleanContact = sanitizeCircleText(input.optionalContact, 120) || null;
  const cleanTheme: "dark" | "light" | "unknown" =
    input.theme === "dark" || input.theme === "light" ? input.theme : "unknown";
  const vpNum = Number(input.viewportWidth);
  const cleanViewport =
    Number.isFinite(vpNum) && vpNum > 100 && vpNum < 10000 ? Math.round(vpNum) : null;

  const record: FeedbackSubmissionRecord = {
    id: `fb_${crypto.randomBytes(6).toString("hex")}`,
    createdAt: new Date().toISOString(),
    overallRating: ratingNum,
    valuableArea: cleanArea,
    category: cleanCategory,
    comment: cleanComment,
    returnIntention: cleanReturn,
    optionalContact: cleanContact,
    theme: cleanTheme,
    viewportWidth: cleanViewport,
    authMode: input.authMode,
  };

  if (availability.redisUrl) {
    const client = await getRedisClient(availability.redisUrl);
    await client.lPush(FEEDBACK_REDIS_KEY, JSON.stringify(record));
    await client.lTrim(FEEDBACK_REDIS_KEY, 0, FEEDBACK_MAX_ITEMS - 1);
    return record;
  }

  return withMutex(() => {
    const list = getLocalFeedbackList();
    list.unshift(record);
    if (list.length > FEEDBACK_MAX_ITEMS) {
      list.length = FEEDBACK_MAX_ITEMS;
    }
    persistLocalFeedbackList(list);
    return record;
  });
}

export async function listFeedbackSubmissions(limit = 500): Promise<FeedbackSubmissionRecord[]> {
  const availability = getFeedbackPersistenceAvailability();
  if (!availability.available) {
    throw new FeedbackStoreError(
      "PERSISTENCE_UNAVAILABLE",
      "Feedback storage is unavailable in production without persistent storage.",
      503,
    );
  }
  const safeLimit = Math.max(1, Math.min(FEEDBACK_MAX_ITEMS, limit));

  if (availability.redisUrl) {
    const client = await getRedisClient(availability.redisUrl);
    const items = await client.lRange(FEEDBACK_REDIS_KEY, 0, safeLimit - 1);
    return items
      .map((raw) => {
        try {
          return JSON.parse(raw) as FeedbackSubmissionRecord;
        } catch {
          return null;
        }
      })
      .filter((x): x is FeedbackSubmissionRecord => x !== null);
  }

  return withMutex(() => {
    return getLocalFeedbackList().slice(0, safeLimit);
  });
}

function escapeCsvCell(raw: string | number | null | undefined): string {
  const str = raw === null || raw === undefined ? "" : String(raw);
  // Mitigate spreadsheet CSV formula injection
  const formulaSafe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${formulaSafe.replace(/"/g, '""')}"`;
}

export function formatFeedbackAsCsv(items: FeedbackSubmissionRecord[]): string {
  const header = [
    "id",
    "createdAt",
    "overallRating",
    "valuableArea",
    "category",
    "returnIntention",
    "authMode",
    "theme",
    "viewportWidth",
    "optionalContact",
    "comment",
  ];
  const rows = items.map((item) =>
    [
      escapeCsvCell(item.id),
      escapeCsvCell(item.createdAt),
      escapeCsvCell(item.overallRating),
      escapeCsvCell(item.valuableArea),
      escapeCsvCell(item.category),
      escapeCsvCell(item.returnIntention),
      escapeCsvCell(item.authMode),
      escapeCsvCell(item.theme),
      escapeCsvCell(item.viewportWidth),
      escapeCsvCell(item.optionalContact),
      escapeCsvCell(item.comment),
    ].join(","),
  );
  return [header.join(","), ...rows].join("\n");
}

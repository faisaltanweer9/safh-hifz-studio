import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { createClient } from "redis";

import { getConfig } from "@/lib/env";
import {
  createOpenKhatamCircle,
  type KhatamCircleState,
  normalizeCircleId,
} from "@/lib/hifz-engine";

export type CirclePersistenceMode = "redis" | "file" | "memory";

type RedisClientInstance = ReturnType<typeof createClient>;

const CIRCLE_KEY_PREFIX = "safh:circle:v1:";
const DATA_DIR = path.join(process.cwd(), ".safh-data");
const CIRCLES_FILE = path.join(DATA_DIR, "circles.json");

const globalCirclesStore = globalThis as typeof globalThis & {
  __safhCirclesStore?: Map<string, KhatamCircleState>;
  __safhCirclesRedis?: RedisClientInstance;
  __safhCirclesRedisUrl?: string;
};

function getMemoryStore(): Map<string, KhatamCircleState> {
  if (!globalCirclesStore.__safhCirclesStore) {
    globalCirclesStore.__safhCirclesStore = new Map<string, KhatamCircleState>();
  }
  return globalCirclesStore.__safhCirclesStore;
}

async function getRedisClient(): Promise<RedisClientInstance | null> {
  const { redisUrl } = getConfig();
  if (!redisUrl) return null;

  try {
    if (
      globalCirclesStore.__safhCirclesRedis &&
      globalCirclesStore.__safhCirclesRedisUrl === redisUrl
    ) {
      if (!globalCirclesStore.__safhCirclesRedis.isOpen) {
        await globalCirclesStore.__safhCirclesRedis.connect();
      }
      return globalCirclesStore.__safhCirclesRedis;
    }

    const client = createClient({ url: redisUrl });
    client.on("error", () => {
      // Fallback gracefully to file/memory storage when Redis is unavailable.
    });
    await client.connect();
    globalCirclesStore.__safhCirclesRedis = client;
    globalCirclesStore.__safhCirclesRedisUrl = redisUrl;
    return client;
  } catch {
    return null;
  }
}

async function readCirclesFile(): Promise<Record<string, KhatamCircleState> | null> {
  try {
    const raw = await readFile(CIRCLES_FILE, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, KhatamCircleState>;
    }
    return {};
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "ENOENT"
    ) {
      return {};
    }
    return null;
  }
}

async function writeCirclesFile(
  circles: Record<string, KhatamCircleState>,
): Promise<boolean> {
  try {
    await mkdir(DATA_DIR, { recursive: true });
    await writeFile(CIRCLES_FILE, JSON.stringify(circles, null, 2), "utf8");
    return true;
  } catch {
    return false;
  }
}

export async function getOrCreateCircle(
  rawCircleId: string,
  circleName?: string,
  organizer?: string,
): Promise<{ circle: KhatamCircleState; persistence: CirclePersistenceMode }> {
  const circleId = normalizeCircleId(rawCircleId);
  const key = `${CIRCLE_KEY_PREFIX}${circleId}`;
  const redis = await getRedisClient();

  if (redis) {
    try {
      const existing = await redis.get(key);
      if (existing) {
        return {
          circle: JSON.parse(existing) as KhatamCircleState,
          persistence: "redis",
        };
      }
      const created = createOpenKhatamCircle(circleId, circleName, organizer);
      await redis.set(key, JSON.stringify(created), { EX: 60 * 60 * 24 * 45 });
      return { circle: created, persistence: "redis" };
    } catch {
      // Fall through cleanly
    }
  }

  const fileCircles = await readCirclesFile();
  if (fileCircles) {
    const existing = fileCircles[circleId];
    if (existing) {
      getMemoryStore().set(circleId, existing);
      return { circle: existing, persistence: "file" };
    }
    const created = createOpenKhatamCircle(circleId, circleName, organizer);
    fileCircles[circleId] = created;
    getMemoryStore().set(circleId, created);
    const saved = await writeCirclesFile(fileCircles);
    return { circle: created, persistence: saved ? "file" : "memory" };
  }

  const store = getMemoryStore();
  let circle = store.get(circleId);
  if (!circle) {
    circle = createOpenKhatamCircle(circleId, circleName, organizer);
    store.set(circleId, circle);
  }
  return { circle, persistence: "memory" };
}

export async function saveCircleState(
  circle: KhatamCircleState,
): Promise<CirclePersistenceMode> {
  const safeId = normalizeCircleId(circle.id);
  const normalized: KhatamCircleState = {
    ...circle,
    id: safeId,
  };
  const key = `${CIRCLE_KEY_PREFIX}${safeId}`;
  const redis = await getRedisClient();

  if (redis) {
    try {
      await redis.set(key, JSON.stringify(normalized), { EX: 60 * 60 * 24 * 45 });
      return "redis";
    } catch {
      // Fall through cleanly
    }
  }

  getMemoryStore().set(safeId, normalized);
  const fileCircles = (await readCirclesFile()) ?? {};
  fileCircles[safeId] = normalized;
  const saved = await writeCirclesFile(fileCircles);
  return saved ? "file" : "memory";
}

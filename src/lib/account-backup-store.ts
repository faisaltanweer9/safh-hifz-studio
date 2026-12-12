import "server-only";

import fs from "node:fs";
import path from "node:path";
import { createClient, type RedisClientType } from "redis";

import { getConfig } from "@/lib/env";
import {
  BACKUP_SCHEMA_VERSION,
  MAX_BACKUP_PAYLOAD_BYTES,
  normalizeBackupDataMap,
  type AccountBackupPerformance,
  type AccountBackupSnapshot,
  type BackupPersistenceMode,
} from "@/lib/account-backup";

const BACKUP_KEY_PREFIX = "safh:v1:backup:";
const BACKUP_TTL_SECONDS = 60 * 60 * 24 * 365; // 365 days, refreshed on sync
const DATA_DIR = path.join(process.cwd(), ".safh-data");
const DATA_FILE = path.join(DATA_DIR, "account-backups-v1.json");

interface LocalBackupFile {
  backups: Record<string, AccountBackupSnapshot>;
}

const globalForBackup = globalThis as typeof globalThis & {
  __safhBackupLocalState?: LocalBackupFile;
  __safhBackupMutexChain?: Promise<void>;
  __safhBackupRedisClient?: RedisClientType;
};

let redisConnecting: Promise<void> | null = null;

function isTestProcess(): boolean {
  return process.env.VITEST === "true" || process.env.NODE_ENV === "test";
}

function getLocalState(): LocalBackupFile {
  if (globalForBackup.__safhBackupLocalState) {
    return globalForBackup.__safhBackupLocalState;
  }
  const empty: LocalBackupFile = { backups: {} };
  if (!isTestProcess()) {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const raw = fs.readFileSync(DATA_FILE, "utf8");
        const parsed = JSON.parse(raw) as Partial<LocalBackupFile>;
        if (parsed?.backups && typeof parsed.backups === "object") {
          empty.backups = parsed.backups;
        }
      }
    } catch {
      // Ignore corrupt dev cache and start fresh
    }
  }
  globalForBackup.__safhBackupLocalState = empty;
  return empty;
}

function persistLocalState(state: LocalBackupFile): void {
  if (isTestProcess()) return;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(state, null, 2), "utf8");
  } catch {
    // Best-effort dev file backup
  }
}

export function resetAccountBackupStoreForTest(): void {
  globalForBackup.__safhBackupLocalState = { backups: {} };
  globalForBackup.__safhBackupMutexChain = undefined;
}

async function withLocalMutex<T>(fn: () => Promise<T> | T): Promise<T> {
  const prev = globalForBackup.__safhBackupMutexChain ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  globalForBackup.__safhBackupMutexChain = prev.then(() => current);
  await prev;
  try {
    return await fn();
  } finally {
    release();
  }
}

async function getRedisClient(redisUrl: string): Promise<RedisClientType> {
  if (!globalForBackup.__safhBackupRedisClient) {
    const client = createClient({ url: redisUrl });
    client.on("error", (err) => {
      console.error("Account backup Redis error", err);
    });
    globalForBackup.__safhBackupRedisClient = client as RedisClientType;
  }
  const client = globalForBackup.__safhBackupRedisClient;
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

export function getBackupPersistenceAvailability(): {
  mode: BackupPersistenceMode;
  ready: boolean;
} {
  try {
    const config = getConfig();
    if (config.redisUrl) {
      return { mode: "redis", ready: true };
    }
    if (config.isProduction && process.env.SAFH_LOCAL_CIRCLE_QA !== "1") {
      return { mode: "unavailable", ready: false };
    }
    return { mode: "local-file", ready: true };
  } catch {
    return { mode: "local-file", ready: true };
  }
}

export function validateIncomingBackupPayload(
  raw: unknown,
): { snapshot: AccountBackupSnapshot | null; error?: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { snapshot: null, error: "Invalid backup payload." };
  }

  const candidate = raw as Record<string, unknown>;
  const data = normalizeBackupDataMap(candidate.data);
  if (!data) {
    return { snapshot: null, error: "Backup data map is missing or invalid." };
  }

  const perfRaw = (candidate.performance ?? {}) as Record<string, unknown>;
  const performance: AccountBackupPerformance = {
    ayahsStudied: Math.max(0, Math.floor(Number(perfRaw.ayahsStudied ?? 0) || 0)),
    ayahsRetained: Math.max(0, Math.floor(Number(perfRaw.ayahsRetained ?? 0) || 0)),
    practiceAttempts: Math.max(0, Math.floor(Number(perfRaw.practiceAttempts ?? 0) || 0)),
    practiceAccuracy:
      typeof perfRaw.practiceAccuracy === "number" && Number.isFinite(perfRaw.practiceAccuracy)
        ? Math.max(0, Math.min(100, Math.round(perfRaw.practiceAccuracy)))
        : null,
    streakDays: Math.max(0, Math.floor(Number(perfRaw.streakDays ?? 0) || 0)),
    completedTrees: Math.max(0, Math.floor(Number(perfRaw.completedTrees ?? 0) || 0)),
    todayDrops: Math.max(0, Math.min(10, Math.floor(Number(perfRaw.todayDrops ?? 0) || 0))),
    lastStudiedLabel:
      typeof perfRaw.lastStudiedLabel === "string"
        ? perfRaw.lastStudiedLabel.slice(0, 80)
        : null,
  };

  const snapshot: AccountBackupSnapshot = {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    updatedAt:
      typeof candidate.updatedAt === "string" && !Number.isNaN(Date.parse(candidate.updatedAt))
        ? candidate.updatedAt
        : new Date().toISOString(),
    performance,
    data,
  };

  const serializedSize = Buffer.byteLength(JSON.stringify(snapshot), "utf8");
  if (serializedSize > MAX_BACKUP_PAYLOAD_BYTES) {
    return {
      snapshot: null,
      error: "Backup payload exceeds maximum size limit (512 KB).",
    };
  }

  return { snapshot };
}

export async function readAccountBackup(accountKey: string): Promise<{
  backup: AccountBackupSnapshot | null;
  persistenceMode: BackupPersistenceMode;
  persistenceReady: boolean;
}> {
  const { mode, ready } = getBackupPersistenceAvailability();
  if (!ready) {
    return { backup: null, persistenceMode: mode, persistenceReady: false };
  }

  if (mode === "redis") {
    const config = getConfig();
    const client = await getRedisClient(config.redisUrl!);
    const raw = await client.get(`${BACKUP_KEY_PREFIX}${accountKey}`);
    if (!raw) {
      return { backup: null, persistenceMode: "redis", persistenceReady: true };
    }
    try {
      const parsed = JSON.parse(raw) as AccountBackupSnapshot;
      return { backup: parsed, persistenceMode: "redis", persistenceReady: true };
    } catch {
      return { backup: null, persistenceMode: "redis", persistenceReady: true };
    }
  }

  return withLocalMutex(() => {
    const state = getLocalState();
    return {
      backup: state.backups[accountKey] ?? null,
      persistenceMode: mode,
      persistenceReady: true,
    };
  });
}

export async function writeAccountBackup(
  accountKey: string,
  snapshot: AccountBackupSnapshot,
): Promise<{
  backup: AccountBackupSnapshot;
  persistenceMode: BackupPersistenceMode;
  persistenceReady: boolean;
}> {
  const { mode, ready } = getBackupPersistenceAvailability();
  if (!ready) {
    return { backup: snapshot, persistenceMode: mode, persistenceReady: false };
  }

  if (mode === "redis") {
    const config = getConfig();
    const client = await getRedisClient(config.redisUrl!);
    await client.set(`${BACKUP_KEY_PREFIX}${accountKey}`, JSON.stringify(snapshot), {
      EX: BACKUP_TTL_SECONDS,
    });
    return { backup: snapshot, persistenceMode: "redis", persistenceReady: true };
  }

  return withLocalMutex(() => {
    const state = getLocalState();
    state.backups[accountKey] = snapshot;
    persistLocalState(state);
    return { backup: snapshot, persistenceMode: mode, persistenceReady: true };
  });
}

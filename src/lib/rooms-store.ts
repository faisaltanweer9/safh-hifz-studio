import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { createClient } from "redis";

import { getConfig } from "@/lib/env";
import {
  createSeededRoom,
  type HifzRoomState,
  normalizeRoomId,
} from "@/lib/hifz-rooms";

export type RoomPersistenceMode = "redis" | "file" | "memory";

type RedisClientInstance = ReturnType<typeof createClient>;

const ROOM_KEY_PREFIX = "safh:room:v1:";
const DATA_DIR = path.join(process.cwd(), ".safh-data");
const ROOMS_FILE = path.join(DATA_DIR, "rooms.json");

const globalRoomsStore = globalThis as typeof globalThis & {
  __safhRoomsStore?: Map<string, HifzRoomState>;
  __safhRoomsRedis?: RedisClientInstance;
  __safhRoomsRedisUrl?: string;
};

function getMemoryStore(): Map<string, HifzRoomState> {
  if (!globalRoomsStore.__safhRoomsStore) {
    globalRoomsStore.__safhRoomsStore = new Map<string, HifzRoomState>();
  }
  return globalRoomsStore.__safhRoomsStore;
}

async function getRedisClient(): Promise<RedisClientInstance | null> {
  const { redisUrl } = getConfig();
  if (!redisUrl) return null;

  try {
    if (
      globalRoomsStore.__safhRoomsRedis &&
      globalRoomsStore.__safhRoomsRedisUrl === redisUrl
    ) {
      if (!globalRoomsStore.__safhRoomsRedis.isOpen) {
        await globalRoomsStore.__safhRoomsRedis.connect();
      }
      return globalRoomsStore.__safhRoomsRedis;
    }

    const client = createClient({ url: redisUrl });
    client.on("error", () => {
      // Fallback gracefully to file/memory storage when Redis is unavailable.
    });
    await client.connect();
    globalRoomsStore.__safhRoomsRedis = client;
    globalRoomsStore.__safhRoomsRedisUrl = redisUrl;
    return client;
  } catch {
    return null;
  }
}

async function readRoomsFile(): Promise<Record<string, HifzRoomState> | null> {
  try {
    const raw = await readFile(ROOMS_FILE, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, HifzRoomState>;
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

async function writeRoomsFile(
  rooms: Record<string, HifzRoomState>,
): Promise<boolean> {
  try {
    await mkdir(DATA_DIR, { recursive: true });
    await writeFile(ROOMS_FILE, JSON.stringify(rooms, null, 2), "utf8");
    return true;
  } catch {
    return false;
  }
}

export async function getOrCreateRoom(
  rawRoomId: string,
  roomName?: string,
): Promise<{ room: HifzRoomState; persistence: RoomPersistenceMode }> {
  const roomId = normalizeRoomId(rawRoomId);
  const key = `${ROOM_KEY_PREFIX}${roomId}`;
  const redis = await getRedisClient();

  if (redis) {
    try {
      const existing = await redis.get(key);
      if (existing) {
        return {
          room: JSON.parse(existing) as HifzRoomState,
          persistence: "redis",
        };
      }
      const created = createSeededRoom(roomId, roomName);
      await redis.set(key, JSON.stringify(created), { EX: 60 * 60 * 24 * 45 });
      return { room: created, persistence: "redis" };
    } catch {
      // Fall through to file/memory persistence if Redis operation fails.
    }
  }

  const fileRooms = await readRoomsFile();
  if (fileRooms) {
    const existing = fileRooms[roomId];
    if (existing) {
      getMemoryStore().set(roomId, existing);
      return { room: existing, persistence: "file" };
    }
    const created = createSeededRoom(roomId, roomName);
    fileRooms[roomId] = created;
    getMemoryStore().set(roomId, created);
    const saved = await writeRoomsFile(fileRooms);
    return { room: created, persistence: saved ? "file" : "memory" };
  }

  const store = getMemoryStore();
  let room = store.get(roomId);
  if (!room) {
    room = createSeededRoom(roomId, roomName);
    store.set(roomId, room);
  }
  return { room, persistence: "memory" };
}

export async function saveRoomState(
  room: HifzRoomState,
): Promise<RoomPersistenceMode> {
  const safeId = normalizeRoomId(room.id);
  const normalized: HifzRoomState = {
    ...room,
    id: safeId,
  };
  const key = `${ROOM_KEY_PREFIX}${safeId}`;
  const redis = await getRedisClient();

  if (redis) {
    try {
      await redis.set(key, JSON.stringify(normalized), { EX: 60 * 60 * 24 * 45 });
      return "redis";
    } catch {
      // Fall through to file/memory persistence.
    }
  }

  getMemoryStore().set(safeId, normalized);
  const fileRooms = (await readRoomsFile()) ?? {};
  fileRooms[safeId] = normalized;
  const saved = await writeRoomsFile(fileRooms);
  return saved ? "file" : "memory";
}

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createClient, type RedisClientType } from "redis";

import { getConfig } from "@/lib/env";
import {
  buildInitials,
  createMemberHandle,
  generatePrivateInviteCode,
  normalizeInviteCodeInput,
  sanitizeCircleText,
} from "@/lib/circles/identity";
import {
  type AuthorizedCircleView,
  type CircleMemberRecord,
  type CirclePersistenceMode,
  type CircleRecord,
  type CircleType,
  createInitialKhatamSlices,
  DEFAULT_CIRCLE_CAPACITY,
  ENCOURAGEMENT_PRESETS,
  type EncouragementPresetId,
  getEffectiveInviteStatus,
  LEARNING_OBJECTIVE_LABELS,
  type LearningObjective,
  MAX_CIRCLE_CAPACITY,
  MIN_CIRCLE_CAPACITY,
  type PublicInvitePreview,
  type SharedProgressSnapshot,
  toAuthorizedCircleView,
  toPublicInvitePreview,
} from "@/lib/circles/types";

const CIRCLE_KEY_PREFIX = "safh:v2:circle:";
const INVITE_KEY_PREFIX = "safh:v2:invite:";
const ACTOR_SET_PREFIX = "safh:v2:actor:";
const CIRCLE_TTL_SECONDS = 60 * 60 * 24 * 180; // 180 days
const MAX_ENCOURAGEMENTS = 25;
const MAX_REDIS_TX_RETRIES = 6;

const DATA_DIR = path.join(process.cwd(), ".safh-data");
const DATA_FILE = path.join(DATA_DIR, "circles-v2.json");

export class CircleStoreError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

interface LocalSnapshotFile {
  circles: Record<string, CircleRecord>;
  invites: Record<string, string>;
  actorCircles: Record<string, string[]>;
}

const globalForCircles = globalThis as typeof globalThis & {
  __safhCircleLocalState?: LocalSnapshotFile;
  __safhCircleMutexChain?: Promise<void>;
  __safhCircleRedisClient?: RedisClientType;
};

let redisConnecting: Promise<void> | null = null;

function isTestProcess(): boolean {
  return process.env.VITEST === "true" || process.env.NODE_ENV === "test";
}

function getLocalState(): LocalSnapshotFile {
  if (globalForCircles.__safhCircleLocalState) {
    return globalForCircles.__safhCircleLocalState;
  }
  const empty: LocalSnapshotFile = {
    circles: {},
    invites: {},
    actorCircles: {},
  };
  if (!isTestProcess()) {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const raw = fs.readFileSync(DATA_FILE, "utf8");
        const parsed = JSON.parse(raw) as Partial<LocalSnapshotFile>;
        if (parsed && typeof parsed === "object") {
          empty.circles = parsed.circles ?? {};
          empty.invites = parsed.invites ?? {};
          empty.actorCircles = parsed.actorCircles ?? {};
        }
      }
    } catch {
      // Fall back to fresh empty local store if corrupt
    }
  }
  globalForCircles.__safhCircleLocalState = empty;
  return empty;
}

function persistLocalState(state: LocalSnapshotFile): void {
  if (isTestProcess()) return;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(state, null, 2), "utf8");
  } catch {
    // Best-effort disk save in dev mode
  }
}

export function resetCircleStoreForTest(): void {
  globalForCircles.__safhCircleLocalState = {
    circles: {},
    invites: {},
    actorCircles: {},
  };
  globalForCircles.__safhCircleMutexChain = undefined;
}

async function withLocalMutex<T>(fn: () => Promise<T> | T): Promise<T> {
  const prev = globalForCircles.__safhCircleMutexChain ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  globalForCircles.__safhCircleMutexChain = prev.then(() => current);
  await prev;
  try {
    return await fn();
  } finally {
    release();
  }
}

async function getRedisClient(redisUrl: string): Promise<RedisClientType> {
  if (!globalForCircles.__safhCircleRedisClient) {
    const client = createClient({ url: redisUrl });
    client.on("error", (err) => {
      console.error("Circle store Redis error", err);
    });
    globalForCircles.__safhCircleRedisClient = client as RedisClientType;
  }
  const client = globalForCircles.__safhCircleRedisClient;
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

export function getPersistenceAvailability(): {
  mode: CirclePersistenceMode;
  available: boolean;
} {
  const config = getConfig();
  if (config.redisUrl) {
    return { mode: "redis", available: true };
  }
  if (
    process.env.SAFH_LOCAL_CIRCLE_QA === "1" &&
    !process.env.VERCEL &&
    config.appBaseUrl.startsWith("http://localhost")
  ) {
    return {
      mode: isTestProcess() ? "memory" : "file",
      available: true,
    };
  }
  if (config.isProduction) {
    return { mode: "unavailable", available: false };
  }
  return {
    mode: isTestProcess() ? "memory" : "file",
    available: true,
  };
}

function assertPersistenceAvailable(): {
  mode: CirclePersistenceMode;
  redisUrl: string;
} {
  const config = getConfig();
  const availability = getPersistenceAvailability();
  if (!availability.available) {
    throw new CircleStoreError(
      "PERSISTENCE_UNAVAILABLE",
      "Shared circles require configured persistent storage in production.",
      503,
    );
  }
  return {
    mode: availability.mode,
    redisUrl: config.redisUrl ?? "",
  };
}

function createCircleId(): string {
  return `cir_${crypto.randomBytes(6).toString("hex")}`;
}

function clampCapacity(value: unknown): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return DEFAULT_CIRCLE_CAPACITY;
  return Math.max(MIN_CIRCLE_CAPACITY, Math.min(MAX_CIRCLE_CAPACITY, Math.floor(parsed)));
}

function defaultGoalLabel(type: CircleType, objective: LearningObjective): string {
  if (type === "khatam") {
    return "Collective 30-Juz Khatam";
  }
  return LEARNING_OBJECTIVE_LABELS[objective];
}

// ---------------------------------------------------------------------------
// Core Read & Atomic Mutation Primitives
// ---------------------------------------------------------------------------

async function readCircleRaw(circleId: string): Promise<CircleRecord | null> {
  const { redisUrl } = assertPersistenceAvailable();
  if (redisUrl) {
    const client = await getRedisClient(redisUrl);
    const raw = await client.get(`${CIRCLE_KEY_PREFIX}${circleId}`);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as CircleRecord;
    } catch {
      return null;
    }
  }
  return withLocalMutex(() => {
    const state = getLocalState();
    const record = state.circles[circleId];
    return record ? (structuredClone(record) as CircleRecord) : null;
  });
}

async function resolveCircleIdByInvite(code: string): Promise<string | null> {
  const cleanCode = normalizeInviteCodeInput(code);
  if (cleanCode.length < 6) return null;
  const { redisUrl } = assertPersistenceAvailable();
  if (redisUrl) {
    const client = await getRedisClient(redisUrl);
    return (await client.get(`${INVITE_KEY_PREFIX}${cleanCode}`)) ?? null;
  }
  return withLocalMutex(() => {
    const state = getLocalState();
    return state.invites[cleanCode] ?? null;
  });
}

async function atomicMutateCircle<TResult>(
  circleId: string,
  mutator: (current: CircleRecord) => {
    next: CircleRecord | null; // null = deleted permanently
    result: TResult;
    addActorIds?: string[];
    removeActorIds?: string[];
    oldInviteCodeToDelete?: string | null;
    newInviteCodeToSet?: string | null;
  },
): Promise<{
  circle: CircleRecord | null;
  result: TResult;
  persistence: CirclePersistenceMode;
}> {
  const { mode, redisUrl } = assertPersistenceAvailable();

  if (redisUrl) {
    const client = await getRedisClient(redisUrl);
    const circleKey = `${CIRCLE_KEY_PREFIX}${circleId}`;

    for (let attempt = 0; attempt < MAX_REDIS_TX_RETRIES; attempt += 1) {
      const attemptOutcome = await client.executeIsolated<{
        ok: boolean;
        circle: CircleRecord | null;
        result: TResult;
      }>(async (isolated) => {
        await isolated.watch(circleKey);
        const raw = await isolated.get(circleKey);
        if (!raw) {
          await isolated.unwatch();
          throw new CircleStoreError("CIRCLE_NOT_FOUND", "Circle was not found.", 404);
        }
        const parsed = JSON.parse(raw) as CircleRecord;
        const {
          next,
          result,
          addActorIds = [],
          removeActorIds = [],
          oldInviteCodeToDelete,
          newInviteCodeToSet,
        } = mutator(parsed);

        const multi = isolated.multi();
        if (next === null) {
          multi.del(circleKey);
          multi.del(`${INVITE_KEY_PREFIX}${parsed.invite.code}`);
        } else {
          const versioned: CircleRecord = {
            ...next,
            version: (parsed.version ?? 0) + 1,
            updatedAt: new Date().toISOString(),
          };
          multi.set(circleKey, JSON.stringify(versioned), { EX: CIRCLE_TTL_SECONDS });
          if (newInviteCodeToSet) {
            multi.set(`${INVITE_KEY_PREFIX}${newInviteCodeToSet}`, circleId, {
              EX: CIRCLE_TTL_SECONDS,
            });
          }
          if (oldInviteCodeToDelete) {
            multi.del(`${INVITE_KEY_PREFIX}${oldInviteCodeToDelete}`);
          }
        }
        for (const actorId of addActorIds) {
          multi.sAdd(`${ACTOR_SET_PREFIX}${actorId}`, circleId);
        }
        for (const actorId of removeActorIds) {
          multi.sRem(`${ACTOR_SET_PREFIX}${actorId}`, circleId);
        }

        const execResult = await multi.exec();
        if (execResult === null) {
          return { ok: false, circle: null, result };
        }
        return {
          ok: true,
          circle:
            next === null
              ? null
              : {
                  ...next,
                  version: (parsed.version ?? 0) + 1,
                  updatedAt: new Date().toISOString(),
                },
          result,
        };
      });

      if (attemptOutcome.ok) {
        return {
          circle: attemptOutcome.circle,
          result: attemptOutcome.result,
          persistence: "redis",
        };
      }
    }

    throw new CircleStoreError(
      "CONFLICT_RETRY_EXHAUSTED",
      "Another update happened at the same moment. Please retry.",
      409,
    );
  }

  return withLocalMutex(() => {
    const state = getLocalState();
    const existing = state.circles[circleId];
    if (!existing) {
      throw new CircleStoreError("CIRCLE_NOT_FOUND", "Circle was not found.", 404);
    }
    const {
      next,
      result,
      addActorIds = [],
      removeActorIds = [],
      oldInviteCodeToDelete,
      newInviteCodeToSet,
    } = mutator(structuredClone(existing));

    let finalCircle: CircleRecord | null = null;
    if (next === null) {
      delete state.circles[circleId];
      delete state.invites[existing.invite.code];
    } else {
      finalCircle = {
        ...next,
        version: (existing.version ?? 0) + 1,
        updatedAt: new Date().toISOString(),
      };
      state.circles[circleId] = finalCircle;
      if (newInviteCodeToSet) {
        state.invites[newInviteCodeToSet] = circleId;
      }
      if (oldInviteCodeToDelete) {
        delete state.invites[oldInviteCodeToDelete];
      }
    }

    for (const actorId of addActorIds) {
      const list = new Set(state.actorCircles[actorId] ?? []);
      list.add(circleId);
      state.actorCircles[actorId] = Array.from(list);
    }
    for (const actorId of removeActorIds) {
      const list = (state.actorCircles[actorId] ?? []).filter((id) => id !== circleId);
      if (list.length === 0) {
        delete state.actorCircles[actorId];
      } else {
        state.actorCircles[actorId] = list;
      }
    }

    persistLocalState(state);
    return {
      circle: finalCircle ? (structuredClone(finalCircle) as CircleRecord) : null,
      result,
      persistence: mode,
    };
  });
}

// ---------------------------------------------------------------------------
// Public Circle Operations
// ---------------------------------------------------------------------------

export async function listActorCircles(actorId: string): Promise<{
  circles: AuthorizedCircleView[];
  persistence: CirclePersistenceMode;
  persistenceAvailable: boolean;
}> {
  const availability = getPersistenceAvailability();
  if (!availability.available) {
    return {
      circles: [],
      persistence: "unavailable",
      persistenceAvailable: false,
    };
  }

  const config = getConfig();
  let circleIds: string[] = [];

  if (config.redisUrl) {
    const client = await getRedisClient(config.redisUrl);
    circleIds = await client.sMembers(`${ACTOR_SET_PREFIX}${actorId}`);
  } else {
    circleIds = await withLocalMutex(() => {
      const state = getLocalState();
      return [...(state.actorCircles[actorId] ?? [])];
    });
  }

  const loaded = await Promise.all(circleIds.map((id) => readCircleRaw(id)));
  const views: AuthorizedCircleView[] = [];
  for (const record of loaded) {
    if (!record || record.archived) continue;
    const view = toAuthorizedCircleView(record, actorId);
    if (view) views.push(view);
  }

  views.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));

  return {
    circles: views,
    persistence: availability.mode,
    persistenceAvailable: true,
  };
}

export async function createPrivateCircle(params: {
  actorId: string;
  displayName: string;
  name: string;
  description?: string;
  type: CircleType;
  goalLabel?: string;
  learningObjective?: LearningObjective;
  targetDate?: string | null;
  maxMembers?: number;
  shareProgress?: boolean;
}): Promise<{
  circle: AuthorizedCircleView;
  persistence: CirclePersistenceMode;
}> {
  const { mode, redisUrl } = assertPersistenceAvailable();
  const cleanName = sanitizeCircleText(params.name, 60);
  if (!cleanName || cleanName.length < 2) {
    throw new CircleStoreError(
      "INVALID_NAME",
      "Please enter a circle name (at least 2 characters).",
      400,
    );
  }

  const circleType: CircleType = params.type === "khatam" ? "khatam" : "learning";
  const learningObjective: LearningObjective =
    params.learningObjective === "daily-hifz" || params.learningObjective === "revision"
      ? params.learningObjective
      : "daily-activity";
  const cleanGoal = sanitizeCircleText(
    params.goalLabel,
    80,
    defaultGoalLabel(circleType, learningObjective),
  );
  const cleanDescription = sanitizeCircleText(params.description, 200, "");
  const cleanDisplayName = sanitizeCircleText(params.displayName, 32, "Circle Host");
  const cleanTargetDate =
    typeof params.targetDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(params.targetDate)
      ? params.targetDate
      : null;

  const now = new Date().toISOString();
  const circleId = createCircleId();
  const inviteCode = generatePrivateInviteCode();
  const memberHandle = createMemberHandle(circleId, params.actorId);

  const member: CircleMemberRecord = {
    actorId: params.actorId,
    memberHandle,
    displayName: cleanDisplayName,
    initials: buildInitials(cleanDisplayName),
    role: "owner",
    joinedAt: now,
    shareProgress: Boolean(params.shareProgress),
    encouragementMuted: false,
    sharedSnapshot: null,
  };

  const record: CircleRecord = {
    id: circleId,
    version: 1,
    name: cleanName,
    description: cleanDescription,
    type: circleType,
    privacy: "private",
    maxMembers: clampCapacity(params.maxMembers),
    ownerActorId: params.actorId,
    goalLabel: cleanGoal,
    learningObjective,
    targetDate: cleanTargetDate,
    invite: {
      code: inviteCode,
      status: "active",
      createdAt: now,
      expiresAt: null,
      usesCount: 0,
    },
    members: [member],
    khatam:
      circleType === "khatam"
        ? {
            activeRoundId: "round-1",
            rounds: [
              {
                roundId: "round-1",
                roundNumber: 1,
                startedAt: now,
                completedAt: null,
                slices: createInitialKhatamSlices(),
              },
            ],
          }
        : null,
    encouragements: [],
    archived: false,
    createdAt: now,
    updatedAt: now,
  };

  if (redisUrl) {
    const client = await getRedisClient(redisUrl);
    const multi = client.multi();
    multi.set(`${CIRCLE_KEY_PREFIX}${circleId}`, JSON.stringify(record), {
      EX: CIRCLE_TTL_SECONDS,
    });
    multi.set(`${INVITE_KEY_PREFIX}${inviteCode}`, circleId, {
      EX: CIRCLE_TTL_SECONDS,
    });
    multi.sAdd(`${ACTOR_SET_PREFIX}${params.actorId}`, circleId);
    await multi.exec();
  } else {
    await withLocalMutex(() => {
      const state = getLocalState();
      state.circles[circleId] = record;
      state.invites[inviteCode] = circleId;
      const actorList = new Set(state.actorCircles[params.actorId] ?? []);
      actorList.add(circleId);
      state.actorCircles[params.actorId] = Array.from(actorList);
      persistLocalState(state);
    });
  }

  return {
    circle: toAuthorizedCircleView(record, params.actorId)!,
    persistence: mode,
  };
}

export async function getInvitePreview(
  code: string,
  viewerActorId: string | null,
): Promise<{
  preview: PublicInvitePreview;
  persistence: CirclePersistenceMode;
}> {
  const { mode } = assertPersistenceAvailable();
  const circleId = await resolveCircleIdByInvite(code);
  if (!circleId) {
    throw new CircleStoreError(
      "INVITE_NOT_FOUND",
      "Invitation code is invalid or no longer active.",
      404,
    );
  }
  const circle = await readCircleRaw(circleId);
  if (!circle || circle.archived) {
    throw new CircleStoreError(
      "INVITE_NOT_FOUND",
      "This circle invitation is no longer available.",
      404,
    );
  }
  const status = getEffectiveInviteStatus(circle.invite);
  if (status === "revoked") {
    throw new CircleStoreError(
      "INVITE_REVOKED",
      "This invitation has been revoked by the circle owner.",
      410,
    );
  }
  if (status === "expired") {
    throw new CircleStoreError(
      "INVITE_EXPIRED",
      "This invitation has expired. Ask the owner for a new invite.",
      410,
    );
  }
  return {
    preview: toPublicInvitePreview(circle, viewerActorId),
    persistence: mode,
  };
}

export async function joinCircleWithInvite(params: {
  code: string;
  actorId: string;
  displayName: string;
  shareProgress?: boolean;
}): Promise<{
  circle: AuthorizedCircleView;
  alreadyMember: boolean;
  persistence: CirclePersistenceMode;
}> {
  assertPersistenceAvailable();
  const circleId = await resolveCircleIdByInvite(params.code);
  if (!circleId) {
    throw new CircleStoreError(
      "INVITE_NOT_FOUND",
      "Invitation code is invalid or no longer active.",
      404,
    );
  }

  const cleanDisplayName = sanitizeCircleText(params.displayName, 32, "Learner");
  const now = new Date().toISOString();

  const { circle, result, persistence } = await atomicMutateCircle<{
    alreadyMember: boolean;
  }>(circleId, (current) => {
    if (current.archived) {
      throw new CircleStoreError(
        "CIRCLE_ARCHIVED",
        "This circle has been archived.",
        410,
      );
    }

    const existing = current.members.find((m) => m.actorId === params.actorId);
    if (existing) {
      return {
        next: current,
        result: { alreadyMember: true },
        addActorIds: [params.actorId],
      };
    }

    const inviteStatus = getEffectiveInviteStatus(current.invite);
    if (inviteStatus === "revoked") {
      throw new CircleStoreError(
        "INVITE_REVOKED",
        "This invitation has been revoked by the circle owner.",
        410,
      );
    }
    if (inviteStatus === "expired") {
      throw new CircleStoreError(
        "INVITE_EXPIRED",
        "This invitation has expired. Ask the owner for a fresh link.",
        410,
      );
    }
    if (current.invite.code !== normalizeInviteCodeInput(params.code)) {
      throw new CircleStoreError(
        "INVITE_NOT_FOUND",
        "Invitation code is no longer valid.",
        404,
      );
    }
    if (current.members.length >= current.maxMembers) {
      throw new CircleStoreError(
        "CIRCLE_FULL",
        `This circle has reached its ${current.maxMembers}-member limit.`,
        409,
      );
    }

    const newMember: CircleMemberRecord = {
      actorId: params.actorId,
      memberHandle: createMemberHandle(current.id, params.actorId),
      displayName: cleanDisplayName,
      initials: buildInitials(cleanDisplayName),
      role: "member",
      joinedAt: now,
      shareProgress: Boolean(params.shareProgress),
      encouragementMuted: false,
      sharedSnapshot: null,
    };

    return {
      next: {
        ...current,
        members: [...current.members, newMember],
        invite: {
          ...current.invite,
          usesCount: current.invite.usesCount + 1,
        },
      },
      result: { alreadyMember: false },
      addActorIds: [params.actorId],
    };
  });

  if (!circle) {
    throw new CircleStoreError("CIRCLE_NOT_FOUND", "Circle was not found.", 404);
  }

  return {
    circle: toAuthorizedCircleView(circle, params.actorId)!,
    alreadyMember: result.alreadyMember,
    persistence,
  };
}

export async function getAuthorizedCircleForActor(
  circleId: string,
  actorId: string,
): Promise<{
  circle: AuthorizedCircleView;
  persistence: CirclePersistenceMode;
}> {
  const { mode } = assertPersistenceAvailable();
  const record = await readCircleRaw(circleId);
  if (!record || record.archived) {
    // Do not distinguish non-existent vs forbidden unnecessarily once missing/archived,
    // except explicit non-member check returns 403 for existing private circles
    if (record?.archived) {
      throw new CircleStoreError("CIRCLE_NOT_FOUND", "Circle is no longer active.", 404);
    }
    throw new CircleStoreError("CIRCLE_NOT_FOUND", "Private circle not found.", 404);
  }
  const view = toAuthorizedCircleView(record, actorId);
  if (!view) {
    throw new CircleStoreError(
      "FORBIDDEN",
      "This circle is private. Join using an invitation code from the circle owner.",
      403,
    );
  }
  return { circle: view, persistence: mode };
}

export type CircleMutationInput =
  | {
      action: "update-details";
      name?: string;
      description?: string;
      goalLabel?: string;
      learningObjective?: LearningObjective;
      targetDate?: string | null;
      maxMembers?: number;
    }
  | { action: "rotate-invite" }
  | { action: "revoke-invite" }
  | { action: "remove-member"; targetMemberHandle: string }
  | { action: "transfer-ownership"; targetMemberHandle: string }
  | { action: "delete-circle" }
  | { action: "leave-circle" }
  | {
      action: "update-my-prefs";
      displayName?: string;
      shareProgress?: boolean;
      encouragementMuted?: boolean;
    }
  | {
      action: "sync-my-progress";
      snapshot: SharedProgressSnapshot;
    }
  | {
      action: "send-encouragement";
      presetId: EncouragementPresetId;
      targetHandle?: string | "all";
    }
  | {
      action: "khatam-claim" | "khatam-release" | "khatam-complete";
      juzNumber: number;
      roundId?: string;
    }
  | {
      action: "khatam-new-round";
    };

export async function mutateAuthorizedCircleForActor(params: {
  circleId: string;
  actorId: string;
  input: CircleMutationInput;
}): Promise<{
  circle: AuthorizedCircleView | null;
  deleted: boolean;
  left: boolean;
  khatamEventId: string | null;
  oasisAwardEligible: boolean;
  persistence: CirclePersistenceMode;
}> {
  assertPersistenceAvailable();

  const { circle, result, persistence } = await atomicMutateCircle<{
    deleted: boolean;
    left: boolean;
    khatamEventId: string | null;
    oasisAwardEligible: boolean;
  }>(params.circleId, (current) => {
    if (current.archived) {
      throw new CircleStoreError("CIRCLE_ARCHIVED", "Circle has been archived.", 410);
    }

    const meIndex = current.members.findIndex((m) => m.actorId === params.actorId);
    if (meIndex < 0) {
      throw new CircleStoreError(
        "FORBIDDEN",
        "You must be a member of this private circle to perform this action.",
        403,
      );
    }
    const me = current.members[meIndex]!;
    const isOwner = me.role === "owner" && current.ownerActorId === params.actorId;
    const now = new Date().toISOString();
    const input = params.input;

    switch (input.action) {
      case "update-details": {
        if (!isOwner) {
          throw new CircleStoreError("FORBIDDEN", "Only the circle owner can edit details.", 403);
        }
        const nextName = input.name !== undefined
          ? sanitizeCircleText(input.name, 60)
          : current.name;
        if (!nextName || nextName.length < 2) {
          throw new CircleStoreError("INVALID_NAME", "Circle name must be at least 2 characters.", 400);
        }
        const nextObj: LearningObjective =
          input.learningObjective === "daily-activity" ||
          input.learningObjective === "daily-hifz" ||
          input.learningObjective === "revision"
            ? input.learningObjective
            : current.learningObjective;
        const nextGoal =
          input.goalLabel !== undefined
            ? sanitizeCircleText(input.goalLabel, 80, current.goalLabel)
            : current.goalLabel;
        const nextDesc =
          input.description !== undefined
            ? sanitizeCircleText(input.description, 200, "")
            : current.description;
        const nextDate =
          input.targetDate === null
            ? null
            : typeof input.targetDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input.targetDate)
              ? input.targetDate
              : current.targetDate;
        const nextMax =
          input.maxMembers !== undefined
            ? Math.max(current.members.length, clampCapacity(input.maxMembers))
            : current.maxMembers;

        return {
          next: {
            ...current,
            name: nextName,
            description: nextDesc,
            learningObjective: nextObj,
            goalLabel: nextGoal,
            targetDate: nextDate,
            maxMembers: nextMax,
          },
          result: { deleted: false, left: false, khatamEventId: null, oasisAwardEligible: false },
        };
      }

      case "rotate-invite": {
        if (!isOwner) {
          throw new CircleStoreError("FORBIDDEN", "Only the circle owner can generate invites.", 403);
        }
        const oldCode = current.invite.code;
        const nextCode = generatePrivateInviteCode();
        return {
          next: {
            ...current,
            invite: {
              code: nextCode,
              status: "active",
              createdAt: now,
              expiresAt: null,
              usesCount: current.invite.usesCount,
            },
          },
          oldInviteCodeToDelete: oldCode,
          newInviteCodeToSet: nextCode,
          result: { deleted: false, left: false, khatamEventId: null, oasisAwardEligible: false },
        };
      }

      case "revoke-invite": {
        if (!isOwner) {
          throw new CircleStoreError("FORBIDDEN", "Only the circle owner can revoke invites.", 403);
        }
        return {
          next: {
            ...current,
            invite: {
              ...current.invite,
              status: "revoked",
            },
          },
          result: { deleted: false, left: false, khatamEventId: null, oasisAwardEligible: false },
        };
      }

      case "remove-member": {
        if (!isOwner) {
          throw new CircleStoreError("FORBIDDEN", "Only the circle owner can remove members.", 403);
        }
        const target = current.members.find((m) => m.memberHandle === input.targetMemberHandle);
        if (!target) {
          throw new CircleStoreError("MEMBER_NOT_FOUND", "Member was not found in this circle.", 404);
        }
        if (target.actorId === params.actorId) {
          throw new CircleStoreError(
            "CANNOT_REMOVE_SELF",
            "Transfer ownership or delete the circle to leave as owner.",
            400,
          );
        }
        const nextMembers = current.members.filter((m) => m.actorId !== target.actorId);
        // Release any uncompleted Juz claims held by removed member
        const nextKhatam = current.khatam
          ? {
              ...current.khatam,
              rounds: current.khatam.rounds.map((r) => ({
                ...r,
                slices: r.slices.map((s) =>
                  s.status === "claimed" && s.holderActorId === target.actorId
                    ? {
                        ...s,
                        status: "available" as const,
                        holderActorId: null,
                        holderHandle: null,
                        holderName: null,
                        holderInitials: null,
                        updatedAt: now,
                      }
                    : s,
                ),
              })),
            }
          : null;

        return {
          next: {
            ...current,
            members: nextMembers,
            khatam: nextKhatam,
          },
          removeActorIds: [target.actorId],
          result: { deleted: false, left: false, khatamEventId: null, oasisAwardEligible: false },
        };
      }

      case "transfer-ownership": {
        if (!isOwner) {
          throw new CircleStoreError("FORBIDDEN", "Only the owner can transfer ownership.", 403);
        }
        const target = current.members.find((m) => m.memberHandle === input.targetMemberHandle);
        if (!target) {
          throw new CircleStoreError("MEMBER_NOT_FOUND", "Target member was not found.", 404);
        }
        if (target.actorId === params.actorId) {
          throw new CircleStoreError("INVALID_TRANSFER", "You are already the owner.", 400);
        }
        const nextMembers = current.members.map((m) => {
          if (m.actorId === target.actorId) return { ...m, role: "owner" as const };
          if (m.actorId === params.actorId) return { ...m, role: "member" as const };
          return m;
        });
        return {
          next: {
            ...current,
            ownerActorId: target.actorId,
            members: nextMembers,
          },
          result: { deleted: false, left: false, khatamEventId: null, oasisAwardEligible: false },
        };
      }

      case "delete-circle": {
        if (!isOwner) {
          throw new CircleStoreError("FORBIDDEN", "Only the circle owner can delete this circle.", 403);
        }
        return {
          next: null,
          removeActorIds: current.members.map((m) => m.actorId),
          oldInviteCodeToDelete: current.invite.code,
          result: { deleted: true, left: true, khatamEventId: null, oasisAwardEligible: false },
        };
      }

      case "leave-circle": {
        if (isOwner) {
          if (current.members.length === 1) {
            return {
              next: null,
              removeActorIds: [params.actorId],
              oldInviteCodeToDelete: current.invite.code,
              result: { deleted: true, left: true, khatamEventId: null, oasisAwardEligible: false },
            };
          }
          throw new CircleStoreError(
            "OWNER_MUST_TRANSFER",
            "Transfer ownership to another member or delete the circle before leaving.",
            400,
          );
        }

        const nextMembers = current.members.filter((m) => m.actorId !== params.actorId);
        const nextKhatam = current.khatam
          ? {
              ...current.khatam,
              rounds: current.khatam.rounds.map((r) => ({
                ...r,
                slices: r.slices.map((s) =>
                  s.status === "claimed" && s.holderActorId === params.actorId
                    ? {
                        ...s,
                        status: "available" as const,
                        holderActorId: null,
                        holderHandle: null,
                        holderName: null,
                        holderInitials: null,
                        updatedAt: now,
                      }
                    : s,
                ),
              })),
            }
          : null;

        return {
          next: {
            ...current,
            members: nextMembers,
            khatam: nextKhatam,
          },
          removeActorIds: [params.actorId],
          result: { deleted: false, left: true, khatamEventId: null, oasisAwardEligible: false },
        };
      }

      case "update-my-prefs": {
        const nextName =
          input.displayName !== undefined
            ? sanitizeCircleText(input.displayName, 32, me.displayName)
            : me.displayName;
        const nextInitials = buildInitials(nextName);
        const nextShare =
          input.shareProgress !== undefined ? Boolean(input.shareProgress) : me.shareProgress;
        const nextMute =
          input.encouragementMuted !== undefined
            ? Boolean(input.encouragementMuted)
            : me.encouragementMuted;

        const nextMembers = current.members.map((m) =>
          m.actorId === params.actorId
            ? {
                ...m,
                displayName: nextName,
                initials: nextInitials,
                shareProgress: nextShare,
                encouragementMuted: nextMute,
                sharedSnapshot: nextShare ? m.sharedSnapshot : null,
              }
            : m,
        );

        const nextKhatam = current.khatam
          ? {
              ...current.khatam,
              rounds: current.khatam.rounds.map((r) => ({
                ...r,
                slices: r.slices.map((s) =>
                  s.holderActorId === params.actorId
                    ? {
                        ...s,
                        holderName: nextName,
                        holderInitials: nextInitials,
                      }
                    : s,
                ),
              })),
            }
          : null;

        return {
          next: {
            ...current,
            members: nextMembers,
            khatam: nextKhatam,
          },
          result: { deleted: false, left: false, khatamEventId: null, oasisAwardEligible: false },
        };
      }

      case "sync-my-progress": {
        if (!me.shareProgress) {
          // Do not store or expose shared progress unless user opted in
          return {
            next: current,
            result: { deleted: false, left: false, khatamEventId: null, oasisAwardEligible: false },
          };
        }
        const validTrailing =
          Array.isArray(input.snapshot.trailing7Days) &&
          input.snapshot.trailing7Days.length === 7 &&
          input.snapshot.trailing7Days.every(
            (day) => day && typeof day.dateKey === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day.dateKey),
          )
            ? input.snapshot.trailing7Days.map((day) => ({
                dateKey: day.dateKey,
                active: Boolean(day.active),
              }))
            : undefined;
        const safeSnapshot: SharedProgressSnapshot = {
          dateKey: /^\d{4}-\d{2}-\d{2}$/.test(input.snapshot.dateKey)
            ? input.snapshot.dateKey
            : now.slice(0, 10),
          qualifiedToday: Boolean(input.snapshot.qualifiedToday),
          completedDaysThisWeek: Math.max(
            0,
            Math.min(7, Math.floor(Number(input.snapshot.completedDaysThisWeek) || 0)),
          ),
          ...(validTrailing ? { trailing7Days: validTrailing } : {}),
          focusAreaLabel: sanitizeCircleText(input.snapshot.focusAreaLabel, 48, "Quran practice"),
          updatedAt: now,
        };
        return {
          next: {
            ...current,
            members: current.members.map((m) =>
              m.actorId === params.actorId ? { ...m, sharedSnapshot: safeSnapshot } : m,
            ),
          },
          result: { deleted: false, left: false, khatamEventId: null, oasisAwardEligible: false },
        };
      }

      case "send-encouragement": {
        const preset = ENCOURAGEMENT_PRESETS.find((p) => p.id === input.presetId);
        if (!preset) {
          throw new CircleStoreError("INVALID_PRESET", "Choose one of the predefined encouragements.", 400);
        }
        const targetHandle = input.targetHandle && input.targetHandle !== "all"
          ? input.targetHandle
          : "all";
        let toLabel = "Circle members";
        if (targetHandle !== "all") {
          const targetMember = current.members.find((m) => m.memberHandle === targetHandle);
          if (!targetMember) {
            throw new CircleStoreError("MEMBER_NOT_FOUND", "Recipient member not found.", 404);
          }
          if (targetMember.encouragementMuted) {
            throw new CircleStoreError(
              "RECIPIENT_MUTED",
              `${targetMember.displayName} has muted circle encouragements.`,
              409,
            );
          }
          toLabel = targetMember.displayName;
        }

        const item = {
          id: `enc_${crypto.randomBytes(6).toString("hex")}`,
          presetId: preset.id,
          message: preset.label,
          fromActorId: params.actorId,
          fromHandle: me.memberHandle,
          fromInitials: me.initials,
          toHandle: targetHandle,
          toLabel,
          createdAt: now,
        };

        return {
          next: {
            ...current,
            encouragements: [item, ...current.encouragements].slice(0, MAX_ENCOURAGEMENTS),
          },
          result: { deleted: false, left: false, khatamEventId: null, oasisAwardEligible: false },
        };
      }

      case "khatam-new-round": {
        if (current.type !== "khatam" || !current.khatam) {
          throw new CircleStoreError("NOT_KHATAM", "Only Khatam circles support Juz rounds.", 400);
        }
        if (!isOwner) {
          throw new CircleStoreError("FORBIDDEN", "Only the circle owner can start a new Khatam round.", 403);
        }
        const nextNumber = current.khatam.rounds.length + 1;
        const nextRoundId = `round-${nextNumber}`;
        const updatedRounds = current.khatam.rounds.map((r) =>
          r.roundId === current.khatam!.activeRoundId && !r.completedAt
            ? { ...r, completedAt: now }
            : r,
        );
        return {
          next: {
            ...current,
            khatam: {
              activeRoundId: nextRoundId,
              rounds: [
                ...updatedRounds,
                {
                  roundId: nextRoundId,
                  roundNumber: nextNumber,
                  startedAt: now,
                  completedAt: null,
                  slices: createInitialKhatamSlices(),
                },
              ],
            },
          },
          result: { deleted: false, left: false, khatamEventId: null, oasisAwardEligible: false },
        };
      }

      case "khatam-claim":
      case "khatam-release":
      case "khatam-complete": {
        if (current.type !== "khatam" || !current.khatam) {
          throw new CircleStoreError("NOT_KHATAM", "Only Khatam circles have Juz assignments.", 400);
        }
        const juzNumber = Math.floor(Number(input.juzNumber));
        if (!Number.isFinite(juzNumber) || juzNumber < 1 || juzNumber > 30) {
          throw new CircleStoreError("INVALID_JUZ", "Juz number must be between 1 and 30.", 400);
        }
        const targetRoundId = input.roundId || current.khatam.activeRoundId;
        const roundIndex = current.khatam.rounds.findIndex((r) => r.roundId === targetRoundId);
        if (roundIndex < 0) {
          throw new CircleStoreError("ROUND_NOT_FOUND", "Khatam round not found.", 404);
        }
        const round = current.khatam.rounds[roundIndex]!;
        const sliceIndex = round.slices.findIndex((s) => s.juz === juzNumber);
        const slice = round.slices[sliceIndex]!;

        let oasisAwardEligible = false;
        let khatamEventId: string | null = null;
        let updatedSlice = slice;

        if (input.action === "khatam-claim") {
          if (slice.status === "completed") {
            throw new CircleStoreError(
              "JUZ_ALREADY_COMPLETED",
              `Juz ${juzNumber} is already completed in this round.`,
              409,
            );
          }
          if (slice.status === "claimed" && slice.holderActorId !== params.actorId) {
            throw new CircleStoreError(
              "JUZ_ALREADY_CLAIMED",
              `Juz ${juzNumber} is currently claimed by ${slice.holderName ?? "another member"}.`,
              409,
            );
          }
          updatedSlice = {
            ...slice,
            status: "claimed",
            holderActorId: params.actorId,
            holderHandle: me.memberHandle,
            holderName: me.displayName,
            holderInitials: me.initials,
            updatedAt: now,
          };
        } else if (input.action === "khatam-release") {
          if (slice.status === "available") {
            return {
              next: current,
              result: { deleted: false, left: false, khatamEventId: null, oasisAwardEligible: false },
            };
          }
          if (slice.status === "completed") {
            throw new CircleStoreError(
              "JUZ_ALREADY_COMPLETED",
              `Completed Juz ${juzNumber} cannot be released in the same round.`,
              409,
            );
          }
          if (slice.holderActorId !== params.actorId && !isOwner) {
            throw new CircleStoreError(
              "FORBIDDEN",
              "You can only release a Juz that you claimed (or that you manage as owner).",
              403,
            );
          }
          updatedSlice = {
            ...slice,
            status: "available",
            holderActorId: null,
            holderHandle: null,
            holderName: null,
            holderInitials: null,
            updatedAt: now,
          };
        } else {
          // khatam-complete
          if (slice.status === "completed") {
            throw new CircleStoreError(
              "JUZ_ALREADY_COMPLETED",
              `Juz ${juzNumber} is already marked completed.`,
              409,
            );
          }
          if (slice.status === "claimed" && slice.holderActorId !== params.actorId) {
            throw new CircleStoreError(
              "JUZ_CLAIMED_BY_OTHER",
              `Juz ${juzNumber} is assigned to ${slice.holderName ?? "another member"}.`,
              409,
            );
          }
          updatedSlice = {
            ...slice,
            status: "completed",
            holderActorId: params.actorId,
            holderHandle: me.memberHandle,
            holderName: me.displayName,
            holderInitials: me.initials,
            updatedAt: now,
            completedAt: now,
          };
          oasisAwardEligible = true;
          khatamEventId = `khatam:${current.id}:${round.roundId}:${params.actorId}:juz-${juzNumber}`;
        }

        const nextSlices = round.slices.map((s) => (s.juz === juzNumber ? updatedSlice : s));
        const allDone = nextSlices.every((s) => s.status === "completed");
        const nextRounds = current.khatam.rounds.map((r, idx) =>
          idx === roundIndex
            ? {
                ...r,
                slices: nextSlices,
                completedAt: allDone ? now : r.completedAt,
              }
            : r,
        );

        return {
          next: {
            ...current,
            khatam: {
              ...current.khatam,
              rounds: nextRounds,
            },
          },
          result: {
            deleted: false,
            left: false,
            khatamEventId,
            oasisAwardEligible,
          },
        };
      }
    }
  });

  return {
    circle: circle ? toAuthorizedCircleView(circle, params.actorId) : null,
    deleted: result.deleted,
    left: result.left,
    khatamEventId: result.khatamEventId,
    oasisAwardEligible: result.oasisAwardEligible,
    persistence,
  };
}

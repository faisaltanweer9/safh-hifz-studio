import crypto from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import { createClient, type RedisClientType } from "redis";

import { getConfig } from "@/lib/env";
import { decodeJwt } from "@/lib/oauth";
import { getSession, type SessionContext } from "@/lib/session";
import { createSignedSessionId, parseSignedSessionId } from "@/lib/session/store";

export const CIRCLE_GUEST_COOKIE = "safh.gid";
const GUEST_COOKIE_TTL_SECONDS = 60 * 60 * 24 * 90;

export interface ResolvedCircleActor {
  actorId: string;
  isGuest: boolean;
  defaultDisplayName: string;
  sessionContext: SessionContext;
  newlyMintedGuestCookieValue: string | null;
}

const deriveHash = (raw: string): string =>
  crypto.createHash("sha256").update(raw).digest("hex").slice(0, 24);

export function createMemberHandle(circleId: string, actorId: string): string {
  return `m_${crypto
    .createHash("sha256")
    .update(`${circleId}:${actorId}`)
    .digest("hex")
    .slice(0, 12)}`;
}

export function sanitizeCircleText(value: unknown, maxLength: number, fallback = ""): string {
  if (typeof value !== "string") {
    return fallback;
  }
  const stripped = value
    .replace(/[\u0000-\u001F\u007F<>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
  return stripped || fallback;
}

export function buildInitials(name: string): string {
  const parts = sanitizeCircleText(name, 32, "M").split(" ").filter(Boolean);
  if (parts.length === 0) return "M";
  if (parts.length === 1) {
    return parts[0]!.slice(0, 2).toUpperCase();
  }
  return `${parts[0]!.charAt(0)}${parts[parts.length - 1]!.charAt(0)}`.toUpperCase();
}

export function generatePrivateInviteCode(): string {
  // Unambiguous uppercase alphanumeric 10-character code (50+ bits of entropy)
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const bytes = crypto.randomBytes(10);
  let out = "";
  for (let i = 0; i < 10; i += 1) {
    out += alphabet[bytes[i]! % alphabet.length];
  }
  return out;
}

export function normalizeInviteCodeInput(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 24);
}

export function getClientIpAddress(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

function extractQuranIdIdentity(
  userSession: Record<string, unknown> | null | undefined,
): { sub: string; displayName: string } | null {
  if (!userSession || typeof userSession !== "object") {
    return null;
  }
  const idToken =
    typeof userSession.idToken === "string"
      ? userSession.idToken
      : typeof userSession.id_token === "string"
        ? userSession.id_token
        : null;
  const claims = decodeJwt(idToken);
  const rawSub =
    (typeof userSession.sub === "string" && userSession.sub) ||
    (typeof claims?.sub === "string" && claims.sub) ||
    (typeof claims?.email === "string" && claims.email) ||
    null;

  if (!rawSub) {
    return null;
  }

  const displayName =
    (typeof claims?.name === "string" && sanitizeCircleText(claims.name, 32)) ||
    (typeof claims?.given_name === "string" && sanitizeCircleText(claims.given_name, 32)) ||
    (typeof claims?.email === "string" &&
      sanitizeCircleText(claims.email.split("@")[0], 32)) ||
    "Quran ID Learner";

  return {
    sub: rawSub,
    displayName,
  };
}

export async function resolveCircleActor(
  request: NextRequest,
  options?: { mintGuestCookieIfMissing?: boolean },
): Promise<ResolvedCircleActor> {
  const config = getConfig();
  const sessionContext = await getSession(request);
  const qfIdentity = extractQuranIdIdentity(sessionContext.session.userSession);

  if (qfIdentity) {
    return {
      actorId: `qf:${deriveHash(qfIdentity.sub)}`,
      isGuest: false,
      defaultDisplayName: qfIdentity.displayName,
      sessionContext,
      newlyMintedGuestCookieValue: null,
    };
  }

  const existingSignedGuest = request.cookies.get(CIRCLE_GUEST_COOKIE)?.value;
  const parsedGuestId = parseSignedSessionId(
    existingSignedGuest,
    config.sessionSecret,
  );

  if (parsedGuestId && /^guest_[a-f0-9-]{8,64}$/i.test(parsedGuestId)) {
    return {
      actorId: `guest:${parsedGuestId}`,
      isGuest: true,
      defaultDisplayName: "Guest Learner",
      sessionContext,
      newlyMintedGuestCookieValue: null,
    };
  }

  const freshGuestToken = `guest_${crypto.randomUUID()}`;
  const signedValue =
    options?.mintGuestCookieIfMissing === false
      ? null
      : createSignedSessionId(freshGuestToken, config.sessionSecret);

  return {
    actorId: `guest:${freshGuestToken}`,
    isGuest: true,
    defaultDisplayName: "Guest Learner",
    sessionContext,
    newlyMintedGuestCookieValue: signedValue,
  };
}

export function attachActorCookie(
  response: NextResponse,
  actor: ResolvedCircleActor,
): NextResponse {
  if (!actor.newlyMintedGuestCookieValue) {
    return response;
  }
  const config = getConfig();
  response.cookies.set(CIRCLE_GUEST_COOKIE, actor.newlyMintedGuestCookieValue, {
    httpOnly: true,
    sameSite: "lax",
    secure: config.isProduction,
    path: "/",
    maxAge: GUEST_COOKIE_TTL_SECONDS,
  });
  return response;
}

// ---------------------------------------------------------------------------
// Rate limiting (Redis-backed when REDIS_URL present, bounded memory locally)
// ---------------------------------------------------------------------------

interface RateBucket {
  count: number;
  resetAt: number;
}

const globalForRateLimit = globalThis as typeof globalThis & {
  __safhCircleRateBuckets?: Map<string, RateBucket>;
  __safhCircleRateRedis?: RedisClientType;
};

const memoryBuckets =
  globalForRateLimit.__safhCircleRateBuckets ??
  (globalForRateLimit.__safhCircleRateBuckets = new Map<string, RateBucket>());

let rateRedisConnecting: Promise<void> | null = null;

async function getRateLimitRedis(redisUrl: string): Promise<RedisClientType | null> {
  if (!redisUrl) return null;
  if (!globalForRateLimit.__safhCircleRateRedis) {
    const client = createClient({ url: redisUrl });
    client.on("error", (err) => {
      console.error("Circle rate limit Redis error", err);
    });
    globalForRateLimit.__safhCircleRateRedis = client as RedisClientType;
  }
  const client = globalForRateLimit.__safhCircleRateRedis;
  if (!client.isOpen) {
    rateRedisConnecting ??= client
      .connect()
      .then(() => undefined)
      .finally(() => {
        rateRedisConnecting = null;
      });
    await rateRedisConnecting;
  }
  return client;
}

export function resetCircleRateLimitsForTest(): void {
  memoryBuckets.clear();
}

export async function checkCircleRateLimit(params: {
  key: string;
  limit: number;
  windowSeconds: number;
}): Promise<{ allowed: boolean; remaining: number; retryAfterSeconds: number }> {
  const config = getConfig();

  if (config.redisUrl) {
    try {
      const client = await getRateLimitRedis(config.redisUrl);
      if (client) {
        const redisKey = `safh:v2:rl:${params.key}`;
        const count = await client.incr(redisKey);
        if (count === 1) {
          await client.expire(redisKey, params.windowSeconds);
        }
        const ttl = await client.ttl(redisKey);
        const retryAfter = ttl > 0 ? ttl : params.windowSeconds;
        return {
          allowed: count <= params.limit,
          remaining: Math.max(0, params.limit - count),
          retryAfterSeconds: retryAfter,
        };
      }
    } catch {
      // Fall through cleanly to process bucket if Redis rate limit call transiently errors
    }
  }

  const now = Date.now();
  const windowMs = params.windowSeconds * 1000;
  const existing = memoryBuckets.get(params.key);

  if (!existing || now > existing.resetAt) {
    memoryBuckets.set(params.key, {
      count: 1,
      resetAt: now + windowMs,
    });
    return {
      allowed: true,
      remaining: Math.max(0, params.limit - 1),
      retryAfterSeconds: params.windowSeconds,
    };
  }

  existing.count += 1;
  if (memoryBuckets.size > 5000) {
    for (const [bucketKey, bucket] of memoryBuckets.entries()) {
      if (now > bucket.resetAt) {
        memoryBuckets.delete(bucketKey);
      }
    }
  }

  const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
  return {
    allowed: existing.count <= params.limit,
    remaining: Math.max(0, params.limit - existing.count),
    retryAfterSeconds,
  };
}

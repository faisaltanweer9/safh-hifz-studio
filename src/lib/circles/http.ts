import { NextRequest, NextResponse } from "next/server";

import {
  attachActorCookie,
  checkCircleRateLimit,
  getClientIpAddress,
  type ResolvedCircleActor,
} from "@/lib/circles/identity";
import { CircleStoreError, getPersistenceAvailability } from "@/lib/circles/store";

export function circleJson(
  actor: ResolvedCircleActor,
  payload: Record<string, unknown>,
  status = 200,
): NextResponse {
  const response = NextResponse.json(payload, { status });
  return attachActorCookie(response, actor);
}

export function circleErrorResponse(
  actor: ResolvedCircleActor,
  error: unknown,
): NextResponse {
  const availability = getPersistenceAvailability();
  if (error instanceof CircleStoreError) {
    return circleJson(
      actor,
      {
        ok: false,
        code: error.code,
        message: error.message,
        persistence: availability.mode,
        persistenceAvailable: availability.available,
      },
      error.status,
    );
  }
  const message =
    error instanceof Error ? error.message : "Unable to process circle request.";
  return circleJson(
    actor,
    {
      ok: false,
      code: "INTERNAL_ERROR",
      message,
      persistence: availability.mode,
      persistenceAvailable: availability.available,
    },
    500,
  );
}

export async function enforceCircleRateLimit(
  request: NextRequest,
  actor: ResolvedCircleActor,
  bucketPrefix: string,
  limit: number,
  windowSeconds: number,
  scope: "ip" | "actor+ip" = "actor+ip",
): Promise<NextResponse | null> {
  const ip = getClientIpAddress(request);
  const key =
    scope === "ip"
      ? `${bucketPrefix}:${ip}`
      : `${bucketPrefix}:${actor.actorId}:${ip}`;
  const verdict = await checkCircleRateLimit({
    key,
    limit,
    windowSeconds,
  });
  if (verdict.allowed) {
    return null;
  }
  const res = circleJson(
    actor,
    {
      ok: false,
      code: "RATE_LIMITED",
      message: `Too many requests. Please wait ${verdict.retryAfterSeconds}s and try again.`,
      retryAfterSeconds: verdict.retryAfterSeconds,
    },
    429,
  );
  res.headers.set("Retry-After", String(verdict.retryAfterSeconds));
  return res;
}

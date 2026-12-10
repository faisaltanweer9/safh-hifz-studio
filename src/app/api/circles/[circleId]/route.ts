import { NextRequest } from "next/server";

import { circleErrorResponse, circleJson, enforceCircleRateLimit } from "@/lib/circles/http";
import { resolveCircleActor } from "@/lib/circles/identity";
import {
  type CircleMutationInput,
  CircleStoreError,
  getAuthorizedCircleForActor,
  mutateAuthorizedCircleForActor,
} from "@/lib/circles/store";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ circleId: string }> },
) {
  const actor = await resolveCircleActor(request);
  try {
    const { circleId } = await context.params;
    const result = await getAuthorizedCircleForActor(circleId, actor.actorId);
    return circleJson(actor, {
      ok: true,
      circle: result.circle,
      persistence: result.persistence,
      persistenceAvailable: true,
    });
  } catch (error) {
    return circleErrorResponse(actor, error);
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ circleId: string }> },
) {
  const actor = await resolveCircleActor(request);
  try {
    const { circleId } = await context.params;
    const body = (await request.json().catch(() => ({}))) as CircleMutationInput;

    if (!body || typeof body !== "object" || !("action" in body) || !body.action) {
      throw new CircleStoreError("INVALID_ACTION", "Circle action is required.", 400);
    }

    if (body.action === "send-encouragement") {
      const limited = await enforceCircleRateLimit(
        request,
        actor,
        `encourage:${circleId}`,
        8,
        60,
      );
      if (limited) return limited;
    }

    const result = await mutateAuthorizedCircleForActor({
      circleId,
      actorId: actor.actorId,
      input: body,
    });

    return circleJson(actor, {
      ok: true,
      circle: result.circle,
      deleted: result.deleted,
      left: result.left,
      khatamEventId: result.khatamEventId,
      oasisAwardEligible: result.oasisAwardEligible,
      persistence: result.persistence,
      persistenceAvailable: true,
    });
  } catch (error) {
    return circleErrorResponse(actor, error);
  }
}

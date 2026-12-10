import { NextRequest } from "next/server";

import { circleErrorResponse, circleJson, enforceCircleRateLimit } from "@/lib/circles/http";
import { resolveCircleActor } from "@/lib/circles/identity";
import { joinCircleWithInvite } from "@/lib/circles/store";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const actor = await resolveCircleActor(request);
  const rateLimited = await enforceCircleRateLimit(
    request,
    actor,
    "circle-join",
    15,
    60,
    "ip",
  );
  if (rateLimited) return rateLimited;

  try {
    const body = (await request.json().catch(() => ({}))) as {
      code?: string;
      displayName?: string;
      shareProgress?: boolean;
    };

    const result = await joinCircleWithInvite({
      code: body.code ?? "",
      actorId: actor.actorId,
      displayName: body.displayName?.trim() || actor.defaultDisplayName,
      shareProgress: Boolean(body.shareProgress),
    });

    return circleJson(actor, {
      ok: true,
      circle: result.circle,
      alreadyMember: result.alreadyMember,
      persistence: result.persistence,
      persistenceAvailable: true,
    });
  } catch (error) {
    return circleErrorResponse(actor, error);
  }
}

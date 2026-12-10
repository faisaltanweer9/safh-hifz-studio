import { NextRequest } from "next/server";

import { circleErrorResponse, circleJson, enforceCircleRateLimit } from "@/lib/circles/http";
import { resolveCircleActor } from "@/lib/circles/identity";
import { getInvitePreview } from "@/lib/circles/store";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ code: string }> },
) {
  const actor = await resolveCircleActor(request);
  const rateLimited = await enforceCircleRateLimit(
    request,
    actor,
    "invite-lookup",
    20,
    60,
    "ip",
  );
  if (rateLimited) return rateLimited;

  try {
    const { code } = await context.params;
    const result = await getInvitePreview(code, actor.actorId);
    return circleJson(actor, {
      ok: true,
      preview: result.preview,
      persistence: result.persistence,
      persistenceAvailable: true,
    });
  } catch (error) {
    return circleErrorResponse(actor, error);
  }
}

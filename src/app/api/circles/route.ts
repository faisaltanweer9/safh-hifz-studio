import { NextRequest } from "next/server";

import { circleErrorResponse, circleJson, enforceCircleRateLimit } from "@/lib/circles/http";
import { resolveCircleActor } from "@/lib/circles/identity";
import { createPrivateCircle, listActorCircles } from "@/lib/circles/store";
import type { CircleType, LearningObjective } from "@/lib/circles/types";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const actor = await resolveCircleActor(request);
  try {
    const result = await listActorCircles(actor.actorId);
    return circleJson(actor, {
      ok: true,
      circles: result.circles,
      persistence: result.persistence,
      persistenceAvailable: result.persistenceAvailable,
      actor: {
        isGuest: actor.isGuest,
        defaultDisplayName: actor.defaultDisplayName,
      },
    });
  } catch (error) {
    return circleErrorResponse(actor, error);
  }
}

export async function POST(request: NextRequest) {
  const actor = await resolveCircleActor(request);
  const rateLimited = await enforceCircleRateLimit(request, actor, "circle-create", 12, 600);
  if (rateLimited) return rateLimited;

  try {
    const body = (await request.json().catch(() => ({}))) as {
      name?: string;
      description?: string;
      type?: CircleType;
      goalLabel?: string;
      learningObjective?: LearningObjective;
      targetDate?: string | null;
      displayName?: string;
      maxMembers?: number;
      shareProgress?: boolean;
    };

    const created = await createPrivateCircle({
      actorId: actor.actorId,
      displayName: body.displayName?.trim() || actor.defaultDisplayName,
      name: body.name ?? "",
      description: body.description,
      type: body.type === "khatam" ? "khatam" : "learning",
      goalLabel: body.goalLabel,
      learningObjective: body.learningObjective,
      targetDate: body.targetDate ?? null,
      maxMembers: body.maxMembers,
      shareProgress: Boolean(body.shareProgress),
    });

    return circleJson(
      actor,
      {
        ok: true,
        circle: created.circle,
        persistence: created.persistence,
        persistenceAvailable: true,
      },
      201,
    );
  } catch (error) {
    return circleErrorResponse(actor, error);
  }
}

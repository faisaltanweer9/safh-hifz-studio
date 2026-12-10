import { NextRequest, NextResponse } from "next/server";

import { getOrCreateCircle, saveCircleState } from "@/lib/circles-store";
import { applyCircleSliceAction, normalizeCircleId } from "@/lib/hifz-engine";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ circleId: string }> },
) {
  const { circleId: rawCircleId } = await context.params;
  const circleId = normalizeCircleId(rawCircleId);
  const circleName = req.nextUrl.searchParams.get("name") || undefined;
  const { circle, persistence } = await getOrCreateCircle(circleId, circleName);

  return NextResponse.json({
    ok: true,
    circle,
    persistence,
  });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ circleId: string }> },
) {
  try {
    const { circleId: rawCircleId } = await context.params;
    const circleId = normalizeCircleId(rawCircleId);
    const body = (await req.json()) as {
      action?: "create-circle" | "claim" | "complete" | "release";
      circleName?: string;
      organizer?: string;
      juzNumber?: number;
      participantName?: string;
    };

    const { circle: current } = await getOrCreateCircle(
      circleId,
      body.circleName,
      body.organizer,
    );
    let updated = current;

    if (body.action === "create-circle") {
      updated = {
        ...updated,
        name: body.circleName?.trim() || updated.name,
        organizer: body.organizer?.trim() || updated.organizer,
      };
    } else if (
      (body.action === "claim" ||
        body.action === "complete" ||
        body.action === "release") &&
      typeof body.juzNumber === "number"
    ) {
      updated = applyCircleSliceAction(updated, {
        action: body.action,
        juzNumber: body.juzNumber,
        participantName: body.participantName,
      });
    }

    const persistence = await saveCircleState(updated);
    return NextResponse.json({
      ok: true,
      circle: updated,
      persistence,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to update circle",
      },
      { status: 400 },
    );
  }
}

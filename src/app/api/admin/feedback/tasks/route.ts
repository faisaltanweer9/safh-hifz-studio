import { NextRequest, NextResponse } from "next/server";

import { verifyAdminRequest, withNoIndexHeaders } from "@/lib/feedback/admin-auth";
import { FeedbackStoreError, saveObservedTaskRecord } from "@/lib/feedback/store";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const auth = await verifyAdminRequest(request);
  if (!auth.configured) {
    return withNoIndexHeaders(
      NextResponse.json(
        { ok: false, code: "ADMIN_NOT_CONFIGURED", message: "Administrator auth not configured." },
        { status: 503 },
      ),
    );
  }
  if (!auth.authorized) {
    return withNoIndexHeaders(
      NextResponse.json(
        { ok: false, code: "UNAUTHORIZED", message: "Administrator authentication required." },
        { status: 401 },
      ),
    );
  }

  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const record = await saveObservedTaskRecord({
      participantId: body.participantId,
      taskId: body.taskId,
      outcome: body.outcome,
      durationSec: body.durationSec,
      seqScore: body.seqScore,
      observedDifficulties: body.observedDifficulties,
      researcherNotes: body.researcherNotes,
      buildVersion: body.buildVersion,
      researchRound: body.researchRound,
    });
    return withNoIndexHeaders(NextResponse.json({ ok: true, record }, { status: 201 }));
  } catch (error) {
    if (error instanceof FeedbackStoreError) {
      return withNoIndexHeaders(
        NextResponse.json(
          { ok: false, code: error.code, message: error.message },
          { status: error.status },
        ),
      );
    }
    return withNoIndexHeaders(
      NextResponse.json(
        { ok: false, code: "INTERNAL_ERROR", message: "Unable to record observed task." },
        { status: 500 },
      ),
    );
  }
}

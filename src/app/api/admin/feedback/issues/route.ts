import { NextRequest, NextResponse } from "next/server";

import { verifyAdminRequest, withNoIndexHeaders } from "@/lib/feedback/admin-auth";
import { createOrUpdateResearchIssue, FeedbackStoreError } from "@/lib/feedback/store";

export const dynamic = "force-dynamic";

async function handleIssueMutation(request: NextRequest) {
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
    const issue = await createOrUpdateResearchIssue({
      issueId: body.issueId,
      title: body.title,
      featureArea: body.featureArea,
      severity: body.severity,
      status: body.status,
      buildVersion: body.buildVersion,
      researchRound: body.researchRound,
      incrementDuplicate: Boolean(body.incrementDuplicate),
      linkedResponseId: body.linkedResponseId,
      notes: body.notes,
    });
    return withNoIndexHeaders(
      NextResponse.json({ ok: true, issue }, { status: body.issueId ? 200 : 201 }),
    );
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
        { ok: false, code: "INTERNAL_ERROR", message: "Unable to save issue." },
        { status: 500 },
      ),
    );
  }
}

export async function POST(request: NextRequest) {
  return handleIssueMutation(request);
}

export async function PATCH(request: NextRequest) {
  return handleIssueMutation(request);
}

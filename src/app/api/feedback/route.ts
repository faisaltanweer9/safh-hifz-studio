import { NextRequest, NextResponse } from "next/server";

import { checkCircleRateLimit, getClientIpAddress } from "@/lib/circles/identity";
import { verifyAdminRequest, withNoIndexHeaders } from "@/lib/feedback/admin-auth";
import {
  createEphemeralIpDigest,
  FeedbackStoreError,
  formatResponsesCsv,
  listFeedbackSubmissions,
  saveFeedbackSubmission,
} from "@/lib/feedback/store";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";
const MAX_PAYLOAD_BYTES = 32 * 1024;

export async function POST(request: NextRequest) {
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_PAYLOAD_BYTES) {
    return NextResponse.json(
      { ok: false, code: "PAYLOAD_TOO_LARGE", message: "Submission exceeds maximum size limit." },
      { status: 413 },
    );
  }

  const rawIp = getClientIpAddress(request);
  const ipDigest = createEphemeralIpDigest(rawIp);
  const verdict = await checkCircleRateLimit({
    key: `fb-sub:${ipDigest}`,
    limit: 12,
    windowSeconds: 600,
  });
  if (!verdict.allowed) {
    const res = NextResponse.json(
      {
        ok: false,
        code: "RATE_LIMITED",
        message: `Too many submissions. Please wait ${verdict.retryAfterSeconds}s and try again.`,
      },
      { status: 429 },
    );
    res.headers.set("Retry-After", String(verdict.retryAfterSeconds));
    return res;
  }

  let rawText = "";
  try {
    rawText = await request.text();
  } catch {
    return NextResponse.json(
      { ok: false, code: "MALFORMED_BODY", message: "Unable to read request body." },
      { status: 400 },
    );
  }

  if (Buffer.byteLength(rawText, "utf8") > MAX_PAYLOAD_BYTES) {
    return NextResponse.json(
      { ok: false, code: "PAYLOAD_TOO_LARGE", message: "Submission exceeds maximum size limit." },
      { status: 413 },
    );
  }

  let body: Record<string, unknown>;
  try {
    const parsed = JSON.parse(rawText || "{}") as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Invalid object");
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { ok: false, code: "INVALID_JSON", message: "Malformed JSON submission." },
      { status: 400 },
    );
  }

  try {
    const sessionContext = await getSession(request);
    const { record, duplicate } = await saveFeedbackSubmission({
      idempotencyKey: body.idempotencyKey ?? request.headers.get("x-idempotency-key"),
      participantId: body.participantId,
      submissionKind: body.submissionKind,
      researchRound: body.researchRound,
      buildVersion: body.buildVersion,
      consentAccepted: body.consentAccepted,
      adultConfirmed: body.adultConfirmed,
      learnerType: body.learnerType,
      deviceCategory: body.deviceCategory,
      overallSatisfaction: body.overallSatisfaction,
      exploredFeatures: body.exploredFeatures,
      mostValuableFeature: body.mostValuableFeature,
      difficultyDescription: body.difficultyDescription,
      returnIntention: body.returnIntention,
      improvementSuggestion: body.improvementSuggestion,
      optionalBugReport: body.optionalBugReport,
      optionalContactPermission: body.optionalContactPermission,
      optionalContactDetails: body.optionalContactDetails,
      susResponses: body.susResponses,
      featureRatings: body.featureRatings,
      theme: body.theme,
      viewportWidth: body.viewportWidth,
      authMode: sessionContext.session.userSession ? "signed-in" : "guest",
    });

    // Strictly never echo contact details or computed SUS scores back in public responses
    return NextResponse.json(
      {
        ok: true,
        responseId: record.responseId,
        createdAt: record.createdAt,
        duplicate,
      },
      { status: duplicate ? 200 : 201 },
    );
  } catch (error) {
    if (error instanceof FeedbackStoreError) {
      return NextResponse.json(
        { ok: false, code: error.code, message: error.message },
        { status: error.status },
      );
    }
    return NextResponse.json(
      { ok: false, code: "INTERNAL_ERROR", message: "Unable to save feedback right now." },
      { status: 500 },
    );
  }
}

export async function GET(request: NextRequest) {
  const auth = await verifyAdminRequest(request);
  if (!auth.configured) {
    return withNoIndexHeaders(
      NextResponse.json(
        {
          ok: false,
          code: "ADMIN_NOT_CONFIGURED",
          message: "Administrator access requires FEEDBACK_ADMIN_SECRET or ADMIN_QURAN_IDS.",
        },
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
    const items = await listFeedbackSubmissions();
    const format = request.nextUrl.searchParams.get("format");
    if (format === "csv") {
      const csv = formatResponsesCsv(items, false);
      return withNoIndexHeaders(
        new NextResponse(csv, {
          status: 200,
          headers: {
            "content-type": "text/csv; charset=utf-8",
            "content-disposition": 'attachment; filename="safh-beta-responses.csv"',
          },
        }),
      );
    }
    const sanitized = items.map((r) => ({
      ...r,
      optionalContactDetails: null,
      hasContact: Boolean(r.optionalContactDetails),
    }));
    return withNoIndexHeaders(
      NextResponse.json({ ok: true, count: sanitized.length, items: sanitized }),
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
        { ok: false, code: "INTERNAL_ERROR", message: "Unable to read feedback store." },
        { status: 500 },
      ),
    );
  }
}

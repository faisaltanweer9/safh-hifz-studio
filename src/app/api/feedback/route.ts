import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

import { checkCircleRateLimit, getClientIpAddress } from "@/lib/circles/identity";
import {
  FeedbackStoreError,
  formatFeedbackAsCsv,
  listFeedbackSubmissions,
  saveFeedbackSubmission,
} from "@/lib/feedback/store";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

function verifyAdminSecret(request: NextRequest): { configured: boolean; authorized: boolean } {
  const expected = process.env.FEEDBACK_ADMIN_SECRET?.trim() ?? "";
  if (!expected) {
    return { configured: false, authorized: false };
  }
  const authHeader = request.headers.get("authorization") ?? "";
  const bearerToken = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const headerToken = request.headers.get("x-feedback-admin-key")?.trim() ?? "";
  const supplied = bearerToken || headerToken;
  if (!supplied) {
    return { configured: true, authorized: false };
  }
  const a = Buffer.from(crypto.createHash("sha256").update(supplied).digest());
  const b = Buffer.from(crypto.createHash("sha256").update(expected).digest());
  return {
    configured: true,
    authorized: crypto.timingSafeEqual(a, b),
  };
}

export async function POST(request: NextRequest) {
  const ip = getClientIpAddress(request);
  const verdict = await checkCircleRateLimit({
    key: `feedback-submit:${ip}`,
    limit: 5,
    windowSeconds: 600,
  });
  if (!verdict.allowed) {
    const res = NextResponse.json(
      {
        ok: false,
        code: "RATE_LIMITED",
        message: `Too many feedback submissions. Please wait ${verdict.retryAfterSeconds}s and try again.`,
      },
      { status: 429 },
    );
    res.headers.set("Retry-After", String(verdict.retryAfterSeconds));
    return res;
  }

  try {
    const sessionContext = await getSession(request);
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const saved = await saveFeedbackSubmission({
      overallRating: body.overallRating,
      valuableArea: body.valuableArea,
      category: body.category,
      comment: body.comment,
      returnIntention: body.returnIntention,
      optionalContact: body.optionalContact,
      theme: body.theme,
      viewportWidth: body.viewportWidth,
      authMode: sessionContext.session.userSession ? "signed-in" : "guest",
    });

    return NextResponse.json(
      {
        ok: true,
        id: saved.id,
        createdAt: saved.createdAt,
      },
      { status: 201 },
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
  const auth = verifyAdminSecret(request);
  if (!auth.configured) {
    return NextResponse.json(
      {
        ok: false,
        code: "ADMIN_NOT_CONFIGURED",
        message: "Feedback export requires FEEDBACK_ADMIN_SECRET in environment variables.",
      },
      { status: 503 },
    );
  }
  if (!auth.authorized) {
    return NextResponse.json(
      {
        ok: false,
        code: "UNAUTHORIZED",
        message: "Valid feedback admin key required.",
      },
      { status: 401 },
    );
  }

  try {
    const items = await listFeedbackSubmissions();
    const format = request.nextUrl.searchParams.get("format");
    if (format === "csv") {
      const csv = formatFeedbackAsCsv(items);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "content-type": "text/csv; charset=utf-8",
          "content-disposition": 'attachment; filename="safh-beta-feedback.csv"',
          "cache-control": "no-store",
        },
      });
    }
    return NextResponse.json(
      { ok: true, count: items.length, items },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof FeedbackStoreError) {
      return NextResponse.json(
        { ok: false, code: error.code, message: error.message },
        { status: error.status },
      );
    }
    return NextResponse.json(
      { ok: false, code: "INTERNAL_ERROR", message: "Unable to read feedback store." },
      { status: 500 },
    );
  }
}

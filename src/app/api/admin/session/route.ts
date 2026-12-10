import { NextRequest, NextResponse } from "next/server";

import { checkCircleRateLimit, getClientIpAddress } from "@/lib/circles/identity";
import {
  clearAdminSessionCookie,
  getAdminSecret,
  setAdminSessionCookie,
  timingSafeSecretCompare,
  verifyAdminRequest,
  withNoIndexHeaders,
} from "@/lib/feedback/admin-auth";
import { createEphemeralIpDigest } from "@/lib/feedback/store";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await verifyAdminRequest(request);
  return withNoIndexHeaders(
    NextResponse.json({
      ok: true,
      configured: auth.configured,
      authenticated: auth.authorized,
      method: auth.method,
    }),
  );
}

export async function POST(request: NextRequest) {
  const expected = getAdminSecret();
  if (!expected) {
    return withNoIndexHeaders(
      NextResponse.json(
        {
          ok: false,
          code: "ADMIN_NOT_CONFIGURED",
          message: "FEEDBACK_ADMIN_SECRET is not configured on the server.",
        },
        { status: 503 },
      ),
    );
  }

  const ipDigest = createEphemeralIpDigest(getClientIpAddress(request));
  const verdict = await checkCircleRateLimit({
    key: `adm-login:${ipDigest}`,
    limit: 10,
    windowSeconds: 900,
  });
  if (!verdict.allowed) {
    const res = NextResponse.json(
      {
        ok: false,
        code: "RATE_LIMITED",
        message: `Too many sign-in attempts. Wait ${verdict.retryAfterSeconds}s.`,
      },
      { status: 429 },
    );
    res.headers.set("Retry-After", String(verdict.retryAfterSeconds));
    return withNoIndexHeaders(res);
  }

  const body = (await request.json().catch(() => ({}))) as { passphrase?: string };
  const supplied = typeof body.passphrase === "string" ? body.passphrase.trim() : "";

  if (!timingSafeSecretCompare(supplied, expected)) {
    return withNoIndexHeaders(
      NextResponse.json(
        { ok: false, code: "UNAUTHORIZED", message: "Invalid administrator passphrase." },
        { status: 401 },
      ),
    );
  }

  const res = NextResponse.json({ ok: true, authenticated: true });
  setAdminSessionCookie(res);
  return withNoIndexHeaders(res);
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true, authenticated: false });
  clearAdminSessionCookie(res);
  return withNoIndexHeaders(res);
}

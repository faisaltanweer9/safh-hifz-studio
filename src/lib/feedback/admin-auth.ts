import crypto from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";

import { getConfig } from "@/lib/env";
import { decodeJwt } from "@/lib/oauth";
import { getSession } from "@/lib/session";
import { createSignedSessionId, parseSignedSessionId } from "@/lib/session/store";

export const ADMIN_SESSION_COOKIE = "safh.admin";
const ADMIN_COOKIE_TTL_SECONDS = 60 * 60 * 8; // 8 hours

export interface AdminAuthResult {
  configured: boolean;
  authorized: boolean;
  method: "cookie" | "header" | "quran-id-allowlist" | null;
}

export function timingSafeSecretCompare(supplied: string, expected: string): boolean {
  if (!supplied || !expected) return false;
  const a = crypto.createHash("sha256").update(supplied).digest();
  const b = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

export function getAdminSecret(): string {
  return process.env.FEEDBACK_ADMIN_SECRET?.trim() ?? "";
}

function getAllowedAdminQuranIds(): Set<string> {
  const raw = process.env.ADMIN_QURAN_IDS?.trim() ?? "";
  if (!raw) return new Set();
  return new Set(
    raw
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  );
}

export async function verifyAdminRequest(request: NextRequest): Promise<AdminAuthResult> {
  const config = getConfig();
  const expectedSecret = getAdminSecret();
  const allowlist = getAllowedAdminQuranIds();

  if (!expectedSecret && allowlist.size === 0) {
    return { configured: false, authorized: false, method: null };
  }

  // 1. Check signed httpOnly admin session cookie (derived strictly from secret digest)
  if (expectedSecret) {
    const cookieVal = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
    const parsed = parseSignedSessionId(cookieVal, config.sessionSecret);
    if (parsed) {
      const [prefix, digest, expStr] = parsed.split(":");
      const expMs = Number(expStr);
      const expectedDigest = crypto
        .createHash("sha256")
        .update(expectedSecret)
        .digest("hex")
        .slice(0, 16);
      if (
        prefix === "adm" &&
        digest === expectedDigest &&
        Number.isFinite(expMs) &&
        expMs > Date.now()
      ) {
        return { configured: true, authorized: true, method: "cookie" };
      }
    }

    // 2. Check Authorization Bearer or x-feedback-admin-key header
    const authHeader = request.headers.get("authorization") ?? "";
    const bearerToken = authHeader.toLowerCase().startsWith("bearer ")
      ? authHeader.slice(7).trim()
      : "";
    const headerToken = request.headers.get("x-feedback-admin-key")?.trim() ?? "";
    const supplied = bearerToken || headerToken;
    if (supplied && timingSafeSecretCompare(supplied, expectedSecret)) {
      return { configured: true, authorized: true, method: "header" };
    }
  }

  // 3. Optional Quran ID signed-in user allowlist (ADMIN_QURAN_IDS env var)
  if (allowlist.size > 0) {
    const sessionCtx = await getSession(request);
    const userSession = sessionCtx.session.userSession;
    if (userSession && typeof userSession === "object") {
      const idToken =
        typeof userSession.idToken === "string"
          ? userSession.idToken
          : typeof userSession.id_token === "string"
            ? userSession.id_token
            : null;
      const claims = decodeJwt(idToken);
      const candidates = [
        typeof claims?.sub === "string" ? claims.sub : "",
        typeof claims?.email === "string" ? claims.email : "",
      ]
        .map((c) => c.trim().toLowerCase())
        .filter(Boolean);

      if (candidates.some((c) => allowlist.has(c))) {
        return { configured: true, authorized: true, method: "quran-id-allowlist" };
      }
    }
  }

  return { configured: true, authorized: false, method: null };
}

export function setAdminSessionCookie(response: NextResponse): NextResponse {
  const config = getConfig();
  const expectedSecret = getAdminSecret();
  const digest = crypto
    .createHash("sha256")
    .update(expectedSecret)
    .digest("hex")
    .slice(0, 16);
  const expMs = Date.now() + ADMIN_COOKIE_TTL_SECONDS * 1000;
  const payload = `adm:${digest}:${expMs}`;
  const signed = createSignedSessionId(payload, config.sessionSecret);

  response.cookies.set(ADMIN_SESSION_COOKIE, signed, {
    httpOnly: true,
    sameSite: "strict",
    secure: config.isProduction,
    path: "/",
    maxAge: ADMIN_COOKIE_TTL_SECONDS,
  });
  return response;
}

export function clearAdminSessionCookie(response: NextResponse): NextResponse {
  response.cookies.delete(ADMIN_SESSION_COOKIE);
  return response;
}

export function withNoIndexHeaders(response: NextResponse): NextResponse {
  response.headers.set("x-robots-tag", "noindex, nofollow");
  response.headers.set("cache-control", "no-store");
  return response;
}

import { NextRequest } from "next/server";

import { getGrantedScopes, runUserAction } from "@/lib/data";
import { withSessionJson } from "@/lib/route-helpers";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const sessionContext = await getSession(request);
  if (!sessionContext.session.userSession) {
    return withSessionJson(sessionContext, {
      ok: false,
      skipped: true,
      message: "Guest session — sign in with Quran ID to log reading sessions.",
    });
  }

  const scopes = getGrantedScopes(sessionContext.session);
  const canLogSession =
    scopes.includes("reading_session") || scopes.includes("streak");

  if (!canLogSession) {
    return withSessionJson(sessionContext, {
      ok: false,
      skipped: true,
      message: "Reading session scope not enabled in Quran Console.",
    });
  }

  const body = (await request.json().catch(() => ({}))) as {
    chapterNumber?: number;
    verseNumber?: number;
  };
  const chapterNumber = Math.max(1, Math.min(114, Number(body.chapterNumber) || 1));
  const verseNumber = Math.max(1, Number(body.verseNumber) || 1);

  const result = await runUserAction(sessionContext.session, (serverClient) => {
    const createFn = serverClient.auth.v1.readingSessions?.create;
    if (!createFn) {
      return Promise.resolve({ skipped: true });
    }
    return createFn({
      chapterNumber,
      verseNumber,
    });
  });

  if (result.error || result.sessionExpired) {
    return withSessionJson(sessionContext, {
      ok: false,
      skipped: true,
      message: result.error ?? "Reading session sync unavailable for this token.",
    });
  }

  return withSessionJson(sessionContext, {
    ok: true,
    data: result.data,
    message: `Logged Quran Foundation reading session (${chapterNumber}:${verseNumber}).`,
  });
}

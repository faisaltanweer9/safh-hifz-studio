import { NextRequest } from "next/server";

import { getGrantedScopes, runUserAction } from "@/lib/data";
import { withSessionJson } from "@/lib/route-helpers";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const sessionContext = await getSession(request);
  if (!sessionContext.session.userSession) {
    return withSessionJson(
      sessionContext,
      {
        error: "Sign in with Quran ID to read your Quran Foundation sync state.",
        signedIn: false,
      },
      401,
    );
  }

  const scopes = getGrantedScopes(sessionContext.session);
  const result = await runUserAction(sessionContext.session, async (serverClient) => {
    const [syncMeta, streakData, roomsData] = await Promise.allSettled([
      scopes.includes("sync") && serverClient.auth.v1.sync?.getMutations
        ? serverClient.auth.v1.sync.getMutations({
            mutationsSince: 0,
            metadataOnly: true,
          })
        : Promise.resolve(null),
      scopes.includes("streak") &&
      serverClient.auth.v1.raw?.getV1StreaksCurrentStreakDays
        ? serverClient.auth.v1.raw.getV1StreaksCurrentStreakDays()
        : Promise.resolve(null),
      scopes.includes("room") &&
      serverClient.quranReflect.v1.raw?.usersControllerRooms
        ? serverClient.quranReflect.v1.raw.usersControllerRooms()
        : Promise.resolve(null),
    ]);

    return {
      sync: syncMeta.status === "fulfilled" ? syncMeta.value : null,
      streak: streakData.status === "fulfilled" ? streakData.value : null,
      reflectRooms: roomsData.status === "fulfilled" ? roomsData.value : null,
    };
  });

  return withSessionJson(sessionContext, {
    ok: !result.error,
    error: result.error,
    data: result.data,
  });
}

export async function POST(request: NextRequest) {
  const sessionContext = await getSession(request);
  if (!sessionContext.session.userSession) {
    return withSessionJson(
      sessionContext,
      { error: "Sign in with Quran ID to sync Hifz milestones." },
      401,
    );
  }

  const body = (await request.json().catch(() => ({}))) as {
    chapterId?: number;
    seconds?: number;
    masteredCount?: number;
    drops?: number;
    streakDays?: number;
  };

  const scopes = getGrantedScopes(sessionContext.session);
  const chapterId = Math.max(1, Math.min(114, Math.floor(Number(body.chapterId ?? 67))));
  const seconds = Math.max(15, Math.min(3600, Math.floor(Number(body.seconds ?? 60))));

  const result = await runUserAction(sessionContext.session, async (serverClient) => {
    const syncRes =
      scopes.includes("sync") && serverClient.auth.v1.sync?.getMutations
        ? await serverClient.auth.v1.sync
            .getMutations({ mutationsSince: 0, metadataOnly: true })
            .catch(() => null)
        : null;

    const activityRes =
      (scopes.includes("streak") || scopes.includes("user")) &&
      serverClient.auth.v1.raw?.postV1ActivityDays
        ? await serverClient.auth.v1.raw
            .postV1ActivityDays({
              body: {
                date: new Date().toISOString().slice(0, 10),
                seconds,
                ranges: [`${chapterId}:1`],
              },
            })
            .catch(() => null)
        : null;

    const sessionRes =
      serverClient.auth.v1.readingSessions?.create
        ? await serverClient.auth.v1.readingSessions
            .create({
              chapterNumber: chapterId,
              verseNumber: 1,
            })
            .catch(() => null)
        : null;

    return {
      sync: syncRes,
      activityDayLogged: Boolean(activityRes),
      readingSessionLogged: Boolean(sessionRes),
      syncedSummary: {
        masteredCount: Number(body.masteredCount ?? 0),
        drops: Number(body.drops ?? 0),
        streakDays: Number(body.streakDays ?? 0),
      },
    };
  });

  return withSessionJson(sessionContext, {
    ok: !result.error,
    error: result.error,
    data: result.data,
  });
}

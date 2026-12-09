import { NextRequest } from "next/server";

import { parseVerseKey } from "@/lib/data";
import { loadVerseTafsir } from "@/lib/hifz-data";
import { withSessionJson } from "@/lib/route-helpers";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: { verseKey: string } },
) {
  const sessionContext = await getSession(request);
  const decodedKey = decodeURIComponent(context.params.verseKey);
  const verseKey = parseVerseKey(decodedKey);

  if (!verseKey) {
    return withSessionJson(
      sessionContext,
      { message: "Verse key must be in chapter:verse format (e.g. 67:1).", ok: false },
      400,
    );
  }

  const payload = await loadVerseTafsir(sessionContext.session, verseKey);
  return withSessionJson(sessionContext, payload);
}

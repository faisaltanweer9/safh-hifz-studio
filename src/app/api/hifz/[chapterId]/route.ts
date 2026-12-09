import { NextRequest } from "next/server";

import { parsePositiveInteger } from "@/lib/data";
import { loadHifzChapterData } from "@/lib/hifz-data";
import { withSessionJson } from "@/lib/route-helpers";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: { chapterId: string } },
) {
  const sessionContext = await getSession(request);
  const chapterId = parsePositiveInteger(context.params.chapterId);

  if (!chapterId || chapterId > 114) {
    return withSessionJson(
      sessionContext,
      { message: "Chapter id must be between 1 and 114.", ok: false },
      400,
    );
  }

  const reciter = request.nextUrl.searchParams.get("reciter") ?? "7";
  const payload = await loadHifzChapterData(sessionContext.session, chapterId, reciter);
  return withSessionJson(sessionContext, payload);
}

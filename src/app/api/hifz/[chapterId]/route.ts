import { NextRequest } from "next/server";

import { parsePositiveInteger } from "@/lib/data";
import { loadHifzChapterData } from "@/lib/hifz-data";
import { withSessionJson } from "@/lib/route-helpers";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ chapterId: string }> },
) {
  const { chapterId: rawChapterId } = await context.params;
  const sessionContext = await getSession(request);
  const chapterId = parsePositiveInteger(rawChapterId);

  if (!chapterId || chapterId > 114) {
    return withSessionJson(
      sessionContext,
      { message: "Chapter id must be between 1 and 114.", ok: false },
      400,
    );
  }

  const reciter = request.nextUrl.searchParams.get("reciter") ?? "7";
  const translation = Number.parseInt(
    request.nextUrl.searchParams.get("translation") ?? "20",
    10,
  );
  const payload = await loadHifzChapterData(
    sessionContext.session,
    chapterId,
    reciter,
    Number.isFinite(translation) ? translation : 20,
  );
  return withSessionJson(sessionContext, payload);
}

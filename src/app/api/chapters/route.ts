import { NextRequest } from "next/server";

import { loadChaptersDirectory } from "@/lib/hifz-data";
import { withSessionJson } from "@/lib/route-helpers";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const sessionContext = await getSession(request);
  const payload = await loadChaptersDirectory(sessionContext.session);
  return withSessionJson(sessionContext, payload);
}

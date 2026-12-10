import { NextRequest, NextResponse } from "next/server";

import { verifyAdminRequest, withNoIndexHeaders } from "@/lib/feedback/admin-auth";
import { computeResearchAggregate } from "@/lib/feedback/analytics";
import {
  deleteFeedbackByFilter,
  FeedbackStoreError,
  formatIssuesCsv,
  formatObservedTasksCsv,
  formatResponsesCsv,
  formatSusCsv,
  getFeedbackPersistenceAvailability,
  listFeedbackSubmissions,
  listObservedTaskRecords,
  listResearchIssues,
} from "@/lib/feedback/store";

export const dynamic = "force-dynamic";

function authGuardResponse(auth: { configured: boolean; authorized: boolean }) {
  if (!auth.configured) {
    return withNoIndexHeaders(
      NextResponse.json(
        {
          ok: false,
          code: "ADMIN_NOT_CONFIGURED",
          message:
            "Administrator access requires FEEDBACK_ADMIN_SECRET or ADMIN_QURAN_IDS in server environment variables.",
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
  return null;
}

export async function GET(request: NextRequest) {
  const auth = await verifyAdminRequest(request);
  const denied = authGuardResponse(auth);
  if (denied) return denied;

  const persistence = getFeedbackPersistenceAvailability();
  if (!persistence.available) {
    return withNoIndexHeaders(
      NextResponse.json(
        {
          ok: false,
          code: "PERSISTENCE_UNAVAILABLE",
          persistence: persistence.mode,
          message: "Shared Redis persistence is required in production for feedback analytics.",
        },
        { status: 503 },
      ),
    );
  }

  try {
    const params = request.nextUrl.searchParams;
    const filterRound = params.get("round")?.trim() || undefined;
    const filterBuild = params.get("build")?.trim() || undefined;
    const exportType = params.get("export")?.trim();
    const includeContacts = params.get("includeContacts") === "1";

    const [responsesAll, tasksAll, issuesAll] = await Promise.all([
      listFeedbackSubmissions(),
      listObservedTaskRecords(),
      listResearchIssues(),
    ]);

    const matchFilter = (item: { researchRound: string; buildVersion: string }) => {
      if (filterRound && item.researchRound !== filterRound) return false;
      if (filterBuild && item.buildVersion !== filterBuild) return false;
      return true;
    };

    const filteredResponses = responsesAll.filter(matchFilter);
    const filteredTasks = tasksAll.filter(matchFilter);
    const filteredIssues = issuesAll.filter(matchFilter);

    if (exportType === "responses") {
      return withNoIndexHeaders(
        new NextResponse(formatResponsesCsv(filteredResponses, includeContacts), {
          status: 200,
          headers: {
            "content-type": "text/csv; charset=utf-8",
            "content-disposition": 'attachment; filename="safh-feedback-responses.csv"',
          },
        }),
      );
    }
    if (exportType === "sus") {
      return withNoIndexHeaders(
        new NextResponse(formatSusCsv(filteredResponses), {
          status: 200,
          headers: {
            "content-type": "text/csv; charset=utf-8",
            "content-disposition": 'attachment; filename="safh-sus-scores.csv"',
          },
        }),
      );
    }
    if (exportType === "tasks") {
      return withNoIndexHeaders(
        new NextResponse(formatObservedTasksCsv(filteredTasks), {
          status: 200,
          headers: {
            "content-type": "text/csv; charset=utf-8",
            "content-disposition": 'attachment; filename="safh-observed-tasks.csv"',
          },
        }),
      );
    }
    if (exportType === "issues") {
      return withNoIndexHeaders(
        new NextResponse(formatIssuesCsv(filteredIssues), {
          status: 200,
          headers: {
            "content-type": "text/csv; charset=utf-8",
            "content-disposition": 'attachment; filename="safh-research-issues.csv"',
          },
        }),
      );
    }

    const aggregate = computeResearchAggregate({
      responses: responsesAll,
      tasks: tasksAll,
      issues: issuesAll,
      filterRound,
      filterBuild,
    });

    // Exclude raw contact details from default dashboard response payload
    const sanitizedResponses = filteredResponses.map((r) => ({
      ...r,
      hasContact: Boolean(r.optionalContactPermission && r.optionalContactDetails),
      optionalContactDetails: null,
    }));

    return withNoIndexHeaders(
      NextResponse.json({
        ok: true,
        persistence: persistence.mode,
        aggregate,
        responses: sanitizedResponses,
        tasks: filteredTasks,
        issues: filteredIssues,
      }),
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
        { ok: false, code: "INTERNAL_ERROR", message: "Unable to load research data." },
        { status: 500 },
      ),
    );
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await verifyAdminRequest(request);
  const denied = authGuardResponse(auth);
  if (denied) return denied;

  try {
    const params = request.nextUrl.searchParams;
    const responseId = params.get("responseId") ?? undefined;
    const participantId = params.get("participantId") ?? undefined;
    const deletedCount = await deleteFeedbackByFilter({ responseId, participantId });
    return withNoIndexHeaders(NextResponse.json({ ok: true, deletedCount }));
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
        { ok: false, code: "INTERNAL_ERROR", message: "Unable to delete response." },
        { status: 500 },
      ),
    );
  }
}

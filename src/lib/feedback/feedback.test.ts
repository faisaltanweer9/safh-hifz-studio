import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { resetCircleRateLimitsForTest } from "@/lib/circles/identity";
import { calculateMedian, calculateSusScore, computeResearchAggregate } from "@/lib/feedback/analytics";
import { resetFeedbackStoreForTest } from "@/lib/feedback/store";

function stubEnv(overrides?: Record<string, string>) {
  vi.stubEnv("NODE_ENV", overrides?.NODE_ENV ?? "test");
  vi.stubEnv("APP_BASE_URL", "http://localhost:3000");
  vi.stubEnv("CLIENT_ID", "test-client-id");
  vi.stubEnv("CLIENT_SECRET", "test-client-secret");
  vi.stubEnv("SESSION_SECRET", "test-session-secret-32-chars-minimum");
  vi.stubEnv("REDIS_URL", overrides?.REDIS_URL ?? "");
  vi.stubEnv("FEEDBACK_ADMIN_SECRET", overrides?.FEEDBACK_ADMIN_SECRET ?? "admin-research-secret-123");
}

describe("Volume 07: Public Beta, SUS/SEQ Analytics, Privacy & Admin Security", () => {
  beforeEach(() => {
    vi.resetModules();
    stubEnv();
    resetFeedbackStoreForTest();
    resetCircleRateLimitsForTest();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("1. computes standard SUS scores accurately and excludes incomplete arrays", () => {
    expect(calculateSusScore([5, 1, 5, 1, 5, 1, 5, 1, 5, 1])).toBe(100);
    expect(calculateSusScore([1, 5, 1, 5, 1, 5, 1, 5, 1, 5])).toBe(0);
    expect(calculateSusScore([5, 5, 5, 5, 5, 5, 5, 5, 5, 5])).toBe(50);
    expect(calculateSusScore([4, 2, 4, 1, 5, 2, 4, 2, 5, 2])).toBe(82.5);

    // Incomplete or out-of-range SUS arrays must return null
    expect(calculateSusScore([4, 2, 4, 1, 5])).toBeNull();
    expect(calculateSusScore([4, 2, 4, 1, 5, 2, 4, 2, 5, 9])).toBeNull();
    expect(calculateSusScore(null)).toBeNull();

    expect(calculateMedian([60, 82.5, 90])).toBe(82.5);
    expect(calculateMedian([60, 80, 90, 100])).toBe(85);
  });

  it("2. enforces consent, validation, idempotency deduplication, and contact isolation on POST /api/feedback", async () => {
    const feedbackRoute = await import("@/app/api/feedback/route");

    // Missing consent -> 400
    const noConsent = await feedbackRoute.POST(
      new NextRequest("http://localhost:3000/api/feedback", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          submissionKind: "quick",
          consentAccepted: false,
          adultConfirmed: true,
          overallSatisfaction: 5,
          returnIntention: 5,
        }),
      }),
    );
    expect(noConsent.status).toBe(400);

    // Missing 18+ confirmation -> 400
    const minorBlocked = await feedbackRoute.POST(
      new NextRequest("http://localhost:3000/api/feedback", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          submissionKind: "quick",
          consentAccepted: true,
          adultConfirmed: false,
          overallSatisfaction: 5,
          returnIntention: 5,
        }),
      }),
    );
    expect(minorBlocked.status).toBe(400);

    // Valid quick submission with skipped optional fields + optional contact
    const firstQuick = await feedbackRoute.POST(
      new NextRequest("http://localhost:3000/api/feedback", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          idempotencyKey: "idem-quick-1",
          participantId: "p_tester1",
          submissionKind: "quick",
          consentAccepted: true,
          adultConfirmed: true,
          learnerType: "Active Hifz learner",
          deviceCategory: "Desktop / laptop",
          overallSatisfaction: 5,
          exploredFeatures: ["Hifz Studio", "Jannah Oasis"],
          returnIntention: 5,
          optionalContactPermission: true,
          optionalContactDetails: "tester@example.com",
          improvementSuggestion: "=HYPERLINK(\"http://evil\") Keep fonts large!",
        }),
      }),
    );
    expect(firstQuick.status).toBe(201);
    const firstJson = (await firstQuick.json()) as {
      ok: boolean;
      responseId: string;
      duplicate: boolean;
      optionalContactDetails?: string;
      susScore?: number;
    };
    expect(firstJson.ok).toBe(true);
    expect(firstJson.duplicate).toBe(false);
    expect(firstJson.optionalContactDetails).toBeUndefined();
    expect(firstJson.susScore).toBeUndefined();

    // Duplicate retry with identical idempotencyKey returns existing responseId without double counting
    const dupQuick = await feedbackRoute.POST(
      new NextRequest("http://localhost:3000/api/feedback", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          idempotencyKey: "idem-quick-1",
          participantId: "p_tester1",
          submissionKind: "quick",
          consentAccepted: true,
          adultConfirmed: true,
          learnerType: "Active Hifz learner",
          deviceCategory: "Desktop / laptop",
          overallSatisfaction: 5,
          returnIntention: 5,
        }),
      }),
    );
    expect(dupQuick.status).toBe(200);
    const dupJson = (await dupQuick.json()) as { responseId: string; duplicate: boolean };
    expect(dupJson.duplicate).toBe(true);
    expect(dupJson.responseId).toBe(firstJson.responseId);
  });

  it("3. protects /api/admin/* via signed session cookie, computes SUS/SEQ denominators, and exports safe CSVs", async () => {
    const feedbackRoute = await import("@/app/api/feedback/route");
    const adminSessionRoute = await import("@/app/api/admin/session/route");
    const adminFeedbackRoute = await import("@/app/api/admin/feedback/route");
    const adminTasksRoute = await import("@/app/api/admin/feedback/tasks/route");
    const adminIssuesRoute = await import("@/app/api/admin/feedback/issues/route");

    // Unauthorized access to admin routes -> 401 + noindex
    const unauthAdmin = await adminFeedbackRoute.GET(
      new NextRequest("http://localhost:3000/api/admin/feedback"),
    );
    expect(unauthAdmin.status).toBe(401);
    expect(unauthAdmin.headers.get("x-robots-tag")).toContain("noindex");

    // Sign in via server passphrase -> receives signed safh.admin cookie
    const loginRes = await adminSessionRoute.POST(
      new NextRequest("http://localhost:3000/api/admin/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ passphrase: "admin-research-secret-123" }),
      }),
    );
    expect(loginRes.status).toBe(200);
    const adminCookie = loginRes.cookies.get("safh.admin")?.value;
    expect(adminCookie).toBeTruthy();
    const cookieHeader = `safh.admin=${adminCookie}`;

    // Submit a full SUS research survey (score = 82.5) + N/A feature rating
    const susSubmit = await feedbackRoute.POST(
      new NextRequest("http://localhost:3000/api/feedback", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          participantId: "p_sus1",
          submissionKind: "research",
          consentAccepted: true,
          adultConfirmed: true,
          learnerType: "Quran reader",
          deviceCategory: "Mobile phone",
          susResponses: [4, 2, 4, 1, 5, 2, 4, 2, 5, 2],
          featureRatings: {
            todayGuidance: 5,
            circlesComprehension: "na",
          },
          optionalContactPermission: true,
          optionalContactDetails: "private-contact@example.com",
        }),
      }),
    );
    expect(susSubmit.status).toBe(201);

    // Record observed tasks for T01: 1 independent, 1 assisted, 1 not_attempted -> attempted = 2
    await adminTasksRoute.POST(
      new NextRequest("http://localhost:3000/api/admin/feedback/tasks", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: cookieHeader },
        body: JSON.stringify({
          participantId: "P01",
          taskId: "T01",
          outcome: "independent",
          durationSec: 12,
          seqScore: 7,
        }),
      }),
    );
    await adminTasksRoute.POST(
      new NextRequest("http://localhost:3000/api/admin/feedback/tasks", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: cookieHeader },
        body: JSON.stringify({
          participantId: "P02",
          taskId: "T01",
          outcome: "assisted",
          durationSec: 38,
          seqScore: 5,
        }),
      }),
    );
    await adminTasksRoute.POST(
      new NextRequest("http://localhost:3000/api/admin/feedback/tasks", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: cookieHeader },
        body: JSON.stringify({
          participantId: "P03",
          taskId: "T01",
          outcome: "not_attempted",
        }),
      }),
    );

    // Log & update an issue
    const issueRes = await adminIssuesRoute.POST(
      new NextRequest("http://localhost:3000/api/admin/feedback/issues", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: cookieHeader },
        body: JSON.stringify({
          title: "=CMD() Audio stutter on mobile",
          featureArea: "Hifz Studio",
          severity: "P1",
        }),
      }),
    );
    expect(issueRes.status).toBe(201);
    const createdIssue = (await issueRes.json()) as { issue: { issueId: string } };
    await adminIssuesRoute.PATCH(
      new NextRequest("http://localhost:3000/api/admin/feedback/issues", {
        method: "PATCH",
        headers: { "content-type": "application/json", cookie: cookieHeader },
        body: JSON.stringify({
          issueId: createdIssue.issue.issueId,
          status: "Investigating",
          incrementDuplicate: true,
        }),
      }),
    );

    // Fetch admin dashboard aggregate
    const dashRes = await adminFeedbackRoute.GET(
      new NextRequest("http://localhost:3000/api/admin/feedback", {
        headers: { cookie: cookieHeader },
      }),
    );
    expect(dashRes.status).toBe(200);
    const dashJson = (await dashRes.json()) as {
      aggregate: ReturnType<typeof computeResearchAggregate>;
      responses: Array<{ optionalContactDetails: string | null; hasContact: boolean }>;
      issues: Array<{ duplicateCount: number; status: string }>;
    };
    expect(dashJson.aggregate.sus.completeCount).toBe(1);
    expect(dashJson.aggregate.sus.meanScore).toBe(82.5);
    const t01 = dashJson.aggregate.tasks.find((t) => t.taskId === "T01")!;
    expect(t01.attemptedCount).toBe(2); // not_attempted excluded from denominator
    expect(t01.notAttemptedCount).toBe(1);
    expect(t01.independentRate).toBe(50);
    expect(t01.assistedRate).toBe(50);
    expect(t01.meanSeq).toBe(6);
    expect(dashJson.aggregate.featureRatings.find((f) => f.key === "circlesComprehension")?.sampleSize).toBe(0);
    expect(dashJson.aggregate.featureRatings.find((f) => f.key === "circlesComprehension")?.naCount).toBe(1);
    // Contacts stay redacted on default API fetch
    expect(dashJson.responses[0]?.hasContact).toBe(true);
    expect(dashJson.responses[0]?.optionalContactDetails).toBeNull();
    expect(dashJson.issues[0]?.duplicateCount).toBe(2);
    expect(dashJson.issues[0]?.status).toBe("Investigating");

    // CSV exports exclude contacts by default and escape formula injection
    const csvResp = await adminFeedbackRoute.GET(
      new NextRequest("http://localhost:3000/api/admin/feedback?export=responses", {
        headers: { cookie: cookieHeader },
      }),
    );
    expect(csvResp.status).toBe(200);
    const respCsvText = await csvResp.text();
    expect(respCsvText).not.toContain("private-contact@example.com");

    const csvSus = await adminFeedbackRoute.GET(
      new NextRequest("http://localhost:3000/api/admin/feedback?export=sus", {
        headers: { cookie: cookieHeader },
      }),
    );
    const susCsvText = await csvSus.text();
    expect(susCsvText).toContain("82.5");

    const csvIssues = await adminFeedbackRoute.GET(
      new NextRequest("http://localhost:3000/api/admin/feedback?export=issues", {
        headers: { cookie: cookieHeader },
      }),
    );
    const issuesCsvText = await csvIssues.text();
    expect(issuesCsvText).toContain("'=CMD()");
  });

  it("4. returns explicit 503 errors in production when REDIS_URL or admin auth are absent", async () => {
    vi.resetModules();
    stubEnv({ NODE_ENV: "production", REDIS_URL: "", FEEDBACK_ADMIN_SECRET: "" });
    const feedbackRoute = await import("@/app/api/feedback/route");
    const adminFeedbackRoute = await import("@/app/api/admin/feedback/route");

    const postRes = await feedbackRoute.POST(
      new NextRequest("http://localhost:3000/api/feedback", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          submissionKind: "quick",
          consentAccepted: true,
          adultConfirmed: true,
          overallSatisfaction: 5,
          returnIntention: 5,
        }),
      }),
    );
    expect(postRes.status).toBe(503);

    const adminRes = await adminFeedbackRoute.GET(
      new NextRequest("http://localhost:3000/api/admin/feedback"),
    );
    expect(adminRes.status).toBe(503);
  });

  it("5. validates SUS polarity math for beta-round-1 vectors and separates returning participants across beta-round-2", async () => {
    expect(calculateSusScore([5, 1, 5, 1, 5, 1, 5, 3, 4, 4])).toBe(85);
    expect(calculateSusScore([5, 1, 5, 1, 5, 1, 5, 3, 5, 1])).toBe(95);

    const feedbackRoute = await import("@/app/api/feedback/route");
    const { listFeedbackSubmissions } = await import("@/lib/feedback/store");

    const r1 = await feedbackRoute.POST(
      new NextRequest("http://localhost:3000/api/feedback", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          idempotencyKey: "r1-returner",
          participantId: "p_returning",
          submissionKind: "research",
          researchRound: "beta-round-1",
          buildVersion: "0.7.0-beta",
          consentAccepted: true,
          adultConfirmed: true,
          susResponses: [5, 1, 5, 1, 5, 1, 5, 3, 4, 4],
          featureRatings: { todayGuidance: 5, hifzControlClarity: 1 },
        }),
      }),
    );
    expect(r1.status).toBe(201);

    const r2 = await feedbackRoute.POST(
      new NextRequest("http://localhost:3000/api/feedback", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          idempotencyKey: "r2-returner",
          participantId: "p_returning",
          submissionKind: "research",
          researchRound: "beta-round-2",
          buildVersion: "0.8.0-rc",
          consentAccepted: true,
          adultConfirmed: true,
          susResponses: [5, 1, 5, 1, 5, 1, 5, 3, 5, 1],
          featureRatings: { todayGuidance: 5, hifzControlClarity: 5 },
        }),
      }),
    );
    expect(r2.status).toBe(201);

    const all = await listFeedbackSubmissions();
    const aggAll = computeResearchAggregate({ responses: all, tasks: [], issues: [] });
    expect(aggAll.roundComparisons).toHaveLength(2);
    const aggRound1 = computeResearchAggregate({
      responses: all,
      tasks: [],
      issues: [],
      filterRound: "beta-round-1",
    });
    const aggRound2 = computeResearchAggregate({
      responses: all,
      tasks: [],
      issues: [],
      filterRound: "beta-round-2",
    });
    expect(aggRound1.sus.meanScore).toBe(85);
    expect(aggRound1.featureRatings.find((x) => x.key === "hifzControlClarity")?.meanScore).toBe(1);
    expect(aggRound2.sus.meanScore).toBe(95);
    expect(aggRound2.featureRatings.find((x) => x.key === "hifzControlClarity")?.meanScore).toBe(5);
  });
});

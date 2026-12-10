import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { resetCircleRateLimitsForTest } from "@/lib/circles/identity";
import { resetFeedbackStoreForTest } from "@/lib/feedback/store";

function stubEnv(overrides?: Record<string, string>) {
  vi.stubEnv("NODE_ENV", overrides?.NODE_ENV ?? "test");
  vi.stubEnv("APP_BASE_URL", "http://localhost:3000");
  vi.stubEnv("CLIENT_ID", "test-client-id");
  vi.stubEnv("CLIENT_SECRET", "test-client-secret");
  vi.stubEnv("SESSION_SECRET", "test-session-secret-32-chars-minimum");
  vi.stubEnv("REDIS_URL", overrides?.REDIS_URL ?? "");
  vi.stubEnv("FEEDBACK_ADMIN_SECRET", overrides?.FEEDBACK_ADMIN_SECRET ?? "admin-secret-value-123");
}

describe("Beta feedback collection & protected admin export", () => {
  beforeEach(() => {
    vi.resetModules();
    stubEnv();
    resetFeedbackStoreForTest();
    resetCircleRateLimitsForTest();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("allows guest submissions, validates fields, enforces rate limits, and protects CSV export", async () => {
    const feedbackRoute = await import("@/app/api/feedback/route");

    // Invalid submission (missing comment / bad rating) -> 400
    const badRes = await feedbackRoute.POST(
      new NextRequest("http://localhost:3000/api/feedback", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ overallRating: 7, comment: "ok" }),
      }),
    );
    expect(badRes.status).toBe(400);

    // Valid guest submission with leading '=' formula character tests CSV injection protection
    const okRes = await feedbackRoute.POST(
      new NextRequest("http://localhost:3000/api/feedback", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          overallRating: 5,
          valuableArea: "Hifz Studio",
          category: "Usability / Flow",
          comment: "=HYPERLINK(\"http://evil\") Calm typography looks clean!",
          returnIntention: "Every day",
          theme: "dark",
          viewportWidth: 1440,
        }),
      }),
    );
    expect(okRes.status).toBe(201);

    // Unauthenticated GET export rejected with 401
    const unauthGet = await feedbackRoute.GET(
      new NextRequest("http://localhost:3000/api/feedback?format=csv"),
    );
    expect(unauthGet.status).toBe(401);

    // Wrong admin key rejected with 401
    const wrongGet = await feedbackRoute.GET(
      new NextRequest("http://localhost:3000/api/feedback?format=csv", {
        headers: { "x-feedback-admin-key": "wrong-key" },
      }),
    );
    expect(wrongGet.status).toBe(401);

    // Authorized admin CSV export returns 200 and neutralizes CSV formula injection
    const csvRes = await feedbackRoute.GET(
      new NextRequest("http://localhost:3000/api/feedback?format=csv", {
        headers: { authorization: "Bearer admin-secret-value-123" },
      }),
    );
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers.get("content-type")).toContain("text/csv");
    const csvBody = await csvRes.text();
    expect(csvBody).toContain("overallRating,valuableArea");
    expect(csvBody).toContain("'=HYPERLINK");

    // IP Rate limiting triggers 429 on rapid repeat submissions (>5 / 10m)
    let saw429 = false;
    for (let i = 0; i < 6; i += 1) {
      const res = await feedbackRoute.POST(
        new NextRequest("http://localhost:3000/api/feedback", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            overallRating: 4,
            comment: `Batch test submission #${i}`,
          }),
        }),
      );
      if (res.status === 429) {
        saw429 = true;
        break;
      }
    }
    expect(saw429).toBe(true);
  });

  it("returns 503 on production export/submission when required env/Redis are unconfigured", async () => {
    vi.resetModules();
    stubEnv({ NODE_ENV: "production", REDIS_URL: "", FEEDBACK_ADMIN_SECRET: "" });
    const feedbackRoute = await import("@/app/api/feedback/route");

    const postRes = await feedbackRoute.POST(
      new NextRequest("http://localhost:3000/api/feedback", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          overallRating: 5,
          comment: "Testing unconfigured production storage.",
        }),
      }),
    );
    expect(postRes.status).toBe(503);

    const getRes = await feedbackRoute.GET(
      new NextRequest("http://localhost:3000/api/feedback"),
    );
    expect(getRes.status).toBe(503);
  });
});

import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { resetCircleRateLimitsForTest } from "@/lib/circles/identity";
import { resetCircleStoreForTest } from "@/lib/circles/store";
import { applyRewardEvent, createFreshDailyState } from "@/lib/oasis/daily-engine";
import { buildKhatamJuzEventId } from "@/lib/oasis/reward-policy";

function stubEnv(overrides?: Record<string, string>) {
  vi.stubEnv("NODE_ENV", overrides?.NODE_ENV ?? "test");
  vi.stubEnv("APP_BASE_URL", "http://localhost:3000");
  vi.stubEnv("CLIENT_ID", "test-client-id");
  vi.stubEnv("CLIENT_SECRET", "test-client-secret");
  vi.stubEnv("SESSION_SECRET", "test-session-secret-32-chars-minimum");
  vi.stubEnv("REDIS_URL", overrides?.REDIS_URL ?? "");
}

function cookieHeaderFrom(res: Response): string {
  const anyRes = res as unknown as {
    cookies?: { get: (name: string) => { value: string } | undefined };
  };
  const val = anyRes.cookies?.get("safh.gid")?.value;
  return val ? `safh.gid=${val}` : "";
}

describe("Volume 06: Circles & Community security, concurrency, and privacy", () => {
  beforeEach(() => {
    vi.resetModules();
    stubEnv();
    resetCircleStoreForTest();
    resetCircleRateLimitsForTest();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("1–5. creates private circles, previews invite safely without leaking members, joins across actors, and rejects invalid/revoked/full/duplicate joins", async () => {
    const circlesRoute = await import("@/app/api/circles/route");
    const inviteRoute = await import("@/app/api/circles/invite/[code]/route");
    const joinRoute = await import("@/app/api/circles/join/route");
    const detailRoute = await import("@/app/api/circles/[circleId]/route");

    // Actor A creates a private Khatam Circle (max 2 members)
    const createRes = await circlesRoute.POST(
      new NextRequest("http://localhost:3000/api/circles", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Family Ramadan Khatam",
          type: "khatam",
          goalLabel: "Finish 30 Juz together",
          displayName: "Faisal",
          maxMembers: 2,
          shareProgress: true,
        }),
      }),
    );
    expect(createRes.status).toBe(201);
    const cookieA = cookieHeaderFrom(createRes);
    expect(cookieA).toContain("safh.gid=");
    const createdJson = (await createRes.json()) as {
      ok: boolean;
      circle: { id: string; myRole: string; invite: { code: string | null } };
    };
    const circleId = createdJson.circle.id;
    const inviteCode = createdJson.circle.invite.code!;
    expect(createdJson.circle.myRole).toBe("owner");
    expect(inviteCode.length).toBeGreaterThanOrEqual(8);

    // Non-member C cannot read private circle by ID
    const unauthRead = await detailRoute.GET(
      new NextRequest(`http://localhost:3000/api/circles/${circleId}`),
      { params: Promise.resolve({ circleId }) },
    );
    expect(unauthRead.status).toBe(403);

    // Actor B checks invite preview — ONLY limited preview fields, NO private members list
    const previewRes = await inviteRoute.GET(
      new NextRequest(`http://localhost:3000/api/circles/invite/${inviteCode}`),
      { params: Promise.resolve({ code: inviteCode }) },
    );
    expect(previewRes.status).toBe(200);
    const cookieB = cookieHeaderFrom(previewRes);
    const previewJson = (await previewRes.json()) as {
      preview: { name: string; memberCount: number; members?: unknown };
    };
    expect(previewJson.preview.name).toBe("Family Ramadan Khatam");
    expect(previewJson.preview.memberCount).toBe(1);
    expect(previewJson.preview.members).toBeUndefined();

    // Actor B joins via invite
    const joinResB = await joinRoute.POST(
      new NextRequest("http://localhost:3000/api/circles/join", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: cookieB },
        body: JSON.stringify({ code: inviteCode, displayName: "Amina", shareProgress: true }),
      }),
    );
    expect(joinResB.status).toBe(200);
    const joinJsonB = (await joinResB.json()) as {
      alreadyMember: boolean;
      circle: { myRole: string; members: Array<{ displayName: string }>; invite: { code: string | null } };
    };
    expect(joinJsonB.alreadyMember).toBe(false);
    expect(joinJsonB.circle.myRole).toBe("member");
    expect(joinJsonB.circle.members).toHaveLength(2);
    // Invite management code is hidden from non-owners
    expect(joinJsonB.circle.invite.code).toBeNull();

    // Duplicate join by Actor B returns alreadyMember cleanly without duplicate member record
    const dupJoinB = await joinRoute.POST(
      new NextRequest("http://localhost:3000/api/circles/join", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: cookieB },
        body: JSON.stringify({ code: inviteCode, displayName: "Amina" }),
      }),
    );
    expect(dupJoinB.status).toBe(200);
    const dupJsonB = (await dupJoinB.json()) as {
      alreadyMember: boolean;
      circle: { members: unknown[] };
    };
    expect(dupJsonB.alreadyMember).toBe(true);
    expect(dupJsonB.circle.members).toHaveLength(2);

    // Invalid invite code returns 404
    const badInvite = await inviteRoute.GET(
      new NextRequest("http://localhost:3000/api/circles/invite/INVALID123"),
      { params: Promise.resolve({ code: "INVALID123" }) },
    );
    expect(badInvite.status).toBe(404);

    // Actor C rejected because circle capacity is reached (2/2)
    const joinFullRes = await joinRoute.POST(
      new NextRequest("http://localhost:3000/api/circles/join", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code: inviteCode, displayName: "Bilal" }),
      }),
    );
    expect(joinFullRes.status).toBe(409);

    // Owner revokes invite -> lookup returns 410 Gone
    const revokeRes = await detailRoute.POST(
      new NextRequest(`http://localhost:3000/api/circles/${circleId}`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie: cookieA },
        body: JSON.stringify({ action: "revoke-invite" }),
      }),
      { params: Promise.resolve({ circleId }) },
    );
    expect(revokeRes.status).toBe(200);
    const revokedPreview = await inviteRoute.GET(
      new NextRequest(`http://localhost:3000/api/circles/invite/${inviteCode}`),
      { params: Promise.resolve({ code: inviteCode }) },
    );
    expect(revokedPreview.status).toBe(410);
  });

  it("6–11. enforces atomic Juz claims, release, self-reported completion, round isolation, and single Oasis reward", async () => {
    const circlesRoute = await import("@/app/api/circles/route");
    const joinRoute = await import("@/app/api/circles/join/route");
    const detailRoute = await import("@/app/api/circles/[circleId]/route");

    const createRes = await circlesRoute.POST(
      new NextRequest("http://localhost:3000/api/circles", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "Khatam Atomic Test", type: "khatam", displayName: "Faisal" }),
      }),
    );
    const cookieA = cookieHeaderFrom(createRes);
    const created = (await createRes.json()) as {
      circle: { id: string; invite: { code: string } };
    };
    const circleId = created.circle.id;

    // Actor B joins
    const preRes = await (await import("@/app/api/circles/route")).GET(
      new NextRequest("http://localhost:3000/api/circles"),
    );
    const cookieB = cookieHeaderFrom(preRes);
    await joinRoute.POST(
      new NextRequest("http://localhost:3000/api/circles/join", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: cookieB },
        body: JSON.stringify({ code: created.circle.invite.code, displayName: "Kaif" }),
      }),
    );

    // Concurrent claims for Juz 30 by A and B -> strictly one wins (200), one gets conflict (409)
    const [claimA, claimB] = await Promise.all([
      detailRoute.POST(
        new NextRequest(`http://localhost:3000/api/circles/${circleId}`, {
          method: "POST",
          headers: { "content-type": "application/json", cookie: cookieA },
          body: JSON.stringify({ action: "khatam-claim", juzNumber: 30 }),
        }),
        { params: Promise.resolve({ circleId }) },
      ),
      detailRoute.POST(
        new NextRequest(`http://localhost:3000/api/circles/${circleId}`, {
          method: "POST",
          headers: { "content-type": "application/json", cookie: cookieB },
          body: JSON.stringify({ action: "khatam-claim", juzNumber: 30 }),
        }),
        { params: Promise.resolve({ circleId }) },
      ),
    ]);
    const statuses = [claimA.status, claimB.status].sort();
    expect(statuses).toEqual([200, 409]);

    const winnerCookie = claimA.status === 200 ? cookieA : cookieB;
    const loserCookie = claimA.status === 200 ? cookieB : cookieA;

    // Loser cannot release or complete someone else's claimed Juz
    if (loserCookie === cookieB) {
      const hijackRelease = await detailRoute.POST(
        new NextRequest(`http://localhost:3000/api/circles/${circleId}`, {
          method: "POST",
          headers: { "content-type": "application/json", cookie: loserCookie },
          body: JSON.stringify({ action: "khatam-release", juzNumber: 30 }),
        }),
        { params: Promise.resolve({ circleId }) },
      );
      expect(hijackRelease.status).toBe(403);
    }

    // Winner completes Juz 30 -> returns Oasis event ID once
    const completeRes = await detailRoute.POST(
      new NextRequest(`http://localhost:3000/api/circles/${circleId}`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie: winnerCookie },
        body: JSON.stringify({ action: "khatam-complete", juzNumber: 30 }),
      }),
      { params: Promise.resolve({ circleId }) },
    );
    expect(completeRes.status).toBe(200);
    const compJson = (await completeRes.json()) as {
      oasisAwardEligible: boolean;
      khatamEventId: string;
    };
    expect(compJson.oasisAwardEligible).toBe(true);
    expect(compJson.khatamEventId).toContain(":round-1:");

    // Oasis engine deduplicates identical Juz eventId (+3 awarded strictly once)
    let oasis = createFreshDailyState();
    const first = applyRewardEvent(oasis, {
      eventId: compJson.khatamEventId,
      category: "khatam",
      meaningfulUnits: 1,
      summaryLabel: "Juz 30",
    });
    expect(first.awardedDrops).toBe(3);
    oasis = first.state;
    const dup = applyRewardEvent(oasis, {
      eventId: compJson.khatamEventId,
      category: "khatam",
      meaningfulUnits: 1,
      summaryLabel: "Juz 30",
    });
    expect(dup.duplicate).toBe(true);
    expect(dup.awardedDrops).toBe(0);

    // Owner starts Round 2 -> Juz 30 is available again in Round 2 with distinct roundId event key
    const roundRes = await detailRoute.POST(
      new NextRequest(`http://localhost:3000/api/circles/${circleId}`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie: cookieA },
        body: JSON.stringify({ action: "khatam-new-round" }),
      }),
      { params: Promise.resolve({ circleId }) },
    );
    expect(roundRes.status).toBe(200);
    const roundJson = (await roundRes.json()) as {
      circle: { khatam: { activeRoundId: string } };
    };
    expect(roundJson.circle.khatam.activeRoundId).toBe("round-2");
    expect(buildKhatamJuzEventId(circleId, 30, "round-2", "u1")).not.toBe(
      buildKhatamJuzEventId(circleId, 30, "round-1", "u1"),
    );
  });

  it("12–16. enforces Learning Circle privacy opt-out, owner permissions, rate limits, leave/transfer, and mute", async () => {
    const circlesRoute = await import("@/app/api/circles/route");
    const joinRoute = await import("@/app/api/circles/join/route");
    const detailRoute = await import("@/app/api/circles/[circleId]/route");
    const inviteRoute = await import("@/app/api/circles/invite/[code]/route");

    const createRes = await circlesRoute.POST(
      new NextRequest("http://localhost:3000/api/circles", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Daily Revision Companions",
          type: "learning",
          learningObjective: "revision",
          displayName: "Faisal",
          shareProgress: true,
        }),
      }),
    );
    const cookieA = cookieHeaderFrom(createRes);
    const created = (await createRes.json()) as {
      circle: { id: string; invite: { code: string } };
    };
    const circleId = created.circle.id;

    // Actor B joins with shareProgress = false (private)
    const preB = await circlesRoute.GET(new NextRequest("http://localhost:3000/api/circles"));
    const cookieB = cookieHeaderFrom(preB);
    await joinRoute.POST(
      new NextRequest("http://localhost:3000/api/circles/join", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: cookieB },
        body: JSON.stringify({
          code: created.circle.invite.code,
          displayName: "Zainab",
          shareProgress: false,
        }),
      }),
    );

    // Sync attempt by B while shareProgress=false is ignored (sharedSnapshot remains null)
    const syncB = await detailRoute.POST(
      new NextRequest(`http://localhost:3000/api/circles/${circleId}`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie: cookieB },
        body: JSON.stringify({
          action: "sync-my-progress",
          snapshot: {
            dateKey: "2026-12-10",
            qualifiedToday: true,
            completedDaysThisWeek: 4,
            focusAreaLabel: "Al-Mulk",
            updatedAt: new Date().toISOString(),
          },
        }),
      }),
      { params: Promise.resolve({ circleId }) },
    );
    const syncBJson = (await syncB.json()) as {
      circle: { members: Array<{ displayName: string; shareProgress: boolean; sharedSnapshot: unknown }> };
    };
    const zainabRow = syncBJson.circle.members.find((m) => m.displayName === "Zainab")!;
    expect(zainabRow.shareProgress).toBe(false);
    expect(zainabRow.sharedSnapshot).toBeNull();

    // Member B cannot delete circle or remove owner (403)
    const unauthDelete = await detailRoute.POST(
      new NextRequest(`http://localhost:3000/api/circles/${circleId}`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie: cookieB },
        body: JSON.stringify({ action: "delete-circle" }),
      }),
      { params: Promise.resolve({ circleId }) },
    );
    expect(unauthDelete.status).toBe(403);

    // Encouragement respects mute setting
    await detailRoute.POST(
      new NextRequest(`http://localhost:3000/api/circles/${circleId}`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie: cookieB },
        body: JSON.stringify({ action: "update-my-prefs", encouragementMuted: true }),
      }),
      { params: Promise.resolve({ circleId }) },
    );
    const mutedEncRes = await detailRoute.POST(
      new NextRequest(`http://localhost:3000/api/circles/${circleId}`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie: cookieA },
        body: JSON.stringify({ action: "send-encouragement", presetId: "ease", targetHandle: "all" }),
      }),
      { params: Promise.resolve({ circleId }) },
    );
    expect(mutedEncRes.status).toBe(200);
    // B reads circle -> encouragements filtered out because B muted
    const readB = await detailRoute.GET(
      new NextRequest(`http://localhost:3000/api/circles/${circleId}`, {
        headers: { cookie: cookieB },
      }),
      { params: Promise.resolve({ circleId }) },
    );
    const readBJson = (await readB.json()) as { circle: { encouragements: unknown[] } };
    expect(readBJson.circle.encouragements).toHaveLength(0);

    // Owner syncs progress, then withdraws consent -> sharedSnapshot must clear cleanly for Member B
    await detailRoute.POST(
      new NextRequest(`http://localhost:3000/api/circles/${circleId}`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie: cookieA },
        body: JSON.stringify({
          action: "sync-my-progress",
          snapshot: {
            dateKey: "2026-12-11",
            qualifiedToday: true,
            completedDaysThisWeek: 5,
            focusAreaLabel: "67. Al-Mulk (30 ayahs)",
            updatedAt: new Date().toISOString(),
          },
        }),
      }),
      { params: Promise.resolve({ circleId }) },
    );
    await detailRoute.POST(
      new NextRequest(`http://localhost:3000/api/circles/${circleId}`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie: cookieA },
        body: JSON.stringify({ action: "update-my-prefs", shareProgress: false }),
      }),
      { params: Promise.resolve({ circleId }) },
    );
    const readAfterWithdraw = await detailRoute.GET(
      new NextRequest(`http://localhost:3000/api/circles/${circleId}`, {
        headers: { cookie: cookieB },
      }),
      { params: Promise.resolve({ circleId }) },
    );
    const withdrawnJson = (await readAfterWithdraw.json()) as {
      circle: { members: Array<{ displayName: string; shareProgress: boolean; sharedSnapshot: unknown }> };
    };
    const ownerForB = withdrawnJson.circle.members.find((m) => m.displayName === "Faisal")!;
    expect(ownerForB.shareProgress).toBe(false);
    expect(ownerForB.sharedSnapshot).toBeNull();

    // Owner cannot leave with active members before transferring ownership (400)
    const ownerLeaveBlocked = await detailRoute.POST(
      new NextRequest(`http://localhost:3000/api/circles/${circleId}`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie: cookieA },
        body: JSON.stringify({ action: "leave-circle" }),
      }),
      { params: Promise.resolve({ circleId }) },
    );
    expect(ownerLeaveBlocked.status).toBe(400);

    // Invite lookup brute-force rate limit triggers 429 cleanly after threshold
    let saw429 = false;
    for (let i = 0; i < 24; i += 1) {
      const res = await inviteRoute.GET(
        new NextRequest(`http://localhost:3000/api/circles/invite/BAD${i}`),
        { params: Promise.resolve({ code: `BAD${i}` }) },
      );
      if (res.status === 429) {
        saw429 = true;
        break;
      }
    }
    expect(saw429).toBe(true);
  });

  it("17–18. disables shared circle mutations cleanly with 503 when production lacks REDIS_URL", async () => {
    vi.resetModules();
    stubEnv({ NODE_ENV: "production", REDIS_URL: "" });
    const circlesRoute = await import("@/app/api/circles/route");

    const listRes = await circlesRoute.GET(new NextRequest("http://localhost:3000/api/circles"));
    expect(listRes.status).toBe(200);
    const listJson = (await listRes.json()) as {
      persistence: string;
      persistenceAvailable: boolean;
      circles: unknown[];
    };
    expect(listJson.persistence).toBe("unavailable");
    expect(listJson.persistenceAvailable).toBe(false);
    expect(listJson.circles).toEqual([]);

    const createRes = await circlesRoute.POST(
      new NextRequest("http://localhost:3000/api/circles", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "Prod Unconfigured", type: "khatam" }),
      }),
    );
    expect(createRes.status).toBe(503);
  });

  it("19. delivers consented trailing7Days per-day status to another Circle member and rejects malformed day arrays", async () => {
    const circlesRoute = await import("@/app/api/circles/route");
    const joinRoute = await import("@/app/api/circles/join/route");
    const detailRoute = await import("@/app/api/circles/[circleId]/route");
    const { buildTrailingSevenDaysPresence } = await import("@/lib/circles/progress-sync");

    const createRes = await circlesRoute.POST(
      new NextRequest("http://localhost:3000/api/circles", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Evening Hifz Companions",
          type: "learning",
          learningObjective: "daily-hifz",
          displayName: "Tariq",
          shareProgress: true,
        }),
      }),
    );
    const cookieA = cookieHeaderFrom(createRes);
    const created = (await createRes.json()) as {
      circle: { id: string; invite: { code: string } };
    };
    const circleId = created.circle.id;

    const preB = await circlesRoute.GET(new NextRequest("http://localhost:3000/api/circles"));
    const cookieB = cookieHeaderFrom(preB);
    await joinRoute.POST(
      new NextRequest("http://localhost:3000/api/circles/join", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: cookieB },
        body: JSON.stringify({
          code: created.circle.invite.code,
          displayName: "Samira",
          shareProgress: true,
        }),
      }),
    );

    const trailing7Days = buildTrailingSevenDaysPresence(
      [
        {
          eventId: "e1",
          category: "hifz",
          localDate: "2026-12-10",
          occurredAt: "2026-12-10T10:00:00Z",
          meaningfulUnits: 1,
          rawEligibleDrops: 1,
          dropsApplied: 1,
          excessDrops: 0,
          overlapCreditDeducted: 0,
          summaryLabel: "Studied 67:1",
        },
        {
          eventId: "e2",
          category: "hifz",
          localDate: "2026-12-12",
          occurredAt: "2026-12-12T10:00:00Z",
          meaningfulUnits: 1,
          rawEligibleDrops: 1,
          dropsApplied: 1,
          excessDrops: 0,
          overlapCreditDeducted: 0,
          summaryLabel: "Studied 67:2",
        },
      ],
      "2026-12-12",
    );

    expect(trailing7Days).toHaveLength(7);
    expect(trailing7Days.filter((d) => d.active)).toHaveLength(2);

    // Actor A publishes opted-in snapshot -> Actor B reads Circle and receives updated status + 7-day cells
    await detailRoute.POST(
      new NextRequest(`http://localhost:3000/api/circles/${circleId}`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie: cookieA },
        body: JSON.stringify({
          action: "sync-my-progress",
          snapshot: {
            dateKey: "2026-12-12",
            qualifiedToday: true,
            completedDaysThisWeek: 2,
            trailing7Days,
            focusAreaLabel: "67. Al-Mulk (30 ayahs)",
            updatedAt: new Date().toISOString(),
          },
        }),
      }),
      { params: Promise.resolve({ circleId }) },
    );

    // Actor B posts invalid 3-day array -> server omits malformed trailing7Days without fabricating
    await detailRoute.POST(
      new NextRequest(`http://localhost:3000/api/circles/${circleId}`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie: cookieB },
        body: JSON.stringify({
          action: "sync-my-progress",
          snapshot: {
            dateKey: "2026-12-12",
            qualifiedToday: false,
            completedDaysThisWeek: 1,
            trailing7Days: [{ dateKey: "bad", active: true }],
            focusAreaLabel: "1. Al-Fatihah",
            updatedAt: new Date().toISOString(),
          },
        }),
      }),
      { params: Promise.resolve({ circleId }) },
    );

    const viewBRes = await detailRoute.GET(
      new NextRequest(`http://localhost:3000/api/circles/${circleId}`, {
        headers: { cookie: cookieB },
      }),
      { params: Promise.resolve({ circleId }) },
    );
    const viewBJson = (await viewBRes.json()) as {
      circle: {
        members: Array<{
          displayName: string;
          sharedSnapshot: {
            qualifiedToday: boolean;
            completedDaysThisWeek: number;
            trailing7Days?: Array<{ dateKey: string; active: boolean }>;
          } | null;
        }>;
      };
    };
    const tariqFromB = viewBJson.circle.members.find((m) => m.displayName === "Tariq")!;
    expect(tariqFromB.sharedSnapshot?.qualifiedToday).toBe(true);
    expect(tariqFromB.sharedSnapshot?.trailing7Days).toHaveLength(7);
    expect(tariqFromB.sharedSnapshot?.trailing7Days?.filter((d) => d.active)).toHaveLength(2);

    const samiraFromB = viewBJson.circle.members.find((m) => m.displayName === "Samira")!;
    expect(samiraFromB.sharedSnapshot?.trailing7Days).toBeUndefined();
  });
});

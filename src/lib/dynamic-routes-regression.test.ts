import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/circles-store", () => ({
  getOrCreateCircle: vi.fn(async (circleId: string, name?: string) => ({
    circle: {
      id: circleId,
      name: name ?? "Test Circle",
      organizer: "Host",
      juzSlices: [],
      createdAt: "2026-12-10T00:00:00.000Z",
      updatedAt: "2026-12-10T00:00:00.000Z",
    },
    persistence: "memory" as const,
  })),
  saveCircleState: vi.fn(async () => "memory" as const),
}));

vi.mock("@/lib/rooms-store", () => ({
  getOrCreateRoom: vi.fn(async (roomId: string, name?: string) => ({
    room: {
      id: roomId,
      name: name ?? "Test Room",
      members: [],
      nudges: [],
      competition: {
        title: "Sprint",
        metric: "ayahsMastered",
        targetValue: 30,
        endsLabel: "End of Ramadan",
      },
      createdAt: "2026-12-10T00:00:00.000Z",
      updatedAt: "2026-12-10T00:00:00.000Z",
    },
    persistence: "memory" as const,
  })),
  saveRoomState: vi.fn(async () => "memory" as const),
}));

const stubEnv = () => {
  vi.stubEnv("APP_BASE_URL", "http://localhost:3000");
  vi.stubEnv("CLIENT_ID", "test-client-id");
  vi.stubEnv("CLIENT_SECRET", "test-client-secret");
  vi.stubEnv("SESSION_SECRET", "test-session-secret-32-chars-minimum");
};

describe("Next.js 16 async dynamic route params regression", () => {
  beforeEach(() => {
    vi.resetModules();
    stubEnv();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("awaits Promise params in circles/[circleId] and rooms/[roomId] GET handlers", async () => {
    const circlesRoute = await import("@/app/api/circles/[circleId]/route");
    const roomsRoute = await import("@/app/api/rooms/[roomId]/route");

    const circleRes = await circlesRoute.GET(
      new NextRequest("http://localhost:3000/api/circles/ramadan-test"),
      { params: Promise.resolve({ circleId: "ramadan-test" }) },
    );
    expect(circleRes.status).toBe(200);
    const circleJson = (await circleRes.json()) as { ok: boolean; circle: { id: string } };
    expect(circleJson.ok).toBe(true);
    expect(circleJson.circle.id).toBe("ramadan-test");

    const roomRes = await roomsRoute.GET(
      new NextRequest("http://localhost:3000/api/rooms/safh-friends"),
      { params: Promise.resolve({ roomId: "safh-friends" }) },
    );
    expect(roomRes.status).toBe(200);
    const roomJson = (await roomRes.json()) as { ok: boolean; room: { id: string } };
    expect(roomJson.ok).toBe(true);
    expect(roomJson.room.id).toBe("safh-friends");
  });

  it("awaits Promise params and validates bounds in hifz/[chapterId], reader/[chapterId], and tafsir/[verseKey]", async () => {
    const hifzRoute = await import("@/app/api/hifz/[chapterId]/route");
    const readerRoute = await import("@/app/api/reader/[chapterId]/route");
    const tafsirRoute = await import("@/app/api/tafsir/[verseKey]/route");

    const hifzBad = await hifzRoute.GET(
      new NextRequest("http://localhost:3000/api/hifz/999"),
      { params: Promise.resolve({ chapterId: "999" }) },
    );
    expect(hifzBad.status).toBe(400);

    const readerBad = await readerRoute.GET(
      new NextRequest("http://localhost:3000/api/reader/0"),
      { params: Promise.resolve({ chapterId: "0" }) },
    );
    expect(readerBad.status).toBe(400);

    const tafsirBad = await tafsirRoute.GET(
      new NextRequest("http://localhost:3000/api/tafsir/not-a-key"),
      { params: Promise.resolve({ verseKey: "not-a-key" }) },
    );
    expect(tafsirBad.status).toBe(400);
  });

  it("awaits Promise params cleanly in auth-guarded bookmarks, collections, goals, and notes handlers", async () => {
    const bookmarksRoute = await import("@/app/api/bookmarks/[bookmarkId]/route");
    const collectionsRoute = await import("@/app/api/collections/[collectionId]/route");
    const goalsRoute = await import("@/app/api/goals/[goalId]/route");
    const notesRoute = await import("@/app/api/notes/[noteId]/route");

    const bRes = await bookmarksRoute.DELETE(
      new NextRequest("http://localhost:3000/api/bookmarks/b1", { method: "DELETE" }),
      { params: Promise.resolve({ bookmarkId: "b1" }) },
    );
    const cRes = await collectionsRoute.DELETE(
      new NextRequest("http://localhost:3000/api/collections/c1", { method: "DELETE" }),
      { params: Promise.resolve({ collectionId: "c1" }) },
    );
    const gPutRes = await goalsRoute.PUT(
      new NextRequest("http://localhost:3000/api/goals/g1", { method: "PUT", body: "{}" }),
      { params: Promise.resolve({ goalId: "g1" }) },
    );
    const gDelRes = await goalsRoute.DELETE(
      new NextRequest("http://localhost:3000/api/goals/g1", { method: "DELETE" }),
      { params: Promise.resolve({ goalId: "g1" }) },
    );
    const nRes = await notesRoute.DELETE(
      new NextRequest("http://localhost:3000/api/notes/n1", { method: "DELETE" }),
      { params: Promise.resolve({ noteId: "n1" }) },
    );

    expect(bRes.status).toBe(401);
    expect(cRes.status).toBe(401);
    expect(gPutRes.status).toBe(401);
    expect(gDelRes.status).toBe(401);
    expect(nRes.status).toBe(401);
  });
});

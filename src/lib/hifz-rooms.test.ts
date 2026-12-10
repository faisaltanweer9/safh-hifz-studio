import { describe, expect, it } from "vitest";

import {
  appendRoomNudge,
  computeRoomLeaderboard,
  createSeededRoom,
  normalizeRoomId,
  removeRoomMember,
  upsertRoomMember,
} from "@/lib/hifz-rooms";

describe("hifz rooms engine", () => {
  it("normalizes room ids safely and creates clean rooms without fake bots", () => {
    expect(normalizeRoomId("  Faisal & Kaif 1447! ")).toBe("faisal-kaif-1447");
    expect(normalizeRoomId("   ")).toBe("ramadan-hifz-room");

    const cleanRoom = createSeededRoom("faisal-kaif", "Faisal & Kaif");
    expect(cleanRoom.name).toBe("Faisal & Kaif");
    expect(cleanRoom.members).toHaveLength(0);
    expect(cleanRoom.nudges).toHaveLength(0);
  });

  it("upserts real friends, logs nudges, ranks leaderboard, and supports leaving", () => {
    let room = createSeededRoom("faisal-kaif", "Faisal & Kaif Hifz");
    room = upsertRoomMember(room, {
      name: "Faisal",
      activeSurah: "Al-Mulk",
      ayahsMastered: 25,
      drops: 60,
      treesPlanted: 6,
      streakDays: 9,
      examAccuracy: 100,
    });
    room = upsertRoomMember(room, {
      name: "Kaif",
      activeSurah: "Al-Mulk",
      ayahsMastered: 16,
      drops: 35,
      treesPlanted: 3,
      streakDays: 6,
      examAccuracy: 92,
    });
    room = appendRoomNudge(room, {
      fromName: "Faisal",
      toName: "Kaif",
      message: "Time for 5 min Al-Mulk review!",
      chapterId: 67,
    });

    expect(room.nudges[0].toName).toBe("Kaif");
    const board = computeRoomLeaderboard(room);
    expect(board[0].member.name).toBe("Faisal");
    expect(board[0].rank).toBe(1);
    expect(board[0].gapToLeader).toBe(0);
    expect(board[1].member.name).toBe("Kaif");
    expect(board[1].gapToLeader).toBeGreaterThan(0);

    room = removeRoomMember(room, "Kaif");
    expect(room.members).toHaveLength(1);
    expect(room.members[0].name).toBe("Faisal");
  });
});

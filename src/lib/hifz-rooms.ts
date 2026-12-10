export type CompetitionMetric = "score" | "mastered" | "drops";

export interface RoomMember {
  id: string;
  name: string;
  activeSurah: string;
  ayahsMastered: number;
  drops: number;
  treesPlanted: number;
  streakDays: number;
  examAccuracy: number;
  updatedAt: string;
}

export interface RoomNudge {
  id: string;
  fromName: string;
  toName: string;
  message: string;
  chapterId: number;
  createdAt: string;
}

export interface RoomCompetition {
  id: string;
  title: string;
  metric: CompetitionMetric;
  targetValue: number;
  endsLabel: string;
}

export interface HifzRoomState {
  id: string;
  name: string;
  competition: RoomCompetition;
  members: RoomMember[];
  nudges: RoomNudge[];
  updatedAt: string;
}

export interface LeaderboardEntry {
  member: RoomMember;
  rank: number;
  score: number;
  metricValue: number;
  gapToLeader: number;
  progressPercent: number;
  podiumTier: 1 | 2 | 3 | null;
}

export const NUDGE_PRESETS = [
  "5 min of Al-Mulk review together?",
  "Protect your streak today — 1 ayah counts!",
  "Almost at your next Jannah Oasis tree!",
  "Challenge: beat my score in Memory Exam!",
] as const;

export function normalizeRoomId(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return cleaned || "ramadan-hifz-room";
}

export function formatRoomTitle(roomId: string): string {
  return roomId
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function normalizeMemberId(name: string): string {
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  return cleaned || "guest-memorizer";
}

export function calculateMemberScore(member: RoomMember): number {
  return (
    Math.max(0, member.ayahsMastered) * 10 +
    Math.max(0, member.drops) +
    Math.max(0, member.streakDays) * 5 +
    Math.round(Math.max(0, Math.min(100, member.examAccuracy)) / 10)
  );
}

export function createSeededRoom(
  roomId = "ramadan-hifz-room",
  roomName?: string,
): HifzRoomState {
  const safeId = normalizeRoomId(roomId);
  const now = new Date().toISOString();

  return {
    id: safeId,
    name: roomName?.trim() || formatRoomTitle(safeId) || "Ramadan Hifz Room",
    competition: {
      id: `comp-${safeId}`,
      title: "7-Day Hifz Consistency Sprint",
      metric: "score",
      targetValue: 300,
      endsLabel: "Ends Sunday",
    },
    members: [],
    nudges: [],
    updatedAt: now,
  };
}

export function removeRoomMember(
  room: HifzRoomState,
  memberNameOrId: string,
): HifzRoomState {
  const targetId = normalizeMemberId(memberNameOrId);
  const filtered = room.members.filter(
    (m) => m.id !== targetId && m.id !== memberNameOrId,
  );
  if (filtered.length === room.members.length) {
    return room;
  }
  return {
    ...room,
    members: filtered,
    updatedAt: new Date().toISOString(),
  };
}

export function upsertRoomMember(
  room: HifzRoomState,
  input: Omit<RoomMember, "id" | "updatedAt">,
): HifzRoomState {
  const cleanName = input.name.trim() || "Guest Memorizer";
  const id = normalizeMemberId(cleanName);
  const now = new Date().toISOString();

  const updatedMember: RoomMember = {
    id,
    name: cleanName,
    activeSurah: input.activeSurah.trim() || "Al-Mulk",
    ayahsMastered: Math.max(0, Math.floor(input.ayahsMastered)),
    drops: Math.max(0, Math.floor(input.drops)),
    treesPlanted: Math.max(0, Math.floor(input.treesPlanted)),
    streakDays: Math.max(0, Math.floor(input.streakDays)),
    examAccuracy: Math.max(0, Math.min(100, Math.round(input.examAccuracy))),
    updatedAt: now,
  };

  const exists = room.members.some((m) => m.id === id);
  const members = exists
    ? room.members.map((m) => (m.id === id ? updatedMember : m))
    : [updatedMember, ...room.members];

  return {
    ...room,
    members: members.slice(0, 30),
    updatedAt: now,
  };
}

export function appendRoomNudge(
  room: HifzRoomState,
  nudge: { fromName: string; toName: string; message: string; chapterId?: number },
): HifzRoomState {
  const cleanMsg = nudge.message.trim().slice(0, 160);
  if (!cleanMsg) return room;

  const entry: RoomNudge = {
    id: `nudge-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    fromName: nudge.fromName.trim() || "Friend",
    toName: nudge.toName.trim() || "Everyone",
    message: cleanMsg,
    chapterId: Math.max(1, Math.min(114, Math.floor(nudge.chapterId ?? 67))),
    createdAt: new Date().toISOString(),
  };

  return {
    ...room,
    nudges: [entry, ...room.nudges].slice(0, 25),
    updatedAt: entry.createdAt,
  };
}

export function computeRoomLeaderboard(room: HifzRoomState): LeaderboardEntry[] {
  const metric = room.competition.metric;
  const enriched = room.members.map((member) => {
    const score = calculateMemberScore(member);
    const metricValue =
      metric === "mastered"
        ? member.ayahsMastered
        : metric === "drops"
          ? member.drops
          : score;
    return { member, score, metricValue };
  });

  enriched.sort((a, b) => b.metricValue - a.metricValue || b.score - a.score);
  const leaderValue = enriched[0]?.metricValue ?? 0;
  const targetDenominator = Math.max(1, leaderValue, room.competition.targetValue || 1);

  return enriched.map((item, idx) => ({
    member: item.member,
    rank: idx + 1,
    score: item.score,
    metricValue: item.metricValue,
    gapToLeader: Math.max(0, leaderValue - item.metricValue),
    progressPercent: Math.min(100, Math.round((item.metricValue / targetDenominator) * 100)),
    podiumTier: idx === 0 ? 1 : idx === 1 ? 2 : idx === 2 ? 3 : null,
  }));
}

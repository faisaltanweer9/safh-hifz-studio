import { getJuzStartChapterId, JUZ_SUMMARY_RANGES } from "@/lib/hifz-engine";

export type CircleType = "learning" | "khatam";
export type CircleRole = "owner" | "member";
export type LearningObjective = "daily-activity" | "daily-hifz" | "revision";
export type KhatamSliceStatus = "available" | "claimed" | "completed";
export type CirclePersistenceMode = "redis" | "file" | "memory" | "unavailable";

export const DEFAULT_CIRCLE_CAPACITY = 30;
export const MIN_CIRCLE_CAPACITY = 2;
export const MAX_CIRCLE_CAPACITY = 60;

export const ENCOURAGEMENT_PRESETS = [
  {
    id: "ease",
    label: "May Allah make your Quran journey easy.",
  },
  {
    id: "consistency",
    label: "May Allah grant us consistency.",
  },
  {
    id: "one-ayah",
    label: "Keep going, one ayah at a time.",
  },
  {
    id: "barakah",
    label: "May Allah put barakah in your efforts.",
  },
] as const;

export type EncouragementPresetId = (typeof ENCOURAGEMENT_PRESETS)[number]["id"];

export const LEARNING_OBJECTIVE_LABELS: Record<LearningObjective, string> = {
  "daily-activity": "Shared daily Quran engagement",
  "daily-hifz": "Shared daily memorisation",
  revision: "Consistent Quran revision",
};

export interface SharedDayPresence {
  dateKey: string;
  active: boolean;
}

export interface SharedProgressSnapshot {
  dateKey: string;
  qualifiedToday: boolean;
  completedDaysThisWeek: number;
  trailing7Days?: SharedDayPresence[];
  focusAreaLabel: string;
  updatedAt: string;
}

export interface CircleMemberRecord {
  actorId: string;
  memberHandle: string;
  displayName: string;
  initials: string;
  role: CircleRole;
  joinedAt: string;
  shareProgress: boolean;
  encouragementMuted: boolean;
  sharedSnapshot: SharedProgressSnapshot | null;
}

export interface CircleInviteRecord {
  code: string;
  status: "active" | "revoked";
  createdAt: string;
  expiresAt: string | null;
  usesCount: number;
}

export interface KhatamSliceRecord {
  juz: number;
  label: string;
  range: string;
  startChapterId: number;
  status: KhatamSliceStatus;
  holderActorId: string | null;
  holderHandle: string | null;
  holderName: string | null;
  holderInitials: string | null;
  updatedAt: string | null;
  completedAt: string | null;
}

export interface KhatamRoundRecord {
  roundId: string;
  roundNumber: number;
  startedAt: string;
  completedAt: string | null;
  slices: KhatamSliceRecord[];
}

export interface CircleEncouragementRecord {
  id: string;
  presetId: EncouragementPresetId;
  message: string;
  fromActorId: string;
  fromHandle: string;
  fromInitials: string;
  toHandle: string | "all";
  toLabel: string;
  createdAt: string;
}

export interface CircleRecord {
  id: string;
  version: number;
  name: string;
  description: string;
  type: CircleType;
  privacy: "private";
  maxMembers: number;
  ownerActorId: string;
  goalLabel: string;
  learningObjective: LearningObjective;
  targetDate: string | null;
  invite: CircleInviteRecord;
  members: CircleMemberRecord[];
  khatam: {
    activeRoundId: string;
    rounds: KhatamRoundRecord[];
  } | null;
  encouragements: CircleEncouragementRecord[];
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Strict sanitized preview visible before joining — zero private member data. */
export interface PublicInvitePreview {
  circleId: string;
  name: string;
  description: string;
  type: CircleType;
  privacy: "private";
  goalLabel: string;
  learningObjective: LearningObjective;
  targetDate: string | null;
  memberCount: number;
  maxMembers: number;
  isFull: boolean;
  isAlreadyMember: boolean;
  inviteStatus: "active" | "revoked" | "expired";
}

export interface AuthorizedMemberView {
  memberHandle: string;
  isMe: boolean;
  displayName: string;
  initials: string;
  role: CircleRole;
  joinedAt: string;
  shareProgress: boolean;
  sharedSnapshot: SharedProgressSnapshot | null;
}

export interface AuthorizedKhatamSliceView {
  juz: number;
  label: string;
  range: string;
  startChapterId: number;
  status: KhatamSliceStatus;
  holderHandle: string | null;
  holderName: string | null;
  holderInitials: string | null;
  claimedByMe: boolean;
  updatedAt: string | null;
  completedAt: string | null;
}

export interface AuthorizedKhatamRoundView {
  roundId: string;
  roundNumber: number;
  startedAt: string;
  completedAt: string | null;
  completedCount: number;
  claimedCount: number;
  availableCount: number;
  slices: AuthorizedKhatamSliceView[];
}

export interface AuthorizedEncouragementView {
  id: string;
  presetId: EncouragementPresetId;
  message: string;
  fromHandle: string;
  fromInitials: string;
  toHandle: string | "all";
  toLabel: string;
  createdAt: string;
}

export interface AuthorizedCircleView {
  id: string;
  version: number;
  name: string;
  description: string;
  type: CircleType;
  privacy: "private";
  maxMembers: number;
  goalLabel: string;
  learningObjective: LearningObjective;
  targetDate: string | null;
  archived: boolean;
  myRole: CircleRole;
  myMemberHandle: string;
  myDisplayName: string;
  myShareProgress: boolean;
  myEncouragementMuted: boolean;
  invite: {
    status: "active" | "revoked" | "expired";
    code: string | null;
    expiresAt: string | null;
    usesCount: number;
    canManage: boolean;
  };
  members: AuthorizedMemberView[];
  khatam: {
    activeRoundId: string;
    rounds: AuthorizedKhatamRoundView[];
  } | null;
  encouragements: AuthorizedEncouragementView[];
  stats: {
    memberCount: number;
    sharedActiveTodayCount: number;
    sharedActiveWeekCount: number;
    khatamCompletedCount: number;
    khatamClaimedCount: number;
    khatamAvailableCount: number;
    myAssignedJuz: number[];
    myCompletedJuzCount: number;
  };
  createdAt: string;
  updatedAt: string;
}

/** Minimal sanitized summary surfaced on /today without exposing private peer state. */
export interface CircleTodayCommitment {
  circleId: string;
  circleName: string;
  circleType: CircleType;
  goalLabel: string;
  memberCount: number;
  myNextAssignedJuz: number | null;
  myAssignedStartChapterId: number | null;
  khatamCompletedCount: number;
  sharedActiveTodayCount: number;
}

export function createInitialKhatamSlices(): KhatamSliceRecord[] {
  return JUZ_SUMMARY_RANGES.map(([range, label], index) => {
    const juz = index + 1;
    return {
      juz,
      label,
      range,
      startChapterId: getJuzStartChapterId(juz),
      status: "available",
      holderActorId: null,
      holderHandle: null,
      holderName: null,
      holderInitials: null,
      updatedAt: null,
      completedAt: null,
    };
  });
}

export function isInviteExpired(invite: CircleInviteRecord, now = new Date()): boolean {
  if (!invite.expiresAt) return false;
  const expiryMs = Date.parse(invite.expiresAt);
  return Number.isFinite(expiryMs) && now.getTime() > expiryMs;
}

export function getEffectiveInviteStatus(
  invite: CircleInviteRecord,
  now = new Date(),
): "active" | "revoked" | "expired" {
  if (invite.status === "revoked") return "revoked";
  if (isInviteExpired(invite, now)) return "expired";
  return "active";
}

export function toPublicInvitePreview(
  circle: CircleRecord,
  viewerActorId: string | null,
): PublicInvitePreview {
  const isMember = Boolean(
    viewerActorId && circle.members.some((member) => member.actorId === viewerActorId),
  );
  return {
    circleId: circle.id,
    name: circle.name,
    description: circle.description,
    type: circle.type,
    privacy: "private",
    goalLabel: circle.goalLabel,
    learningObjective: circle.learningObjective,
    targetDate: circle.targetDate,
    memberCount: circle.members.length,
    maxMembers: circle.maxMembers,
    isFull: circle.members.length >= circle.maxMembers,
    isAlreadyMember: isMember,
    inviteStatus: getEffectiveInviteStatus(circle.invite),
  };
}

export function toAuthorizedCircleView(
  circle: CircleRecord,
  actorId: string,
): AuthorizedCircleView | null {
  const me = circle.members.find((member) => member.actorId === actorId);
  if (!me) {
    return null;
  }

  const isOwner = me.role === "owner" && circle.ownerActorId === actorId;
  const inviteStatus = getEffectiveInviteStatus(circle.invite);

  const sanitizedMembers: AuthorizedMemberView[] = circle.members.map((member) => ({
    memberHandle: member.memberHandle,
    isMe: member.actorId === actorId,
    displayName: member.displayName,
    initials: member.initials,
    role: member.role,
    joinedAt: member.joinedAt,
    shareProgress: member.shareProgress,
    // Respect participant privacy: never expose progress if shareProgress is opted out
    sharedSnapshot: member.shareProgress ? member.sharedSnapshot : null,
  }));

  const rounds: AuthorizedKhatamRoundView[] =
    circle.khatam?.rounds.map((round) => {
      const slices: AuthorizedKhatamSliceView[] = round.slices.map((slice) => ({
        juz: slice.juz,
        label: slice.label,
        range: slice.range,
        startChapterId: slice.startChapterId,
        status: slice.status,
        holderHandle: slice.holderHandle,
        holderName: slice.holderName,
        holderInitials: slice.holderInitials,
        claimedByMe: slice.holderActorId === actorId,
        updatedAt: slice.updatedAt,
        completedAt: slice.completedAt,
      }));
      const completedCount = slices.filter((s) => s.status === "completed").length;
      const claimedCount = slices.filter((s) => s.status === "claimed").length;
      return {
        roundId: round.roundId,
        roundNumber: round.roundNumber,
        startedAt: round.startedAt,
        completedAt: round.completedAt,
        completedCount,
        claimedCount,
        availableCount: 30 - completedCount - claimedCount,
        slices,
      };
    }) ?? [];

  const activeRound =
    rounds.find((round) => round.roundId === circle.khatam?.activeRoundId) ??
    rounds[rounds.length - 1] ??
    null;

  const myAssignedJuz = activeRound
    ? activeRound.slices
        .filter((slice) => slice.claimedByMe && slice.status === "claimed")
        .map((slice) => slice.juz)
    : [];

  const myCompletedJuzCount = activeRound
    ? activeRound.slices.filter((slice) => slice.claimedByMe && slice.status === "completed").length
    : 0;

  const visibleEncouragements: AuthorizedEncouragementView[] = me.encouragementMuted
    ? []
    : circle.encouragements
        .filter((item) => item.toHandle === "all" || item.toHandle === me.memberHandle || item.fromActorId === actorId)
        .map((item) => ({
          id: item.id,
          presetId: item.presetId,
          message: item.message,
          fromHandle: item.fromHandle,
          fromInitials: item.fromInitials,
          toHandle: item.toHandle,
          toLabel: item.toLabel,
          createdAt: item.createdAt,
        }));

  const sharedActiveTodayCount = sanitizedMembers.filter(
    (m) => m.shareProgress && m.sharedSnapshot?.qualifiedToday,
  ).length;
  const sharedActiveWeekCount = sanitizedMembers.filter(
    (m) => m.shareProgress && (m.sharedSnapshot?.completedDaysThisWeek ?? 0) > 0,
  ).length;

  return {
    id: circle.id,
    version: circle.version,
    name: circle.name,
    description: circle.description,
    type: circle.type,
    privacy: "private",
    maxMembers: circle.maxMembers,
    goalLabel: circle.goalLabel,
    learningObjective: circle.learningObjective,
    targetDate: circle.targetDate,
    archived: circle.archived,
    myRole: me.role,
    myMemberHandle: me.memberHandle,
    myDisplayName: me.displayName,
    myShareProgress: me.shareProgress,
    myEncouragementMuted: me.encouragementMuted,
    invite: {
      status: inviteStatus,
      code: isOwner ? circle.invite.code : null,
      expiresAt: circle.invite.expiresAt,
      usesCount: circle.invite.usesCount,
      canManage: isOwner,
    },
    members: sanitizedMembers,
    khatam:
      circle.khatam && activeRound
        ? {
            activeRoundId: activeRound.roundId,
            rounds,
          }
        : null,
    encouragements: visibleEncouragements,
    stats: {
      memberCount: circle.members.length,
      sharedActiveTodayCount,
      sharedActiveWeekCount,
      khatamCompletedCount: activeRound?.completedCount ?? 0,
      khatamClaimedCount: activeRound?.claimedCount ?? 0,
      khatamAvailableCount: activeRound?.availableCount ?? 30,
      myAssignedJuz,
      myCompletedJuzCount,
    },
    createdAt: circle.createdAt,
    updatedAt: circle.updatedAt,
  };
}

export function toCircleTodayCommitment(
  circle: AuthorizedCircleView,
): CircleTodayCommitment {
  const firstAssigned = circle.stats.myAssignedJuz[0] ?? null;
  return {
    circleId: circle.id,
    circleName: circle.name,
    circleType: circle.type,
    goalLabel: circle.goalLabel,
    memberCount: circle.stats.memberCount,
    myNextAssignedJuz: firstAssigned,
    myAssignedStartChapterId:
      firstAssigned !== null ? getJuzStartChapterId(firstAssigned) : null,
    khatamCompletedCount: circle.stats.khatamCompletedCount,
    sharedActiveTodayCount: circle.stats.sharedActiveTodayCount,
  };
}

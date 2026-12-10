import { NextRequest, NextResponse } from "next/server";

import {
  appendRoomNudge,
  type CompetitionMetric,
  normalizeRoomId,
  removeRoomMember,
  upsertRoomMember,
} from "@/lib/hifz-rooms";
import { getOrCreateRoom, saveRoomState } from "@/lib/rooms-store";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ roomId: string }> },
) {
  const { roomId: rawRoomId } = await context.params;
  const roomId = normalizeRoomId(rawRoomId);
  const roomName = req.nextUrl.searchParams.get("name") || undefined;
  const { room, persistence } = await getOrCreateRoom(roomId, roomName);

  return NextResponse.json({
    ok: true,
    room,
    persistence,
  });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ roomId: string }> },
) {
  try {
    const { roomId: rawRoomId } = await context.params;
    const roomId = normalizeRoomId(rawRoomId);
    const body = (await req.json()) as {
      action?:
        | "create-room"
        | "sync-member"
        | "leave-member"
        | "nudge"
        | "set-competition";
      roomName?: string;
      member?: {
        name?: string;
        activeSurah?: string;
        ayahsMastered?: number;
        drops?: number;
        treesPlanted?: number;
        streakDays?: number;
        examAccuracy?: number;
      };
      memberName?: string;
      nudge?: {
        fromName?: string;
        toName?: string;
        message?: string;
        chapterId?: number;
      };
      competition?: {
        title?: string;
        metric?: CompetitionMetric;
        targetValue?: number;
        endsLabel?: string;
      };
    };

    const { room: currentRoom } = await getOrCreateRoom(roomId, body.roomName);
    let updated = currentRoom;

    if (body.action === "create-room") {
      if (body.roomName && body.roomName.trim()) {
        updated = {
          ...updated,
          name: body.roomName.trim().slice(0, 60),
          updatedAt: new Date().toISOString(),
        };
      }
      if (body.member && body.member.name?.trim()) {
        updated = upsertRoomMember(updated, {
          name: body.member.name,
          activeSurah: body.member.activeSurah || "Al-Mulk",
          ayahsMastered: Number(body.member.ayahsMastered ?? 0),
          drops: Number(body.member.drops ?? 0),
          treesPlanted: Number(body.member.treesPlanted ?? 0),
          streakDays: Number(body.member.streakDays ?? 0),
          examAccuracy: Number(body.member.examAccuracy ?? 100),
        });
      }
    } else if (body.action === "sync-member" && body.member) {
      if (body.roomName && body.roomName.trim() && updated.members.length === 0) {
        updated = {
          ...updated,
          name: body.roomName.trim().slice(0, 60),
        };
      }
      updated = upsertRoomMember(updated, {
        name: body.member.name || "Guest Memorizer",
        activeSurah: body.member.activeSurah || "Al-Mulk",
        ayahsMastered: Number(body.member.ayahsMastered ?? 0),
        drops: Number(body.member.drops ?? 0),
        treesPlanted: Number(body.member.treesPlanted ?? 0),
        streakDays: Number(body.member.streakDays ?? 0),
        examAccuracy: Number(body.member.examAccuracy ?? 100),
      });
    } else if (body.action === "leave-member" && body.memberName) {
      updated = removeRoomMember(updated, body.memberName);
    } else if (body.action === "nudge" && body.nudge) {
      updated = appendRoomNudge(updated, {
        fromName: body.nudge.fromName || "Friend",
        toName: body.nudge.toName || "Everyone",
        message: body.nudge.message || "",
        chapterId: body.nudge.chapterId,
      });
    } else if (body.action === "set-competition" && body.competition) {
      updated = {
        ...updated,
        competition: {
          ...updated.competition,
          title:
            body.competition.title?.trim() || updated.competition.title,
          metric: body.competition.metric || updated.competition.metric,
          targetValue: Math.max(
            10,
            Math.floor(
              Number(
                body.competition.targetValue ??
                  updated.competition.targetValue,
              ),
            ),
          ),
          endsLabel:
            body.competition.endsLabel?.trim() ||
            updated.competition.endsLabel,
        },
        updatedAt: new Date().toISOString(),
      };
    }

    const persistence = await saveRoomState(updated);
    return NextResponse.json({
      ok: true,
      room: updated,
      persistence,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to update room",
      },
      { status: 400 },
    );
  }
}

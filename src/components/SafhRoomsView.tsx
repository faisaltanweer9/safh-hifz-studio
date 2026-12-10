"use client";

import Image from "next/image";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import useSWR from "swr";
import {
  BellRing,
  Check,
  Copy,
  Flame,
  LogOut,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";

import styles from "@/components/starter-shell.module.css";
import {
  type CompetitionMetric,
  computeRoomLeaderboard,
  type HifzRoomState,
  normalizeMemberId,
  normalizeRoomId,
  NUDGE_PRESETS,
} from "@/lib/hifz-rooms";

const SAVED_ROOMS_KEY = "safh_saved_rooms_v1";

interface SavedRoomRef {
  id: string;
  name: string;
}

interface SafhRoomsViewProps {
  roomId: string;
  onChangeRoomId: (roomId: string) => void;
  participantName: string;
  onChangeParticipantName: (name: string) => void;
  activeSurahTitle: string;
  ayahsMastered: number;
  totalDrops: number;
  treesPlanted: number;
  streakDays: number;
  examAccuracy: number;
  onOpenHifzStudio: (chapterId?: number) => void;
  onNotice: (message: string, type?: "success" | "error") => void;
  stylesMap: typeof styles;
}

interface RoomApiResponse {
  ok: boolean;
  persistence: "redis" | "file" | "memory";
  room: HifzRoomState;
}

async function fetchRoom(url: string): Promise<RoomApiResponse> {
  const res = await fetch(url, { cache: "no-store" });
  const data = (await res.json()) as RoomApiResponse;
  if (!res.ok) {
    throw new Error("Unable to load Friend Hifz Room.");
  }
  return data;
}

function readSavedRooms(): SavedRoomRef[] {
  try {
    const raw = localStorage.getItem(SAVED_ROOMS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter(
          (item): item is SavedRoomRef =>
            Boolean(item && typeof item.id === "string" && typeof item.name === "string"),
        )
      : [];
  } catch {
    return [];
  }
}

export default function SafhRoomsView({
  roomId,
  onChangeRoomId,
  participantName,
  onChangeParticipantName,
  activeSurahTitle,
  ayahsMastered,
  totalDrops,
  treesPlanted,
  streakDays,
  examAccuracy,
  onOpenHifzStudio,
  onNotice,
  stylesMap,
}: SafhRoomsViewProps) {
  const cleanRoomId = normalizeRoomId(roomId);
  const [urlRoomName, setUrlRoomName] = useState("");

  const roomApiUrl = useMemo(() => {
    const params = new URLSearchParams();
    if (urlRoomName) {
      params.set("name", urlRoomName);
    }
    const qs = params.toString();
    return `/api/rooms/${encodeURIComponent(cleanRoomId)}${qs ? `?${qs}` : ""}`;
  }, [cleanRoomId, urlRoomName]);

  const { data, isLoading, mutate } = useSWR<RoomApiResponse>(
    roomApiUrl,
    fetchRoom,
    { refreshInterval: 6000 },
  );

  const [roomInput, setRoomInput] = useState("");
  const [savedRooms, setSavedRooms] = useState<SavedRoomRef[]>([]);

  useEffect(() => {
    setSavedRooms(readSavedRooms());
    if (typeof window !== "undefined") {
      const nameParam = new URLSearchParams(window.location.search).get("name")?.trim() || "";
      if (nameParam) {
        setUrlRoomName(nameParam);
      }
    }
  }, []);
  const [syncing, setSyncing] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [nudgeTarget, setNudgeTarget] = useState("Everyone");
  const [nudgeMessage, setNudgeMessage] = useState<string>(NUDGE_PRESETS[0]);
  const [showNudgeBox, setShowNudgeBox] = useState(false);
  const [showChallengeForm, setShowChallengeForm] = useState(false);
  const [challengeTitle, setChallengeTitle] = useState("Al-Mulk & Consistency Sprint");
  const [challengeMetric, setChallengeMetric] = useState<CompetitionMetric>("score");
  const [challengeTarget, setChallengeTarget] = useState("250");
  const lastAutoSyncSignatureRef = useRef<string>("");

  const room = data?.room;
  const persistence = data?.persistence ?? "file";
  const leaderboard = useMemo(
    () => (room ? computeRoomLeaderboard(room) : []),
    [room],
  );
  const myMemberId = normalizeMemberId(participantName);
  const myEntry = leaderboard.find((entry) => entry.member.id === myMemberId);
  const isJoinedInRoom = Boolean(myEntry);
  const latestNudge = room?.nudges[0] ?? null;

  const rememberRoom = useCallback((id: string, name: string) => {
    setSavedRooms((prev) => {
      const next = [
        { id, name },
        ...prev.filter((item) => item.id !== id),
      ].slice(0, 6);
      try {
        localStorage.setItem(SAVED_ROOMS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  useEffect(() => {
    if (room?.id && room?.name) {
      rememberRoom(room.id, room.name);
    }
  }, [room?.id, room?.name, rememberRoom]);

  const postRoomAction = useCallback(
    async (
      targetRoomId: string,
      payload: Record<string, unknown>,
    ): Promise<RoomApiResponse | null> => {
      try {
        const res = await fetch(
          `/api/rooms/${encodeURIComponent(targetRoomId)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          },
        );
        const result = (await res.json()) as RoomApiResponse;
        if (!res.ok) {
          throw new Error("Room update failed");
        }
        if (targetRoomId === cleanRoomId) {
          await mutate(result, { revalidate: false });
        }
        return result;
      } catch (err) {
        onNotice(
          err instanceof Error ? err.message : "Could not update friend room.",
          "error",
        );
        return null;
      }
    },
    [cleanRoomId, mutate, onNotice],
  );

  useEffect(() => {
    if (!room || !isJoinedInRoom) return;
    const signature = [
      cleanRoomId,
      participantName.trim(),
      activeSurahTitle,
      ayahsMastered,
      totalDrops,
      treesPlanted,
      streakDays,
      examAccuracy,
    ].join("|");

    if (lastAutoSyncSignatureRef.current === signature) return;
    lastAutoSyncSignatureRef.current = signature;

    void postRoomAction(cleanRoomId, {
      action: "sync-member",
      member: {
        name: participantName,
        activeSurah: activeSurahTitle,
        ayahsMastered,
        drops: totalDrops,
        treesPlanted,
        streakDays,
        examAccuracy,
      },
    });
  }, [
    room,
    isJoinedInRoom,
    cleanRoomId,
    participantName,
    activeSurahTitle,
    ayahsMastered,
    totalDrops,
    treesPlanted,
    streakDays,
    examAccuracy,
    postRoomAction,
  ]);

  const handleSyncMe = async () => {
    setSyncing(true);
    const res = await postRoomAction(cleanRoomId, {
      action: "sync-member",
      roomName: urlRoomName || undefined,
      member: {
        name: participantName,
        activeSurah: activeSurahTitle,
        ayahsMastered,
        drops: totalDrops,
        treesPlanted,
        streakDays,
        examAccuracy,
      },
    });
    setSyncing(false);
    if (res) {
      onNotice(`Synced ${participantName} to ${res.room.name}.`, "success");
    }
  };

  const handleCreateOrJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawInput = roomInput.trim();
    if (!rawInput) return;

    const targetId = normalizeRoomId(rawInput);
    const prettyName = rawInput.includes("-") ? undefined : rawInput.slice(0, 60);

    setSyncing(true);
    const res = await postRoomAction(targetId, {
      action: "create-room",
      roomName: prettyName,
      member: {
        name: participantName,
        activeSurah: activeSurahTitle,
        ayahsMastered,
        drops: totalDrops,
        treesPlanted,
        streakDays,
        examAccuracy,
      },
    });
    setSyncing(false);

    if (res) {
      rememberRoom(res.room.id, res.room.name);
      onChangeRoomId(res.room.id);
      setRoomInput("");
      if (typeof window !== "undefined") {
        const nextUrl = new URL(window.location.href);
        nextUrl.searchParams.set("room", res.room.id);
        nextUrl.searchParams.set("name", res.room.name);
        window.history.replaceState({}, "", nextUrl.toString());
      }
      onNotice(
        `Opened room "${res.room.name}" — share the invite link with friends!`,
        "success",
      );
    }
  };

  const handleLeaveRoom = async () => {
    if (!isJoinedInRoom) return;
    setSyncing(true);
    const res = await postRoomAction(cleanRoomId, {
      action: "leave-member",
      memberName: participantName,
    });
    setSyncing(false);
    if (res) {
      onNotice(`Left ${res.room.name}.`, "success");
    }
  };

  const handleCopyInvite = async () => {
    if (typeof window === "undefined") return;
    const url = new URL("/circles", window.location.origin);
    url.searchParams.set("room", cleanRoomId);
    if (room?.name) {
      url.searchParams.set("name", room.name);
    }
    try {
      await navigator.clipboard.writeText(url.toString());
      setCopiedInvite(true);
      onNotice("Friend room invite link copied!", "success");
      setTimeout(() => setCopiedInvite(false), 2200);
    } catch {
      onNotice("Could not copy link automatically.", "error");
    }
  };

  const handleSendNudge = async (target: string, msg?: string) => {
    const finalMsg = (msg ?? nudgeMessage).trim();
    if (!finalMsg) return;
    const res = await postRoomAction(cleanRoomId, {
      action: "nudge",
      nudge: {
        fromName: participantName,
        toName: target,
        message: finalMsg,
        chapterId: 67,
      },
    });
    if (res) {
      onNotice(`Sent Barakah nudge to ${target}!`, "success");
      setShowNudgeBox(false);
    }
  };

  const handleSaveChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await postRoomAction(cleanRoomId, {
      action: "set-competition",
      competition: {
        title: challengeTitle.trim() || "Ramadan Hifz Sprint",
        metric: challengeMetric,
        targetValue: Number(challengeTarget) || 250,
        endsLabel: "This Week",
      },
    });
    if (res) {
      setShowChallengeForm(false);
      onNotice("Room competition updated!", "success");
    }
  };

  const maxMastered = Math.max(
    1,
    ...(room?.members.map((m) => m.ayahsMastered) ?? [1]),
  );

  const persistenceLabel =
    persistence === "redis"
      ? "Live multi-device sync"
      : persistence === "file"
        ? "Saved on this device"
        : "Shared on this server";

  return (
    <div className={stylesMap.studioStack}>
      {/* Room Hero */}
      <section className={stylesMap.heroCard}>
        <div className={stylesMap.heroTopGrid}>
          <div className={stylesMap.heroTitleCol}>
            <div className={stylesMap.pageBrandHeader}>
              <Image
                unoptimized
                src="/safh-logo.png"
                alt="Safh logo"
                width={26}
                height={26}
                className={stylesMap.pageBrandLogo}
              />
              <span className={stylesMap.eyebrowPill}>
                REAL FRIEND HIFZ ROOM · {cleanRoomId.toUpperCase()}
              </span>
            </div>
            <h1 className={stylesMap.heroTitle}>
              {room?.name ?? "Loading Friend Room..."}
            </h1>
            <p className={stylesMap.heroSubtitle}>
              Create a real room with your study partner, compare ayahs side-by-side,
              and send 1-tap Barakah nudges ({persistenceLabel}).
            </p>
          </div>

          <div className={stylesMap.heroMetricGrid}>
            <div className={stylesMap.metricTile}>
              <span className={stylesMap.metricLabel}>YOUR RANK</span>
              <strong className={stylesMap.metricValue}>
                {myEntry ? `#${myEntry.rank}` : "Open"}
              </strong>
              <span className={stylesMap.muted} style={{ fontSize: "0.75rem" }}>
                {myEntry
                  ? myEntry.gapToLeader === 0
                    ? "Leading room"
                    : `${myEntry.gapToLeader} pts to #1`
                  : "Join below"}
              </span>
            </div>
            <div className={stylesMap.metricTile}>
              <span className={stylesMap.metricLabel}>MASTERED</span>
              <strong className={stylesMap.metricValue}>{ayahsMastered}</strong>
              <span className={stylesMap.muted} style={{ fontSize: "0.75rem" }}>
                {activeSurahTitle}
              </span>
            </div>
            <div className={stylesMap.metricTile}>
              <span className={stylesMap.metricLabel}>FRIENDS</span>
              <strong className={stylesMap.metricValue}>
                {room?.members.length ?? 0}
              </strong>
              <span className={stylesMap.muted} style={{ fontSize: "0.75rem" }}>
                {room?.nudges.length ?? 0} nudges
              </span>
            </div>
          </div>
        </div>

        {/* Create / Join Controls */}
        <form className={stylesMap.circleToolbarGrid} onSubmit={handleCreateOrJoinRoom}>
          <label className={stylesMap.circleFieldGroup}>
            <span className={stylesMap.controlLabel}>Your Name</span>
            <input
              className={stylesMap.textInputWide}
              value={participantName}
              onChange={(e) => onChangeParticipantName(e.target.value)}
              placeholder="e.g. Faisal"
            />
          </label>

          <div className={stylesMap.circleCreateForm}>
            <input
              className={stylesMap.textInputWide}
              value={roomInput}
              onChange={(e) => setRoomInput(e.target.value)}
              placeholder="Room name or code (e.g. Faisal & Kaif)..."
              aria-label="Room name or code"
            />
            <button
              type="submit"
              className={stylesMap.secondaryCta}
              disabled={syncing || !roomInput.trim()}
            >
              <Plus size={14} /> Create / Join
            </button>
            <button
              type="button"
              className={stylesMap.secondaryCta}
              onClick={handleSyncMe}
              disabled={syncing}
            >
              <RefreshCw size={14} />{" "}
              {syncing
                ? "Syncing..."
                : isJoinedInRoom
                  ? "Sync My Hifz"
                  : "Join This Room"}
            </button>
            <button
              type="button"
              className={stylesMap.primaryCta}
              onClick={handleCopyInvite}
            >
              {copiedInvite ? <Check size={14} /> : <Copy size={14} />}
              {copiedInvite ? "Copied!" : "Invite Friend"}
            </button>
            {isJoinedInRoom && (
              <button
                type="button"
                className={stylesMap.tinyPill}
                onClick={handleLeaveRoom}
                disabled={syncing}
                title="Leave this room"
              >
                <LogOut size={13} /> Leave
              </button>
            )}
          </div>
        </form>

        {savedRooms.length > 0 && (
          <div className={stylesMap.posterActions} style={{ marginTop: 12 }}>
            <span className={stylesMap.controlLabel}>Your Rooms:</span>
            {savedRooms.map((saved) => (
              <button
                key={saved.id}
                type="button"
                className={
                  saved.id === cleanRoomId
                    ? stylesMap.tinyPillActive
                    : stylesMap.tinyPill
                }
                onClick={() => {
                  onChangeRoomId(saved.id);
                  if (typeof window !== "undefined") {
                    const nextUrl = new URL(window.location.href);
                    nextUrl.searchParams.set("room", saved.id);
                    nextUrl.searchParams.set("name", saved.name);
                    window.history.replaceState({}, "", nextUrl.toString());
                  }
                }}
              >
                {saved.name}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Latest Barakah Nudge Banner */}
      {latestNudge && (
        <div className={stylesMap.nudgeBanner}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <BellRing size={16} />
            <div>
              <strong>
                {latestNudge.fromName} → {latestNudge.toName}:
              </strong>{" "}
              <span>{latestNudge.message}</span>
            </div>
          </div>
          <button
            type="button"
            className={stylesMap.secondaryCta}
            onClick={() => onOpenHifzStudio(latestNudge.chapterId)}
          >
            <Sparkles size={14} /> Open Hifz Studio
          </button>
        </div>
      )}

      {/* Two-Column Progress Comparison & Leaderboard */}
      <div className={stylesMap.khatamGoalGrid}>
        {/* Left: Me vs Friends + Nudges */}
        <section className={stylesMap.controlDeck} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className={stylesMap.sectionHeaderRow} style={{ marginBottom: 0 }}>
            <span className={stylesMap.controlLabel}>
              <Users size={14} style={{ verticalAlign: "text-bottom", marginRight: 5 }} />
              ME VS FRIENDS · HIFZ COMPARISON
            </span>
            <span className={stylesMap.metaTag}>
              {isLoading ? "Syncing..." : `${room?.members.length ?? 0} joined`}
            </span>
          </div>

          {!room || room.members.length === 0 ? (
            <div className={stylesMap.roomMemberCard}>
              <strong>Your real room is ready</strong>
              <p className={stylesMap.muted} style={{ fontSize: "0.86rem" }}>
                Click <strong>Join This Room</strong> above (or create a custom
                room like &ldquo;Faisal &amp; Kaif&rdquo;), then share the{" "}
                <strong>Invite Friend</strong> link. Only real friends who join
                appear here.
              </p>
              <div className={stylesMap.posterActions}>
                <button
                  type="button"
                  className={stylesMap.primaryCta}
                  onClick={handleSyncMe}
                  disabled={syncing}
                >
                  Join as {participantName}
                </button>
                <button
                  type="button"
                  className={stylesMap.secondaryCta}
                  onClick={handleCopyInvite}
                >
                  <Copy size={14} /> Copy Invite Link
                </button>
              </div>
            </div>
          ) : (
            <div className={stylesMap.roomMemberList}>
              {room.members.map((member) => {
                const isMe = member.id === myMemberId;
                const pct = Math.min(
                  100,
                  Math.round((member.ayahsMastered / maxMastered) * 100),
                );
                return (
                  <div
                    key={member.id}
                    className={`${stylesMap.roomMemberCard} ${
                      isMe ? stylesMap.roomMemberMe : ""
                    }`}
                  >
                    <div className={stylesMap.sectionHeaderRow} style={{ marginBottom: 0 }}>
                      <div>
                        <strong>
                          {member.name} {isMe ? "(You)" : ""}
                        </strong>
                        <div className={stylesMap.muted} style={{ fontSize: "0.8rem" }}>
                          {member.activeSurah} · {member.ayahsMastered} mastered ·{" "}
                          {member.treesPlanted} trees · {member.streakDays}d streak
                        </div>
                      </div>
                      {!isMe ? (
                        <button
                          type="button"
                          className={stylesMap.tinyActionBtn}
                          onClick={() => {
                            setNudgeTarget(member.name);
                            setShowNudgeBox(true);
                          }}
                        >
                          <BellRing size={12} /> Nudge
                        </button>
                      ) : (
                        <span className={stylesMap.doneTag}>
                          <Check size={12} /> Synced
                        </span>
                      )}
                    </div>

                    <div className={stylesMap.progressTrack}>
                      <div
                        className={stylesMap.progressFill}
                        style={{
                          width: `${Math.max(4, pct)}%`,
                          background: isMe
                            ? "var(--accent-emerald)"
                            : "var(--accent-gold)",
                        }}
                      />
                    </div>
                  </div>
                );
              })}

              {room.members.length === 1 && (
                <div className={stylesMap.roomMemberCard}>
                  <strong>Waiting for your study partner</strong>
                  <p className={stylesMap.muted} style={{ fontSize: "0.84rem" }}>
                    Share the <strong>Invite Friend</strong> link above. As soon
                    as they join, their Hifz progress compares live beside yours.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Nudge Composer */}
          <div className={stylesMap.nudgeComposer}>
            <div className={stylesMap.sectionHeaderRow} style={{ marginBottom: 0 }}>
              <span className={stylesMap.muted} style={{ fontSize: "0.82rem" }}>
                1-Tap Barakah Nudge → <strong>{nudgeTarget}</strong>
              </span>
              <button
                type="button"
                className={stylesMap.tinyPill}
                onClick={() => setShowNudgeBox((v) => !v)}
              >
                {showNudgeBox ? "Hide Custom" : "Custom Nudge"}
              </button>
            </div>

            <div className={stylesMap.posterActions}>
              {NUDGE_PRESETS.slice(0, 2).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={stylesMap.tinyActionBtn}
                  onClick={() => handleSendNudge(nudgeTarget, preset)}
                >
                  <Send size={12} /> {preset}
                </button>
              ))}
            </div>

            {showNudgeBox && (
              <div className={stylesMap.circleCreateForm} style={{ marginTop: 4 }}>
                <input
                  className={stylesMap.textInputWide}
                  value={nudgeMessage}
                  onChange={(e) => setNudgeMessage(e.target.value)}
                  placeholder="Write an encouraging Hifz reminder..."
                />
                <button
                  type="button"
                  className={stylesMap.primaryCta}
                  onClick={() => handleSendNudge(nudgeTarget)}
                >
                  <Send size={13} /> Send
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Right: Competition & Leaderboard */}
        <section className={stylesMap.controlDeck} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className={stylesMap.sectionHeaderRow} style={{ marginBottom: 0 }}>
            <span className={stylesMap.controlLabel}>
              <Trophy size={14} style={{ verticalAlign: "text-bottom", marginRight: 5 }} />
              ROOM COMPETITION
            </span>
            <button
              type="button"
              className={stylesMap.tinyPill}
              onClick={() => setShowChallengeForm((v) => !v)}
            >
              {showChallengeForm ? "Close" : "New Challenge"}
            </button>
          </div>

          {room && (
            <div>
              <strong style={{ fontSize: "1.05rem" }}>
                {room.competition.title}
              </strong>
              <div className={stylesMap.muted} style={{ fontSize: "0.82rem", marginTop: 2 }}>
                Metric: {room.competition.metric} · Target:{" "}
                {room.competition.targetValue} · {room.competition.endsLabel}
              </div>
            </div>
          )}

          {showChallengeForm && (
            <form
              className={stylesMap.roomMemberCard}
              onSubmit={handleSaveChallenge}
            >
              <input
                className={stylesMap.textInputWide}
                value={challengeTitle}
                onChange={(e) => setChallengeTitle(e.target.value)}
                placeholder="Challenge title"
              />
              <div className={stylesMap.circleCreateForm}>
                <select
                  className={stylesMap.textInputWide}
                  value={challengeMetric}
                  onChange={(e) =>
                    setChallengeMetric(e.target.value as CompetitionMetric)
                  }
                >
                  <option value="score">Composite Hifz Score</option>
                  <option value="mastered">Ayahs Mastered</option>
                  <option value="drops">Barakah Drops</option>
                </select>
                <input
                  className={stylesMap.textInputWide}
                  style={{ maxWidth: 110 }}
                  type="number"
                  min={10}
                  value={challengeTarget}
                  onChange={(e) => setChallengeTarget(e.target.value)}
                  placeholder="Target"
                />
                <button type="submit" className={stylesMap.primaryCta}>
                  Launch
                </button>
              </div>
            </form>
          )}

          <div className={stylesMap.roomMemberList}>
            {leaderboard.length === 0 ? (
              <div className={stylesMap.roomMemberCard}>
                <strong>Leaderboard starts once you join</strong>
                <p className={stylesMap.muted} style={{ fontSize: "0.84rem" }}>
                  Rankings automatically compute from Ayahs Mastered, Barakah
                  Drops, Streak Days, and Exam Accuracy.
                </p>
              </div>
            ) : (
              leaderboard.map((entry) => (
                <div key={entry.member.id} className={stylesMap.leaderboardRow}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span
                      className={`${stylesMap.rankBadge} ${
                        entry.podiumTier === 1
                          ? stylesMap.rankGold
                          : entry.podiumTier === 2
                            ? stylesMap.rankSilver
                            : entry.podiumTier === 3
                              ? stylesMap.rankBronze
                              : ""
                      }`}
                    >
                      #{entry.rank}
                    </span>
                    <div>
                      <strong>{entry.member.name}</strong>
                      <div className={stylesMap.muted} style={{ fontSize: "0.78rem" }}>
                        {entry.member.ayahsMastered} mastered ·{" "}
                        {entry.member.drops} drops ·{" "}
                        {entry.member.examAccuracy > 0
                          ? `${entry.member.examAccuracy}% exam`
                          : "No exam yet"}
                      </div>
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <strong>{entry.metricValue} pts</strong>
                    <div className={stylesMap.muted} style={{ fontSize: "0.76rem" }}>
                      {entry.gapToLeader === 0
                        ? "Leader"
                        : `-${entry.gapToLeader}`}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {room && room.nudges.length > 0 && (
            <div className={stylesMap.insightSubSection}>
              <span className={stylesMap.controlLabel}>RECENT NUDGES</span>
              <div className={stylesMap.roomMemberList} style={{ marginTop: 6 }}>
                {room.nudges.slice(0, 4).map((nudge) => (
                  <div key={nudge.id} className={stylesMap.nudgeItem}>
                    <strong>
                      {nudge.fromName} → {nudge.toName}
                    </strong>
                    <div className={stylesMap.muted} style={{ fontSize: "0.82rem" }}>
                      {nudge.message}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className={stylesMap.muted} style={{ fontSize: "0.78rem" }}>
            <Flame size={13} style={{ verticalAlign: "text-bottom", marginRight: 4 }} />
            Score = Ayahs Mastered × 10 + Barakah Drops + Streak × 5 + Exam Bonus.
          </div>
        </section>
      </div>
    </div>
  );
}

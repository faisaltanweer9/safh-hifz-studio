"use client";

import React, { useMemo, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  Circle,
  Clock,
  Plus,
  RotateCcw,
} from "lucide-react";

import type { AuthorizedCircleView, AuthorizedKhatamSliceView } from "@/lib/circles/types";
import c from "./Circles.module.css";

type JuzFilter = "all" | "available" | "mine" | "completed";

interface KhatamAssignmentGridProps {
  circle: AuthorizedCircleView;
  isBusy: boolean;
  onClaimJuz: (juzNumber: number, roundId: string) => Promise<void>;
  onReleaseJuz: (juzNumber: number, roundId: string) => Promise<void>;
  onCompleteJuz: (juzNumber: number, roundId: string) => Promise<void>;
  onStartNewRound: () => Promise<void>;
  onOpenJuzInStudio: (startChapterId: number, juzNumber: number) => void;
}

export default function KhatamAssignmentGrid({
  circle,
  isBusy,
  onClaimJuz,
  onReleaseJuz,
  onCompleteJuz,
  onStartNewRound,
  onOpenJuzInStudio,
}: KhatamAssignmentGridProps) {
  const rounds = useMemo(() => circle.khatam?.rounds ?? [], [circle.khatam]);
  const [selectedRoundId, setSelectedRoundId] = useState<string>(
    circle.khatam?.activeRoundId ?? "round-1",
  );
  const [filter, setFilter] = useState<JuzFilter>("all");
  const [confirmNewRound, setConfirmNewRound] = useState(false);

  const activeRound =
    rounds.find((r) => r.roundId === selectedRoundId) ??
    rounds.find((r) => r.roundId === circle.khatam?.activeRoundId) ??
    rounds[rounds.length - 1] ??
    null;

  const isViewingActiveRound = Boolean(
    activeRound && activeRound.roundId === circle.khatam?.activeRoundId,
  );

  const filteredSlices = useMemo(() => {
    if (!activeRound) return [];
    return activeRound.slices.filter((slice) => {
      if (filter === "available") return slice.status === "available";
      if (filter === "mine") return slice.claimedByMe;
      if (filter === "completed") return slice.status === "completed";
      return true;
    });
  }, [activeRound, filter]);

  if (!activeRound) {
    return null;
  }

  const pct = Math.round((activeRound.completedCount / 30) * 100);

  const renderStatus = (slice: AuthorizedKhatamSliceView) => {
    if (slice.status === "completed") {
      return (
        <span className={`${c.juzStatusLabel} ${c.juzStatusCompleted}`}>
          <CheckCircle2 size={13} />
          <span>Completed</span>
        </span>
      );
    }
    if (slice.status === "claimed") {
      return (
        <span className={`${c.juzStatusLabel} ${c.juzStatusClaimed}`}>
          <Clock size={13} />
          <span>{slice.claimedByMe ? "Claimed by you" : `Claimed`}</span>
        </span>
      );
    }
    return (
      <span className={c.juzStatusLabel}>
        <Circle size={13} />
        <span>Available</span>
      </span>
    );
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <section className={c.panel} aria-label="Collective Khatam overview">
        <div className={c.panelHeader}>
          <div>
            <h2 className={c.panelTitle}>
              Round {activeRound.roundNumber} · 30-Juz Collective Reading
            </h2>
            <p className={c.metaText}>
              {activeRound.completedCount}/30 completed · {activeRound.claimedCount} in progress ·{" "}
              {activeRound.availableCount} available
            </p>
          </div>

          <div className={c.badgeRow}>
            {rounds.length > 1 ? (
              <select
                aria-label="Select Khatam round"
                className={c.selectInput}
                style={{ width: "auto" }}
                value={activeRound.roundId}
                onChange={(e) => setSelectedRoundId(e.target.value)}
              >
                {rounds.map((r) => (
                  <option key={r.roundId} value={r.roundId}>
                    Round {r.roundNumber} ({r.completedCount}/30)
                  </option>
                ))}
              </select>
            ) : null}

            {circle.myRole === "owner" ? (
              confirmNewRound ? (
                <div className={c.badgeRow}>
                  <button
                    type="button"
                    className={c.primaryBtn}
                    disabled={isBusy}
                    onClick={() => {
                      setConfirmNewRound(false);
                      void onStartNewRound();
                    }}
                  >
                    Confirm Round {rounds.length + 1}
                  </button>
                  <button
                    type="button"
                    className={c.ghostBtn}
                    onClick={() => setConfirmNewRound(false)}
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className={c.secondaryBtn}
                  disabled={isBusy}
                  onClick={() => setConfirmNewRound(true)}
                >
                  <Plus size={15} />
                  <span>Start New Round</span>
                </button>
              )
            ) : null}
          </div>
        </div>

        <div className={c.progressTrack} aria-hidden="true">
          <div
            className={`${c.progressFill} ${pct === 100 ? c.progressFillSuccess : ""}`}
            style={{ width: `${pct}%` }}
          />
        </div>

        <p className={c.metaText}>
          Completions are self-reported by circle members for collective coordination. Marking a
          Juz / Parah complete adds +3 drops once per Juz / Parah in a round toward today&apos;s
          Jannah Tree (capped at 10 daily drops).
        </p>
      </section>

      <div className={c.filterRow}>
        <div className={c.chipGroup} role="group" aria-label="Filter 30 Juz / Parah">
          {(
            [
              ["all", "All 30"],
              ["available", `Available (${activeRound.availableCount})`],
              ["mine", "My Assignments"],
              ["completed", `Completed (${activeRound.completedCount})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`${c.filterChip} ${filter === key ? c.filterChipActive : ""}`}
              onClick={() => setFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>

        {!isViewingActiveRound ? (
          <span className={c.metaText}>
            Viewing archived Round {activeRound.roundNumber} (read-only).
          </span>
        ) : null}
      </div>

      {filteredSlices.length === 0 ? (
        <div className={c.emptyPanel}>
          <p className={c.emptyCopy}>No Juz / Parah slices match this filter.</p>
          <button
            type="button"
            className={c.secondaryBtn}
            onClick={() => setFilter("all")}
          >
            Show all 30 Juz / Parah
          </button>
        </div>
      ) : (
        <div className={c.juzGrid}>
          {filteredSlices.map((slice) => {
            const cardClass = [
              c.juzCard,
              slice.status === "claimed" ? c.juzCardClaimed : "",
              slice.status === "completed" ? c.juzCardCompleted : "",
            ]
              .filter(Boolean)
              .join(" ");

            const canComplete =
              isViewingActiveRound &&
              slice.status !== "completed" &&
              (slice.status === "available" || slice.claimedByMe);

            const canRelease =
              isViewingActiveRound &&
              slice.status === "claimed" &&
              (slice.claimedByMe || circle.myRole === "owner");

            return (
              <article key={slice.juz} className={cardClass}>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <div className={c.juzHeader}>
                    <span className={c.juzNumber}>Juz / Parah {slice.juz}</span>
                    {renderStatus(slice)}
                  </div>
                  <div className={c.juzTitle}>{slice.label}</div>
                  <div className={c.juzRange}>{slice.range}</div>
                  {slice.holderName ? (
                    <div className={c.metaText}>
                      {slice.status === "completed" ? "Completed by " : "Held by "}
                      <strong>{slice.claimedByMe ? "You" : slice.holderName}</strong>
                    </div>
                  ) : null}
                </div>

                <div className={c.juzActions}>
                  <button
                    type="button"
                    className={c.juzActionBtn}
                    onClick={() => onOpenJuzInStudio(slice.startChapterId, slice.juz)}
                  >
                    <BookOpen size={14} />
                    <span>Open Studio</span>
                  </button>

                  {isViewingActiveRound && slice.status === "available" ? (
                    <button
                      type="button"
                      className={`${c.juzActionBtn} ${c.juzActionPrimary}`}
                      disabled={isBusy}
                      onClick={() => void onClaimJuz(slice.juz, activeRound.roundId)}
                    >
                      Claim
                    </button>
                  ) : null}

                  {canComplete ? (
                    <button
                      type="button"
                      className={`${c.juzActionBtn} ${slice.claimedByMe ? c.juzActionPrimary : ""}`}
                      disabled={isBusy}
                      onClick={() => void onCompleteJuz(slice.juz, activeRound.roundId)}
                    >
                      <CheckCircle2 size={14} />
                      <span>Complete</span>
                    </button>
                  ) : null}

                  {canRelease ? (
                    <button
                      type="button"
                      className={c.juzActionBtn}
                      disabled={isBusy}
                      onClick={() => void onReleaseJuz(slice.juz, activeRound.roundId)}
                      title="Release Juz back to Available"
                    >
                      <RotateCcw size={14} />
                      <span>Release</span>
                    </button>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

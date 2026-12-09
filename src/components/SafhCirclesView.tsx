"use client";

import React, { useState } from "react";
import { Check, Copy, Plus, Users } from "lucide-react";

import { getCircleStats, type KhatamCircleState } from "@/lib/hifz-engine";

import styles from "./starter-shell.module.css";

interface SafhCirclesViewProps {
  circle: KhatamCircleState;
  participantName: string;
  onChangeParticipantName: (name: string) => void;
  onClaimJuz: (juzNumber: number) => void;
  onCompleteJuz: (juzNumber: number) => void;
  onCreateNewCircle: (name: string) => void;
  onNotice: (message: string, type?: "success" | "error") => void;
  stylesMap: typeof styles;
}

export default function SafhCirclesView({
  circle,
  participantName,
  onChangeParticipantName,
  onClaimJuz,
  onCompleteJuz,
  onCreateNewCircle,
  onNotice,
  stylesMap,
}: SafhCirclesViewProps) {
  const [newCircleTitle, setNewCircleTitle] = useState("");
  const stats = getCircleStats(circle);

  const handleCopyInviteLink = async () => {
    const shareUrl = `${window.location.origin}/circles?circle=${encodeURIComponent(
      circle.id,
    )}&name=${encodeURIComponent(circle.name)}`;
    const inviteText = `Join our "${circle.name}" on Safh Hifz Studio (${stats.completed}/30 Juz completed, ${stats.open} Juz still open to claim!): ${shareUrl}`;
    try {
      await navigator.clipboard.writeText(inviteText);
      onNotice("Copied Circle invite link to clipboard!", "success");
    } catch {
      onNotice(`Share link ready: ${shareUrl}`, "success");
    }
  };

  const handleCreateCircle = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newCircleTitle.trim();
    if (!cleaned) {
      onNotice("Enter a Circle name (e.g., Family Ramadan Khatam).", "error");
      return;
    }
    onCreateNewCircle(cleaned);
    setNewCircleTitle("");
    onNotice(`Created Circle "${cleaned}" with 30 open Juz slots!`, "success");
  };

  return (
    <div className={stylesMap.studioStack}>
      <section className={stylesMap.heroCard}>
        <div className={stylesMap.heroTopRow}>
          <div>
            <span className={stylesMap.eyebrowPill}>
              <Users size={13} /> Community Ramadan Khatam & Hifz Circles · Built on Quran Foundation
            </span>
            <h1 className={stylesMap.heroTitle}>{circle.name}</h1>
            <p className={stylesMap.heroSubtitle}>{circle.subtitle}</p>
          </div>

          <div className={stylesMap.heroMetricGrid}>
            <div className={stylesMap.metricTile}>
              <span className={stylesMap.metricLabel}>COMPLETED</span>
              <strong className={stylesMap.metricValue}>{stats.completed} / 30</strong>
              <small>Juz finished</small>
            </div>
            <div className={stylesMap.metricTile}>
              <span className={stylesMap.metricLabel}>IN PROGRESS</span>
              <strong className={stylesMap.metricValue}>{stats.claimed}</strong>
              <small>Currently reciting</small>
            </div>
            <div className={stylesMap.metricTile}>
              <span className={stylesMap.metricLabel}>OPEN TO CLAIM</span>
              <strong className={stylesMap.metricValue}>{stats.open}</strong>
              <small>{stats.completionPercent}% total khatam</small>
            </div>
          </div>
        </div>

        <div className={stylesMap.progressBarShell}>
          <div className={stylesMap.progressTrack}>
            <div
              className={stylesMap.progressFill}
              style={{ width: `${Math.max(4, stats.completionPercent)}%` }}
            />
          </div>
        </div>

        <div className={stylesMap.circleActionBar}>
          <div className={stylesMap.inlineBadgeGroup}>
            <span>Your Name:</span>
            <input
              aria-label="Your name for Juz claims"
              className={stylesMap.textInput}
              value={participantName}
              onChange={(e) => onChangeParticipantName(e.target.value)}
              placeholder="e.g. Faisal T."
            />
          </div>

          <button
            type="button"
            onClick={handleCopyInviteLink}
            className={stylesMap.primaryCta}
          >
            <Copy size={15} /> Copy Circle Invite Link
          </button>

          <form onSubmit={handleCreateCircle} className={stylesMap.inlineForm}>
            <input
              aria-label="New Circle name"
              className={stylesMap.textInput}
              value={newCircleTitle}
              onChange={(e) => setNewCircleTitle(e.target.value)}
              placeholder="Start new family/masjid circle..."
            />
            <button type="submit" className={stylesMap.secondaryCta}>
              <Plus size={15} /> New Circle
            </button>
          </form>
        </div>
      </section>

      <section className={stylesMap.juzGrid}>
        {circle.slices.map((slice) => (
          <div
            key={slice.juz}
            className={`${stylesMap.juzCard} ${
              slice.status === "completed"
                ? stylesMap.juzCompleted
                : slice.status === "claimed"
                  ? stylesMap.juzClaimed
                  : ""
            }`}
          >
            <div className={stylesMap.juzCardTop}>
              <span className={stylesMap.verseKeyBadge}>Juz {slice.juz}</span>
              <span className={stylesMap.statusChip}>
                {slice.status === "completed"
                  ? "Completed"
                  : slice.status === "claimed"
                    ? "Claimed"
                    : "Open"}
              </span>
            </div>

            <strong className={stylesMap.juzName}>{slice.label}</strong>
            <small className={stylesMap.juzRange}>{slice.range}</small>

            <div className={stylesMap.juzFooter}>
              <span className={stylesMap.claimerLabel}>
                {slice.claimedBy ? `Reciter: ${slice.claimedBy}` : "Available for anyone"}
              </span>

              {slice.status === "open" ? (
                <button
                  type="button"
                  onClick={() => onClaimJuz(slice.juz)}
                  className={stylesMap.tinyActionBtn}
                >
                  Claim Juz
                </button>
              ) : slice.status === "claimed" ? (
                <button
                  type="button"
                  onClick={() => onCompleteJuz(slice.juz)}
                  className={stylesMap.tinySuccessBtn}
                >
                  <Check size={13} /> Mark Done (+3 Drops)
                </button>
              ) : (
                <span className={stylesMap.doneTag}>Masha&apos;Allah ✓</span>
              )}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}

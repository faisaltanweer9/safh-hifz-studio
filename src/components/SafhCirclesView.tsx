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
    const inviteText = `Join "${circle.name}" on Safh Hifz Studio (${stats.completed}/30 Juz completed, ${stats.open} Juz open!): ${shareUrl}`;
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
      onNotice("Enter a Circle name (e.g. Family Khatam).", "error");
      return;
    }
    onCreateNewCircle(cleaned);
    setNewCircleTitle("");
    onNotice(`Created Circle "${cleaned}" with 30 open Juz slots!`, "success");
  };

  return (
    <div className={stylesMap.studioStack}>
      <section className={stylesMap.heroCard}>
        <div className={stylesMap.heroTopGrid}>
          <div className={stylesMap.heroTitleCol}>
            <span className={stylesMap.eyebrowPill}>
              <Users size={13} /> Community Ramadan Khatam Circles · Quran Foundation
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
              <span className={stylesMap.metricLabel}>ACTIVE</span>
              <strong className={stylesMap.metricValue}>{stats.claimed}</strong>
              <small>Claimed now</small>
            </div>
            <div className={stylesMap.metricTile}>
              <span className={stylesMap.metricLabel}>OPEN</span>
              <strong className={stylesMap.metricValue}>{stats.open}</strong>
              <small>{stats.completionPercent}% khatam</small>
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

        <div className={stylesMap.circleToolbarGrid}>
          <label className={stylesMap.circleFieldGroup}>
            <span>Your Name</span>
            <input
              aria-label="Your name for Juz claims"
              className={stylesMap.textInputWide}
              value={participantName}
              onChange={(e) => onChangeParticipantName(e.target.value)}
              placeholder="e.g. Faisal T."
            />
          </label>

          <form onSubmit={handleCreateCircle} className={stylesMap.circleCreateForm}>
            <input
              aria-label="New Circle name"
              className={stylesMap.textInputWide}
              value={newCircleTitle}
              onChange={(e) => setNewCircleTitle(e.target.value)}
              placeholder="New circle (e.g. Family Khatam)..."
            />
            <button type="submit" className={stylesMap.secondaryCta}>
              <Plus size={15} /> Create Circle
            </button>
          </form>

          <button
            type="button"
            onClick={handleCopyInviteLink}
            className={stylesMap.primaryCta}
          >
            <Copy size={15} /> Copy Invite Link
          </button>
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
                  ? "Done"
                  : slice.status === "claimed"
                    ? "Active"
                    : "Open"}
              </span>
            </div>

            <strong className={stylesMap.juzName}>{slice.label}</strong>
            <small className={stylesMap.juzRange}>{slice.range}</small>

            <div className={stylesMap.juzFooter}>
              <span className={stylesMap.claimerLabel}>
                {slice.claimedBy ? slice.claimedBy : "Open slot"}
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
                  <Check size={13} /> Done (+3)
                </button>
              ) : (
                <span className={stylesMap.doneTag}>Completed ✓</span>
              )}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}

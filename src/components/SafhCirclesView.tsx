"use client";

import Image from "next/image";
import Link from "next/link";
import React, { useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Check,
  Compass,
  Copy,
  Plus,
  RefreshCw,
  Sparkles,
  Target,
  Users,
} from "lucide-react";

import {
  computeKhatamGoalPlan,
  getCircleStats,
  getJuzStartChapterId,
  type KhatamCircleState,
} from "@/lib/hifz-engine";

import styles from "./starter-shell.module.css";

interface SyncedGoalRow {
  label: string;
  value: string;
}

interface SafhCirclesViewProps {
  circle: KhatamCircleState;
  participantName: string;
  targetDays: number;
  isLoggedIn: boolean;
  syncedGoalRows: SyncedGoalRow[];
  onChangeTargetDays: (days: number) => void;
  onChangeParticipantName: (name: string) => void;
  onClaimJuz: (juzNumber: number) => void;
  onCompleteJuz: (juzNumber: number) => void;
  onOpenJuzInStudio: (juzNumber: number) => void;
  onSyncKhatamGoal: (dailyPagesTarget: number) => Promise<void>;
  onCreateNewCircle: (name: string) => void;
  onNotice: (message: string, type?: "success" | "error") => void;
  stylesMap: typeof styles;
}

export default function SafhCirclesView({
  circle,
  participantName,
  targetDays,
  isLoggedIn,
  syncedGoalRows,
  onChangeTargetDays,
  onChangeParticipantName,
  onClaimJuz,
  onCompleteJuz,
  onOpenJuzInStudio,
  onSyncKhatamGoal,
  onCreateNewCircle,
  onNotice,
  stylesMap,
}: SafhCirclesViewProps) {
  const [newCircleTitle, setNewCircleTitle] = useState("");
  const [isSyncingGoal, setIsSyncingGoal] = useState(false);
  const stats = getCircleStats(circle);
  const plan = computeKhatamGoalPlan(circle, participantName, targetDays);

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

  const handleSyncGoalClick = async () => {
    setIsSyncingGoal(true);
    try {
      await onSyncKhatamGoal(plan.dailyPagesNeeded);
    } finally {
      setIsSyncingGoal(false);
    }
  };

  const syncedGoalSummary =
    syncedGoalRows.length > 0
      ? syncedGoalRows.map((r) => `${r.label}: ${r.value}`).slice(0, 2).join(" · ")
      : null;

  return (
    <div className={stylesMap.studioStack}>
      <section className={stylesMap.heroCard}>
        <div className={stylesMap.heroTopGrid}>
          <div className={stylesMap.heroTitleCol}>
            <div className={stylesMap.pageBrandHeader}>
              <Image
                src="/safh-logo.png"
                alt="Safh Hifz Studio"
                width={26}
                height={26}
                className={stylesMap.pageBrandLogo}
              />
              <span className={stylesMap.eyebrowPill} style={{ marginBottom: 0 }}>
                <Users size={13} /> Community Ramadan Khatam Circles · Quran Foundation
              </span>
            </div>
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

      {/* Directed Khatam Goal & Quran ID Sync Deck */}
      <section className={stylesMap.khatamGoalGrid}>
        <div className={stylesMap.controlDeck}>
          <div className={stylesMap.sectionHeaderRow}>
            <span className={stylesMap.controlLabel}>
              <Compass size={13} style={{ verticalAlign: "middle", marginRight: 5 }} />
              DIRECTED NEXT JUZ
            </span>
            {plan.myClaimedCount > 0 || plan.myCompletedCount > 0 ? (
              <span className={stylesMap.masteryBadge}>
                Your tally: {plan.myCompletedCount} done · {plan.myClaimedCount} active
              </span>
            ) : null}
          </div>

          {plan.directedJuz ? (
            <>
              <h2 style={{ fontSize: "1.15rem" }}>
                Juz {plan.directedJuz.juz} · {plan.directedJuz.label}
              </h2>
              <p className={stylesMap.muted} style={{ fontSize: "0.86rem" }}>
                {plan.directedJuz.range} ·{" "}
                {plan.directedJuz.claimedBy
                  ? `Claimed by ${plan.directedJuz.claimedBy}`
                  : "Open for your claim"}
              </p>

              <div className={stylesMap.posterActions} style={{ marginTop: 10 }}>
                <button
                  type="button"
                  onClick={() => onOpenJuzInStudio(plan.directedJuz!.juz)}
                  className={stylesMap.primaryCta}
                >
                  <Sparkles size={15} /> Study in Hifz Studio <ArrowRight size={14} />
                </button>
                <Link
                  href="/search"
                  className={stylesMap.secondaryCta}
                >
                  <BookOpen size={15} /> Search Ayat
                </Link>
                {plan.directedJuz.status === "open" ? (
                  <button
                    type="button"
                    onClick={() => onClaimJuz(plan.directedJuz!.juz)}
                    className={stylesMap.segBtn}
                  >
                    Claim Juz {plan.directedJuz.juz}
                  </button>
                ) : plan.directedJuz.status === "claimed" ? (
                  <button
                    type="button"
                    onClick={() => onCompleteJuz(plan.directedJuz!.juz)}
                    className={stylesMap.segBtnActive}
                    style={{ padding: "10px 14px", borderRadius: 12, fontWeight: 700, cursor: "pointer" }}
                  >
                    <Check size={14} /> Complete Juz (+3 Drops)
                  </button>
                ) : null}
              </div>
            </>
          ) : (
            <p className={stylesMap.muted}>
              Masha&apos;Allah! All 30 Juz in this Circle are complete — create a new Circle above to
              begin your next Khatam!
            </p>
          )}
        </div>

        <div className={stylesMap.controlDeck}>
          <div className={stylesMap.sectionHeaderRow}>
            <span className={stylesMap.controlLabel}>
              <Target size={13} style={{ verticalAlign: "middle", marginRight: 5 }} />
              SYNCED KHATAM GOAL PACE
            </span>
            <span className={stylesMap.metaTag}>
              {plan.remainingJuz} Juz ({plan.remainingPages}p) left
            </span>
          </div>

          <h2 style={{ fontSize: "1.15rem" }}>
            {plan.dailyPagesNeeded} pages / day{" "}
            <small style={{ fontWeight: 500, color: "var(--text-secondary)", fontSize: "0.84rem" }}>
              to complete Khatam in {plan.targetDays} days
            </small>
          </h2>

          <div className={stylesMap.segmentedRow} style={{ marginTop: 8 }}>
            {[7, 10, 15, 20, 30].map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => onChangeTargetDays(days)}
                className={`${stylesMap.tinyPill} ${
                  plan.targetDays === days ? stylesMap.tinyPillActive : ""
                }`}
              >
                {days}d Sprint
              </button>
            ))}
          </div>

          <div className={stylesMap.posterActions} style={{ marginTop: 10 }}>
            <button
              type="button"
              disabled={isSyncingGoal}
              onClick={() => void handleSyncGoalClick()}
              className={stylesMap.secondaryCta}
            >
              <RefreshCw size={14} />
              {isSyncingGoal
                ? "Syncing..."
                : isLoggedIn
                  ? `Sync ${plan.dailyPagesNeeded}p/day to Quran ID`
                  : `Set ${plan.dailyPagesNeeded}p/day Khatam Goal`}
            </button>
            {syncedGoalSummary ? (
              <small style={{ color: "var(--accent-emerald)", fontWeight: 600 }}>
                Synced: {syncedGoalSummary}
              </small>
            ) : (
              <small style={{ color: "var(--text-secondary)" }}>
                Completing any Juz awards +3 Oasis drops &amp; logs your daily streak.
              </small>
            )}
          </div>
        </div>
      </section>

      <section className={stylesMap.juzGrid}>
        {circle.slices.map((slice) => {
          const startChapterId = slice.startChapterId ?? getJuzStartChapterId(slice.juz);
          return (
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

                <div className={stylesMap.juzCardActions}>
                  <button
                    type="button"
                    onClick={() => onOpenJuzInStudio(slice.juz)}
                    className={stylesMap.tinyPill}
                    title={`Open Juz ${slice.juz} (Surah ${startChapterId}) in Hifz Studio`}
                  >
                    Study
                  </button>

                  {slice.status === "open" ? (
                    <button
                      type="button"
                      onClick={() => onClaimJuz(slice.juz)}
                      className={stylesMap.tinyActionBtn}
                    >
                      Claim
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
                    <span className={stylesMap.doneTag}>✓</span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}

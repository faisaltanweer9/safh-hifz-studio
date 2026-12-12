"use client";

import React from "react";
import { BookOpen, HeartHandshake, Lock, Sparkles } from "lucide-react";

import {
  LEARNING_OBJECTIVE_LABELS,
  type AuthorizedCircleView,
} from "@/lib/circles/types";
import { parseCircleGoalPortion, type SharedQuranPortion } from "@/lib/hifz-portion";
import c from "./Circles.module.css";

interface LearningCircleProgressProps {
  circle: AuthorizedCircleView;
  onOpenHifzStudio: (portion?: SharedQuranPortion | null) => void;
  onOpenEncourage: () => void;
  onToggleShareProgress: (share: boolean) => Promise<void>;
  isBusy: boolean;
}

export default function LearningCircleProgress({
  circle,
  onOpenHifzStudio,
  onOpenEncourage,
  onToggleShareProgress,
  isBusy,
}: LearningCircleProgressProps) {
  const goalPortion = parseCircleGoalPortion(circle.goalLabel, { type: circle.type });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <section className={c.panel} aria-label="Collective circle commitment">
        <div className={c.panelHeader}>
          <div>
            <h2 className={c.panelTitle}>Cooperative Rhythm</h2>
            <p className={c.metaText}>
              Objective: {LEARNING_OBJECTIVE_LABELS[circle.learningObjective]}
              {circle.targetDate ? ` · Target ${circle.targetDate}` : ""}
            </p>
          </div>
          <div className={c.badgeRow}>
            <button
              type="button"
              className={c.secondaryBtn}
              onClick={onOpenEncourage}
            >
              <HeartHandshake size={15} />
              <span>Send Encouragement</span>
            </button>
            <button
              type="button"
              className={c.primaryBtn}
              onClick={() => onOpenHifzStudio(goalPortion)}
            >
              <BookOpen size={15} />
              <span>
                {goalPortion
                  ? `Study ${goalPortion.label}`
                  : "Practice in Hifz Studio"}
              </span>
            </button>
          </div>
        </div>

        <div className={c.summaryStrip}>
          <div className={c.summaryTile}>
            <span className={c.summaryValue}>{circle.stats.memberCount}</span>
            <span className={c.summaryLabel}>Circle Companions</span>
          </div>
          <div className={c.summaryTile}>
            <span className={c.summaryValue}>{circle.stats.sharedActiveTodayCount}</span>
            <span className={c.summaryLabel}>Shared Active Today</span>
          </div>
          <div className={c.summaryTile}>
            <span className={c.summaryValue}>{circle.stats.sharedActiveWeekCount}</span>
            <span className={c.summaryLabel}>Shared Active (Last 7 Days)</span>
          </div>
        </div>

        <p className={c.metaText}>
          Updates appear only when a member explicitly opts in (off by default). Per-ayah mistakes,
          private notes, and unrelated personal learning history always remain local to each
          member&apos;s device.
        </p>
      </section>

      <section className={c.panel} aria-label="Member participation status">
        <div className={c.panelHeader}>
          <h3 className={c.panelTitle}>Member Participation (Last 7 Days)</h3>
          <button
            type="button"
            className={c.ghostBtn}
            disabled={isBusy}
            onClick={() => void onToggleShareProgress(!circle.myShareProgress)}
          >
            {circle.myShareProgress
              ? "Stop sharing my status"
              : "Share my daily status"}
          </button>
        </div>

        <div className={c.memberList}>
          {circle.members.map((member) => {
            const snap = member.shareProgress ? member.sharedSnapshot : null;
            return (
              <div key={member.memberHandle} className={c.memberRow}>
                <div className={c.memberIdentity}>
                  <span className={c.avatarInitials} aria-hidden="true">
                    {member.initials}
                  </span>
                  <div>
                    <div style={{ fontWeight: 500, color: "var(--text-primary)" }}>
                      {member.isMe ? `${member.displayName} (You)` : member.displayName}
                    </div>
                    <div className={c.metaText}>
                      {!member.shareProgress
                        ? "Participation privacy enabled · Status hidden"
                        : snap
                          ? `${snap.focusAreaLabel} · ${snap.completedDaysThisWeek}/7 days active (last 7 days)`
                          : "Opted in · Syncing after next study activity"}
                    </div>
                    {member.shareProgress &&
                    Array.isArray(snap?.trailing7Days) &&
                    snap.trailing7Days.length === 7 ? (
                      <div
                        className={c.memberWeekStrip}
                        role="list"
                        aria-label={`${member.displayName} last 7 days activity`}
                      >
                        {snap.trailing7Days.map((day) => (
                          <span
                            key={day.dateKey}
                            role="listitem"
                            title={`${day.dateKey}: ${day.active ? "Active" : "Quiet"}`}
                            aria-label={`${day.dateKey}: ${day.active ? "Active" : "Quiet"}`}
                            className={`${c.memberDayDot} ${
                              day.active ? c.memberDayDotActive : ""
                            }`}
                          />
                        ))}
                      </div>
                    ) : null}
                  </div>
                </div>
                {!member.shareProgress ? (
                  <span className={c.badgePill}>
                    <Lock size={12} />
                    <span>Not shared</span>
                  </span>
                ) : (
                  <span
                    className={`${c.badgePill} ${snap?.qualifiedToday ? c.badgePillSuccess : ""}`}
                  >
                    <Sparkles size={12} />
                    <span>
                      {snap?.qualifiedToday
                        ? "Engaged today"
                        : snap
                          ? "No activity today"
                          : "Waiting"}
                    </span>
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className={c.panel} aria-label="Circle encouragements">
        <div className={c.panelHeader}>
          <h3 className={c.panelTitle}>Encouragements</h3>
          {circle.myEncouragementMuted ? (
            <span className={c.metaText}>Muted in your preferences</span>
          ) : null}
        </div>

        {circle.myEncouragementMuted ? (
          <p className={c.metaText}>
            You have muted circle encouragements. You can re-enable them anytime in Circle
            Settings.
          </p>
        ) : circle.encouragements.length === 0 ? (
          <p className={c.metaText}>
            Send a gentle predefined dua or encouragement when someone starts their session.
          </p>
        ) : (
          <div className={c.memberList}>
            {circle.encouragements.map((item) => (
              <div key={item.id} className={c.encouragementCard}>
                <p className={c.encouragementText}>&ldquo;{item.message}&rdquo;</p>
                <span className={c.metaText}>
                  From {item.fromInitials} · To {item.toLabel} ·{" "}
                  {new Date(item.createdAt).toLocaleDateString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

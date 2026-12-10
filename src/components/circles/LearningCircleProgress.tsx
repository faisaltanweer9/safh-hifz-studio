"use client";

import React from "react";
import { BookOpen, HeartHandshake, Lock, Sparkles } from "lucide-react";

import {
  LEARNING_OBJECTIVE_LABELS,
  type AuthorizedCircleView,
} from "@/lib/circles/types";
import c from "./Circles.module.css";

interface LearningCircleProgressProps {
  circle: AuthorizedCircleView;
  onOpenHifzStudio: () => void;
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
  const sharedMembers = circle.members.filter((m) => m.shareProgress);
  const privateCount = circle.members.length - sharedMembers.length;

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
              onClick={onOpenHifzStudio}
            >
              <BookOpen size={15} />
              <span>Practice in Hifz Studio</span>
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
            <span className={c.summaryLabel}>Shared Active This Week</span>
          </div>
        </div>

        <p className={c.metaText}>
          Participation updates appear only when a member opts in. Members who prefer privacy still
          belong equally to the circle.
        </p>
      </section>

      <section className={c.panel} aria-label="Opted-in shared participation">
        <div className={c.panelHeader}>
          <h3 className={c.panelTitle}>Shared Consistency</h3>
          <button
            type="button"
            className={c.ghostBtn}
            disabled={isBusy}
            onClick={() => void onToggleShareProgress(!circle.myShareProgress)}
          >
            {circle.myShareProgress
              ? "Pause sharing my status"
              : "Share my daily completion status"}
          </button>
        </div>

        {sharedMembers.length === 0 ? (
          <p className={c.metaText}>
            No one is currently sharing daily status in this circle. You can still encourage one
            another whenever you wish.
          </p>
        ) : (
          <div className={c.memberList}>
            {sharedMembers.map((member) => {
              const snap = member.sharedSnapshot;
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
                        {snap
                          ? `${snap.focusAreaLabel} · ${snap.completedDaysThisWeek} active days this week`
                          : "Opted in · Waiting for today's study update"}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`${c.badgePill} ${snap?.qualifiedToday ? c.badgePillSuccess : ""}`}
                  >
                    <Sparkles size={12} />
                    <span>{snap?.qualifiedToday ? "Engaged today" : "Steady"}</span>
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {privateCount > 0 ? (
          <div className={c.metaText} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Lock size={13} />
            <span>
              {privateCount} {privateCount === 1 ? "member has" : "members have"} chosen private
              participation.
            </span>
          </div>
        ) : null}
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

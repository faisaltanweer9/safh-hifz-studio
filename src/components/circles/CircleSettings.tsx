"use client";

import React, { useEffect, useState } from "react";
import { Ban, Check, Copy, Link2, LogOut, RefreshCw, Trash2 } from "lucide-react";

import type { AuthorizedCircleView, LearningObjective } from "@/lib/circles/types";
import { LEARNING_OBJECTIVE_LABELS } from "@/lib/circles/types";
import c from "./Circles.module.css";

interface CircleSettingsProps {
  circle: AuthorizedCircleView;
  isBusy: boolean;
  onUpdateMyPrefs: (payload: {
    displayName: string;
    shareProgress: boolean;
    encouragementMuted: boolean;
  }) => Promise<void>;
  onUpdateDetails: (payload: {
    name: string;
    description: string;
    goalLabel: string;
    learningObjective: LearningObjective;
    targetDate: string | null;
    maxMembers: number;
  }) => Promise<void>;
  onRotateInvite: () => Promise<void>;
  onRevokeInvite: () => Promise<void>;
  onLeaveCircle: () => Promise<void>;
  onDeleteCircle: () => Promise<void>;
  onCopyInviteLink: () => Promise<void>;
}

export default function CircleSettings({
  circle,
  isBusy,
  onUpdateMyPrefs,
  onUpdateDetails,
  onRotateInvite,
  onRevokeInvite,
  onLeaveCircle,
  onDeleteCircle,
  onCopyInviteLink,
}: CircleSettingsProps) {
  const [myName, setMyName] = useState(circle.myDisplayName);
  const [myShareProgress, setMyShareProgress] = useState(circle.myShareProgress);
  const [myMuted, setMyMuted] = useState(circle.myEncouragementMuted);

  const [name, setName] = useState(circle.name);
  const [description, setDescription] = useState(circle.description);
  const [goalLabel, setGoalLabel] = useState(circle.goalLabel);
  const [learningObjective, setLearningObjective] = useState<LearningObjective>(
    circle.learningObjective,
  );
  const [targetDate, setTargetDate] = useState(circle.targetDate ?? "");
  const [maxMembers, setMaxMembers] = useState(String(circle.maxMembers));

  const [copiedCode, setCopiedCode] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);

  useEffect(() => {
    setMyName(circle.myDisplayName);
    setMyShareProgress(circle.myShareProgress);
    setMyMuted(circle.myEncouragementMuted);
    setName(circle.name);
    setDescription(circle.description);
    setGoalLabel(circle.goalLabel);
    setLearningObjective(circle.learningObjective);
    setTargetDate(circle.targetDate ?? "");
    setMaxMembers(String(circle.maxMembers));
  }, [circle]);

  const handleSavePrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateMyPrefs({
      displayName: myName.trim() || circle.myDisplayName,
      shareProgress: myShareProgress,
      encouragementMuted: myMuted,
    });
  };

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateDetails({
      name: name.trim(),
      description: description.trim(),
      goalLabel: goalLabel.trim(),
      learningObjective,
      targetDate: targetDate.trim() || null,
      maxMembers: Number(maxMembers) || circle.maxMembers,
    });
  };

  const handleCopyCode = async () => {
    if (!circle.invite.code || typeof navigator === "undefined") return;
    try {
      await navigator.clipboard.writeText(circle.invite.code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <section className={c.panel} aria-label="My privacy and participation preferences">
        <h2 className={c.panelTitle}>My Participation &amp; Privacy</h2>
        <form
          onSubmit={(e) => void handleSavePrefs(e)}
          style={{ display: "flex", flexDirection: "column", gap: 12 }}
        >
          <label className={c.formField}>
            <span className={c.fieldLabel}>My display name in this circle</span>
            <input
              type="text"
              maxLength={32}
              className={c.textInput}
              value={myName}
              onChange={(e) => setMyName(e.target.value)}
            />
          </label>

          <label className={c.checkboxRow}>
            <input
              type="checkbox"
              checked={myShareProgress}
              onChange={(e) => setMyShareProgress(e.target.checked)}
            />
            <span>
              Share my daily completion status with circle members. Turning this off hides your
              activity status cleanly without appearing inactive.
            </span>
          </label>

          <label className={c.checkboxRow}>
            <input
              type="checkbox"
              checked={myMuted}
              onChange={(e) => setMyMuted(e.target.checked)}
            />
            <span>Mute circle encouragements for my account.</span>
          </label>

          <div>
            <button type="submit" className={c.primaryBtn} disabled={isBusy}>
              Save My Preferences
            </button>
          </div>
        </form>
      </section>

      {circle.myRole === "owner" ? (
        <>
          <section className={c.panel} aria-label="Invitation controls">
            <h2 className={c.panelTitle}>Private Invitation Management</h2>
            <p className={c.metaText}>
              Invitations grant private circle access. Rotate the code at any time to replace old
              links, or revoke invitations to close new joins.
            </p>

            <div className={c.inviteBox}>
              <div>
                <div className={c.metaText}>
                  Status:{" "}
                  <strong>
                    {circle.invite.status === "active" ? "Active" : "Revoked"}
                  </strong>{" "}
                  · Used {circle.invite.usesCount}{" "}
                  {circle.invite.usesCount === 1 ? "time" : "times"}
                </div>
                {circle.invite.status === "active" && circle.invite.code ? (
                  <div className={c.inviteCode}>{circle.invite.code}</div>
                ) : (
                  <div className={c.metaText}>
                    No active invite link. Generate a new code to invite someone.
                  </div>
                )}
              </div>

              <div className={c.badgeRow}>
                {circle.invite.status === "active" && circle.invite.code ? (
                  <>
                    <button
                      type="button"
                      className={c.secondaryBtn}
                      onClick={() => void handleCopyCode()}
                    >
                      {copiedCode ? <Check size={14} /> : <Copy size={14} />}
                      <span>{copiedCode ? "Copied Code" : "Copy Code"}</span>
                    </button>
                    <button
                      type="button"
                      className={c.secondaryBtn}
                      onClick={() => void onCopyInviteLink()}
                    >
                      <Link2 size={14} />
                      <span>Copy Invite Link</span>
                    </button>
                  </>
                ) : null}

                <button
                  type="button"
                  className={c.secondaryBtn}
                  disabled={isBusy}
                  onClick={() => void onRotateInvite()}
                >
                  <RefreshCw size={14} />
                  <span>
                    {circle.invite.status === "active" ? "Rotate Code" : "Generate New Invite"}
                  </span>
                </button>

                {circle.invite.status === "active" ? (
                  <button
                    type="button"
                    className={c.dangerBtn}
                    disabled={isBusy}
                    onClick={() => void onRevokeInvite()}
                  >
                    <Ban size={14} />
                    <span>Revoke</span>
                  </button>
                ) : null}
              </div>
            </div>
          </section>

          <section className={c.panel} aria-label="Edit circle details">
            <h2 className={c.panelTitle}>Circle Details (Owner)</h2>
            <form
              onSubmit={(e) => void handleSaveDetails(e)}
              style={{ display: "flex", flexDirection: "column", gap: 12 }}
            >
              <label className={c.formField}>
                <span className={c.fieldLabel}>Circle name</span>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={60}
                  className={c.textInput}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>

              {circle.type === "learning" ? (
                <label className={c.formField}>
                  <span className={c.fieldLabel}>Shared objective</span>
                  <select
                    className={c.selectInput}
                    value={learningObjective}
                    onChange={(e) =>
                      setLearningObjective(e.target.value as LearningObjective)
                    }
                  >
                    {Object.entries(LEARNING_OBJECTIVE_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}

              <label className={c.formField}>
                <span className={c.fieldLabel}>Shared goal</span>
                <input
                  type="text"
                  maxLength={80}
                  className={c.textInput}
                  value={goalLabel}
                  onChange={(e) => setGoalLabel(e.target.value)}
                />
              </label>

              <label className={c.formField}>
                <span className={c.fieldLabel}>Description</span>
                <textarea
                  maxLength={200}
                  className={c.textArea}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </label>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <label className={c.formField}>
                  <span className={c.fieldLabel}>Target date</span>
                  <input
                    type="date"
                    className={c.textInput}
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                  />
                </label>
                <label className={c.formField}>
                  <span className={c.fieldLabel}>Member limit (2–60)</span>
                  <input
                    type="number"
                    min={Math.max(2, circle.members.length)}
                    max={60}
                    className={c.textInput}
                    value={maxMembers}
                    onChange={(e) => setMaxMembers(e.target.value)}
                  />
                </label>
              </div>

              <div>
                <button
                  type="submit"
                  className={c.primaryBtn}
                  disabled={isBusy || name.trim().length < 2}
                >
                  Save Circle Details
                </button>
              </div>
            </form>
          </section>
        </>
      ) : null}

      <section className={c.panel} aria-label="Leave or delete circle">
        <h2 className={c.panelTitle}>Membership Actions</h2>
        {circle.myRole === "owner" && circle.members.length > 1 ? (
          <p className={c.metaText}>
            As owner, transfer ownership in the Members tab before leaving, or delete this circle
            below.
          </p>
        ) : (
          <div className={c.badgeRow}>
            {confirmLeave ? (
              <>
                <button
                  type="button"
                  className={c.dangerBtn}
                  disabled={isBusy}
                  onClick={() => {
                    setConfirmLeave(false);
                    void onLeaveCircle();
                  }}
                >
                  Confirm Leave Circle
                </button>
                <button
                  type="button"
                  className={c.ghostBtn}
                  onClick={() => setConfirmLeave(false)}
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                type="button"
                className={c.secondaryBtn}
                disabled={isBusy}
                onClick={() => setConfirmLeave(true)}
              >
                <LogOut size={14} />
                <span>Leave Circle</span>
              </button>
            )}
          </div>
        )}

        {circle.myRole === "owner" ? (
          <div className={c.badgeRow}>
            {confirmDelete ? (
              <>
                <button
                  type="button"
                  className={c.dangerBtn}
                  disabled={isBusy}
                  onClick={() => {
                    setConfirmDelete(false);
                    void onDeleteCircle();
                  }}
                >
                  Yes, Delete Circle Permanently
                </button>
                <button
                  type="button"
                  className={c.ghostBtn}
                  onClick={() => setConfirmDelete(false)}
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                type="button"
                className={c.dangerBtn}
                disabled={isBusy}
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 size={14} />
                <span>Delete Circle</span>
              </button>
            )}
          </div>
        ) : null}
      </section>
    </div>
  );
}

"use client";

import React, { useState } from "react";
import { Crown, Lock, UserMinus, UserCheck } from "lucide-react";

import type { AuthorizedCircleView } from "@/lib/circles/types";
import c from "./Circles.module.css";

interface CircleMembersProps {
  circle: AuthorizedCircleView;
  isBusy: boolean;
  onRemoveMember: (memberHandle: string) => Promise<void>;
  onTransferOwnership: (memberHandle: string) => Promise<void>;
}

export default function CircleMembers({
  circle,
  isBusy,
  onRemoveMember,
  onTransferOwnership,
}: CircleMembersProps) {
  const [confirmRemoveHandle, setConfirmRemoveHandle] = useState<string | null>(null);
  const [confirmTransferHandle, setConfirmTransferHandle] = useState<string | null>(null);

  return (
    <section className={c.panel} aria-label="Circle members">
      <div className={c.panelHeader}>
        <div>
          <h2 className={c.panelTitle}>
            Members ({circle.members.length}/{circle.maxMembers})
          </h2>
          <p className={c.metaText}>
            Membership is private and by invitation only. Member notes and detailed practice logs
            are never visible to others.
          </p>
        </div>
      </div>

      <div className={c.memberList}>
        {circle.members.map((member) => {
          const isTargetRemoving = confirmRemoveHandle === member.memberHandle;
          const isTargetTransferring = confirmTransferHandle === member.memberHandle;

          return (
            <div key={member.memberHandle} className={c.memberRow}>
              <div className={c.memberIdentity}>
                <span className={c.avatarInitials} aria-hidden="true">
                  {member.initials}
                </span>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <strong style={{ color: "var(--text-primary)", fontSize: "0.95rem" }}>
                      {member.isMe ? `${member.displayName} (You)` : member.displayName}
                    </strong>
                    {member.role === "owner" ? (
                      <span className={`${c.badgePill} ${c.badgePillAccent}`}>
                        <Crown size={11} /> Owner
                      </span>
                    ) : (
                      <span className={c.badgePill}>Member</span>
                    )}
                    {!member.shareProgress ? (
                      <span className={c.badgePill}>
                        <Lock size={11} /> Private status
                      </span>
                    ) : null}
                  </div>
                  <div className={c.metaText}>
                    Joined {new Date(member.joinedAt).toLocaleDateString()}
                  </div>
                </div>
              </div>

              {circle.myRole === "owner" && !member.isMe ? (
                <div className={c.badgeRow}>
                  {isTargetTransferring ? (
                    <>
                      <button
                        type="button"
                        className={c.primaryBtn}
                        disabled={isBusy}
                        onClick={() => {
                          setConfirmTransferHandle(null);
                          void onTransferOwnership(member.memberHandle);
                        }}
                      >
                        Confirm Make Owner
                      </button>
                      <button
                        type="button"
                        className={c.ghostBtn}
                        onClick={() => setConfirmTransferHandle(null)}
                      >
                        Cancel
                      </button>
                    </>
                  ) : isTargetRemoving ? (
                    <>
                      <button
                        type="button"
                        className={c.dangerBtn}
                        disabled={isBusy}
                        onClick={() => {
                          setConfirmRemoveHandle(null);
                          void onRemoveMember(member.memberHandle);
                        }}
                      >
                        Confirm Remove
                      </button>
                      <button
                        type="button"
                        className={c.ghostBtn}
                        onClick={() => setConfirmRemoveHandle(null)}
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        className={c.ghostBtn}
                        disabled={isBusy}
                        onClick={() => setConfirmTransferHandle(member.memberHandle)}
                      >
                        <UserCheck size={14} />
                        <span>Make Owner</span>
                      </button>
                      <button
                        type="button"
                        className={c.ghostBtn}
                        disabled={isBusy}
                        onClick={() => setConfirmRemoveHandle(member.memberHandle)}
                      >
                        <UserMinus size={14} />
                        <span>Remove</span>
                      </button>
                    </>
                  )}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}

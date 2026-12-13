"use client";

import React, { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Lock, Search, Users, X } from "lucide-react";

import type { PublicInvitePreview } from "@/lib/circles/types";
import c from "./Circles.module.css";

interface JoinCircleDialogProps {
  open: boolean;
  initialInviteCode: string;
  defaultDisplayName: string;
  onClose: () => void;
  onLookupInvite: (code: string) => Promise<PublicInvitePreview>;
  onConfirmJoin: (payload: {
    code: string;
    displayName: string;
    shareProgress: boolean;
  }) => Promise<void>;
  onOpenExistingCircle: (circleId: string) => void;
}

export default function JoinCircleDialog({
  open,
  initialInviteCode,
  defaultDisplayName,
  onClose,
  onLookupInvite,
  onConfirmJoin,
  onOpenExistingCircle,
}: JoinCircleDialogProps) {
  const [codeInput, setCodeInput] = useState(initialInviteCode);
  const [displayName, setDisplayName] = useState(defaultDisplayName);
  const [shareProgress, setShareProgress] = useState(false);
  const [preview, setPreview] = useState<PublicInvitePreview | null>(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const runLookup = useCallback(
    async (rawCode: string) => {
      const cleaned = rawCode.trim();
      if (!cleaned) {
        setErrorMessage("Enter an invitation code to continue.");
        return;
      }
      setIsLoadingPreview(true);
      setErrorMessage(null);
      setPreview(null);
      try {
        const result = await onLookupInvite(cleaned);
        setPreview(result);
      } catch (err) {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : "Could not verify that invitation code.",
        );
      } finally {
        setIsLoadingPreview(false);
      }
    },
    [onLookupInvite],
  );

  useEffect(() => {
    if (!open) return;
    setDisplayName(defaultDisplayName);
    setShareProgress(false);
    setErrorMessage(null);
    if (initialInviteCode.trim()) {
      setCodeInput(initialInviteCode.trim());
      void runLookup(initialInviteCode.trim());
    } else {
      setCodeInput("");
      setPreview(null);
    }
  }, [open, initialInviteCode, defaultDisplayName, runLookup]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isJoining) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, isJoining, onClose]);

  if (!open || typeof document === "undefined") return null;

  const handleLookupForm = async (e: React.FormEvent) => {
    e.preventDefault();
    await runLookup(codeInput);
  };

  const handleJoinClick = async () => {
    if (!preview) return;
    setIsJoining(true);
    setErrorMessage(null);
    try {
      await onConfirmJoin({
        code: codeInput.trim(),
        displayName: displayName.trim() || defaultDisplayName,
        shareProgress,
      });
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Could not join this circle.",
      );
    } finally {
      setIsJoining(false);
    }
  };

  return createPortal(
    <div
      className={c.modalBackdrop}
      role="presentation"
      onClick={() => {
        if (!isJoining) onClose();
      }}
    >
      <div
        className={c.modalDialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="join-circle-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={c.modalHeader}>
          <h2 id="join-circle-title" className={c.modalTitle}>
            Join with invitation code
          </h2>
          <button
            type="button"
            className={c.ghostBtn}
            onClick={onClose}
            disabled={isJoining}
            aria-label="Close dialog"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={(e) => void handleLookupForm(e)} style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
          <label className={c.formField} style={{ flex: 1 }}>
            <span className={c.fieldLabel}>Invitation code</span>
            <input
              type="text"
              className={c.textInput}
              placeholder="e.g. 8K3N4P9Q2R"
              value={codeInput}
              onChange={(e) => {
                setCodeInput(e.target.value.toUpperCase());
                setPreview(null);
              }}
            />
          </label>
          <button
            type="submit"
            className={c.secondaryBtn}
            disabled={isLoadingPreview || !codeInput.trim()}
          >
            <Search size={15} />
            <span>{isLoadingPreview ? "Checking..." : "Check"}</span>
          </button>
        </form>

        {errorMessage ? <div className={c.errorBox}>{errorMessage}</div> : null}

        {preview ? (
          <div className={c.panel} style={{ background: "var(--bg-canvas)" }}>
            <div className={c.badgeRow}>
              <span className={c.badgePill}>
                <Lock size={12} /> Private Circle
              </span>
              <span className={c.badgePill}>
                {preview.type === "khatam" ? "Khatam Circle" : "Learning Circle"}
              </span>
              <span className={c.badgePill}>
                <Users size={12} /> {preview.memberCount}/{preview.maxMembers} members
              </span>
            </div>

            <div>
              <h3 className={c.circleName}>{preview.name}</h3>
              <p className={c.circleGoal}>{preview.goalLabel}</p>
              {preview.description ? (
                <p className={c.metaText} style={{ marginTop: 6 }}>
                  {preview.description}
                </p>
              ) : null}
              {preview.targetDate ? (
                <p className={c.metaText} style={{ marginTop: 4 }}>
                  Target date: {preview.targetDate}
                </p>
              ) : null}
            </div>

            <p className={c.metaText}>
              Member names and private participation details stay hidden until you join.
            </p>

            {preview.isAlreadyMember ? (
              <div className={c.modalFooter} style={{ paddingTop: 10 }}>
                <button
                  type="button"
                  className={c.primaryBtn}
                  onClick={() => onOpenExistingCircle(preview.circleId)}
                >
                  Open Circle (Already a member)
                </button>
              </div>
            ) : preview.isFull ? (
              <div className={c.errorBox}>
                This circle has reached its member limit ({preview.maxMembers}).
              </div>
            ) : (
              <>
                <label className={c.formField}>
                  <span className={c.fieldLabel}>Your display name in this circle</span>
                  <input
                    type="text"
                    maxLength={32}
                    className={c.textInput}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                  />
                </label>

                <label className={c.checkboxRow}>
                  <input
                    type="checkbox"
                    checked={shareProgress}
                    onChange={(e) => setShareProgress(e.target.checked)}
                  />
                  <span>
                    Share my daily completion status and last 7 days count with members (off by
                    default). Private notes, mistakes, and detailed logs never leave your device.
                  </span>
                </label>

                <div className={c.modalFooter}>
                  <button
                    type="button"
                    className={c.ghostBtn}
                    onClick={onClose}
                    disabled={isJoining}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className={c.primaryBtn}
                    disabled={isJoining}
                    onClick={() => void handleJoinClick()}
                  >
                    {isJoining ? "Joining..." : "Confirm & Join Circle"}
                  </button>
                </div>
              </>
            )}
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}

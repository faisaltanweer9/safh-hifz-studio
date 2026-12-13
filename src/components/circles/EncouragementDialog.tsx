"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { HeartHandshake, X } from "lucide-react";

import {
  ENCOURAGEMENT_PRESETS,
  type AuthorizedCircleView,
  type EncouragementPresetId,
} from "@/lib/circles/types";
import c from "./Circles.module.css";

interface EncouragementDialogProps {
  open: boolean;
  circle: AuthorizedCircleView;
  isSubmitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSend: (payload: {
    presetId: EncouragementPresetId;
    targetHandle: string | "all";
  }) => Promise<void>;
}

export default function EncouragementDialog({
  open,
  circle,
  isSubmitting,
  errorMessage,
  onClose,
  onSend,
}: EncouragementDialogProps) {
  const [presetId, setPresetId] = useState<EncouragementPresetId>(
    ENCOURAGEMENT_PRESETS[0].id,
  );
  const [targetHandle, setTargetHandle] = useState<string>("all");

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSubmitting) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, isSubmitting, onClose]);

  if (!open || typeof document === "undefined") return null;

  const otherMembers = circle.members.filter((m) => !m.isMe);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSend({ presetId, targetHandle });
  };

  return createPortal(
    <div
      className={c.modalBackdrop}
      role="presentation"
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
    >
      <div
        className={c.modalDialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="encourage-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={c.modalHeader}>
          <h2 id="encourage-title" className={c.modalTitle}>
            Send a gentle encouragement
          </h2>
          <button
            type="button"
            className={c.ghostBtn}
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close dialog"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <label className={c.formField}>
            <span className={c.fieldLabel}>Recipient</span>
            <select
              className={c.selectInput}
              value={targetHandle}
              onChange={(e) => setTargetHandle(e.target.value)}
            >
              <option value="all">Whole Circle ({circle.members.length} members)</option>
              {otherMembers.map((m) => (
                <option key={m.memberHandle} value={m.memberHandle}>
                  {m.displayName}
                </option>
              ))}
            </select>
          </label>

          <div className={c.formField}>
            <span className={c.fieldLabel}>Choose a respectful message</span>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {ENCOURAGEMENT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className={`${c.typeChoiceBtn} ${
                    presetId === preset.id ? c.typeChoiceBtnActive : ""
                  }`}
                  onClick={() => setPresetId(preset.id)}
                >
                  <span>&ldquo;{preset.label}&rdquo;</span>
                </button>
              ))}
            </div>
          </div>

          {errorMessage ? <div className={c.errorBox}>{errorMessage}</div> : null}

          <div className={c.modalFooter}>
            <button
              type="button"
              className={c.ghostBtn}
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className={c.primaryBtn}
              disabled={isSubmitting}
            >
              <HeartHandshake size={15} />
              <span>{isSubmitting ? "Sending..." : "Send Encouragement"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}

"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { BookOpen, Users, X } from "lucide-react";

import {
  LEARNING_OBJECTIVE_LABELS,
  type CircleType,
  type LearningObjective,
} from "@/lib/circles/types";
import c from "./Circles.module.css";

interface CreateCircleDialogProps {
  open: boolean;
  defaultDisplayName: string;
  isSubmitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSubmit: (payload: {
    name: string;
    description: string;
    type: CircleType;
    learningObjective: LearningObjective;
    goalLabel: string;
    targetDate: string | null;
    displayName: string;
    shareProgress: boolean;
  }) => Promise<void>;
}

export default function CreateCircleDialog({
  open,
  defaultDisplayName,
  isSubmitting,
  errorMessage,
  onClose,
  onSubmit,
}: CreateCircleDialogProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<CircleType>("khatam");
  const [learningObjective, setLearningObjective] =
    useState<LearningObjective>("daily-activity");
  const [goalLabel, setGoalLabel] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [displayName, setDisplayName] = useState(defaultDisplayName);
  const [shareProgress, setShareProgress] = useState(false);

  useEffect(() => {
    if (open) {
      setDisplayName(defaultDisplayName);
      setShareProgress(false);
    }
  }, [open, defaultDisplayName]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, isSubmitting, onClose]);

  if (!open || typeof document === "undefined") return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmit({
      name: name.trim(),
      description: description.trim(),
      type,
      learningObjective,
      goalLabel: goalLabel.trim(),
      targetDate: targetDate.trim() || null,
      displayName: displayName.trim() || defaultDisplayName,
      shareProgress,
    });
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
        aria-labelledby="create-circle-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={c.modalHeader}>
          <h2 id="create-circle-title" className={c.modalTitle}>
            Create a private circle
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
          <div className={c.formField}>
            <span className={c.fieldLabel}>Circle type</span>
            <div className={c.typeChoiceGrid}>
              <button
                type="button"
                className={`${c.typeChoiceBtn} ${type === "khatam" ? c.typeChoiceBtnActive : ""}`}
                onClick={() => setType("khatam")}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 600 }}>
                  <BookOpen size={15} /> Khatam Circle
                </span>
                <span className={c.metaText}>Share all 30 Juz / Parah cooperatively</span>
              </button>
              <button
                type="button"
                className={`${c.typeChoiceBtn} ${type === "learning" ? c.typeChoiceBtnActive : ""}`}
                onClick={() => setType("learning")}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 600 }}>
                  <Users size={15} /> Learning Circle
                </span>
                <span className={c.metaText}>Encouragement &amp; shared daily rhythm</span>
              </button>
            </div>
          </div>

          <label className={c.formField}>
            <span className={c.fieldLabel}>Circle name *</span>
            <input
              type="text"
              required
              minLength={2}
              maxLength={60}
              className={c.textInput}
              placeholder={
                type === "khatam" ? "e.g. Family Ramadan Khatam" : "e.g. Surah Al-Mulk Companions"
              }
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>

          {type === "learning" ? (
            <label className={c.formField}>
              <span className={c.fieldLabel}>Shared objective</span>
              <select
                className={c.selectInput}
                value={learningObjective}
                onChange={(e) => setLearningObjective(e.target.value as LearningObjective)}
              >
                {Object.entries(LEARNING_OBJECTIVE_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          <label className={c.formField}>
            <span className={c.fieldLabel}>Goal note (optional)</span>
            <input
              type="text"
              maxLength={80}
              className={c.textInput}
              placeholder={
                type === "khatam"
                  ? "e.g. Complete 1 Juz / Parah per person before Eid"
                  : "e.g. 15 minutes of daily revision together"
              }
              value={goalLabel}
              onChange={(e) => setGoalLabel(e.target.value)}
            />
          </label>

          <label className={c.formField}>
            <span className={c.fieldLabel}>Description (optional)</span>
            <textarea
              maxLength={200}
              className={c.textArea}
              placeholder="A gentle note visible to invited members."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <label className={c.formField}>
              <span className={c.fieldLabel}>Your circle name</span>
              <input
                type="text"
                maxLength={32}
                className={c.textInput}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </label>

            <label className={c.formField}>
              <span className={c.fieldLabel}>Target date (optional)</span>
              <input
                type="date"
                className={c.textInput}
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
              />
            </label>
          </div>

          <label className={c.checkboxRow}>
            <input
              type="checkbox"
              checked={shareProgress}
              onChange={(e) => setShareProgress(e.target.checked)}
            />
            <span>
              Share my daily completion status and last 7 days count with members (off by
              default). Private notes, mistakes, and detailed learning logs always stay on your
              device.
            </span>
          </label>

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
              disabled={isSubmitting || name.trim().length < 2}
            >
              {isSubmitting ? "Creating..." : "Create Private Circle"}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}

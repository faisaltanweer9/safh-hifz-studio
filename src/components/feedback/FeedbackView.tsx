"use client";

import Link from "next/link";
import React, { useState } from "react";
import { CheckCircle2, Lock, Send } from "lucide-react";

import {
  FEEDBACK_AREAS,
  FEEDBACK_CATEGORIES,
  RETURN_INTENTIONS,
} from "@/lib/feedback/constants";
import f from "./Feedback.module.css";

interface FeedbackViewProps {
  theme: "dark" | "light";
  onNotice?: (message: string, type?: "success" | "error") => void;
}

export default function FeedbackView({ theme, onNotice }: FeedbackViewProps) {
  const [rating, setRating] = useState<number>(5);
  const [valuableArea, setValuableArea] = useState<string>(FEEDBACK_AREAS[0]);
  const [category, setCategory] = useState<string>(FEEDBACK_CATEGORIES[0]);
  const [comment, setComment] = useState("");
  const [returnIntention, setReturnIntention] = useState<string>(RETURN_INTENTIONS[0]);
  const [optionalContact, setOptionalContact] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMessage(null);
    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          overallRating: rating,
          valuableArea,
          category,
          comment: comment.trim(),
          returnIntention,
          optionalContact: optionalContact.trim() || undefined,
          theme,
          viewportWidth: typeof window !== "undefined" ? window.innerWidth : undefined,
        }),
      });
      const json = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        id?: string;
        message?: string;
      };
      if (!response.ok || !json.ok) {
        throw new Error(json.message || "Unable to submit feedback right now.");
      }
      setSubmittedId(json.id ?? "saved");
      setComment("");
      setOptionalContact("");
      onNotice?.("JazakAllahu khayran. Your beta feedback was saved.", "success");
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Could not submit feedback right now.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={f.feedbackRoot}>
      <header className={f.headerBlock}>
        <h1 className={f.title}>Share Early Access Feedback</h1>
        <p className={f.subtitle}>
          Help shape Safh before the Buildathon release. Both guest learners and signed-in users
          can share bugs, usability friction, or suggestions here.
        </p>
      </header>

      {submittedId ? (
        <section className={f.formPanel} aria-label="Feedback confirmation">
          <div style={{ display: "flex", alignItems: "center", gap: 10, color: "var(--status-success)" }}>
            <CheckCircle2 size={20} />
            <strong>Feedback received</strong>
          </div>
          <p className={f.subtitle}>
            JazakAllahu khayran for taking time to test Safh Early Access. Every report directly
            informs stability, Quran typography, and revision flow improvements.
          </p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button
              type="button"
              className={f.secondaryLink}
              onClick={() => setSubmittedId(null)}
            >
              Submit another note
            </button>
            <Link href="/today" className={f.submitBtn}>
              Return to Today
            </Link>
          </div>
        </section>
      ) : (
        <form className={f.formPanel} onSubmit={(e) => void handleSubmit(e)}>
          <div className={f.field}>
            <span className={f.label}>Overall experience (1 = poor, 5 = calm &amp; helpful)</span>
            <div className={f.ratingRow} role="radiogroup" aria-label="Overall experience rating">
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={rating === value}
                  className={`${f.ratingBtn} ${rating === value ? f.ratingBtnActive : ""}`}
                  onClick={() => setRating(value)}
                >
                  {value}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
            <label className={f.field}>
              <span className={f.label}>Area you tested most</span>
              <select
                className={f.select}
                value={valuableArea}
                onChange={(e) => setValuableArea(e.target.value)}
              >
                {FEEDBACK_AREAS.map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </select>
            </label>

            <label className={f.field}>
              <span className={f.label}>Feedback type</span>
              <select
                className={f.select}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {FEEDBACK_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className={f.field}>
            <span className={f.label}>What worked well, felt confusing, or broke? *</span>
            <textarea
              required
              minLength={4}
              maxLength={1200}
              className={f.textarea}
              placeholder="Share device/browser details if reporting a layout or audio issue..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
          </label>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
            <label className={f.field}>
              <span className={f.label}>How likely are you to use Safh again?</span>
              <select
                className={f.select}
                value={returnIntention}
                onChange={(e) => setReturnIntention(e.target.value)}
              >
                {RETURN_INTENTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>

            <label className={f.field}>
              <span className={f.label}>Optional email or handle (only if you want a reply)</span>
              <input
                type="text"
                maxLength={120}
                className={f.input}
                placeholder="Optional"
                value={optionalContact}
                onChange={(e) => setOptionalContact(e.target.value)}
              />
            </label>
          </div>

          <div className={f.privacyNote}>
            <Lock size={14} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>
              Privacy guaranteed: No private Quran notes, memorisation logs, weak ayahs, or voice
              recordings are collected or attached to feedback reports.
            </span>
          </div>

          {errorMessage ? <div className={f.errorBox}>{errorMessage}</div> : null}

          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button
              type="submit"
              className={f.submitBtn}
              disabled={submitting || comment.trim().length < 4}
            >
              <Send size={15} />
              <span>{submitting ? "Sending..." : "Submit Feedback"}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

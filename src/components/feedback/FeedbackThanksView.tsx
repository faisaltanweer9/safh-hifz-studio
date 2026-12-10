"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import React from "react";
import { ArrowRight, CheckCircle2, Sparkles } from "lucide-react";

import { FEEDBACK_RETENTION_DAYS } from "@/lib/feedback/constants";
import f from "./Feedback.module.css";

export default function FeedbackThanksView() {
  const params = useSearchParams();
  const refId = params.get("ref") ?? "";
  const kind = params.get("kind") ?? "quick";

  return (
    <div className={f.feedbackRoot}>
      <section className={f.formPanel} aria-label="Feedback confirmation">
        <div style={{ display: "flex", alignItems: "center", gap: 10, color: "var(--status-success)" }}>
          <CheckCircle2 size={22} />
          <span className={f.eyebrowPill}>Saved securely</span>
        </div>

        <h1 className={f.title}>JazakAllahu khayran.</h1>
        <p className={f.subtitle}>
          Thank you for testing Safh Early Access. Your input helps keep every Quran flow calm,
          honest, and dependable.
        </p>

        {refId ? (
          <div className={f.privacyNote}>
            <span>
              Reference ID: <strong>{refId}</strong> · Retained up to {FEEDBACK_RETENTION_DAYS}{" "}
              days. Save this reference ID if you ever wish to withdraw your submission.
            </span>
          </div>
        ) : null}

        <div className={f.ctaRow} style={{ marginTop: 6 }}>
          <Link href="/today" className={f.submitBtn}>
            <span>Return to Today</span>
            <ArrowRight size={15} />
          </Link>

          {kind === "quick" ? (
            <Link href="/feedback/research" className={f.secondaryLink}>
              <Sparkles size={15} />
              <span>Optional: Take 2-min SUS Survey</span>
            </Link>
          ) : null}
        </div>
      </section>
    </div>
  );
}

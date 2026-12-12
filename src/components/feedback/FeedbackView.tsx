"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useEffect, useMemo, useState } from "react";
import { Lock, Send, Sparkles } from "lucide-react";

import {
  DEFAULT_RESEARCH_ROUND,
  DEVICE_CATEGORIES,
  EXPLORABLE_FEATURES,
  FEEDBACK_CONSENT_VERSION,
  FEEDBACK_RETENTION_DAYS,
  LEARNER_TYPES,
  RETURN_LIKELIHOOD_OPTIONS,
  SAFH_BUILD_VERSION,
} from "@/lib/feedback/constants";
import f from "./Feedback.module.css";
import {
  createSubmissionIdempotencyKey,
  getOrCreateParticipantId,
} from "./research-client";

interface FeedbackViewProps {
  theme: "dark" | "light";
  onNotice?: (message: string, type?: "success" | "error") => void;
}

export default function FeedbackView({ theme, onNotice }: FeedbackViewProps) {
  const router = useRouter();
  const [learnerType, setLearnerType] = useState<string>(LEARNER_TYPES[2]);
  const [deviceCategory, setDeviceCategory] = useState<string>(DEVICE_CATEGORIES[0]);

  useEffect(() => {
    if (window.innerWidth < 768) {
      setDeviceCategory(DEVICE_CATEGORIES[2]);
    }
  }, []);
  const [overallSatisfaction, setOverallSatisfaction] = useState<number>(5);
  const [exploredFeatures, setExploredFeatures] = useState<string[]>([]);
  const [mostValuableFeature, setMostValuableFeature] = useState<string>("");
  const [difficultyDescription, setDifficultyDescription] = useState("");
  const [returnIntention, setReturnIntention] = useState<number>(4);
  const [improvementSuggestion, setImprovementSuggestion] = useState("");
  const [optionalBugReport, setOptionalBugReport] = useState("");

  const [optionalContactPermission, setOptionalContactPermission] = useState(false);
  const [optionalContactDetails, setOptionalContactDetails] = useState("");

  // Must NEVER be preselected
  const [adultConfirmed, setAdultConfirmed] = useState(false);
  const [consentAccepted, setConsentAccepted] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const idempotencyKey = useMemo(() => createSubmissionIdempotencyKey("quick"), []);

  const toggleFeature = (feat: string) => {
    setExploredFeatures((prev) =>
      prev.includes(feat) ? prev.filter((x) => x !== feat) : [...prev, feat],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adultConfirmed || !consentAccepted) {
      setErrorMessage(
        "Please confirm both voluntary consent and that you are 18 years or older.",
      );
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);

    try {
      const participantId = getOrCreateParticipantId();
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          idempotencyKey,
          participantId,
          submissionKind: "quick",
          buildVersion: SAFH_BUILD_VERSION,
          researchRound: DEFAULT_RESEARCH_ROUND,
          consentAccepted,
          adultConfirmed,
          learnerType,
          deviceCategory,
          overallSatisfaction,
          exploredFeatures,
          mostValuableFeature: mostValuableFeature || undefined,
          difficultyDescription: difficultyDescription.trim() || undefined,
          returnIntention,
          improvementSuggestion: improvementSuggestion.trim() || undefined,
          optionalBugReport: optionalBugReport.trim() || undefined,
          optionalContactPermission,
          optionalContactDetails:
            optionalContactPermission && optionalContactDetails.trim()
              ? optionalContactDetails.trim()
              : undefined,
          theme,
          viewportWidth: typeof window !== "undefined" ? window.innerWidth : undefined,
        }),
      });

      const json = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        responseId?: string;
        message?: string;
      };

      if (!response.ok || !json.ok) {
        throw new Error(json.message || "Unable to save feedback right now.");
      }

      onNotice?.("JazakAllahu khayran. Your beta feedback has been saved.", "success");
      const target = `/feedback/thanks?ref=${encodeURIComponent(json.responseId ?? "saved")}&kind=quick`;
      router.push(target);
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
        <span className={f.eyebrowPill}>Quick Beta Feedback · ~1–2 minutes</span>
        <h1 className={f.title}>Help shape Safh Early Access</h1>
        <p className={f.subtitle}>
          Share what worked well or felt unclear. Both guests and signed-in users can respond
          without sharing private contact info.{" "}
          <Link
            href="/feedback/research"
            style={{ color: "var(--accent-primary)", textDecoration: "underline" }}
          >
            Want to help deeper? Take the optional SUS usability survey →
          </Link>
        </p>
      </header>

      <form className={f.formPanel} onSubmit={(e) => void handleSubmit(e)}>
        <div className={f.twoCol}>
          <label className={f.field}>
            <span className={f.label}>1. What best describes your Quran goal?</span>
            <select
              className={f.select}
              value={learnerType}
              onChange={(e) => setLearnerType(e.target.value)}
            >
              {LEARNER_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>

          <label className={f.field}>
            <span className={f.label}>2. Primary device used</span>
            <select
              className={f.select}
              value={deviceCategory}
              onChange={(e) => setDeviceCategory(e.target.value)}
            >
              {DEVICE_CATEGORIES.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>
        </div>

        <fieldset className={f.fieldsetClean}>
          <legend className={f.label}>3. Overall satisfaction (1 = poor, 5 = excellent)</legend>
          <div className={f.ratingRow} role="radiogroup" aria-label="Overall satisfaction">
            {[1, 2, 3, 4, 5].map((val) => (
              <button
                key={val}
                type="button"
                role="radio"
                aria-checked={overallSatisfaction === val}
                className={`${f.ratingBtn} ${overallSatisfaction === val ? f.ratingBtnActive : ""}`}
                onClick={() => setOverallSatisfaction(val)}
              >
                {val}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className={f.fieldsetClean}>
          <legend className={f.label}>4. Which parts of Safh did you explore?</legend>
          <div className={f.chipGroup}>
            {EXPLORABLE_FEATURES.map((feat) => {
              const active = exploredFeatures.includes(feat);
              return (
                <button
                  key={feat}
                  type="button"
                  aria-pressed={active}
                  className={`${f.chipToggle} ${active ? f.chipToggleActive : ""}`}
                  onClick={() => toggleFeature(feat)}
                >
                  {feat}
                </button>
              );
            })}
          </div>
        </fieldset>

        <label className={f.field}>
          <span className={f.label}>5. Which feature felt most valuable? (optional)</span>
          <select
            className={f.select}
            value={mostValuableFeature}
            onChange={(e) => setMostValuableFeature(e.target.value)}
          >
            <option value="">Skip / No single choice</option>
            {EXPLORABLE_FEATURES.map((feat) => (
              <option key={feat} value={feat}>
                {feat}
              </option>
            ))}
          </select>
        </label>

        <label className={f.field}>
          <span className={f.label}>6. What felt confusing or difficult? (optional)</span>
          <textarea
            maxLength={1200}
            className={f.textarea}
            placeholder="Describe anything that felt unclear or got in your way..."
            value={difficultyDescription}
            onChange={(e) => setDifficultyDescription(e.target.value)}
          />
        </label>

        <fieldset className={f.fieldsetClean}>
          <legend className={f.label}>7. How likely are you to use Safh again?</legend>
          <div className={f.chipGroup} role="radiogroup" aria-label="Likelihood of using Safh again">
            {RETURN_LIKELIHOOD_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={returnIntention === opt.value}
                className={`${f.chipToggle} ${returnIntention === opt.value ? f.chipToggleActive : ""}`}
                onClick={() => setReturnIntention(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </fieldset>

        <label className={f.field}>
          <span className={f.label}>8. Most important improvement you would like next (optional)</span>
          <textarea
            maxLength={1200}
            className={f.textarea}
            placeholder="What single change would make Safh genuinely better for your Quran routine?"
            value={improvementSuggestion}
            onChange={(e) => setImprovementSuggestion(e.target.value)}
          />
        </label>

        <label className={f.field}>
          <span className={f.label}>Bug report (optional)</span>
          <textarea
            maxLength={1200}
            className={f.textarea}
            placeholder="Browser/device, steps to reproduce, or audio/layout defect if any..."
            value={optionalBugReport}
            onChange={(e) => setOptionalBugReport(e.target.value)}
          />
        </label>

        <div className={f.consentBox}>
          <label className={f.checkboxRow}>
            <input
              type="checkbox"
              checked={optionalContactPermission}
              onChange={(e) => setOptionalContactPermission(e.target.checked)}
            />
            <span>
              I allow Safh researchers to contact me optionally about this feedback (optional — leave
              unchecked to remain completely anonymous).
            </span>
          </label>

          {optionalContactPermission ? (
            <label className={f.field}>
              <span className={f.label}>Email or handle (optional)</span>
              <input
                type="text"
                maxLength={120}
                className={f.input}
                placeholder="name@example.com or handle"
                value={optionalContactDetails}
                onChange={(e) => setOptionalContactDetails(e.target.value)}
              />
            </label>
          ) : null}
        </div>

        <section className={f.consentBox} aria-label="Voluntary research consent">
          <strong className={f.sectionHeading}>Voluntary Research Consent ({FEEDBACK_CONSENT_VERSION})</strong>
          <p className={f.metaText}>
            Participation is completely voluntary, and you may skip optional questions. Anonymised
            aggregate insights help improve Safh and may appear in our Ramadan Buildathon summary.
            Private Quran notes, memorisation records, intentions, and voice data are never
            collected. Records are retained up to {FEEDBACK_RETENTION_DAYS} days and can be
            withdrawn anytime via your reference ID shown after submission.
          </p>

          <label className={f.checkboxRow}>
            <input
              type="checkbox"
              required
              checked={adultConfirmed}
              onChange={(e) => setAdultConfirmed(e.target.checked)}
            />
            <span>I confirm that I am aged 18 or older. *</span>
          </label>

          <label className={f.checkboxRow}>
            <input
              type="checkbox"
              required
              checked={consentAccepted}
              onChange={(e) => setConsentAccepted(e.target.checked)}
            />
            <span>I agree to submit my voluntary beta feedback under this privacy notice. *</span>
          </label>
        </section>

        <div className={f.privacyNote}>
          <Lock size={14} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>No session recordings, fingerprinting, or Quran learning history are attached.</span>
        </div>

        {errorMessage ? <div className={f.errorBox} role="alert">{errorMessage}</div> : null}

        <div className={f.ctaRow} style={{ justifyContent: "space-between" }}>
          <Link href="/feedback/research" className={f.secondaryLink}>
            <Sparkles size={15} />
            <span>Switch to Full SUS Research Survey</span>
          </Link>

          <button type="submit" className={f.submitBtn} disabled={submitting}>
            <Send size={15} />
            <span>{submitting ? "Submitting..." : "Submit Feedback"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

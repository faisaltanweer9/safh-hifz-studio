"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Lock, Send, Sparkles } from "lucide-react";

import {
  DEFAULT_RESEARCH_ROUND,
  DEVICE_CATEGORIES,
  EXPLORABLE_FEATURES,
  FEEDBACK_CONSENT_VERSION,
  FEEDBACK_RETENTION_DAYS,
  LEARNER_TYPES,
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

const QUICK_SATISFACTION_OPTIONS = [
  { value: 1, short: "1", label: "Poor" },
  { value: 2, short: "2", label: "Tough" },
  { value: 3, short: "3", label: "Okay" },
  { value: 4, short: "4", label: "Good" },
  { value: 5, short: "5", label: "Great" },
] as const;

const QUICK_RETURN_OPTIONS = [
  { value: 1, label: "Not likely" },
  { value: 2, label: "Unlikely" },
  { value: 3, label: "Unsure" },
  { value: 4, label: "Likely" },
  { value: 5, label: "Definitely" },
] as const;

const QUICK_STARTER_TAGS = [
  "Easy to start",
  "Audio helped",
  "Love Jannah Tree",
  "Felt confusing",
  "Found a bug",
] as const;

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
  const [returnIntention, setReturnIntention] = useState<number>(5);
  const [quickNote, setQuickNote] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);

  // Progressive disclosure optional details
  const [showOptionalDetails, setShowOptionalDetails] = useState(false);
  const [showPrivacyDetails, setShowPrivacyDetails] = useState(false);
  const [exploredFeatures, setExploredFeatures] = useState<string[]>([]);
  const [mostValuableFeature, setMostValuableFeature] = useState<string>("");
  const [difficultyDescription, setDifficultyDescription] = useState("");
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

  const toggleStarterTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag],
    );
    if ((tag === "Found a bug" || tag === "Felt confusing") && !showOptionalDetails) {
      setShowOptionalDetails(true);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adultConfirmed || !consentAccepted) {
      setErrorMessage(
        "Please tick both quick confirmations above Submit before sending.",
      );
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);

    const combinedNote = [
      selectedTags.length > 0 ? `[${selectedTags.join(", ")}]` : "",
      quickNote.trim(),
    ]
      .filter(Boolean)
      .join(" ");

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
          improvementSuggestion: combinedNote || undefined,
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

      onNotice?.("JazakAllahu khayran. Your feedback has been saved.", "success");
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
        <span className={f.eyebrowPill}>
          20-Second Feedback · {DEFAULT_RESEARCH_ROUND} · Anonymous
        </span>
        <h1 className={f.title}>How is Safh working for you?</h1>
        <p className={f.subtitle}>
          Just tap your rating and drop an optional quick note—everything else is optional.
        </p>
      </header>

      <form className={f.formPanel} onSubmit={(e) => void handleSubmit(e)}>
        <fieldset className={f.fieldsetClean}>
          <legend className={f.label}>1. How did Safh feel today?</legend>
          <div className={f.ratingScaleGrid} role="radiogroup" aria-label="Overall satisfaction">
            {QUICK_SATISFACTION_OPTIONS.map((opt) => {
              const active = overallSatisfaction === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={`${f.ratingCardBtn} ${active ? f.ratingCardBtnActive : ""}`}
                  onClick={() => setOverallSatisfaction(opt.value)}
                >
                  <strong className={f.ratingNum}>{opt.short}</strong>
                  <span className={f.ratingWord}>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset className={f.fieldsetClean}>
          <legend className={f.label}>2. Would you use Safh again?</legend>
          <div className={f.chipGroup} role="radiogroup" aria-label="Likelihood of using Safh again">
            {QUICK_RETURN_OPTIONS.map((opt) => (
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

        <div className={f.field}>
          <label htmlFor="quick-feedback-note" className={f.label}>
            3. Anything to share? <span className={f.optionalMuted}>(optional)</span>
          </label>
          <div className={f.chipGroup} aria-label="Quick feedback tags">
            {QUICK_STARTER_TAGS.map((tag) => {
              const active = selectedTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  aria-pressed={active}
                  className={`${f.chipToggle} ${active ? f.chipToggleActive : ""}`}
                  onClick={() => toggleStarterTag(tag)}
                >
                  {tag}
                </button>
              );
            })}
          </div>
          <textarea
            id="quick-feedback-note"
            maxLength={1200}
            className={f.textarea}
            placeholder="Share a quick thought, what felt unclear, or what you'd love next…"
            value={quickNote}
            onChange={(e) => setQuickNote(e.target.value)}
          />
        </div>

        {/* Progressive disclosure: extra details hidden cleanly unless opened */}
        <div className={f.optionalDisclosureWrap}>
          <button
            type="button"
            className={f.disclosureToggleBtn}
            aria-expanded={showOptionalDetails}
            onClick={() => setShowOptionalDetails((prev) => !prev)}
          >
            <span>
              Add optional details{" "}
              <span className={f.optionalMuted}>(goal, features explored, bug report, reply)</span>
            </span>
            {showOptionalDetails ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>

          {showOptionalDetails ? (
            <div className={f.optionalBody}>
              <div className={f.twoCol}>
                <label className={f.field}>
                  <span className={f.label}>Your Quran goal</span>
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
                  <span className={f.label}>Device</span>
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
                <legend className={f.label}>Which parts of Safh did you try?</legend>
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
                <span className={f.label}>Most helpful feature</span>
                <select
                  className={f.select}
                  value={mostValuableFeature}
                  onChange={(e) => setMostValuableFeature(e.target.value)}
                >
                  <option value="">Skip</option>
                  {EXPLORABLE_FEATURES.map((feat) => (
                    <option key={feat} value={feat}>
                      {feat}
                    </option>
                  ))}
                </select>
              </label>

              <label className={f.field}>
                <span className={f.label}>Anything confusing?</span>
                <textarea
                  maxLength={1200}
                  className={f.textareaCompact}
                  placeholder="Optional: tell us where you got stuck…"
                  value={difficultyDescription}
                  onChange={(e) => setDifficultyDescription(e.target.value)}
                />
              </label>

              <label className={f.field}>
                <span className={f.label}>Bug details</span>
                <textarea
                  maxLength={1200}
                  className={f.textareaCompact}
                  placeholder="Optional: browser, audio, or layout bug…"
                  value={optionalBugReport}
                  onChange={(e) => setOptionalBugReport(e.target.value)}
                />
              </label>

              <div className={f.optionalContactWrap}>
                <label className={f.checkboxRow}>
                  <input
                    type="checkbox"
                    checked={optionalContactPermission}
                    onChange={(e) => setOptionalContactPermission(e.target.checked)}
                  />
                  <span>You may follow up with me about this feedback (optional)</span>
                </label>
                {optionalContactPermission ? (
                  <input
                    type="text"
                    maxLength={120}
                    className={f.input}
                    placeholder="Email or handle (optional)"
                    value={optionalContactDetails}
                    onChange={(e) => setOptionalContactDetails(e.target.value)}
                  />
                ) : null}
              </div>
            </div>
          ) : null}
        </div>

        <section className={f.consentBox} aria-label="Quick privacy confirmation">
          <div className={f.consentHeaderRow}>
            <span className={f.privacySummaryInline}>
              <Lock size={14} style={{ flexShrink: 0 }} />
              <span>Anonymous feedback · No Quran notes or learning history attached.</span>
            </span>
            <button
              type="button"
              className={f.inlineTextBtn}
              onClick={() => setShowPrivacyDetails((prev) => !prev)}
            >
              {showPrivacyDetails ? "Hide notice" : "Privacy notice"}
            </button>
          </div>

          {showPrivacyDetails ? (
            <p className={f.metaText}>
              Voluntary beta notice ({FEEDBACK_CONSENT_VERSION}): Anonymised aggregate insights help
              improve Safh for the Ramadan Buildathon. Private Quran notes, memorisation records,
              intentions, and voice data are never collected. Retained up to {FEEDBACK_RETENTION_DAYS}{" "}
              days and removable anytime via your submission reference ID.
            </p>
          ) : null}

          <div className={f.compactChecks}>
            <label className={f.checkboxRow}>
              <input
                type="checkbox"
                required
                checked={adultConfirmed}
                onChange={(e) => setAdultConfirmed(e.target.checked)}
              />
              <span>I confirm I am 18 or older *</span>
            </label>

            <label className={f.checkboxRow}>
              <input
                type="checkbox"
                required
                checked={consentAccepted}
                onChange={(e) => setConsentAccepted(e.target.checked)}
              />
              <span>I agree to submit this feedback anonymously *</span>
            </label>
          </div>
        </section>

        {errorMessage ? (
          <div className={f.errorBox} role="alert">
            {errorMessage}
          </div>
        ) : null}

        <div className={f.ctaRow} style={{ justifyContent: "space-between" }}>
          <Link href="/feedback/research" className={f.researchQuietLink}>
            <Sparkles size={14} />
            <span>Have 2 extra minutes? Optional SUS usability survey →</span>
          </Link>

          <button type="submit" className={f.submitBtn} disabled={submitting}>
            <Send size={15} />
            <span>{submitting ? "Sending…" : "Send Feedback"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

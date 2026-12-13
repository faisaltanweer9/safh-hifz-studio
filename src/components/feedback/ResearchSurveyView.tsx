"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ChevronDown, ChevronUp, Lock, Send } from "lucide-react";

import {
  DEFAULT_RESEARCH_ROUND,
  DEVICE_CATEGORIES,
  FEATURE_RESEARCH_ITEMS,
  FEEDBACK_CONSENT_VERSION,
  FEEDBACK_RETENTION_DAYS,
  LEARNER_TYPES,
  SAFH_BUILD_VERSION,
  SUS_SCALE_LABELS,
  SUS_STATEMENTS,
  type FeatureRatingValue,
  type FeatureResearchKey,
} from "@/lib/feedback/constants";
import f from "./Feedback.module.css";
import {
  createSubmissionIdempotencyKey,
  getOrCreateParticipantId,
} from "./research-client";

interface ResearchSurveyViewProps {
  theme: "dark" | "light";
  onNotice?: (message: string, type?: "success" | "error") => void;
}

export default function ResearchSurveyView({ theme, onNotice }: ResearchSurveyViewProps) {
  const router = useRouter();
  const [learnerType, setLearnerType] = useState<string>(LEARNER_TYPES[2]);
  const [deviceCategory, setDeviceCategory] = useState<string>(DEVICE_CATEGORIES[0]);

  useEffect(() => {
    if (window.innerWidth < 768) {
      setDeviceCategory(DEVICE_CATEGORIES[2]);
    }
  }, []);

  const [susValues, setSusValues] = useState<Array<number | null>>(() =>
    Array.from({ length: 10 }, () => null),
  );
  const [featureRatings, setFeatureRatings] = useState<
    Partial<Record<FeatureResearchKey, FeatureRatingValue>>
  >({});
  const [showFeatureSection, setShowFeatureSection] = useState(false);
  const [showPrivacyDetails, setShowPrivacyDetails] = useState(false);
  const [improvementSuggestion, setImprovementSuggestion] = useState("");
  const [adultConfirmed, setAdultConfirmed] = useState(false);
  const [consentAccepted, setConsentAccepted] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const idempotencyKey = useMemo(() => createSubmissionIdempotencyKey("research"), []);

  const susAnsweredCount = susValues.filter((v) => v !== null && v >= 1 && v <= 5).length;
  const allSusAnswered = susAnsweredCount === SUS_STATEMENTS.length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allSusAnswered) {
      setErrorMessage(
        `Please answer all 10 quick statements (${susAnsweredCount}/10 completed so far).`,
      );
      return;
    }
    if (!adultConfirmed || !consentAccepted) {
      setErrorMessage(
        "Please tick both quick confirmations above Submit before sending.",
      );
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          idempotencyKey,
          participantId: getOrCreateParticipantId(),
          submissionKind: "research",
          buildVersion: SAFH_BUILD_VERSION,
          researchRound: DEFAULT_RESEARCH_ROUND,
          consentAccepted,
          adultConfirmed,
          learnerType,
          deviceCategory,
          susResponses: susValues,
          featureRatings,
          improvementSuggestion: improvementSuggestion.trim() || undefined,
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
        throw new Error(json.message || "Unable to save research survey.");
      }

      onNotice?.("JazakAllahu khayran. Usability survey saved.", "success");
      router.push(
        `/feedback/thanks?ref=${encodeURIComponent(json.responseId ?? "saved")}&kind=research`,
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Could not submit research responses.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={f.feedbackRoot}>
      <header className={f.headerBlock}>
        <div className={f.ctaRow} style={{ justifyContent: "space-between" }}>
          <Link href="/feedback" className={f.secondaryLink}>
            <ArrowLeft size={14} />
            <span>Back to 20s Feedback</span>
          </Link>
          <span className={f.eyebrowPill}>
            Optional Research Survey · {DEFAULT_RESEARCH_ROUND} · ~2 minutes
          </span>
        </div>

        <h1 className={f.title}>Quick Usability Survey (SUS)</h1>
        <p className={f.subtitle}>
          Tap 1–5 for each short statement below based on your first impression. Everything beyond
          these 10 taps is optional.
        </p>
      </header>

      <form className={f.formPanel} onSubmit={(e) => void handleSubmit(e)}>
        <div className={f.progressHeader} aria-live="polite">
          <div className={f.progressTextRow}>
            <strong className={f.sectionHeading}>10 Quick Statements *</strong>
            <span className={f.eyebrowPill}>
              {susAnsweredCount} / {SUS_STATEMENTS.length} answered
            </span>
          </div>
          <div className={f.progressTrack} aria-hidden="true">
            <div
              className={f.progressFill}
              style={{ width: `${(susAnsweredCount / SUS_STATEMENTS.length) * 100}%` }}
            />
          </div>
        </div>

        <section className={f.susList} aria-label="System Usability Scale statements">
          {SUS_STATEMENTS.map((statement, idx) => (
            <fieldset key={statement} className={f.susItemCard}>
              <legend className={f.susLegend}>
                {idx + 1}. {statement}
              </legend>
              <div className={f.likertGrid} role="radiogroup" aria-label={`Statement ${idx + 1}`}>
                {SUS_SCALE_LABELS.map((opt) => {
                  const selected = susValues[idx] === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={`${f.likertOption} ${selected ? f.likertOptionActive : ""}`}
                      onClick={() =>
                        setSusValues((prev) =>
                          prev.map((v, i) => (i === idx ? opt.value : v)),
                        )
                      }
                    >
                      <strong>{opt.value}</strong>
                      <span style={{ fontSize: "0.68rem" }}>
                        {opt.value === 1
                          ? "Disagree"
                          : opt.value === 3
                            ? "Neutral"
                            : opt.value === 5
                              ? "Agree"
                              : ""}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ))}
        </section>

        <div className={f.optionalDisclosureWrap}>
          <button
            type="button"
            className={f.disclosureToggleBtn}
            aria-expanded={showFeatureSection}
            onClick={() => setShowFeatureSection((prev) => !prev)}
          >
            <span>
              Optional: Rate specific Safh features &amp; profile{" "}
              <span className={f.optionalMuted}>(skip anytime)</span>
            </span>
            {showFeatureSection ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>

          {showFeatureSection ? (
            <div className={f.optionalBody}>
              <div className={f.twoCol}>
                <label className={f.field}>
                  <span className={f.label}>Learner profile</span>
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
                  <span className={f.label}>Device category</span>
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

              <p className={f.metaText} style={{ margin: 0 }}>
                Rating scale: <strong>1 = Strongly disagree</strong> ·{" "}
                <strong>3 = Neutral</strong> · <strong>5 = Strongly agree</strong> ·{" "}
                <strong>N/A = Did not try</strong>
              </p>

              <div className={f.susList}>
                {FEATURE_RESEARCH_ITEMS.map((item) => {
                  const current = featureRatings[item.key];
                  return (
                    <fieldset key={item.key} className={f.susItemCard}>
                      <legend className={f.susLegend}>{item.label}</legend>
                      <div className={f.likertGridWithNa} role="radiogroup" aria-label={item.label}>
                        {([1, 2, 3, 4, 5] as const).map((val) => (
                          <button
                            key={val}
                            type="button"
                            role="radio"
                            aria-checked={current === val}
                            className={`${f.likertOption} ${current === val ? f.likertOptionActive : ""}`}
                            onClick={() =>
                              setFeatureRatings((prev) => ({ ...prev, [item.key]: val }))
                            }
                          >
                            <strong>{val}</strong>
                            <span style={{ fontSize: "0.66rem" }}>
                              {val === 1 ? "Disagree" : val === 3 ? "Neutral" : val === 5 ? "Agree" : ""}
                            </span>
                          </button>
                        ))}
                        <button
                          type="button"
                          role="radio"
                          aria-checked={current === "na"}
                          className={`${f.likertOption} ${current === "na" ? f.likertOptionActive : ""}`}
                          onClick={() =>
                            setFeatureRatings((prev) => ({ ...prev, [item.key]: "na" }))
                          }
                        >
                          <strong>N/A</strong>
                          <span style={{ fontSize: "0.66rem" }}>Skipped</span>
                        </button>
                      </div>
                    </fieldset>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>

        <label className={f.field}>
          <span className={f.label}>
            Anything else to share? <span className={f.optionalMuted}>(optional)</span>
          </span>
          <textarea
            maxLength={1200}
            className={f.textareaCompact}
            placeholder="Any closing thoughts on clarity, typography, or flows…"
            value={improvementSuggestion}
            onChange={(e) => setImprovementSuggestion(e.target.value)}
          />
        </label>

        <section className={f.consentBox} aria-label="Research consent and participant confirmation">
          <div className={f.consentHeaderRow}>
            <span className={f.privacySummaryInline}>
              <Lock size={14} style={{ flexShrink: 0 }} />
              <span>Anonymous usability study · Private Quran data is never collected.</span>
            </span>
            <button
              type="button"
              className={f.inlineTextBtn}
              onClick={() => setShowPrivacyDetails((prev) => !prev)}
            >
              {showPrivacyDetails ? "Hide notice" : "Research notice"}
            </button>
          </div>

          {showPrivacyDetails ? (
            <p className={f.metaText}>
              Informed consent ({FEEDBACK_CONSENT_VERSION}): Voluntary and anonymous unless you
              separately share contact info. Aggregate SUS insights may inform our Ramadan
              Buildathon report. Retained up to {FEEDBACK_RETENTION_DAYS} days and removable anytime
              via your confirmation reference ID.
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
              <span>I consent to submit this usability survey anonymously *</span>
            </label>
          </div>
        </section>

        {errorMessage ? (
          <div className={f.errorBox} role="alert">
            {errorMessage}
          </div>
        ) : null}

        <div className={f.ctaRow} style={{ justifyContent: "flex-end" }}>
          <button type="submit" className={f.submitBtn} disabled={submitting}>
            <Send size={15} />
            <span>{submitting ? "Submitting…" : "Submit Survey"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

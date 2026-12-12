"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Lock, Send } from "lucide-react";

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
  const [improvementSuggestion, setImprovementSuggestion] = useState("");
  const [adultConfirmed, setAdultConfirmed] = useState(false);
  const [consentAccepted, setConsentAccepted] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const idempotencyKey = useMemo(() => createSubmissionIdempotencyKey("research"), []);

  const allSusAnswered = susValues.every((v) => v !== null && v >= 1 && v <= 5);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adultConfirmed || !consentAccepted) {
      setErrorMessage(
        "Please confirm both voluntary research consent and that you are 18 years or older.",
      );
      return;
    }
    if (!allSusAnswered) {
      setErrorMessage("Please respond to all 10 System Usability Scale items before submitting.");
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
            <span>Quick Feedback</span>
          </Link>
          <span className={f.eyebrowPill}>Optional Research Survey · SUS</span>
        </div>

        <h1 className={f.title}>System Usability Study</h1>
        <p className={f.subtitle}>
          This optional questionnaire uses the standard 10-item System Usability Scale (SUS) followed
          by optional feature statements. Results help validate Safh before final Buildathon release.
        </p>
      </header>

      <form className={f.formPanel} onSubmit={(e) => void handleSubmit(e)}>
        <section className={f.consentBox} aria-label="Research consent and participant confirmation">
          <strong className={f.sectionHeading}>
            Informed Research Consent ({FEEDBACK_CONSENT_VERSION})
          </strong>
          <p className={f.metaText}>
            • Participation is voluntary and anonymous unless you separately share contact info.
            <br />
            • Anonymised aggregate findings may be presented in our Ramadan Buildathon summary.
            <br />
            • Private Quran notes, bookmarks, memorisation records, and audio are never collected.
            <br />
            • Responses are retained up to {FEEDBACK_RETENTION_DAYS} days and can be withdrawn using
            your confirmation reference ID.
          </p>

          <label className={f.checkboxRow}>
            <input
              type="checkbox"
              required
              checked={adultConfirmed}
              onChange={(e) => setAdultConfirmed(e.target.checked)}
            />
            <span>I confirm I am aged 18 years or older. *</span>
          </label>

          <label className={f.checkboxRow}>
            <input
              type="checkbox"
              required
              checked={consentAccepted}
              onChange={(e) => setConsentAccepted(e.target.checked)}
            />
            <span>I consent to participate in this usability study. *</span>
          </label>
        </section>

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

        <section className={f.susList} aria-label="System Usability Scale statements">
          <div>
            <h2 className={f.sectionHeading}>Part 1 — Standard System Usability Scale (10 items) *</h2>
            <p className={f.metaText}>
              Please answer all 10 statements quickly based on your immediate impression (1 = Strongly
              disagree, 5 = Strongly agree).
            </p>
          </div>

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
                          ? "Strongly disagree"
                          : opt.value === 3
                            ? "Neutral"
                            : opt.value === 5
                              ? "Strongly agree"
                              : ""}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ))}
        </section>

        <section className={f.susList} aria-label="Optional feature-specific ratings">
          <div>
            <h2 className={f.sectionHeading}>Part 2 — Feature Reflections (Optional)</h2>
            <p className={f.metaText}>
              Select &ldquo;N/A&rdquo; or leave skipped for any feature you did not try.
            </p>
          </div>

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
                      {val}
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
                    N/A
                  </button>
                </div>
              </fieldset>
            );
          })}
        </section>

        <label className={f.field}>
          <span className={f.label}>Additional usability notes (optional)</span>
          <textarea
            maxLength={1200}
            className={f.textarea}
            placeholder="Any closing thoughts on clarity, typography, or flows..."
            value={improvementSuggestion}
            onChange={(e) => setImprovementSuggestion(e.target.value)}
          />
        </label>

        <div className={f.privacyNote}>
          <Lock size={14} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            Participant SUS scores remain confidential for aggregate analysis and are not shown
            during active testing.
          </span>
        </div>

        {errorMessage ? <div className={f.errorBox} role="alert">{errorMessage}</div> : null}

        <div className={f.ctaRow} style={{ justifyContent: "flex-end" }}>
          <button type="submit" className={f.submitBtn} disabled={submitting}>
            <Send size={15} />
            <span>{submitting ? "Submitting..." : "Submit Usability Survey"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

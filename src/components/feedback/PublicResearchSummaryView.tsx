"use client";

import Image from "next/image";
import Link from "next/link";
import React from "react";
import { ArrowRight, CheckCircle2, Lock, ShieldCheck, Smartphone } from "lucide-react";

import f from "./Feedback.module.css";

interface ImprovementRow {
  theme: string;
  source: string;
  change: string;
  commits: string[];
}

const IMPROVEMENT_LOG: ImprovementRow[] = [
  {
    theme: "Strong core concept, mobile UI needed simplification & fewer setup screens",
    source: "Beta submission (0.7.0-beta) + mobile walkthrough",
    change:
      "Removed the 6-stage setup panel from normal learning, opened verses directly in focus mode from Al-Fatihah 1:1, and moved secondary tools into clean popovers.",
    commits: ["127de8a", "3e80c62", "ef4df88", "84f13e4"],
  },
  {
    theme: "Clearer Jannah Tree growth progression & immediate Dhikr feedback",
    source: "Beta submission (0.7.0-beta) + Oasis usability check",
    change:
      "Added curved water droplet animations to tree roots per Dhikr tap and automated daily drops from reading, listening, memorising, reviewing, quizzes, and Hadith insights.",
    commits: ["5754661", "8bc8a1f"],
  },
  {
    theme: "Heavy 20+ question research form caused user fatigue",
    source: "0.7.0-beta research response pattern & tester feedback",
    change:
      "Simplified /feedback into a fast 3-step check-in with optional expandable details while preserving /feedback/research for full SUS cohorts.",
    commits: ["eb6ec98"],
  },
  {
    theme: "Mobile header crowding (360px), jumping grading buttons & Today duplicate cards",
    source: "Direct phone/desktop testing observations",
    change:
      "Removed header Sign in crowding, kept Hifz grading cards in a steady vertical zone across short & long ayahs, removed duplicate Today cards, and simplified all labels.",
    commits: ["6af3982", "47f35d7"],
  },
  {
    theme: "Clearer Quran ID account creation & cross-device progress sync",
    source: "Direct beta onboarding review",
    change:
      "Built /signin (Sign in & Create Quran ID flow) plus non-destructive server snapshot backup and merge on sign-in.",
    commits: ["ea72b61", "b672458"],
  },
];

export default function PublicResearchSummaryView() {
  return (
    <div className={f.betaRoot}>
      <header className={f.headerBlock}>
        <span className={f.eyebrowPill}>
          <ShieldCheck size={13} />
          Public Anonymised Research Summary · 0.7.0-beta (Dec 2026)
        </span>
        <h1 className={f.title}>User Research &amp; Product Validation</h1>
        <p className={f.subtitle}>
          Anonymised findings from Safh Early Access (<code>beta-round-1</code>,{" "}
          <code>2026-12-11</code> to <code>2026-12-12</code>) retrieved from Upstash Redis (
          <code>safh:v2:feedback:responses</code>). All personal identifiers and contact details are
          omitted; internal testing notes are explicitly separated below.
        </p>
      </header>

      {/* 1. Honest Quantitative Overview */}
      <section aria-label="Verified beta research metrics">
        <div className={f.researchStatsGrid}>
          <div className={f.researchStatCard}>
            <span className={f.researchStatNum}>6</span>
            <span className={f.researchStatLabel}>Beta Submissions</span>
            <span className={f.researchStatSub}>4 Quick · 2 Extended SUS</span>
          </div>
          <div className={f.researchStatCard}>
            <span className={f.researchStatNum}>100%</span>
            <span className={f.researchStatLabel}>Mobile Testers (6 / 6)</span>
            <span className={f.researchStatSub}>
              <Smartphone size={12} style={{ display: "inline", verticalAlign: "-2px" }} />{" "}
              3 Dark · 3 Light
            </span>
          </div>
          <div className={f.researchStatCard}>
            <span className={f.researchStatNum}>5.0 / 5</span>
            <span className={f.researchStatLabel}>Satisfaction (n = 4)</span>
            <span className={f.researchStatSub}>Return likelihood: 4.8 / 5</span>
          </div>
          <div className={f.researchStatCard}>
            <span className={f.researchStatNum}>90.0</span>
            <span className={f.researchStatLabel}>Mean SUS Score (n = 2)</span>
            <span className={f.researchStatSub}>Scores: 85.0 &amp; 95.0 (0–100)</span>
          </div>
        </div>
      </section>

      {/* 2. Methodology & Honesty Disclosures */}
      <section className={f.pillarGrid} aria-label="Research transparency and limitations">
        <div className={f.pillarCard}>
          <h2 className={f.pillarTitle}>
            <CheckCircle2
              size={16}
              style={{ display: "inline", verticalAlign: "-3px", marginRight: 6, color: "var(--status-success)" }}
            />
            Cohort &amp; Pre-Simplification Caveat
          </h2>
          <p className={f.pillarBody}>
            Respondents were 3 active Hifz learners, 2 beginners, and 1 Quran reader (5 Quran ID, 1
            Guest). On 0.7.0-beta, both extended research entries paired high SUS (85.0, 95.0) with
            1-ratings across secondary feature-grid items (except Today guidance mean 3.0/5),
            confirming both form fatigue and friction on the unsimplified interface prior to our
            December 12–13 polish.
          </p>
        </div>

        <div className={f.pillarCard}>
          <h2 className={f.pillarTitle}>
            <Lock
              size={16}
              style={{ display: "inline", verticalAlign: "-3px", marginRight: 6, color: "var(--accent-primary)" }}
            />
            Zero Fabricated Data &amp; Privacy Policy
          </h2>
          <p className={f.pillarBody}>
            Formal moderated task rows (<code>safh:v2:feedback:tasks</code>) stand at{" "}
            <strong>0</strong>, so no SEQ scores are reported. Published verbatim testimonials stand
            at <strong>0</strong> because consent <code>2026-12-v1</code> covers anonymised
            aggregate insights rather than attributed quotes.
          </p>
        </div>
      </section>

      {/* 3. Feedback -> Change -> Commit Traceability */}
      <section className={f.field} aria-label="Feedback to commit mapping">
        <h2 className={f.sectionHeading}>How Real Feedback Shaped Safh</h2>
        <div className={f.researchTableWrap}>
          <table className={f.researchTable}>
            <thead>
              <tr>
                <th>Theme / Finding</th>
                <th>Evidence Source</th>
                <th>Product Improvement</th>
                <th>Commit(s)</th>
              </tr>
            </thead>
            <tbody>
              {IMPROVEMENT_LOG.map((row) => (
                <tr key={row.theme}>
                  <td>
                    <strong>{row.theme}</strong>
                  </td>
                  <td>{row.source}</td>
                  <td>{row.change}</td>
                  <td>
                    <div className={f.chipGroup}>
                      {row.commits.map((sha) => (
                        <code key={sha} className={f.commitChip}>
                          {sha}
                        </code>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 4. Before & After Visual Evidence */}
      <section className={f.field} aria-label="Before and after product screenshots">
        <h2 className={f.sectionHeading}>Before &amp; After Evidence (Mobile &amp; Desktop)</h2>

        <div className={f.beforeAfterPair}>
          <figure className={f.evidenceFigure}>
            <Image
              src="/research/before-hifz-mobile-stages.png"
              alt="Older mobile Hifz screen showing a tall 6-stage panel above the verse"
              width={390}
              height={760}
              className={f.evidenceImg}
            />
            <figcaption className={f.evidenceCaption}>
              <strong>Before:</strong> Heavy 6-stage setup &amp; check panels pushed the Quran verse
              near the bottom on phones.
            </figcaption>
          </figure>

          <figure className={f.evidenceFigure}>
            <Image
              src="/research/after-hifz-mobile.png"
              alt="Current 360px mobile Hifz screen showing uncluttered header and Quran text first"
              width={360}
              height={760}
              className={f.evidenceImg}
            />
            <figcaption className={f.evidenceCaption}>
              <strong>After (6af3982):</strong> Clean 360px header, full title visible, and
              script-faithful Quran text front and centre.
            </figcaption>
          </figure>
        </div>

        <div className={f.beforeAfterPair}>
          <figure className={f.evidenceFigure}>
            <Image
              src="/research/before-dhikr-pill.png"
              alt="Older Dhikr canvas pill displaying combined numbers 11 dot 14 of 33"
              width={480}
              height={160}
              className={f.evidenceImg}
            />
            <figcaption className={f.evidenceCaption}>
              <strong>Before:</strong> Canvas Dhikr counter showed two adjacent numbers (11 ·
              14/33) and Undo re-triggered splash animations.
            </figcaption>
          </figure>

          <figure className={f.evidenceFigure}>
            <Image
              src="/research/after-oasis-today.png"
              alt="Updated Jannah Tree view showing clear 0/33 pill and plain-language Water With Quran guide"
              width={720}
              height={460}
              className={f.evidenceImg}
            />
            <figcaption className={f.evidenceCaption}>
              <strong>After (6af3982 &amp; 47f35d7):</strong> Clear taps/33 badge, dedicated phrase
              switcher button, automatic Quran-linked drops, and jargon-free descriptions.
            </figcaption>
          </figure>
        </div>
      </section>

      <div className={f.ctaRow}>
        <Link href="/hifz" className={f.submitBtn}>
          <span>Try Hifz Studio</span>
          <ArrowRight size={15} />
        </Link>
        <Link href="/feedback" className={f.secondaryLink}>
          <span>Share Quick Feedback</span>
        </Link>
      </div>
    </div>
  );
}

"use client";

import Image from "next/image";
import Link from "next/link";
import React from "react";
import { ArrowRight, CheckCircle2, Lock, ShieldCheck, Smartphone } from "lucide-react";

import f from "./Feedback.module.css";

interface ImprovementRow {
  finding: string;
  source: string;
  change: string;
  commits: string[];
}

const EVOLUTION_LOG: ImprovementRow[] = [
  {
    finding: "Mobile UI needed simplification & lower initial learning curve",
    source: "Beta submission (R-01, SUS item 10) + phone walkthrough",
    change:
      "Removed the 6-stage setup panel from normal learning, opened verses directly in focus mode from Al-Fatihah 1:1, and moved secondary controls into clean popovers.",
    commits: ["127de8a", "3e80c62", "ef4df88", "84f13e4"],
  },
  {
    finding: "Jannah Tree level progression & Dhikr feedback needed clearer causality",
    source: "Beta submission (R-04) + Oasis walkthrough",
    change:
      "Animated water droplets into tree roots per Dhikr tap, automated daily drops from Quran reading/listening/quizzes/Hadith, isolated Azkar switching, and simplified the pill to taps/33.",
    commits: ["5754661", "8bc8a1f", "6af3982"],
  },
  {
    finding: "Extended research form & unlabelled 1–5 feature scale caused ambiguity",
    source: "0.7.0-beta data integrity audit + tester feedback",
    change:
      "Streamlined /feedback into a 3-step flow, added explicit Disagree–Agree labels on feature ratings, and separated follow-up beta-round-2 cleanly.",
    commits: ["eb6ec98"],
  },
  {
    finding: "360px header crowding, jumping grading buttons, duplicate Today card & jargon",
    source: "Internal mobile & desktop QA",
    change:
      "Moved top-bar Sign in into sidebar/More sheet, anchored focus-mode grading height across short and long ayahs, merged Today cards, and rewrote UI labels in plain language.",
    commits: ["6af3982", "47f35d7"],
  },
  {
    finding: "Quran ID account creation & cross-device progress continuity",
    source: "Internal beta onboarding review",
    change:
      "Built /signin (Sign in & Create Quran ID flow) paired with server-side snapshot backup and non-destructive merge.",
    commits: ["ea72b61", "b672458"],
  },
  {
    finding: "Flashcard toggle clarity, Juz / Parah continuity, Surah-grouped Revision & unified Tests",
    source: "Continuous Build-Week testing (Dec 13)",
    change:
      "Added direct 1-tap Hide/Reveal card flipping, instant flicker-free grading, Juz / Parah starting-ayah preservation, Surah-grouped Revision with inline Revision settings, and one clean list of all 8 Tests.",
    commits: ["97cad21", "a09d969", "5d215b8"],
  },
];

export default function PublicResearchSummaryView() {
  return (
    <div className={f.betaRoot}>
      {/* 1. Early Beta Research */}
      <header className={f.headerBlock}>
        <span className={f.eyebrowPill}>
          <ShieldCheck size={13} />
          Early Beta Research · beta-round-1 (0.7.0-beta, Dec 2026)
        </span>
        <h1 className={f.title}>User Research &amp; Product Validation</h1>
        <p className={f.subtitle}>
          Curated anonymised findings from Safh Early Access (<code>beta-round-1</code>, build{" "}
          <code>0.7.0-beta</code>, <code>2026-12-11</code> to <code>2026-12-12</code>). All
          personal identifiers, contact info, and admin controls are excluded.
        </p>
      </header>

      {/* 2. Participant Overview */}
      <section className={f.field} aria-label="Participant overview">
        <h2 className={f.sectionHeading}>Participant Overview (beta-round-1)</h2>
        <div className={f.researchStatsGrid}>
          <div className={f.researchStatCard}>
            <span className={f.researchStatNum}>6</span>
            <span className={f.researchStatLabel}>Unique Beta Participants</span>
            <span className={f.researchStatSub}>4 Quick · 2 Research Surveys</span>
          </div>
          <div className={f.researchStatCard}>
            <span className={f.researchStatNum}>100%</span>
            <span className={f.researchStatLabel}>Mobile Phones (6 / 6)</span>
            <span className={f.researchStatSub}>
              <Smartphone size={12} style={{ display: "inline", verticalAlign: "-2px" }} />{" "}
              3 Dark · 3 Light · 5 Quran ID
            </span>
          </div>
          <div className={f.researchStatCard}>
            <span className={f.researchStatNum}>5.0 / 5</span>
            <span className={f.researchStatLabel}>Mean Satisfaction (n = 4)</span>
            <span className={f.researchStatSub}>Use-again intent: 4.75 / 5</span>
          </div>
          <div className={f.researchStatCard}>
            <span className={f.researchStatNum}>90 / 100</span>
            <span className={f.researchStatLabel}>Mean &amp; Median SUS (n = 2)</span>
            <span className={f.researchStatSub}>Verified scores: 85.0 &amp; 95.0</span>
          </div>
        </div>
        <p className={f.metaText}>
          Learner profiles: 3 Active Hifz learners, 2 Beginning memorisation, 1 Quran reader.
          Moderated observed task rows: <strong>0</strong> · Issue tracker records:{" "}
          <strong>0</strong>.
        </p>
      </section>

      {/* 3. Usability Findings & 4. What We Learned */}
      <section className={f.pillarGrid} aria-label="Usability findings and what we learned">
        <div className={f.pillarCard}>
          <h2 className={f.pillarTitle}>
            <CheckCircle2
              size={16}
              style={{
                display: "inline",
                verticalAlign: "-3px",
                marginRight: 6,
                color: "var(--status-success)",
              }}
            />
            Usability Findings &amp; Integrity Audit
          </h2>
          <p className={f.pillarBody}>
            SUS scoring on <code>0.7.0-beta</code> verified accurate Brooke (1996) polarity
            math (<code>85.0</code> and <code>95.0</code>, mean <code>90.0</code>). Yet
            optional feature-specific ratings averaged <code>3.0/5</code> for Today guidance (
            <code>n=2</code>) and <code>1.0/5</code> across remaining feature items. Code
            inspection revealed two causes: genuine friction on unsimplified <code>0.7.0-beta</code>{" "}
            feature screens (echoed in SUS item 10 learning-curve feedback) and missing{" "}
            <code>1 Disagree – 5 Agree</code> labels on the mobile 3×2 feature-rating buttons.
          </p>
        </div>

        <div className={f.pillarCard}>
          <h2 className={f.pillarTitle}>
            <Lock
              size={16}
              style={{
                display: "inline",
                verticalAlign: "-3px",
                marginRight: 6,
                color: "var(--accent-primary)",
              }}
            />
            What We Learned
          </h2>
          <p className={f.pillarBody}>
            Every external beta submission came from a mobile phone, with learners praising the
            core idea while asking for clearer UI polish and Jannah Tree level clarity. Learners
            needed Quran verses immediately without 6-stage wizards, steady grading controls, plain
            everyday wording, and explicit scale cues on research forms.
          </p>
        </div>
      </section>

      {/* 5. How Safh Evolved */}
      <section className={f.field} aria-label="How Safh evolved from research">
        <h2 className={f.sectionHeading}>How Safh Evolved</h2>
        <div className={f.researchTableWrap}>
          <table className={f.researchTable}>
            <thead>
              <tr>
                <th>Finding</th>
                <th>Evidence Source</th>
                <th>Product Improvement</th>
                <th>Commit(s)</th>
              </tr>
            </thead>
            <tbody>
              {EVOLUTION_LOG.map((row) => (
                <tr key={row.finding}>
                  <td>
                    <strong>{row.finding}</strong>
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
              <strong>Before:</strong> Heavy 6-stage setup &amp; check panels pushed Quran text
              near the bottom on phones.
            </figcaption>
          </figure>

          <figure className={f.evidenceFigure}>
            <Image
              src="/research/after-hifz-mobile.png"
              alt="Updated 360px mobile Hifz screen showing clean header and Quran text first"
              width={360}
              height={760}
              className={f.evidenceImg}
            />
            <figcaption className={f.evidenceCaption}>
              <strong>After (6af3982):</strong> Uncluttered 360px header, full title visible, and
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
              <strong>Before:</strong> Canvas Dhikr counter displayed combined counts (11 · 14/33)
              and Undo re-triggered splash effects.
            </figcaption>
          </figure>

          <figure className={f.evidenceFigure}>
            <Image
              src="/research/after-oasis-today.png"
              alt="Updated Jannah Tree view showing clean 0/33 pill and plain-language Water With Quran card"
              width={720}
              height={460}
              className={f.evidenceImg}
            />
            <figcaption className={f.evidenceCaption}>
              <strong>After (6af3982 &amp; 47f35d7):</strong> Clear taps/33 counter, dedicated Azkar
              switcher, automatic Quran-linked drops, and plain human language.
            </figcaption>
          </figure>
        </div>
      </section>

      {/* 6. Research Limitations */}
      <section className={f.pillarCard} aria-label="Research limitations">
        <h2 className={f.sectionHeading}>Research Limitations &amp; Round 2 Readiness</h2>
        <p className={f.pillarBody}>
          These quantitative figures measure <strong>beta-round-1 (0.7.0-beta)</strong> across a
          small exploratory cohort (<code>n = 6</code> total, <code>n = 2</code> SUS,{" "}
          <code>0</code> observed task logs) and do <strong>not</strong> represent measurements of
          the redesigned release candidate. Safh does not claim statistically significant gains,
          measured multi-week retention, or externally verified memorisation mastery. Consent{" "}
          <code>2026-12-v1</code> authorises anonymised aggregate insights only, so{" "}
          <strong>0</strong> verbatim testimonials are published. Follow-up round{" "}
          <code>beta-round-2</code> is live for evaluating the updated release candidate while
          keeping <code>beta-round-1</code> preserved separately.
        </p>
      </section>

      <div className={f.ctaRow}>
        <Link href="/hifz" className={f.submitBtn}>
          <span>Explore Updated Hifz</span>
          <ArrowRight size={15} />
        </Link>
        <Link href="/feedback" className={f.secondaryLink}>
          <span>Join beta-round-2 Feedback</span>
        </Link>
      </div>
    </div>
  );
}

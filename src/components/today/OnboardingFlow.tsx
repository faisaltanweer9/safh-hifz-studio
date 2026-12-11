"use client";

import React, { useState } from "react";
import { ArrowRight, Sparkles, X } from "lucide-react";

import {
  LEARNER_PROFILES,
  type DailyDurationPreset,
  type LearnerProfileId,
} from "@/lib/progress/daily-plan";
import s from "./Today.module.css";

interface OnboardingFlowProps {
  initialProfile: LearnerProfileId;
  initialBudget: number;
  onComplete: (config: {
    profile: LearnerProfileId;
    budgetMinutes: DailyDurationPreset;
    declareJuz: number | null;
  }) => void;
  onSkip: () => void;
}

const DURATION_PRESETS: DailyDurationPreset[] = [5, 15, 30];

export default function OnboardingFlow({
  initialProfile,
  initialBudget,
  onComplete,
  onSkip,
}: OnboardingFlowProps) {
  const [profile, setProfile] = useState<LearnerProfileId>(initialProfile);
  const [budget, setBudget] = useState<DailyDurationPreset>(
    initialBudget === 5 || initialBudget === 30 ? initialBudget : 15,
  );
  const [declareJuz, setDeclareJuz] = useState<number | null>(null);

  return (
    <section
      className={s.sectionPanel}
      aria-label="Optional quick setup"
      style={{ borderColor: "var(--border-accent)" }}
    >
      <div className={s.sectionHeader}>
        <div>
          <span className={s.sectionEyebrow}>
            <Sparkles size={12} style={{ verticalAlign: "text-bottom", marginRight: 5 }} />
            Optional Personal Setup
          </span>
          <h2 className={s.sectionTitle}>Tailor Safh to your Quran routine</h2>
        </div>

        <button
          type="button"
          onClick={onSkip}
          className={s.secondaryBtn}
          aria-label="Skip personal setup"
        >
          <X size={14} />
          <span>Skip</span>
        </button>
      </div>

      <p className={s.mutedCopy}>
        Guest access stays ready immediately. You can adjust any of these later in Today or
        Settings.
      </p>

      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div>
          <span className={s.metricLabel} style={{ display: "block", marginBottom: 6 }}>
            1. Primary Quran learning objective
          </span>
          <div className={s.controlRow} role="group" aria-label="Learning objective">
            {LEARNER_PROFILES.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setProfile(p.id)}
                className={`${s.secondaryBtn} ${profile === p.id ? s.secondaryBtnActive : ""}`}
                title={p.description}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className={s.metricLabel} style={{ display: "block", marginBottom: 6 }}>
            2. Preferred daily duration
          </span>
          <div className={s.controlRow} role="group" aria-label="Preferred daily duration">
            {DURATION_PRESETS.map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => setBudget(mins)}
                className={`${s.secondaryBtn} ${budget === mins ? s.secondaryBtnActive : ""}`}
              >
                {mins} minutes
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className={s.metricLabel} style={{ display: "block", marginBottom: 6 }}>
            3. Optional previously memorised portion (to seed Manzil revision only)
          </span>
          <div className={s.controlRow} role="group" aria-label="Previously memorised Juz quick pick">
            <button
              type="button"
              onClick={() => setDeclareJuz(null)}
              className={`${s.secondaryBtn} ${declareJuz === null ? s.secondaryBtnActive : ""}`}
            >
              None / Starting fresh
            </button>
            <button
              type="button"
              onClick={() => setDeclareJuz(30)}
              className={`${s.secondaryBtn} ${declareJuz === 30 ? s.secondaryBtnActive : ""}`}
            >
              Juz 30 (&lsquo;Amma)
            </button>
            <button
              type="button"
              onClick={() => setDeclareJuz(29)}
              className={`${s.secondaryBtn} ${declareJuz === 29 ? s.secondaryBtnActive : ""}`}
            >
              Juz 29 (Tabarak)
            </button>
          </div>
        </div>
      </div>

      <div className={s.controlRow} style={{ justifyContent: "space-between", paddingTop: 4 }}>
        <span className={s.metricLabel}>
          Self-reported portions never create fake scores or overdue backlogs.
        </span>
        <button
          type="button"
          onClick={() => onComplete({ profile, budgetMinutes: budget, declareJuz })}
          className={s.primaryBtn}
        >
          <span>Enter Personalised Today</span>
          <ArrowRight size={15} />
        </button>
      </div>
    </section>
  );
}

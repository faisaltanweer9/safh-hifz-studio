"use client";

import React from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Check,
  RefreshCw,
  SkipForward,
} from "lucide-react";

import {
  LEARNER_PROFILES,
  type DailyDurationPreset,
  type DailyPlanItem,
  type DailyPlanState,
  type LearnerProfileId,
} from "@/lib/progress/daily-plan";
import type { PracticeSkillSelection } from "@/lib/hifz-exam";
import s from "./Today.module.css";

interface DailyPlanProps {
  plan: DailyPlanState;
  onChangeProfile: (next: LearnerProfileId) => void;
  onChangeBudget: (minutes: number) => void;
  onRegenerate: () => void;
  onToggleItemStatus: (itemId: string, status: "completed" | "skipped" | "pending") => void;
  onMoveItem: (itemId: string, direction: "up" | "down") => void;
  onOpenPlanItem: (item: {
    targetRoute: "/" | "/hifz" | "/revision" | "/exam";
    targetChapterId: number;
    targetVerseNumber?: number;
    examSkill?: PracticeSkillSelection;
  }) => void;
}

const DURATION_PRESETS: DailyDurationPreset[] = [5, 15, 30];

export default function DailyPlan({
  plan,
  onChangeProfile,
  onChangeBudget,
  onRegenerate,
  onToggleItemStatus,
  onMoveItem,
  onOpenPlanItem,
}: DailyPlanProps) {
  const completedCount = plan.items.filter((i) => i.status === "completed").length;

  return (
    <section className={s.sectionPanel} aria-label="Recommended daily plan">
      <div className={s.sectionHeader}>
        <div>
          <span className={s.sectionEyebrow}>Daily Plan</span>
          <h2 className={s.sectionTitle}>
            Recommended Path ({completedCount} of {plan.items.length} done)
          </h2>
        </div>
        <button type="button" onClick={onRegenerate} className={s.secondaryBtn}>
          <RefreshCw size={14} strokeWidth={1.75} />
          <span>Refresh Plan</span>
        </button>
      </div>

      <div className={s.plannerControls}>
        <div className={s.controlRow}>
          <select
            aria-label="Learner profile preference"
            value={plan.profile}
            onChange={(e) => onChangeProfile(e.target.value as LearnerProfileId)}
            className={s.selectInput}
          >
            {LEARNER_PROFILES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>

          <div className={s.controlRow} role="group" aria-label="Daily time budget">
            {DURATION_PRESETS.map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => onChangeBudget(mins)}
                className={`${s.secondaryBtn} ${
                  plan.budgetMinutes === mins ? s.secondaryBtnActive : ""
                }`}
              >
                {mins}m
              </button>
            ))}
            <input
              type="number"
              min={5}
              max={90}
              aria-label="Custom minutes"
              value={plan.budgetMinutes}
              onChange={(e) => onChangeBudget(Number(e.target.value) || 15)}
              className={s.numberInput}
            />
          </div>
        </div>
      </div>

      <div className={s.planList}>
        {plan.items.map((item: DailyPlanItem, index: number) => {
          const isDone = item.status === "completed";
          const isSkipped = item.status === "skipped";
          return (
            <div
              key={item.id}
              className={`${s.planItem} ${isDone ? s.planItemDone : ""} ${
                isSkipped ? s.planItemSkipped : ""
              }`}
            >
              <div className={s.planTextCol}>
                <span className={s.planItemTitle}>{item.title}</span>
                <span className={s.planItemSub}>
                  {item.subtitle} · ~{item.estimatedMinutes} min
                </span>
              </div>

              <div className={s.planActionsCol}>
                <button
                  type="button"
                  disabled={index === 0}
                  onClick={() => onMoveItem(item.id, "up")}
                  className={s.iconBtn}
                  aria-label={`Move ${item.title} up`}
                >
                  <ArrowUp size={14} />
                </button>
                <button
                  type="button"
                  disabled={index === plan.items.length - 1}
                  onClick={() => onMoveItem(item.id, "down")}
                  className={s.iconBtn}
                  aria-label={`Move ${item.title} down`}
                >
                  <ArrowDown size={14} />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onToggleItemStatus(item.id, isSkipped ? "pending" : "skipped")
                  }
                  className={s.iconBtn}
                  aria-label={isSkipped ? `Unskip ${item.title}` : `Skip ${item.title}`}
                  title={isSkipped ? "Restore" : "Skip"}
                >
                  <SkipForward size={14} />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onToggleItemStatus(item.id, isDone ? "pending" : "completed")
                  }
                  className={`${s.iconBtn} ${isDone ? s.secondaryBtnActive : ""}`}
                  aria-label={isDone ? `Mark ${item.title} pending` : `Mark ${item.title} complete`}
                  title={isDone ? "Completed" : "Mark complete"}
                >
                  <Check size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenPlanItem(item)}
                  className={s.secondaryBtn}
                >
                  <span>Open</span>
                  <ArrowRight size={13} />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <p className={s.mutedCopy} style={{ fontSize: "0.78rem" }}>
        Editing or skipping plan steps never removes earned Jannah Oasis drops or scheduled review history.
      </p>
    </section>
  );
}

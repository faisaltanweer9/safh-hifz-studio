"use client";

import React, { useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Check,
  Pencil,
  RefreshCw,
  SkipForward,
  SlidersHorizontal,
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

function getTaskActionLabel(item: DailyPlanItem): string {
  if (item.status === "completed") return "Revisit";
  switch (item.category) {
    case "sabqi":
    case "manzil":
      return "Revise";
    case "memory-lab":
      return "Practise";
    case "sabaq":
      return "Memorise";
    case "reading-listening":
      return "Start";
  }
}

export default function DailyPlan({
  plan,
  onChangeProfile,
  onChangeBudget,
  onRegenerate,
  onToggleItemStatus,
  onMoveItem,
  onOpenPlanItem,
}: DailyPlanProps) {
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [editTasksOpen, setEditTasksOpen] = useState(false);
  const completedCount = plan.items.filter((i) => i.status === "completed").length;
  const activeProfileMeta =
    LEARNER_PROFILES.find((p) => p.id === plan.profile) ?? LEARNER_PROFILES[2]!;

  return (
    <section className={s.sectionPanel} aria-label="Recommended daily plan">
      <div className={s.sectionHeader}>
        <div>
          <span className={s.sectionEyebrow}>
            Today&apos;s Path · {activeProfileMeta.label} · {plan.budgetMinutes} min
          </span>
          <h2 className={s.sectionTitle}>
            Daily Learning Plan ({completedCount} of {plan.items.length} done)
          </h2>
        </div>

        <div className={s.controlRow}>
          <button
            type="button"
            onClick={() => setAdjustOpen((prev) => !prev)}
            aria-expanded={adjustOpen}
            className={`${s.secondaryBtn} ${adjustOpen ? s.secondaryBtnActive : ""}`}
          >
            <SlidersHorizontal size={14} strokeWidth={1.75} />
            <span>Adjust Plan</span>
          </button>

          <button
            type="button"
            onClick={() => setEditTasksOpen((prev) => !prev)}
            aria-expanded={editTasksOpen}
            className={`${s.secondaryBtn} ${editTasksOpen ? s.secondaryBtnActive : ""}`}
          >
            <Pencil size={13} strokeWidth={1.75} />
            <span>{editTasksOpen ? "Done Editing" : "Edit Tasks"}</span>
          </button>
        </div>
      </div>

      {adjustOpen ? (
        <div
          className={s.plannerControls}
          style={{
            padding: "12px 14px",
            borderRadius: 10,
            background: "var(--bg-canvas)",
            border: "1px solid var(--border-subtle)",
          }}
        >
          <div className={s.controlRow} style={{ justifyContent: "space-between", width: "100%" }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.78rem", color: "var(--text-muted)" }}>
              <span>Focus Profile</span>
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
            </label>

            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <span style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                Daily Duration (Minutes)
              </span>
              <div className={s.controlRow} role="group" aria-label="Daily time target">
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
                <label
                  htmlFor="today-custom-duration"
                  style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginLeft: 4 }}
                >
                  Custom:
                </label>
                <input
                  id="today-custom-duration"
                  type="number"
                  min={5}
                  max={90}
                  aria-label="Custom daily minutes"
                  value={plan.budgetMinutes}
                  onChange={(e) => onChangeBudget(Number(e.target.value) || 15)}
                  className={s.numberInput}
                />
              </div>
            </div>

            <button type="button" onClick={onRegenerate} className={s.secondaryBtn}>
              <RefreshCw size={14} strokeWidth={1.75} />
              <span>Update Path</span>
            </button>
          </div>
        </div>
      ) : null}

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
                {editTasksOpen ? (
                  <>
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
                      aria-label={isSkipped ? `Restore ${item.title}` : `Skip ${item.title}`}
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
                  </>
                ) : null}

                <button
                  type="button"
                  onClick={() => onOpenPlanItem(item)}
                  className={isDone ? s.secondaryBtn : s.primaryBtn}
                  style={{ minHeight: 44 }}
                >
                  <span>{getTaskActionLabel(item)}</span>
                  <ArrowRight size={13} />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <p className={s.mutedCopy} style={{ fontSize: "0.78rem" }}>
        Completing matching sessions updates your plan automatically. Toggling checkboxes never
        fabricates learning records or Jannah Tree drops.
      </p>
    </section>
  );
}

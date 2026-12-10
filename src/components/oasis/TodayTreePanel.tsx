"use client";

import Link from "next/link";
import React from "react";
import {
  BookOpen,
  CheckCircle2,
  Maximize2,
  Minimize2,
  Moon,
  Sparkles,
  Sun,
  Sunset,
} from "lucide-react";

import JannahForestCanvas from "@/components/oasis/JannahForestCanvas";
import {
  buildSingleTodayTreeSlot,
  formatOasisCalendarDate,
  getGrowthMetrics,
  getSpeciesById,
} from "@/lib/oasis/catalog";
import { OASIS_DAILY_TARGET_DROPS } from "@/lib/oasis/reward-policy";
import type { OasisEnvironmentMode, OasisStateV2 } from "@/lib/oasis/types";
import styles from "./OasisView.module.css";

interface TodayTreePanelProps {
  state: OasisStateV2;
  environment: OasisEnvironmentMode;
  fullscreen: boolean;
  waterSignal: { key: number; slotIndex: number; growMorph: boolean } | null;
  onChangeEnvironment: (next: OasisEnvironmentMode) => void;
  onToggleFullscreen: () => void;
  onOpenDhikr: () => void;
}

const CONTRIBUTION_LABELS: Array<{
  key: keyof OasisStateV2["today"]["contributions"];
  label: string;
}> = [
  { key: "hifz", label: "Hifz" },
  { key: "revision", label: "Revision" },
  { key: "exam", label: "Memory Lab" },
  { key: "dhikr", label: "Dhikr" },
  { key: "khatam", label: "Khatam" },
];

export default function TodayTreePanel({
  state,
  environment,
  fullscreen,
  waterSignal,
  onChangeEnvironment,
  onToggleFullscreen,
  onOpenDhikr,
}: TodayTreePanelProps) {
  const { today, treeStreak } = state;
  const species = getSpeciesById(today.speciesId);
  const metrics = getGrowthMetrics(today.drops);
  const todaySlot = React.useMemo(() => buildSingleTodayTreeSlot(today), [today]);
  const slots = React.useMemo(() => [todaySlot], [todaySlot]);
  const pct = Math.min(100, Math.round(metrics.progressRatio * 100));

  return (
    <div className={fullscreen ? styles.rootFullscreen : styles.todayBody}>
      <div className={`${styles.stageFrame} ${fullscreen ? styles.stageFrameFullscreen : ""}`}>
        <div className={styles.hudTop}>
          <div className={styles.envGroup} role="group" aria-label="Sanctuary lighting">
            {(
              [
                { id: "daylight", label: "Daylight", Icon: Sun },
                { id: "sunset", label: "Sunset", Icon: Sunset },
                { id: "moonlight", label: "Moonlight", Icon: Moon },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = environment === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onChangeEnvironment(id)}
                  className={`${styles.envBtn} ${active ? styles.envBtnActive : ""}`}
                  aria-pressed={active}
                >
                  <Icon size={14} strokeWidth={1.75} />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          <div className={styles.hudRightGroup}>
            <button
              type="button"
              onClick={onToggleFullscreen}
              className={styles.hudActionBtn}
              aria-label={fullscreen ? "Exit fullscreen sanctuary (Escape)" : "Enter fullscreen sanctuary"}
            >
              {fullscreen ? <Minimize2 size={15} strokeWidth={1.75} /> : <Maximize2 size={15} strokeWidth={1.75} />}
              <span>{fullscreen ? "Exit Fullscreen" : "Fullscreen"}</span>
            </button>
          </div>
        </div>

        <JannahForestCanvas
          slots={slots}
          selectedSlotIndex={0}
          environment={environment}
          viewMode="today"
          waterSignal={waterSignal}
          onSelectTree={() => undefined}
          ariaLabel={`Today's ${species.nameEn} at stage ${metrics.currentStage} of 10 (${today.drops} of ${OASIS_DAILY_TARGET_DROPS} drops)`}
          className={styles.canvasFill}
        />

        {fullscreen ? (
          <div className={styles.fullscreenCaption}>
            <div className={styles.fullscreenCaptionPill}>
              <span className={styles.fullscreenTitle}>{species.nameEn}</span>
              <span className={styles.fullscreenSub}>
                {formatOasisCalendarDate(today.date)} · Stage {metrics.currentStage}/10 (
                {metrics.currentStageInfo.nameEn}) · {today.drops}/{OASIS_DAILY_TARGET_DROPS} drops
              </span>
            </div>
          </div>
        ) : null}
      </div>

      {!fullscreen ? (
        <>
          <div className={styles.todayHeaderRow}>
            <div>
              <p className={styles.dateLabel}>{formatOasisCalendarDate(today.date)}</p>
              <h2 className={styles.editorialHeading}>
                {species.nameEn}
                <span className={styles.speciesArabic} lang="ar" dir="rtl">
                  {species.nameAr}
                </span>
              </h2>
            </div>

            <div className={styles.stageSummaryBlock}>
              <span className={styles.dropCounter}>
                {today.drops} / {OASIS_DAILY_TARGET_DROPS} drops
              </span>
              <span className={styles.stageLabel}>
                Stage {metrics.currentStage} of 10 · {metrics.currentStageInfo.nameEn}
              </span>
            </div>
          </div>

          <div
            className={styles.progressTrack}
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={OASIS_DAILY_TARGET_DROPS}
            aria-valuenow={today.drops}
            aria-label="Daily tree growth progress"
          >
            <div
              className={`${styles.progressFill} ${today.completed ? styles.progressFillComplete : ""}`}
              style={{ width: `${pct}%` }}
            />
          </div>

          {today.completed ? (
            <div className={styles.completionBanner}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                <CheckCircle2 size={18} strokeWidth={1.75} style={{ color: "var(--status-success)" }} />
                <span>
                  Today&apos;s tree is complete and will stand in <strong>My Forest</strong>{" "}
                  tomorrow. Continue learning or Dhikr anytime.
                </span>
              </span>
            </div>
          ) : null}

          <div className={styles.editorialRule} />

          <div className={styles.detailStrip}>
            <div className={styles.detailItem}>
              <span className={styles.detailEyebrow}>Remaining Daily Target</span>
              <span className={styles.detailValue}>
                {today.completed
                  ? "Completed for today"
                  : `${metrics.dropsRemainingForTree} ${
                      metrics.dropsRemainingForTree === 1 ? "drop" : "drops"
                    } remaining`}
              </span>
              <span className={styles.detailNote}>
                Next stage: {metrics.nextStageInfo.nameEn}
              </span>
            </div>

            <div className={styles.detailItem}>
              <span className={styles.detailEyebrow}>Consistency Streak</span>
              <span className={styles.detailValue}>
                {treeStreak.current} {treeStreak.current === 1 ? "day" : "days"}
              </span>
              <span className={styles.detailNote}>
                One daily tree completed per day at 10/10 drops · Best: {treeStreak.longest}d
              </span>
            </div>

            <div className={styles.detailItem}>
              <span className={styles.detailEyebrow}>Today&apos;s Contributions</span>
              <div className={styles.contribList}>
                {CONTRIBUTION_LABELS.map(({ key, label }) => {
                  const val = today.contributions[key];
                  return (
                    <span key={key} className={styles.contribChip}>
                      {label}: +{val}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          <p className={styles.detailNote}>
            {species.reflectionEn} —{" "}
            <span style={{ color: "var(--text-muted)" }}>{species.reference}</span>
          </p>

          <div className={styles.actionRow}>
            <Link href="/" className={styles.primaryActionLink}>
              <BookOpen size={16} strokeWidth={1.75} />
              <span>Hifz Studio (+2)</span>
            </Link>
            <Link href="/exam" className={styles.secondaryActionBtn}>
              <Sparkles size={16} strokeWidth={1.75} />
              <span>Memory Lab (+2)</span>
            </Link>
            <button type="button" onClick={onOpenDhikr} className={styles.secondaryActionBtn}>
              <span>Dhikr Counter (+1 / 33)</span>
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}

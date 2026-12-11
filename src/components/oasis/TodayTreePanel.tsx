"use client";

import Link from "next/link";
import React, { useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  Headphones,
  Lock,
  Maximize2,
  Minimize2,
  Moon,
  ShieldCheck,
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
import type { OasisEnvironmentMode, OasisStateV3 } from "@/lib/oasis/types";
import styles from "./OasisView.module.css";

interface TodayTreePanelProps {
  state: OasisStateV3;
  environment: OasisEnvironmentMode;
  fullscreen: boolean;
  waterSignal: { key: number; slotIndex: number; growMorph: boolean } | null;
  onChangeEnvironment: (next: OasisEnvironmentMode) => void;
  onToggleFullscreen: () => void;
  onUpdatePersonalization: (patch: {
    customName?: string | null;
    privateIntention?: string | null;
  }) => void;
  onOpenDhikr: () => void;
}

const CONTRIBUTION_LABELS: Array<{
  key: keyof OasisStateV3["today"]["contributions"];
  label: string;
}> = [
  { key: "hifz", label: "Hifz" },
  { key: "revision", label: "Revision" },
  { key: "exam", label: "Memory Lab" },
  { key: "listen_ayah", label: "Ayah Listen" },
  { key: "listen_duration", label: "2m Audio" },
  { key: "hadith", label: "Hadith" },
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
  onUpdatePersonalization,
  onOpenDhikr,
}: TodayTreePanelProps) {
  const { today, activityStreak } = state;
  const species = getSpeciesById(today.speciesId);
  const metrics = getGrowthMetrics(today.drops);
  const todaySlot = React.useMemo(() => buildSingleTodayTreeSlot(today), [today]);
  const slots = React.useMemo(() => [todaySlot], [todaySlot]);
  const pct = Math.min(100, Math.round(metrics.progressRatio * 100));

  const [showPersonalize, setShowPersonalize] = useState(false);
  const [draftName, setDraftName] = useState(today.customName ?? "");
  const [draftIntention, setDraftIntention] = useState(today.privateIntention ?? "");

  const handleSavePersonalization = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdatePersonalization({
      customName: draftName,
      privateIntention: draftIntention,
    });
    setShowPersonalize(false);
  };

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
              <span className={!fullscreen ? styles.hudBtnTextCompact : undefined}>
                {fullscreen ? "Exit Fullscreen" : "Fullscreen"}
              </span>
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
              <span className={styles.fullscreenTitle}>
                {today.customName ? `${today.customName} · ${species.nameEn}` : species.nameEn}
              </span>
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
                <span>
                  {today.customName ? `${today.customName} · ${species.nameEn}` : species.nameEn}
                </span>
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
                  Today&apos;s tree is complete and will enter <strong>My Forest</strong> tomorrow. Keep
                  studying, listening, or practicing Dhikr anytime.
                </span>
              </span>
            </div>
          ) : null}

          <div className={styles.editorialRule} />

          <div className={styles.detailStrip}>
            <div className={styles.detailItem}>
              <span className={styles.detailEyebrow}>Remaining Daily Goal</span>
              <span className={styles.detailValue}>
                {today.completed
                  ? "Daily tree complete (10/10)"
                  : `${metrics.dropsRemainingForTree} ${
                      metrics.dropsRemainingForTree === 1 ? "drop" : "drops"
                    } remaining`}
              </span>
              <span className={styles.detailNote}>
                Next stage: {metrics.nextStageInfo.nameEn} · Listening:{" "}
                {Math.floor(today.listeningSecondsToday / 60)}m{" "}
                {Math.round(today.listeningSecondsToday % 60)}s
              </span>
            </div>

            <div className={styles.detailItem}>
              <span className={styles.detailEyebrow}>Activity Streak &amp; Freezes</span>
              <span className={styles.detailValue} style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                <span>
                  {activityStreak.current} {activityStreak.current === 1 ? "day" : "days"}
                </span>
                <span className={styles.contribChip} style={{ fontWeight: 500 }}>
                  <ShieldCheck size={12} style={{ display: "inline", verticalAlign: "-2px", marginRight: 4 }} />
                  {activityStreak.freezesRemaining} freeze
                  {activityStreak.freezesRemaining === 1 ? "" : "s"} left
                </span>
              </span>
              <span className={styles.detailNote}>
                Protected automatically on missed days · Best: {activityStreak.longest}d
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

          <form onSubmit={handleSavePersonalization} className={styles.personalForm}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <span className={styles.detailEyebrow} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <Lock size={12} />
                Personal Tree Name &amp; Private Intention (Private by default)
              </span>
              <button
                type="button"
                className={styles.phraseBtn}
                onClick={() => {
                  setDraftName(today.customName ?? "");
                  setDraftIntention(today.privateIntention ?? "");
                  setShowPersonalize((v) => !v);
                }}
              >
                {showPersonalize
                  ? "Close"
                  : today.customName || today.privateIntention
                    ? "Edit Name / Intention"
                    : "Name & Set Intention"}
              </button>
            </div>

            {showPersonalize ? (
              <>
                <div className={styles.personalGrid}>
                  <input
                    type="text"
                    maxLength={60}
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    placeholder="Optional tree name (e.g. Al-Mulk Steadfastness)"
                    aria-label="Optional tree name"
                    className={styles.personalInput}
                  />
                  <input
                    type="text"
                    maxLength={240}
                    value={draftIntention}
                    onChange={(e) => setDraftIntention(e.target.value)}
                    placeholder="Private niyyah — never shared in Circles or Posters"
                    aria-label="Private intention"
                    className={styles.personalInput}
                  />
                </div>
                <div className={styles.actionRow}>
                  <button type="submit" className={styles.primaryActionLink}>
                    Save Privately
                  </button>
                </div>
              </>
            ) : today.customName ? (
              <span className={styles.detailNote}>
                Named <strong>{today.customName}</strong>
                {today.privateIntention ? " · Private intention saved on this device." : "."}
              </span>
            ) : null}
          </form>

          <div className={styles.actionRow}>
            <Link href="/hifz" className={styles.primaryActionLink}>
              <BookOpen size={16} strokeWidth={1.75} />
              <span>Hifz &amp; Hadith (+2 / +1)</span>
            </Link>
            <Link href="/hifz" className={styles.secondaryActionBtn}>
              <Headphones size={16} strokeWidth={1.75} />
              <span>Listen Ayah / 2m (+1 / +2)</span>
            </Link>
            <Link href="/exam" className={styles.secondaryActionBtn}>
              <Sparkles size={16} strokeWidth={1.75} />
              <span>Memory Lab (+2)</span>
            </Link>
            <button type="button" onClick={onOpenDhikr} className={styles.secondaryActionBtn}>
              <span>Dhikr (+1 / 33)</span>
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}

"use client";

import Link from "next/link";
import React, { useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  Droplets,
  Lock,
  Maximize2,
  Minimize2,
  Moon,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Sun,
  Sunset,
} from "lucide-react";

import DhikrPanel from "@/components/oasis/DhikrPanel";
import JannahForestCanvas from "@/components/oasis/JannahForestCanvas";
import {
  buildSingleTodayTreeSlot,
  formatOasisCalendarDate,
  getGrowthMetrics,
  getSpeciesById,
} from "@/lib/oasis/catalog";
import {
  DHIKR_PHRASES,
  OASIS_DAILY_TARGET_DROPS,
  OASIS_DHIKR_REPS_PER_DROP,
} from "@/lib/oasis/reward-policy";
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
  onSelectDhikrPhrase: (phraseId: string) => void;
  onTapDhikr: () => void;
  onUndoDhikr: () => void;
}

const CONTRIBUTION_LABELS: Array<{
  key: keyof OasisStateV3["today"]["contributions"];
  label: string;
}> = [
  { key: "hifz", label: "Hifz" },
  { key: "revision", label: "Revision" },
  { key: "exam", label: "Practice" },
  { key: "listen_ayah", label: "Ayah Listen" },
  { key: "listen_duration", label: "Audio Duration" },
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
  onSelectDhikrPhrase,
  onTapDhikr,
  onUndoDhikr,
}: TodayTreePanelProps) {
  const { today, activityStreak } = state;
  const species = getSpeciesById(today.speciesId);
  const metrics = getGrowthMetrics(today.drops);
  const todaySlot = React.useMemo(() => buildSingleTodayTreeSlot(today), [today]);
  const slots = React.useMemo(() => [todaySlot], [todaySlot]);
  const pct = Math.min(100, Math.round(metrics.progressRatio * 100));
  const activeDhikrPhrase =
    DHIKR_PHRASES.find((p) => p.id === state.dhikr.selectedPhraseId) ?? DHIKR_PHRASES[0]!;
  const dhikrHistoryForPhrase =
    state.dhikr.todayDate === today.date
      ? state.dhikr.history.find((h) => h.date === today.date && h.phraseId === activeDhikrPhrase.id)
          ?.count ?? 0
      : 0;
  const activeDhikrCount =
    state.dhikr.todayDate === today.date
      ? (state.dhikr.countsByPhrase?.[activeDhikrPhrase.id] ?? dhikrHistoryForPhrase)
      : 0;
  const shortDhikrTitle = activeDhikrPhrase.transliteration.split(" ")[0] || "Dhikr";
  const handleCyclePhrase = () => {
    const currentIndex = DHIKR_PHRASES.findIndex((p) => p.id === activeDhikrPhrase.id);
    const nextPhrase = DHIKR_PHRASES[(currentIndex + 1) % DHIKR_PHRASES.length] ?? DHIKR_PHRASES[0]!;
    onSelectDhikrPhrase(nextPhrase.id);
  };

  const [draftName, setDraftName] = useState(today.customName ?? "");
  const [draftIntention, setDraftIntention] = useState(today.privateIntention ?? "");

  const handleSavePersonalization = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdatePersonalization({
      customName: draftName,
      privateIntention: draftIntention,
    });
  };

  const activeContributions = CONTRIBUTION_LABELS.filter(
    ({ key }) => today.contributions[key] > 0,
  );

  return (
    <div className={fullscreen ? styles.rootFullscreen : styles.todayBody}>
      {!fullscreen ? (
        <header className={styles.todayIntroRow}>
          <div>
            <p className={styles.dateLabel}>{formatOasisCalendarDate(today.date)}</p>
            <h2 className={styles.editorialHeading}>
              <span>{today.customName ? `${today.customName} · ${species.nameEn}` : species.nameEn}</span>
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
        </header>
      ) : null}

      <div
        className={`${styles.stageFrame} ${styles.stageFrameToday} ${
          fullscreen ? styles.stageFrameFullscreen : ""
        }`}
      >
        {fullscreen ? (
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
                aria-label="Exit fullscreen view (Escape)"
              >
                <Minimize2 size={15} strokeWidth={1.75} />
                <span>Exit Fullscreen</span>
              </button>
            </div>
          </div>
        ) : null}

        <JannahForestCanvas
          slots={slots}
          selectedSlotIndex={0}
          environment={environment}
          viewMode="today"
          waterSignal={waterSignal}
          hasTopHud={fullscreen}
          onSelectTree={() => undefined}
          ariaLabel={`Today's ${species.nameEn} at stage ${metrics.currentStage} of 10 (${today.drops} of ${OASIS_DAILY_TARGET_DROPS} drops)`}
          className={styles.canvasFill}
        />

        <div
          className={`${styles.canvasDhikrDock} ${fullscreen ? styles.canvasDhikrFabFullscreen : ""}`}
        >
          <button
            type="button"
            onClick={onTapDhikr}
            className={styles.canvasDhikrFab}
            aria-label={`Quick count ${activeDhikrPhrase.transliteration} (${state.dhikr.currentCycleTaps} of ${OASIS_DHIKR_REPS_PER_DROP} toward next drop)`}
            title={`${activeDhikrPhrase.transliteration} (${activeDhikrCount} today) · Tap to count`}
          >
            <Droplets size={14} strokeWidth={2} className={styles.canvasDhikrIcon} />
            <span className={styles.canvasDhikrLabel}>{shortDhikrTitle}</span>
            <span className={styles.canvasDhikrBadge}>
              {state.dhikr.currentCycleTaps}/{OASIS_DHIKR_REPS_PER_DROP}
            </span>
          </button>
          <button
            type="button"
            onClick={handleCyclePhrase}
            className={styles.canvasDhikrUndo}
            aria-label={`Switch Azkar phrase (currently ${activeDhikrPhrase.transliteration})`}
            title="Switch Azkar phrase"
          >
            <RefreshCw size={13} strokeWidth={2} />
          </button>
        </div>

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
          <div className={styles.stageControlsBar}>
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
                aria-label="Enter fullscreen view"
              >
                <Maximize2 size={15} strokeWidth={1.75} />
                <span className={styles.hudBtnTextCompact}>Fullscreen</span>
              </button>
            </div>
          </div>
          <div className={styles.compactProgressRow}>
            <div
              className={styles.progressTrack}
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={OASIS_DAILY_TARGET_DROPS}
              aria-valuetext={`${today.drops} of ${OASIS_DAILY_TARGET_DROPS} drops`}
              aria-valuenow={today.drops}
              aria-label="Daily tree growth progress"
            >
              <div
                className={`${styles.progressFill} ${
                  today.completed ? styles.progressFillComplete : ""
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>

            {today.completed ? (
              <div className={styles.completionBanner}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                  <CheckCircle2
                    size={17}
                    strokeWidth={1.75}
                    style={{ color: "var(--status-success)", flexShrink: 0 }}
                  />
                  <span>
                    Today&apos;s tree is complete (10/10) and enters <strong>My Forest</strong>{" "}
                    tomorrow. Keep studying or practicing Dhikr anytime.
                  </span>
                </span>
              </div>
            ) : (
              <p className={styles.detailNote}>
                {metrics.dropsRemainingForTree} more{" "}
                {metrics.dropsRemainingForTree === 1 ? "drop" : "drops"} today to reach{" "}
                {metrics.nextStageInfo.nameEn} and complete today&apos;s tree.
              </p>
            )}
          </div>

          {/* Primary Balanced Layout: Integrated Dhikr right below tree (mobile) / side-by-side (desktop) */}
          <div className={styles.todayMainGrid}>
            <DhikrPanel
              dhikr={state.dhikr}
              todayCompletedDrops={today.drops}
              todayCompleted={today.completed}
              todayDate={today.date}
              onSelectPhrase={onSelectDhikrPhrase}
              onTap={onTapDhikr}
              onUndo={onUndoDhikr}
            />

            <aside className={styles.todaySideColumn} aria-label="Learning actions and tree details">
              <div className={styles.sideActionBlock}>
                <span className={styles.detailEyebrow}>Nurture Through Quran Study</span>
                <p className={styles.detailNote}>
                  Every distinct ayah studied, word-covered, listened completely, or recalled waters
                  Today&apos;s Tree (+1 drop, once per ayah/day), alongside Practice and Khatam.
                </p>
                <div className={styles.actionStack}>
                  <Link href="/hifz" className={styles.primaryActionLink}>
                    <BookOpen size={15} strokeWidth={1.75} />
                    <span>Memorise in Hifz</span>
                  </Link>
                  <div className={styles.actionRow}>
                    <Link href="/revision" className={styles.secondaryActionBtn}>
                      <RotateCcw size={14} strokeWidth={1.75} />
                      <span>Revise</span>
                    </Link>
                    <Link href="/exam" className={styles.secondaryActionBtn}>
                      <Sparkles size={14} strokeWidth={1.75} />
                      <span>Practice</span>
                    </Link>
                  </div>
                </div>
              </div>

              <div className={styles.disclosureStack}>
                <details className={styles.disclosureBox}>
                  <summary className={styles.disclosureSummary}>
                    <span>Activity &amp; Streak Details</span>
                    <span className={styles.detailNote}>
                      {activityStreak.current}d streak · {activityStreak.freezesRemaining} freezes
                    </span>
                  </summary>
                  <div className={styles.disclosureBody}>
                    <p className={styles.detailNote}>
                      <ShieldCheck
                        size={13}
                        style={{ display: "inline", verticalAlign: "-2px", marginRight: 5 }}
                      />
                      Best streak: {activityStreak.longest}d ·{" "}
                      {activityStreak.freezesRemaining} freeze protection
                      {activityStreak.freezesRemaining === 1 ? "" : "s"} remaining.
                    </p>
                    <p className={styles.detailNote}>
                      Verified audio today: {Math.floor(today.listeningSecondsToday / 60)}m{" "}
                      {Math.round(today.listeningSecondsToday % 60)}s
                    </p>
                    {activeContributions.length > 0 ? (
                      <div className={styles.contribList}>
                        {activeContributions.map(({ key, label }) => (
                          <span key={key} className={styles.contribChip}>
                            {label}: +{today.contributions[key]}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className={styles.detailNote}>No drops logged yet today.</p>
                    )}
                  </div>
                </details>

                <details className={styles.disclosureBox}>
                  <summary
                    className={styles.disclosureSummary}
                    onClick={() => {
                      setDraftName(today.customName ?? "");
                      setDraftIntention(today.privateIntention ?? "");
                    }}
                  >
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                      <Lock size={12} />
                      <span>Tree Reflection &amp; Intention</span>
                    </span>
                    <span className={styles.detailNote}>
                      {today.customName ? "Personalised" : "Optional"}
                    </span>
                  </summary>
                  <div className={styles.disclosureBody}>
                    <p className={styles.detailNote}>
                      {species.reflectionEn} ·{" "}
                      <span style={{ color: "var(--text-muted)" }}>{species.reference}</span>
                    </p>
                    <p className={styles.honestyNote}>
                      Symbolic botanical artwork for personal reflection — not a literal depiction
                      of Paradise.
                    </p>

                    <form onSubmit={handleSavePersonalization} className={styles.personalFormCompact}>
                      <input
                        type="text"
                        maxLength={60}
                        value={draftName}
                        onChange={(e) => setDraftName(e.target.value)}
                        placeholder="Optional tree name (stored locally)"
                        aria-label="Optional tree name"
                        className={styles.personalInput}
                      />
                      <input
                        type="text"
                        maxLength={240}
                        value={draftIntention}
                        onChange={(e) => setDraftIntention(e.target.value)}
                        placeholder="Private niyyah — never shared in Circles"
                        aria-label="Private intention"
                        className={styles.personalInput}
                      />
                      <button type="submit" className={styles.secondaryActionBtn}>
                        Save Privately
                      </button>
                    </form>
                  </div>
                </details>
              </div>
            </aside>
          </div>
        </>
      ) : null}
    </div>
  );
}

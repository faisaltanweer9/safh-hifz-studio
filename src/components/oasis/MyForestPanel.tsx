"use client";

import React, { useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  Maximize2,
  Minimize2,
  Moon,
  Sun,
  Sunset,
  Trees,
} from "lucide-react";

import JannahForestCanvas from "@/components/oasis/JannahForestCanvas";
import {
  buildHistoricalForestSlots,
  formatOasisCalendarDate,
} from "@/lib/oasis/catalog";
import { getHistoricalCompletedTrees } from "@/lib/oasis/daily-engine";
import type {
  OasisContributions,
  OasisEnvironmentMode,
  OasisStateV2,
} from "@/lib/oasis/types";
import styles from "./OasisView.module.css";

interface MyForestPanelProps {
  state: OasisStateV2;
  environment: OasisEnvironmentMode;
  fullscreen: boolean;
  onChangeEnvironment: (next: OasisEnvironmentMode) => void;
  onToggleFullscreen: () => void;
  onBackToToday: () => void;
}

function formatContributionTags(c: OasisContributions): string[] {
  const tags: string[] = [];
  if (c.hifz > 0) tags.push(`Hifz +${c.hifz}`);
  if (c.revision > 0) tags.push(`Revision +${c.revision}`);
  if (c.exam > 0) tags.push(`Memory Lab +${c.exam}`);
  if (c.dhikr > 0) tags.push(`Dhikr +${c.dhikr}`);
  if (c.khatam > 0) tags.push(`Khatam +${c.khatam}`);
  if (c.legacy > 0) tags.push(`Legacy +${c.legacy}`);
  return tags;
}

export default function MyForestPanel({
  state,
  environment,
  fullscreen,
  onChangeEnvironment,
  onToggleFullscreen,
  onBackToToday,
}: MyForestPanelProps) {
  const historicalTrees = useMemo(
    () => getHistoricalCompletedTrees(state),
    [state],
  );
  const forestSlots = useMemo(
    () => buildHistoricalForestSlots(historicalTrees),
    [historicalTrees],
  );

  const [selectedSlotIndex, setSelectedSlotIndex] = useState<number>(() =>
    Math.max(0, historicalTrees.length - 1),
  );
  const [focusRequest, setFocusRequest] = useState<{ key: number; slotIndex: number } | null>(
    null,
  );

  const safeSelected =
    forestSlots.length === 0
      ? 0
      : Math.min(Math.max(0, selectedSlotIndex), forestSlots.length - 1);
  const activeSlot = forestSlots[safeSelected] ?? null;

  const jumpToSlot = (idx: number) => {
    if (forestSlots.length === 0) return;
    const bounded = Math.min(Math.max(0, idx), forestSlots.length - 1);
    setSelectedSlotIndex(bounded);
    setFocusRequest((prev) => ({ key: (prev?.key ?? 0) + 1, slotIndex: bounded }));
  };

  if (historicalTrees.length === 0) {
    return (
      <div className={styles.emptyForestCard}>
        <Trees size={28} strokeWidth={1.6} style={{ color: "var(--accent-primary)" }} />
        <h2 className={styles.editorialHeading}>Your Forest Begins Tomorrow</h2>
        <p className={styles.detailNote} style={{ maxWidth: "46ch" }}>
          My Forest holds every completed daily tree from previous calendar days. Reach{" "}
          <strong>10/10 drops</strong> on Today&apos;s Tree today, and tomorrow it will stand
          permanently beside the riverbank here.
        </p>
        {state.today.completed ? (
          <span className={styles.treeMetaTag}>
            Today&apos;s completed tree enters your Forest at midnight
          </span>
        ) : null}
        <button type="button" onClick={onBackToToday} className={styles.primaryActionLink}>
          <span>View Today&apos;s Tree</span>
        </button>
      </div>
    );
  }

  const contribTags = activeSlot ? formatContributionTags(activeSlot.contributingSummary) : [];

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
              aria-label={fullscreen ? "Exit fullscreen forest (Escape)" : "Enter fullscreen forest"}
            >
              {fullscreen ? <Minimize2 size={15} strokeWidth={1.75} /> : <Maximize2 size={15} strokeWidth={1.75} />}
              <span>{fullscreen ? "Exit Fullscreen" : "Fullscreen"}</span>
            </button>
          </div>
        </div>

        <JannahForestCanvas
          slots={forestSlots}
          selectedSlotIndex={safeSelected}
          environment={environment}
          viewMode="forest"
          focusRequest={focusRequest}
          onSelectTree={jumpToSlot}
          ariaLabel={`Historical forest containing ${historicalTrees.length} completed trees`}
          className={styles.canvasFill}
        />

        {fullscreen && activeSlot ? (
          <div className={styles.fullscreenCaption}>
            <div className={styles.fullscreenCaptionPill}>
              <span className={styles.fullscreenTitle}>
                Tree #{safeSelected + 1} · {activeSlot.species.nameEn}
              </span>
              <span className={styles.fullscreenSub}>
                {activeSlot.completionDate
                  ? formatOasisCalendarDate(activeSlot.completionDate)
                  : "Legacy Grove"}{" "}
                · {historicalTrees.length} historical trees
              </span>
            </div>
          </div>
        ) : null}
      </div>

      {!fullscreen && activeSlot ? (
        <>
          <div className={styles.forestNavBar}>
            <div className={styles.forestNavGroup}>
              <button
                type="button"
                onClick={() => jumpToSlot(safeSelected - 1)}
                disabled={safeSelected <= 0}
                className={styles.secondaryActionBtn}
              >
                <ChevronLeft size={16} strokeWidth={1.75} />
                <span>Previous</span>
              </button>
              <span className={styles.forestNavCounter}>
                Tree {safeSelected + 1} of {forestSlots.length}
              </span>
              <button
                type="button"
                onClick={() => jumpToSlot(safeSelected + 1)}
                disabled={safeSelected >= forestSlots.length - 1}
                className={styles.secondaryActionBtn}
              >
                <span>Next</span>
                <ChevronRight size={16} strokeWidth={1.75} />
              </button>
            </div>

            <button
              type="button"
              onClick={() => jumpToSlot(forestSlots.length - 1)}
              disabled={safeSelected === forestSlots.length - 1}
              className={styles.secondaryActionBtn}
            >
              <ChevronsRight size={16} strokeWidth={1.75} />
              <span>Jump to Latest</span>
            </button>
          </div>

          <section className={styles.treeInspector} aria-label="Selected historical tree details">
            <div className={styles.treeInspectorTop}>
              <div>
                <p className={styles.dateLabel}>
                  Tree #{safeSelected + 1} of {historicalTrees.length} total historical trees
                </p>
                <h2 className={styles.editorialHeading}>
                  {activeSlot.species.nameEn}
                  <span className={styles.speciesArabic} lang="ar" dir="rtl">
                    {activeSlot.species.nameAr}
                  </span>
                </h2>
              </div>

              <span className={styles.treeMetaTag}>
                {activeSlot.isLegacy || !activeSlot.completionDate
                  ? "Legacy Grove · Pre-Daily Sanctuary"
                  : `Completed ${formatOasisCalendarDate(activeSlot.completionDate)}`}
              </span>
            </div>

            <p className={styles.detailNote}>
              {activeSlot.species.reflectionEn} —{" "}
              <span style={{ color: "var(--text-muted)" }}>{activeSlot.species.reference}</span>
            </p>

            {contribTags.length > 0 ? (
              <div className={styles.contribList}>
                {contribTags.map((line) => (
                  <span key={line} className={styles.contribChip}>
                    {line}
                  </span>
                ))}
              </div>
            ) : null}
          </section>
        </>
      ) : null}
    </div>
  );
}

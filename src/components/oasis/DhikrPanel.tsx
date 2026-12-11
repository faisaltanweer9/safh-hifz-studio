"use client";

import React, { useState } from "react";
import { RotateCcw, Sparkles } from "lucide-react";

import {
  DHIKR_PHRASES,
  OASIS_DAILY_TARGET_DROPS,
  OASIS_DHIKR_REPS_PER_DROP,
} from "@/lib/oasis/reward-policy";
import type { OasisDhikrState } from "@/lib/oasis/types";
import styles from "./OasisView.module.css";

interface DhikrPanelProps {
  dhikr: OasisDhikrState;
  todayCompletedDrops: number;
  todayCompleted: boolean;
  embedded?: boolean;
  onSelectPhrase: (phraseId: string) => void;
  onTapDhikr: () => void;
  onUndoDhikr: () => void;
}

export default function DhikrPanel({
  dhikr,
  todayCompletedDrops,
  todayCompleted,
  embedded = true,
  onSelectPhrase,
  onTapDhikr,
  onUndoDhikr,
}: DhikrPanelProps) {
  const [showTranslation, setShowTranslation] = useState(true);
  const [tapPulseTick, setTapPulseTick] = useState(0);

  const activePhrase =
    DHIKR_PHRASES.find((p) => p.id === dhikr.selectedPhraseId) ?? DHIKR_PHRASES[0]!;

  const remainingToDrop = OASIS_DHIKR_REPS_PER_DROP - dhikr.currentCycleTaps;
  const pct = Math.min(
    100,
    Math.round((dhikr.currentCycleTaps / OASIS_DHIKR_REPS_PER_DROP) * 100),
  );
  const completedCyclesToday = Math.floor(dhikr.todayCount / OASIS_DHIKR_REPS_PER_DROP);
  const recentHistory = [...dhikr.history]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 7);

  const handleTap = () => {
    setTapPulseTick((prev) => prev + 1);
    onTapDhikr();
  };

  return (
    <section
      id="oasis-dhikr-section"
      tabIndex={-1}
      className={embedded ? styles.integratedDhikrCard : styles.dhikrCard}
      aria-label="Integrated Dhikr remembrance and watering counter"
    >
      <div className={styles.dhikrTopHeader}>
        <div>
          <span className={styles.detailEyebrow}>Remembrance &amp; Watering</span>
          <p className={styles.detailNote}>
            App pacing cycle: {OASIS_DHIKR_REPS_PER_DROP} taps waters Today&apos;s Tree (+1 drop)
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowTranslation((v) => !v)}
          className={styles.quietTextBtn}
          aria-pressed={showTranslation}
        >
          {showTranslation ? "Hide translation" : "Show translation"}
        </button>
      </div>

      <div className={styles.phraseTabs} role="tablist" aria-label="Remembrance phrases">
        {DHIKR_PHRASES.map((phrase) => {
          const active = phrase.id === activePhrase.id;
          return (
            <button
              key={phrase.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelectPhrase(phrase.id)}
              className={`${styles.phraseBtn} ${active ? styles.phraseBtnActive : ""}`}
            >
              {phrase.transliteration}
            </button>
          );
        })}
      </div>

      <div className={styles.dhikrPhraseBlock}>
        <p className={styles.dhikrArabic} lang="ar" dir="rtl">
          {activePhrase.arabic}
        </p>
        <p className={styles.dhikrTranslit}>{activePhrase.transliteration}</p>
        {showTranslation ? <p className={styles.dhikrMeaning}>{activePhrase.meaningEn}</p> : null}
      </div>

      <div className={styles.dhikrCounterArea}>
        <div className={styles.dhikrRingWrap}>
          {tapPulseTick > 0 ? (
            <span
              key={tapPulseTick}
              aria-hidden="true"
              className={styles.dhikrTapRipple}
            />
          ) : null}
          <button
            type="button"
            onClick={handleTap}
            className={styles.dhikrTapTarget}
            aria-label={`Tap to record ${activePhrase.transliteration} (${dhikr.currentCycleTaps} of ${OASIS_DHIKR_REPS_PER_DROP} in current cycle)`}
          >
            <span className={styles.dhikrCountBig}>
              {dhikr.currentCycleTaps} / {OASIS_DHIKR_REPS_PER_DROP}
            </span>
            <span className={styles.dhikrCountSub}>Tap to record</span>
          </button>
        </div>

        <div className={styles.progressTrack} style={{ maxWidth: 280 }}>
          <div className={styles.progressFill} style={{ width: `${pct}%` }} />
        </div>

        <p className={styles.detailNote} aria-live="polite">
          {todayCompleted
            ? `Daily tree is complete (${OASIS_DAILY_TARGET_DROPS}/${OASIS_DAILY_TARGET_DROPS} drops). Remembrance continues to be recorded.`
            : `${remainingToDrop} more ${
                remainingToDrop === 1 ? "tap" : "taps"
              } in this app cycle to water +1 drop (${todayCompletedDrops}/${OASIS_DAILY_TARGET_DROPS} today).`}
        </p>

        <div className={styles.dhikrControlBar}>
          <button
            type="button"
            onClick={onUndoDhikr}
            disabled={!dhikr.undoAvailable || dhikr.totalRepetitions <= 0}
            className={styles.secondaryActionBtn}
          >
            <RotateCcw size={14} strokeWidth={1.75} />
            <span>Undo</span>
          </button>
          <span className={styles.dhikrCompactStat}>
            {completedCyclesToday} {completedCyclesToday === 1 ? "cycle" : "cycles"} ·{" "}
            {dhikr.todayCount} today · {dhikr.totalRepetitions} total
          </span>
        </div>
      </div>

      <div className={styles.disclosureStack}>
        <details className={styles.disclosureBox}>
          <summary className={styles.disclosureSummary}>
            <span>Source &amp; Reference</span>
            <span className={styles.detailNote}>{activePhrase.sourceNote}</span>
          </summary>
          <div className={styles.disclosureBody}>
            <p className={styles.detailNote}>
              <strong>Reflection:</strong> {activePhrase.purposeEn}
            </p>
            <p className={styles.detailNote}>{activePhrase.virtueSummary}</p>
            <p className={styles.honestyNote}>
              <Sparkles
                size={12}
                strokeWidth={1.75}
                style={{ display: "inline", verticalAlign: "-2px", marginRight: 5 }}
              />
              Digital counts are app-defined consistency tools and do not verify worship. The
              33-tap rhythm is Safh&apos;s watering cycle rather than a source-mandated repetition
              rule for these phrases.
            </p>
          </div>
        </details>

        {recentHistory.length > 0 ? (
          <details className={styles.disclosureBox}>
            <summary className={styles.disclosureSummary}>
              <span>Recent Dhikr History</span>
              <span className={styles.detailNote}>Last {recentHistory.length} entries</span>
            </summary>
            <div className={styles.disclosureBody}>
              {recentHistory.map((entry) => (
                <div key={`${entry.date}-${entry.phraseId}`} className={styles.dhikrHistoryRow}>
                  <span>{entry.date}</span>
                  <span>
                    {entry.count} taps ({entry.cyclesCompleted} cycles)
                  </span>
                </div>
              ))}
            </div>
          </details>
        ) : null}
      </div>
    </section>
  );
}

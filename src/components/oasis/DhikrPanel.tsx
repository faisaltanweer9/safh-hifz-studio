"use client";

import React, { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";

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
  todayDate: string;
  onSelectPhrase: (phraseId: string) => void;
  onTap: () => void;
  onUndo: () => void;
}

export default function DhikrPanel({
  dhikr,
  todayCompletedDrops,
  todayCompleted,
  todayDate,
  onSelectPhrase,
  onTap,
  onUndo,
}: DhikrPanelProps) {
  const [tapPulse, setTapPulse] = useState(0);
  const [showInfo, setShowInfo] = useState(false);

  const activePhrase =
    DHIKR_PHRASES.find((p) => p.id === dhikr.selectedPhraseId) ?? DHIKR_PHRASES[0]!;

  const historyForPhrase =
    dhikr.todayDate === todayDate
      ? dhikr.history.find((h) => h.date === todayDate && h.phraseId === activePhrase.id)?.count ?? 0
      : 0;
  const phraseTodayCount =
    dhikr.todayDate === todayDate
      ? (dhikr.countsByPhrase?.[activePhrase.id] ?? historyForPhrase)
      : 0;

  const remainingToDrop = OASIS_DHIKR_REPS_PER_DROP - dhikr.currentCycleTaps;
  const cyclePercent = Math.min(
    100,
    Math.round((dhikr.currentCycleTaps / OASIS_DHIKR_REPS_PER_DROP) * 100),
  );

  useEffect(() => {
    if (tapPulse === 0) return;
    const t = window.setTimeout(() => setTapPulse(0), 280);
    return () => window.clearTimeout(t);
  }, [tapPulse]);

  const handleTriggerTap = () => {
    setTapPulse((prev) => prev + 1);
    onTap();
  };

  return (
    <section
      id="oasis-dhikr-section"
      className={styles.integratedDhikrCard}
      aria-label="Compact daily Dhikr counter"
    >
      <div className={styles.dhikrTopHeader}>
        <div className={styles.dhikrHeaderTitleRow}>
          <span className={styles.detailEyebrow}>Daily Dhikr</span>
          <button
            type="button"
            onClick={() => setShowInfo((prev) => !prev)}
            className={styles.quietTextBtn}
            aria-expanded={showInfo}
          >
            {showInfo ? "Hide source" : "Source"}
          </button>
        </div>

        <label htmlFor="dhikr-phrase-select" className={styles.srOnly}>
          Choose Dhikr phrase
        </label>
        <select
          id="dhikr-phrase-select"
          value={activePhrase.id}
          onChange={(e) => onSelectPhrase(e.target.value)}
          className={styles.dhikrSelect}
          aria-label="Choose Dhikr phrase"
        >
          {DHIKR_PHRASES.map((phrase) => (
            <option key={phrase.id} value={phrase.id}>
              {phrase.transliteration}
            </option>
          ))}
        </select>
      </div>

      {showInfo ? (
        <div className={styles.honestyNote} style={{ marginTop: 0 }}>
          {activePhrase.sourceNote} · Every {OASIS_DHIKR_REPS_PER_DROP} taps adds +1 drop to
          today&apos;s tree (up to {OASIS_DAILY_TARGET_DROPS} drops per day).
        </div>
      ) : null}

      <div className={styles.dhikrCompactPhraseRow}>
        <p className={styles.dhikrArabicCompact} lang="ar" dir="rtl">
          {activePhrase.arabic}
        </p>
        <p className={styles.dhikrMeaningCompact}>
          <strong>{activePhrase.transliteration}</strong> · {activePhrase.meaningEn}
        </p>
      </div>

      <div className={styles.dhikrActionRow}>
        <button
          type="button"
          onClick={handleTriggerTap}
          className={styles.dhikrCompactTapBtn}
          aria-label={`Count ${activePhrase.transliteration}. Phrase count today: ${phraseTodayCount}. Cycle progress ${dhikr.currentCycleTaps} of ${OASIS_DHIKR_REPS_PER_DROP}.`}
        >
          <span className={styles.dhikrTapBtnLeft}>
            <span className={styles.dhikrTapBtnTitle}>Tap to Recite</span>
            <span className={styles.dhikrTapBtnSub}>
              {todayCompleted
                ? `Tree complete (${OASIS_DAILY_TARGET_DROPS}/${OASIS_DAILY_TARGET_DROPS}) · keep counting anytime`
                : `${remainingToDrop} more ${remainingToDrop === 1 ? "tap" : "taps"} for +1 drop · Today: ${todayCompletedDrops}/${OASIS_DAILY_TARGET_DROPS}`}
            </span>
          </span>
          <span className={styles.dhikrTapCountBadge} data-pulsed={tapPulse > 0 ? "true" : "false"}>
            <span className={styles.dhikrTapCountNum}>{phraseTodayCount}</span>
            <span className={styles.dhikrTapCountCycle}>
              {dhikr.currentCycleTaps}/{OASIS_DHIKR_REPS_PER_DROP}
            </span>
          </span>
        </button>

        <button
          type="button"
          onClick={onUndo}
          disabled={!dhikr.undoAvailable || dhikr.totalRepetitions === 0}
          className={styles.dhikrUndoCompactBtn}
          aria-label="Undo last Dhikr tap"
          title="Undo last tap"
        >
          <RotateCcw size={15} strokeWidth={1.75} />
          <span>Undo</span>
        </button>
      </div>

      <div className={styles.progressTrack} aria-hidden="true">
        <div className={styles.progressFill} style={{ width: `${cyclePercent}%` }} />
      </div>
    </section>
  );
}

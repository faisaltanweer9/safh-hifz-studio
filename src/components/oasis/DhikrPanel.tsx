"use client";

import React from "react";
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
  onSelectPhrase: (phraseId: string) => void;
  onTapDhikr: () => void;
  onUndoDhikr: () => void;
}

export default function DhikrPanel({
  dhikr,
  todayCompletedDrops,
  todayCompleted,
  onSelectPhrase,
  onTapDhikr,
  onUndoDhikr,
}: DhikrPanelProps) {
  const activePhrase =
    DHIKR_PHRASES.find((p) => p.id === dhikr.selectedPhraseId) ?? DHIKR_PHRASES[0]!;

  const remainingToDrop = OASIS_DHIKR_REPS_PER_DROP - dhikr.currentCycleTaps;
  const pct = Math.min(100, Math.round((dhikr.currentCycleTaps / OASIS_DHIKR_REPS_PER_DROP) * 100));
  const completedCyclesToday = Math.floor(dhikr.todayCount / OASIS_DHIKR_REPS_PER_DROP);
  const recentHistory = [...dhikr.history]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 7);

  return (
    <div className={styles.dhikrWrap}>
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

      <section className={styles.dhikrCard} aria-label="Dhikr counter">
        <p className={styles.dhikrArabic} lang="ar" dir="rtl">
          {activePhrase.arabic}
        </p>
        <p className={styles.dhikrTranslit}>{activePhrase.transliteration}</p>
        <p className={styles.dhikrMeaning}>{activePhrase.meaningEn}</p>

        <div className={styles.contribList} style={{ justifyContent: "center" }}>
          {activePhrase.recommendedReps ? (
            <span className={styles.contribChip}>
              Recommended cycle: {activePhrase.recommendedReps}x
            </span>
          ) : null}
          <span className={styles.contribChip}>{activePhrase.sourceNote}</span>
        </div>

        <button
          type="button"
          onClick={onTapDhikr}
          className={styles.dhikrTapTarget}
          aria-label={`Record remembrance (${dhikr.currentCycleTaps} of 33)`}
        >
          <span className={styles.dhikrCountBig}>{dhikr.currentCycleTaps} / 33</span>
          <span className={styles.dhikrCountSub}>Tap to record</span>
        </button>

        <div className={styles.progressTrack} style={{ maxWidth: 320 }}>
          <div className={styles.progressFill} style={{ width: `${pct}%` }} />
        </div>

        <p className={styles.detailNote}>
          {todayCompleted
            ? `Today's tree is already complete (${OASIS_DAILY_TARGET_DROPS}/${OASIS_DAILY_TARGET_DROPS} drops). Your remembrance continues to be recorded.`
            : `${remainingToDrop} more ${
                remainingToDrop === 1 ? "repetition" : "repetitions"
              } for +1 daily tree watering drop (${todayCompletedDrops}/${OASIS_DAILY_TARGET_DROPS} today).`}
        </p>

        <div className={styles.actionRow}>
          <button
            type="button"
            onClick={onUndoDhikr}
            disabled={!dhikr.undoAvailable || dhikr.totalRepetitions <= 0}
            className={styles.secondaryActionBtn}
          >
            <RotateCcw size={15} strokeWidth={1.75} />
            <span>Undo Last Tap</span>
          </button>
        </div>

        <div className={styles.dhikrStatsRow}>
          <div className={styles.dhikrStatBox}>
            <span className={styles.detailEyebrow}>Cycles Today</span>
            <span className={styles.detailValue}>{completedCyclesToday}</span>
          </div>
          <div className={styles.dhikrStatBox}>
            <span className={styles.detailEyebrow}>Total Today</span>
            <span className={styles.detailValue}>{dhikr.todayCount}</span>
          </div>
          <div className={styles.dhikrStatBox}>
            <span className={styles.detailEyebrow}>All-Time Taps</span>
            <span className={styles.detailValue}>{dhikr.totalRepetitions}</span>
          </div>
        </div>
      </section>

      <section className={styles.treeInspector} aria-label="Purpose and virtue note">
        <span className={styles.detailEyebrow}>Purpose &amp; Established Reference</span>
        <p className={styles.detailNote}>
          <strong>Purpose:</strong> {activePhrase.purposeEn}
        </p>
        <p className={styles.detailNote}>{activePhrase.virtueSummary}</p>
      </section>

      {recentHistory.length > 0 ? (
        <section className={styles.dhikrHistoryList} aria-label="Daily Dhikr history">
          <span className={styles.detailEyebrow}>Recent Daily History</span>
          {recentHistory.map((entry) => (
            <div key={`${entry.date}-${entry.phraseId}`} className={styles.dhikrHistoryRow}>
              <span>{entry.date}</span>
              <span>
                {entry.count} repetitions · {entry.cyclesCompleted} × 33 cycles
              </span>
            </div>
          ))}
        </section>
      ) : null}

      <p className={styles.honestyNote}>
        <Sparkles
          size={13}
          strokeWidth={1.75}
          style={{ display: "inline", verticalAlign: "-2px", marginRight: 6 }}
        />
        Honesty notice: Digital tap counts support personal remembrance consistency only and do not
        verify worship or guarantee religious rewards. Dhikr counts independently from Quran
        memorisation analytics.
      </p>
    </div>
  );
}

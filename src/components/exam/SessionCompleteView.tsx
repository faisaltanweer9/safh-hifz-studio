"use client";

import { ArrowLeft, CheckCircle2, RotateCcw, Sprout } from "lucide-react";
import type { PracticeSessionSummary } from "@/lib/hifz-exam";
import styles from "./MemoryLab.module.css";

interface SessionCompleteViewProps {
  chapterName: string;
  skillLabel: string;
  summary: PracticeSessionSummary;
  oasisLogged: boolean;
  onLogOasisConsistency: () => void;
  onPracticeMistakes: () => void;
  onReturnHome: () => void;
}

/** Displays honest, uninflated Memory Lab session metrics and clean next actions. */
export function SessionCompleteView({
  chapterName,
  skillLabel,
  summary,
  oasisLogged,
  onLogOasisConsistency,
  onPracticeMistakes,
  onReturnHome,
}: SessionCompleteViewProps) {
  const ungradedCount = summary.skippedCount + summary.uncertainCount;
  const hasMistakes = summary.reviewVerseKeys.length > 0;

  return (
    <section className={styles.completeShell} aria-label="Practice session summary">
      <header className={styles.completeHeader}>
        <span className={styles.eyebrow}>{skillLabel} · {chapterName}</span>
        <h1 className={styles.homeTitle}>Session complete.</h1>
        <p className={styles.homeSubtitle}>
          Every first-attempt result is recorded cleanly without inflated accuracy or automatic mastery changes.
        </p>
      </header>

      <div className={styles.summaryStatsGrid}>
        <div className={styles.summaryStatTile}>
          <span className={styles.summaryStatLabel}>Accuracy</span>
          <strong className={styles.summaryStatValue}>
            {summary.accuracy.displayValue}
          </strong>
          <span className={styles.summaryStatSub}>
            {summary.accuracy.caption}
          </span>
        </div>

        <div className={styles.summaryStatTile}>
          <span className={styles.summaryStatLabel}>Completed</span>
          <strong className={styles.summaryStatValue}>
            {summary.attemptedCount}
          </strong>
          <span className={styles.summaryStatSub}>
            {summary.assistedCount} assisted · {ungradedCount} ungraded
          </span>
        </div>

        <div className={styles.summaryStatTile}>
          <span className={styles.summaryStatLabel}>Needs review</span>
          <strong className={styles.summaryStatValue}>
            {summary.reviewVerseKeys.length}
          </strong>
          <span className={styles.summaryStatSub}>
            {hasMistakes ? summary.reviewVerseKeys.join(", ") : "None flagged this session"}
          </span>
        </div>
      </div>

      <div className={styles.integrityNote}>
        Practice exercises measure recognition and reconstruction, not full oral Hifz mastery.
        Flagged verses remain queued in Mistake Recovery until cleared cleanly across two separate sessions.
      </div>

      {summary.attemptedCount > 0 && (
        <div className={styles.footerActionsRow}>
          <button
            type="button"
            className={styles.secondaryBtn}
            onClick={onLogOasisConsistency}
            disabled={oasisLogged || summary.attemptedCount < 3}
          >
            {oasisLogged ? (
              <>
                <CheckCircle2 size={16} />
                Consistency logged (+2)
              </>
            ) : summary.attemptedCount < 3 ? (
              <>
                <Sprout size={16} />
                Complete 3+ exercises for Jannah Tree (+2)
              </>
            ) : (
              <>
                <Sprout size={16} />
                Log practice to Jannah Tree (+2)
              </>
            )}
          </button>
        </div>
      )}

      <div className={styles.footerActionsRow}>
        <button
          type="button"
          className={hasMistakes ? styles.secondaryBtn : styles.primaryBtn}
          onClick={onReturnHome}
        >
          <ArrowLeft size={16} />
          Return to practice home
        </button>

        {hasMistakes && (
          <button
            type="button"
            className={styles.primaryBtn}
            onClick={onPracticeMistakes}
          >
            <RotateCcw size={16} />
            Review mistakes
          </button>
        )}
      </div>
    </section>
  );
}

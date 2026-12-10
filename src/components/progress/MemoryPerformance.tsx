"use client";

import Link from "next/link";
import React from "react";
import { ArrowRight } from "lucide-react";

import type { PersonalProgressSnapshot } from "@/lib/progress/progress-selectors";
import p from "./Progress.module.css";

interface MemoryPerformanceProps {
  memoryLab: PersonalProgressSnapshot["memoryLab"];
}

export default function MemoryPerformance({ memoryLab }: MemoryPerformanceProps) {
  return (
    <section className={p.panel} aria-label="Memory Lab performance breakdown">
      <div className={p.panelHeader}>
        <div>
          <h2 className={p.panelTitle}>
            Memory Lab Performance · {memoryLab.overallAccuracyDisplay}
          </h2>
          <p className={p.statNote}>{memoryLab.overallCaption}</p>
        </div>

        <Link href="/exam" className={p.actionBtn}>
          <span>Open Memory Lab</span>
          <ArrowRight size={14} />
        </Link>
      </div>

      {!memoryLab.hasAnyAttempts ? (
        <p className={p.subCopy}>
          No attempts yet. Try a short Verse Builder, Next Ayah, or Mutashabihat practice session to
          see exercise-specific accuracy and assisted-recall ratios.
        </p>
      ) : (
        <div className={p.tableScroll}>
          <table className={p.perfTable}>
            <thead>
              <tr>
                <th>Exercise</th>
                <th>Attempts</th>
                <th>Accuracy</th>
                <th>Assisted</th>
                <th>Uncertain</th>
                <th>Skipped</th>
              </tr>
            </thead>
            <tbody>
              {memoryLab.byExercise.map((row) => (
                <tr key={row.exerciseType}>
                  <td>
                    {row.label}
                    {row.isSpeechExperimental ? (
                      <span className={p.statNote} style={{ display: "block" }}>
                        Browser speech matching (not Tajweed assessment)
                      </span>
                    ) : null}
                  </td>
                  <td>{row.attemptsCount}</td>
                  <td>{row.accuracyDisplay}</td>
                  <td>{row.assistedCount}</td>
                  <td>{row.uncertainCount}</td>
                  <td>{row.skippedCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

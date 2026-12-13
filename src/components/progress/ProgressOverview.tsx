"use client";

import React from "react";

import type { PersonalProgressSnapshot } from "@/lib/progress/progress-selectors";
import p from "./Progress.module.css";

interface ProgressOverviewProps {
  overview: PersonalProgressSnapshot["overview"];
}

export default function ProgressOverview({ overview }: ProgressOverviewProps) {
  const TOTAL_QURAN_AYAHS = 6236;
  const studiedPct = ((overview.uniqueAyahsStudied / TOTAL_QURAN_AYAHS) * 100).toFixed(1);
  const retainedPct = ((overview.ayahsRetained / TOTAL_QURAN_AYAHS) * 100).toFixed(1);

  const tiles = [
    {
      label: "Quran Covered",
      value: `${studiedPct}%`,
      note: `${overview.uniqueAyahsStudied} of ${TOTAL_QURAN_AYAHS.toLocaleString()} ayahs studied`,
    },
    {
      label: "Validated Retained",
      value: `${retainedPct}%`,
      note: `${overview.ayahsRetained} ayahs (>=80% recall strength & spaced reviews)`,
    },
    {
      label: "Self-Reported Memorised",
      value: `${overview.selfReportedAyahs}`,
      note:
        overview.declaredPortionsCount > 0
          ? `${overview.declaredPortionsCount} declared portion${
              overview.declaredPortionsCount === 1 ? "" : "s"
            } (separate)`
          : "Declare past Juz / Parah or Surahs in Revision",
    },
    {
      label: "Reviews Due",
      value: `${overview.reviewsDue}`,
      note: overview.reviewsDue > 0 ? "Prioritized in Today plan" : "Review queue clear",
    },
    {
      label: "Activity Streak",
      value: `${overview.currentActivityStreak}d`,
      note: `${overview.remainingFreezes} freeze${
        overview.remainingFreezes === 1 ? "" : "s"
      } left · Best ${overview.longestActivityStreak}d`,
    },
    {
      label: "Recorded Listening",
      value: overview.recordedListeningLabel,
      note: "Verified forward playback only",
    },
  ];

  return (
    <section className={p.overviewGrid} aria-label="Personal progress overview">
      {tiles.map((tile) => (
        <article key={tile.label} className={p.statTile}>
          <span className={p.statEyebrow}>{tile.label}</span>
          <strong className={p.statValue}>{tile.value}</strong>
          <span className={p.statNote}>{tile.note}</span>
        </article>
      ))}
    </section>
  );
}

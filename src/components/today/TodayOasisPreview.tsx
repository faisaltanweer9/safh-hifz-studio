"use client";

import Link from "next/link";
import React, { useMemo } from "react";
import { ArrowRight, CheckCircle2 } from "lucide-react";

import JannahForestCanvas from "@/components/oasis/JannahForestCanvas";
import { selectHistoricalForest, selectTodayTree } from "@/lib/oasis/selectors";
import type { OasisStateV3 } from "@/lib/oasis/types";
import s from "./Today.module.css";

interface TodayOasisPreviewProps {
  oasisState: OasisStateV3;
  theme: "dark" | "light";
}

export default function TodayOasisPreview({ oasisState, theme }: TodayOasisPreviewProps) {
  const todayTree = selectTodayTree(oasisState);
  const forest = selectHistoricalForest(oasisState);
  const slots = useMemo(() => [todayTree.slot], [todayTree.slot]);
  const pct = Math.min(100, Math.round((todayTree.drops / todayTree.dropsTarget) * 100));
  const ringRadius = 17;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - pct / 100);

  return (
    <section className={s.sectionPanel} aria-label="Today's Jannah Tree preview">
      <div className={s.sectionHeader}>
        <div>
          <span className={s.sectionEyebrow}>Jannah Tree · Today&apos;s Tree</span>
          <h2 className={s.sectionTitle}>
            {todayTree.customName
              ? `${todayTree.customName} · ${todayTree.species.nameEn}`
              : todayTree.species.nameEn}
          </h2>
        </div>
        <div className={s.ringStatWrap} title={`${todayTree.drops} of ${todayTree.dropsTarget} water drops today`}>
          <div className={s.ringSvgWrap} aria-hidden="true">
            <svg width="44" height="44" viewBox="0 0 44 44">
              <circle
                cx="22"
                cy="22"
                r={ringRadius}
                fill="none"
                strokeWidth="4"
                className={s.ringTrack}
              />
              <circle
                cx="22"
                cy="22"
                r={ringRadius}
                fill="none"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                transform="rotate(-90 22 22)"
                className={`${s.ringProgress} ${todayTree.completed ? s.ringProgressDone : ""}`}
              />
            </svg>
            <span className={s.ringCenterNum}>{todayTree.drops}</span>
          </div>
          <span className={s.metricLabel} style={{ fontWeight: 600 }}>
            {todayTree.drops}/{todayTree.dropsTarget} drops
          </span>
        </div>
      </div>

      <div className={s.oasisPreviewStage}>
        <JannahForestCanvas
          slots={slots}
          selectedSlotIndex={null}
          environment={theme === "light" ? "daylight" : "moonlight"}
          viewMode="today"
          onSelectTree={() => undefined}
          ariaLabel={`Today's ${todayTree.species.nameEn} preview at stage ${todayTree.stage} of 10`}
          className="w-full h-full"
        />
      </div>

      <div className={s.progressTrack}>
        <div
          className={`${s.progressFill} ${todayTree.completed ? s.progressFillDone : ""}`}
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className={s.sectionHeader}>
        <span className={s.mutedCopy} style={{ fontSize: "0.8rem" }}>
          {todayTree.completed ? (
            <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
              <CheckCircle2 size={14} style={{ color: "var(--status-success)" }} />
              Completed today · Dhikr stays open anytime
            </span>
          ) : forest.totalHistoricalTrees > 0 ? (
            `Stage ${todayTree.stage} (${todayTree.stageName}) · ${forest.totalHistoricalTrees} trees in Forest`
          ) : (
            `Stage ${todayTree.stage} (${todayTree.stageName}) · Waters from Hifz & Dhikr`
          )}
        </span>

        <Link href="/oasis" className={s.secondaryBtn}>
          <span>Open Jannah Tree</span>
          <ArrowRight size={14} />
        </Link>
      </div>
    </section>
  );
}

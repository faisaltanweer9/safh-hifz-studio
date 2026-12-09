"use client";

import React, { useState } from "react";
import { Download, Droplets, Share2, Sparkles, Trees } from "lucide-react";

import JannahTreeSvg from "@/components/JannahTreeSvg";
import { calculateOasisProgress } from "@/lib/hifz-engine";
import { renderMilestonePosterPng } from "@/lib/milestone-poster";

import styles from "./starter-shell.module.css";

interface SafhOasisViewProps {
  totalDrops: number;
  masteredCount: number;
  streakDays: number;
  activeSurahTitle: string;
  circleCompletedCount: number;
  onAddDrops: (drops: number, label: string) => void;
  onNotice: (message: string, type?: "success" | "error") => void;
  stylesMap: typeof styles;
}

export default function SafhOasisView({
  totalDrops,
  masteredCount,
  streakDays,
  activeSurahTitle,
  circleCompletedCount,
  onAddDrops,
  onNotice,
  stylesMap,
}: SafhOasisViewProps) {
  const [tasbihCounter, setTasbihCounter] = useState(0);
  const [isExporting, setIsExporting] = useState(false);

  const oasis = calculateOasisProgress(totalDrops);

  const handleDhikrTap = () => {
    const next = tasbihCounter + 1;
    if (next >= 33) {
      setTasbihCounter(0);
      onAddDrops(1, "33× SubhanAllahi wa bihamdihi completed (+1 Drop!)");
    } else {
      setTasbihCounter(next);
    }
  };

  const handleDownloadPoster = async () => {
    setIsExporting(true);
    try {
      const blob = await renderMilestonePosterPng({
        treesPlanted: oasis.treesPlanted,
        currentDrops: oasis.currentTreeDrops,
        dropsPerTree: oasis.dropsPerTree,
        masteredAyahs: masteredCount,
        streakDays,
        activeSurahTitle,
        circleJuzCompleted: circleCompletedCount,
      });

      if (!blob) {
        onNotice("Could not render PNG poster on this browser.", "error");
        return;
      }

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `safh-jannah-oasis-tree-${oasis.treesPlanted + 1}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      onNotice("Downloaded your Jannah Oasis PNG milestone poster!", "success");
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopyShareText = async () => {
    const text = `Planted ${oasis.treesPlanted} trees in my Jannah Oasis (${oasis.currentTreeDrops}/${oasis.dropsPerTree} drops to the next) while memorizing ${activeSurahTitle} on Safh · Hifz & Quran Companion (Powered by Quran Foundation).`;
    try {
      await navigator.clipboard.writeText(text);
      onNotice("Copied shareable Ramadan milestone caption!", "success");
    } catch {
      onNotice("Ready to share: " + text, "success");
    }
  };

  return (
    <div className={stylesMap.studioStack}>
      <section className={stylesMap.oasisGrid}>
        {/* Left: Interactive Living Jannah Tree Hero */}
        <div className={stylesMap.heroCard}>
          <span className={stylesMap.eyebrowPill}>
            <Trees size={13} /> Living Jannah Oasis · Plant Trees with Every Memorized Ayah
          </span>
          <h1 className={stylesMap.heroTitle}>
            Tree {oasis.treesPlanted + 1} · {oasis.stageTitle}
          </h1>
          <p className={stylesMap.heroSubtitle}>
            {oasis.treesPlanted} full {oasis.treesPlanted === 1 ? "tree" : "trees"} planted in your
            Oasis · {oasis.dropsToNextTree} more{" "}
            {oasis.dropsToNextTree === 1 ? "drop" : "drops"} to plant the next tree!
          </p>

          <JannahTreeSvg
            stageIndex={oasis.stageIndex}
            currentDrops={oasis.currentTreeDrops}
            dropsPerTree={oasis.dropsPerTree}
            treesPlanted={oasis.treesPlanted}
          />

          <div className={stylesMap.progressBarShell}>
            <div className={stylesMap.progressLabelRow}>
              <span>
                {oasis.currentTreeDrops} / {oasis.dropsPerTree} Barakah Drops
              </span>
              <strong>{oasis.progressPercent}%</strong>
            </div>
            <div className={stylesMap.progressTrack}>
              <div
                className={stylesMap.progressFill}
                style={{ width: `${Math.max(6, oasis.progressPercent)}%` }}
              />
            </div>
          </div>

          <div className={stylesMap.posterActions}>
            <button
              type="button"
              onClick={handleDownloadPoster}
              disabled={isExporting}
              className={stylesMap.primaryCta}
            >
              <Download size={16} />
              {isExporting ? "Rendering PNG..." : "Download Milestone Poster (PNG)"}
            </button>
            <button
              type="button"
              onClick={handleCopyShareText}
              className={stylesMap.secondaryCta}
            >
              <Share2 size={16} /> Copy Share Caption
            </button>
          </div>
        </div>

        {/* Right: Quick Oasis Watering & Growth Chapters */}
        <div className={stylesMap.oasisSidebar}>
          <div className={stylesMap.controlDeck}>
            <span className={stylesMap.controlLabel}>NURTURE YOUR TREE RIGHT NOW</span>
            <h2 style={{ fontSize: "1.15rem", marginBottom: 8 }}>
              Interactive Sunnah Tasbih +33 → +1 Drop
            </h2>
            <p className={stylesMap.heroSubtitle}>
              Say <em>SubhanAllahi wa bihamdihi</em> — 33 sincere taps immediately water this tree
              by +1 Barakah Drop.
            </p>
            <div className={stylesMap.tasbihBox}>
              <div>
                <p className={`arabic-script`} style={{ fontSize: "1.5rem", color: "var(--accent-gold)" }}>
                  سُبْحَانَ اللَّهِ وَبِحَمْدِهِ
                </p>
                <small style={{ color: "var(--text-secondary)" }}>
                  Tap count: <strong>{tasbihCounter} / 33</strong>
                </small>
              </div>
              <button
                type="button"
                onClick={handleDhikrTap}
                className={stylesMap.primaryCta}
              >
                <Droplets size={16} /> Tap Dhikr
              </button>
            </div>
          </div>

          <div className={stylesMap.controlDeck}>
            <span className={stylesMap.controlLabel}>HOW YOUR JANNAH OASIS GROWS</span>
            <ul className={stylesMap.growthList}>
              <li>
                <Sparkles size={16} color="var(--accent-emerald)" />
                <div>
                  <strong>Active-Recall Hifz Grading</strong>
                  <small>Rate ayahs Good (+1 Drop) or Mastered (+2 Drops) inside Hifz Studio.</small>
                </div>
              </li>
              <li>
                <Droplets size={16} color="var(--accent-gold)" />
                <div>
                  <strong>Sunnah Dhikr in Oasis</strong>
                  <small>Every 33× tasbih round plants golden blossoms (+1 Drop anytime).</small>
                </div>
              </li>
              <li>
                <Trees size={16} color="var(--accent-emerald)" />
                <div>
                  <strong>Community Ramadan Khatam</strong>
                  <small>Complete a Juz slice in your Circle (+3 Drops & shared barakah).</small>
                </div>
              </li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}

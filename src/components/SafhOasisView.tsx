"use client";

import Image from "next/image";
import Link from "next/link";
import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Award,
  CheckCircle2,
  Download,
  Droplets,
  Eye,
  Flame,
  Lock,
  Share2,
  Sparkles,
  Trees,
  Users,
} from "lucide-react";

import JannahTreeSvg from "@/components/JannahTreeSvg";
import { calculateOasisProgress, getOasisForestSummary } from "@/lib/hifz-engine";
import { renderMilestonePosterPng } from "@/lib/milestone-poster";

import styles from "./starter-shell.module.css";

interface SafhOasisViewProps {
  totalDrops: number;
  masteredCount: number;
  streakDays: number;
  streakCompletedToday: boolean;
  onCompleteStreak: () => void;
  activeSurahTitle: string;
  circleCompletedCount: number;
  onAddDrops: (drops: number, label: string) => void;
  onNotice: (message: string, type?: "success" | "error") => void;
  stylesMap: typeof styles;
}

const TASBIH_KEY = "safh_oasis_tasbih_v1";

export default function SafhOasisView({
  totalDrops,
  masteredCount,
  streakDays,
  streakCompletedToday,
  onCompleteStreak,
  activeSurahTitle,
  circleCompletedCount,
  onAddDrops,
  onNotice,
  stylesMap,
}: SafhOasisViewProps) {
  const [tasbihCounter, setTasbihCounter] = useState(0);
  const [waterDropTick, setWaterDropTick] = useState(0);
  const [isExporting, setIsExporting] = useState(false);
  const [posterPreviewUrl, setPosterPreviewUrl] = useState<string | null>(null);
  const [dropGlowKey, setDropGlowKey] = useState(0);
  const [isDropGlowing, setIsDropGlowing] = useState(false);
  const [celebrationKey, setCelebrationKey] = useState(0);
  const [celebrationLabel, setCelebrationLabel] = useState<string | null>(null);

  const oasis = calculateOasisProgress(totalDrops);
  const forest = getOasisForestSummary(oasis.treesPlanted, streakDays);
  const prevDropsRef = useRef(totalDrops);
  const prevTreesRef = useRef(oasis.treesPlanted);
  const prevLevelRef = useRef(forest.level);
  const prevForestCountRef = useRef(forest.forestTreeCount);

  useEffect(() => {
    let glowTimer: number | undefined;
    let celebrateTimer: number | undefined;

    if (totalDrops > prevDropsRef.current) {
      setDropGlowKey((k) => k + 1);
      setIsDropGlowing(true);
      glowTimer = window.setTimeout(() => setIsDropGlowing(false), 1150);
    }

    if (forest.level > prevLevelRef.current) {
      setCelebrationKey((k) => k + 1);
      setCelebrationLabel(`Level ${forest.level} · ${forest.biomeTitle} Unlocked!`);
      celebrateTimer = window.setTimeout(() => setCelebrationLabel(null), 3400);
    } else if (oasis.treesPlanted > prevTreesRef.current) {
      setCelebrationKey((k) => k + 1);
      setCelebrationLabel(`Tree #${oasis.treesPlanted} Planted in Your Oasis!`);
      celebrateTimer = window.setTimeout(() => setCelebrationLabel(null), 3200);
    } else if (forest.forestTreeCount > prevForestCountRef.current) {
      setCelebrationKey((k) => k + 1);
      setCelebrationLabel(`Streak Forest Expanded · ${forest.forestTreeCount} Companion Trees!`);
      celebrateTimer = window.setTimeout(() => setCelebrationLabel(null), 3200);
    }

    prevDropsRef.current = totalDrops;
    prevTreesRef.current = oasis.treesPlanted;
    prevLevelRef.current = forest.level;
    prevForestCountRef.current = forest.forestTreeCount;

    return () => {
      if (glowTimer) window.clearTimeout(glowTimer);
      if (celebrateTimer) window.clearTimeout(celebrateTimer);
    };
  }, [totalDrops, oasis.treesPlanted, forest.level, forest.biomeTitle, forest.forestTreeCount]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(TASBIH_KEY);
      if (saved && Number.isFinite(Number(saved))) {
        setTasbihCounter(Math.max(0, Math.min(32, Number(saved))));
      }
    } catch {
      // Ignore storage read failure
    }
  }, []);

  useEffect(() => {
    return () => {
      if (posterPreviewUrl) {
        URL.revokeObjectURL(posterPreviewUrl);
      }
    };
  }, [posterPreviewUrl]);

  const handleDhikrTap = () => {
    setWaterDropTick((n) => n + 1);
    const next = tasbihCounter + 1;
    if (next >= 33) {
      setTasbihCounter(0);
      try {
        localStorage.setItem(TASBIH_KEY, "0");
      } catch {
        // Ignore
      }
      onAddDrops(1, "33× SubhanAllahi wa bihamdihi completed (+1 Barakah Drop!)");
    } else {
      setTasbihCounter(next);
      try {
        localStorage.setItem(TASBIH_KEY, String(next));
      } catch {
        // Ignore
      }
    }
  };

  const generatePosterBlob = async (): Promise<Blob | null> => {
    return renderMilestonePosterPng({
      treesPlanted: oasis.treesPlanted,
      currentDrops: oasis.currentTreeDrops,
      dropsPerTree: oasis.dropsPerTree,
      masteredAyahs: masteredCount,
      streakDays,
      activeSurahTitle,
      circleJuzCompleted: circleCompletedCount,
    });
  };

  const handlePreviewPoster = async () => {
    setIsExporting(true);
    try {
      const blob = await generatePosterBlob();
      if (!blob) {
        onNotice("Could not render preview on this browser.", "error");
        return;
      }
      if (posterPreviewUrl) URL.revokeObjectURL(posterPreviewUrl);
      setPosterPreviewUrl(URL.createObjectURL(blob));
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadPoster = async () => {
    setIsExporting(true);
    try {
      const blob = await generatePosterBlob();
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
      onNotice("Downloaded your 1080×1350 Jannah Oasis milestone poster!", "success");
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
      onNotice(`Share text ready: ${text}`, "success");
    }
  };

  return (
    <div className={stylesMap.studioStack}>
      <section className={stylesMap.oasisGrid}>
        <div className={stylesMap.heroCard}>
          <div className={stylesMap.pageBrandHeader}>
            <Image
              src="/safh-logo.png"
              alt="Safh Hifz Studio"
              width={26}
              height={26}
              className={stylesMap.pageBrandLogo}
            />
            <span className={stylesMap.eyebrowPill} style={{ marginBottom: 0 }}>
              <Trees size={13} /> Level {forest.level} · {forest.biomeTitle}
            </span>
          </div>
          <h1 className={stylesMap.heroTitle}>
            Tree {oasis.treesPlanted + 1} · {oasis.stageTitle}
          </h1>
          <p className={stylesMap.heroSubtitle}>
            {oasis.treesPlanted} full {oasis.treesPlanted === 1 ? "tree" : "trees"} planted ·{" "}
            {forest.forestTreeCount} forest{" "}
            {forest.forestTreeCount === 1 ? "companion" : "companions"} ({oasis.dropsToNextTree}{" "}
            more {oasis.dropsToNextTree === 1 ? "drop" : "drops"} to Tree {oasis.treesPlanted + 2})
          </p>

          <div className={stylesMap.oasisTreeStage}>
            <AnimatePresence>
              {isDropGlowing ? (
                <motion.div
                  key={`drop-glow-${dropGlowKey}`}
                  initial={{ opacity: 0, scale: 0.82 }}
                  animate={{ opacity: [0, 0.95, 0], scale: [0.82, 1.08, 1.14] }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
                  className={stylesMap.oasisDropGlow}
                />
              ) : null}
            </AnimatePresence>

            <AnimatePresence>
              {celebrationLabel !== null ? (
                <>
                  <motion.div
                    key={`ring-outer-${celebrationKey}`}
                    initial={{ opacity: 0.9, scale: 0.48 }}
                    animate={{ opacity: 0, scale: 1.48 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 1.25, ease: [0.22, 1, 0.36, 1] }}
                    className={stylesMap.oasisCelebrationRing}
                  />
                  <motion.div
                    key={`ring-inner-${celebrationKey}`}
                    initial={{ opacity: 0.85, scale: 0.42 }}
                    animate={{ opacity: 0, scale: 1.26 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 1.05, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
                    className={stylesMap.oasisCelebrationRing}
                    style={{ borderColor: "var(--accent-emerald)" }}
                  />
                </>
              ) : null}
            </AnimatePresence>

            <JannahTreeSvg
              stageIndex={oasis.stageIndex}
              currentDrops={oasis.currentTreeDrops}
              dropsPerTree={oasis.dropsPerTree}
              treesPlanted={oasis.treesPlanted}
              forestTreeCount={forest.forestTreeCount}
              forestLevel={forest.level}
              streakDays={streakDays}
              waterDropTick={waterDropTick}
              isDropGlowing={isDropGlowing}
              isCelebrating={celebrationLabel !== null}
            />

            <AnimatePresence>
              {celebrationLabel !== null ? (
                <motion.div
                  key={`planted-badge-${celebrationKey}`}
                  initial={{ opacity: 0, y: 8, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.95 }}
                  transition={{ type: "spring", stiffness: 360, damping: 24 }}
                  className={stylesMap.oasisCelebrationBadge}
                >
                  <Sparkles size={14} /> {celebrationLabel}
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>

          <div className={stylesMap.oasisBiomeRow}>
            <span className={stylesMap.metaTag}>
              <Trees size={12} /> {forest.forestTreeCount} Forest Trees ({oasis.treesPlanted} Planted
              {forest.streakBonusTrees > 0 ? ` + ${forest.streakBonusTrees} Streak` : ""})
            </span>
            <span className={stylesMap.masteryBadge}>
              <Flame size={12} /> {streakDays}-Day Streak
            </span>
          </div>

          <div className={stylesMap.progressBarShell}>
            <div className={stylesMap.progressLabelRow}>
              <span>
                {oasis.currentTreeDrops} / {oasis.dropsPerTree} Barakah Drops
              </span>
              <strong>{oasis.progressPercent}%</strong>
            </div>
            <div className={stylesMap.progressTrack}>
              <motion.div
                className={stylesMap.progressFill}
                initial={false}
                animate={{
                  width: `${Math.max(8, oasis.progressPercent)}%`,
                  boxShadow: isDropGlowing
                    ? "0 0 16px rgba(230, 172, 62, 0.65)"
                    : "0 0 0px rgba(230, 172, 62, 0)",
                }}
                transition={{ type: "spring", stiffness: 220, damping: 24 }}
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
              {isExporting ? "Rendering..." : "Download Poster (PNG)"}
            </button>
            <button
              type="button"
              onClick={handlePreviewPoster}
              disabled={isExporting}
              className={stylesMap.secondaryCta}
            >
              <Eye size={16} /> Preview Card
            </button>
            <button
              type="button"
              onClick={handleCopyShareText}
              className={stylesMap.segBtn}
            >
              <Share2 size={15} /> Copy Caption
            </button>
          </div>
        </div>

        <div className={stylesMap.oasisSidebar}>
          <div className={stylesMap.controlDeck}>
            <span className={stylesMap.controlLabel}>FOREST & STREAK SANCTUARY</span>
            <div className={stylesMap.sectionHeaderRow}>
              <div>
                <h2 style={{ fontSize: "1.12rem" }}>
                  Level {forest.level} · {forest.biomeTitle}
                </h2>
                <small style={{ color: "var(--text-secondary)" }}>{forest.nextLevelHint}</small>
              </div>
              <motion.button
                type="button"
                whileTap={streakCompletedToday ? undefined : { scale: 0.96 }}
                onClick={onCompleteStreak}
                disabled={streakCompletedToday}
                className={streakCompletedToday ? stylesMap.segBtn : stylesMap.secondaryCta}
              >
                {streakCompletedToday ? (
                  <>
                    <CheckCircle2 size={15} /> Streak Logged Today
                  </>
                ) : (
                  <>
                    <Flame size={15} /> Complete Streak (+2 Drops)
                  </>
                )}
              </motion.button>
            </div>
          </div>

          <div className={stylesMap.controlDeck}>
            <span className={stylesMap.controlLabel}>NURTURE YOUR TREE RIGHT NOW</span>
            <h2 style={{ fontSize: "1.15rem" }}>
              Sunnah Tasbih Counter (+1 Drop per 33)
            </h2>
            <p className={stylesMap.heroSubtitle}>
              Say <em>SubhanAllahi wa bihamdihi</em> — count persists across pages, and 33 taps
              waters your tree immediately.
            </p>
            <div className={stylesMap.tasbihBox}>
              <div style={{ flex: 1, minWidth: 160 }}>
                <p
                  className="arabic-script"
                  style={{ fontSize: "1.6rem", color: "var(--accent-gold)" }}
                >
                  سُبْحَانَ اللَّهِ وَبِحَمْدِهِ
                </p>
                <small style={{ color: "var(--text-secondary)" }}>
                  Progress: <strong>{tasbihCounter} / 33</strong> · Each tap waters your tree
                </small>
                <div
                  className={stylesMap.progressTrack}
                  style={{ height: 6, marginTop: 6, maxWidth: 220 }}
                >
                  <motion.div
                    className={stylesMap.progressFill}
                    initial={false}
                    animate={{ width: `${Math.max(4, Math.round((tasbihCounter / 33) * 100))}%` }}
                    transition={{ type: "spring", stiffness: 260, damping: 24 }}
                  />
                </div>
              </div>
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={handleDhikrTap}
                className={stylesMap.primaryCta}
              >
                <Droplets size={16} /> Tap Dhikr
              </motion.button>
            </div>
          </div>

          <div className={stylesMap.controlDeck}>
            <span className={stylesMap.controlLabel}>
              HOW TO EARN MULTIPLE JANNAH TREES (10 DROPS = 1 TREE)
            </span>
            <ul className={stylesMap.growthList}>
              <li>
                <Sparkles size={16} color="var(--accent-emerald)" />
                <div>
                  <strong>
                    Hifz Studio Grading{" "}
                    <Link href="/" className={stylesMap.inlineActionLink}>
                      Open →
                    </Link>
                  </strong>
                  <small>
                    <strong>Mastered</strong> (+2 Drops → 5 ayahs = 1 Tree) ·{" "}
                    <strong>Good / Hard</strong> (+1 Drop → 10 ayahs = 1 Tree).
                  </small>
                </div>
              </li>
              <li>
                <Award size={16} color="var(--accent-gold)" />
                <div>
                  <strong>
                    Memory Exams{" "}
                    <Link href="/exam" className={stylesMap.inlineActionLink}>
                      Test Now →
                    </Link>
                  </strong>
                  <small>
                    <strong>Voice Recite-to-Match</strong> (+2 Drops per ayah) ·{" "}
                    <strong>Sequence / Spotter / Cloze</strong> (+1 Drop per pass).
                  </small>
                </div>
              </li>
              <li>
                <Users size={16} color="var(--accent-emerald)" />
                <div>
                  <strong>
                    Khatam Circles{" "}
                    <Link href="/circles" className={stylesMap.inlineActionLink}>
                      Join Juz →
                    </Link>
                  </strong>
                  <small>
                    Complete any Juz slice (+3 Drops · 4 Juz = 1+ full Trees).
                  </small>
                </div>
              </li>
              <li>
                <Droplets size={16} color="var(--accent-gold)" />
                <div>
                  <strong>Sunnah Dhikr &amp; Streak Forest</strong>
                  <small>
                    33× Tasbih (+1 Drop) · Daily Streak (+2 Drops) +{" "}
                    <strong>+1 bonus Streak Tree every 3 streak days</strong>.
                  </small>
                </div>
              </li>
            </ul>
          </div>

          <div className={stylesMap.controlDeck}>
            <div className={stylesMap.sectionHeaderRow}>
              <span className={stylesMap.controlLabel}>
                OASIS LEVEL &amp; TREE ROADMAP (LEVELS 1–5)
              </span>
              <span className={stylesMap.metaTag}>
                {oasis.treesPlanted} Planted · {streakDays}d Streak
              </span>
            </div>
            <div className={stylesMap.oasisLevelList}>
              {forest.tiers.map((tier) => (
                <div
                  key={tier.level}
                  className={`${stylesMap.oasisLevelRow} ${
                    tier.isCurrent
                      ? stylesMap.oasisLevelCurrent
                      : tier.unlocked
                        ? stylesMap.oasisLevelUnlocked
                        : ""
                  }`}
                >
                  <div>
                    <strong>
                      Lv {tier.level} · {tier.biomeTitle}
                    </strong>
                    <small>
                      {tier.minTrees === 0
                        ? "Starter Oasis (0 trees)"
                        : `${tier.minTrees}+ Trees planted or ${tier.minStreakDays}d Streak`}{" "}
                      · {tier.forestRangeLabel}
                    </small>
                  </div>
                  <span className={stylesMap.statusChip}>
                    {tier.isCurrent ? (
                      "Current"
                    ) : tier.unlocked ? (
                      <CheckCircle2 size={14} color="var(--accent-emerald)" />
                    ) : (
                      <Lock size={13} />
                    )}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {posterPreviewUrl ? (
            <div className={stylesMap.controlDeck}>
              <div className={stylesMap.sectionHeaderRow}>
                <span className={stylesMap.controlLabel}>SHAREABLE POSTER PREVIEW (1080×1350)</span>
                <button
                  type="button"
                  onClick={() => setPosterPreviewUrl(null)}
                  className={stylesMap.tinyPill}
                >
                  Close Preview
                </button>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={posterPreviewUrl}
                alt="Jannah Oasis Shareable Milestone Poster"
                className={stylesMap.posterPreviewImg}
              />
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}

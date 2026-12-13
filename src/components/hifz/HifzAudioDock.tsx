"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  SlidersHorizontal,
} from "lucide-react";

import { RECITER_OPTIONS, type ScriptVariant } from "@/lib/hifz-engine";
import { MOTION_DURATION, MOTION_EASE } from "@/lib/motion";

import s from "./HifzStudio.module.css";

export type AudioPlaybackStatus =
  | "idle"
  | "loading"
  | "ready"
  | "playing"
  | "error"
  | "unavailable";

export interface HifzAudioDockProps {
  chapterName: string;
  verseKey: string;
  reciterId: string;
  reciterShortName: string;
  audioStatus: AudioPlaybackStatus;
  audioError: string | null;
  currentTimeSec: number;
  durationSec: number;
  currentLoopCount: number;
  loopTarget: number;
  playbackSpeed: number;
  rangeStart: number;
  rangeEnd: number;
  rangeLoopEnabled: boolean;
  totalVerses: number;
  canPrev: boolean;
  canNext: boolean;
  isQuietCanvas: boolean;
  onTogglePlay: () => void;
  onRetryAudio?: () => void;
  onPrevAyah: () => void;
  onNextAyah: () => void;
  onSeek: (nextSeconds: number) => void;
  onSelectReciter: (id: string) => void;
  onSelectLoopTarget: (count: number) => void;
  onSelectSpeed: (speed: number) => void;
  onChangeRangeStart: (start: number) => void;
  onChangeRangeEnd: (end: number) => void;
  onToggleRangeLoop: () => void;
  showTranslation?: boolean;
  onToggleTranslation?: () => void;
  scriptVariant?: ScriptVariant;
  onSelectScriptVariant?: (variant: ScriptVariant) => void;
  arabicFontRem?: number;
  onChangeArabicFontRem?: (rem: number) => void;
}

const formatAudioTime = (seconds: number): string => {
  if (!Number.isFinite(seconds) || seconds < 0) return "--:--";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${String(secs).padStart(2, "0")}`;
};

export default function HifzAudioDock({
  chapterName,
  verseKey,
  reciterId,
  reciterShortName,
  audioStatus,
  audioError,
  currentTimeSec,
  durationSec,
  currentLoopCount,
  loopTarget,
  playbackSpeed,
  rangeStart,
  rangeEnd,
  rangeLoopEnabled,
  totalVerses,
  canPrev,
  canNext,
  isQuietCanvas,
  onTogglePlay,
  onRetryAudio,
  onPrevAyah,
  onNextAyah,
  onSeek,
  onSelectReciter,
  onSelectLoopTarget,
  onSelectSpeed,
  onChangeRangeStart,
  onChangeRangeEnd,
  onToggleRangeLoop,
  showTranslation,
  onToggleTranslation,
  scriptVariant,
  onSelectScriptVariant,
  arabicFontRem = 2.15,
  onChangeArabicFontRem,
}: HifzAudioDockProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const dockRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!settingsOpen) return;
    const handleOutside = (event: PointerEvent) => {
      if (dockRef.current && !dockRef.current.contains(event.target as Node)) {
        setSettingsOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSettingsOpen(false);
      }
    };
    document.addEventListener("pointerdown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("pointerdown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [settingsOpen]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.style.setProperty(
      "--safh-mobile-dock-extra",
      settingsOpen ? "180px" : "0px",
    );
    return () => {
      document.documentElement.style.setProperty("--safh-mobile-dock-extra", "0px");
    };
  }, [settingsOpen]);

  const isPlaying = audioStatus === "playing";
  const isLoadingAudio = audioStatus === "loading";
  const isUnavailable = audioStatus === "unavailable";
  const hasKnownDuration =
    Number.isFinite(durationSec) && durationSec > 0 && audioStatus !== "loading";
  const safeDuration = hasKnownDuration ? durationSec : 0;
  const safeCurrent = hasKnownDuration
    ? Math.min(safeDuration, Math.max(0, currentTimeSec))
    : 0;

  return (
    <div
      className={`${s.audioDockWrap} ${isQuietCanvas ? s.audioDockWrapQuiet : ""}`}
      role="region"
      aria-label="Quran recitation audio player"
    >
      <div ref={dockRef} className={s.audioDock}>
        <div className={s.audioProgressRow}>
          <span className={s.audioTime}>
            {hasKnownDuration ? formatAudioTime(safeCurrent) : "--:--"}
          </span>
          <input
            aria-label="Seek recitation playback position"
            className={s.audioScrub}
            type="range"
            min={0}
            max={hasKnownDuration ? Math.max(1, Math.round(safeDuration)) : 1}
            value={Math.round(safeCurrent)}
            disabled={!hasKnownDuration || isUnavailable}
            onChange={(e) => onSeek(Number(e.target.value))}
          />
          <span className={s.audioTime}>
            {hasKnownDuration ? formatAudioTime(safeDuration) : "--:--"}
          </span>
          {audioStatus === "error" || audioError ? (
            <span className={`${s.audioStatusChip} ${s.audioStatusError}`}>
              {audioError ?? "Playback failed"}
              {onRetryAudio ? (
                <>
                  {" "}
                  <button
                    type="button"
                    onClick={onRetryAudio}
                    className={s.ghostBtn}
                    style={{ padding: "0 6px", minHeight: 24, fontSize: "0.72rem" }}
                  >
                    <RotateCcw size={11} /> Retry
                  </button>
                </>
              ) : null}
            </span>
          ) : isLoadingAudio ? (
            <span className={s.audioStatusChip}>Loading audio…</span>
          ) : isUnavailable ? (
            <span className={s.audioStatusChip}>Audio unavailable</span>
          ) : audioStatus === "ready" ? (
            <span className={`${s.audioStatusChip} ${s.audioDesktopExtra}`}>Ready</span>
          ) : null}
        </div>

        <div className={s.audioDockMain}>
          <div className={s.audioMeta}>
            <span className={s.audioTitle}>
              {chapterName} · {verseKey}
            </span>
            <span className={s.audioSub}>
              {reciterShortName} · Rep {currentLoopCount}/{loopTarget} · Range {rangeStart}–{rangeEnd}
              {rangeLoopEnabled ? " (Loop)" : ""}
            </span>
          </div>

          <div className={s.audioControls}>
            <button
              type="button"
              className={s.audioIconBtn}
              onClick={onPrevAyah}
              disabled={!canPrev}
              aria-label="Previous ayah"
              title="Previous ayah"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              className={s.audioPlayBtn}
              onClick={onTogglePlay}
              disabled={isUnavailable}
              aria-label={
                isUnavailable
                  ? "Audio unavailable for this ayah"
                  : isLoadingAudio
                    ? "Loading recitation audio"
                    : isPlaying
                      ? "Pause recitation"
                      : "Play recitation"
              }
              title={
                isUnavailable
                  ? "Audio unavailable"
                  : isPlaying
                    ? "Pause (Space)"
                    : "Play (Space)"
              }
            >
              {isPlaying ? <Pause size={17} /> : <Play size={17} />}
            </button>
            <button
              type="button"
              className={s.audioIconBtn}
              onClick={onNextAyah}
              disabled={!canNext}
              aria-label="Next ayah"
              title="Next ayah"
            >
              <ChevronRight size={16} />
            </button>
            <button
              type="button"
              className={`${s.audioIconBtn} ${settingsOpen ? s.secondaryBtnActive : ""}`}
              onClick={() => setSettingsOpen((prev) => !prev)}
              aria-expanded={settingsOpen}
              aria-label="Audio loop and reciter settings"
              title="Audio settings"
            >
              <SlidersHorizontal size={15} />
            </button>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {settingsOpen ? (
            <motion.div
              key="audio-dock-settings"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: MOTION_DURATION.standard, ease: MOTION_EASE.standard }}
              style={{ overflow: "hidden" }}
            >
              <div className={s.audioSettingsDrawer}>
                <div className={s.audioSectionTitle}>Recitation</div>

                <div className={s.audioSettingSplitRow}>
                  <div className={s.audioSettingGroup}>
                    <span className={s.audioSettingLabel}>Reciter</span>
                    <select
                      aria-label="Select Qari reciter"
                      className={`${s.selectCompact} ${s.audioReciterSelect}`}
                      value={reciterId}
                      onChange={(e) => onSelectReciter(e.target.value)}
                    >
                      {RECITER_OPTIONS.map((reciter) => (
                        <option key={reciter.id} value={reciter.id}>
                          {reciter.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className={s.audioSettingGroup}>
                    <span className={s.audioSettingLabel}>Range</span>
                    <div className={s.audioRangeControls}>
                      <input
                        aria-label="Audio range start ayah"
                        className={s.rangeInput}
                        type="number"
                        min={1}
                        max={Math.max(1, totalVerses)}
                        value={rangeStart}
                        onChange={(e) => onChangeRangeStart(Number(e.target.value) || 1)}
                      />
                      <span className={s.audioRangeSep}>to</span>
                      <input
                        aria-label="Audio range end ayah"
                        className={s.rangeInput}
                        type="number"
                        min={1}
                        max={Math.max(1, totalVerses)}
                        value={rangeEnd}
                        onChange={(e) => onChangeRangeEnd(Number(e.target.value) || 1)}
                      />
                      <button
                        type="button"
                        onClick={onToggleRangeLoop}
                        className={`${s.pillBtn} ${s.audioRangeLoopBtn} ${
                          rangeLoopEnabled ? s.pillBtnActive : ""
                        }`}
                        aria-pressed={rangeLoopEnabled}
                      >
                        <Repeat size={12} /> Loop
                      </button>
                    </div>
                  </div>
                </div>

                <div className={s.audioSettingSplitRow}>
                  <div className={s.audioSettingGroup}>
                    <span className={s.audioSettingLabel}>Speed</span>
                    <div className={`${s.pillGroup} ${s.audioSegGrid3}`}>
                      {[0.75, 1.0, 1.25].map((speed) => (
                        <button
                          key={speed}
                          type="button"
                          onClick={() => onSelectSpeed(speed)}
                          className={`${s.pillBtn} ${
                            playbackSpeed === speed ? s.pillBtnActive : ""
                          }`}
                        >
                          {speed}×
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className={s.audioSettingGroup}>
                    <span className={s.audioSettingLabel}>Repeat</span>
                    <div className={`${s.pillGroup} ${s.audioSegGrid4}`}>
                      {[1, 3, 5, 10].map((count) => (
                        <button
                          key={count}
                          type="button"
                          onClick={() => onSelectLoopTarget(count)}
                          className={`${s.pillBtn} ${
                            loopTarget === count ? s.pillBtnActive : ""
                          }`}
                        >
                          {count}×
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {(onToggleTranslation || onSelectScriptVariant || onChangeArabicFontRem) ? (
                  <>
                    <div className={s.audioSectionDivider} />
                    <div className={s.audioSectionTitle}>Reading &amp; Display</div>
                    <div className={s.audioDisplayGrid}>
                      {onToggleTranslation ? (
                        <div className={s.audioSettingGroup}>
                          <span className={s.audioSettingLabel}>Translation</span>
                          <div className={`${s.pillGroup} ${s.audioSegGrid2}`}>
                            <button
                              type="button"
                              onClick={() => {
                                if (showTranslation) onToggleTranslation();
                              }}
                              aria-pressed={!showTranslation}
                              className={`${s.pillBtn} ${!showTranslation ? s.pillBtnActive : ""}`}
                            >
                              Hidden
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (!showTranslation) onToggleTranslation();
                              }}
                              aria-pressed={Boolean(showTranslation)}
                              className={`${s.pillBtn} ${showTranslation ? s.pillBtnActive : ""}`}
                            >
                              Shown
                            </button>
                          </div>
                        </div>
                      ) : null}

                      {onSelectScriptVariant && scriptVariant ? (
                        <div className={s.audioSettingGroup}>
                          <span className={s.audioSettingLabel}>Script</span>
                          <div className={`${s.pillGroup} ${s.audioSegGrid2}`}>
                            <button
                              type="button"
                              onClick={() => onSelectScriptVariant("uthmani")}
                              className={`${s.pillBtn} ${
                                scriptVariant === "uthmani" ? s.pillBtnActive : ""
                              }`}
                            >
                              Uthmani
                            </button>
                            <button
                              type="button"
                              onClick={() => onSelectScriptVariant("indopak")}
                              className={`${s.pillBtn} ${
                                scriptVariant === "indopak" ? s.pillBtnActive : ""
                              }`}
                            >
                              IndoPak
                            </button>
                          </div>
                        </div>
                      ) : null}

                      {onChangeArabicFontRem ? (
                        <div className={s.audioSettingGroup}>
                          <span className={s.audioSettingLabel}>Text</span>
                          <div className={`${s.pillGroup} ${s.audioSegGrid2}`}>
                            <button
                              type="button"
                              aria-label="Decrease Arabic font size"
                              onClick={() =>
                                onChangeArabicFontRem(
                                  Math.max(1.6, Number((arabicFontRem - 0.15).toFixed(2))),
                                )
                              }
                              className={s.pillBtn}
                            >
                              A-
                            </button>
                            <button
                              type="button"
                              aria-label="Increase Arabic font size"
                              onClick={() =>
                                onChangeArabicFontRem(
                                  Math.min(2.8, Number((arabicFontRem + 0.15).toFixed(2))),
                                )
                              }
                              className={s.pillBtn}
                            >
                              A+
                            </button>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  </>
                ) : null}
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
}

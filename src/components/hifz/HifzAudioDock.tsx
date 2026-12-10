"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Repeat,
  SlidersHorizontal,
} from "lucide-react";

import { RECITER_OPTIONS } from "@/lib/hifz-engine";
import { MOTION_DURATION, MOTION_EASE } from "@/lib/motion";

import s from "./HifzStudio.module.css";

export interface HifzAudioDockProps {
  chapterName: string;
  verseKey: string;
  reciterId: string;
  reciterShortName: string;
  isPlaying: boolean;
  isLoadingAudio: boolean;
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
  onPrevAyah: () => void;
  onNextAyah: () => void;
  onSeek: (nextSeconds: number) => void;
  onSelectReciter: (id: string) => void;
  onSelectLoopTarget: (count: number) => void;
  onSelectSpeed: (speed: number) => void;
  onChangeRangeStart: (start: number) => void;
  onChangeRangeEnd: (end: number) => void;
  onToggleRangeLoop: () => void;
}

const formatAudioTime = (seconds: number): string => {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${String(secs).padStart(2, "0")}`;
};

export default function HifzAudioDock({
  chapterName,
  verseKey,
  reciterId,
  reciterShortName,
  isPlaying,
  isLoadingAudio,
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
  onPrevAyah,
  onNextAyah,
  onSeek,
  onSelectReciter,
  onSelectLoopTarget,
  onSelectSpeed,
  onChangeRangeStart,
  onChangeRangeEnd,
  onToggleRangeLoop,
}: HifzAudioDockProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);

  const safeDuration = Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 0;
  const safeCurrent = Math.min(safeDuration || currentTimeSec, Math.max(0, currentTimeSec));

  return (
    <div
      className={`${s.audioDockWrap} ${isQuietCanvas ? s.audioDockWrapQuiet : ""}`}
      role="region"
      aria-label="Quran recitation audio player"
    >
      <div className={s.audioDock}>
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
              aria-label={isPlaying ? "Pause recitation" : "Play recitation"}
              title={isPlaying ? "Pause (Space)" : "Play (Space)"}
            >
              {isPlaying ? <Pause size={18} /> : <Play size={18} />}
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

        <div className={s.audioProgressRow}>
          <span className={s.audioTime}>{formatAudioTime(safeCurrent)}</span>
          <input
            aria-label="Seek recitation playback position"
            className={s.audioScrub}
            type="range"
            min={0}
            max={Math.max(1, Math.round(safeDuration))}
            value={Math.round(safeCurrent)}
            onChange={(e) => onSeek(Number(e.target.value))}
          />
          <span className={s.audioTime}>{formatAudioTime(safeDuration)}</span>
          {audioError ? (
            <span className={`${s.audioStatusChip} ${s.audioStatusError}`}>{audioError}</span>
          ) : isLoadingAudio ? (
            <span className={`${s.audioStatusChip} ${s.audioDesktopExtra}`}>Loading…</span>
          ) : null}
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
                <select
                  aria-label="Select Qari reciter"
                  className={s.selectCompact}
                  value={reciterId}
                  onChange={(e) => onSelectReciter(e.target.value)}
                >
                  {RECITER_OPTIONS.map((reciter) => (
                    <option key={reciter.id} value={reciter.id}>
                      {reciter.name}
                    </option>
                  ))}
                </select>

                <div className={s.pillGroup}>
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

                <div className={s.pillGroup}>
                  {[1, 3, 5, 10].map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => onSelectLoopTarget(count)}
                      className={`${s.pillBtn} ${
                        loopTarget === count ? s.pillBtnActive : ""
                      }`}
                    >
                      {count}× rep
                    </button>
                  ))}
                </div>

                <div className={s.toolbarGroup}>
                  <input
                    aria-label="Audio range start ayah"
                    className={s.numberInput}
                    style={{ width: 58, height: 32 }}
                    type="number"
                    min={1}
                    max={Math.max(1, totalVerses)}
                    value={rangeStart}
                    onChange={(e) => onChangeRangeStart(Math.max(1, Number(e.target.value) || 1))}
                  />
                  <span className={s.audioTime}>–</span>
                  <input
                    aria-label="Audio range end ayah"
                    className={s.numberInput}
                    style={{ width: 58, height: 32 }}
                    type="number"
                    min={1}
                    max={Math.max(1, totalVerses)}
                    value={rangeEnd}
                    onChange={(e) =>
                      onChangeRangeEnd(Math.max(1, Number(e.target.value) || totalVerses || 1))
                    }
                  />
                  <button
                    type="button"
                    onClick={onToggleRangeLoop}
                    className={`${s.secondaryBtn} ${
                      rangeLoopEnabled ? s.secondaryBtnActive : ""
                    }`}
                    style={{ height: 32 }}
                    aria-pressed={rangeLoopEnabled}
                  >
                    <Repeat size={13} />
                    Loop range
                  </button>
                </div>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
}

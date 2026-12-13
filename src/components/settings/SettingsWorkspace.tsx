"use client";

import Link from "next/link";
import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Cloud,
  ExternalLink,
  HardDrive,
  LogIn,
  LogOut,
  MessageSquarePlus,
  Moon,
  RefreshCw,
  Sun,
  Trash2,
  UploadCloud,
} from "lucide-react";

import type { ScriptVariant } from "@/lib/hifz-engine";
import { notifyScriptPrefsChanged } from "@/lib/quran-script";
import {
  LEARNER_PROFILES,
  type DailyDurationPreset,
  type LearnerProfileId,
} from "@/lib/progress/daily-plan";
import type { AccountProfileSummary, BootstrapSyncStatus } from "@/lib/types";
import s from "./Settings.module.css";

export const STUDIO_PREFS_STORAGE_KEY = "safh_studio_prefs_v1";
export const REVISION_PREFS_STORAGE_KEY = "safh_revision_prefs_v1";

interface StudioPrefsState {
  scriptVariant: ScriptVariant;
  showTranslation: boolean;
  showWbwGloss: boolean;
  showMutashabihat: boolean;
  arabicFontRem: number;
  translationFontRem: number;
}

export interface RevisionPrefsState {
  sabqiWindowDays: 3 | 7 | 14;
  manzilMinIntervalDays: 14 | 30 | 60;
}

const DEFAULT_STUDIO_PREFS: StudioPrefsState = {
  scriptVariant: "uthmani",
  showTranslation: true,
  showWbwGloss: true,
  showMutashabihat: true,
  arabicFontRem: 2.15,
  translationFontRem: 1.0,
};

const DEFAULT_REVISION_PREFS: RevisionPrefsState = {
  sabqiWindowDays: 7,
  manzilMinIntervalDays: 14,
};

const DURATION_PRESETS: DailyDurationPreset[] = [5, 15, 30];

interface SettingsWorkspaceProps {
  theme: "dark" | "light";
  onToggleTheme: (target?: "dark" | "light") => void;
  isLoggedIn: boolean;
  accountProfile: AccountProfileSummary | null;
  syncStatus: BootstrapSyncStatus | null;
  profileId: LearnerProfileId;
  budgetMinutes: number;
  onChangeProfile: (next: LearnerProfileId) => void;
  onChangeBudget: (minutes: number) => void;
  dailyPlanOptIn?: boolean;
  onToggleDailyPlanOptIn?: (enabled: boolean) => void;
  localStats: {
    ayahsStudied: number;
    ayahsRetained: number;
    completedTrees: number;
    streakDays: number;
  };
  onRefreshSession: () => void;
  onSyncProgress: () => void;
  onClearLocalData: () => void;
  onSignOut?: () => void;
  onNotice: (message: string, type?: "success" | "error") => void;
}

export default function SettingsWorkspace({
  theme,
  onToggleTheme,
  isLoggedIn,
  accountProfile,
  syncStatus,
  profileId,
  budgetMinutes,
  onChangeProfile,
  onChangeBudget,
  dailyPlanOptIn = false,
  onToggleDailyPlanOptIn,
  localStats,
  onRefreshSession,
  onSyncProgress,
  onClearLocalData,
  onSignOut,
  onNotice,
}: SettingsWorkspaceProps) {
  const [studioPrefs, setStudioPrefs] = useState<StudioPrefsState>(DEFAULT_STUDIO_PREFS);
  const [revisionPrefs, setRevisionPrefs] = useState<RevisionPrefsState>(DEFAULT_REVISION_PREFS);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    try {
      const rawStudio = localStorage.getItem(STUDIO_PREFS_STORAGE_KEY);
      if (rawStudio) {
        const parsed = JSON.parse(rawStudio) as Partial<StudioPrefsState>;
        setStudioPrefs((prev) => ({
          scriptVariant:
            parsed.scriptVariant === "indopak" || parsed.scriptVariant === "uthmani"
              ? parsed.scriptVariant
              : prev.scriptVariant,
          showTranslation:
            typeof parsed.showTranslation === "boolean"
              ? parsed.showTranslation
              : prev.showTranslation,
          showWbwGloss:
            typeof parsed.showWbwGloss === "boolean" ? parsed.showWbwGloss : prev.showWbwGloss,
          showMutashabihat:
            typeof parsed.showMutashabihat === "boolean"
              ? parsed.showMutashabihat
              : prev.showMutashabihat,
          arabicFontRem:
            typeof parsed.arabicFontRem === "number" &&
            parsed.arabicFontRem >= 1.5 &&
            parsed.arabicFontRem <= 3
              ? parsed.arabicFontRem
              : prev.arabicFontRem,
          translationFontRem:
            typeof parsed.translationFontRem === "number" &&
            parsed.translationFontRem >= 0.8 &&
            parsed.translationFontRem <= 1.5
              ? parsed.translationFontRem
              : prev.translationFontRem,
        }));
      }

      const rawRev = localStorage.getItem(REVISION_PREFS_STORAGE_KEY);
      if (rawRev) {
        const parsed = JSON.parse(rawRev) as Partial<RevisionPrefsState>;
        setRevisionPrefs({
          sabqiWindowDays:
            parsed.sabqiWindowDays === 3 ||
            parsed.sabqiWindowDays === 7 ||
            parsed.sabqiWindowDays === 14
              ? parsed.sabqiWindowDays
              : 7,
          manzilMinIntervalDays:
            parsed.manzilMinIntervalDays === 14 ||
            parsed.manzilMinIntervalDays === 30 ||
            parsed.manzilMinIntervalDays === 60
              ? parsed.manzilMinIntervalDays
              : 14,
        });
      }
    } catch {
      // Ignore storage read errors
    }
  }, []);

  const updateStudioPrefs = (patch: Partial<StudioPrefsState>) => {
    setStudioPrefs((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(STUDIO_PREFS_STORAGE_KEY, JSON.stringify(next));
        notifyScriptPrefsChanged();
      } catch {
        // Ignore storage write failures
      }
      return next;
    });
  };

  const updateRevisionPrefs = (patch: Partial<RevisionPrefsState>) => {
    setRevisionPrefs((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(REVISION_PREFS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage write failures
      }
      return next;
    });
    onNotice("Revision preferences updated.", "success");
  };

  const syncedResources: string[] = [];
  if (syncStatus?.resourcesSynced.bookmarks) syncedResources.push("Bookmarks");
  if (syncStatus?.resourcesSynced.collections) syncedResources.push("Collections");
  if (syncStatus?.resourcesSynced.goals) syncedResources.push("Goals");
  if (syncStatus?.resourcesSynced.notes) syncedResources.push("Notes");
  if (syncStatus?.resourcesSynced.preferences) syncedResources.push("Quran.com Preferences");
  if (syncStatus?.resourcesSynced.streak) syncedResources.push("Quran ID Streak");

  return (
    <div className={s.settingsRoot}>
      <header className={s.pageHeader}>
        <span className={s.eyebrow}>Settings</span>
        <h1 className={s.title}>Workspace &amp; Preferences</h1>
        <p className={s.subtitle}>
          Manage your reading script, daily learning goals, revision windows, and how Safh stores
          and syncs your progress.
        </p>
      </header>

      {/* 1. Account */}
      <section className={s.section} aria-labelledby="settings-account">
        <div className={s.sectionHeader}>
          <h2 id="settings-account" className={s.sectionTitle}>
            Account
          </h2>
          <p className={s.sectionCopy}>
            Explore Safh freely as a guest, or connect Quran ID to save Quran Foundation
            library bookmarks, notes, and goals.
          </p>
        </div>

        <div className={s.row}>
          <div className={s.rowText}>
            <span className={s.rowLabel}>
              {isLoggedIn
                ? accountProfile?.displayName || accountProfile?.email || "Quran ID Connected"
                : "Guest Mode"}
            </span>
            <span className={s.rowHint}>
              {isLoggedIn
                ? accountProfile?.email
                  ? `Connected via Quran ID (${accountProfile.email})`
                  : "Connected via Quran ID"
                : "Learning progress is saved locally on this browser until you choose to connect."}
            </span>
          </div>
          <div className={s.controlGroup}>
            {isLoggedIn ? (
              <button type="button" className={s.segBtn} onClick={onRefreshSession}>
                <RefreshCw size={15} />
                <span>Refresh connection</span>
              </button>
            ) : (
              <>
                <a href="/api/auth/start" className={s.primaryBtn}>
                  <LogIn size={15} />
                  <span>Sign in with Quran ID</span>
                </a>
                <Link href="/signin" className={s.segBtn}>
                  <span>Create free account</span>
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      {/* 2. Appearance */}
      <section className={s.section} aria-labelledby="settings-appearance">
        <div className={s.sectionHeader}>
          <h2 id="settings-appearance" className={s.sectionTitle}>
            Appearance
          </h2>
          <p className={s.sectionCopy}>
            Choose a calm reading atmosphere for low-light or daytime study.
          </p>
        </div>
        <div className={s.row}>
          <div className={s.rowText}>
            <span className={s.rowLabel}>Theme</span>
            <span className={s.rowHint}>Saved on this device across all Safh workspaces.</span>
          </div>
          <div className={s.controlGroup} role="group" aria-label="Theme choice">
            <button
              type="button"
              onClick={() => onToggleTheme("dark")}
              className={`${s.segBtn} ${theme === "dark" ? s.segBtnActive : ""}`}
            >
              <Moon size={15} />
              <span>Midnight Sanctuary</span>
            </button>
            <button
              type="button"
              onClick={() => onToggleTheme("light")}
              className={`${s.segBtn} ${theme === "light" ? s.segBtnActive : ""}`}
            >
              <Sun size={15} />
              <span>Parchment Daylight</span>
            </button>
          </div>
        </div>
      </section>

      {/* 3. Quran preferences */}
      <section className={s.section} aria-labelledby="settings-quran">
        <div className={s.sectionHeader}>
          <h2 id="settings-quran" className={s.sectionTitle}>
            Quran Preferences
          </h2>
          <p className={s.sectionCopy}>
            Applies immediately in Hifz Studio and revision views.
          </p>
        </div>

        <div className={s.row}>
          <div className={s.rowText}>
            <span className={s.rowLabel}>Mushaf Script</span>
            <span className={s.rowHint}>Uthmani (Medina) or IndoPak Nastaleeq script.</span>
          </div>
          <div className={s.controlGroup} role="group" aria-label="Mushaf script selection">
            <button
              type="button"
              onClick={() => updateStudioPrefs({ scriptVariant: "uthmani" })}
              className={`${s.segBtn} ${
                studioPrefs.scriptVariant === "uthmani" ? s.segBtnActive : ""
              }`}
            >
              Uthmani
            </button>
            <button
              type="button"
              onClick={() => updateStudioPrefs({ scriptVariant: "indopak" })}
              className={`${s.segBtn} ${
                studioPrefs.scriptVariant === "indopak" ? s.segBtnActive : ""
              }`}
            >
              IndoPak
            </button>
          </div>
        </div>

        <div className={s.row}>
          <div className={s.rowText}>
            <span className={s.rowLabel}>Arabic Text Size</span>
            <span className={s.rowHint}>Comfortable Mushaf line sizing for your screen.</span>
          </div>
          <div className={s.sliderWrap}>
            <input
              type="range"
              min={1.6}
              max={2.9}
              step={0.05}
              aria-label="Arabic script size"
              value={studioPrefs.arabicFontRem}
              onChange={(e) => updateStudioPrefs({ arabicFontRem: Number(e.target.value) })}
              className={s.rangeInput}
            />
            <span className={s.rangeValue}>{studioPrefs.arabicFontRem.toFixed(2)}×</span>
          </div>
        </div>

        <div className={s.row}>
          <div className={s.rowText}>
            <span className={s.rowLabel}>Translation &amp; Study Aids</span>
            <span className={s.rowHint}>Toggle English translation, word glosses, and parallel cues.</span>
          </div>
          <div className={s.controlGroup}>
            <button
              type="button"
              aria-pressed={studioPrefs.showTranslation}
              onClick={() => updateStudioPrefs({ showTranslation: !studioPrefs.showTranslation })}
              className={`${s.segBtn} ${studioPrefs.showTranslation ? s.segBtnActive : ""}`}
            >
              Translation: {studioPrefs.showTranslation ? "On" : "Off"}
            </button>
            <button
              type="button"
              aria-pressed={studioPrefs.showWbwGloss}
              onClick={() => updateStudioPrefs({ showWbwGloss: !studioPrefs.showWbwGloss })}
              className={`${s.segBtn} ${studioPrefs.showWbwGloss ? s.segBtnActive : ""}`}
            >
              Word Meanings: {studioPrefs.showWbwGloss ? "On" : "Off"}
            </button>
            <button
              type="button"
              aria-pressed={studioPrefs.showMutashabihat}
              onClick={() =>
                updateStudioPrefs({ showMutashabihat: !studioPrefs.showMutashabihat })
              }
              className={`${s.segBtn} ${studioPrefs.showMutashabihat ? s.segBtnActive : ""}`}
            >
              Similar Verse Cues: {studioPrefs.showMutashabihat ? "On" : "Off"}
            </button>
          </div>
        </div>
      </section>

      {/* 4. Optional Daily Routine & Focus */}
      <section className={s.section} aria-labelledby="settings-learning">
        <div className={s.sectionHeader}>
          <h2 id="settings-learning" className={s.sectionTitle}>
            Optional Daily Routine
          </h2>
          <p className={s.sectionCopy}>
            Safh works freely without a schedule. Enable this only if you want a structured daily
            task checklist on Today.
          </p>
        </div>

        {onToggleDailyPlanOptIn ? (
          <div className={s.row}>
            <div className={s.rowText}>
              <span className={s.rowLabel}>Show Optional Daily Plan on Today</span>
              <span className={s.rowHint}>
                Displays a structured multi-step checklist on Today without locking free study.
              </span>
            </div>
            <button
              type="button"
              aria-pressed={dailyPlanOptIn}
              onClick={() => onToggleDailyPlanOptIn(!dailyPlanOptIn)}
              className={`${s.segBtn} ${dailyPlanOptIn ? s.segBtnActive : ""}`}
            >
              {dailyPlanOptIn ? "On" : "Off"}
            </button>
          </div>
        ) : null}

        <div className={s.row}>
          <div className={s.rowText}>
            <span className={s.rowLabel}>Optional Routine Focus</span>
            <span className={s.rowHint}>Used only if you enable the optional daily checklist.</span>
          </div>
          <select
            aria-label="Primary learning focus"
            value={profileId}
            onChange={(e) => {
              onChangeProfile(e.target.value as LearnerProfileId);
              onNotice("Daily learning focus updated.", "success");
            }}
            className={s.selectInput}
          >
            {LEARNER_PROFILES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <div className={s.row}>
          <div className={s.rowText}>
            <span className={s.rowLabel}>Daily Study Target</span>
            <span className={s.rowHint}>Suggested duration for your daily path on Today.</span>
          </div>
          <div className={s.controlGroup} role="group" aria-label="Daily study time target">
            {DURATION_PRESETS.map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => {
                  onChangeBudget(mins);
                  onNotice(`Daily target updated to ${mins} minutes.`, "success");
                }}
                className={`${s.segBtn} ${budgetMinutes === mins ? s.segBtnActive : ""}`}
              >
                {mins} min
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Revision preferences */}
      <section className={s.section} aria-labelledby="settings-revision">
        <div className={s.sectionHeader}>
          <h2 id="settings-revision" className={s.sectionTitle}>
            Revision Preferences
          </h2>
          <p className={s.sectionCopy}>
            Configures how Safh separates recent memorisation (Sabqi) from long-term revision
            (Manzil).
          </p>
        </div>

        <div className={s.row}>
          <div className={s.rowText}>
            <span className={s.rowLabel}>Recent Memorisation Window (Sabqi)</span>
            <span className={s.rowHint}>Verses rated within this many days stay in your Sabqi review group.</span>
          </div>
          <div className={s.controlGroup}>
            {([3, 7, 14] as const).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => updateRevisionPrefs({ sabqiWindowDays: days })}
                className={`${s.segBtn} ${
                  revisionPrefs.sabqiWindowDays === days ? s.segBtnActive : ""
                }`}
              >
                Last {days} days
              </button>
            ))}
          </div>
        </div>

        <div className={s.row}>
          <div className={s.rowText}>
            <span className={s.rowLabel}>Long-Term Revision Threshold (Manzil)</span>
            <span className={s.rowHint}>Minimum review interval before verses move into Manzil cycle.</span>
          </div>
          <div className={s.controlGroup}>
            {([14, 30, 60] as const).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => updateRevisionPrefs({ manzilMinIntervalDays: days })}
                className={`${s.segBtn} ${
                  revisionPrefs.manzilMinIntervalDays === days ? s.segBtnActive : ""
                }`}
              >
                {days}+ days
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Sync and storage */}
      <section className={s.section} aria-labelledby="settings-sync">
        <div className={s.sectionHeader}>
          <h2 id="settings-sync" className={s.sectionTitle}>
            Sync &amp; Storage Transparency
          </h2>
          <p className={s.sectionCopy}>
            Clear separation between cloud-synced Quran Foundation library resources and detailed
            learning history saved on this device.
          </p>
        </div>

        <div className={s.syncGrid}>
          <div className={s.syncCard}>
            <span className={`${s.syncBadge} ${isLoggedIn ? s.statusSuccess : s.statusMuted}`}>
              {isLoggedIn ? <CheckCircle2 size={15} /> : <Cloud size={15} />}
              {isLoggedIn ? "Quran ID Connected" : "Quran ID Not Connected"}
            </span>
            <span className={s.rowHint}>
              {isLoggedIn
                ? "Authenticated via Quran Foundation OAuth2."
                : "Optional sign-in enables Quran Foundation bookmarks, notes, and goals."}
            </span>
          </div>

          <div className={s.syncCard}>
            <span
              className={`${s.syncBadge} ${
                syncStatus?.anyResourceSynced ? s.statusSuccess : s.statusMuted
              }`}
            >
              <Cloud size={15} />
              {syncStatus?.anyResourceSynced
                ? `Quran Foundation Synced (${syncStatus.syncedResourceCount})`
                : "Quran Foundation Sync Inactive"}
            </span>
            <span className={s.rowHint}>
              {syncedResources.length > 0
                ? `Verified synced: ${syncedResources.join(", ")}.`
                : "No Quran Foundation resources verified synced in this session."}
            </span>
          </div>

          <div className={s.syncCard}>
            <span className={s.syncBadge}>
              <HardDrive size={15} />
              Learning History (This Device)
            </span>
            <span className={s.rowHint}>
              {localStats.ayahsStudied} ayahs studied · {localStats.ayahsRetained} retained. Saved
              locally in your browser; does not sync across devices yet.
            </span>
          </div>

          <div className={s.syncCard}>
            <span className={s.syncBadge}>
              <HardDrive size={15} />
              Jannah Tree (This Device)
            </span>
            <span className={s.rowHint}>
              {localStats.completedTrees} completed trees · {localStats.streakDays}d streak.
              Stored locally on this device.
            </span>
          </div>
        </div>

        {isLoggedIn ? (
          <div className={s.row}>
            <div className={s.rowText}>
              <span className={s.rowLabel}>Send Session Summary to Quran ID</span>
              <span className={s.rowHint}>
                Logs reading session &amp; daily activity milestone to your Quran Foundation account.
              </span>
            </div>
            <button type="button" onClick={onSyncProgress} className={s.segBtn}>
              <UploadCloud size={15} />
              <span>Sync Activity Now</span>
            </button>
          </div>
        ) : null}
      </section>

      {/* 7. Privacy and data */}
      <section className={s.section} aria-labelledby="settings-privacy">
        <div className={s.sectionHeader}>
          <h2 id="settings-privacy" className={s.sectionTitle}>
            Privacy &amp; Device Data
          </h2>
          <p className={s.sectionCopy}>
            Private Jannah Tree intentions, practice scores, and voice checks never leave your browser.
            Circles only share opt-in group progress you choose to post.
          </p>
        </div>

        <div className={s.row}>
          <div className={s.rowText}>
            <span className={s.rowLabel}>Clear Local Learning Data</span>
            <span className={s.rowHint}>
              Resets device-only verse reviews, practice history, daily plan, and Jannah Tree state. Does
              not alter Quran Foundation cloud bookmarks or notes.
            </span>
          </div>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className={s.dangerBtn}
            >
              <Trash2 size={15} />
              <span>Reset Device Data</span>
            </button>
          ) : (
            <div className={s.controlGroup}>
              <button
                type="button"
                onClick={() => {
                  onClearLocalData();
                  setConfirmReset(false);
                }}
                className={s.dangerBtn}
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className={s.segBtn}
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 8. Feedback and support */}
      <section className={s.section} aria-labelledby="settings-feedback">
        <div className={s.sectionHeader}>
          <h2 id="settings-feedback" className={s.sectionTitle}>
            Feedback &amp; Beta Support
          </h2>
          <p className={s.sectionCopy}>
            Help shape Safh during Early Access without interrupting your study flow.
          </p>
        </div>
        <div className={s.row}>
          <div className={s.rowText}>
            <span className={s.rowLabel}>Share Early Access Feedback</span>
            <span className={s.rowHint}>Report bugs, usability notes, or take the optional usability study.</span>
          </div>
          <div className={s.controlGroup}>
            <Link href="/feedback" className={s.segBtn}>
              <MessageSquarePlus size={15} />
              <span>Share Feedback</span>
            </Link>
            <Link href="/feedback/research" className={s.segBtn}>
              <span>Usability Survey</span>
              <ExternalLink size={14} />
            </Link>
          </div>
        </div>
      </section>

      {/* 9. About Safh */}
      <section className={s.section} aria-labelledby="settings-about">
        <div className={s.sectionHeader}>
          <h2 id="settings-about" className={s.sectionTitle}>
            About Safh
          </h2>
        </div>
        <div className={s.row}>
          <div className={s.rowText}>
            <span className={s.rowLabel}>
              Safh Hifz Studio ·{" "}
              {process.env.NEXT_PUBLIC_SAFH_BUILD_VERSION || "Early Access Beta"}
            </span>
            <span className={s.rowHint}>
              Memorise with intention. Revise with confidence. Powered by Quran Foundation APIs.
            </span>
          </div>
          <Link href="/beta" className={s.segBtn}>
            <span>About Early Access</span>
          </Link>
        </div>
      </section>

      {/* 10. Sign out */}
      {isLoggedIn ? (
        <section className={s.section} aria-labelledby="settings-signout">
          <div className={s.row}>
            <div className={s.rowText}>
              <span className={s.rowLabel}>Sign Out of Quran ID</span>
              <span className={s.rowHint}>
                Ends your server session safely and keeps local device data isolated.
              </span>
            </div>
            {onSignOut ? (
              <button type="button" onClick={onSignOut} className={s.dangerBtn}>
                <LogOut size={15} />
                <span>Sign Out</span>
              </button>
            ) : (
              <a href="/api/auth/logout" className={s.dangerBtn}>
                <LogOut size={15} />
                <span>Sign Out</span>
              </a>
            )}
          </div>
        </section>
      ) : null}
    </div>
  );
}

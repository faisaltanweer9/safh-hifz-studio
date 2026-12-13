"use client";

import Image from "next/image";
import Link from "next/link";
import React from "react";
import {
  Activity,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Cloud,
  CloudDownload,
  Loader2,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trees,
  UserPlus,
} from "lucide-react";

import type {
  AccountBackupPerformance,
  BackupPersistenceMode,
} from "@/lib/account-backup";
import type { AccountProfileSummary, BootstrapSyncStatus } from "@/lib/types";
import s from "./AuthAccess.module.css";

export interface LiveCloudSyncViewState {
  status: "idle" | "restoring" | "syncing" | "synced" | "error" | "unavailable";
  lastSyncedAt: string | null;
  lastRestoredAt: string | null;
  persistenceMode: BackupPersistenceMode | null;
  errorMessage: string | null;
  cloudPerformance: AccountBackupPerformance | null;
}

interface AuthAccessViewProps {
  isLoggedIn: boolean;
  isAuthLoading: boolean;
  accountProfile: AccountProfileSummary | null;
  syncStatus?: BootstrapSyncStatus | null;
  cloudSyncState: LiveCloudSyncViewState;
  livePerformance: AccountBackupPerformance;
  onSyncProgress: () => void;
  onRestoreBackup: () => void;
  onRefreshSession: () => void;
  onSignOut: () => void;
}

function formatSyncTime(iso: string | null): string {
  if (!iso) return "Ready";
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return "Ready";
  try {
    return new Intl.DateTimeFormat(undefined, {
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(parsed));
  } catch {
    return "Just now";
  }
}

export default function AuthAccessView({
  isLoggedIn,
  isAuthLoading,
  accountProfile,
  syncStatus,
  cloudSyncState,
  livePerformance,
  onSyncProgress,
  onRestoreBackup,
  onRefreshSession,
  onSignOut,
}: AuthAccessViewProps) {
  if (isAuthLoading) {
    return (
      <div className={s.authWrap}>
        <section className={s.authCard} aria-live="polite">
          <span className={s.eyebrow}>Quran ID Account</span>
          <h1 className={s.title}>Checking your connection…</h1>
          <p className={s.subtitle}>Verifying your Quran Foundation session and cloud backup.</p>
        </section>
      </div>
    );
  }

  if (isLoggedIn) {
    const isBusy =
      cloudSyncState.status === "syncing" || cloudSyncState.status === "restoring";
    const storageLabel =
      cloudSyncState.persistenceMode === "redis"
        ? "Cloud Backup (Redis)"
        : cloudSyncState.persistenceMode === "local-file"
          ? "Local Server Backup"
          : cloudSyncState.persistenceMode === "unavailable"
            ? "Backup Unavailable"
            : "Real-Time Sync";

    const syncLabel =
      cloudSyncState.status === "restoring"
        ? "Restoring your saved progress and performance…"
        : cloudSyncState.status === "syncing"
          ? "Syncing your latest learning performance…"
          : cloudSyncState.status === "error"
            ? cloudSyncState.errorMessage || "Sync hit a temporary issue. Tap Back Up & Sync Now."
            : cloudSyncState.status === "unavailable"
              ? cloudSyncState.errorMessage || "Persistent Redis backup is not configured on this server."
              : cloudSyncState.lastSyncedAt
                ? `Live backup active · Last synced at ${formatSyncTime(cloudSyncState.lastSyncedAt)}`
                : "Live backup active · Every change backs up automatically";

    const accuracyDisplay =
      livePerformance.practiceAttempts > 0 && livePerformance.practiceAccuracy !== null
        ? `${livePerformance.practiceAccuracy}% (${livePerformance.practiceAttempts} checks)`
        : "Not assessed yet";

    return (
      <div className={s.authWrap}>
        <section className={s.authCard} aria-label="Connected Quran ID account">
          <div className={s.connectedHeaderRow}>
            <div className={s.brandRow}>
              <Image
                unoptimized
                src="/safh-logo.png"
                alt="Safh"
                width={42}
                height={42}
                className={s.brandImg}
              />
              <div>
                <span className={s.connectedPill}>Quran ID Connected</span>
                <h1 className={s.title}>{accountProfile?.displayName || "Signed in cleanly"}</h1>
                {accountProfile?.email ? (
                  <p className={s.subtitle}>{accountProfile.email}</p>
                ) : null}
              </div>
            </div>
            <span className={s.storageBadge}>{storageLabel}</span>
          </div>

          <div
            className={`${s.statusBanner} ${
              cloudSyncState.status === "error" || cloudSyncState.status === "unavailable"
                ? s.statusBannerWarn
                : ""
            }`}
            aria-live="polite"
          >
            {isBusy ? (
              <Loader2 size={16} className={s.spinIcon} />
            ) : (
              <CheckCircle2
                size={16}
                style={{
                  color:
                    cloudSyncState.status === "error" || cloudSyncState.status === "unavailable"
                      ? "var(--status-warning, var(--accent-primary))"
                      : "var(--status-success)",
                  flexShrink: 0,
                }}
              />
            )}
            <span>{syncLabel}</span>
          </div>

          <div className={s.snapshotGrid} aria-label="Synced performance snapshot">
            <div className={s.snapshotTile}>
              <span className={s.snapshotLabel}>Hifz Memory</span>
              <strong className={s.snapshotValue}>
                {livePerformance.ayahsStudied} studied
              </strong>
              <span className={s.snapshotMeta}>
                {livePerformance.ayahsRetained} retained ·{" "}
                {livePerformance.lastStudiedLabel ?? "Ready to resume"}
              </span>
            </div>

            <div className={s.snapshotTile}>
              <span className={s.snapshotLabel}>Practice Performance</span>
              <strong className={s.snapshotValue}>{accuracyDisplay}</strong>
              <span className={s.snapshotMeta}>Memory Lab &amp; Mistake Recovery</span>
            </div>

            <div className={s.snapshotTile}>
              <span className={s.snapshotLabel}>Jannah Tree &amp; Streak</span>
              <strong className={s.snapshotValue}>
                {livePerformance.todayDrops}/10 today
              </strong>
              <span className={s.snapshotMeta}>
                {livePerformance.completedTrees} trees · {livePerformance.streakDays}d streak
              </span>
            </div>

            <div className={s.snapshotTile}>
              <span className={s.snapshotLabel}>Quran.com Library</span>
              <strong className={s.snapshotValue}>
                {syncStatus?.syncedResourceCount ?? 0} synced
              </strong>
              <span className={s.snapshotMeta}>Bookmarks, notes, goals &amp; streak</span>
            </div>
          </div>

          <div className={s.actionRow}>
            <Link href="/hifz" className={s.primaryBtn}>
              <span>Continue Learning</span>
              <ArrowRight size={15} />
            </Link>
            <button
              type="button"
              onClick={onSyncProgress}
              disabled={isBusy}
              className={s.secondaryBtn}
            >
              <Cloud size={15} />
              <span>{cloudSyncState.status === "syncing" ? "Syncing…" : "Back Up & Sync Now"}</span>
            </button>
            <button
              type="button"
              onClick={onRestoreBackup}
              disabled={isBusy}
              className={s.secondaryBtn}
            >
              <CloudDownload size={15} />
              <span>Restore Backup</span>
            </button>
            <button type="button" onClick={onRefreshSession} className={s.secondaryBtn}>
              <RefreshCw size={15} />
              <span>Refresh</span>
            </button>
            <Link href="/settings" className={s.secondaryBtn}>
              <span>Settings</span>
            </Link>
            <button type="button" onClick={onSignOut} className={s.ghostDangerBtn}>
              <LogOut size={15} />
              <span>Sign out</span>
            </button>
          </div>
        </section>
      </div>
    );
  }

  const hasLocalDeviceProgress =
    livePerformance.ayahsStudied > 0 ||
    livePerformance.practiceAttempts > 0 ||
    livePerformance.todayDrops > 0 ||
    livePerformance.completedTrees > 0;

  return (
    <div className={s.authWrap}>
      <section className={s.authHeader}>
        <div className={s.brandRow}>
          <Image
            unoptimized
            src="/safh-logo.png"
            alt="Safh"
            width={44}
            height={44}
            className={s.brandImg}
          />
          <div>
            <span className={s.eyebrow}>Safh Account &amp; Cloud Backup</span>
            <h1 className={s.title}>Sign in or create your free Quran ID</h1>
          </div>
        </div>
        <p className={s.subtitle}>
          Keep every memorised ayah, revision schedule, Memory Lab score, and Jannah Tree safely
          backed up—and restore your complete progress whenever you sign back in on any device.
        </p>
      </section>

      {hasLocalDeviceProgress ? (
        <div className={s.deviceSaveBanner} role="status">
          <Sparkles size={16} className={s.benefitIcon} />
          <span>
            <strong>Progress waiting on this device:</strong> {livePerformance.ayahsStudied}{" "}
            studied ayahs, {livePerformance.practiceAttempts} practice checks,{" "}
            {livePerformance.todayDrops}/10 drops today, and {livePerformance.completedTrees}{" "}
            completed trees. Signing in backs everything up automatically.
          </span>
        </div>
      ) : null}

      <div className={s.cardsGrid}>
        <article className={`${s.authCard} ${s.primaryAuthCard}`}>
          <span className={s.cardEyebrow}>Step In &amp; Restore</span>
          <h2 className={s.cardTitle}>Sign in to your account</h2>
          <p className={s.cardBody}>
            Already have a Quran.com or Quran Foundation account? Sign in with email, Google, or
            Apple—your saved Hifz progress, Jannah Tree, and real-time stats restore automatically.
          </p>
          <a href="/api/auth/start" className={s.primaryBtn}>
            <LogIn size={16} />
            <span>Sign in with Quran ID</span>
          </a>
          <p className={s.cardHint}>
            Encrypted PKCE OAuth2 · Safh never sees or stores your password.
          </p>
        </article>

        <article className={s.authCard}>
          <span className={s.cardEyebrow}>New to Safh?</span>
          <h2 className={s.cardTitle}>Create a free Quran ID</h2>
          <ol className={s.stepList}>
            <li>Tap <strong>Create free Quran ID</strong> below</li>
            <li>Choose <strong>Sign up</strong> on the official Quran Foundation screen</li>
            <li>Return straight back to Safh with automatic backup enabled</li>
          </ol>
          <a href="/api/auth/start" className={s.secondaryPrimaryBtn}>
            <UserPlus size={16} />
            <span>Create free Quran ID</span>
          </a>
        </article>
      </div>

      <section className={s.guestCard} aria-label="Continue as Guest">
        <div className={s.guestCardText}>
          <ShieldCheck
            size={18}
            style={{ color: "var(--status-success)", flexShrink: 0, marginTop: 2 }}
          />
          <div>
            <strong className={s.guestCardTitle}>Just want to start right away?</strong>
            <span className={s.guestCardSubtitle}>
              Explore Hifz, Revision, and Jannah Tree without an account. Everything saves on this
              device and backs up whenever you sign in later.
            </span>
          </div>
        </div>
        <Link href="/today" className={s.guestPrimaryBtn}>
          <span>Continue as Guest</span>
          <ArrowRight size={15} />
        </Link>
      </section>

      <section className={s.benefitsPanel} aria-label="What is backed up and synced in real time">
        <div className={s.benefitsHeader}>
          <span className={s.eyebrow}>Backed up &amp; synced in real time</span>
        </div>
        <div className={s.benefitsGrid}>
          <div className={s.benefitItem}>
            <Sparkles size={16} className={s.benefitIcon} />
            <div>
              <strong>Hifz Memory &amp; Revision Dates</strong>
              <span>All ayah ratings, SM-2 intervals, notes &amp; guided checkpoints</span>
            </div>
          </div>
          <div className={s.benefitItem}>
            <Activity size={16} className={s.benefitIcon} />
            <div>
              <strong>Real-Time Practice Performance</strong>
              <span>Memory Lab accuracy, attempts &amp; mistake recovery queue</span>
            </div>
          </div>
          <div className={s.benefitItem}>
            <Trees size={16} className={s.benefitIcon} />
            <div>
              <strong>Jannah Tree, Forest &amp; Streaks</strong>
              <span>Daily water drops, completed trees, streaks &amp; Dhikr progress</span>
            </div>
          </div>
          <div className={s.benefitItem}>
            <Bookmark size={16} className={s.benefitIcon} />
            <div>
              <strong>Quran.com Library &amp; Circles</strong>
              <span>Bookmarks, collections, study goals &amp; verified Circle identity</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

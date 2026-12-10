"use client";

import { LogIn, LogOut, Moon, RefreshCw, Sun, UploadCloud } from "lucide-react";

import type { AccountPanelState } from "./nav-types";
import shellStyles from "./shell.module.css";

interface AccountMenuProps {
  account: AccountPanelState;
  theme: "dark" | "light";
  onToggleTheme: () => void;
  onSyncProgress: () => void;
  onRefreshSession: () => void;
  onNavigate?: () => void;
}

export default function AccountMenu({
  account,
  theme,
  onToggleTheme,
  onSyncProgress,
  onRefreshSession,
  onNavigate,
}: AccountMenuProps) {
  return (
    <div className={shellStyles.accountBox}>
      <div className={shellStyles.accountHeaderRow}>
        <div className={shellStyles.accountBadgeRow}>
          <span
            className={`${shellStyles.statusIndicator} ${
              account.isLoggedIn ? shellStyles.statusIndicatorConnected : ""
            }`}
            aria-hidden="true"
          />
          <span className={shellStyles.accountTitle}>
            {account.isLoading
              ? "Checking session..."
              : account.isLoggedIn
                ? "Quran ID Connected"
                : "Guest Mode"}
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          className={shellStyles.railIconBtn}
          aria-label={theme === "dark" ? "Switch to Parchment Daylight" : "Switch to Midnight Sanctuary"}
          title={theme === "dark" ? "Switch to Parchment Daylight" : "Switch to Midnight Sanctuary"}
        >
          {theme === "dark" ? <Sun size={16} strokeWidth={1.75} /> : <Moon size={16} strokeWidth={1.75} />}
        </button>
      </div>

      <p className={shellStyles.accountSubtitle}>
        {account.isLoggedIn
          ? account.sessionSummary ?? "Synced with Quran Foundation"
          : "All Hifz, Practice & Circle tools work locally without sign-in."}
      </p>

      {account.showLogin ? (
        <a
          href="/api/auth/start"
          onClick={onNavigate}
          className={shellStyles.accountActionBtn}
        >
          <LogIn size={16} strokeWidth={1.75} />
          <span>Sign in with Quran ID</span>
        </a>
      ) : null}

      {account.showRefresh ? (
        <>
          <button
            type="button"
            onClick={() => {
              onNavigate?.();
              onSyncProgress();
            }}
            className={shellStyles.accountActionBtn}
          >
            <UploadCloud size={16} strokeWidth={1.75} />
            <span>Sync Progress</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onNavigate?.();
              onRefreshSession();
            }}
            className={shellStyles.accountSecondaryBtn}
          >
            <RefreshCw size={15} strokeWidth={1.75} />
            <span>Refresh session</span>
          </button>
        </>
      ) : null}

      {account.showLogout ? (
        <a
          href="/api/auth/logout"
          onClick={onNavigate}
          className={shellStyles.accountSecondaryBtn}
        >
          <LogOut size={15} strokeWidth={1.75} />
          <span>Sign out</span>
        </a>
      ) : null}
    </div>
  );
}

"use client";

import Link from "next/link";
import { LogIn, LogOut, RefreshCw, UploadCloud, User } from "lucide-react";

import type { AccountPanelState } from "./nav-types";
import shellStyles from "./shell.module.css";

interface AccountMenuProps {
  account: AccountPanelState;
  onSyncProgress: () => void;
  onRefreshSession: () => void;
  onSignOut?: () => void;
  onNavigate?: () => void;
}

export default function AccountMenu({
  account,
  onSyncProgress,
  onRefreshSession,
  onSignOut,
  onNavigate,
}: AccountMenuProps) {
  if (account.isLoading) {
    return (
      <div className={shellStyles.accountSection} aria-live="polite">
        <div className={shellStyles.accountStatusRow}>
          <span className={`${shellStyles.statusIndicator} ${shellStyles.statusIndicatorPending}`} aria-hidden="true" />
          <span className={shellStyles.accountMutedLabel}>Connecting account…</span>
        </div>
      </div>
    );
  }

  return (
    <div className={shellStyles.accountSection}>
      <div className={shellStyles.accountStatusRow}>
        <span
          className={`${shellStyles.statusIndicator} ${
            account.isLoggedIn ? shellStyles.statusIndicatorConnected : ""
          }`}
          aria-hidden="true"
        />
        <span className={shellStyles.accountTitle}>
          {account.isLoggedIn ? "Quran ID" : "Guest mode"}
        </span>
      </div>

      {account.isLoggedIn && account.sessionSummary ? (
        <p className={shellStyles.accountSubtitle}>{account.sessionSummary}</p>
      ) : null}

      <div className={shellStyles.accountActionsCompact}>
        {account.isLoggedIn ? (
          <Link
            href="/signin"
            onClick={onNavigate}
            className={shellStyles.accountCompactBtn}
          >
            <User size={14} strokeWidth={1.75} />
            <span>Profile &amp; Sync</span>
          </Link>
        ) : null}

        {account.showLogin ? (
          <Link
            href="/signin"
            onClick={onNavigate}
            className={shellStyles.accountCompactBtn}
          >
            <LogIn size={14} strokeWidth={1.75} />
            <span>Sign in / Create account</span>
          </Link>
        ) : null}

        {account.showRefresh ? (
          <div className={shellStyles.accountInlineRow}>
            <button
              type="button"
              onClick={() => {
                onNavigate?.();
                onSyncProgress();
              }}
              className={shellStyles.accountCompactBtn}
            >
              <UploadCloud size={14} strokeWidth={1.75} />
              <span>Sync</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onNavigate?.();
                onRefreshSession();
              }}
              aria-label="Refresh session"
              title="Refresh session"
              className={shellStyles.accountCompactIconBtn}
            >
              <RefreshCw size={14} strokeWidth={1.75} />
            </button>
            {account.showLogout ? (
              onSignOut ? (
                <button
                  type="button"
                  onClick={() => {
                    onNavigate?.();
                    onSignOut();
                  }}
                  aria-label="Sign out"
                  title="Sign out"
                  className={shellStyles.accountCompactIconBtn}
                >
                  <LogOut size={14} strokeWidth={1.75} />
                </button>
              ) : (
                <a
                  href="/api/auth/logout"
                  onClick={onNavigate}
                  aria-label="Sign out"
                  title="Sign out"
                  className={shellStyles.accountCompactIconBtn}
                >
                  <LogOut size={14} strokeWidth={1.75} />
                </a>
              )
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

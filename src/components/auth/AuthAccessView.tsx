"use client";

import Image from "next/image";
import Link from "next/link";
import React from "react";
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Cloud,
  LogIn,
  LogOut,
  NotebookPen,
  RefreshCw,
  ShieldCheck,
  Target,
  UserPlus,
  Users,
} from "lucide-react";

import type { AccountProfileSummary } from "@/lib/types";
import s from "./AuthAccess.module.css";

interface AuthAccessViewProps {
  isLoggedIn: boolean;
  isAuthLoading: boolean;
  accountProfile: AccountProfileSummary | null;
  onSyncProgress: () => void;
  onRefreshSession: () => void;
}

export default function AuthAccessView({
  isLoggedIn,
  isAuthLoading,
  accountProfile,
  onSyncProgress,
  onRefreshSession,
}: AuthAccessViewProps) {
  if (isAuthLoading) {
    return (
      <div className={s.authWrap}>
        <section className={s.authCard} aria-live="polite">
          <span className={s.eyebrow}>Quran ID Account</span>
          <h1 className={s.title}>Checking your connection…</h1>
          <p className={s.subtitle}>Verifying your Quran Foundation session securely.</p>
        </section>
      </div>
    );
  }

  if (isLoggedIn) {
    return (
      <div className={s.authWrap}>
        <section className={s.authCard} aria-label="Connected Quran ID account">
          <div className={s.brandRow}>
            <Image
              unoptimized
              src="/safh-logo.png"
              alt="Safh"
              width={40}
              height={40}
              className={s.brandImg}
            />
            <div>
              <span className={s.eyebrow}>Quran ID Connected</span>
              <h1 className={s.title}>{accountProfile?.displayName || "Signed in cleanly"}</h1>
              {accountProfile?.email ? (
                <p className={s.subtitle}>{accountProfile.email}</p>
              ) : null}
            </div>
          </div>

          <div className={s.statusBanner}>
            <CheckCircle2 size={16} style={{ color: "var(--status-success)", flexShrink: 0 }} />
            <span>
              Your bookmarks, study notes, and learning goals sync with Quran Foundation.
            </span>
          </div>

          <div className={s.actionRow}>
            <Link href="/hifz" className={s.primaryBtn}>
              <span>Open Hifz Studio</span>
              <ArrowRight size={15} />
            </Link>
            <button type="button" onClick={onSyncProgress} className={s.secondaryBtn}>
              <Cloud size={15} />
              <span>Sync Now</span>
            </button>
            <button type="button" onClick={onRefreshSession} className={s.secondaryBtn}>
              <RefreshCw size={15} />
              <span>Refresh</span>
            </button>
            <Link href="/settings" className={s.secondaryBtn}>
              <span>Settings</span>
            </Link>
            <a href="/api/auth/logout" className={s.ghostDangerBtn}>
              <LogOut size={15} />
              <span>Sign out</span>
            </a>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className={s.authWrap}>
      <section className={s.authHeader}>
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
            <span className={s.eyebrow}>Safh Account Access</span>
            <h1 className={s.title}>Sign in or create your Quran ID</h1>
          </div>
        </div>
        <p className={s.subtitle}>
          Safh uses the official Quran Foundation identity (the same free account across Quran.com
          and QuranReflect) so your library never lives in a silo.
        </p>
      </section>

      <div className={s.cardsGrid}>
        <article className={s.authCard}>
          <span className={s.cardEyebrow}>Returning Learner</span>
          <h2 className={s.cardTitle}>Already have a Quran ID?</h2>
          <p className={s.cardBody}>
            Sign in with your Quran.com / Quran Foundation email, Google, or Apple account and
            return straight back to your memorisation progress.
          </p>
          <a href="/api/auth/start" className={s.primaryBtn}>
            <LogIn size={16} />
            <span>Sign in with Quran ID</span>
          </a>
        </article>

        <article className={s.authCard}>
          <span className={s.cardEyebrow}>New Account</span>
          <h2 className={s.cardTitle}>Create a free Quran ID</h2>
          <p className={s.cardBody}>
            No need to visit Quran.com manually. Continue below and tap{" "}
            <strong>Sign up / Create account</strong> on the official screen—once created, you
            return automatically to Safh.
          </p>
          <a href="/api/auth/start" className={s.secondaryPrimaryBtn}>
            <UserPlus size={16} />
            <span>Create Quran ID &amp; Continue</span>
          </a>
          <p className={s.cardHint}>
            Uses encrypted PKCE OAuth2—Safh never sees or stores your password.
          </p>
        </article>
      </div>

      <section className={s.benefitsPanel} aria-label="What Quran ID unlocks">
        <div className={s.benefitsGrid}>
          <div className={s.benefitItem}>
            <Bookmark size={16} className={s.benefitIcon} />
            <div>
              <strong>Bookmarks &amp; Collections</strong>
              <span>Synced with your Quran.com library</span>
            </div>
          </div>
          <div className={s.benefitItem}>
            <NotebookPen size={16} className={s.benefitIcon} />
            <div>
              <strong>Study Notes</strong>
              <span>Saved across your personal verses</span>
            </div>
          </div>
          <div className={s.benefitItem}>
            <Target size={16} className={s.benefitIcon} />
            <div>
              <strong>Personal Goals</strong>
              <span>Track Quran targets across devices</span>
            </div>
          </div>
          <div className={s.benefitItem}>
            <Users size={16} className={s.benefitIcon} />
            <div>
              <strong>Private Circles &amp; Khatam</strong>
              <span>Verified member name in invited groups</span>
            </div>
          </div>
        </div>

        <div className={s.guestFooter}>
          <div className={s.guestNote}>
            <ShieldCheck size={15} style={{ color: "var(--status-success)", flexShrink: 0 }} />
            <span>
              Prefer to stay offline on this device? Hifz, Revision, Practice, and Jannah Tree all
              work without an account.
            </span>
          </div>
          <Link href="/hifz" className={s.ghostBtn}>
            <span>Continue as Guest</span>
            <ArrowRight size={14} />
          </Link>
        </div>
      </section>
    </div>
  );
}

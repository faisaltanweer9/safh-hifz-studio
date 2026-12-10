"use client";

import React from "react";
import { Cloud, HardDrive } from "lucide-react";

import s from "./Today.module.css";

interface TodayGreetingProps {
  dateLabel: string;
  isLoggedIn: boolean;
  isAuthLoading?: boolean;
}

export default function TodayGreeting({
  dateLabel,
  isLoggedIn,
  isAuthLoading = false,
}: TodayGreetingProps) {
  return (
    <header className={s.editorialHeader}>
      <div>
        <p className={s.dateKicker}>{dateLabel}</p>
        <h1 className={s.greetingTitle}>Assalamu Alaikum.</h1>
        <p className={s.greetingSub}>Make a little time for the Quran today.</p>
      </div>

      <span className={s.syncBadge}>
        {isLoggedIn ? (
          <>
            <Cloud size={14} strokeWidth={1.75} style={{ color: "var(--status-success)" }} />
            <span>Synced with Quran ID</span>
          </>
        ) : isAuthLoading ? (
          <>
            <Cloud size={14} strokeWidth={1.75} style={{ color: "var(--text-muted)" }} />
            <span>Checking Quran ID...</span>
          </>
        ) : (
          <>
            <HardDrive size={14} strokeWidth={1.75} />
            <span>Guest · Saved on this device</span>
          </>
        )}
      </span>
    </header>
  );
}

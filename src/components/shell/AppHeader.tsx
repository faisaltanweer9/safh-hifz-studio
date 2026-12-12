"use client";

import Image from "next/image";
import Link from "next/link";
import React, { forwardRef, useState } from "react";
import { LogIn, Maximize2, Moon, Search, Sun, User } from "lucide-react";

import type { AccountPanelState } from "./nav-types";
import shellStyles from "./shell.module.css";

interface AppHeaderProps {
  currentSectionLabel: string;
  theme: "dark" | "light";
  account: AccountPanelState;
  showFocusAction?: boolean;
  onToggleTheme: () => void;
  onEnterFocusMode: () => void;
  onOpenSearch: (query: string) => void;
}

const AppHeader = forwardRef<HTMLButtonElement, AppHeaderProps>(function AppHeader(
  {
    currentSectionLabel,
    theme,
    account,
    showFocusAction = false,
    onToggleTheme,
    onEnterFocusMode,
    onOpenSearch,
  },
  focusTriggerRef,
) {
  const [headerQuery, setHeaderQuery] = useState("");

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    onOpenSearch(headerQuery.trim());
  };

  return (
    <header className={shellStyles.appHeader}>
      <div className={shellStyles.headerLeft}>
        <Link href="/" className={shellStyles.mobileBrandWrap} aria-label="Safh home">
          <span className={shellStyles.brandMark}>
            <Image
              unoptimized
              src="/safh-logo.png"
              alt="Safh"
              width={26}
              height={26}
              className={shellStyles.brandMarkImg}
            />
          </span>
        </Link>

        <div className={shellStyles.headerBreadcrumb}>
          <span className={shellStyles.headerBrandCrumb}>Safh</span>
          <span className={shellStyles.headerCrumbSep} aria-hidden="true">
            /
          </span>
          <h1 className={shellStyles.headerCurrentCrumb} style={{ margin: 0 }}>
            {currentSectionLabel}
          </h1>
          <Link href="/beta" className={shellStyles.earlyAccessPill} title="Safh Early Access Beta">
            Early Access
          </Link>
        </div>
      </div>

      <div className={shellStyles.headerRight}>
        <form className={shellStyles.headerSearchForm} onSubmit={handleSubmit} role="search">
          <Search size={15} strokeWidth={1.65} className={shellStyles.sidebarSearchIcon} />
          <input
            type="search"
            value={headerQuery}
            onChange={(e) => setHeaderQuery(e.target.value)}
            placeholder="Search Qur'an..."
            aria-label="Search ayahs or surahs"
            className={shellStyles.headerSearchInput}
          />
        </form>

        <Link
          href="/search"
          aria-label="Search the Qur'an"
          className={`${shellStyles.headerIconBtn} ${shellStyles.mobileSearchIconLink}`}
        >
          <Search size={17} strokeWidth={1.75} />
        </Link>

        {showFocusAction ? (
          <button
            ref={focusTriggerRef}
            type="button"
            onClick={onEnterFocusMode}
            aria-label="Enter focus mode"
            title="Enter Quiet Canvas focus mode"
            className={shellStyles.headerBtn}
          >
            <Maximize2 size={15} strokeWidth={1.75} />
            <span className={shellStyles.desktopFocusText}>Focus</span>
          </button>
        ) : null}

        {!account.isLoading ? (
          account.isLoggedIn ? (
            <Link
              href="/signin"
              aria-label="Quran ID account"
              title="Connected via Quran ID"
              className={shellStyles.headerBtn}
            >
              <span
                className={`${shellStyles.statusIndicator} ${shellStyles.statusIndicatorConnected}`}
                aria-hidden="true"
              />
              <User size={14} strokeWidth={1.75} className={shellStyles.mobileAccountIcon} />
              <span className={shellStyles.headerAccountText}>Account</span>
            </Link>
          ) : (
            <Link
              href="/signin"
              aria-label="Sign in or create Quran ID account"
              className={`${shellStyles.headerBtn} ${shellStyles.headerSignInBtn}`}
            >
              <LogIn size={14} strokeWidth={1.85} />
              <span>Sign in</span>
            </Link>
          )
        ) : null}

        <button
          type="button"
          onClick={onToggleTheme}
          className={shellStyles.headerIconBtn}
          aria-label={theme === "dark" ? "Switch to Parchment Daylight" : "Switch to Midnight Sanctuary"}
          title={theme === "dark" ? "Parchment Daylight" : "Midnight Sanctuary"}
        >
          {theme === "dark" ? <Sun size={16} strokeWidth={1.75} /> : <Moon size={16} strokeWidth={1.75} />}
        </button>
      </div>
    </header>
  );
});

export default AppHeader;

"use client";

import Image from "next/image";
import Link from "next/link";
import React, { forwardRef, useState } from "react";
import { Maximize2, Menu, Moon, Search, Sun, User } from "lucide-react";

import type { AccountPanelState } from "./nav-types";
import shellStyles from "./shell.module.css";

interface AppHeaderProps {
  currentSectionLabel: string;
  account: AccountPanelState;
  theme: "dark" | "light";
  onToggleTheme: () => void;
  onEnterFocusMode: () => void;
  onOpenDrawer: () => void;
  onOpenSearch: (query: string) => void;
  menuTriggerRef: React.RefObject<HTMLButtonElement | null>;
}

const AppHeader = forwardRef<HTMLButtonElement, AppHeaderProps>(function AppHeader(
  {
    currentSectionLabel,
    account,
    theme,
    onToggleTheme,
    onEnterFocusMode,
    onOpenDrawer,
    onOpenSearch,
    menuTriggerRef,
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
        <button
          ref={menuTriggerRef}
          type="button"
          onClick={onOpenDrawer}
          aria-label="Open navigation and account menu"
          className={`${shellStyles.headerIconBtn} ${shellStyles.mobileMenuTrigger}`}
        >
          <Menu size={20} strokeWidth={1.75} />
        </button>

        <Link href="/" className={shellStyles.mobileBrandWrap} aria-label="Safh home">
          <span className={shellStyles.brandMark}>
            <Image
              unoptimized
              src="/safh-logo.png"
              alt="Safh"
              width={28}
              height={28}
              className={shellStyles.brandMarkImg}
            />
          </span>
        </Link>

        <div className={shellStyles.headerBreadcrumb}>
          <span className={shellStyles.headerBrandCrumb}>Safh</span>
          <span className={shellStyles.headerCrumbSep} aria-hidden="true">
            /
          </span>
          <h1 className={shellStyles.headerCurrentCrumb} style={{ fontSize: "0.875rem", margin: 0 }}>
            {currentSectionLabel}
          </h1>
        </div>
      </div>

      <div className={shellStyles.headerRight}>
        <form className={shellStyles.headerSearchForm} onSubmit={handleSubmit} role="search">
          <Search size={16} strokeWidth={1.65} className={shellStyles.sidebarSearchIcon} />
          <input
            type="search"
            value={headerQuery}
            onChange={(e) => setHeaderQuery(e.target.value)}
            placeholder="Search ayahs or surahs..."
            aria-label="Quick Quran search"
            className={shellStyles.headerSearchInput}
          />
        </form>

        <Link
          href="/search"
          aria-label="Search the Qur'an"
          className={`${shellStyles.headerIconBtn} ${shellStyles.mobileSearchIconLink}`}
        >
          <Search size={18} strokeWidth={1.75} />
        </Link>

        <button
          ref={focusTriggerRef}
          type="button"
          onClick={onEnterFocusMode}
          aria-label="Enter focus mode"
          title="Enter immersive focus mode"
          className={shellStyles.headerBtn}
        >
          <Maximize2 size={16} strokeWidth={1.75} />
          <span className={shellStyles.desktopFocusText}>Focus</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          className={shellStyles.headerIconBtn}
          aria-label={theme === "dark" ? "Switch to Parchment Daylight" : "Switch to Midnight Sanctuary"}
          title={theme === "dark" ? "Parchment Daylight" : "Midnight Sanctuary"}
        >
          {theme === "dark" ? <Sun size={16} strokeWidth={1.75} /> : <Moon size={16} strokeWidth={1.75} />}
        </button>

        <button
          type="button"
          onClick={onOpenDrawer}
          aria-label={account.isLoggedIn ? "Quran ID Connected" : "Account & Tools"}
          className={`${shellStyles.headerBtn} ${shellStyles.desktopAccountPill}`}
        >
          <span
            className={`${shellStyles.statusIndicator} ${
              account.isLoggedIn ? shellStyles.statusIndicatorConnected : ""
            }`}
            aria-hidden="true"
          />
          <User size={15} strokeWidth={1.75} />
          <span>{account.isLoggedIn ? "Quran ID" : "Guest"}</span>
        </button>
      </div>
    </header>
  );
});

export default AppHeader;

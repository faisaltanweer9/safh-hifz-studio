"use client";

import Image from "next/image";
import Link from "next/link";
import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  Award,
  BarChart3,
  BookOpen,
  Bookmark,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Sparkles,
  Target,
  Trees,
  User,
  Users,
} from "lucide-react";

import { MOTION_DURATION, MOTION_EASE } from "@/lib/motion";
import type { StarterRoute } from "@/lib/page-model";
import AccountMenu from "./AccountMenu";
import {
  PRIMARY_WORKSPACE_NAV,
  SUPPORTING_TOOLS_NAV,
  type AccountPanelState,
  type PrimaryWorkspaceKey,
  type SupportingToolKey,
} from "./nav-types";
import shellStyles from "./shell.module.css";

interface DesktopSidebarProps {
  route: StarterRoute;
  oasisTab: "sanctuary" | "analytics";
  collapsed: boolean;
  onToggleCollapse: () => void;
  onOpenProgress: () => void;
  onOpenSearch: (query: string) => void;
  onOpenAccountMenu: () => void;
  account: AccountPanelState;
  theme: "dark" | "light";
  onToggleTheme: () => void;
  onSyncProgress: () => void;
  onRefreshSession: () => void;
}

export function renderPrimaryIcon(key: PrimaryWorkspaceKey) {
  switch (key) {
    case "home":
      return <Sparkles size={20} strokeWidth={1.65} />;
    case "exam":
      return <Award size={20} strokeWidth={1.65} />;
    case "oasis":
      return <Trees size={20} strokeWidth={1.65} />;
    case "circles":
      return <Users size={20} strokeWidth={1.65} />;
  }
}

export function renderSupportingIcon(key: SupportingToolKey) {
  switch (key) {
    case "library":
      return <Bookmark size={16} strokeWidth={1.65} />;
    case "progress":
      return <BarChart3 size={16} strokeWidth={1.65} />;
    case "goals":
      return <Target size={16} strokeWidth={1.65} />;
    case "reflect":
      return <BookOpen size={16} strokeWidth={1.65} />;
    case "search":
      return <Search size={16} strokeWidth={1.65} />;
    case "settings":
      return <Settings size={16} strokeWidth={1.65} />;
  }
}

export default function DesktopSidebar({
  route,
  oasisTab,
  collapsed,
  onToggleCollapse,
  onOpenProgress,
  onOpenSearch,
  onOpenAccountMenu,
  account,
  theme,
  onToggleTheme,
  onSyncProgress,
  onRefreshSession,
}: DesktopSidebarProps) {
  const [quickQuery, setQuickQuery] = useState("");

  const handleSearchSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    onOpenSearch(quickQuery.trim());
  };

  return (
    <motion.aside
      aria-label="Safh primary navigation"
      className={shellStyles.sidebarRail}
      initial={false}
      animate={{ width: collapsed ? 64 : 232 }}
      transition={{ duration: MOTION_DURATION.layout, ease: MOTION_EASE.standard }}
    >
      <div
        className={`${shellStyles.sidebarBrandRow} ${
          collapsed ? shellStyles.sidebarBrandRowCollapsed : ""
        }`}
      >
        <Link href="/" className={shellStyles.sidebarBrandLink} aria-label="Safh home">
          <span className={shellStyles.brandMark}>
            <Image
              unoptimized
              src="/safh-logo.png"
              alt="Safh"
              width={28}
              height={28}
              priority
              className={shellStyles.brandMarkImg}
            />
          </span>
          {!collapsed ? (
            <span className={shellStyles.wordmarkText}>
              <span className={shellStyles.wordmarkPrimary}>Safh</span>
              <span className={shellStyles.wordmarkSub}>Hifz Studio</span>
            </span>
          ) : null}
        </Link>

        <button
          type="button"
          onClick={onToggleCollapse}
          aria-expanded={!collapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className={`${shellStyles.railIconBtn} ${shellStyles.desktopOnlyCollapse}`}
        >
          {collapsed ? (
            <PanelLeftOpen size={16} strokeWidth={1.75} />
          ) : (
            <PanelLeftClose size={16} strokeWidth={1.75} />
          )}
        </button>
      </div>

      {!collapsed ? (
        <form className={shellStyles.sidebarSearchForm} onSubmit={handleSearchSubmit} role="search">
          <Search size={16} strokeWidth={1.65} className={shellStyles.sidebarSearchIcon} />
          <input
            type="search"
            value={quickQuery}
            onChange={(e) => setQuickQuery(e.target.value)}
            placeholder="Search Qur'an..."
            aria-label="Search the Qur'an"
            className={shellStyles.sidebarSearchInput}
          />
        </form>
      ) : (
        <Link
          href="/search"
          aria-label="Search Qur'an"
          data-tooltip="Search"
          title="Search"
          className={`${shellStyles.railItem} ${shellStyles.railItemCompact} ${
            route === "search" ? shellStyles.railItemActive : ""
          }`}
        >
          <span className={shellStyles.railItemIcon}>
            <Search size={18} strokeWidth={1.75} />
          </span>
        </Link>
      )}

      <div>
        {!collapsed ? <p className={shellStyles.navGroupLabel}>Workspace</p> : null}
        <nav className={shellStyles.navList} aria-label="Workspace sections">
          {PRIMARY_WORKSPACE_NAV.map((item) => {
            const isCurrent =
              item.key === "oasis"
                ? route === "oasis" && oasisTab !== "analytics"
                : route === item.key;

            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={isCurrent ? "page" : undefined}
                aria-label={item.label}
                data-tooltip={item.label}
                title={item.label}
                className={`${shellStyles.railItem} ${collapsed ? shellStyles.railItemCompact : ""} ${
                  isCurrent ? shellStyles.railItemActive : ""
                }`}
              >
                <span className={shellStyles.railItemIcon}>{renderPrimaryIcon(item.key)}</span>
                {!collapsed ? <span className={shellStyles.railItemLabel}>{item.label}</span> : null}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className={shellStyles.sidebarDivider} role="separator" />

      <div>
        {!collapsed ? <p className={shellStyles.navGroupLabel}>Personal</p> : null}
        <nav className={shellStyles.navList} aria-label="Supporting tools">
          {SUPPORTING_TOOLS_NAV.map((item) => {
            const isCurrent =
              item.key === "progress"
                ? route === "oasis" && oasisTab === "analytics"
                : route === item.routeKey && item.key !== "search"
                  ? true
                  : item.key === "search" && route === "search";

            const labelWithAuth =
              item.requiresLogin && !account.isLoggedIn ? `${item.label} (Quran ID)` : item.label;

            return (
              <Link
                key={item.key}
                href={item.href}
                onClick={item.key === "progress" ? onOpenProgress : undefined}
                aria-current={isCurrent ? "page" : undefined}
                aria-label={labelWithAuth}
                data-tooltip={item.label}
                title={item.label}
                className={`${shellStyles.railItem} ${collapsed ? shellStyles.railItemCompact : ""} ${
                  isCurrent ? shellStyles.railItemActive : ""
                }`}
              >
                <span className={shellStyles.railItemIcon}>{renderSupportingIcon(item.key)}</span>
                {!collapsed ? <span className={shellStyles.railItemLabel}>{item.label}</span> : null}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className={shellStyles.sidebarFooterAccount}>
        {!collapsed ? (
          <div className={shellStyles.accountFullWrapper}>
            <AccountMenu
              account={account}
              theme={theme}
              onToggleTheme={onToggleTheme}
              onSyncProgress={onSyncProgress}
              onRefreshSession={onRefreshSession}
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenAccountMenu}
            aria-label={account.isLoggedIn ? "Quran ID account (Connected)" : "Account & Theme menu"}
            data-tooltip={account.isLoggedIn ? "Quran ID" : "Account"}
            title={account.isLoggedIn ? "Quran ID Account" : "Account & Theme"}
            className={`${shellStyles.railItem} ${shellStyles.railItemCompact}`}
          >
            <span className={shellStyles.railItemIcon}>
              <User size={18} strokeWidth={1.75} />
            </span>
          </button>
        )}

        {!collapsed ? (
          <button
            type="button"
            onClick={onOpenAccountMenu}
            aria-label="Open account and tools drawer"
            data-tooltip="Quran ID"
            className={`${shellStyles.railItem} ${shellStyles.railItemCompact} ${shellStyles.tabletAccountTrigger}`}
          >
            <span className={shellStyles.railItemIcon}>
              <User size={18} strokeWidth={1.75} />
            </span>
          </button>
        ) : null}
      </div>
    </motion.aside>
  );
}

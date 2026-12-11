"use client";

import Image from "next/image";
import Link from "next/link";
import React from "react";
import { motion } from "framer-motion";
import {
  Award,
  BarChart3,
  BookOpen,
  Bookmark,
  Menu,
  MessageSquarePlus,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Settings,
  Sparkles,
  Sun,
  Target,
  Trees,
  User,
  Users,
} from "lucide-react";

import { MOTION_DURATION, MOTION_EASE } from "@/lib/motion";
import type { StarterRoute } from "@/lib/page-model";
import AccountMenu from "./AccountMenu";
import {
  BETA_FEEDBACK_NAV_ITEM,
  DESKTOP_NAV_SECTIONS,
  DESKTOP_TODAY_ITEM,
  isNavItemActive,
  type AccountPanelState,
  type NavItemKey,
} from "./nav-types";
import shellStyles from "./shell.module.css";

interface DesktopSidebarProps {
  route: StarterRoute;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onOpenAccountMenu: () => void;
  tabletTriggerRef?: React.RefObject<HTMLButtonElement | null>;
  account: AccountPanelState;
  onSyncProgress: () => void;
  onRefreshSession: () => void;
}

export function renderNavIcon(key: NavItemKey, size = 18) {
  switch (key) {
    case "today":
      return <Sun size={size} strokeWidth={1.65} />;
    case "hifz":
      return <Sparkles size={size} strokeWidth={1.65} />;
    case "revision":
      return <RotateCcw size={size} strokeWidth={1.65} />;
    case "exam":
      return <Award size={size} strokeWidth={1.65} />;
    case "oasis":
      return <Trees size={size} strokeWidth={1.65} />;
    case "circles":
      return <Users size={size} strokeWidth={1.65} />;
    case "progress":
      return <BarChart3 size={size} strokeWidth={1.65} />;
    case "library":
      return <Bookmark size={size} strokeWidth={1.65} />;
    case "goals":
      return <Target size={size} strokeWidth={1.65} />;
    case "reflect":
      return <BookOpen size={size} strokeWidth={1.65} />;
    case "settings":
      return <Settings size={size} strokeWidth={1.65} />;
    case "feedback":
      return <MessageSquarePlus size={size} strokeWidth={1.65} />;
    case "more":
      return <Menu size={size} strokeWidth={1.65} />;
  }
}

export default function DesktopSidebar({
  route,
  collapsed,
  onToggleCollapse,
  onOpenAccountMenu,
  tabletTriggerRef,
  account,
  onSyncProgress,
  onRefreshSession,
}: DesktopSidebarProps) {
  const isTodayActive = isNavItemActive(DESKTOP_TODAY_ITEM, route);
  const isFeedbackActive = isNavItemActive(BETA_FEEDBACK_NAV_ITEM, route);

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
              width={26}
              height={26}
              priority
              className={shellStyles.brandMarkImg}
            />
          </span>
          {!collapsed ? (
            <span className={shellStyles.wordmarkText}>
              <span className={shellStyles.wordmarkPrimary}>Safh</span>
              <span className={shellStyles.wordmarkSub}>Quran Memorisation</span>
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

      {/* Primary Entry: Today */}
      <nav className={shellStyles.navList} aria-label="Daily overview">
        <Link
          href={DESKTOP_TODAY_ITEM.href}
          aria-current={isTodayActive ? "page" : undefined}
          aria-label={DESKTOP_TODAY_ITEM.label}
          data-tooltip={DESKTOP_TODAY_ITEM.label}
          title={DESKTOP_TODAY_ITEM.label}
          className={`${shellStyles.railItem} ${collapsed ? shellStyles.railItemCompact : ""} ${
            isTodayActive ? shellStyles.railItemActive : ""
          }`}
        >
          <span className={shellStyles.railItemIcon}>{renderNavIcon("today", 18)}</span>
          {!collapsed ? (
            <span className={shellStyles.railItemLabel}>{DESKTOP_TODAY_ITEM.label}</span>
          ) : null}
        </Link>
      </nav>

      {/* Grouped Workspace Sections: Learning, Growth, Personal */}
      {DESKTOP_NAV_SECTIONS.map((section) => (
        <div key={section.id} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          {!collapsed ? (
            <p className={shellStyles.navGroupLabel} style={{ marginTop: 4 }}>
              {section.label}
            </p>
          ) : (
            <div className={shellStyles.sidebarDivider} role="separator" />
          )}

          <nav className={shellStyles.navList} aria-label={section.label}>
            {section.items.map((item) => {
              const isCurrent = isNavItemActive(item, route);
              const labelWithAuth =
                item.requiresLogin && !account.isLoggedIn ? `${item.label} (Quran ID)` : item.label;

              return (
                <Link
                  key={item.key}
                  href={item.href}
                  aria-current={isCurrent ? "page" : undefined}
                  aria-label={labelWithAuth}
                  data-tooltip={labelWithAuth}
                  title={labelWithAuth}
                  className={`${shellStyles.railItem} ${collapsed ? shellStyles.railItemCompact : ""} ${
                    section.id === "personal" ? shellStyles.railItemSubtle : ""
                  } ${isCurrent ? shellStyles.railItemActive : ""}`}
                >
                  <span className={shellStyles.railItemIcon}>
                    {renderNavIcon(item.key, section.id === "personal" ? 16 : 18)}
                  </span>
                  {!collapsed ? <span className={shellStyles.railItemLabel}>{item.label}</span> : null}
                </Link>
              );
            })}
          </nav>
        </div>
      ))}

      {/* Tablet collapsed trigger for full navigation drawer */}
      <button
        ref={tabletTriggerRef}
        type="button"
        onClick={onOpenAccountMenu}
        aria-label="Open full navigation menu"
        data-tooltip="More & Account"
        title="More & Account"
        className={`${shellStyles.railItem} ${shellStyles.railItemCompact} ${
          !collapsed ? shellStyles.tabletOnlyToolsBtn : ""
        }`}
      >
        <span className={shellStyles.railItemIcon}>
          <MoreHorizontal size={18} strokeWidth={1.75} />
        </span>
      </button>

      <div className={shellStyles.sidebarFooterAccount}>
        <nav className={shellStyles.navList} aria-label="Beta feedback" style={{ marginBottom: 8 }}>
          <Link
            href={BETA_FEEDBACK_NAV_ITEM.href}
            aria-current={isFeedbackActive ? "page" : undefined}
            aria-label={BETA_FEEDBACK_NAV_ITEM.label}
            data-tooltip={BETA_FEEDBACK_NAV_ITEM.label}
            title={BETA_FEEDBACK_NAV_ITEM.label}
            className={`${shellStyles.railItem} ${collapsed ? shellStyles.railItemCompact : ""} ${
              shellStyles.railItemSubtle
            } ${isFeedbackActive ? shellStyles.railItemActive : ""}`}
          >
            <span className={shellStyles.railItemIcon}>{renderNavIcon("feedback", 16)}</span>
            {!collapsed ? (
              <span className={shellStyles.railItemLabel}>{BETA_FEEDBACK_NAV_ITEM.label}</span>
            ) : null}
          </Link>
        </nav>

        {!collapsed ? (
          <div className={shellStyles.accountFullWrapper}>
            <AccountMenu
              account={account}
              onSyncProgress={onSyncProgress}
              onRefreshSession={onRefreshSession}
            />
          </div>
        ) : null}

        <button
          type="button"
          onClick={onOpenAccountMenu}
          aria-label={account.isLoggedIn ? "Quran ID account" : "Account & Tools"}
          data-tooltip={account.isLoggedIn ? "Quran ID" : "Account"}
          title={account.isLoggedIn ? "Quran ID" : "Account"}
          className={`${shellStyles.railItem} ${shellStyles.railItemCompact} ${
            !collapsed ? shellStyles.tabletAccountTrigger : ""
          }`}
        >
          <span className={shellStyles.railItemIcon}>
            <User size={18} strokeWidth={1.75} />
          </span>
        </button>
      </div>
    </motion.aside>
  );
}

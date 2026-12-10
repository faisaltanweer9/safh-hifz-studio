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
  ChevronDown,
  MessageSquarePlus,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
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
  onOpenAccountMenu: () => void;
  account: AccountPanelState;
  onSyncProgress: () => void;
  onRefreshSession: () => void;
}

export function renderPrimaryIcon(key: PrimaryWorkspaceKey) {
  switch (key) {
    case "today":
      return <Sun size={19} strokeWidth={1.65} />;
    case "home":
      return <Sparkles size={19} strokeWidth={1.65} />;
    case "exam":
      return <Award size={19} strokeWidth={1.65} />;
    case "oasis":
      return <Trees size={19} strokeWidth={1.65} />;
    case "circles":
      return <Users size={19} strokeWidth={1.65} />;
  }
}

export function renderSupportingIcon(key: SupportingToolKey) {
  switch (key) {
    case "library":
      return <Bookmark size={15} strokeWidth={1.65} />;
    case "progress":
      return <BarChart3 size={15} strokeWidth={1.65} />;
    case "feedback":
      return <MessageSquarePlus size={15} strokeWidth={1.65} />;
    case "goals":
      return <Target size={15} strokeWidth={1.65} />;
    case "reflect":
      return <BookOpen size={15} strokeWidth={1.65} />;
    case "settings":
      return <Settings size={15} strokeWidth={1.65} />;
  }
}

export default function DesktopSidebar({
  route,
  oasisTab,
  collapsed,
  onToggleCollapse,
  onOpenProgress,
  onOpenAccountMenu,
  account,
  onSyncProgress,
  onRefreshSession,
}: DesktopSidebarProps) {
  const isSupportingActive = SUPPORTING_TOOLS_NAV.some((item) =>
    item.key === "progress" ? route === "oasis" && oasisTab === "analytics" : route === item.routeKey,
  );
  const [toolsExpanded, setToolsExpanded] = useState(isSupportingActive);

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

      <div className={shellStyles.sidebarDivider} role="separator" />

      {/* Consolidated Personal Tools (compact menu on desktop, drawer trigger on tablet/collapsed) */}
      <div>
        {!collapsed ? (
          <>
            <button
              type="button"
              onClick={() => setToolsExpanded((prev) => !prev)}
              aria-expanded={toolsExpanded}
              className={shellStyles.toolsDisclosureBtn}
            >
              <span>Personal Tools</span>
              <ChevronDown
                size={14}
                strokeWidth={1.75}
                className={`${shellStyles.disclosureChevron} ${
                  toolsExpanded ? shellStyles.disclosureChevronOpen : ""
                }`}
              />
            </button>

            {toolsExpanded ? (
              <nav className={shellStyles.navList} aria-label="Supporting tools">
                {SUPPORTING_TOOLS_NAV.map((item) => {
                  const isCurrent =
                    item.key === "progress"
                      ? route === "progress" || (route === "oasis" && oasisTab === "analytics")
                      : route === item.routeKey;

                  const labelWithAuth =
                    item.requiresLogin && !account.isLoggedIn ? `${item.label} (Quran ID)` : item.label;

                  return (
                    <Link
                      key={item.key}
                      href={item.href}
                      onClick={item.key === "progress" ? onOpenProgress : undefined}
                      aria-current={isCurrent ? "page" : undefined}
                      aria-label={labelWithAuth}
                      className={`${shellStyles.railItem} ${shellStyles.railItemSubtle} ${
                        isCurrent ? shellStyles.railItemActive : ""
                      }`}
                    >
                      <span className={shellStyles.railItemIcon}>{renderSupportingIcon(item.key)}</span>
                      <span className={shellStyles.railItemLabel}>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            ) : null}
          </>
        ) : null}

        <button
          type="button"
          onClick={onOpenAccountMenu}
          aria-label="Open personal tools menu"
          data-tooltip="Personal Tools"
          title="Personal Tools"
          className={`${shellStyles.railItem} ${shellStyles.railItemCompact} ${
            !collapsed ? shellStyles.tabletOnlyToolsBtn : ""
          }`}
        >
          <span className={shellStyles.railItemIcon}>
            <MoreHorizontal size={18} strokeWidth={1.75} />
          </span>
        </button>
      </div>

      <div className={shellStyles.sidebarFooterAccount}>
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

"use client";

import Image from "next/image";
import Link from "next/link";
import React, { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";

import { MOTION_DURATION, MOTION_EASE } from "@/lib/motion";
import type { StarterRoute } from "@/lib/page-model";
import AccountMenu from "./AccountMenu";
import { renderPrimaryIcon, renderSupportingIcon } from "./DesktopSidebar";
import {
  PRIMARY_WORKSPACE_NAV,
  SUPPORTING_TOOLS_NAV,
  type AccountPanelState,
} from "./nav-types";
import shellStyles from "./shell.module.css";

interface MobileNavigationProps {
  route: StarterRoute;
  oasisTab: "sanctuary" | "analytics";
  drawerOpen: boolean;
  onCloseDrawer: () => void;
  returnFocusRef: React.RefObject<HTMLButtonElement | null>;
  keyboardOpen: boolean;
  focusMode: boolean;
  onOpenProgress: () => void;
  account: AccountPanelState;
  theme: "dark" | "light";
  onToggleTheme: () => void;
  onSyncProgress: () => void;
  onRefreshSession: () => void;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function MobileNavigation({
  route,
  oasisTab,
  drawerOpen,
  onCloseDrawer,
  returnFocusRef,
  keyboardOpen,
  focusMode,
  onOpenProgress,
  account,
  theme,
  onToggleTheme,
  onSyncProgress,
  onRefreshSession,
}: MobileNavigationProps) {
  const drawerPanelRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);

  // Focus trap, Escape dismissal, and focus restoration
  useEffect(() => {
    if (drawerOpen) {
      wasOpenRef.current = true;
      const timer = window.setTimeout(() => {
        closeBtnRef.current?.focus();
      }, 20);

      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          onCloseDrawer();
          return;
        }
        if (event.key !== "Tab" || !drawerPanelRef.current) return;

        const focusables = Array.from(
          drawerPanelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
        ).filter((el) => el.offsetParent !== null);
        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      };

      window.addEventListener("keydown", handleKeyDown, true);
      return () => {
        window.clearTimeout(timer);
        window.removeEventListener("keydown", handleKeyDown, true);
      };
    }

    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      returnFocusRef.current?.focus();
    }
  }, [drawerOpen, onCloseDrawer, returnFocusRef]);

  return (
    <>
      {/* Fixed Bottom Navigation (< 768px): 4 active primary destinations */}
      {!focusMode ? (
        <nav
          aria-label="Mobile workspace navigation"
          className={`${shellStyles.bottomNav} ${
            keyboardOpen ? shellStyles.bottomNavKeyboardHidden : ""
          }`}
        >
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
                className={`${shellStyles.bottomNavItem} ${
                  isCurrent ? shellStyles.bottomNavItemActive : ""
                }`}
              >
                <span className={shellStyles.bottomNavIcon}>{renderPrimaryIcon(item.key)}</span>
                <span>{item.mobileLabel}</span>
              </Link>
            );
          })}
        </nav>
      ) : null}

      {/* Accessible Navigation & Account Drawer */}
      <AnimatePresence>
        {drawerOpen ? (
          <motion.div
            key="safh-drawer-backdrop"
            className={shellStyles.drawerBackdrop}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: MOTION_DURATION.micro, ease: MOTION_EASE.standard }}
            onClick={onCloseDrawer}
          >
            <motion.div
              ref={drawerPanelRef}
              id="safh-navigation-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Safh navigation, personal tools, and Quran ID account"
              className={shellStyles.drawerPanel}
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: MOTION_DURATION.overlay, ease: MOTION_EASE.standard }}
              onClick={(event) => event.stopPropagation()}
            >
              <div className={shellStyles.drawerHeader}>
                <Link href="/" onClick={onCloseDrawer} className={shellStyles.sidebarBrandLink}>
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
                  <span className={shellStyles.wordmarkText}>
                    <span className={shellStyles.wordmarkPrimary}>Safh</span>
                    <span className={shellStyles.wordmarkSub}>Hifz Studio</span>
                  </span>
                </Link>

                <button
                  ref={closeBtnRef}
                  type="button"
                  onClick={onCloseDrawer}
                  aria-label="Close navigation menu"
                  className={shellStyles.drawerCloseBtn}
                >
                  <X size={20} strokeWidth={1.75} />
                </button>
              </div>

              <div>
                <p className={shellStyles.navGroupLabel}>Workspace</p>
                <nav className={shellStyles.navList} aria-label="Primary sections">
                  {PRIMARY_WORKSPACE_NAV.map((item) => {
                    const isCurrent =
                      item.key === "oasis"
                        ? route === "oasis" && oasisTab !== "analytics"
                        : route === item.key;
                    return (
                      <Link
                        key={item.key}
                        href={item.href}
                        onClick={onCloseDrawer}
                        aria-current={isCurrent ? "page" : undefined}
                        className={`${shellStyles.railItem} ${
                          isCurrent ? shellStyles.railItemActive : ""
                        }`}
                      >
                        <span className={shellStyles.railItemIcon}>{renderPrimaryIcon(item.key)}</span>
                        <span className={shellStyles.railItemLabel}>{item.label}</span>
                      </Link>
                    );
                  })}
                </nav>
              </div>

              <div className={shellStyles.sidebarDivider} role="separator" />

              <div>
                <p className={shellStyles.navGroupLabel}>Personal Tools</p>
                <nav className={shellStyles.navList} aria-label="Supporting tools">
                  {SUPPORTING_TOOLS_NAV.map((item) => {
                    const isCurrent =
                      item.key === "progress"
                        ? route === "oasis" && oasisTab === "analytics"
                        : route === item.routeKey && item.key !== "search"
                          ? true
                          : item.key === "search" && route === "search";

                    return (
                      <Link
                        key={item.key}
                        href={item.href}
                        onClick={() => {
                          if (item.key === "progress") onOpenProgress();
                          onCloseDrawer();
                        }}
                        aria-current={isCurrent ? "page" : undefined}
                        className={`${shellStyles.railItem} ${
                          isCurrent ? shellStyles.railItemActive : ""
                        }`}
                      >
                        <span className={shellStyles.railItemIcon}>{renderSupportingIcon(item.key)}</span>
                        <span className={shellStyles.railItemLabel}>{item.label}</span>
                      </Link>
                    );
                  })}
                </nav>
              </div>

              <div className={shellStyles.sidebarFooterAccount}>
                <AccountMenu
                  account={account}
                  theme={theme}
                  onToggleTheme={onToggleTheme}
                  onSyncProgress={onSyncProgress}
                  onRefreshSession={onRefreshSession}
                  onNavigate={onCloseDrawer}
                />
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}

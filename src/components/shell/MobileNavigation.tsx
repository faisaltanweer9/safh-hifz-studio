"use client";

import Image from "next/image";
import Link from "next/link";
import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";

import { MOTION_DURATION, MOTION_EASE } from "@/lib/motion";
import type { StarterRoute } from "@/lib/page-model";
import AccountMenu from "./AccountMenu";
import { renderNavIcon } from "./DesktopSidebar";
import {
  BETA_FEEDBACK_NAV_ITEM,
  DESKTOP_NAV_SECTIONS,
  MOBILE_PRIMARY_TABS,
  PRIMARY_NAV_ITEMS,
  isNavItemActive,
  type AccountPanelState,
} from "./nav-types";
import shellStyles from "./shell.module.css";

interface MobileNavigationProps {
  route: StarterRoute;
  drawerOpen: boolean;
  onOpenDrawer: () => void;
  onCloseDrawer: () => void;
  returnFocusRef: React.RefObject<HTMLButtonElement | null>;
  keyboardOpen: boolean;
  focusMode: boolean;
  account: AccountPanelState;
  onSyncProgress: () => void;
  onRefreshSession: () => void;
  onSignOut?: () => void;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function MobileNavigation({
  route,
  drawerOpen,
  onOpenDrawer,
  onCloseDrawer,
  returnFocusRef,
  keyboardOpen,
  focusMode,
  account,
  onSyncProgress,
  onRefreshSession,
  onSignOut,
}: MobileNavigationProps) {
  const drawerPanelRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const moreButtonRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);
  const [isMobileViewport, setIsMobileViewport] = useState(false);

  useEffect(() => {
    const syncViewport = () => {
      setIsMobileViewport(window.innerWidth < 768);
    };
    syncViewport();
    window.addEventListener("resize", syncViewport);
    return () => window.removeEventListener("resize", syncViewport);
  }, []);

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
      const target =
        moreButtonRef.current && moreButtonRef.current.offsetParent !== null
          ? moreButtonRef.current
          : returnFocusRef.current;
      target?.focus();
    }
  }, [drawerOpen, onCloseDrawer, returnFocusRef]);

  return (
    <>
      {/* Fixed Bottom Navigation (< 768px): Today, Hifz, Revise, Tree, More */}
      {!focusMode ? (
        <nav
          aria-label="Mobile workspace navigation"
          className={`${shellStyles.bottomNav} ${
            keyboardOpen ? shellStyles.bottomNavKeyboardHidden : ""
          }`}
        >
          {MOBILE_PRIMARY_TABS.map((item) => {
            const isCurrent = item.matchRoutes.includes(route);

            if (!item.href) {
              return (
                <button
                  ref={moreButtonRef}
                  key={item.key}
                  type="button"
                  onClick={() => {
                    if (drawerOpen) {
                      onCloseDrawer();
                    } else {
                      onOpenDrawer();
                    }
                  }}
                  aria-expanded={drawerOpen}
                  aria-label={item.label}
                  className={`${shellStyles.bottomNavItem} ${
                    (isCurrent || drawerOpen) ? shellStyles.bottomNavItemActive : ""
                  }`}
                >
                  <span className={shellStyles.bottomNavIcon}>{renderNavIcon(item.key, 20)}</span>
                  <span>{item.mobileLabel}</span>
                </button>
              );
            }

            return (
              <Link
                key={item.key}
                href={item.href}
                onClick={onCloseDrawer}
                aria-current={isCurrent && !drawerOpen ? "page" : undefined}
                aria-label={item.label}
                className={`${shellStyles.bottomNavItem} ${
                  isCurrent && !drawerOpen ? shellStyles.bottomNavItemActive : ""
                }`}
              >
                <span className={shellStyles.bottomNavIcon}>{renderNavIcon(item.key, 20)}</span>
                <span>{item.mobileLabel}</span>
              </Link>
            );
          })}
        </nav>
      ) : null}

      {/* Accessible Navigation & Account Page (Mobile) / Slide-Over Drawer (Tablet) */}
      <AnimatePresence>
        {drawerOpen ? (
          <motion.div
            key="safh-drawer-backdrop"
            className={shellStyles.drawerBackdrop}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: MOTION_DURATION.micro, ease: MOTION_EASE.standard }}
            onClick={isMobileViewport ? undefined : onCloseDrawer}
          >
            <motion.div
              ref={drawerPanelRef}
              id="safh-navigation-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Safh navigation, personal tools, and Quran ID account"
              className={shellStyles.drawerPanel}
              initial={isMobileViewport ? { opacity: 0.92 } : { x: "-100%", y: 0 }}
              animate={isMobileViewport ? { opacity: 1 } : { x: 0, y: 0 }}
              exit={isMobileViewport ? { opacity: 0 } : { x: "-100%", y: 0 }}
              transition={{ duration: MOTION_DURATION.micro, ease: MOTION_EASE.standard }}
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
                    <span className={shellStyles.wordmarkPrimary}>More</span>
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

              <nav className={shellStyles.navList} aria-label="Primary workspaces">
                {PRIMARY_NAV_ITEMS.map((item) => {
                  const isCurrent = isNavItemActive(item, route);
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
                      <span className={shellStyles.railItemIcon}>{renderNavIcon(item.key, 18)}</span>
                      <span className={shellStyles.railItemLabel}>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>

              {DESKTOP_NAV_SECTIONS.map((section) => (
                <div key={section.id}>
                  <div className={shellStyles.sidebarDivider} role="separator" />
                  <p className={shellStyles.navGroupLabel}>{section.label}</p>
                  <nav className={shellStyles.navList} aria-label={section.label}>
                    {section.items.map((item) => {
                      const isCurrent = isNavItemActive(item, route);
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
                          <span className={shellStyles.railItemIcon}>
                            {renderNavIcon(item.key, 17)}
                          </span>
                          <span className={shellStyles.railItemLabel}>{item.label}</span>
                        </Link>
                      );
                    })}
                  </nav>
                </div>
              ))}

              <div className={shellStyles.sidebarDivider} role="separator" />

              <nav className={shellStyles.navList} aria-label="Beta feedback">
                <Link
                  href={BETA_FEEDBACK_NAV_ITEM.href}
                  onClick={onCloseDrawer}
                  aria-current={isNavItemActive(BETA_FEEDBACK_NAV_ITEM, route) ? "page" : undefined}
                  className={`${shellStyles.railItem} ${
                    isNavItemActive(BETA_FEEDBACK_NAV_ITEM, route)
                      ? shellStyles.railItemActive
                      : ""
                  }`}
                >
                  <span className={shellStyles.railItemIcon}>{renderNavIcon("feedback", 17)}</span>
                  <span className={shellStyles.railItemLabel}>{BETA_FEEDBACK_NAV_ITEM.label}</span>
                </Link>
              </nav>

              <div className={shellStyles.sidebarFooterAccount}>
                <AccountMenu
                  account={account}
                  onSyncProgress={onSyncProgress}
                  onRefreshSession={onRefreshSession}
                  onSignOut={onSignOut}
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

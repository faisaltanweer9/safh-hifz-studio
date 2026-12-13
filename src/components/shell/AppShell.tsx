"use client";

import Image from "next/image";
import Link from "next/link";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { MotionConfig } from "framer-motion";
import { Minimize2 } from "lucide-react";

import type { StarterRoute } from "@/lib/page-model";
import AppHeader from "./AppHeader";
import DesktopSidebar from "./DesktopSidebar";
import MobileNavigation from "./MobileNavigation";
import type { AccountPanelState } from "./nav-types";
import shellStyles from "./shell.module.css";

interface AppShellProps {
  route: StarterRoute;
  currentSectionLabel: string;
  account: AccountPanelState;
  theme: "dark" | "light";
  onToggleTheme: () => void;
  onSyncProgress: () => void;
  onRefreshSession: () => void;
  onSignOut?: () => void;
  onOpenSearch: (query: string) => void;
  focusMode?: boolean;
  wideFocusMode?: boolean;
  hasBottomDock?: boolean;
  showFocusAction?: boolean;
  suppressFocusTopBar?: boolean;
  onFocusModeChange?: (next: boolean) => void;
  noticeBanner?: React.ReactNode;
  children: React.ReactNode;
}

const SIDEBAR_COLLAPSE_STORAGE_KEY = "safh_sidebar_collapsed_v1";

export default function AppShell({
  route,
  currentSectionLabel,
  account,
  theme,
  onToggleTheme,
  onSyncProgress,
  onRefreshSession,
  onSignOut,
  onOpenSearch,
  focusMode: controlledFocusMode,
  wideFocusMode = false,
  hasBottomDock = false,
  showFocusAction = false,
  suppressFocusTopBar = false,
  onFocusModeChange,
  noticeBanner,
  children,
}: AppShellProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [uncontrolledFocusMode, setUncontrolledFocusMode] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  const focusMode =
    typeof controlledFocusMode === "boolean"
      ? controlledFocusMode
      : uncontrolledFocusMode;

  const setFocusMode = useCallback(
    (next: boolean) => {
      if (onFocusModeChange) {
        onFocusModeChange(next);
      } else {
        setUncontrolledFocusMode(next);
      }
    },
    [onFocusModeChange],
  );

  const menuTriggerRef = useRef<HTMLButtonElement>(null);
  const focusTriggerRef = useRef<HTMLButtonElement>(null);
  const wasFocusedModeRef = useRef(false);

  // Restore sidebar collapse state safely after hydration
  useEffect(() => {
    try {
      const saved = localStorage.getItem(SIDEBAR_COLLAPSE_STORAGE_KEY);
      if (saved === "true") {
        setSidebarCollapsed(true);
      }
    } catch {
      // Ignore storage access failures
    }
  }, []);

  const handleToggleCollapse = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_COLLAPSE_STORAGE_KEY, String(next));
      } catch {
        // Ignore
      }
      return next;
    });
  }, []);

  // Recede fixed mobile bottom navigation while typing on narrow viewports
  useEffect(() => {
    const handleFocusIn = (event: FocusEvent) => {
      if (window.innerWidth >= 768) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
        setKeyboardOpen(true);
      }
    };
    const handleFocusOut = () => {
      window.setTimeout(() => {
        const active = document.activeElement as HTMLElement | null;
        if (!active || (active.tagName !== "INPUT" && active.tagName !== "TEXTAREA")) {
          setKeyboardOpen(false);
        }
      }, 80);
    };
    document.addEventListener("focusin", handleFocusIn);
    document.addEventListener("focusout", handleFocusOut);
    return () => {
      document.removeEventListener("focusin", handleFocusIn);
      document.removeEventListener("focusout", handleFocusOut);
    };
  }, []);

  // Shell-level Focus Mode Escape handling & focus restoration
  useEffect(() => {
    if (focusMode && !suppressFocusTopBar) {
      wasFocusedModeRef.current = true;
      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key !== "Escape") return;
        if (drawerOpen) return;
        const openDialog = document.querySelector('[role="dialog"]');
        if (openDialog) return;
        event.preventDefault();
        setFocusMode(false);
      };
      window.addEventListener("keydown", handleKeyDown);
      return () => window.removeEventListener("keydown", handleKeyDown);
    }

    if (!focusMode && wasFocusedModeRef.current) {
      wasFocusedModeRef.current = false;
      focusTriggerRef.current?.focus();
    }
  }, [focusMode, suppressFocusTopBar, drawerOpen, setFocusMode]);

  return (
    <MotionConfig reducedMotion="user">
      <div className={`${shellStyles.shellRoot} ${focusMode ? shellStyles.shellRootFocus : ""}`}>
        {!focusMode ? (
          <DesktopSidebar
            route={route}
            collapsed={sidebarCollapsed}
            onToggleCollapse={handleToggleCollapse}
            onOpenAccountMenu={() => setDrawerOpen(true)}
            tabletTriggerRef={menuTriggerRef}
            account={account}
            onSyncProgress={onSyncProgress}
            onRefreshSession={onRefreshSession}
            onSignOut={onSignOut}
          />
        ) : null}

        <div className={shellStyles.shellMainColumn}>
          {!focusMode ? (
            <AppHeader
              ref={focusTriggerRef}
              currentSectionLabel={currentSectionLabel}
              theme={theme}
              account={account}
              showFocusAction={showFocusAction}
              onToggleTheme={onToggleTheme}
              onEnterFocusMode={() => setFocusMode(true)}
              onOpenSearch={onOpenSearch}
            />
          ) : null}

          <main
            className={`${shellStyles.mainContainer} ${
              !focusMode && hasBottomDock ? shellStyles.mainContainerWithDock : ""
            } ${
              focusMode
                ? wideFocusMode
                  ? shellStyles.mainContainerFocusWide
                  : shellStyles.mainContainerFocus
                : ""
            }`}
          >
            {/* Single persistent inner wrapper preserves learning/audio state across Focus toggles */}
            <div
              className={
                focusMode
                  ? wideFocusMode
                    ? shellStyles.focusCanvasWide
                    : shellStyles.focusCanvas
                  : shellStyles.contentFrame
              }
            >
              {focusMode && !suppressFocusTopBar ? (
                <div className={shellStyles.focusTopBar}>
                  <span className={shellStyles.focusStatusHint}>
                    Focus Mode · {currentSectionLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => setFocusMode(false)}
                    className={shellStyles.focusExitBtn}
                    aria-label="Exit focus mode (Escape)"
                  >
                    <Minimize2 size={16} strokeWidth={1.75} />
                    <span>Exit Focus (Esc)</span>
                  </button>
                </div>
              ) : null}

              {noticeBanner}
              {!focusMode &&
              (route === "hifz" || route === "revision" || route === "exam" || route === "reader") ? (
                <nav className={shellStyles.hifzSubNav} aria-label="Hifz workspace views">
                  <Link
                    href="/hifz"
                    aria-current={route === "hifz" || route === "reader" ? "page" : undefined}
                    className={`${shellStyles.hifzSubTab} ${
                      route === "hifz" || route === "reader" ? shellStyles.hifzSubTabActive : ""
                    }`}
                  >
                    Memorise
                  </Link>
                  <Link
                    href="/revision"
                    aria-current={route === "revision" ? "page" : undefined}
                    className={`${shellStyles.hifzSubTab} ${
                      route === "revision" ? shellStyles.hifzSubTabActive : ""
                    }`}
                  >
                    Revise
                  </Link>
                  <Link
                    href="/exam"
                    aria-current={route === "exam" ? "page" : undefined}
                    className={`${shellStyles.hifzSubTab} ${
                      route === "exam" ? shellStyles.hifzSubTabActive : ""
                    }`}
                  >
                    Tests
                  </Link>
                  <Link
                    href="/progress#quran-coverage"
                    className={`${shellStyles.hifzSubTab} ${shellStyles.hifzSubTabSecondary}`}
                  >
                    Progress
                  </Link>
                </nav>
              ) : null}
              {route === "hifz" || route === "reader" ? (
                children
              ) : (
                <div key={route} className={shellStyles.routeEnter}>
                  {children}
                </div>
              )}

              {!focusMode ? (
                <footer className={shellStyles.shellFooter}>
                  <span className={shellStyles.shellFooterBrand}>
                    <Image
                      unoptimized
                      src="/safh-logo.png"
                      alt="Safh"
                      width={18}
                      height={18}
                      style={{ borderRadius: 4, objectFit: "cover" }}
                    />
                    <strong>Safh</strong>
                  </span>
                  <div className={shellStyles.shellFooterMeta}>
                    <span>Quran Memorisation Companion</span>
                    <Link href="/research" className={shellStyles.shellFooterLink}>
                      Beta Research
                    </Link>
                  </div>
                </footer>
              ) : null}
            </div>
          </main>
        </div>

        <MobileNavigation
          route={route}
          drawerOpen={drawerOpen}
          onOpenDrawer={() => setDrawerOpen(true)}
          onCloseDrawer={() => setDrawerOpen(false)}
          returnFocusRef={menuTriggerRef}
          keyboardOpen={keyboardOpen}
          focusMode={focusMode}
          account={account}
          onSyncProgress={onSyncProgress}
          onRefreshSession={onRefreshSession}
          onSignOut={onSignOut}
        />
      </div>
    </MotionConfig>
  );
}

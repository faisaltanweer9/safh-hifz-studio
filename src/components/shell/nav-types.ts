import type { StarterRoute } from "@/lib/page-model";

export type PrimaryWorkspaceKey = "today" | "home" | "exam" | "oasis" | "circles";
export type SupportingToolKey =
  | "progress"
  | "feedback"
  | "library"
  | "goals"
  | "reflect"
  | "settings";

export interface PrimaryNavItem {
  key: PrimaryWorkspaceKey;
  href: string;
  label: string;
  mobileLabel: string;
}

export interface SupportingNavItem {
  key: SupportingToolKey;
  href: string;
  label: string;
  routeKey: StarterRoute;
  requiresLogin?: boolean;
}

export const PRIMARY_WORKSPACE_NAV: PrimaryNavItem[] = [
  { key: "today", href: "/today", label: "Today", mobileLabel: "Today" },
  { key: "home", href: "/", label: "Hifz Studio", mobileLabel: "Hifz" },
  { key: "exam", href: "/exam", label: "Memory Lab", mobileLabel: "Practice" },
  { key: "oasis", href: "/oasis", label: "Jannah Oasis", mobileLabel: "Oasis" },
  { key: "circles", href: "/circles", label: "Circles", mobileLabel: "Circles" },
];

export const SUPPORTING_TOOLS_NAV: SupportingNavItem[] = [
  { key: "progress", href: "/progress", label: "Personal Progress", routeKey: "progress" },
  { key: "feedback", href: "/feedback", label: "Share Feedback", routeKey: "feedback" },
  { key: "library", href: "/library", label: "Library", routeKey: "library", requiresLogin: true },
  { key: "goals", href: "/goals", label: "Goals", routeKey: "goals", requiresLogin: true },
  { key: "reflect", href: "/reflect", label: "Reflections", routeKey: "reflect", requiresLogin: true },
  { key: "settings", href: "/settings", label: "Settings", routeKey: "settings", requiresLogin: true },
];

export interface AccountPanelState {
  isLoading: boolean;
  isLoggedIn: boolean;
  sessionSummary: string | null;
  showLogin: boolean;
  showRefresh: boolean;
  showLogout: boolean;
}

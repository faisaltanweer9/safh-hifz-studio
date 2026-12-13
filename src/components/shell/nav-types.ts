import type { StarterRoute } from "@/lib/page-model";

export type NavSectionGroupKey = "hifz-tools" | "personal";

export type NavItemKey =
  | "today"
  | "hifz"
  | "revision"
  | "exam"
  | "oasis"
  | "circles"
  | "progress"
  | "library"
  | "goals"
  | "reflect"
  | "settings"
  | "feedback"
  | "more";

export interface NavDestinationItem {
  key: NavItemKey;
  href: string;
  label: string;
  mobileLabel?: string;
  routeKey: StarterRoute;
  matchRoutes?: StarterRoute[];
  requiresLogin?: boolean;
}

export interface DesktopNavSection {
  id: NavSectionGroupKey;
  label: string;
  items: NavDestinationItem[];
}

export const DESKTOP_TODAY_ITEM: NavDestinationItem = {
  key: "today",
  href: "/",
  label: "Today",
  routeKey: "today",
  matchRoutes: ["today", "home"],
};

export const PRIMARY_NAV_ITEMS: NavDestinationItem[] = [
  DESKTOP_TODAY_ITEM,
  {
    key: "hifz",
    href: "/hifz",
    label: "Hifz",
    routeKey: "hifz",
    matchRoutes: ["hifz", "reader"],
  },
  { key: "revision", href: "/revision", label: "Revise", routeKey: "revision" },
  { key: "exam", href: "/exam", label: "Tests", routeKey: "exam" },
  { key: "progress", href: "/progress", label: "Progress", routeKey: "progress" },
  { key: "oasis", href: "/oasis", label: "Jannah Tree", routeKey: "oasis" },
  { key: "circles", href: "/circles", label: "Circles", routeKey: "circles" },
];

export const DESKTOP_NAV_SECTIONS: DesktopNavSection[] = [
  {
    id: "personal",
    label: "Personal",
    items: [
      { key: "library", href: "/library", label: "Library", routeKey: "library", requiresLogin: true },
      { key: "goals", href: "/goals", label: "Goals", routeKey: "goals", requiresLogin: true },
      { key: "reflect", href: "/reflect", label: "Reflections", routeKey: "reflect", requiresLogin: true },
      { key: "settings", href: "/settings", label: "Settings", routeKey: "settings" },
    ],
  },
];

export const BETA_FEEDBACK_NAV_ITEM: NavDestinationItem = {
  key: "feedback",
  href: "/feedback",
  label: "Share Feedback",
  routeKey: "feedback",
  matchRoutes: ["feedback", "feedback-research", "feedback-thanks"],
};

export const MOBILE_PRIMARY_TABS: Array<{
  key: NavItemKey;
  href: string | null;
  label: string;
  mobileLabel: string;
  matchRoutes: StarterRoute[];
}> = [
  {
    key: "today",
    href: "/",
    label: "Today",
    mobileLabel: "Today",
    matchRoutes: ["today", "home"],
  },
  {
    key: "hifz",
    href: "/hifz",
    label: "Hifz",
    mobileLabel: "Hifz",
    matchRoutes: ["hifz", "reader"],
  },
  {
    key: "revision",
    href: "/revision",
    label: "Revise",
    mobileLabel: "Revise",
    matchRoutes: ["revision"],
  },
  {
    key: "exam",
    href: "/exam",
    label: "Tests",
    mobileLabel: "Tests",
    matchRoutes: ["exam"],
  },
  {
    key: "oasis",
    href: "/oasis",
    label: "Jannah Tree",
    mobileLabel: "Tree",
    matchRoutes: ["oasis"],
  },
  {
    key: "circles",
    href: "/circles",
    label: "Circles",
    mobileLabel: "Circles",
    matchRoutes: ["circles"],
  },
  {
    key: "more",
    href: null,
    label: "More tools and account",
    mobileLabel: "More",
    matchRoutes: [
      "progress",
      "library",
      "goals",
      "reflect",
      "settings",
      "feedback",
      "feedback-research",
      "feedback-thanks",
      "beta",
      "search",
    ],
  },
];

export const isNavItemActive = (
  item: Pick<NavDestinationItem, "routeKey" | "matchRoutes">,
  route: StarterRoute,
): boolean => {
  if (item.matchRoutes) {
    return item.matchRoutes.includes(route);
  }
  return item.routeKey === route;
};

export interface AccountPanelState {
  isLoading: boolean;
  isLoggedIn: boolean;
  sessionSummary: string | null;
  showLogin: boolean;
  showLogout: boolean;
  showRefresh: boolean;
}

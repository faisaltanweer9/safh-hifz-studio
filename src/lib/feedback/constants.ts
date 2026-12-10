export const FEEDBACK_SCHEMA_VERSION = 2;
export const FEEDBACK_CONSENT_VERSION = "2026-12-v1";
export const SAFH_BUILD_VERSION =
  process.env.NEXT_PUBLIC_SAFH_BUILD_VERSION || "0.7.0-beta";
export const DEFAULT_RESEARCH_ROUND = "beta-round-1";
export const FEEDBACK_RETENTION_DAYS = 180;

export const LEARNER_TYPES = [
  "Quran reader",
  "Beginning memorisation",
  "Active Hifz learner",
  "Revision-focused Hafiz",
  "Teacher / parent / researcher",
] as const;

export const DEVICE_CATEGORIES = [
  "Desktop / laptop",
  "Tablet",
  "Mobile phone",
] as const;

export const EXPLORABLE_FEATURES = [
  "Today guidance",
  "Hifz Studio",
  "Memory Lab",
  "Jannah Oasis",
  "Dhikr counter",
  "Circles & Khatam",
  "Personal Progress",
  "Quran ID sign-in / sync",
] as const;

export const RETURN_LIKELIHOOD_OPTIONS = [
  { value: 1, label: "1 — Very unlikely" },
  { value: 2, label: "2 — Unlikely" },
  { value: 3, label: "3 — Neutral / unsure" },
  { value: 4, label: "4 — Likely" },
  { value: 5, label: "5 — Very likely" },
] as const;

/** Exact standard 10 SUS items in their original order (Bangor / Brooke 1996). */
export const SUS_STATEMENTS = [
  "I think that I would like to use this system frequently.",
  "I found the system unnecessarily complex.",
  "I thought the system was easy to use.",
  "I think that I would need the support of a technical person to be able to use this system.",
  "I found the various functions in this system were well integrated.",
  "I thought there was too much inconsistency in this system.",
  "I would imagine that most people would learn to use this system very quickly.",
  "I found the system very cumbersome to use.",
  "I felt very confident using the system.",
  "I needed to learn a lot of things before I could get going with this system.",
] as const;

export const SUS_SCALE_LABELS = [
  { value: 1, label: "1 — Strongly disagree" },
  { value: 2, label: "2 — Disagree" },
  { value: 3, label: "3 — Neither agree nor disagree" },
  { value: 4, label: "4 — Agree" },
  { value: 5, label: "5 — Strongly agree" },
] as const;

export const FEATURE_RESEARCH_ITEMS = [
  { key: "todayGuidance", label: "Today guidance helped me know what to do first" },
  { key: "hifzControlClarity", label: "Hifz Studio controls were clear without feeling overwhelming" },
  { key: "memoryLabUsefulness", label: "Memory Lab exercises felt genuinely helpful for recall" },
  { key: "dailyTreeComprehension", label: "The Jannah Oasis daily tree lifecycle was easy to understand" },
  { key: "dailyTreeMotivation", label: "Daily botanical growth felt motivating without pressure" },
  { key: "dhikrInteractionClarity", label: "The Dhikr counter interaction was clear" },
  { key: "circlesComprehension", label: "Circles (Learning & Khatam) felt clear and respectful" },
  { key: "personalProgressComprehension", label: "Personal Progress metrics were honest and easy to interpret" },
  { key: "visualCalmness", label: "The interface felt calm and respectful of the Quran" },
  { key: "appResponsiveness", label: "Navigation and controls felt responsive on my device" },
] as const;

export type FeatureResearchKey = (typeof FEATURE_RESEARCH_ITEMS)[number]["key"];
export type FeatureRatingValue = 1 | 2 | 3 | 4 | 5 | "na";

export const OBSERVED_TASKS = [
  { id: "T01", title: "Find and open Surah Al-Mulk, Ayah 1." },
  { id: "T02", title: "Use ayah recall mode." },
  { id: "T03", title: "Complete a Memory Lab exercise." },
  { id: "T04", title: "Find today's tree and explain its growth." },
  { id: "T05", title: "Complete a Dhikr counter cycle." },
  { id: "T06", title: "Find Personal Progress." },
  { id: "T07", title: "Join a test circle and claim a Juz." },
] as const;

export type ObservedTaskId = (typeof OBSERVED_TASKS)[number]["id"];
export type TaskOutcome = "independent" | "assisted" | "failed" | "not_attempted";

export const SEQ_PROMPT = "Overall, how difficult or easy was the task to complete?";
export const SEQ_SCALE_LABELS = [
  { value: 1, label: "1 — Very difficult" },
  { value: 2, label: "2" },
  { value: 3, label: "3" },
  { value: 4, label: "4 — Moderate" },
  { value: 5, label: "5" },
  { value: 6, label: "6" },
  { value: 7, label: "7 — Very easy" },
] as const;

export const ISSUE_SEVERITIES = ["P0", "P1", "P2", "P3"] as const;
export type IssueSeverity = (typeof ISSUE_SEVERITIES)[number];

export const ISSUE_STATUSES = ["Open", "Investigating", "Resolved", "Deferred"] as const;
export type IssueStatus = (typeof ISSUE_STATUSES)[number];

export interface FeedbackSubmissionRecord {
  responseId: string;
  participantId: string | null;
  schemaVersion: number;
  buildVersion: string;
  researchRound: string;
  createdAt: string;
  submissionKind: "quick" | "research";
  consentVersion: string;
  consentAccepted: boolean;
  adultConfirmed: boolean;
  learnerType: string;
  deviceCategory: string;
  overallSatisfaction: number | null;
  exploredFeatures: string[];
  mostValuableFeature: string | null;
  difficultyDescription: string | null;
  returnIntention: number | null;
  improvementSuggestion: string | null;
  optionalBugReport: string | null;
  optionalContactPermission: boolean;
  optionalContactDetails: string | null;
  susResponses: number[] | null;
  featureRatings: Partial<Record<FeatureResearchKey, FeatureRatingValue>> | null;
  theme: "dark" | "light" | "unknown";
  viewportWidth: number | null;
  authMode: "signed-in" | "guest";
}

export interface ObservedTaskRecord {
  recordId: string;
  participantId: string;
  taskId: ObservedTaskId;
  buildVersion: string;
  researchRound: string;
  createdAt: string;
  outcome: TaskOutcome;
  durationSec: number | null;
  seqScore: number | null;
  observedDifficulties: string | null;
  researcherNotes: string | null;
}

export interface ResearchIssueRecord {
  issueId: string;
  title: string;
  featureArea: string;
  severity: IssueSeverity;
  status: IssueStatus;
  buildVersion: string;
  researchRound: string;
  duplicateCount: number;
  linkedResponseIds: string[];
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

// Backwards-compatible exports for existing Quick Feedback fields
export const FEEDBACK_AREAS = EXPLORABLE_FEATURES;
export const FEEDBACK_CATEGORIES = [
  "Usability / Flow",
  "Bug Report",
  "Feature Suggestion",
  "Visual Design / Layout",
  "Performance / Reliability",
  "General Feedback",
] as const;
export const RETURN_INTENTIONS = RETURN_LIKELIHOOD_OPTIONS.map((o) => o.label);

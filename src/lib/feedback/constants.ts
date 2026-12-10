export const FEEDBACK_AREAS = [
  "Hifz Studio",
  "Memory Lab",
  "Jannah Oasis",
  "Today & Personal Progress",
  "Circles & Khatam",
  "Audio & Tafsir",
  "Quran ID Sync",
  "General Experience",
] as const;

export const FEEDBACK_CATEGORIES = [
  "Usability / Flow",
  "Bug Report",
  "Feature Suggestion",
  "Visual Design / Layout",
  "Performance / Reliability",
  "General Feedback",
] as const;

export const RETURN_INTENTIONS = [
  "Every day",
  "A few times a week",
  "Still exploring",
  "Unlikely to return",
] as const;

export interface FeedbackSubmissionRecord {
  id: string;
  createdAt: string;
  overallRating: number;
  valuableArea: string;
  category: string;
  comment: string;
  returnIntention: string;
  optionalContact: string | null;
  theme: "dark" | "light" | "unknown";
  viewportWidth: number | null;
  authMode: "signed-in" | "guest";
}

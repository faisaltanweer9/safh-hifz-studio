export const starterConfig = {
  app: {
    description:
      "Active-recall Hifz memorization studio, Jannah Oasis habit tree, and Ramadan Khatam circles powered by Quran Foundation.",
    name: "Safh Hifz Studio · Powered by Quran Foundation",
    shortName: "Safh",
  },
  branding: {
    accent: "#14b882",
    background: "#071410",
    card: "#0d1f19",
    gold: "#e6ac3e",
    text: "#f3efe6",
  },
  defaults: {
    chapterId: "67",
    mushafId: 4,
    recitationId: "7",
    searchPlaceholder: "Search an ayah, surah, theme, or verse key (e.g. 2:255)",
  },
  features: {
    circles: true,
    collections: true,
    goals: true,
    hifz: true,
    notes: true,
    oasis: true,
    reflections: true,
    search: true,
  },
} as const;

export type StarterConfig = typeof starterConfig;

export const starterConfig = {
  app: {
    description:
      "Active-recall Hifz memorization studio, Jannah Oasis habit tree, and Ramadan Khatam circles powered by Quran Foundation.",
    name: "Safh Hifz Studio · Powered by Quran Foundation",
    shortName: "Safh",
  },
  branding: {
    accent: "#A7B5F5",
    background: "#10121C",
    card: "#181B28",
    gold: "#E9BA72",
    text: "#E5E7F0",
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

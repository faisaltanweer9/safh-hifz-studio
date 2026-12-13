export const starterConfig = {
  app: {
    description:
      "A calm Quran memorisation companion with active recall, spaced revision, Jannah Tree daily consistency, and private Khatam circles.",
    name: "Safh — Quran Memorisation",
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
    chapterId: "1",
    mushafId: 4,
    recitationId: "6",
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

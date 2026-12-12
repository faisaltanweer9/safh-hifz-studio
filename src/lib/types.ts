export interface ListSlice<T> {
  error: string | null;
  gatingMessage: string | null;
  items: T[];
}

export interface FactItem {
  label: string;
  value: string;
}

export interface NoteItem {
  body: string;
  id: string | null;
  ranges: string[];
}

export interface BookmarkItem {
  id: string | null;
  readerUrl: string | null;
  type: string;
  verseKey: string;
}

export interface CollectionItem {
  id: string | null;
  name: string;
  updatedAt: string | null;
}

export interface FeedItem {
  authorName: string;
  body: string;
  commentsCount: number;
  id: string | null;
  likesCount: number;
  readerUrl: string | null;
  referenceLabel: string | null;
}

export interface SearchItem {
  arabicText?: string | null;
  arabicIndopak?: string | null;
  label?: string;
  readerUrl: string | null;
  subtitle?: string | null;
  text?: string;
  verseKey?: string | null;
}

export interface ContentPreviewItem {
  id: number;
  nameArabic: string | null;
  nameSimple: string;
  readerUrl: string;
  translatedName: string | null;
  versesCount: number | null;
}

export interface ReaderVerse {
  arabicText: string;
  textIndopak?: string | null;
  id: string;
  translationText: string | null;
  verseKey: string | null;
  verseNumber: number | null;
}

export interface ReaderPayload {
  chapter: {
    id: number;
    nameArabic: string | null;
    nameSimple: string;
    translatedName: string | null;
    versesCount: number | null;
  };
  translationIds: number[];
  verses: ReaderVerse[];
}

export interface AccountProfileSummary {
  displayName: string | null;
  email: string | null;
  username: string | null;
}

export interface BootstrapSyncStatus {
  quranIdConnected: boolean;
  resourcesSynced: {
    bookmarks: boolean;
    collections: boolean;
    goals: boolean;
    notes: boolean;
    preferences: boolean;
    streak: boolean;
  };
  syncedResourceCount: number;
  anyResourceSynced: boolean;
  lastMutationAt: number | null;
}

export interface BootstrapPayload {
  accountIsolationKey?: string | null;
  accountProfile?: AccountProfileSummary | null;
  authError: string | null;
  bookmarks: ListSlice<BookmarkItem>;
  collections: ListSlice<CollectionItem>;
  contentPreview: {
    error: string | null;
    items: ContentPreviewItem[];
    previewReaderUrl: string;
  };
  flashNotice: {
    message: string;
    type: "error" | "success";
  } | null;
  grantedScopes: string[];
  idTokenSummary: Record<string, unknown> | null;
  isLoggedIn: boolean;
  notes: ListSlice<NoteItem>;
  quranReflect: {
    feed: ListSlice<FeedItem>;
    profile: {
      data: Record<string, unknown> | null;
      error: string | null;
      facts: FactItem[];
      gatingMessage: string | null;
    };
  };
  goals: {
    data: Record<string, unknown> | null;
    error: string | null;
    gatingMessage: string | null;
  };
  preferences: {
    data: Record<string, unknown> | null;
    error: string | null;
    gatingMessage: string | null;
  };
  sessionFacts: FactItem[];
  sessionStoreSummary: string;
  streakSummary?: {
    currentStreakDays: number | null;
    lastMutationAt: number | null;
    syncEnabled: boolean;
  } | null;
  syncStatus?: BootstrapSyncStatus | null;
  userInfo: {
    data: Record<string, unknown> | null;
    error: string | null;
    facts: FactItem[];
    gatingMessage: string | null;
  };
}

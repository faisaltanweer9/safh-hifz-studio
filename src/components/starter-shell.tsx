"use client";

import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  Compass,
  Moon,
  Search,
  Sparkles,
  Sun,
  Trees,
  Users,
} from "lucide-react";
import useSWR from "swr";

import { starterConfig } from "../../starter.config";
import SafhCirclesView from "@/components/SafhCirclesView";
import SafhHifzStudio from "@/components/SafhHifzStudio";
import SafhOasisView from "@/components/SafhOasisView";
import {
  computeNextSm2Review,
  createSeededKhatamCircle,
  getCircleStats,
  RAMADAN_HIFZ_PRESETS,
  type KhatamCircleState,
  type ReviewRating,
  type VerseReviewRecord,
} from "@/lib/hifz-engine";
import {
  buildGoalPayload,
  buildPreferencesPayload,
  getAuthActionView,
  getCollectionLabel,
  getListView,
  getReaderLoadingView,
  getRouteAccess,
  getUserProfileView,
  getDisplayRows,
  type StarterRoute,
} from "@/lib/page-model";
import type { BootstrapPayload, ReaderPayload, SearchItem } from "@/lib/types";

import styles from "./starter-shell.module.css";

type ToastType = "error" | "success";

interface Notice {
  message: string;
  type: ToastType;
}

interface SearchPayload {
  error: string | null;
  navigationItems: SearchItem[];
  query: string;
  verseItems: SearchItem[];
}

interface MutationResult<T = unknown> {
  data?: T;
  deletedId?: string;
  item?: T;
  message?: string;
  ok?: boolean;
  signedOut?: boolean;
}

const STUDIO_NAV: Array<{
  href: string;
  key: StarterRoute;
  label: string;
}> = [
  { href: "/", key: "home", label: "Hifz Studio" },
  { href: "/oasis", key: "oasis", label: "Jannah Oasis" },
  { href: "/circles", key: "circles", label: "Khatam Circles" },
];

const QURAN_ID_NAV: Array<{
  href: string;
  key: StarterRoute;
  label: string;
  requiresLogin?: boolean;
}> = [
  { href: "/read/1", key: "reader", label: "Mushaf Reader" },
  { href: "/search", key: "search", label: "Quran Search" },
  { href: "/library", key: "library", label: "Library Sync", requiresLogin: true },
  { href: "/goals", key: "goals", label: "Goals & Prefs", requiresLogin: true },
  { href: "/reflect", key: "reflect", label: "QuranReflect", requiresLogin: true },
  { href: "/settings", key: "settings", label: "SDK Diagnostics", requiresLogin: true },
];

const fetchJson = async <T,>(url: string): Promise<T> => {
  const response = await fetch(url, { credentials: "include" });
  const payload = (await response.json().catch(() => ({}))) as T;
  if (!response.ok) {
    throw payload;
  }
  return payload;
};

const mutationRequest = async <T,>(
  url: string,
  method: "DELETE" | "POST",
  body?: Record<string, unknown>,
): Promise<MutationResult<T>> => {
  const response = await fetch(url, {
    body: body ? JSON.stringify(body) : undefined,
    credentials: "include",
    headers: body ? { "content-type": "application/json" } : undefined,
    method,
  });

  const payload = (await response.json().catch(() => ({}))) as MutationResult<T>;
  if (!response.ok) {
    throw payload;
  }
  return payload;
};

const cx = (...classNames: Array<string | false | null | undefined>): string =>
  classNames.filter(Boolean).join(" ");

const getErrorMessage = (error: unknown, fallback: string): string => {
  if (error instanceof Error) {
    return error.message;
  }
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message) {
      return message;
    }
  }
  return fallback;
};

const getRouteFromPathname = (pathname: string): StarterRoute => {
  if (pathname.startsWith("/oasis")) return "oasis";
  if (pathname.startsWith("/circles")) return "circles";
  if (pathname.startsWith("/read")) return "reader";
  if (pathname.startsWith("/search")) return "search";
  if (pathname.startsWith("/library")) return "library";
  if (pathname.startsWith("/goals")) return "goals";
  if (pathname.startsWith("/reflect")) return "reflect";
  if (pathname.startsWith("/settings")) return "settings";
  return "home";
};

const STORAGE_KEYS = {
  reviews: "safh_hifz_reviews_v1",
  drops: "safh_oasis_drops_v1",
  circle: "safh_khatam_circle_v1",
  participant: "safh_circle_participant_v1",
  theme: "safh_theme_v1",
} as const;

export default function StarterShell() {
  const params = useParams<{ chapterId?: string }>();
  const pathname = usePathname();
  const router = useRouter();
  const route = useMemo(() => getRouteFromPathname(pathname), [pathname]);
  const activeReaderChapterId = route === "reader" ? params?.chapterId ?? "1" : "1";

  const {
    data,
    error: bootstrapError,
    isLoading,
    mutate,
  } = useSWR<BootstrapPayload>("/api/bootstrap", fetchJson, {
    revalidateOnFocus: false,
  });

  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [activeHifzChapterId, setActiveHifzChapterId] = useState(() =>
    Number(starterConfig.defaults.chapterId) || 67,
  );
  const [reviews, setReviews] = useState<Record<string, VerseReviewRecord>>({});
  const [totalDrops, setTotalDrops] = useState(22);
  const [streakDays] = useState(5);
  const [circle, setCircle] = useState<KhatamCircleState>(() =>
    createSeededKhatamCircle(),
  );
  const [participantName, setParticipantName] = useState("Guest Memorizer");

  // Starter preserved states
  const [searchInput, setSearchInput] = useState("mercy");
  const [searchQuery, setSearchQuery] = useState("");
  const [readerChapter, setReaderChapter] = useState(activeReaderChapterId);
  const [noteVerseKey, setNoteVerseKey] = useState("1:1");
  const [noteBody, setNoteBody] = useState("");
  const [bookmarkChapter, setBookmarkChapter] = useState("1");
  const [bookmarkVerse, setBookmarkVerse] = useState("1");
  const [collectionName, setCollectionName] = useState("");
  const [reflectionVerseKey, setReflectionVerseKey] = useState("1:1");
  const [reflectionBody, setReflectionBody] = useState("");
  const [goalCategory, setGoalCategory] = useState("QURAN");
  const [goalPeriod, setGoalPeriod] = useState("daily");
  const [goalTargetAmount, setGoalTargetAmount] = useState("2");
  const [goalType, setGoalType] = useState("PAGES");
  const [preferenceFontSize, setPreferenceFontSize] = useState("3");
  const [preferenceMushafLines, setPreferenceMushafLines] = useState("15");
  const [preferenceReciter, setPreferenceReciter] = useState("7");

  // Hydrate Studio persistence from localStorage safely
  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem(STORAGE_KEYS.theme);
      if (savedTheme === "light" || savedTheme === "dark") {
        setTheme(savedTheme);
        document.documentElement.setAttribute("data-theme", savedTheme);
      }

      const savedReviews = localStorage.getItem(STORAGE_KEYS.reviews);
      if (savedReviews) {
        setReviews(JSON.parse(savedReviews) as Record<string, VerseReviewRecord>);
      }

      const savedDrops = localStorage.getItem(STORAGE_KEYS.drops);
      if (savedDrops && Number.isFinite(Number(savedDrops))) {
        setTotalDrops(Number(savedDrops));
      }

      const savedParticipant = localStorage.getItem(STORAGE_KEYS.participant);
      if (savedParticipant) {
        setParticipantName(savedParticipant);
      }

      const searchParams = new URLSearchParams(window.location.search);
      const urlCircleId = searchParams.get("circle");
      const urlCircleName = searchParams.get("name");
      const savedCircle = localStorage.getItem(STORAGE_KEYS.circle);

      if (urlCircleId) {
        if (savedCircle) {
          const parsed = JSON.parse(savedCircle) as KhatamCircleState;
          if (parsed.id === urlCircleId) {
            setCircle(parsed);
            return;
          }
        }
        setCircle(
          createSeededKhatamCircle(
            urlCircleId,
            urlCircleName || "Shared Ramadan Khatam Circle",
          ),
        );
      } else if (savedCircle) {
        setCircle(JSON.parse(savedCircle) as KhatamCircleState);
      }
    } catch {
      // Ignore storage parsing errors
    }
  }, []);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem(STORAGE_KEYS.theme, next);
    } catch {
      // Ignore storage error
    }
  };

  const pushNotice = (message: string, type: ToastType = "success") => {
    setNotice({ message, type });
    window.setTimeout(() => {
      setNotice((current) =>
        current?.message === message && current.type === type ? null : current,
      );
    }, 4500);
  };

  const handleAddDrops = (drops: number, label: string) => {
    setTotalDrops((prev) => {
      const next = prev + drops;
      try {
        localStorage.setItem(STORAGE_KEYS.drops, String(next));
      } catch {
        // Ignore
      }
      return next;
    });
    pushNotice(label, "success");
  };

  const handleRateVerse = (verseKey: string, rating: ReviewRating) => {
    const existing = reviews[verseKey] ?? {
      verseKey,
      intervalDays: 0,
      easeFactor: 2.5,
      repetitions: 0,
      masteryPercent: 20,
      lastRatedAt: new Date().toISOString(),
      dueAt: new Date().toISOString(),
    };
    const { record, dropsEarned } = computeNextSm2Review(existing, rating);
    const updatedRecord: VerseReviewRecord = { ...record, verseKey };

    setReviews((prev) => {
      const next = { ...prev, [verseKey]: updatedRecord };
      try {
        localStorage.setItem(STORAGE_KEYS.reviews, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });

    if (dropsEarned > 0) {
      handleAddDrops(
        dropsEarned,
        `${verseKey} rated "${rating}" (next review in ${updatedRecord.intervalDays}d · +${dropsEarned} Oasis drop${dropsEarned > 1 ? "s" : ""})`,
      );
    } else {
      pushNotice(`${verseKey} scheduled for quick re-test tomorrow.`, "success");
    }
  };

  const handleSaveStudioBookmark = async (chapterNumber: number, verseNumber: number) => {
    if (data?.isLoggedIn) {
      await submitJson("/api/bookmarks", "POST", {
        chapterNumber: String(chapterNumber),
        verseNumber: String(verseNumber),
      });
      return;
    }
    pushNotice(
      `Saved ${chapterNumber}:${verseNumber} locally. Sign in with Quran ID anytime to sync to your Quran.com account!`,
      "success",
    );
  };

  const persistCircle = (nextCircle: KhatamCircleState) => {
    setCircle(nextCircle);
    try {
      localStorage.setItem(STORAGE_KEYS.circle, JSON.stringify(nextCircle));
    } catch {
      // Ignore
    }
  };

  const handleClaimJuz = (juzNumber: number) => {
    const claimer = participantName.trim() || "Guest Memorizer";
    const nextSlices = circle.slices.map((slice) =>
      slice.juz === juzNumber
        ? {
            ...slice,
            claimedBy: claimer,
            status: "claimed" as const,
            updatedAt: new Date().toISOString(),
          }
        : slice,
    );
    persistCircle({ ...circle, slices: nextSlices });
    pushNotice(`Juz ${juzNumber} claimed for ${claimer}!`, "success");
  };

  const handleCompleteJuz = (juzNumber: number) => {
    const nextSlices = circle.slices.map((slice) =>
      slice.juz === juzNumber
        ? {
            ...slice,
            status: "completed" as const,
            updatedAt: new Date().toISOString(),
          }
        : slice,
    );
    persistCircle({ ...circle, slices: nextSlices });
    handleAddDrops(3, `Masha'Allah! Juz ${juzNumber} completed (+3 Jannah Oasis drops!)`);
  };

  const handleCreateNewCircle = (name: string) => {
    const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now().toString(36).slice(-4)}`;
    const fresh: KhatamCircleState = {
      id: slug,
      name,
      organizer: participantName.trim() || "Circle Organizer",
      subtitle: "Share this link so family & friends can claim open Juz slots together.",
      slices: createSeededKhatamCircle(slug, name).slices.map((s) => ({
        ...s,
        claimedBy: null,
        status: "open",
      })),
    };
    persistCircle(fresh);
  };

  const authAction = getAuthActionView(data ?? null);
  const routeAccess = getRouteAccess(route, data ?? null);
  const profileView = getUserProfileView(data ?? null);
  const notesView = getListView("note", data?.notes);
  const bookmarksView = getListView("bookmark", data?.bookmarks);
  const collectionsView = getListView("collection", data?.collections);
  const goalRows = getDisplayRows(data?.goals?.data);
  const preferenceRows = getDisplayRows(data?.preferences?.data);
  const userInfoRows = getDisplayRows(data?.userInfo?.data);
  const idTokenRows = getDisplayRows(data?.idTokenSummary);
  const quranReflectProfileRows = getDisplayRows(data?.quranReflect?.profile.data);

  const {
    data: searchData,
    error: searchError,
    isLoading: isSearchLoading,
  } = useSWR<SearchPayload>(
    route === "search" && searchQuery
      ? `/api/search?query=${encodeURIComponent(searchQuery)}`
      : null,
    fetchJson,
    { keepPreviousData: true, revalidateOnFocus: false },
  );

  const {
    data: readerData,
    error: readerError,
    isLoading: isReaderLoading,
    isValidating: isReaderValidating,
  } = useSWR<ReaderPayload>(
    route === "reader"
      ? `/api/reader/${encodeURIComponent(activeReaderChapterId || "1")}`
      : null,
    fetchJson,
    { keepPreviousData: true, revalidateOnFocus: false },
  );

  const readerView = getReaderLoadingView({
    hasError: Boolean(readerError),
    hasReaderResult: Boolean(readerData),
    isLoading: isReaderLoading || isReaderValidating,
  });

  useEffect(() => {
    setReaderChapter(activeReaderChapterId);
  }, [activeReaderChapterId]);

  useEffect(() => {
    if (data?.flashNotice?.message) {
      pushNotice(data.flashNotice.message, data.flashNotice.type);
    }
  }, [data?.flashNotice?.message, data?.flashNotice?.type]);

  useEffect(() => {
    if (data?.authError) {
      pushNotice(data.authError, "error");
    }
  }, [data?.authError]);

  const requireSession = (): boolean => {
    if (data?.isLoggedIn) {
      return true;
    }
    pushNotice("Sign in with Quran Foundation first for personal account sync.", "error");
    return false;
  };

  const submitJson = async <T,>(
    url: string,
    method: "DELETE" | "POST",
    body?: Record<string, unknown>,
  ): Promise<MutationResult<T> | null> => {
    pushNotice("Saving...", "success");
    try {
      const response = await mutationRequest<T>(url, method, body);
      pushNotice(response.message ?? "Saved.", "success");
      await mutate();
      return response;
    } catch (error) {
      const payload = error as MutationResult;
      if (payload.signedOut) {
        await mutate();
      }
      pushNotice(payload.message ?? getErrorMessage(error, "Request failed."), "error");
      return null;
    }
  };

  const refreshUserSession = async () => {
    if (!requireSession()) return;
    await submitJson("/api/session/refresh", "POST");
  };

  const runSearch = () => {
    const nextQuery = searchInput.trim();
    setSearchQuery(nextQuery);
  };

  const openReaderChapter = () => {
    const normalizedChapter = readerChapter.trim() || "1";
    router.push(`/read/${encodeURIComponent(normalizedChapter)}`, { scroll: false });
  };

  const createNote = async () => {
    if (!requireSession()) return;
    const saved = await submitJson("/api/notes", "POST", { body: noteBody, verseKey: noteVerseKey });
    if (saved) setNoteBody("");
  };

  const deleteNote = async (noteId: string | null) => {
    if (!noteId) return;
    await submitJson(`/api/notes/${encodeURIComponent(noteId)}`, "DELETE");
  };

  const createBookmark = async () => {
    if (!requireSession()) return;
    await submitJson("/api/bookmarks", "POST", {
      chapterNumber: bookmarkChapter,
      verseNumber: bookmarkVerse,
    });
  };

  const deleteBookmark = async (bookmarkId: string | null) => {
    if (!bookmarkId) return;
    await submitJson(`/api/bookmarks/${encodeURIComponent(bookmarkId)}`, "DELETE");
  };

  const createCollection = async () => {
    if (!requireSession()) return;
    const saved = await submitJson("/api/collections", "POST", { name: collectionName });
    if (saved) setCollectionName("");
  };

  const deleteCollection = async (collectionId: string | null) => {
    if (!collectionId) return;
    await submitJson(`/api/collections/${encodeURIComponent(collectionId)}`, "DELETE");
  };

  const createReflection = async () => {
    if (!requireSession()) return;
    const saved = await submitJson("/api/reflections", "POST", {
      body: reflectionBody,
      verseKey: reflectionVerseKey,
    });
    if (saved) setReflectionBody("");
  };

  const submitGoalPayload = async () => {
    if (!requireSession()) return;
    const payload = buildGoalPayload({
      category: goalCategory,
      period: goalPeriod,
      targetAmount: goalTargetAmount,
      type: goalType,
    });
    if (!payload) {
      pushNotice("Enter a valid goal before saving.", "error");
      return;
    }
    await submitJson("/api/goals", "POST", { payload });
  };

  const submitPreferencesPayload = async () => {
    if (!requireSession()) return;
    const payload = buildPreferencesPayload({
      fontSize: preferenceFontSize,
      mushafLines: preferenceMushafLines,
      reciter: preferenceReciter,
    });
    if (!payload) {
      pushNotice("Enter valid preference values before saving.", "error");
      return;
    }
    await submitJson("/api/preferences", "POST", { payload });
  };

  const treesPlanted = Math.floor(totalDrops / 10);
  const masteredCount = Object.values(reviews).filter((r) => r.masteryPercent >= 80).length;
  const activeSurahTitle =
    RAMADAN_HIFZ_PRESETS.find((p) => p.chapterId === activeHifzChapterId)?.title ??
    `Surah ${activeHifzChapterId}`;
  const circleStats = getCircleStats(circle);

  const renderReader = () => (
    <>
      <section className={cx(styles.panel, styles["hero-panel"], styles.compact)}>
        <p className={styles.eyebrow}>Quran Foundation Reader</p>
        <h1>Read a Surah cleanly.</h1>
        <p>Server-side Content API v4 verses & translation rendered in crisp Uthmani script.</p>
        <div className={styles["inline-form"]} style={{ marginTop: 12 }}>
          <input
            aria-label="Chapter number"
            inputMode="numeric"
            onChange={(event) => setReaderChapter(event.target.value)}
            value={readerChapter}
          />
          <button className={styles["primary-button"]} onClick={openReaderChapter} type="button">
            Open Surah
          </button>
        </div>
      </section>

      {data?.contentPreview?.items?.length ? (
        <div className={styles["chapter-strip"]} aria-label="Chapter shortcuts">
          {data.contentPreview.items.map((chapter) => (
            <Link key={chapter.id} href={chapter.readerUrl} scroll={false}>
              {chapter.id}. {chapter.nameSimple}
            </Link>
          ))}
        </div>
      ) : null}

      <section className={cx(styles.panel)}>
        {readerView.showInitialLoading ? <p>Loading Surah...</p> : null}
        {readerView.showError ? (
          <p className={styles["error-text"]}>
            {getErrorMessage(readerError, "Reader data failed to load.")}
          </p>
        ) : null}
        {readerView.showReaderContent && readerData ? (
          <>
            <header className={styles["section-header"]}>
              <div>
                <p className={styles.eyebrow}>Surah {readerData.chapter.id}</p>
                <h2>{readerData.chapter.nameSimple}</h2>
                <p className={styles.muted}>{readerData.chapter.translatedName ?? "Quran Surah"}</p>
              </div>
              {readerData.chapter.nameArabic ? (
                <strong className="arabic-script" style={{ fontSize: "1.9rem", color: "var(--accent-gold)" }}>
                  {readerData.chapter.nameArabic}
                </strong>
              ) : null}
            </header>
            <div className={styles["verse-list"]}>
              {readerData.verses.map((verse) => (
                <article className={styles["verse-row"]} key={verse.id}>
                  <span className={styles.verseKeyBadge}>{verse.verseKey ?? "Verse"}</span>
                  <p className={styles["arabic-text"]}>{verse.arabicText}</p>
                  <p>{verse.translationText ?? "No translation returned."}</p>
                </article>
              ))}
            </div>
          </>
        ) : null}
      </section>
    </>
  );

  const renderSearch = () => (
    <>
      <section className={cx(styles.panel, styles["hero-panel"], styles.compact)}>
        <p className={styles.eyebrow}>Search</p>
        <h1>Search Quran Foundation Index.</h1>
        <p>Search verses, topics, and Surahs through the server SDK path.</p>
        <div className={styles["inline-form"]} style={{ marginTop: 12 }}>
          <input
            aria-label="Search query"
            onChange={(event) => setSearchInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") runSearch();
            }}
            placeholder="Search mercy, patience, Jannah..."
            type="search"
            value={searchInput}
          />
          <button className={styles["primary-button"]} onClick={runSearch} type="button">
            Search
          </button>
        </div>
      </section>

      <section className={styles.panel}>
        <header className={styles["section-header"]}>
          <h2>{searchData?.query ? `Results for "${searchData.query}"` : "Enter a keyword to search"}</h2>
        </header>
        {isSearchLoading ? <p>Searching...</p> : null}
        {searchError ? <p className={styles["error-text"]}>{getErrorMessage(searchError, "Search failed.")}</p> : null}
        {searchData?.error ? <p className={styles["error-text"]}>{searchData.error}</p> : null}
        {searchData && !searchData.error ? (
          <div className={styles["results-grid"]}>
            <div>
              <h3>Surahs & Navigation</h3>
              {searchData.navigationItems.length ? (
                searchData.navigationItems.map((item, idx) => (
                  <Link className={styles["result-row"]} href={item.readerUrl ?? "/read/1"} key={idx} scroll={false}>
                    <strong>{item.label ?? "Result"}</strong>
                    <span className={styles.muted}>{item.subtitle ?? "Open in reader"}</span>
                  </Link>
                ))
              ) : (
                <p className={styles.muted}>No navigation matches yet.</p>
              )}
            </div>
            <div>
              <h3>Verses</h3>
              {searchData.verseItems.length ? (
                searchData.verseItems.map((item, idx) => (
                  <Link className={styles["result-row"]} href={item.readerUrl ?? "/read/1"} key={idx} scroll={false}>
                    <strong>{item.verseKey ?? "Verse"}</strong>
                    {item.arabicText ? <span className="arabic-script" style={{ fontSize: "1.25rem" }}>{item.arabicText}</span> : null}
                    <span>{item.text ?? "Open verse"}</span>
                  </Link>
                ))
              ) : (
                <p className={styles.muted}>No verse matches yet.</p>
              )}
            </div>
          </div>
        ) : null}
      </section>
    </>
  );

  const renderLibrary = () => (
    <>
      <section className={cx(styles.panel, styles["hero-panel"], styles.compact)}>
        <p className={styles.eyebrow}>Quran ID Library Sync</p>
        <h1>Notes, Bookmarks & Collections.</h1>
        <p>Synced directly with your Quran Foundation account.</p>
      </section>
      <section className={cx(styles["workspace-grid"], styles.three)}>
        <article className={cx(styles.panel, styles["tool-panel"])}>
          <h2>Notes</h2>
          <p className={styles.muted}>{notesView.message}</p>
          <input onChange={(e) => setNoteVerseKey(e.target.value)} placeholder="Verse key (e.g. 2:255)" value={noteVerseKey} />
          <textarea onChange={(e) => setNoteBody(e.target.value)} placeholder="Write a Hifz tip or note..." value={noteBody} />
          <button className={styles["primary-button"]} onClick={() => void createNote()} type="button">Save Note</button>
          {(data?.notes?.items ?? []).map((note) => (
            <div className={styles["item-row"]} key={note.id ?? note.body}>
              <div><strong>{note.ranges[0] ?? "Verse"}</strong><p>{note.body}</p></div>
              <button className={styles["danger-button"]} disabled={!note.id} onClick={() => void deleteNote(note.id)} type="button">Delete</button>
            </div>
          ))}
        </article>
        <article className={cx(styles.panel, styles["tool-panel"])}>
          <h2>Bookmarks</h2>
          <p className={styles.muted}>{bookmarksView.message}</p>
          <input inputMode="numeric" onChange={(e) => setBookmarkChapter(e.target.value)} placeholder="Chapter #" value={bookmarkChapter} />
          <input inputMode="numeric" onChange={(e) => setBookmarkVerse(e.target.value)} placeholder="Verse #" value={bookmarkVerse} />
          <button className={styles["primary-button"]} onClick={() => void createBookmark()} type="button">Save Bookmark</button>
          {(data?.bookmarks?.items ?? []).map((bookmark) => (
            <div className={styles["item-row"]} key={bookmark.id ?? bookmark.verseKey}>
              <Link href={bookmark.readerUrl ?? "/read/1"} scroll={false}>{bookmark.verseKey}</Link>
              <button className={styles["danger-button"]} disabled={!bookmark.id} onClick={() => void deleteBookmark(bookmark.id)} type="button">Delete</button>
            </div>
          ))}
        </article>
        <article className={cx(styles.panel, styles["tool-panel"])}>
          <h2>Collections</h2>
          <p className={styles.muted}>{collectionsView.message}</p>
          <input onChange={(e) => setCollectionName(e.target.value)} placeholder="Collection name" value={collectionName} />
          <button className={styles["primary-button"]} onClick={() => void createCollection()} type="button">Save Collection</button>
          {(data?.collections?.items ?? []).map((col) => (
            <div className={styles["item-row"]} key={col.id ?? col.name}>
              <div><strong>{col.name}</strong><p className={styles.muted}>{getCollectionLabel(col)}</p></div>
              <button className={styles["danger-button"]} disabled={!col.id} onClick={() => void deleteCollection(col.id)} type="button">Delete</button>
            </div>
          ))}
        </article>
      </section>
    </>
  );

  const renderReflect = () => (
    <>
      <section className={cx(styles.panel, styles["hero-panel"], styles.compact)}>
        <p className={styles.eyebrow}>QuranReflect</p>
        <h1>Reflections & Community Pondering.</h1>
      </section>
      <section className={cx(styles["workspace-grid"], styles.two)}>
        <article className={cx(styles.panel, styles["tool-panel"])}>
          <h2>Post Reflection</h2>
          <input onChange={(e) => setReflectionVerseKey(e.target.value)} value={reflectionVerseKey} />
          <textarea onChange={(e) => setReflectionBody(e.target.value)} placeholder="Share what you pondered..." value={reflectionBody} />
          <button className={styles["primary-button"]} onClick={() => void createReflection()} type="button">Post Reflection</button>
        </article>
        <article className={cx(styles.panel, styles["tool-panel"])}>
          <h2>QuranReflect Profile</h2>
          {profileView.facts.map((fact) => (
            <div className={styles["fact-row"]} key={fact.label}><span>{fact.label}</span><strong>{fact.value}</strong></div>
          ))}
        </article>
      </section>
    </>
  );

  const renderGoals = () => (
    <>
      <section className={cx(styles.panel, styles["hero-panel"], styles.compact)}>
        <p className={styles.eyebrow}>Quran Foundation Sync</p>
        <h1>Daily Goals & Preferences.</h1>
      </section>
      <section className={cx(styles["workspace-grid"], styles.two)}>
        <article className={cx(styles.panel, styles["tool-panel"])}>
          <h2>Reading Goal</h2>
          {goalRows.map((row) => <div className={styles["fact-row"]} key={row.label}><span>{row.label}</span><strong>{row.value}</strong></div>)}
          <select onChange={(e) => setGoalCategory(e.target.value)} value={goalCategory}>
            <option value="QURAN">Quran</option>
            <option value="MEMORIZATION">Memorization</option>
          </select>
          <select onChange={(e) => setGoalPeriod(e.target.value)} value={goalPeriod}>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
          </select>
          <input inputMode="numeric" onChange={(e) => setGoalTargetAmount(e.target.value)} type="number" value={goalTargetAmount} />
          <select onChange={(e) => setGoalType(e.target.value)} value={goalType}>
            <option value="PAGES">Pages</option>
            <option value="AYAH">Ayat</option>
          </select>
          <button className={styles["primary-button"]} onClick={() => void submitGoalPayload()} type="button">Save Goal</button>
        </article>
        <article className={cx(styles.panel, styles["tool-panel"])}>
          <h2>Preferences</h2>
          {preferenceRows.map((row) => <div className={styles["fact-row"]} key={row.label}><span>{row.label}</span><strong>{row.value}</strong></div>)}
          <input inputMode="numeric" onChange={(e) => setPreferenceFontSize(e.target.value)} type="number" value={preferenceFontSize} />
          <select onChange={(e) => setPreferenceMushafLines(e.target.value)} value={preferenceMushafLines}>
            <option value="15">15 lines</option>
            <option value="16">16 lines</option>
          </select>
          <input inputMode="numeric" onChange={(e) => setPreferenceReciter(e.target.value)} type="number" value={preferenceReciter} />
          <button className={styles["primary-button"]} onClick={() => void submitPreferencesPayload()} type="button">Save Preferences</button>
        </article>
      </section>
    </>
  );

  const renderSettings = () => (
    <section className={cx(styles["workspace-grid"], styles.two)}>
      <article className={cx(styles.panel, styles["tool-panel"])}>
        <h2>Session & OAuth2 Diagnostics</h2>
        {(data?.sessionFacts ?? []).map((fact) => (
          <div className={styles["fact-row"]} key={fact.label}><span>{fact.label}</span><strong>{fact.value}</strong></div>
        ))}
        <div className={styles["scope-list"]}>
          {(data?.grantedScopes ?? []).map((s) => (
            <span className={styles["scope-pill"]} key={s}>{s}</span>
          ))}
        </div>
      </article>
      <article className={cx(styles.panel, styles["tool-panel"])}>
        <h2>User Profile</h2>
        {userInfoRows.concat(idTokenRows, quranReflectProfileRows).map((row) => (
          <div className={styles["fact-row"]} key={row.label}><span>{row.label}</span><strong>{row.value}</strong></div>
        ))}
      </article>
    </section>
  );

  const renderContent = () => {
    if (bootstrapError && !data) {
      return (
        <section className={cx(styles.panel, styles["hero-panel"])}>
          <p className={styles.eyebrow}>Quran Foundation</p>
          <h1>Could not connect to backend session.</h1>
          <button className={styles["primary-button"]} onClick={() => void mutate()} type="button">
            Retry
          </button>
        </section>
      );
    }

    if (route === "oasis") {
      return (
        <SafhOasisView
          totalDrops={totalDrops}
          masteredCount={masteredCount}
          streakDays={streakDays}
          activeSurahTitle={activeSurahTitle}
          circleCompletedCount={circleStats.completed}
          onAddDrops={handleAddDrops}
          onNotice={pushNotice}
          stylesMap={styles}
        />
      );
    }

    if (route === "circles") {
      return (
        <SafhCirclesView
          circle={circle}
          participantName={participantName}
          onChangeParticipantName={(val) => {
            setParticipantName(val);
            try {
              localStorage.setItem(STORAGE_KEYS.participant, val);
            } catch {
              // Ignore
            }
          }}
          onClaimJuz={handleClaimJuz}
          onCompleteJuz={handleCompleteJuz}
          onCreateNewCircle={handleCreateNewCircle}
          onNotice={pushNotice}
          stylesMap={styles}
        />
      );
    }

    if (!routeAccess.canAccess) {
      return (
        <section className={cx(styles.panel, styles["hero-panel"])}>
          <p className={styles.eyebrow}>Quran ID Required</p>
          <h1>Sign in with Quran Foundation to sync personal data.</h1>
          <p className={styles.muted}>{routeAccess.message}</p>
          <a className={styles["primary-action"]} href="/api/auth/start" style={{ marginTop: 12 }}>
            Sign in with Quran Foundation
          </a>
        </section>
      );
    }

    if (route === "reader") return renderReader();
    if (route === "search") return renderSearch();
    if (route === "library") return renderLibrary();
    if (route === "reflect") return renderReflect();
    if (route === "goals") return renderGoals();
    if (route === "settings") return renderSettings();

    return (
      <SafhHifzStudio
        activeChapterId={activeHifzChapterId}
        onSelectChapter={setActiveHifzChapterId}
        reviews={reviews}
        onRateVerse={handleRateVerse}
        totalDrops={totalDrops}
        treesPlanted={treesPlanted}
        streakDays={streakDays}
        isLoggedIn={Boolean(data?.isLoggedIn)}
        onSaveBookmark={handleSaveStudioBookmark}
        onNotice={pushNotice}
        stylesMap={styles}
      />
    );
  };

  return (
    <main className={styles.workspace}>
      <aside className={styles.sidebar} aria-label="Safh navigation">
        <Link className={styles.brand} href="/">
          <span className={styles["brand-mark"]}>ص</span>
          <span>
            <strong>Safh · Hifz Studio</strong>
            <small>Quran Foundation</small>
          </span>
        </Link>

        <button type="button" onClick={toggleTheme} className={styles.themeToggleBtn}>
          {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
          {theme === "dark" ? "Switch to Parchment Light" : "Switch to Rawdah Dark"}
        </button>

        <nav className={styles.nav} aria-label="Studios">
          <span className={styles.navSectionLabel}>Buildathon Studios</span>
          {STUDIO_NAV.map((item) => {
            const Icon =
              item.key === "home" ? Sparkles : item.key === "oasis" ? Trees : Users;
            return (
              <Link
                key={item.key}
                href={item.href}
                className={cx(styles["nav-link"], route === item.key && styles.active)}
              >
                <Icon size={16} />
                {item.label}
              </Link>
            );
          })}

          <span className={styles.navSectionLabel}>Quran Foundation API</span>
          {QURAN_ID_NAV.map((item) => {
            const Icon =
              item.key === "reader"
                ? BookOpen
                : item.key === "search"
                  ? Search
                  : Compass;
            return (
              <Link
                key={item.key}
                href={item.href}
                scroll={item.key === "reader" ? false : undefined}
                aria-label={
                  item.requiresLogin && !data?.isLoggedIn
                    ? `${item.label}, login required`
                    : item.label
                }
                className={cx(styles["nav-link"], route === item.key && styles.active)}
              >
                <Icon size={15} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <section className={styles["session-panel"]} aria-label="Session & Demo Mode">
          <p className={styles.eyebrow}>Access Mode</p>
          {isLoading && !data ? (
            <p className={styles.muted}>Checking session...</p>
          ) : (
            <>
              <p className={styles["session-state"]}>
                {data?.isLoggedIn ? "Quran ID Connected" : "1-Click Guest Demo Active"}
              </p>
              <small className={styles.muted}>
                {data?.isLoggedIn
                  ? data?.sessionFacts?.[0]?.value ?? "Synced with Quran Foundation"
                  : "All Hifz, Oasis & Circle tools work immediately without login."}
              </small>
              <div className={styles["sidebar-actions"]}>
                {authAction.showLogin ? (
                  <a className={styles["primary-action"]} href="/api/auth/start">
                    Sign in with Quran ID
                  </a>
                ) : null}
                {authAction.showRefresh ? (
                  <button
                    className={styles["secondary-action"]}
                    onClick={() => void refreshUserSession()}
                    type="button"
                  >
                    Refresh session
                  </button>
                ) : null}
                {authAction.showLogout ? (
                  <a className={styles["secondary-action"]} href="/api/auth/logout">
                    Sign out
                  </a>
                ) : null}
              </div>
            </>
          )}
        </section>
      </aside>

      <section className={styles["content-shell"]}>
        {notice ? (
          <div className={cx(styles.notice, notice.type === "error" ? styles.error : styles.success)}>
            {notice.message}
          </div>
        ) : null}
        {renderContent()}
      </section>
    </main>
  );
}

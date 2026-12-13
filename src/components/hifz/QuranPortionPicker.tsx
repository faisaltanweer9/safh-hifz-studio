"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, BookOpen, X } from "lucide-react";
import useSWR from "swr";

import { QURAN_SURAH_META } from "@/lib/hifz-analytics";
import { JUZ_SUMMARY_RANGES } from "@/lib/hifz-engine";
import {
  buildPortionFromJuz,
  buildPortionFromSurah,
  type SharedQuranPortion,
} from "@/lib/hifz-portion";
import { getJuzVerseSegments } from "@/lib/progress/memorisation-inventory";

import styles from "./QuranPortionPicker.module.css";

interface QuranPortionPickerProps {
  portion: SharedQuranPortion;
  onChange: (next: SharedQuranPortion) => void;
  allowRange?: boolean;
  align?: "left" | "right";
  triggerAriaLabel?: string;
}

interface ChaptersLookupPayload {
  chapters?: Array<{ id: number; nameSimple: string; nameArabic?: string; versesCount: number }>;
}

const fetchChaptersLookup = async (url: string): Promise<ChaptersLookupPayload> => {
  const res = await fetch(url, { credentials: "include" });
  if (!res.ok) return {};
  return (await res.json()) as ChaptersLookupPayload;
};

export default function QuranPortionPicker({
  portion,
  onChange,
  allowRange = true,
  align = "left",
  triggerAriaLabel = "Choose Quran portion (Surah, Juz / Parah, or ayah range)",
}: QuranPortionPickerProps) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<"surah" | "juz">(portion.kind);
  const [searchQuery, setSearchQuery] = useState("");
  const [draftChapterId, setDraftChapterId] = useState(portion.chapterId);
  const [draftStartVerse, setDraftStartVerse] = useState(portion.startVerse);
  const [draftEndVerse, setDraftEndVerse] = useState(portion.endVerse);
  const [draftJuz, setDraftJuz] = useState(portion.juzNumber ?? 1);
  const [showAdvancedRange, setShowAdvancedRange] = useState(false);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const { data: chaptersPayload } = useSWR<ChaptersLookupPayload>(
    "/api/chapters",
    fetchChaptersLookup,
    { revalidateOnFocus: false, dedupingInterval: 60_000 },
  );

  const arabicNamesById = useMemo(() => {
    const map = new Map<number, string>();
    for (const ch of chaptersPayload?.chapters ?? []) {
      if (ch.nameArabic) map.set(ch.id, ch.nameArabic);
    }
    return map;
  }, [chaptersPayload?.chapters]);

  useEffect(() => {
    setKind(portion.kind);
    setDraftChapterId(portion.chapterId);
    setDraftStartVerse(portion.startVerse);
    setDraftEndVerse(portion.endVerse);
    if (portion.juzNumber) {
      setDraftJuz(portion.juzNumber);
    }
  }, [portion]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const filteredSurahs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return QURAN_SURAH_META;
    return QURAN_SURAH_META.filter((s) => {
      const arabicName = arabicNamesById.get(s.id) ?? "";
      return (
        String(s.id) === q ||
        s.nameSimple.toLowerCase().includes(q) ||
        arabicName.includes(searchQuery.trim()) ||
        s.id === draftChapterId
      );
    });
  }, [searchQuery, draftChapterId, arabicNamesById]);

  const activeSurahMeta = QURAN_SURAH_META[draftChapterId - 1] ?? QURAN_SURAH_META[0]!;
  const juzSegments = useMemo(() => getJuzVerseSegments(draftJuz), [draftJuz]);

  const handleSelectSurahImmediate = (nextChapterId: number) => {
    const meta = QURAN_SURAH_META[nextChapterId - 1] ?? QURAN_SURAH_META[0]!;
    setDraftChapterId(nextChapterId);
    setDraftStartVerse(1);
    setDraftEndVerse(meta.versesCount);
    if (!showAdvancedRange) {
      onChange(buildPortionFromSurah(nextChapterId, 1, meta.versesCount));
      setOpen(false);
    }
  };

  const handleSelectJuzImmediate = (nextJuz: number) => {
    setDraftJuz(nextJuz);
    const nextPortion = buildPortionFromJuz(nextJuz);
    setDraftChapterId(nextPortion.chapterId);
    setDraftStartVerse(nextPortion.startVerse);
    setDraftEndVerse(nextPortion.endVerse);
    onChange(nextPortion);
  };

  const handleApply = () => {
    if (kind === "juz") {
      onChange(buildPortionFromJuz(draftJuz, draftChapterId));
    } else {
      onChange(buildPortionFromSurah(draftChapterId, draftStartVerse, draftEndVerse));
    }
    setOpen(false);
  };

  return (
    <div ref={rootRef} className={styles.pickerWrapper}>
      <button
        type="button"
        aria-label={triggerAriaLabel}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={styles.pickerTrigger}
      >
        <BookOpen size={14} strokeWidth={1.75} aria-hidden="true" />
        <span className={styles.pickerTriggerText}>{portion.label}</span>
        <ChevronDown size={14} aria-hidden="true" />
      </button>

      {open ? (
        <>
          <div
            className={styles.mobileBackdrop}
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <div
            className={`${styles.pickerPopover} ${
              align === "right" ? styles.pickerPopoverRight : ""
            }`}
            role="dialog"
            aria-modal="true"
            aria-label="Select Quran portion"
          >
            <div className={styles.sheetTopBar}>
              <span className={styles.sheetDragPill} aria-hidden="true" />
              <div className={styles.sheetHeaderRow}>
                <span className={styles.sheetTitle}>Choose Quran Portion</span>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className={styles.sheetCloseBtn}
                  aria-label="Close portion selector"
                >
                  <X size={18} strokeWidth={1.75} />
                </button>
              </div>
            </div>

            <div className={styles.kindTabs} role="tablist" aria-label="Portion selection mode">
              <button
                type="button"
                role="tab"
                aria-selected={kind === "surah"}
                onClick={() => setKind("surah")}
                className={`${styles.kindTabBtn} ${
                  kind === "surah" ? styles.kindTabBtnActive : ""
                }`}
              >
                Surah (1–114)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={kind === "juz"}
                onClick={() => {
                  setKind("juz");
                  const segs = getJuzVerseSegments(draftJuz);
                  if (segs.length > 0 && !segs.some((seg) => seg.chapterId === draftChapterId)) {
                    const first = segs[0]!;
                    setDraftChapterId(first.chapterId);
                    setDraftStartVerse(first.startVerse);
                    setDraftEndVerse(first.endVerse);
                  }
                }}
                className={`${styles.kindTabBtn} ${
                  kind === "juz" ? styles.kindTabBtnActive : ""
                }`}
              >
                Juz / Parah (1–30)
              </button>
            </div>

            {kind === "surah" ? (
              <>
                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel} htmlFor="safh-portion-filter">
                    Search Surah by name or number
                  </label>
                  <input
                    ref={searchInputRef}
                    id="safh-portion-filter"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="e.g. Al-Mulk, 67, or الملك"
                    className={styles.inputControl}
                  />
                </div>

                <div
                  className={styles.surahListBox}
                  role="listbox"
                  aria-label="Choose Surah (1 to 114)"
                >
                  {filteredSurahs.length === 0 ? (
                    <p className={styles.fieldLabel} style={{ padding: "8px 10px" }}>
                      No Surahs match &ldquo;{searchQuery.trim()}&rdquo;.
                    </p>
                  ) : null}
                  {filteredSurahs.map((s) => {
                    const selected = s.id === draftChapterId;
                    const arabicName = arabicNamesById.get(s.id);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onClick={() => handleSelectSurahImmediate(s.id)}
                        className={`${styles.surahListItem} ${
                          selected ? styles.surahListItemSelected : ""
                        }`}
                      >
                        <span className={styles.surahListLeft}>
                          <span className={styles.surahNumBadge}>{s.id}</span>
                          <span className={styles.surahNamesStack}>
                            <span className={styles.surahEnName}>{s.nameSimple}</span>
                            <span className={styles.surahMetaSub}>{s.versesCount} ayahs</span>
                          </span>
                        </span>
                        <span className={styles.surahListRight}>
                          {arabicName ? (
                            <span className={styles.surahArName} lang="ar" dir="rtl">
                              {arabicName}
                            </span>
                          ) : null}
                          {selected ? (
                            <Check size={15} className={styles.surahCheckIcon} aria-hidden="true" />
                          ) : null}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {allowRange ? (
                  <div>
                    <button
                      type="button"
                      aria-expanded={showAdvancedRange}
                      onClick={() => setShowAdvancedRange((prev) => !prev)}
                      className={styles.rangeToggleBtn}
                    >
                      <span>Optional ayah range (1–{activeSurahMeta.versesCount})</span>
                      <ChevronDown
                        size={14}
                        style={{
                          transform: showAdvancedRange ? "rotate(180deg)" : "none",
                          transition: "transform 150ms ease",
                        }}
                      />
                    </button>

                    {showAdvancedRange ? (
                      <div className={styles.rangeGrid}>
                        <label className={styles.fieldGroup}>
                          <span className={styles.fieldLabel}>From ayah</span>
                          <input
                            type="number"
                            min={1}
                            max={activeSurahMeta.versesCount}
                            value={draftStartVerse}
                            onChange={(e) => {
                              const val = Math.max(
                                1,
                                Math.min(activeSurahMeta.versesCount, Number(e.target.value) || 1),
                              );
                              setDraftStartVerse(val);
                              if (val > draftEndVerse) setDraftEndVerse(val);
                            }}
                            className={styles.inputControl}
                          />
                        </label>
                        <label className={styles.fieldGroup}>
                          <span className={styles.fieldLabel}>To ayah</span>
                          <input
                            type="number"
                            min={1}
                            max={activeSurahMeta.versesCount}
                            value={draftEndVerse}
                            onChange={(e) => {
                              const val = Math.max(
                                draftStartVerse,
                                Math.min(
                                  activeSurahMeta.versesCount,
                                  Number(e.target.value) || activeSurahMeta.versesCount,
                                ),
                              );
                              setDraftEndVerse(val);
                            }}
                            className={styles.inputControl}
                          />
                        </label>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </>
            ) : (
              <>
                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel} htmlFor="safh-portion-juz">
                    Choose Juz / Parah (1–30)
                  </label>
                  <select
                    id="safh-portion-juz"
                    aria-label="Choose Juz / Parah (1 to 30)"
                    value={draftJuz}
                    onChange={(e) => handleSelectJuzImmediate(Number(e.target.value))}
                    className={styles.inputControl}
                  >
                    {JUZ_SUMMARY_RANGES.map(([range, title], idx) => (
                      <option key={idx + 1} value={idx + 1}>
                        Juz / Parah {idx + 1} · {title} ({range})
                      </option>
                    ))}
                  </select>
                </div>

                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel} htmlFor="safh-portion-juz-surah">
                    Surah within Juz / Parah {draftJuz}
                  </label>
                  <select
                    id="safh-portion-juz-surah"
                    aria-label={`Choose Surah inside Juz / Parah ${draftJuz}`}
                    value={draftChapterId}
                    onChange={(e) => {
                      const ch = Number(e.target.value);
                      const next = buildPortionFromJuz(draftJuz, ch);
                      setDraftChapterId(next.chapterId);
                      setDraftStartVerse(next.startVerse);
                      setDraftEndVerse(next.endVerse);
                      onChange(next);
                    }}
                    className={styles.inputControl}
                  >
                    {juzSegments.map((seg) => {
                      const meta = QURAN_SURAH_META[seg.chapterId - 1];
                      const arabicName = arabicNamesById.get(seg.chapterId);
                      return (
                        <option key={seg.chapterId} value={seg.chapterId}>
                          {seg.chapterId}. {meta?.nameSimple}
                          {arabicName ? ` (${arabicName})` : ""} · {seg.startVerse}–{seg.endVerse}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </>
            )}

            <div className={styles.popoverFooter}>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setKind(portion.kind);
                  setDraftChapterId(portion.chapterId);
                  setDraftStartVerse(portion.startVerse);
                  setDraftEndVerse(portion.endVerse);
                  if (portion.juzNumber) setDraftJuz(portion.juzNumber);
                  setOpen(false);
                }}
                className={styles.resetBtn}
              >
                Close
              </button>
              <button type="button" onClick={handleApply} className={styles.applyBtn}>
                Apply portion
              </button>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

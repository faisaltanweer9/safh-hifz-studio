"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  Bookmark,
  BookOpenText,
  Eye,
  Play,
  RefreshCw,
  X,
} from "lucide-react";

import type { HifzVerseItem, HifzWordItem, TafsirPayload } from "@/lib/hifz-data";
import type { ScriptVariant } from "@/lib/hifz-engine";
import { MOTION_DURATION, MOTION_EASE } from "@/lib/motion";

import s from "./HifzStudio.module.css";

export type InspectorTab = "words" | "tafsir" | "notes";

export interface LocalVerseNote {
  id: string;
  verseKey: string;
  body: string;
  createdAt: string;
}

export interface KnowledgeInspectorProps {
  open: boolean;
  isOverlayMode: boolean;
  activeTab: InspectorTab;
  verse: HifzVerseItem | undefined;
  chapterId: number;
  scriptVariant: ScriptVariant;
  isRecallHidden: boolean;
  inspectedWord: HifzWordItem | null;
  tafsir: TafsirPayload | undefined;
  isTafsirLoading: boolean;
  tafsirError: string | null;
  isLoggedIn: boolean;
  localNotes: LocalVerseNote[];
  remoteNotes: Array<{ id: string | null; ranges: string[]; body: string }>;
  onSelectTab: (tab: InspectorTab) => void;
  onClose: () => void;
  onRevealVerse: () => void;
  onPlayWord: (word: HifzWordItem) => void;
  onRetryTafsir: (verseKey: string) => void;
  onSaveBookmark: (chapterNumber: number, verseNumber: number) => Promise<void>;
  onSaveNote: (verseKey: string, body: string) => Promise<void>;
  readHadithKeys?: string[];
  onMarkHadithRead?: (verseKey: string) => void;
}

export default function KnowledgeInspector({
  open,
  isOverlayMode,
  activeTab,
  verse,
  chapterId,
  scriptVariant,
  isRecallHidden,
  inspectedWord,
  tafsir,
  isTafsirLoading,
  tafsirError,
  isLoggedIn,
  localNotes,
  remoteNotes,
  onSelectTab,
  onClose,
  onRevealVerse,
  onPlayWord,
  onRetryTafsir,
  onSaveBookmark,
  onSaveNote,
  readHadithKeys = [],
  onMarkHadithRead,
}: KnowledgeInspectorProps) {
  const [noteDraft, setNoteDraft] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  const activeVerseKey = verse?.verseKey ?? null;
  const hasHadiths = Boolean(tafsir?.hadiths && tafsir.hadiths.length > 0);
  const alreadyReadHadith = Boolean(activeVerseKey && readHadithKeys.includes(activeVerseKey));

  // Automatically record Hadith reading after 3.5s genuine viewing without manual confirmation clicks
  useEffect(() => {
    if (
      !open ||
      activeTab !== "tafsir" ||
      isTafsirLoading ||
      !hasHadiths ||
      !activeVerseKey ||
      !onMarkHadithRead ||
      alreadyReadHadith
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      onMarkHadithRead(activeVerseKey);
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [
    open,
    activeTab,
    isTafsirLoading,
    hasHadiths,
    activeVerseKey,
    onMarkHadithRead,
    alreadyReadHadith,
  ]);

  useEffect(() => {
    if (!open || !isOverlayMode) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, isOverlayMode, onClose]);

  if (!open || !verse) return null;

  const matchingNotes = [
    ...remoteNotes
      .filter((n) => n.ranges.some((r) => r.includes(verse.verseKey)))
      .map((n, idx) => ({
        id: n.id ?? `remote-${idx}`,
        verseKey: verse.verseKey,
        body: n.body,
        sourceLabel: "Quran ID",
      })),
    ...localNotes
      .filter((n) => n.verseKey === verse.verseKey)
      .map((n) => ({
        id: n.id,
        verseKey: n.verseKey,
        body: n.body,
        sourceLabel: "Saved locally",
      })),
  ];

  const handleNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = noteDraft.trim();
    if (!trimmed) return;
    setSavingNote(true);
    try {
      await onSaveNote(verse.verseKey, trimmed);
      setNoteDraft("");
    } finally {
      setSavingNote(false);
    }
  };

  const panelInner = (
    <>
      <div className={s.inspectorHeader}>
        <h2 className={s.inspectorTitle}>Verse Insights · {verse.verseKey}</h2>
        <button
          type="button"
          className={s.actionIconOnlyBtn}
          onClick={onClose}
          aria-label="Close verse insights"
        >
          <X size={16} />
        </button>
      </div>

      <div className={s.inspectorTabs} role="tablist" aria-label="Knowledge inspector sections">
        {(
          [
            ["words", "Words"],
            ["tafsir", "Tafsir"],
            ["notes", "Notes"],
          ] as Array<[InspectorTab, string]>
        ).map(([tabKey, label]) => (
          <button
            key={tabKey}
            type="button"
            role="tab"
            aria-selected={activeTab === tabKey}
            onClick={() => onSelectTab(tabKey)}
            className={`${s.inspectorTab} ${activeTab === tabKey ? s.inspectorTabActive : ""}`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className={s.inspectorBody}>
        {activeTab === "words" ? (
          isRecallHidden ? (
            <div className={s.inspectorBlock}>
              <p className={s.inspectorMutedLine}>
                Translation and word-by-word meanings stay hidden while this ayah is masked for
                independent recall.
              </p>
              <button type="button" onClick={onRevealVerse} className={s.secondaryBtn}>
                <Eye size={14} />
                Reveal ayah (marks assisted recall)
              </button>
            </div>
          ) : (
            <div className={s.inspectorBlock}>
              <span className={s.sectionLabel}>TRANSLATION</span>
              <p className={s.inspectorCopy}>
                {verse.translationText || "Translation unavailable for this ayah."}
              </p>

              <div className={s.inspectorHairline} />

              <span className={s.sectionLabel}>WORD-BY-WORD ({verse.words.length})</span>
              {verse.words.length === 0 ? (
                <p className={s.inspectorMutedLine}>
                  Word-by-word breakdown is unavailable for this ayah offline.
                </p>
              ) : (
                <div className={s.wordListEditorial}>
                  {verse.words.map((word) => {
                    const isSelectedWord =
                      inspectedWord?.position === word.position;
                    return (
                      <button
                        key={word.position}
                        type="button"
                        onClick={() => onPlayWord(word)}
                        className={`${s.wordRowEditorial} ${
                          isSelectedWord ? s.wordRowEditorialSelected : ""
                        }`}
                      >
                        <div className={s.wordRowMeta}>
                          <span className={s.wordRowMeaning}>
                            {word.translation || "—"}
                          </span>
                          {word.transliteration ? (
                            <span className={s.audioSub}>{word.transliteration}</span>
                          ) : null}
                        </div>
                        <span className={s.wordRowArabicWrap}>
                          <span
                            className={
                              scriptVariant === "indopak"
                                ? "arabic-script-indopak"
                                : "arabic-script"
                            }
                            style={{ fontSize: "1.28rem", lineHeight: 1.9 }}
                          >
                            {scriptVariant === "indopak" ? word.textIndopak : word.textUthmani}
                          </span>
                          <Play size={12} className={s.wordRowPlayIcon} aria-hidden="true" />
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )
        ) : null}

        {activeTab === "tafsir" ? (
          <div className={s.inspectorBlock}>
            {verse.mutashabihat && !isRecallHidden ? (
              <div className={s.mutashabihatNotice}>
                <div className={s.mutashabihatHeading}>
                  <AlertTriangle size={13} />
                  Verified Mutashabihat · cf. {verse.mutashabihat.similarVerseKey}
                </div>
                <p className={s.mutashabihatBody}>{verse.mutashabihat.note}</p>
                <p
                  className="arabic-script"
                  style={{ margin: 0, fontSize: "1.05rem", color: "var(--text-primary)" }}
                >
                  {verse.mutashabihat.focusDifference}
                </p>
              </div>
            ) : null}

            <span className={s.sectionLabel}>
              {tafsir?.tafsirName ?? "TAFSIR IBN KATHIR"}
            </span>

            {isTafsirLoading ? (
              <div className={s.skeletonStack} aria-label="Loading Tafsir">
                <div className={s.skeletonLine} style={{ width: "86%" }} />
                <div className={s.skeletonLine} style={{ width: "94%" }} />
                <div className={s.skeletonLine} style={{ width: "70%" }} />
              </div>
            ) : tafsirError ? (
              <div className={s.errorBox}>
                <span>{tafsirError}</span>
                <button
                  type="button"
                  className={s.secondaryBtn}
                  onClick={() => onRetryTafsir(verse.verseKey)}
                >
                  <RefreshCw size={13} />
                  Retry Tafsir
                </button>
              </div>
            ) : !tafsir || tafsir.paragraphs.length === 0 ? (
              <p className={s.inspectorMutedLine}>
                No Tafsir excerpt returned for {verse.verseKey}.
              </p>
            ) : (
              tafsir.paragraphs.map((paragraph, idx) => (
                <p key={idx} className={s.inspectorCopy}>
                  {paragraph}
                </p>
              ))
            )}

            <div className={s.inspectorHairline} />

            <span className={s.sectionLabel}>AUTHENTIC HADITH REFERENCES</span>
            {tafsir?.hadiths && tafsir.hadiths.length > 0 ? (
              <>
                {tafsir.hadiths.map((hadith, idx) => (
                  <div key={idx} className={s.editorialRow}>
                    <strong style={{ fontSize: "0.8rem" }}>
                      {hadith.collection} #{hadith.hadithNumber} · {hadith.title}
                    </strong>
                    <p className={s.inspectorCopy}>{hadith.excerpt}</p>
                  </div>
                ))}
                {onMarkHadithRead ? (
                  <p
                    className={s.inspectorMutedLine}
                    role="status"
                    aria-live="polite"
                    style={{ display: "inline-flex", alignItems: "center", gap: 6, marginTop: 6 }}
                  >
                    <BookOpenText size={14} />
                    <span>
                      {readHadithKeys.includes(verse.verseKey)
                        ? "Hadith reading added to Today's Tree (+1 drop)"
                        : "Counting Hadith reading automatically toward Today's Tree…"}
                    </span>
                  </p>
                ) : null}
              </>
            ) : (
              <p className={s.inspectorMutedLine}>
                No Hadith references returned for {verse.verseKey}.
              </p>
            )}

            <div className={s.inspectorHairline} />

            <span className={s.sectionLabel}>QURAN Q&amp;A</span>
            {tafsir?.answers && tafsir.answers.length > 0 ? (
              tafsir.answers.map((ans, idx) => (
                <div key={idx} className={s.editorialRow}>
                  <strong style={{ fontSize: "0.8rem" }}>{ans.question}</strong>
                  <p className={s.inspectorCopy}>{ans.answer}</p>
                </div>
              ))
            ) : (
              <p className={s.inspectorMutedLine}>
                No Quran Q&amp;A entries returned for {verse.verseKey}.
              </p>
            )}

            <div className={s.inspectorHairline} />

            <span className={s.sectionLabel}>QIRA&apos;AT JUNCTURES</span>
            {tafsir?.qiraatJunctures && tafsir.qiraatJunctures.length > 0 ? (
              tafsir.qiraatJunctures.map((qiraat, idx) => (
                <div key={idx} className={s.editorialRow}>
                  <strong className="arabic-script" style={{ fontSize: "1.05rem" }}>
                    {qiraat.variants.join(" · ")}
                  </strong>
                  <p className={s.inspectorCopy}>{qiraat.explanation}</p>
                </div>
              ))
            ) : (
              <p className={s.inspectorMutedLine}>
                No Qira&apos;at juncture notes returned for {verse.verseKey}.
              </p>
            )}
          </div>
        ) : null}

        {activeTab === "notes" ? (
          <div className={s.inspectorBlock}>
            <span className={s.sectionLabel}>BOOKMARK AYAH</span>
            <button
              type="button"
              className={s.secondaryBtn}
              onClick={() => void onSaveBookmark(chapterId, verse.verseNumber)}
            >
              <Bookmark size={14} />
              {isLoggedIn ? `Bookmark ${verse.verseKey} to Quran ID` : `Bookmark ${verse.verseKey} locally`}
            </button>

            <div className={s.inspectorHairline} />

            <span className={s.sectionLabel}>PERSONAL HIZB / HIFZ NOTE</span>
            <form onSubmit={handleNoteSubmit} className={s.inspectorBlock}>
              <textarea
                aria-label={`Write note for ayah ${verse.verseKey}`}
                className={s.noteTextarea}
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder={`Write a retention cue for ${verse.verseKey}…`}
              />
              <button
                type="submit"
                disabled={savingNote || !noteDraft.trim()}
                className={s.primaryBtn}
              >
                <BookOpenText size={14} />
                {savingNote ? "Saving…" : isLoggedIn ? "Save Note to Quran ID" : "Save Note Locally"}
              </button>
            </form>

            {matchingNotes.length === 0 ? (
              <p className={s.inspectorMutedLine}>No saved notes for {verse.verseKey} yet.</p>
            ) : (
              matchingNotes.map((note) => (
                <div key={note.id} className={s.editorialRow}>
                  <span className={s.sectionLabel}>{note.sourceLabel}</span>
                  <p className={s.inspectorCopy}>{note.body}</p>
                </div>
              ))
            )}
          </div>
        ) : null}
      </div>
    </>
  );

  if (!isOverlayMode) {
    return (
      <motion.aside
        key="desktop-knowledge-inspector"
        initial={{ opacity: 0, x: 12 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: 12 }}
        transition={{ duration: MOTION_DURATION.overlay, ease: MOTION_EASE.standard }}
        className={s.desktopInspector}
        aria-label="Knowledge Inspector"
      >
        {panelInner}
      </motion.aside>
    );
  }

  return (
    <>
      <div className={s.sheetBackdrop} onClick={onClose} aria-hidden="true" />
      <motion.div
        key="sheet-knowledge-inspector"
        role="dialog"
        aria-modal="true"
        aria-label="Knowledge Inspector"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 16 }}
        transition={{ duration: MOTION_DURATION.overlay, ease: MOTION_EASE.standard }}
        className={s.sheetContainer}
      >
        {panelInner}
      </motion.div>
    </>
  );
}

"use client";

import React, { useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  Lock,
  Maximize2,
  Minimize2,
  Moon,
  Sun,
  Sunset,
  Trees,
} from "lucide-react";

import JannahForestCanvas from "@/components/oasis/JannahForestCanvas";
import {
  buildExampleForestRecords,
  buildHistoricalForestSlots,
  formatOasisCalendarDate,
  OASIS_SPECIES_CATALOG,
} from "@/lib/oasis/catalog";
import { selectHistoricalForest } from "@/lib/oasis/selectors";
import type {
  OasisContributions,
  OasisEnvironmentMode,
  OasisStateV3,
} from "@/lib/oasis/types";
import styles from "./OasisView.module.css";

interface MyForestPanelProps {
  state: OasisStateV3;
  environment: OasisEnvironmentMode;
  fullscreen: boolean;
  initialExamplePreview?: boolean;
  onChangeEnvironment: (next: OasisEnvironmentMode) => void;
  onToggleFullscreen: () => void;
  onUpdateTreePersonalization: (
    treeId: string,
    patch: { customName?: string | null; privateIntention?: string | null },
  ) => void;
  onBackToToday: () => void;
}

function formatContributionTags(c: OasisContributions): string[] {
  const tags: string[] = [];
  if (c.hifz > 0) tags.push(`Hifz +${c.hifz}`);
  if (c.revision > 0) tags.push(`Revision +${c.revision}`);
  if (c.exam > 0) tags.push(`Practice +${c.exam}`);
  if (c.listen_ayah > 0) tags.push(`Ayah Listen +${c.listen_ayah}`);
  if (c.listen_duration > 0) tags.push(`Audio Duration +${c.listen_duration}`);
  if (c.hadith > 0) tags.push(`Hadith +${c.hadith}`);
  if (c.dhikr > 0) tags.push(`Dhikr +${c.dhikr}`);
  if (c.khatam > 0) tags.push(`Khatam +${c.khatam}`);
  if (c.legacy > 0) tags.push(`Earlier Grove +${c.legacy}`);
  return tags;
}

export default function MyForestPanel({
  state,
  environment,
  fullscreen,
  initialExamplePreview = false,
  onChangeEnvironment,
  onToggleFullscreen,
  onUpdateTreePersonalization,
  onBackToToday,
}: MyForestPanelProps) {
  const [exampleMode, setExampleMode] = useState(initialExamplePreview);

  React.useEffect(() => {
    if (initialExamplePreview) {
      setExampleMode(true);
    }
  }, [initialExamplePreview]);

  const { trees: realTrees, slots: realSlots } = useMemo(
    () => selectHistoricalForest(state),
    [state],
  );
  const exampleTrees = useMemo(() => buildExampleForestRecords(state.today.date), [state.today.date]);
  const exampleSlots = useMemo(() => buildHistoricalForestSlots(exampleTrees), [exampleTrees]);

  const historicalTrees = exampleMode ? exampleTrees : realTrees;
  const forestSlots = exampleMode ? exampleSlots : realSlots;

  const [selectedSlotIndex, setSelectedSlotIndex] = useState<number>(() =>
    Math.max(0, historicalTrees.length - 1),
  );
  const [focusRequest, setFocusRequest] = useState<{ key: number; slotIndex: number } | null>(
    null,
  );
  const [revealIntentionTreeId, setRevealIntentionTreeId] = useState<string | null>(null);
  const [editingTreeId, setEditingTreeId] = useState<string | null>(null);
  const [showCatalog, setShowCatalog] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [draftIntention, setDraftIntention] = useState("");

  const discoveredSpeciesIds = useMemo(() => {
    const set = new Set<string>();
    set.add(state.today.speciesId);
    for (const tree of state.completedTrees) {
      set.add(tree.speciesId);
    }
    return set;
  }, [state.today.speciesId, state.completedTrees]);

  const safeSelected =
    forestSlots.length === 0
      ? 0
      : Math.min(Math.max(0, selectedSlotIndex), forestSlots.length - 1);
  const activeSlot = forestSlots[safeSelected] ?? null;

  const jumpToSlot = (idx: number) => {
    if (forestSlots.length === 0) return;
    const bounded = Math.min(Math.max(0, idx), forestSlots.length - 1);
    setSelectedSlotIndex(bounded);
    setRevealIntentionTreeId(null);
    setEditingTreeId(null);
    setFocusRequest((prev) => ({ key: (prev?.key ?? 0) + 1, slotIndex: bounded }));
  };

  const catalogDisclosure = (
    <div className={styles.disclosureStack}>
      <details
        className={styles.disclosureBox}
        open={showCatalog}
        onToggle={(e) => setShowCatalog((e.currentTarget as HTMLDetailsElement).open)}
      >
        <summary className={styles.disclosureSummary}>
          <span>Botanical Collection ({discoveredSpeciesIds.size} of 15 species)</span>
          <span className={styles.detailNote}>Optional guide</span>
        </summary>
        <div className={styles.disclosureBody}>
          <p className={styles.honestyNote}>
            Symbolic botanical artwork for personal reflection — not a literal depiction of
            Paradise. A completed daily tree retains its assigned species in local device storage.
          </p>
          <div className={styles.speciesGrid}>
            {OASIS_SPECIES_CATALOG.map((species) => {
              const discovered = discoveredSpeciesIds.has(species.id);
              return (
                <div
                  key={species.id}
                  className={`${styles.speciesCard} ${discovered ? "" : styles.speciesCardLocked}`}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                    <strong className={styles.detailValue}>{species.nameEn}</strong>
                    <span lang="ar" dir="rtl" className={styles.detailNote}>
                      {species.nameAr}
                    </span>
                  </div>
                  <span className={styles.detailNote}>{species.reflectionEn}</span>
                  <span className={styles.detailEyebrow}>{species.reference}</span>
                </div>
              );
            })}
          </div>
        </div>
      </details>
    </div>
  );

  if (historicalTrees.length === 0) {
    return (
      <div className={styles.todayBody}>
        <div className={styles.emptyForestCard}>
          <Trees size={28} strokeWidth={1.6} style={{ color: "var(--accent-primary)" }} />
          <h2 className={styles.editorialHeading}>
            {state.today.completed
              ? "Today's Tree Is Ready for Your Forest"
              : "Your Forest Grows One Completed Day at a Time"}
          </h2>
          <p className={styles.detailNote} style={{ maxWidth: "48ch" }}>
            {state.today.completed
              ? "You reached 10/10 daily drops today. At midnight, today's completed tree joins My Forest on this device while a fresh daily seed begins."
              : "My Forest keeps completed trees from previous calendar days on this device. Reach 10/10 drops on Today's Tree through Quran study, revision, or remembrance to add your first tree."}
          </p>
          <div className={styles.actionRow}>
            <button type="button" onClick={onBackToToday} className={styles.primaryActionLink}>
              <span>Go to Today&apos;s Tree</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setExampleMode(true);
                setSelectedSlotIndex(Math.max(0, exampleSlots.length - 1));
              }}
              className={styles.secondaryActionBtn}
            >
              <Trees size={15} strokeWidth={1.75} />
              <span>Preview a 30-day forest</span>
            </button>
          </div>
        </div>

        {catalogDisclosure}
      </div>
    );
  }

  const contribTags = activeSlot ? formatContributionTags(activeSlot.contributingSummary) : [];
  const isRevealed = activeSlot ? revealIntentionTreeId === activeSlot.treeId : false;
  const isEditing = activeSlot ? editingTreeId === activeSlot.treeId : false;

  const stageControls = (
    <div className={fullscreen ? styles.hudTop : styles.stageControlsBar}>
      <div className={styles.envGroup} role="group" aria-label="Sanctuary lighting">
        {(
          [
            { id: "daylight", label: "Daylight", Icon: Sun },
            { id: "sunset", label: "Sunset", Icon: Sunset },
            { id: "moonlight", label: "Moonlight", Icon: Moon },
          ] as const
        ).map(({ id, label, Icon }) => {
          const active = environment === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChangeEnvironment(id)}
              className={`${styles.envBtn} ${active ? styles.envBtnActive : ""}`}
              aria-pressed={active}
            >
              <Icon size={14} strokeWidth={1.75} />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      <div className={styles.hudRightGroup}>
        <button
          type="button"
          onClick={onToggleFullscreen}
          className={styles.hudActionBtn}
          aria-label={fullscreen ? "Exit fullscreen forest (Escape)" : "Enter fullscreen forest"}
        >
          {fullscreen ? (
            <Minimize2 size={15} strokeWidth={1.75} />
          ) : (
            <Maximize2 size={15} strokeWidth={1.75} />
          )}
          <span className={!fullscreen ? styles.hudBtnTextCompact : undefined}>
            {fullscreen ? "Exit Fullscreen" : "Fullscreen"}
          </span>
        </button>
      </div>
    </div>
  );

  return (
    <div className={fullscreen ? styles.rootFullscreen : styles.todayBody}>
      {!fullscreen && exampleMode ? (
        <div className={styles.exampleBanner} role="status" aria-label="Example Forest preview notice">
          <div>
            <p className={styles.exampleBannerTitle}>Example Forest — illustrative preview</p>
            <p className={styles.detailNote}>
              30 sample trees across all 15 species. Does not modify your personal trees, streaks,
              Quran records, or Circles.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setExampleMode(false);
              setSelectedSlotIndex(Math.max(0, realSlots.length - 1));
            }}
            className={styles.secondaryActionBtn}
          >
            <span>Return to My Forest</span>
          </button>
        </div>
      ) : null}

      <div className={`${styles.stageFrame} ${fullscreen ? styles.stageFrameFullscreen : ""}`}>
        {fullscreen ? stageControls : null}

        <JannahForestCanvas
          slots={forestSlots}
          selectedSlotIndex={safeSelected}
          environment={environment}
          viewMode="forest"
          focusRequest={focusRequest}
          hasTopHud={fullscreen}
          onSelectTree={jumpToSlot}
          ariaLabel={`Historical forest containing ${historicalTrees.length} completed trees`}
          className={styles.canvasFill}
        />

        {fullscreen && activeSlot ? (
          <div className={styles.fullscreenCaption}>
            <div className={styles.fullscreenCaptionPill}>
              <span className={styles.fullscreenTitle}>
                Tree #{safeSelected + 1} · {activeSlot.customName ?? activeSlot.species.nameEn}
              </span>
              <span className={styles.fullscreenSub}>
                {activeSlot.completionDate
                  ? formatOasisCalendarDate(activeSlot.completionDate)
                  : "Earlier Grove"}{" "}
                · {historicalTrees.length} completed trees
              </span>
            </div>
          </div>
        ) : null}
      </div>

      {!fullscreen ? stageControls : null}

      {!fullscreen && activeSlot ? (
        <>
          <div className={styles.forestNavBar}>
            <div className={styles.forestNavGroup}>
              <button
                type="button"
                onClick={() => jumpToSlot(safeSelected - 1)}
                disabled={safeSelected <= 0}
                className={styles.secondaryActionBtn}
              >
                <ChevronLeft size={16} strokeWidth={1.75} />
                <span>Previous</span>
              </button>
              <span className={styles.forestNavCounter}>
                Tree {safeSelected + 1} of {forestSlots.length}
              </span>
              <button
                type="button"
                onClick={() => jumpToSlot(safeSelected + 1)}
                disabled={safeSelected >= forestSlots.length - 1}
                className={styles.secondaryActionBtn}
              >
                <span>Next</span>
                <ChevronRight size={16} strokeWidth={1.75} />
              </button>
            </div>

            <div className={styles.actionRow}>
              <button
                type="button"
                onClick={() => jumpToSlot(forestSlots.length - 1)}
                disabled={safeSelected === forestSlots.length - 1}
                className={styles.secondaryActionBtn}
              >
                <ChevronsRight size={16} strokeWidth={1.75} />
                <span>Jump to Latest</span>
              </button>
              {!exampleMode ? (
                <button
                  type="button"
                  onClick={() => {
                    setExampleMode(true);
                    setSelectedSlotIndex(Math.max(0, exampleSlots.length - 1));
                    setFocusRequest((prev) => ({
                      key: (prev?.key ?? 0) + 1,
                      slotIndex: Math.max(0, exampleSlots.length - 1),
                    }));
                  }}
                  className={styles.secondaryActionBtn}
                >
                  <Trees size={15} strokeWidth={1.75} />
                  <span>Preview a 30-day forest</span>
                </button>
              ) : null}
            </div>
          </div>

          <section className={styles.treeInspector} aria-label="Selected historical tree details">
            <div className={styles.treeInspectorTop}>
              <div>
                <p className={styles.dateLabel}>
                  Tree #{safeSelected + 1} of {historicalTrees.length} completed trees
                </p>
                <h2 className={styles.editorialHeading}>
                  <span>
                    {activeSlot.customName
                      ? `${activeSlot.customName} · ${activeSlot.species.nameEn}`
                      : activeSlot.species.nameEn}
                  </span>
                  <span className={styles.speciesArabic} lang="ar" dir="rtl">
                    {activeSlot.species.nameAr}
                  </span>
                </h2>
              </div>

              <span className={styles.treeMetaTag}>
                {activeSlot.isLegacy || !activeSlot.completionDate
                  ? "Earlier Grove"
                  : formatOasisCalendarDate(activeSlot.completionDate)}
              </span>
            </div>

            <p className={styles.detailNote}>
              {activeSlot.species.reflectionEn} ·{" "}
              <span style={{ color: "var(--text-muted)" }}>{activeSlot.species.reference}</span>
            </p>

            {contribTags.length > 0 ? (
              <div className={styles.contribList}>
                {contribTags.map((line) => (
                  <span key={line} className={styles.contribChip}>
                    {line}
                  </span>
                ))}
              </div>
            ) : null}

            {!exampleMode ? (
              <>
                <div className={styles.editorialRule} />

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                    flexWrap: "wrap",
                  }}
                >
                  <span
                    className={styles.detailEyebrow}
                    style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
                  >
                    <Lock size={12} />
                    {activeSlot.privateIntention
                      ? isRevealed
                        ? `Private intention: "${activeSlot.privateIntention}"`
                        : "Private intention hidden"
                      : "No private intention saved"}
                  </span>
                  <div className={styles.actionRow}>
                    {activeSlot.privateIntention ? (
                      <button
                        type="button"
                        className={styles.phraseBtn}
                        onClick={() =>
                          setRevealIntentionTreeId(isRevealed ? null : activeSlot.treeId)
                        }
                      >
                        {isRevealed ? "Hide" : "Reveal"}
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className={styles.phraseBtn}
                      onClick={() => {
                        setDraftName(activeSlot.customName ?? "");
                        setDraftIntention(activeSlot.privateIntention ?? "");
                        setEditingTreeId(isEditing ? null : activeSlot.treeId);
                      }}
                    >
                      {isEditing ? "Cancel" : "Edit Name / Intention"}
                    </button>
                  </div>
                </div>

                {isEditing ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      onUpdateTreePersonalization(activeSlot.treeId, {
                        customName: draftName,
                        privateIntention: draftIntention,
                      });
                      setEditingTreeId(null);
                    }}
                    className={styles.personalGrid}
                  >
                    <input
                      type="text"
                      maxLength={60}
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      placeholder="Optional tree name"
                      aria-label="Edit historical tree name"
                      className={styles.personalInput}
                    />
                    <input
                      type="text"
                      maxLength={240}
                      value={draftIntention}
                      onChange={(e) => setDraftIntention(e.target.value)}
                      placeholder="Private intention (stored on this device)"
                      aria-label="Edit historical private intention"
                      className={styles.personalInput}
                    />
                    <button type="submit" className={styles.primaryActionLink}>
                      Save Privately
                    </button>
                  </form>
                ) : null}
              </>
            ) : null}
          </section>

          {catalogDisclosure}
        </>
      ) : null}
    </div>
  );
}

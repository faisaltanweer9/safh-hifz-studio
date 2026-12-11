"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  Check,
  HeartHandshake,
  KeyRound,
  Link2,
  Lock,
  Plus,
  RefreshCw,
  Settings,
  Users,
} from "lucide-react";

import type {
  AuthorizedCircleView,
  CirclePersistenceMode,
  CircleType,
  EncouragementPresetId,
  LearningObjective,
  PublicInvitePreview,
  SharedProgressSnapshot,
} from "@/lib/circles/types";
import CircleMembers from "./CircleMembers";
import CircleSettings from "./CircleSettings";
import c from "./Circles.module.css";
import CreateCircleDialog from "./CreateCircleDialog";
import EncouragementDialog from "./EncouragementDialog";
import JoinCircleDialog from "./JoinCircleDialog";
import KhatamAssignmentGrid from "./KhatamAssignmentGrid";
import LearningCircleProgress from "./LearningCircleProgress";

type DetailTab = "overview" | "members" | "settings";

interface CirclesWorkspaceProps {
  circles: AuthorizedCircleView[];
  selectedCircleId: string | null;
  isLoading: boolean;
  loadError: string | null;
  persistence: CirclePersistenceMode;
  persistenceAvailable: boolean;
  defaultDisplayName: string;
  mySharedSnapshot: SharedProgressSnapshot;
  initialInviteCode?: string;
  unauthorizedCircleRequested?: boolean;
  onSelectCircle: (circleId: string | null) => void;
  onRefresh: () => Promise<void>;
  onCreateCircle: (payload: {
    name: string;
    description: string;
    type: CircleType;
    learningObjective: LearningObjective;
    goalLabel: string;
    targetDate: string | null;
    displayName: string;
    shareProgress: boolean;
  }) => Promise<AuthorizedCircleView>;
  onLookupInvite: (code: string) => Promise<PublicInvitePreview>;
  onJoinInvite: (payload: {
    code: string;
    displayName: string;
    shareProgress: boolean;
  }) => Promise<{ circle: AuthorizedCircleView; alreadyMember: boolean }>;
  onMutateCircle: (
    circleId: string,
    body: Record<string, unknown>,
  ) => Promise<{
    circle: AuthorizedCircleView | null;
    deleted: boolean;
    left: boolean;
    khatamEventId: string | null;
    oasisAwardEligible: boolean;
  }>;
  onOpenJuzInStudio: (startChapterId: number, juzNumber: number) => void;
  onOpenHifzStudio: () => void;
  onNotice: (message: string, type?: "success" | "error") => void;
}

export default function CirclesWorkspace({
  circles,
  selectedCircleId,
  isLoading,
  loadError,
  persistence,
  persistenceAvailable,
  defaultDisplayName,
  mySharedSnapshot,
  initialInviteCode = "",
  unauthorizedCircleRequested = false,
  onSelectCircle,
  onRefresh,
  onCreateCircle,
  onLookupInvite,
  onJoinInvite,
  onMutateCircle,
  onOpenJuzInStudio,
  onOpenHifzStudio,
  onNotice,
}: CirclesWorkspaceProps) {
  const [showCreate, setShowCreate] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const [showJoin, setShowJoin] = useState(false);
  const [inviteSeed, setInviteSeed] = useState(initialInviteCode);

  const [detailTab, setDetailTab] = useState<DetailTab>("overview");
  const [showEncourage, setShowEncourage] = useState(false);
  const [encourageError, setEncourageError] = useState<string | null>(null);
  const [isMutating, setIsMutating] = useState(false);
  const [copiedInviteId, setCopiedInviteId] = useState<string | null>(null);

  useEffect(() => {
    if (initialInviteCode.trim()) {
      setInviteSeed(initialInviteCode.trim());
      setShowJoin(true);
    }
  }, [initialInviteCode]);

  const activeCircle =
    circles.find((item) => item.id === selectedCircleId) ?? null;

  // Reset sub-tab when switching circles
  useEffect(() => {
    setDetailTab("overview");
  }, [selectedCircleId]);

  // Keep shared learning status synced strictly when opted in
  const activeCircleId = activeCircle?.id;
  const activeCircleType = activeCircle?.type;
  const activeShareProgress = activeCircle?.myShareProgress;
  const activeSnapshotDate = mySharedSnapshot.dateKey;
  const activeQualifiedToday = mySharedSnapshot.qualifiedToday;
  const activeDaysWeek = mySharedSnapshot.completedDaysThisWeek;
  const activeFocusLabel = mySharedSnapshot.focusAreaLabel;

  useEffect(() => {
    if (!activeCircleId || activeCircleType !== "learning" || !activeShareProgress) {
      return;
    }
    void onMutateCircle(activeCircleId, {
      action: "sync-my-progress",
      snapshot: {
        dateKey: activeSnapshotDate,
        qualifiedToday: activeQualifiedToday,
        completedDaysThisWeek: activeDaysWeek,
        focusAreaLabel: activeFocusLabel,
        updatedAt: new Date().toISOString(),
      },
    }).catch(() => {
      // Quiet background sync error should not block reading
    });
  }, [
    activeCircleId,
    activeCircleType,
    activeShareProgress,
    activeSnapshotDate,
    activeQualifiedToday,
    activeDaysWeek,
    activeFocusLabel,
    onMutateCircle,
  ]);

  const handleCopyInviteLink = useCallback(
    async (circle: AuthorizedCircleView) => {
      if (!circle.invite.code || typeof window === "undefined") {
        onNotice("Generate an active invite in Circle Settings first.", "error");
        return;
      }
      const url = new URL("/circles", window.location.origin);
      url.searchParams.set("invite", circle.invite.code);
      try {
        await navigator.clipboard.writeText(url.toString());
        setCopiedInviteId(circle.id);
        onNotice("Private invite link copied.", "success");
        setTimeout(() => setCopiedInviteId(null), 2000);
      } catch {
        onNotice(`Invite code ready: ${circle.invite.code}`, "success");
      }
    },
    [onNotice],
  );

  const runMutation = async (
    circleId: string,
    body: Record<string, unknown>,
    successMsg?: string,
  ) => {
    setIsMutating(true);
    try {
      const res = await onMutateCircle(circleId, body);
      if (successMsg) {
        onNotice(successMsg, "success");
      }
      return res;
    } catch (err) {
      onNotice(
        err instanceof Error ? err.message : "Could not update circle.",
        "error",
      );
      return null;
    } finally {
      setIsMutating(false);
    }
  };

  const persistenceBadge = !persistenceAvailable
    ? "Shared sync unavailable (missing persistence config)"
    : persistence === "redis"
      ? "Synced across devices"
      : "Local shared mode";

  // ---------------------------------------------------------------------------
  // Detail View (selected authorized circle)
  // ---------------------------------------------------------------------------
  if (activeCircle) {
    return (
      <div className={c.circlesRoot}>
        <div className={c.detailHeader}>
          <div className={c.detailTopBar}>
            <button
              type="button"
              className={c.ghostBtn}
              onClick={() => onSelectCircle(null)}
            >
              <ArrowLeft size={16} />
              <span>All Circles</span>
            </button>

            <div className={c.badgeRow}>
              <span className={c.badgePill}>
                <Lock size={12} /> Private Circle
              </span>
              <span className={c.badgePill}>
                {activeCircle.type === "khatam" ? "Khatam Circle" : "Learning Circle"}
              </span>
              {activeCircle.myRole === "owner" &&
              activeCircle.invite.status === "active" &&
              activeCircle.invite.code ? (
                <button
                  type="button"
                  className={c.secondaryBtn}
                  onClick={() => void handleCopyInviteLink(activeCircle)}
                >
                  {copiedInviteId === activeCircle.id ? (
                    <Check size={14} />
                  ) : (
                    <Link2 size={14} />
                  )}
                  <span>
                    {copiedInviteId === activeCircle.id ? "Invite Copied" : "Share Invite"}
                  </span>
                </button>
              ) : null}
              <button
                type="button"
                className={c.secondaryBtn}
                onClick={() => {
                  setEncourageError(null);
                  setShowEncourage(true);
                }}
              >
                <HeartHandshake size={14} />
                <span>Encourage</span>
              </button>
            </div>
          </div>

          <div className={c.detailTitleRow}>
            <div>
              <h1 className={c.editorialTitle}>{activeCircle.name}</h1>
              <p className={c.editorialSubtitle}>{activeCircle.goalLabel}</p>
              {activeCircle.description ? (
                <p className={c.metaText} style={{ marginTop: 4 }}>
                  {activeCircle.description}
                </p>
              ) : null}
            </div>
            <span className={c.metaText}>{persistenceBadge}</span>
          </div>

          <div className={c.tabBar} role="tablist" aria-label="Circle sections">
            <button
              type="button"
              role="tab"
              aria-selected={detailTab === "overview"}
              className={`${c.tabBtn} ${detailTab === "overview" ? c.tabBtnActive : ""}`}
              onClick={() => setDetailTab("overview")}
            >
              {activeCircle.type === "khatam" ? (
                <>
                  <BookOpen size={15} />
                  <span>30-Juz Khatam</span>
                </>
              ) : (
                <>
                  <Users size={15} />
                  <span>Overview</span>
                </>
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={detailTab === "members"}
              className={`${c.tabBtn} ${detailTab === "members" ? c.tabBtnActive : ""}`}
              onClick={() => setDetailTab("members")}
            >
              <Users size={15} />
              <span>Members ({activeCircle.members.length})</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={detailTab === "settings"}
              className={`${c.tabBtn} ${detailTab === "settings" ? c.tabBtnActive : ""}`}
              onClick={() => setDetailTab("settings")}
            >
              <Settings size={15} />
              <span>Settings</span>
            </button>
          </div>
        </div>

        {detailTab === "overview" ? (
          activeCircle.type === "khatam" ? (
            <>
              <KhatamAssignmentGrid
                circle={activeCircle}
                isBusy={isMutating}
                onClaimJuz={async (juzNumber, roundId) => {
                  await runMutation(
                    activeCircle.id,
                    { action: "khatam-claim", juzNumber, roundId },
                    `Claimed Juz ${juzNumber}.`,
                  );
                }}
                onReleaseJuz={async (juzNumber, roundId) => {
                  await runMutation(
                    activeCircle.id,
                    { action: "khatam-release", juzNumber, roundId },
                    `Released Juz ${juzNumber}.`,
                  );
                }}
                onCompleteJuz={async (juzNumber, roundId) => {
                  await runMutation(activeCircle.id, {
                    action: "khatam-complete",
                    juzNumber,
                    roundId,
                  });
                }}
                onStartNewRound={async () => {
                  await runMutation(
                    activeCircle.id,
                    { action: "khatam-new-round" },
                    "Started a new Khatam round.",
                  );
                }}
                onOpenJuzInStudio={onOpenJuzInStudio}
              />

              {activeCircle.encouragements.length > 0 &&
              !activeCircle.myEncouragementMuted ? (
                <section className={c.panel} aria-label="Recent encouragements">
                  <h3 className={c.panelTitle}>Circle Encouragements</h3>
                  <div className={c.memberList}>
                    {activeCircle.encouragements.slice(0, 6).map((item) => (
                      <div key={item.id} className={c.encouragementCard}>
                        <p className={c.encouragementText}>
                          &ldquo;{item.message}&rdquo;
                        </p>
                        <span className={c.metaText}>
                          From {item.fromInitials} · To {item.toLabel}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              ) : null}
            </>
          ) : (
            <LearningCircleProgress
              circle={activeCircle}
              isBusy={isMutating}
              onOpenHifzStudio={onOpenHifzStudio}
              onOpenEncourage={() => {
                setEncourageError(null);
                setShowEncourage(true);
              }}
              onToggleShareProgress={async (share) => {
                await runMutation(
                  activeCircle.id,
                  { action: "update-my-prefs", shareProgress: share },
                  share
                    ? "Daily completion status sharing enabled."
                    : "Participation status is now private.",
                );
              }}
            />
          )
        ) : null}

        {detailTab === "members" ? (
          <CircleMembers
            circle={activeCircle}
            isBusy={isMutating}
            onRemoveMember={async (handle) => {
              await runMutation(
                activeCircle.id,
                { action: "remove-member", targetMemberHandle: handle },
                "Member removed from circle.",
              );
            }}
            onTransferOwnership={async (handle) => {
              await runMutation(
                activeCircle.id,
                { action: "transfer-ownership", targetMemberHandle: handle },
                "Ownership transferred.",
              );
            }}
          />
        ) : null}

        {detailTab === "settings" ? (
          <CircleSettings
            circle={activeCircle}
            isBusy={isMutating}
            onUpdateMyPrefs={async (prefs) => {
              await runMutation(
                activeCircle.id,
                { action: "update-my-prefs", ...prefs },
                "Saved your circle preferences.",
              );
            }}
            onUpdateDetails={async (details) => {
              await runMutation(
                activeCircle.id,
                { action: "update-details", ...details },
                "Circle details updated.",
              );
            }}
            onRotateInvite={async () => {
              await runMutation(
                activeCircle.id,
                { action: "rotate-invite" },
                "Generated a new private invite code.",
              );
            }}
            onRevokeInvite={async () => {
              await runMutation(
                activeCircle.id,
                { action: "revoke-invite" },
                "Invite code revoked.",
              );
            }}
            onLeaveCircle={async () => {
              const res = await runMutation(
                activeCircle.id,
                { action: "leave-circle" },
                "You left the circle.",
              );
              if (res?.left) onSelectCircle(null);
            }}
            onDeleteCircle={async () => {
              const res = await runMutation(
                activeCircle.id,
                { action: "delete-circle" },
                "Circle deleted.",
              );
              if (res?.deleted) onSelectCircle(null);
            }}
            onCopyInviteLink={() => handleCopyInviteLink(activeCircle)}
          />
        ) : null}

        <EncouragementDialog
          open={showEncourage}
          circle={activeCircle}
          isSubmitting={isMutating}
          errorMessage={encourageError}
          onClose={() => setShowEncourage(false)}
          onSend={async ({ presetId, targetHandle }: { presetId: EncouragementPresetId; targetHandle: string | "all" }) => {
            setEncourageError(null);
            setIsMutating(true);
            try {
              await onMutateCircle(activeCircle.id, {
                action: "send-encouragement",
                presetId,
                targetHandle,
              });
              setShowEncourage(false);
              onNotice("Encouragement sent.", "success");
            } catch (err) {
              setEncourageError(
                err instanceof Error ? err.message : "Could not send encouragement.",
              );
            } finally {
              setIsMutating(false);
            }
          }}
        />
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // Circles Home
  // ---------------------------------------------------------------------------
  return (
    <div className={c.circlesRoot}>
      <header className={c.editorialHeader}>
        <div className={c.headerCopy}>
          <h1 className={c.editorialTitle}>Grow together.</h1>
          <p className={c.editorialSubtitle}>
            Make the Quran a shared part of your everyday life.
          </p>
        </div>

        {circles.length > 0 ? (
          <div className={c.headerActions}>
            <button
              type="button"
              className={c.secondaryBtn}
              disabled={!persistenceAvailable}
              onClick={() => {
                setInviteSeed("");
                setShowJoin(true);
              }}
            >
              <KeyRound size={15} />
              <span>Join with code</span>
            </button>

            <button
              type="button"
              className={c.primaryBtn}
              disabled={!persistenceAvailable}
              onClick={() => {
                setCreateError(null);
                setShowCreate(true);
              }}
            >
              <Plus size={16} />
              <span>Create circle</span>
            </button>
          </div>
        ) : null}
      </header>

      {!persistenceAvailable ? (
        <div className={`${c.noticeBanner} ${c.noticeBannerWarn}`} role="alert">
          <div>
            <strong>Shared Circles require persistent database setup in production.</strong>
            <div>
              Personal memorisation, Memory Lab, and Oasis continue working locally on your device,
              while shared group circles are temporarily disabled until configured.
            </div>
          </div>
        </div>
      ) : null}

      {unauthorizedCircleRequested ? (
        <div className={c.noticeBanner} role="status">
          <div>
            <strong>Private circle access requires an invitation.</strong>
            <div>
              Ask the circle owner for an invitation code or invite link, then tap Join with code.
            </div>
          </div>
          <button
            type="button"
            className={c.secondaryBtn}
            onClick={() => {
              setInviteSeed("");
              setShowJoin(true);
            }}
          >
            Enter invite code
          </button>
        </div>
      ) : null}

      {loadError ? (
        <div className={`${c.noticeBanner} ${c.noticeBannerError}`} role="alert">
          <div>
            <strong>Unable to load your circles right now.</strong>
            <div>{loadError}</div>
          </div>
          <button
            type="button"
            className={c.secondaryBtn}
            onClick={() => void onRefresh()}
          >
            <RefreshCw size={14} />
            <span>Retry</span>
          </button>
        </div>
      ) : null}

      {isLoading && circles.length === 0 ? (
        <div className={c.circleGrid} aria-busy="true" aria-label="Loading circles">
          {[1, 2].map((key) => (
            <div key={key} className={c.circleCard} style={{ minHeight: 168, opacity: 0.65 }}>
              <span className={c.metaText}>Loading circle...</span>
            </div>
          ))}
        </div>
      ) : circles.length === 0 ? (
        <section className={c.emptyPanel} aria-label="Introduction to Circles">
          <h2 className={c.emptyTitle}>Private companionship around the Quran</h2>
          <p className={c.emptyCopy}>
            All circles are private and invitation-only, with no public leaderboards.
          </p>
          <p className={c.emptyCopy} style={{ fontSize: "0.86rem" }}>
            <strong>Khatam Circles</strong> coordinate claiming and completing all 30 Juz together as a
            group. <strong>Learning Circles</strong> bring family or friends together around shared
            weekly memorisation or revision goals and encouragement.
          </p>
          <div className={c.headerActions}>
            <button
              type="button"
              className={c.primaryBtn}
              disabled={!persistenceAvailable}
              onClick={() => {
                setCreateError(null);
                setShowCreate(true);
              }}
            >
              <Plus size={15} />
              <span>Create your first circle</span>
            </button>
            <button
              type="button"
              className={c.secondaryBtn}
              disabled={!persistenceAvailable}
              onClick={() => {
                setInviteSeed("");
                setShowJoin(true);
              }}
            >
              <KeyRound size={15} />
              <span>Join with invitation code</span>
            </button>
          </div>
        </section>
      ) : (
        <div className={c.circleGrid}>
          {circles.map((item) => {
            const pct =
              item.type === "khatam"
                ? Math.round((item.stats.khatamCompletedCount / 30) * 100)
                : item.stats.memberCount > 0
                  ? Math.round(
                      (item.stats.sharedActiveTodayCount / item.stats.memberCount) * 100,
                    )
                  : 0;

            const personalNote =
              item.type === "khatam"
                ? item.stats.myAssignedJuz.length > 0
                  ? `Your assignment: Juz ${item.stats.myAssignedJuz.join(", ")}`
                  : item.stats.myCompletedJuzCount > 0
                    ? `You completed ${item.stats.myCompletedJuzCount} Juz this round`
                    : `${item.stats.khatamAvailableCount} Juz available to claim`
                : item.myShareProgress
                  ? "Sharing your daily status"
                  : "Private participation";

            return (
              <article key={item.id} className={c.circleCard}>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  <div className={c.cardTopRow}>
                    <div className={c.badgeRow}>
                      <span className={c.badgePill}>
                        <Lock size={11} /> Private
                      </span>
                      <span className={c.badgePill}>
                        {item.type === "khatam" ? "Khatam Circle" : "Learning Circle"}
                      </span>
                    </div>
                    <span className={c.metaText}>
                      {item.stats.memberCount} {item.stats.memberCount === 1 ? "member" : "members"}
                    </span>
                  </div>

                  <div>
                    <h2 className={c.circleName}>{item.name}</h2>
                    <p className={c.circleGoal}>{item.goalLabel}</p>
                  </div>

                  <div className={c.progressTrack} aria-hidden="true">
                    <div
                      className={`${c.progressFill} ${pct === 100 ? c.progressFillSuccess : ""}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className={c.metaText}>
                    {item.type === "khatam"
                      ? `${item.stats.khatamCompletedCount}/30 Juz completed · ${personalNote}`
                      : `${item.stats.sharedActiveTodayCount} shared active today · ${personalNote}`}
                  </div>
                </div>

                <div className={c.cardFooter}>
                  <span className={c.metaText}>
                    {item.myRole === "owner" ? "Owner" : "Member"}
                  </span>
                  <button
                    type="button"
                    className={c.secondaryBtn}
                    onClick={() => onSelectCircle(item.id)}
                  >
                    Open Circle
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <CreateCircleDialog
        open={showCreate}
        defaultDisplayName={defaultDisplayName}
        isSubmitting={isCreating}
        errorMessage={createError}
        onClose={() => setShowCreate(false)}
        onSubmit={async (payload) => {
          setIsCreating(true);
          setCreateError(null);
          try {
            const created = await onCreateCircle(payload);
            setShowCreate(false);
            onSelectCircle(created.id);
            onNotice(`Created private circle "${created.name}".`, "success");
          } catch (err) {
            setCreateError(
              err instanceof Error ? err.message : "Could not create circle.",
            );
          } finally {
            setIsCreating(false);
          }
        }}
      />

      <JoinCircleDialog
        open={showJoin}
        initialInviteCode={inviteSeed}
        defaultDisplayName={defaultDisplayName}
        onClose={() => setShowJoin(false)}
        onLookupInvite={onLookupInvite}
        onConfirmJoin={async (payload) => {
          const joined = await onJoinInvite(payload);
          setShowJoin(false);
          onSelectCircle(joined.circle.id);
          onNotice(
            joined.alreadyMember
              ? `Opened "${joined.circle.name}".`
              : `Joined "${joined.circle.name}".`,
            "success",
          );
        }}
        onOpenExistingCircle={(cid) => {
          setShowJoin(false);
          onSelectCircle(cid);
        }}
      />
    </div>
  );
}

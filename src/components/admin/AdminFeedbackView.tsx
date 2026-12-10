"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, Lock, LogOut, Plus, RefreshCw, Trash2 } from "lucide-react";

import type { ResearchAggregateSummary } from "@/lib/feedback/analytics";
import {
  DEFAULT_RESEARCH_ROUND,
  EXPLORABLE_FEATURES,
  ISSUE_SEVERITIES,
  ISSUE_STATUSES,
  OBSERVED_TASKS,
  SAFH_BUILD_VERSION,
  SEQ_PROMPT,
  type FeedbackSubmissionRecord,
  type IssueSeverity,
  type IssueStatus,
  type ObservedTaskId,
  type ObservedTaskRecord,
  type ResearchIssueRecord,
  type TaskOutcome,
} from "@/lib/feedback/constants";
import a from "./Admin.module.css";

type AdminTab = "overview" | "tasks" | "issues" | "qualitative";

interface AdminPayload {
  ok: boolean;
  persistence: string;
  aggregate: ResearchAggregateSummary;
  responses: Array<FeedbackSubmissionRecord & { hasContact?: boolean }>;
  tasks: ObservedTaskRecord[];
  issues: ResearchIssueRecord[];
}

export default function AdminFeedbackView() {
  const [authState, setAuthState] = useState<
    "checking" | "unconfigured" | "unauthenticated" | "authenticated"
  >("checking");
  const [passphrase, setPassphrase] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [payload, setPayload] = useState<AdminPayload | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState<AdminTab>("overview");
  const [filterRound, setFilterRound] = useState("");
  const [filterBuild, setFilterBuild] = useState("");

  // Observed task entry state
  const [taskParticipantId, setTaskParticipantId] = useState("");
  const [taskId, setTaskId] = useState<ObservedTaskId>("T01");
  const [taskOutcome, setTaskOutcome] = useState<TaskOutcome>("independent");
  const [taskDurationSec, setTaskDurationSec] = useState("");
  const [taskSeqScore, setTaskSeqScore] = useState("6");
  const [taskDifficulties, setTaskDifficulties] = useState("");
  const [taskNotes, setTaskNotes] = useState("");
  const [taskSaving, setTaskSaving] = useState(false);

  // Issue tracker state
  const [issueTitle, setIssueTitle] = useState("");
  const [issueArea, setIssueArea] = useState<string>(EXPLORABLE_FEATURES[1]);
  const [issueSeverity, setIssueSeverity] = useState<IssueSeverity>("P1");
  const [issueNotes, setIssueNotes] = useState("");
  const [issueSaving, setIssueSaving] = useState(false);

  const loadResearch = useCallback(async () => {
    setLoadError(null);
    try {
      const qs = new URLSearchParams();
      if (filterRound) qs.set("round", filterRound);
      if (filterBuild) qs.set("build", filterBuild);
      const url = `/api/admin/feedback${qs.toString() ? `?${qs.toString()}` : ""}`;
      const res = await fetch(url, { credentials: "include", cache: "no-store" });
      if (res.status === 503) {
        const j = (await res.json().catch(() => ({}))) as { code?: string; message?: string };
        if (j.code === "ADMIN_NOT_CONFIGURED") {
          setAuthState("unconfigured");
        } else {
          setAuthState("authenticated");
          setLoadError(j.message || "Persistent Redis storage unavailable.");
        }
        return;
      }
      if (res.status === 401) {
        setAuthState("unauthenticated");
        return;
      }
      const json = (await res.json()) as AdminPayload & { message?: string };
      if (!res.ok || !json.ok) {
        throw new Error(json.message || "Unable to load research analytics.");
      }
      setAuthState("authenticated");
      setPayload(json);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load dashboard.");
    }
  }, [filterRound, filterBuild]);

  useEffect(() => {
    void loadResearch();
  }, [loadResearch]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoggingIn(true);
    setLoginError(null);
    try {
      const res = await fetch("/api/admin/session", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ passphrase }),
      });
      const json = (await res.json().catch(() => ({}))) as { message?: string };
      if (res.status === 503) {
        setAuthState("unconfigured");
        return;
      }
      if (!res.ok) {
        throw new Error(json.message || "Invalid credentials.");
      }
      setPassphrase("");
      await loadResearch();
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : "Sign-in failed.");
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/session", { method: "DELETE", credentials: "include" });
    setPayload(null);
    setAuthState("unauthenticated");
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setTaskSaving(true);
    try {
      const res = await fetch("/api/admin/feedback/tasks", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          participantId: taskParticipantId.trim(),
          taskId,
          outcome: taskOutcome,
          durationSec: taskDurationSec ? Number(taskDurationSec) : undefined,
          seqScore:
            taskOutcome === "not_attempted" || !taskSeqScore
              ? undefined
              : Number(taskSeqScore),
          observedDifficulties: taskDifficulties.trim() || undefined,
          researcherNotes: taskNotes.trim() || undefined,
          buildVersion: SAFH_BUILD_VERSION,
          researchRound: filterRound || DEFAULT_RESEARCH_ROUND,
        }),
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(j.message || "Failed to save observed task.");
      }
      setTaskDurationSec("");
      setTaskDifficulties("");
      setTaskNotes("");
      await loadResearch();
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to save observed task.");
    } finally {
      setTaskSaving(false);
    }
  };

  const handleCreateIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    setIssueSaving(true);
    try {
      const res = await fetch("/api/admin/feedback/issues", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: issueTitle.trim(),
          featureArea: issueArea,
          severity: issueSeverity,
          notes: issueNotes.trim() || undefined,
          buildVersion: SAFH_BUILD_VERSION,
          researchRound: filterRound || DEFAULT_RESEARCH_ROUND,
        }),
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(j.message || "Failed to save issue.");
      }
      setIssueTitle("");
      setIssueNotes("");
      await loadResearch();
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to save issue.");
    } finally {
      setIssueSaving(false);
    }
  };

  const handlePatchIssue = async (
    issueId: string,
    patch: { status?: IssueStatus; incrementDuplicate?: boolean },
  ) => {
    await fetch("/api/admin/feedback/issues", {
      method: "PATCH",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ issueId, ...patch }),
    });
    await loadResearch();
  };

  const handleDeleteResponse = async (responseId: string) => {
    await fetch(`/api/admin/feedback?responseId=${encodeURIComponent(responseId)}`, {
      method: "DELETE",
      credentials: "include",
    });
    await loadResearch();
  };

  const exportUrl = (kind: "responses" | "sus" | "tasks" | "issues") => {
    const qs = new URLSearchParams({ export: kind });
    if (filterRound) qs.set("round", filterRound);
    if (filterBuild) qs.set("build", filterBuild);
    return `/api/admin/feedback?${qs.toString()}`;
  };

  if (authState === "checking") {
    return (
      <div className={a.adminRoot}>
        <section className={a.panel}>
          <p className={a.sub}>Verifying administrator session...</p>
        </section>
      </div>
    );
  }

  if (authState === "unconfigured") {
    return (
      <div className={a.adminRoot}>
        <section className={a.panel}>
          <h1 className={a.title}>Research Administration</h1>
          <p className={a.sub}>
            Server administrator authentication is not configured yet. Set{" "}
            <code>FEEDBACK_ADMIN_SECRET</code> or <code>ADMIN_QURAN_IDS</code> in server
            environment variables to enable protected research access.
          </p>
        </section>
      </div>
    );
  }

  if (authState === "unauthenticated") {
    return (
      <div className={a.adminRoot} style={{ maxWidth: 460 }}>
        <section className={a.panel}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--accent-primary)" }}>
            <Lock size={18} />
            <span className={a.sub}>Protected Research Dashboard</span>
          </div>
          <h1 className={a.title}>Administrator Sign-In</h1>
          <p className={a.sub}>
            Enter your server administrator passphrase, or sign in with an allowlisted Quran ID.
          </p>
          <form onSubmit={(e) => void handleLogin(e)} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <input
              type="password"
              required
              autoComplete="current-password"
              placeholder="Administrator passphrase"
              className={a.input}
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
            />
            {loginError ? <div className={a.errorBox}>{loginError}</div> : null}
            <button type="submit" className={a.btnPrimary} disabled={isLoggingIn}>
              {isLoggingIn ? "Signing in..." : "Sign in to Research Dashboard"}
            </button>
          </form>
        </section>
      </div>
    );
  }

  const agg = payload?.aggregate;

  return (
    <div className={a.adminRoot}>
      <header className={a.headerRow}>
        <div>
          <h1 className={a.title}>UX Research &amp; Beta Administration</h1>
          <p className={a.sub}>
            Storage: <strong>{payload?.persistence ?? "loading"}</strong> · Contact details excluded
            from default views &amp; CSV exports.
          </p>
        </div>

        <div className={a.actionRow}>
          <button type="button" className={a.btnSecondary} onClick={() => void loadResearch()}>
            <RefreshCw size={14} />
            <span>Refresh</span>
          </button>
          <button type="button" className={a.btnSecondary} onClick={() => void handleLogout()}>
            <LogOut size={14} />
            <span>Sign out</span>
          </button>
        </div>
      </header>

      {loadError ? <div className={a.errorBox}>{loadError}</div> : null}

      <div className={a.panel}>
        <div className={a.headerRow} style={{ paddingBottom: 12 }}>
          <div className={a.formGrid} style={{ flex: 1 }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <span className={a.metricLabel}>Research Round</span>
              <select
                className={a.select}
                value={filterRound}
                onChange={(e) => setFilterRound(e.target.value)}
              >
                <option value="">All rounds</option>
                {(agg?.availableRounds ?? []).map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>

            <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <span className={a.metricLabel}>Build Version</span>
              <select
                className={a.select}
                value={filterBuild}
                onChange={(e) => setFilterBuild(e.target.value)}
              >
                <option value="">All builds</option>
                {(agg?.availableBuilds ?? []).map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className={a.actionRow}>
            <a className={a.btnSecondary} href={exportUrl("responses")}>
              <Download size={14} /> <span>Responses CSV</span>
            </a>
            <a className={a.btnSecondary} href={exportUrl("sus")}>
              <Download size={14} /> <span>SUS CSV</span>
            </a>
            <a className={a.btnSecondary} href={exportUrl("tasks")}>
              <Download size={14} /> <span>Tasks CSV</span>
            </a>
            <a className={a.btnSecondary} href={exportUrl("issues")}>
              <Download size={14} /> <span>Issues CSV</span>
            </a>
          </div>
        </div>

        <div className={a.tabBar} role="tablist" aria-label="Research dashboard sections">
          {(
            [
              ["overview", "Overview & SUS"],
              ["tasks", `Observed Tasks (${payload?.tasks.length ?? 0})`],
              ["issues", `Issue Tracker (${payload?.issues.length ?? 0})`],
              ["qualitative", `Qualitative (${payload?.responses.length ?? 0})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              className={`${a.tabBtn} ${tab === key ? a.tabBtnActive : ""}`}
              onClick={() => setTab(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === "overview" && agg ? (
        <>
          <section className={a.metricGrid} aria-label="Overview statistics">
            <div className={a.metricCard}>
              <span className={a.metricValue}>{agg.uniqueParticipantCount}</span>
              <span className={a.metricLabel}>Unique Participants (pseudonymous)</span>
            </div>
            <div className={a.metricCard}>
              <span className={a.metricValue}>{agg.totalSubmissions}</span>
              <span className={a.metricLabel}>
                Total Submissions ({agg.quickCount} quick · {agg.researchCount} research)
              </span>
            </div>
            <div className={a.metricCard}>
              <span className={a.metricValue}>
                {agg.sus.meanScore !== null ? agg.sus.meanScore : "—"}
              </span>
              <span className={a.metricLabel}>
                Mean SUS (0–100, n={agg.sus.completeCount}; {agg.sus.incompleteCount} incomplete excluded)
              </span>
            </div>
            <div className={a.metricCard}>
              <span className={a.metricValue}>
                {agg.sus.medianScore !== null ? agg.sus.medianScore : "—"}
              </span>
              <span className={a.metricLabel}>Median SUS (0–100, n={agg.sus.completeCount})</span>
            </div>
            <div className={a.metricCard}>
              <span className={a.metricValue}>
                {agg.satisfaction.mean !== null ? `${agg.satisfaction.mean}/5` : "—"}
              </span>
              <span className={a.metricLabel}>Mean Satisfaction (n={agg.satisfaction.sampleSize})</span>
            </div>
          </section>

          <section className={a.panel} aria-label="Distributions and feature exploration">
            <h2 style={{ fontSize: "1rem", fontWeight: 600 }}>Feature Exploration &amp; Intention</h2>
            <div className={a.formGrid}>
              <div>
                <h3 className={a.metricLabel} style={{ marginBottom: 8 }}>
                  Satisfaction Distribution (n={agg.satisfaction.sampleSize})
                </h3>
                {[5, 4, 3, 2, 1].map((score) => {
                  const cnt = agg.satisfaction.distribution[score as 1 | 2 | 3 | 4 | 5];
                  const pct =
                    agg.satisfaction.sampleSize > 0
                      ? Math.round((cnt / agg.satisfaction.sampleSize) * 100)
                      : 0;
                  return (
                    <div key={score} className={a.barRow} style={{ marginBottom: 6 }}>
                      <span style={{ width: 28 }}>{score}/5</span>
                      <div className={a.barTrack}>
                        <div className={a.barFill} style={{ width: `${pct}%` }} />
                      </div>
                      <span style={{ width: 32, textAlign: "right" }}>{cnt}</span>
                    </div>
                  );
                })}
              </div>

              <div>
                <h3 className={a.metricLabel} style={{ marginBottom: 8 }}>
                  Stated Likelihood to Use Again (not retention, n={agg.returnIntention.sampleSize})
                </h3>
                {[5, 4, 3, 2, 1].map((score) => {
                  const cnt = agg.returnIntention.distribution[score as 1 | 2 | 3 | 4 | 5];
                  const pct =
                    agg.returnIntention.sampleSize > 0
                      ? Math.round((cnt / agg.returnIntention.sampleSize) * 100)
                      : 0;
                  return (
                    <div key={score} className={a.barRow} style={{ marginBottom: 6 }}>
                      <span style={{ width: 28 }}>{score}/5</span>
                      <div className={a.barTrack}>
                        <div className={a.barFill} style={{ width: `${pct}%` }} />
                      </div>
                      <span style={{ width: 32, textAlign: "right" }}>{cnt}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {agg.featureExplorationCounts.length > 0 ? (
              <div>
                <h3 className={a.metricLabel} style={{ marginBottom: 8 }}>Features Explored</h3>
                <div className={a.actionRow}>
                  {agg.featureExplorationCounts.map((row) => (
                    <span key={row.feature} className={a.btnSecondary} style={{ minHeight: 34, cursor: "default" }}>
                      {row.feature}: {row.count}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </section>

          <section className={a.panel} aria-label="Feature specific ratings">
            <h2 style={{ fontSize: "1rem", fontWeight: 600 }}>Feature-Specific Research Ratings (excluding N/A)</h2>
            <div className={a.tableWrap}>
              <table className={a.dataTable}>
                <thead>
                  <tr>
                    <th>Statement</th>
                    <th>Mean (1–5)</th>
                    <th>Valid n</th>
                    <th>N/A excluded</th>
                  </tr>
                </thead>
                <tbody>
                  {agg.featureRatings.map((row) => (
                    <tr key={row.key}>
                      <td>{row.label}</td>
                      <td>{row.meanScore !== null ? row.meanScore : "—"}</td>
                      <td>{row.sampleSize}</td>
                      <td>{row.naCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {agg.roundComparisons.length > 0 ? (
            <section className={a.panel} aria-label="Research round comparisons">
              <h2 style={{ fontSize: "1rem", fontWeight: 600 }}>Research Round Comparison</h2>
              <div className={a.tableWrap}>
                <table className={a.dataTable}>
                  <thead>
                    <tr>
                      <th>Round</th>
                      <th>Responses</th>
                      <th>SUS Complete (n)</th>
                      <th>Mean SUS</th>
                      <th>Mean Satisfaction</th>
                    </tr>
                  </thead>
                  <tbody>
                    {agg.roundComparisons.map((rc) => (
                      <tr key={rc.researchRound}>
                        <td>{rc.researchRound}</td>
                        <td>{rc.responseCount}</td>
                        <td>{rc.susCompleteCount}</td>
                        <td>{rc.susMean !== null ? rc.susMean : "—"}</td>
                        <td>{rc.satisfactionMean !== null ? `${rc.satisfactionMean} (n=${rc.satisfactionCount})` : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}
        </>
      ) : null}

      {tab === "tasks" && agg ? (
        <>
          <section className={a.panel} aria-label="Observed usability completion summary">
            <h2 style={{ fontSize: "1rem", fontWeight: 600 }}>
              Observed Task Summary (unattempted excluded from denominators)
            </h2>
            <div className={a.tableWrap}>
              <table className={a.dataTable}>
                <thead>
                  <tr>
                    <th>Task</th>
                    <th>Attempted (n)</th>
                    <th>Independent</th>
                    <th>Assisted</th>
                    <th>Failed</th>
                    <th>Mean SEQ (1–7)</th>
                    <th>Median Sec</th>
                  </tr>
                </thead>
                <tbody>
                  {agg.tasks.map((t) => (
                    <tr key={t.taskId}>
                      <td>
                        <strong>{t.taskId}</strong>: {t.title}
                      </td>
                      <td>
                        {t.attemptedCount} ({t.notAttemptedCount} not attempted)
                      </td>
                      <td>{t.independentRate !== null ? `${t.independentRate}%` : "—"}</td>
                      <td>{t.assistedRate !== null ? `${t.assistedRate}%` : "—"}</td>
                      <td>{t.failedRate !== null ? `${t.failedRate}%` : "—"}</td>
                      <td>{t.meanSeq !== null ? `${t.meanSeq} (n=${t.seqSampleSize})` : "—"}</td>
                      <td>{t.medianDurationSec !== null ? `${t.medianDurationSec}s` : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className={a.panel} aria-label="Manual observed task entry">
            <h2 style={{ fontSize: "1rem", fontWeight: 600 }}>Record Observed Task</h2>
            <form onSubmit={(e) => void handleCreateTask(e)} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div className={a.formGrid}>
                <label>
                  <span className={a.metricLabel}>Pseudonymous Participant ID *</span>
                  <input
                    required
                    minLength={2}
                    maxLength={64}
                    className={a.input}
                    placeholder="e.g. P01"
                    value={taskParticipantId}
                    onChange={(e) => setTaskParticipantId(e.target.value)}
                  />
                </label>
                <label>
                  <span className={a.metricLabel}>Task ID</span>
                  <select
                    className={a.select}
                    value={taskId}
                    onChange={(e) => setTaskId(e.target.value as ObservedTaskId)}
                  >
                    {OBSERVED_TASKS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.id} — {t.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className={a.metricLabel}>Outcome</span>
                  <select
                    className={a.select}
                    value={taskOutcome}
                    onChange={(e) => setTaskOutcome(e.target.value as TaskOutcome)}
                  >
                    <option value="independent">Independent</option>
                    <option value="assisted">Assisted</option>
                    <option value="failed">Failed</option>
                    <option value="not_attempted">Not attempted</option>
                  </select>
                </label>
                <label>
                  <span className={a.metricLabel}>Duration (seconds)</span>
                  <input
                    type="number"
                    min={0}
                    max={7200}
                    className={a.input}
                    value={taskDurationSec}
                    onChange={(e) => setTaskDurationSec(e.target.value)}
                  />
                </label>
                <label>
                  <span className={a.metricLabel}>SEQ: {SEQ_PROMPT}</span>
                  <select
                    className={a.select}
                    disabled={taskOutcome === "not_attempted"}
                    value={taskSeqScore}
                    onChange={(e) => setTaskSeqScore(e.target.value)}
                  >
                    {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                      <option key={n} value={n}>
                        {n} {n === 1 ? "(Very difficult)" : n === 7 ? "(Very easy)" : ""}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className={a.formGrid}>
                <input
                  type="text"
                  maxLength={800}
                  className={a.input}
                  placeholder="Observed difficulties (optional)"
                  value={taskDifficulties}
                  onChange={(e) => setTaskDifficulties(e.target.value)}
                />
                <input
                  type="text"
                  maxLength={800}
                  className={a.input}
                  placeholder="Researcher notes (optional)"
                  value={taskNotes}
                  onChange={(e) => setTaskNotes(e.target.value)}
                />
              </div>

              <div>
                <button type="submit" className={a.btnPrimary} disabled={taskSaving}>
                  <Plus size={15} /> <span>{taskSaving ? "Saving..." : "Log Observed Task"}</span>
                </button>
              </div>
            </form>
          </section>
        </>
      ) : null}

      {tab === "issues" ? (
        <>
          <section className={a.panel} aria-label="Log usability issue">
            <h2 style={{ fontSize: "1rem", fontWeight: 600 }}>Create Issue Entry</h2>
            <form onSubmit={(e) => void handleCreateIssue(e)} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div className={a.formGrid}>
                <input
                  required
                  minLength={3}
                  maxLength={140}
                  className={a.input}
                  placeholder="Issue summary (e.g. Tafsir drawer slow on slow network)"
                  value={issueTitle}
                  onChange={(e) => setIssueTitle(e.target.value)}
                />
                <select
                  className={a.select}
                  value={issueArea}
                  onChange={(e) => setIssueArea(e.target.value)}
                >
                  {EXPLORABLE_FEATURES.map((fName) => (
                    <option key={fName} value={fName}>
                      {fName}
                    </option>
                  ))}
                </select>
                <select
                  className={a.select}
                  value={issueSeverity}
                  onChange={(e) => setIssueSeverity(e.target.value as IssueSeverity)}
                >
                  {ISSUE_SEVERITIES.map((sev) => (
                    <option key={sev} value={sev}>
                      {sev}
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                maxLength={800}
                className={a.input}
                placeholder="Verification / reproduction notes (optional)"
                value={issueNotes}
                onChange={(e) => setIssueNotes(e.target.value)}
              />
              <div>
                <button type="submit" className={a.btnPrimary} disabled={issueSaving}>
                  <Plus size={15} /> <span>{issueSaving ? "Saving..." : "Add Issue"}</span>
                </button>
              </div>
            </form>
          </section>

          <section className={a.panel} aria-label="Tracked issues">
            <h2 style={{ fontSize: "1rem", fontWeight: 600 }}>Tracked Issues</h2>
            {(payload?.issues ?? []).length === 0 ? (
              <p className={a.sub}>No issues logged yet for this filter.</p>
            ) : (
              <div className={a.tableWrap}>
                <table className={a.dataTable}>
                  <thead>
                    <tr>
                      <th>Severity</th>
                      <th>Issue</th>
                      <th>Feature &amp; Build</th>
                      <th>Duplicates</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(payload?.issues ?? []).map((iss) => (
                      <tr key={iss.issueId}>
                        <td><strong>{iss.severity}</strong></td>
                        <td>
                          <div>{iss.title}</div>
                          {iss.notes ? <div className={a.metricLabel}>{iss.notes}</div> : null}
                        </td>
                        <td>
                          {iss.featureArea} · {iss.buildVersion}
                        </td>
                        <td>
                          <button
                            type="button"
                            className={a.btnSecondary}
                            style={{ minHeight: 34 }}
                            onClick={() => void handlePatchIssue(iss.issueId, { incrementDuplicate: true })}
                          >
                            {iss.duplicateCount} (+1)
                          </button>
                        </td>
                        <td>
                          <select
                            className={a.select}
                            style={{ minHeight: 36 }}
                            value={iss.status}
                            onChange={(e) =>
                              void handlePatchIssue(iss.issueId, {
                                status: e.target.value as IssueStatus,
                              })
                            }
                          >
                            {ISSUE_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}

      {tab === "qualitative" ? (
        <section className={a.panel} aria-label="Qualitative participant feedback">
          <h2 style={{ fontSize: "1rem", fontWeight: 600 }}>Qualitative Notes &amp; Retention Deletion</h2>
          {(payload?.responses ?? []).length === 0 ? (
            <p className={a.sub}>No submissions match this filter yet.</p>
          ) : (
            (payload?.responses ?? []).map((r) => (
              <article key={r.responseId} className={a.noteCard}>
                <div className={a.headerRow} style={{ paddingBottom: 8 }}>
                  <span className={a.metricLabel}>
                    {r.responseId} · {r.submissionKind} · {r.learnerType} ({r.deviceCategory}) ·{" "}
                    {r.buildVersion} / {r.researchRound}
                  </span>
                  <button
                    type="button"
                    className={a.btnDanger}
                    style={{ minHeight: 34, padding: "0 10px" }}
                    onClick={() => void handleDeleteResponse(r.responseId)}
                  >
                    <Trash2 size={13} /> <span>Delete</span>
                  </button>
                </div>
                {r.difficultyDescription ? (
                  <p>
                    <strong>Difficulties:</strong> {r.difficultyDescription}
                  </p>
                ) : null}
                {r.improvementSuggestion ? (
                  <p>
                    <strong>Suggestion:</strong> {r.improvementSuggestion}
                  </p>
                ) : null}
                {r.optionalBugReport ? (
                  <p>
                    <strong>Bug report:</strong> {r.optionalBugReport}
                  </p>
                ) : null}
              </article>
            ))
          )}
        </section>
      ) : null}
    </div>
  );
}

"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AppNav from "@/components/AppNav";
import MarkdownRenderer from "@/components/ui/MarkdownRenderer";
import type {
  ComprehensionChallenge,
  ProjectAnalysisRun,
  ProjectContribution,
  ProjectDefenceSession,
  ProjectLearningGap,
  ProjectMilestone,
  ProjectSnapshot,
  ProjectWorkspace,
  ReviewScope,
} from "@/lib/projects/types";
import {
  ArrowLeft,
  CheckCircle2,
  Dna,
  FileText,
  FolderGit2,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Wrench,
} from "lucide-react";

type WorkspaceTab = "overview" | "plan" | "review" | "understand" | "docs";

export default function ProjectWorkspaceDetailPage() {
  const params = useParams<{ id: string }>();
  const projectId = params?.id || "";

  const [tab, setTab] = useState<WorkspaceTab>("overview");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [project, setProject] = useState<ProjectWorkspace | null>(null);
  const [milestones, setMilestones] = useState<ProjectMilestone[]>([]);
  const [snapshot, setSnapshot] = useState<ProjectSnapshot | null>(null);
  const [analyses, setAnalyses] = useState<ProjectAnalysisRun[]>([]);
  const [defenceSessions, setDefenceSessions] = useState<ProjectDefenceSession[]>([]);
  const [gaps, setGaps] = useState<ProjectLearningGap[]>([]);
  const [contribution, setContribution] = useState<ProjectContribution | null>(null);
  const [challenges, setChallenges] = useState<ComprehensionChallenge[]>([]);

  // Repo sync inputs
  const [syncUrl, setSyncUrl] = useState("");
  const [uploadPath, setUploadPath] = useState("src/app.ts");
  const [uploadContent, setUploadContent] = useState("");
  const [syncing, setSyncing] = useState(false);

  // Scoped review state
  const [reviewScope, setReviewScope] = useState<ReviewScope>("full");
  const [reviewing, setReviewing] = useState(false);

  // Gap resolution explanations map
  const [gapAnswers, setGapAnswers] = useState<Record<string, string>>({});
  const [dnaStatus, setDnaStatus] = useState<string | null>(null);

  // Docs generator state
  const [docFormat, setDocFormat] = useState<"readme" | "academic_report" | "presentation_outline" | "demo_script">("readme");
  const [generatedDoc, setGeneratedDoc] = useState<{ title: string; markdown: string; evidenceWarnings: string[] } | null>(null);
  const [activeJob, setActiveJob] = useState<{ id: string; jobType: string; status: string; errorMessage?: string | null } | null>(null);

  useEffect(() => {
    if (!projectId) return;
    const controller = new AbortController();
    let active = true;
    (async () => {
      try {
        const res = await fetch(`/api/projects/${projectId}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const data = await res.json();
        if (!active) return;
        if (!res.ok) throw new Error(data.error || "Unable to load project workspace.");
        setProject(data.project);
        setSyncUrl(data.project?.repoUrl || "");
        setMilestones(data.milestones || []);
        setSnapshot(data.snapshot || null);
        setAnalyses(data.analyses || []);
        setDefenceSessions(data.defenceSessions || []);
        setGaps(data.learningGaps || []);
        setContribution(data.contribution || null);
        if (Array.isArray(data.jobs)) {
          const running = data.jobs.find((j: { status: string }) => j.status === "QUEUED" || j.status === "PROCESSING");
          if (running) setActiveJob(running);
        }
      } catch (e: unknown) {
        if (e instanceof Error && e.name === "AbortError") return;
        if (active) setError(e instanceof Error ? e.message : "Failed to load project.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
      controller.abort();
    };
  }, [projectId]);

  // Non-blocking background job poller so students can browse tabs freely while heavy analysis/repo sync runs
  const pollingJobId = activeJob && (activeJob.status === "QUEUED" || activeJob.status === "PROCESSING") ? activeJob.id : null;
  useEffect(() => {
    if (!pollingJobId || !projectId) return;
    const controller = new AbortController();
    let active = true;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/projects/${projectId}/jobs?jobId=${encodeURIComponent(pollingJobId)}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!active || !res.ok) return;
        const data = await res.json();
        const job = data.job;
        if (!job) return;
        setActiveJob(job);
        if (job.status === "COMPLETED") {
          if (job.jobType === "technical_review" && job.result?.analysis) {
            setAnalyses((prev) => [job.result.analysis, ...prev.filter((a) => a.id !== job.result.analysis.id)]);
            setStatusMsg("Background technical review completed.");
          } else if (job.jobType === "repo_sync" && job.result?.project) {
            setProject(job.result.project);
            if (job.result.snapshot) setSnapshot(job.result.snapshot);
            setStatusMsg(job.result.cachedUnchanged ? "Snapshot already matches latest commit." : "Background repository sync completed.");
          }
        } else if (job.status === "DEAD_LETTER" || job.status === "FAILED") {
          setError(job.errorMessage || "Background job failed safely; your existing snapshot is preserved.");
        }
      } catch {
        // Retry next interval
      }
    }, 1200);
    return () => {
      active = false;
      clearInterval(timer);
      controller.abort();
    };
  }, [pollingJobId, projectId]);

  const activeProjectId = project?.id;
  useEffect(() => {
    if (tab !== "understand" || !activeProjectId) return;
    const controller = new AbortController();
    let active = true;
    (async () => {
      try {
        const res = await fetch(`/api/projects/${activeProjectId}/understand`, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!active || !res.ok) return;
        const data = await res.json();
        if (active) setChallenges(data.challenges || []);
      } catch {
        // Ignore aborted tab switches
      }
    })();
    return () => {
      active = false;
      controller.abort();
    };
  }, [tab, activeProjectId]);

  const handleSyncRepo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSyncing(true);
    setError(null);
    setStatusMsg(null);
    try {
      const providedFiles =
        uploadContent.trim().length > 0
          ? [{ path: uploadPath.trim() || "src/main.ts", content: uploadContent }]
          : undefined;
      const res = await fetch(`/api/projects/${projectId}/sync-repo`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repoUrl: syncUrl.trim() || undefined,
          providedFiles,
          forceRefresh: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Repository sync failed.");
      setProject(data.project);
      setSnapshot(data.snapshot);
      setStatusMsg(data.cachedUnchanged ? "Snapshot already matches latest commit." : "Repository synced and context graph updated.");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Sync failed.");
    } finally {
      setSyncing(false);
    }
  };

  const handleToggleMilestone = async (m: ProjectMilestone) => {
    const nextStatus = m.status === "COMPLETED" ? "PENDING" : "COMPLETED";
    const res = await fetch(`/api/projects/${projectId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ toggleMilestoneId: m.id, milestoneStatus: nextStatus }),
    });
    if (res.ok) {
      const data = await res.json();
      setMilestones(data.milestones || []);
    }
  };

  const handleRunReview = async (asyncMode = false) => {
    if (reviewing) return;
    setReviewing(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scope: reviewScope, async: asyncMode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Review failed.");
      if (res.status === 202 && data.job) {
        setActiveJob(data.job);
        setStatusMsg(`Queued "${reviewScope}" review (${data.job.id}). You can continue browsing other tabs.`);
        return;
      }
      setAnalyses((prev) => [data.analysis, ...prev]);
      setStatusMsg(`Completed scoped "${reviewScope}" technical review.`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to run technical review.");
    } finally {
      setReviewing(false);
    }
  };

  const handleMarkFindingFixed = async (analysisId: string, findingId: string) => {
    const res = await fetch(`/api/projects/${projectId}/review`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "mark_fixed", analysisId, findingId }),
    });
    if (res.ok) {
      const data = await res.json();
      setAnalyses((prev) => prev.map((a) => (a.id === analysisId ? data.analysis : a)));
    }
  };

  const handleResolveGap = async (gapId: string) => {
    const explanation = gapAnswers[gapId] || "";
    const res = await fetch(`/api/projects/${projectId}/understand`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "resolve_gap", gapId, explanation }),
    });
    const data = await res.json();
    if (res.ok && data.gap) {
      setGaps((prev) => prev.map((g) => (g.id === gapId ? data.gap : g)));
      setStatusMsg(data.message);
    }
  };

  const handleSyncDna = async () => {
    const res = await fetch(`/api/projects/${projectId}/understand`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "sync_dna" }),
    });
    const data = await res.json();
    setDnaStatus(data.reason || "DNA sync checked.");
  };

  const handleGenerateDocs = async () => {
    const res = await fetch(`/api/projects/${projectId}/docs`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ format: docFormat }),
    });
    if (res.ok) {
      const data = await res.json();
      setGeneratedDoc(data.document);
    }
  };

  if (loading) {
    return (
      <div style={{ minHeight: "100vh", background: "#F6F5F1" }}>
        <AppNav role="student" />
        <div style={{ maxWidth: 1120, margin: "40px auto", padding: 24, fontSize: 14, color: "#667085" }}>
          Loading Project Intelligence workspace...
        </div>
      </div>
    );
  }

  if (!project) {
    return (
      <div style={{ minHeight: "100vh", background: "#F6F5F1" }}>
        <AppNav role="student" />
        <div style={{ maxWidth: 720, margin: "40px auto", padding: 24, background: "#FFFFFF", border: "1px solid #E4E1DA", borderRadius: 12 }}>
          <p style={{ color: "#C24141", fontWeight: 700 }}>{error || "Project workspace not found."}</p>
          <Link href="/student/projects" style={{ color: "#356AE6", fontSize: 13, fontWeight: 700 }}>
            ← Back to Project Lab
          </Link>
        </div>
      </div>
    );
  }

  const ctx = project.contextGraph;

  return (
    <div style={{ minHeight: "100vh", background: "#F6F5F1", color: "#17191C" }}>
      <AppNav role="student" />

      <main style={{ maxWidth: 1120, margin: "0 auto", padding: "24px 20px 64px", display: "flex", flexDirection: "column", gap: 20 }}>
        {/* Header Bar */}
        <div style={{ background: "#FFFFFF", border: "1px solid #E4E1DA", borderRadius: 12, padding: 20, display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 14 }}>
          <div>
            <Link href="/student/projects" style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12, color: "#667085", textDecoration: "none", fontWeight: 600, marginBottom: 8 }}>
              <ArrowLeft size={13} /> All Projects
            </Link>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <h1 style={{ fontSize: 21, fontWeight: 800, color: "#162A43", margin: 0 }}>{project.title}</h1>
              <span style={{ padding: "3px 9px", borderRadius: 5, background: "#F4F1FD", border: "1px solid #DCD4FA", color: "#5B3CC4", fontSize: 11, fontWeight: 700 }}>
                {project.domainType.replace(/_/g, " ")}
              </span>
              <span style={{ padding: "3px 9px", borderRadius: 5, background: "#EAF4EE", border: "1px solid #C8E4D3", color: "#2E7D5B", fontSize: 11, fontWeight: 700 }}>
                {project.stage.replace(/_/g, " ")}
              </span>
            </div>
            <p style={{ fontSize: 13, color: "#667085", margin: "6px 0 0", maxWidth: 740 }}>
              {project.problemStatement || "Add a problem statement to guide feasibility and technical reviews."}
            </p>
          </div>

          <Link
            href={`/student/projects/${project.id}/defence`}
            style={{ display: "inline-flex", alignItems: "center", gap: 7, padding: "10px 18px", borderRadius: 8, background: "#5B3CC4", color: "#FFFFFF", fontSize: 13, fontWeight: 700, textDecoration: "none", boxShadow: "0 2px 6px rgba(91,60,196,0.22)" }}
          >
            <Sparkles size={15} /> Launch Live Pitch &amp; Defence
          </Link>
        </div>

        {/* Background Job Banner + Status / Error */}
        {activeJob && (activeJob.status === "QUEUED" || activeJob.status === "PROCESSING") && (
          <div style={{ padding: "10px 14px", borderRadius: 8, background: "#EEF4FD", border: "1px solid #D2E0FB", color: "#1E4B9E", fontSize: 13, fontWeight: 600, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span>
              Background {activeJob.jobType.replace(/_/g, " ")} running ({activeJob.status}) — feel free to navigate other tabs while processing completes.
            </span>
            <span style={{ fontSize: 11, fontFamily: "monospace" }}>{activeJob.id}</span>
          </div>
        )}
        {statusMsg && (
          <div style={{ padding: "10px 14px", borderRadius: 8, background: "#EAF4EE", border: "1px solid #C8E4D3", color: "#2E7D5B", fontSize: 13, fontWeight: 600 }}>
            {statusMsg}
          </div>
        )}
        {error && (
          <div style={{ padding: "10px 14px", borderRadius: 8, background: "#FDF0F0", border: "1px solid #F6CACA", color: "#C24141", fontSize: 13, fontWeight: 600 }}>
            {error}
          </div>
        )}

        {/* Navigation Tabs */}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", borderBottom: "1px solid #E4E1DA", paddingBottom: 10 }}>
          {(
            [
              { id: "overview", label: "1. Context & Repo Sync", icon: FolderGit2 },
              { id: "plan", label: "2. Feasibility & Milestones", icon: CheckCircle2 },
              { id: "review", label: `3. Targeted Code Review (${analyses.length})`, icon: ShieldAlert },
              { id: "understand", label: `4. Comprehension, Gaps (${gaps.filter((g) => g.status !== "VERIFIED_RESOLVED").length}) & DNA`, icon: Wrench },
              { id: "docs", label: "5. Grounded Docs & Pitch Prep", icon: FileText },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "8px 13px",
                  borderRadius: 7,
                  border: active ? "1px solid #162A43" : "1px solid #E4E1DA",
                  background: active ? "#162A43" : "#FFFFFF",
                  color: active ? "#FFFFFF" : "#17191C",
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                <Icon size={14} />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: CONTEXT & REPO SYNC */}
        {tab === "overview" && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16 }}>
            <section style={{ background: "#FFFFFF", border: "1px solid #E4E1DA", borderRadius: 10, padding: 20, display: "flex", flexDirection: "column", gap: 12 }}>
              <h2 style={{ fontSize: 15, fontWeight: 800, color: "#162A43", margin: 0 }}>
                Distilled Project Context Graph
              </h2>
              <div style={{ fontSize: 12.5, color: "#475467", display: "flex", flexDirection: "column", gap: 8 }}>
                <div><strong>Languages:</strong> {ctx.languages?.join(", ") || "None observed yet"}</div>
                <div><strong>Frameworks:</strong> {ctx.frameworks?.join(", ") || "None observed yet"}</div>
                <div><strong>Databases:</strong> {ctx.databases?.join(", ") || "None observed yet"}</div>
                <div><strong>Testing Presence:</strong> {ctx.testingPresence}</div>
              </div>

              <div style={{ paddingTop: 10, borderTop: "1px solid #F0EFEA" }}>
                <div style={{ fontSize: 11.5, fontWeight: 800, color: "#2E7D5B", textTransform: "uppercase", marginBottom: 6 }}>
                  1. Verified Observations ({ctx.observedFacts?.length || 0})
                </div>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, color: "#17191C", lineHeight: 1.6 }}>
                  {(ctx.observedFacts || []).map((f, idx) => (
                    <li key={idx}>
                      {f.statement} {f.evidenceRef ? <code style={{ fontSize: 11, color: "#356AE6" }}>({f.evidenceRef})</code> : null}
                    </li>
                  ))}
                </ul>
              </div>

              {(ctx.inferredFacts || []).length > 0 && (
                <div style={{ paddingTop: 8, borderTop: "1px solid #F0EFEA" }}>
                  <div style={{ fontSize: 11.5, fontWeight: 800, color: "#5B3CC4", textTransform: "uppercase", marginBottom: 4 }}>
                    2. Technical Inferences
                  </div>
                  <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, color: "#475467", lineHeight: 1.55 }}>
                    {ctx.inferredFacts.map((f, idx) => (
                      <li key={idx}>{f.statement}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Extracted APIs, Schemas & End-to-End Flows */}
              {((ctx.apiEndpoints && ctx.apiEndpoints.length > 0) || (ctx.dbTables && ctx.dbTables.length > 0) || (ctx.dataFlowEdges && ctx.dataFlowEdges.length > 0)) && (
                <div style={{ padding: 12, borderRadius: 8, background: "#FAF9F6", border: "1px solid #E4E1DA", display: "flex", flexDirection: "column", gap: 8 }}>
                  <div style={{ fontSize: 11.5, fontWeight: 800, color: "#162A43", textTransform: "uppercase" }}>
                    Structural Code Graph Explorer
                  </div>
                  {ctx.apiEndpoints && ctx.apiEndpoints.length > 0 && (
                    <div style={{ fontSize: 12 }}>
                      <strong>Parsed Routes ({ctx.apiEndpoints.length}):</strong>
                      <div style={{ display: "flex", flexDirection: "column", gap: 4, marginTop: 4 }}>
                        {ctx.apiEndpoints.slice(0, 6).map((ep, i) => (
                          <div key={i} style={{ fontFamily: "monospace", fontSize: 11, color: "#162A43" }}>
                            {ep.method} {ep.path} · auth:{ep.hasAuthCheck ? "yes" : "no"} · tryCatch:{ep.hasTryCatch ? "yes" : "no"} ({ep.filePath})
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {ctx.dbTables && ctx.dbTables.length > 0 && (
                    <div style={{ fontSize: 12 }}>
                      <strong>Parsed Schema Tables:</strong> {ctx.dbTables.map((t) => `${t.name} [${t.columns.slice(0, 4).join(", ")}]`).join(" · ")}
                    </div>
                  )}
                  {ctx.dataFlowEdges && ctx.dataFlowEdges.length > 0 && (
                    <div style={{ fontSize: 12, color: "#475467" }}>
                      <strong>Data Flows:</strong> {ctx.dataFlowEdges.slice(0, 4).map((e) => `${e.from} -> ${e.to}`).join(" | ")}
                    </div>
                  )}
                  {ctx.errorHandlingCoverage && (
                    <div style={{ fontSize: 11.5, color: "#667085" }}>{ctx.errorHandlingCoverage.notes}</div>
                  )}
                </div>
              )}

              {(ctx.unknownClarifications || []).length > 0 && (
                <div style={{ padding: 10, borderRadius: 7, background: "#FDF6E9", border: "1px solid #F4DFBA" }}>
                  <div style={{ fontSize: 11.5, fontWeight: 800, color: "#B7791F", marginBottom: 4 }}>
                    5. Unverified / Untested Areas
                  </div>
                  <ul style={{ margin: 0, paddingLeft: 16, fontSize: 12, color: "#8C5D14" }}>
                    {ctx.unknownClarifications.map((u, idx) => (
                      <li key={idx}>{u}</li>
                    ))}
                  </ul>
                </div>
              )}
            </section>

            <section style={{ background: "#FFFFFF", border: "1px solid #E4E1DA", borderRadius: 10, padding: 20, display: "flex", flexDirection: "column", gap: 12 }}>
              <h2 style={{ fontSize: 15, fontWeight: 800, color: "#162A43", margin: 0 }}>
                Sync Code Changes (Adapts Context Automatically)
              </h2>
              <form onSubmit={handleSyncRepo} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <div>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Public GitHub URL</label>
                  <input
                    value={syncUrl}
                    onChange={(e) => setSyncUrl(e.target.value)}
                    placeholder="https://github.com/owner/repo"
                    style={{ width: "100%", padding: "8px 10px", borderRadius: 7, border: "1px solid #D1CDC4", fontSize: 13 }}
                  />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Or Update File Excerpt Directly</label>
                  <input
                    value={uploadPath}
                    onChange={(e) => setUploadPath(e.target.value)}
                    placeholder="src/schema.sql or src/server.ts"
                    style={{ width: "100%", padding: "7px 9px", borderRadius: 6, border: "1px solid #D1CDC4", fontSize: 12.5, marginBottom: 6 }}
                  />
                  <textarea
                    rows={4}
                    value={uploadContent}
                    onChange={(e) => setUploadContent(e.target.value)}
                    placeholder="Paste updated code/schema here to update Cognalyze's understanding immediately..."
                    style={{ width: "100%", padding: "7px 9px", borderRadius: 6, border: "1px solid #D1CDC4", fontSize: 12, fontFamily: "monospace" }}
                  />
                </div>
                <button
                  type="submit"
                  disabled={syncing}
                  style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "9px 14px", borderRadius: 7, border: "none", background: "#356AE6", color: "#FFFFFF", fontSize: 13, fontWeight: 700, cursor: "pointer" }}
                >
                  <RefreshCw size={14} className={syncing ? "animate-spin" : ""} />
                  {syncing ? "Inspecting Repository..." : "Sync Snapshot & Update Context"}
                </button>
              </form>

              {snapshot && (
                <div style={{ fontSize: 12, color: "#667085", paddingTop: 8, borderTop: "1px solid #F0EFEA" }}>
                  Active snapshot: <strong>{snapshot.commitSha.slice(0, 10)}</strong> · {snapshot.fileExcerpts.length} excerpts inspected across {snapshot.fileTree.length} tree paths.
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 2: FEASIBILITY & MILESTONES */}
        {tab === "plan" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {project.feasibilityReport && (
              <section style={{ background: "#FFFFFF", border: "1px solid #E4E1DA", borderRadius: 10, padding: 20 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
                  <h2 style={{ fontSize: 15, fontWeight: 800, color: "#162A43", margin: 0 }}>Feasibility Reality Check</h2>
                  <span style={{ padding: "3px 10px", borderRadius: 5, background: "#EEF4FD", color: "#356AE6", fontSize: 12, fontWeight: 700 }}>
                    {project.feasibilityReport.verdict.replace(/_/g, " ")} · Readiness {project.feasibilityReport.readinessScore}/100
                  </span>
                </div>
                <p style={{ fontSize: 13, color: "#475467", margin: "0 0 10px" }}>{project.feasibilityReport.rationale}</p>
                {project.feasibilityReport.recommendedScopeCuts.length > 0 && (
                  <div style={{ padding: 12, borderRadius: 7, background: "#FDF6E9", border: "1px solid #F4DFBA", fontSize: 12.5 }}>
                    <strong>Recommended Scope Reductions:</strong>
                    <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>
                      {project.feasibilityReport.recommendedScopeCuts.map((c, i) => <li key={i}>{c}</li>)}
                    </ul>
                  </div>
                )}
              </section>
            )}

            {project.scopePlan && (
              <section style={{ background: "#FFFFFF", border: "1px solid #E4E1DA", borderRadius: 10, padding: 20, fontSize: 13, lineHeight: 1.6 }}>
                <h2 style={{ fontSize: 15, fontWeight: 800, color: "#162A43", margin: "0 0 10px" }}>
                  Proportional Technical Architecture Plan
                </h2>
                <div><strong>Style:</strong> {project.scopePlan.architectureStyle} — <em>{project.scopePlan.architectureReasoning}</em></div>
                <div style={{ marginTop: 8 }}><strong>Database Guidance:</strong> {project.scopePlan.databaseDesignNotes.join(" ")}</div>
                <div style={{ marginTop: 8 }}><strong>Testing Strategy:</strong> {project.scopePlan.testingStrategy.join("; ")}</div>
                {project.scopePlan.excludedOverengineeringNotes.length > 0 && (
                  <div style={{ marginTop: 8, color: "#2E7D5B" }}>
                    <strong>Intentionally Excluded:</strong> {project.scopePlan.excludedOverengineeringNotes.join(" ")}
                  </div>
                )}
              </section>
            )}

            <section style={{ background: "#FFFFFF", border: "1px solid #E4E1DA", borderRadius: 10, padding: 20 }}>
              <h2 style={{ fontSize: 15, fontWeight: 800, color: "#162A43", margin: "0 0 12px" }}>Execution Milestones</h2>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {milestones.map((m) => (
                  <div key={m.id} style={{ border: "1px solid #E4E1DA", borderRadius: 8, padding: 14, display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 700, color: "#162A43" }}>{m.title}</div>
                      <div style={{ fontSize: 12.5, color: "#667085", marginTop: 2 }}>{m.description}</div>
                      <ul style={{ margin: "6px 0 0", paddingLeft: 18, fontSize: 12, color: "#475467" }}>
                        {m.tasks.map((t, idx) => <li key={idx}>{t}</li>)}
                      </ul>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleToggleMilestone(m)}
                      style={{
                        padding: "6px 12px",
                        borderRadius: 6,
                        border: "1px solid #D1CDC4",
                        background: m.status === "COMPLETED" ? "#EAF4EE" : "#FFFFFF",
                        color: m.status === "COMPLETED" ? "#2E7D5B" : "#17191C",
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: "pointer",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {m.status === "COMPLETED" ? "✓ Completed" : "Mark Complete"}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* TAB 3: TARGETED CODE REVIEW */}
        {tab === "review" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <section style={{ background: "#FFFFFF", border: "1px solid #E4E1DA", borderRadius: 10, padding: 18, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {(["full", "security", "database", "api", "architecture", "ml", "testing"] as ReviewScope[]).map((sc) => (
                  <button
                    key={sc}
                    type="button"
                    onClick={() => setReviewScope(sc)}
                    style={{
                      padding: "6px 12px",
                      borderRadius: 6,
                      border: reviewScope === sc ? "1px solid #356AE6" : "1px solid #E4E1DA",
                      background: reviewScope === sc ? "#EEF4FD" : "#FFFFFF",
                      color: reviewScope === sc ? "#356AE6" : "#475467",
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: "pointer",
                      textTransform: "capitalize",
                    }}
                  >
                    {sc === "ml" ? "ML Rigor" : sc} Review
                  </button>
                ))}
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  type="button"
                  disabled={reviewing}
                  onClick={() => void handleRunReview(false)}
                  style={{ padding: "8px 16px", borderRadius: 7, border: "none", background: "#162A43", color: "#FFFFFF", fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}
                >
                  {reviewing ? "Analyzing..." : `Run Scoped "${reviewScope}" Review`}
                </button>
                <button
                  type="button"
                  disabled={reviewing}
                  onClick={() => void handleRunReview(true)}
                  style={{ padding: "8px 14px", borderRadius: 7, border: "1px solid #D1CDC4", background: "#FFFFFF", color: "#162A43", fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}
                >
                  Queue in Background
                </button>
              </div>
            </section>

            {analyses.map((run) => (
              <section key={run.id} style={{ background: "#FFFFFF", border: "1px solid #E4E1DA", borderRadius: 10, padding: 20, display: "flex", flexDirection: "column", gap: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap" }}>
                  <div style={{ fontSize: 14, fontWeight: 800, color: "#162A43" }}>
                    Scope: {run.reviewScope.toUpperCase()} {run.degradedMode ? "(Deterministic Only)" : ""}
                  </div>
                  <div style={{ fontSize: 12, color: "#667085" }}>{new Date(run.createdAt).toLocaleString()}</div>
                </div>
                <p style={{ fontSize: 13, color: "#475467", margin: 0 }}>{run.summary}</p>
                {run.rubricBreakdown && run.rubricBreakdown.length > 0 && (
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 8 }}>
                    {run.rubricBreakdown.map((rb, idx) => (
                      <div key={idx} style={{ padding: 10, borderRadius: 7, background: "#F6F5F1", border: "1px solid #E4E1DA" }}>
                        <div style={{ fontSize: 11.5, fontWeight: 700, color: "#162A43" }}>
                          {rb.criterion} ({rb.weightPercent}%)
                        </div>
                        <div style={{ fontSize: 16, fontWeight: 800, color: "#356AE6", margin: "2px 0" }}>{rb.scorePercent}/100</div>
                        <div style={{ fontSize: 11, color: "#667085" }}>{rb.evidenceNote}</div>
                      </div>
                    ))}
                  </div>
                )}
                {run.findings.map((f) => (
                  <div key={f.id} style={{ border: "1px solid #E4E1DA", borderRadius: 8, padding: 14, background: f.status === "verified_fixed" ? "#EAF4EE" : "#FAF9F6" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 6, flexWrap: "wrap" }}>
                      <span style={{ fontSize: 13, fontWeight: 800, color: "#162A43" }}>
                        [{f.severity.toUpperCase()}] {f.fixPriority ? `P${f.fixPriority} · ` : ""}{f.title}
                      </span>
                      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                        {f.provenanceBucket && (
                          <span style={{ fontSize: 10.5, fontWeight: 700, padding: "2px 7px", borderRadius: 4, background: "#EEF4FD", color: "#356AE6" }}>
                            {f.provenanceBucket.replace(/_/g, " ")}
                          </span>
                        )}
                        {f.status !== "verified_fixed" ? (
                          <button
                            type="button"
                            onClick={() => void handleMarkFindingFixed(run.id, f.id)}
                            style={{ padding: "4px 10px", borderRadius: 5, border: "1px solid #C8E4D3", background: "#FFFFFF", color: "#2E7D5B", fontSize: 11.5, fontWeight: 700, cursor: "pointer" }}
                          >
                            Mark Fixed
                          </button>
                        ) : (
                          <span style={{ fontSize: 11.5, fontWeight: 700, color: "#2E7D5B" }}>✓ Verified Fixed</span>
                        )}
                      </div>
                    </div>
                    <div style={{ fontSize: 12, color: "#667085", marginBottom: 4 }}>
                      <strong>Evidence:</strong> <code>{f.evidenceRef}</code> ({f.origin}{f.confidence ? `, confidence: ${f.confidence}` : ""})
                    </div>
                    <div style={{ fontSize: 12.5, color: "#17191C" }}>{f.explanation}</div>
                    {f.whatBreaksInProd && (
                      <div style={{ fontSize: 12, color: "#B7791F", marginTop: 4 }}>
                        <strong>Failure Impact:</strong> {f.whatBreaksInProd}
                      </div>
                    )}
                    <div style={{ fontSize: 12.5, color: "#2E7D5B", marginTop: 4 }}>
                      <strong>Fix First:</strong> {f.suggestedImprovement}
                    </div>
                    <div style={{ fontSize: 11.5, color: "#475467", marginTop: 3 }}>
                      <strong>How to Verify:</strong> {f.verificationMethod}
                    </div>
                  </div>
                ))}
                {run.limitations.length > 0 && (
                  <div style={{ fontSize: 12, color: "#667085" }}>
                    <strong>Limitations:</strong> {run.limitations.join(" · ")}
                  </div>
                )}
              </section>
            ))}
          </div>
        )}

        {/* TAB 4: COMPREHENSION, TEAM & LEARNING GAPS + DNA SYNC */}
        {tab === "understand" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <section style={{ background: "#FFFFFF", border: "1px solid #E4E1DA", borderRadius: 10, padding: 20, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
              <div>
                <h2 style={{ fontSize: 15, fontWeight: 800, color: "#162A43", margin: "0 0 4px" }}>Student DNA Proof Sync</h2>
                <p style={{ fontSize: 12.5, color: "#667085", margin: 0 }}>
                  Syncing a repository alone grants <strong>Repo-Observed</strong> tier; completing a Project Defence elevates verified skills to <strong>Defence-Assessed</strong>.
                </p>
                {dnaStatus && <p style={{ fontSize: 12.5, color: "#2E7D5B", fontWeight: 700, margin: "6px 0 0" }}>{dnaStatus}</p>}
              </div>
              <button
                type="button"
                onClick={() => void handleSyncDna()}
                style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "9px 15px", borderRadius: 7, border: "none", background: "#162A43", color: "#FFFFFF", fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}
              >
                <Dna size={14} /> Sync Verified Evidence to Student DNA
              </button>
            </section>

            {contribution && (
              <section style={{ background: "#FFFFFF", border: "1px solid #E4E1DA", borderRadius: 10, padding: 20 }}>
                <h3 style={{ fontSize: 14, fontWeight: 800, color: "#162A43", margin: "0 0 6px" }}>Individual Contribution Evidence</h3>
                <div style={{ fontSize: 13, color: "#475467" }}>
                  <strong>Declared Role:</strong> {contribution.declaredRole} · <strong>Owned Modules:</strong>{" "}
                  {contribution.ownedModules.join(", ") || "None declared"}
                </div>
              </section>
            )}

            <section style={{ background: "#FFFFFF", border: "1px solid #E4E1DA", borderRadius: 10, padding: 20 }}>
              <h3 style={{ fontSize: 14, fontWeight: 800, color: "#162A43", margin: "0 0 10px" }}>
                Code-Grounded Understanding Checks ({challenges.length})
              </h3>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {challenges.map((c) => (
                  <div key={c.id} style={{ border: "1px solid #E4E1DA", borderRadius: 8, padding: 14 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "#5B3CC4", marginBottom: 4 }}>
                      {c.questionType.replace(/_/g, " ").toUpperCase()} · {c.targetFile}
                    </div>
                    <p style={{ fontSize: 13, fontWeight: 600, margin: "0 0 8px" }}>{c.prompt}</p>
                    <pre style={{ background: "#F6F5F1", padding: 10, borderRadius: 6, fontSize: 11.5, overflowX: "auto", margin: 0 }}>
                      {c.codeSnippet}
                    </pre>
                  </div>
                ))}
              </div>
            </section>

            <section style={{ background: "#FFFFFF", border: "1px solid #E4E1DA", borderRadius: 10, padding: 20 }}>
              <h3 style={{ fontSize: 14, fontWeight: 800, color: "#162A43", margin: "0 0 10px" }}>
                Continuous Remediation Loop ({gaps.length})
              </h3>
              {gaps.length === 0 ? (
                <p style={{ fontSize: 13, color: "#667085", margin: 0 }}>
                  No open remediation gaps yet. Complete a Pitch &amp; Defence session to identify specific technical blind spots.
                </p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {gaps.map((g) => (
                    <div key={g.id} style={{ border: "1px solid #E4E1DA", borderRadius: 8, padding: 14 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                        <strong style={{ fontSize: 13 }}>{g.topic}</strong>
                        <span style={{ fontSize: 11, fontWeight: 700, color: g.status === "VERIFIED_RESOLVED" ? "#2E7D5B" : "#B7791F" }}>
                          {g.status}
                        </span>
                      </div>
                      <p style={{ fontSize: 12.5, color: "#475467", margin: "0 0 6px" }}>{g.explanation}</p>
                      <p style={{ fontSize: 12.5, color: "#356AE6", margin: "0 0 8px" }}><strong>Action:</strong> {g.recommendedFix}</p>
                      {g.status !== "VERIFIED_RESOLVED" && (
                        <div style={{ display: "flex", gap: 8 }}>
                          <input
                            value={gapAnswers[g.id] || ""}
                            onChange={(e) => setGapAnswers((prev) => ({ ...prev, [g.id]: e.target.value }))}
                            placeholder={g.verificationPrompt}
                            style={{ flex: 1, padding: "7px 10px", borderRadius: 6, border: "1px solid #D1CDC4", fontSize: 12.5 }}
                          />
                          <button
                            type="button"
                            onClick={() => void handleResolveGap(g.id)}
                            style={{ padding: "7px 12px", borderRadius: 6, border: "none", background: "#2E7D5B", color: "#FFFFFF", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
                          >
                            Verify Explanation
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 5: GROUNDED DOCS */}
        {tab === "docs" && (
          <section style={{ background: "#FFFFFF", border: "1px solid #E4E1DA", borderRadius: 10, padding: 20, display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <select
                value={docFormat}
                onChange={(e) =>
                  setDocFormat(
                    e.target.value as "readme" | "academic_report" | "presentation_outline" | "demo_script"
                  )
                }
                style={{ padding: "8px 12px", borderRadius: 7, border: "1px solid #D1CDC4", fontSize: 13, background: "#FFFFFF" }}
              >
                <option value="readme">Grounded Project README</option>
                <option value="academic_report">Academic Project Report Outline</option>
                <option value="demo_script">5-Minute Live Demo &amp; Defence Script</option>
                <option value="presentation_outline">Presentation Deck Structure</option>
              </select>
              <button
                type="button"
                onClick={() => void handleGenerateDocs()}
                style={{ padding: "8px 16px", borderRadius: 7, border: "none", background: "#356AE6", color: "#FFFFFF", fontSize: 13, fontWeight: 700, cursor: "pointer" }}
              >
                Generate Evidence-Grounded Doc
              </button>
            </div>
            {generatedDoc && (
              <div style={{ border: "1px solid #E4E1DA", borderRadius: 8, padding: 16, background: "#FAF9F6" }}>
                <div style={{ fontSize: 11.5, color: "#B7791F", marginBottom: 10 }}>{generatedDoc.evidenceWarnings.join(" ")}</div>
                <MarkdownRenderer content={generatedDoc.markdown} />
              </div>
            )}
          </section>
        )}

        {/* Prior Defence Sessions Preview */}
        {defenceSessions.length > 0 && (
          <section style={{ background: "#FFFFFF", border: "1px solid #E4E1DA", borderRadius: 10, padding: 18 }}>
            <h3 style={{ fontSize: 14, fontWeight: 800, color: "#162A43", margin: "0 0 8px" }}>
              Recent Pitch &amp; Defence History ({defenceSessions.length})
            </h3>
            <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 12.5 }}>
              {defenceSessions.slice(0, 4).map((s) => (
                <div key={s.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 0", borderBottom: "1px solid #F0EFEA" }}>
                  <span>
                    <strong>{s.persona.replace(/_/g, " ")}</strong> · {s.simulationFocus.replace(/_/g, " ")} · {s.turns.filter((t) => t.role === "student").length} answers
                  </span>
                  <span style={{ fontWeight: 700, color: s.evaluationReport ? "#2E7D5B" : "#667085" }}>
                    {s.evaluationReport?.overallVerdict || s.status}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

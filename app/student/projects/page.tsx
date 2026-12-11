"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AppNav from "@/components/AppNav";
import type { ProjectWorkspace } from "@/lib/projects/types";
import type { ProblemDiscoveryOption } from "@/lib/projects/intelligence-engine";
import {
  Compass,
  FolderGit2,
  Sparkles,
  Trash2,
  ArrowRight,
  Lock,
  Upload,
} from "lucide-react";

const STAGE_STYLES: Record<string, { bg: string; color: string; border: string }> = {
  DISCOVERY: { bg: "#F4F1FD", color: "#5B3CC4", border: "#DCD4FA" },
  FEASIBILITY: { bg: "#FDF6E9", color: "#B7791F", border: "#F4DFBA" },
  PLANNING: { bg: "#EEF4FD", color: "#356AE6", border: "#D2E0FB" },
  BUILDING: { bg: "#EEF4FD", color: "#356AE6", border: "#D2E0FB" },
  REVIEWED: { bg: "#EAF4EE", color: "#2E7D5B", border: "#C8E4D3" },
  DEFENCE_VERIFIED: { bg: "#EAF4EE", color: "#2E7D5B", border: "#C8E4D3" },
};

export default function ProjectIntelligenceLabHubPage() {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectWorkspace[]>([]);
  const [loading, setLoading] = useState(true);
  const [unauthenticated, setUnauthenticated] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Entry mode: "discover" | "import"
  const [entryMode, setEntryMode] = useState<"import" | "discover">("import");

  // Import / Direct Project Form State
  const [title, setTitle] = useState("");
  const [problemStatement, setProblemStatement] = useState("");
  const [targetUsers, setTargetUsers] = useState("");
  const [repoUrl, setRepoUrl] = useState("");
  const [sampleFilePath, setSampleFilePath] = useState("src/index.ts");
  const [sampleFileCode, setSampleFileCode] = useState("");
  const [teamSize, setTeamSize] = useState(1);
  const [declaredRole, setDeclaredRole] = useState("Full-Stack Developer");
  const [ownedModulesRaw, setOwnedModulesRaw] = useState("");
  const [aiUsageDeclared, setAiUsageDeclared] = useState(false);
  const [academicYear, setAcademicYear] = useState("3rd Year");
  const [hoursPerWeek, setHoursPerWeek] = useState(10);
  const [submitting, setSubmitting] = useState(false);

  // Discovery State
  const [interestDomain, setInterestDomain] = useState("Backend & Distributed Systems");
  const [customIdea, setCustomIdea] = useState("");
  const [discovering, setDiscovering] = useState(false);
  const [discoveryOptions, setDiscoveryOptions] = useState<ProblemDiscoveryOption[]>([]);
  const [discoveryNote, setDiscoveryNote] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/projects?limit=30&offset=0", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!active) return;
        if (res.status === 401) {
          setUnauthenticated(true);
          return;
        }
        const data = await res.json();
        if (!active) return;
        if (!res.ok) throw new Error(data.error || "Unable to load projects.");
        setProjects(Array.isArray(data.projects) ? data.projects : []);
        setUnauthenticated(false);
      } catch (e: unknown) {
        if (e instanceof Error && e.name === "AbortError") return;
        if (active) setError(e instanceof Error ? e.message : "Failed to load Project Lab.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const handleDiscover = async (e: React.FormEvent) => {
    e.preventDefault();
    setDiscovering(true);
    setError(null);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "discover",
          interestDomain,
          academicYear,
          customIdea,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Discovery failed.");
      setDiscoveryOptions(Array.isArray(data.options) ? data.options : []);
      setDiscoveryNote(data.note || null);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Could not run problem discovery.");
    } finally {
      setDiscovering(false);
    }
  };

  const handleSelectDiscovered = (opt: ProblemDiscoveryOption) => {
    setTitle(opt.title);
    setProblemStatement(`${opt.problemExists}\n\nTarget MVP Scope: ${opt.realisticMvpScope}`);
    setTargetUsers(opt.whoExperiencesIt);
    setEntryMode("import");
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!title.trim()) {
      setError("Please enter a project title.");
      return;
    }
    setSubmitting(true);
    setError(null);
    const idempotencyKey = `create_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    try {
      const providedFiles =
        sampleFileCode.trim().length > 0
          ? [{ path: sampleFilePath.trim() || "src/main.ts", content: sampleFileCode }]
          : undefined;

      const res = await fetch("/api/projects", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          title: title.trim(),
          problemStatement: problemStatement.trim(),
          targetUsers: targetUsers.trim(),
          repoUrl: repoUrl.trim() || undefined,
          providedFiles,
          teamSize,
          declaredRole,
          ownedModules: ownedModulesRaw
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          aiUsageDeclared,
          academicYear,
          availableHoursPerWeek: hoursPerWeek,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to initialize project workspace.");
      router.push(`/student/projects/${data.project.id}`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Could not create project.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (projectId: string) => {
    const res = await fetch(`/api/projects/${projectId}`, { method: "DELETE" });
    if (res.ok) {
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
    }
  };

  return (
    <div style={{ minHeight: "100vh", backgroundColor: "#F6F5F1", color: "#17191C" }}>
      <AppNav role="student" />

      <main style={{ maxWidth: 1120, margin: "0 auto", padding: "28px 20px 64px", display: "flex", flexDirection: "column", gap: 24 }}>
        {/* Header */}
        <section style={{ backgroundColor: "#FFFFFF", border: "1px solid #E4E1DA", borderRadius: 12, padding: 24 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8, flexWrap: "wrap" }}>
            <span style={{ padding: "3px 10px", borderRadius: 6, background: "#F4F1FD", border: "1px solid #DCD4FA", color: "#5B3CC4", fontSize: 11, fontWeight: 700, textTransform: "uppercase" }}>
              Project Intelligence Lab
            </span>
            <span style={{ padding: "3px 10px", borderRadius: 6, background: "#EAF4EE", border: "1px solid #C8E4D3", color: "#2E7D5B", fontSize: 11, fontWeight: 700 }}>
              Evidence-First · Student DNA Connected
            </span>
          </div>
          <h1 style={{ fontSize: 24, fontWeight: 800, color: "#162A43", margin: "0 0 6px", letterSpacing: "-0.4px" }}>
            Build with purpose. Understand deeply. Defend honestly.
          </h1>
          <p style={{ fontSize: 13.5, color: "#667085", margin: 0, maxWidth: 780, lineHeight: 1.55 }}>
            Discover non-cliché problems fitted to your Student DNA, validate feasibility before wasting weeks, review actual code &amp; security boundaries, prove individual understanding, and rehearse college vivas or technical interview pitches.
          </p>
        </section>

        {unauthenticated ? (
          <section style={{ backgroundColor: "#FFFFFF", border: "1px solid #E4E1DA", borderRadius: 12, padding: 36, textAlign: "center" }}>
            <Lock size={28} style={{ color: "#356AE6", margin: "0 auto 12px" }} />
            <h2 style={{ fontSize: 18, fontWeight: 800, color: "#162A43", margin: "0 0 8px" }}>
              Sign in to access your Project Intelligence Lab
            </h2>
            <p style={{ fontSize: 13, color: "#667085", margin: "0 0 20px" }}>
              Your repositories, feasibility plans, defence transcripts, and Student DNA proof records are strictly isolated per student account.
            </p>
            <Link
              href="/login?redirect=/student/projects"
              style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "10px 20px", borderRadius: 8, backgroundColor: "#162A43", color: "#FFFFFF", fontWeight: 700, fontSize: 13, textDecoration: "none" }}
            >
              Sign In to Cognalyze
            </Link>
          </section>
        ) : (
          <>
            {error && (
              <div style={{ padding: "12px 16px", borderRadius: 8, backgroundColor: "#FDF0F0", border: "1px solid #F6CACA", color: "#C24141", fontSize: 13, fontWeight: 600 }}>
                {error}
              </div>
            )}

            {/* Existing Workspaces */}
            <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                <h2 style={{ fontSize: 16, fontWeight: 800, color: "#162A43", margin: 0 }}>
                  Your Active Projects ({projects.length})
                </h2>
              </div>

              {loading ? (
                <div style={{ background: "#FFFFFF", border: "1px solid #E4E1DA", borderRadius: 10, padding: 24, fontSize: 13, color: "#667085" }}>
                  Loading project workspaces...
                </div>
              ) : projects.length === 0 ? (
                <div style={{ background: "#FFFFFF", border: "1px dashed #D1CDC4", borderRadius: 10, padding: 24, fontSize: 13, color: "#667085" }}>
                  No projects initialized yet. Start by importing an existing GitHub repo/code bundle or discovering a problem below.
                </div>
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(310px, 1fr))", gap: 14 }}>
                  {projects.map((proj) => {
                    const st = STAGE_STYLES[proj.stage] || STAGE_STYLES.BUILDING;
                    return (
                      <div key={proj.id} style={{ background: "#FFFFFF", border: "1px solid #E4E1DA", borderRadius: 10, padding: 18, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 12 }}>
                        <div>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 8 }}>
                            <span style={{ padding: "2px 8px", borderRadius: 5, fontSize: 10.5, fontWeight: 700, background: st.bg, color: st.color, border: `1px solid ${st.border}` }}>
                              {proj.stage.replace(/_/g, " ")}
                            </span>
                            <span style={{ fontSize: 11, color: "#667085", fontWeight: 600 }}>
                              {proj.domainType.replace(/_/g, " ")}
                            </span>
                          </div>
                          <h3 style={{ fontSize: 15, fontWeight: 800, color: "#162A43", margin: "0 0 6px" }}>{proj.title}</h3>
                          <p style={{ fontSize: 12.5, color: "#667085", margin: 0, lineHeight: 1.5, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                            {proj.problemStatement || "Problem statement pending clarification"}
                          </p>
                          <div style={{ marginTop: 10, display: "flex", gap: 6, flexWrap: "wrap" }}>
                            {(proj.contextGraph?.languages || []).slice(0, 3).map((lang) => (
                              <span key={lang} style={{ fontSize: 11, padding: "2px 7px", borderRadius: 4, background: "#F0EFEA", color: "#17191C", fontWeight: 600 }}>
                                {lang}
                              </span>
                            ))}
                            {proj.lastCommitSha && (
                              <span style={{ fontSize: 11, padding: "2px 7px", borderRadius: 4, background: "#EAF4EE", color: "#2E7D5B", fontWeight: 600 }}>
                                Snapshot: {proj.lastCommitSha.slice(0, 7)}
                              </span>
                            )}
                          </div>
                        </div>

                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingTop: 10, borderTop: "1px solid #F0EFEA", gap: 8 }}>
                          <div style={{ display: "flex", gap: 8 }}>
                            <Link
                              href={`/student/projects/${proj.id}`}
                              style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "6px 12px", borderRadius: 6, background: "#162A43", color: "#FFFFFF", fontSize: 12, fontWeight: 700, textDecoration: "none" }}
                            >
                              Workspace <ArrowRight size={13} />
                            </Link>
                            <Link
                              href={`/student/projects/${proj.id}/defence`}
                              style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "6px 12px", borderRadius: 6, background: "#F4F1FD", border: "1px solid #DCD4FA", color: "#5B3CC4", fontSize: 12, fontWeight: 700, textDecoration: "none" }}
                            >
                              Pitch &amp; Defence
                            </Link>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleDelete(proj.id)}
                            title="Delete project workspace"
                            style={{ border: "none", background: "transparent", color: "#98A2B3", cursor: "pointer", padding: 4 }}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Start New Project / Import Hub */}
            <section style={{ backgroundColor: "#FFFFFF", border: "1px solid #E4E1DA", borderRadius: 12, padding: 24 }}>
              <div style={{ display: "flex", gap: 8, marginBottom: 18, flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick={() => setEntryMode("import")}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "8px 14px",
                    borderRadius: 7,
                    fontSize: 12.5,
                    fontWeight: 700,
                    cursor: "pointer",
                    background: entryMode === "import" ? "#162A43" : "#F6F5F1",
                    color: entryMode === "import" ? "#FFFFFF" : "#17191C",
                    border: "1px solid #E4E1DA",
                  }}
                >
                  <FolderGit2 size={14} />
                  Start or Import Existing Project (GitHub / Code / Idea)
                </button>
                <button
                  type="button"
                  onClick={() => setEntryMode("discover")}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "8px 14px",
                    borderRadius: 7,
                    fontSize: 12.5,
                    fontWeight: 700,
                    cursor: "pointer",
                    background: entryMode === "discover" ? "#5B3CC4" : "#F6F5F1",
                    color: entryMode === "discover" ? "#FFFFFF" : "#17191C",
                    border: "1px solid #E4E1DA",
                  }}
                >
                  <Compass size={14} />
                  Discover Real-World Problems First
                </button>
              </div>

              {entryMode === "discover" ? (
                <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                  <form onSubmit={handleDiscover} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
                    <div>
                      <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Domain Focus</label>
                      <input
                        value={interestDomain}
                        onChange={(e) => setInterestDomain(e.target.value)}
                        placeholder="e.g. FinTech APIs, Healthcare ML, Campus Ops"
                        style={{ width: "100%", padding: "8px 10px", borderRadius: 7, border: "1px solid #D1CDC4", fontSize: 13 }}
                      />
                    </div>
                    <div>
                      <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Academic Level</label>
                      <select
                        value={academicYear}
                        onChange={(e) => setAcademicYear(e.target.value)}
                        style={{ width: "100%", padding: "8px 10px", borderRadius: 7, border: "1px solid #D1CDC4", fontSize: 13, background: "#FFFFFF" }}
                      >
                        <option>1st Year</option>
                        <option>2nd Year</option>
                        <option>3rd Year</option>
                        <option>4th Year / Capstone</option>
                      </select>
                    </div>
                    <div>
                      <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Optional Starting Thought</label>
                      <input
                        value={customIdea}
                        onChange={(e) => setCustomIdea(e.target.value)}
                        placeholder="Optional problem you observed..."
                        style={{ width: "100%", padding: "8px 10px", borderRadius: 7, border: "1px solid #D1CDC4", fontSize: 13 }}
                      />
                    </div>
                    <div style={{ display: "flex", alignItems: "flex-end" }}>
                      <button
                        type="submit"
                        disabled={discovering}
                        style={{ width: "100%", padding: "9px 14px", borderRadius: 7, border: "none", background: "#5B3CC4", color: "#FFFFFF", fontSize: 13, fontWeight: 700, cursor: "pointer" }}
                      >
                        {discovering ? "Researching Problems..." : "Find Real Problems"}
                      </button>
                    </div>
                  </form>

                  {discoveryNote && (
                    <div style={{ fontSize: 12, color: "#667085" }}>{discoveryNote}</div>
                  )}

                  {discoveryOptions.length > 0 && (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: 14 }}>
                      {discoveryOptions.map((opt) => (
                        <div key={opt.id} style={{ border: "1px solid #E4E1DA", borderRadius: 9, padding: 16, background: "#FAF9F6", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 10 }}>
                          <div style={{ fontSize: 12.5, lineHeight: 1.5, display: "flex", flexDirection: "column", gap: 6 }}>
                            <div style={{ fontSize: 11, fontWeight: 700, color: "#5B3CC4" }}>{opt.domain}</div>
                            <div style={{ fontSize: 14, fontWeight: 800, color: "#162A43" }}>{opt.title}</div>
                            <div><strong>Problem:</strong> {opt.problemExists}</div>
                            <div><strong>Who suffers:</strong> {opt.whoExperiencesIt}</div>
                            <div><strong>Why current tools fail:</strong> {opt.whyExistingSolutionsFail}</div>
                            <div><strong>Realistic MVP:</strong> {opt.realisticMvpScope}</div>
                            {opt.unvalidatedAssumptions.length > 0 && (
                              <div style={{ color: "#B7791F", fontSize: 12 }}>
                                <strong>Unvalidated:</strong> {opt.unvalidatedAssumptions[0]}
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleSelectDiscovered(opt)}
                            style={{ padding: "7px 12px", borderRadius: 6, border: "none", background: "#162A43", color: "#FFFFFF", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
                          >
                            Use This Problem &amp; Scope Plan →
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <form onSubmit={handleCreateProject} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12 }}>
                    <div>
                      <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Project Title *</label>
                      <input
                        required
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="e.g. Campus Queue & Hostel Maintenance Tracker"
                        style={{ width: "100%", padding: "8px 10px", borderRadius: 7, border: "1px solid #D1CDC4", fontSize: 13 }}
                      />
                    </div>
                    <div>
                      <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Public GitHub Repo URL (Optional)</label>
                      <input
                        value={repoUrl}
                        onChange={(e) => setRepoUrl(e.target.value)}
                        placeholder="https://github.com/username/repo"
                        style={{ width: "100%", padding: "8px 10px", borderRadius: 7, border: "1px solid #D1CDC4", fontSize: 13 }}
                      />
                    </div>
                    <div>
                      <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Target Users</label>
                      <input
                        value={targetUsers}
                        onChange={(e) => setTargetUsers(e.target.value)}
                        placeholder="e.g. College students & hostel wardens"
                        style={{ width: "100%", padding: "8px 10px", borderRadius: 7, border: "1px solid #D1CDC4", fontSize: 13 }}
                      />
                    </div>
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Problem Statement &amp; Core Goal</label>
                    <textarea
                      rows={3}
                      value={problemStatement}
                      onChange={(e) => setProblemStatement(e.target.value)}
                      placeholder="Describe the real problem, why current solutions are insufficient, and what your implementation actually does..."
                      style={{ width: "100%", padding: "8px 10px", borderRadius: 7, border: "1px solid #D1CDC4", fontSize: 13 }}
                    />
                  </div>

                  <div style={{ padding: 12, borderRadius: 8, background: "#FAF9F6", border: "1px solid #E4E1DA" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 700, color: "#162A43", marginBottom: 8 }}>
                      <Upload size={13} /> Optional Key File / Code Excerpt (for Private/Local Projects)
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 10 }}>
                      <input
                        value={sampleFilePath}
                        onChange={(e) => setSampleFilePath(e.target.value)}
                        placeholder="src/app.py or package.json"
                        style={{ padding: "7px 9px", borderRadius: 6, border: "1px solid #D1CDC4", fontSize: 12.5, alignSelf: "start" }}
                      />
                      <textarea
                        rows={3}
                        value={sampleFileCode}
                        onChange={(e) => setSampleFileCode(e.target.value)}
                        placeholder="Paste key entry file, package.json, schema, or model pipeline if repo is private/local..."
                        style={{ padding: "7px 9px", borderRadius: 6, border: "1px solid #D1CDC4", fontSize: 12, fontFamily: "monospace" }}
                      />
                    </div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12 }}>
                    <div>
                      <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Team Size</label>
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={teamSize}
                        onChange={(e) => setTeamSize(Number(e.target.value) || 1)}
                        style={{ width: "100%", padding: "7px 9px", borderRadius: 7, border: "1px solid #D1CDC4", fontSize: 13 }}
                      />
                    </div>
                    <div>
                      <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Weekly Hours</label>
                      <input
                        type="number"
                        min={1}
                        max={60}
                        value={hoursPerWeek}
                        onChange={(e) => setHoursPerWeek(Number(e.target.value) || 10)}
                        style={{ width: "100%", padding: "7px 9px", borderRadius: 7, border: "1px solid #D1CDC4", fontSize: 13 }}
                      />
                    </div>
                    <div>
                      <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Your Role</label>
                      <input
                        value={declaredRole}
                        onChange={(e) => setDeclaredRole(e.target.value)}
                        style={{ width: "100%", padding: "7px 9px", borderRadius: 7, border: "1px solid #D1CDC4", fontSize: 13 }}
                      />
                    </div>
                    <div>
                      <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Owned Modules (comma-separated)</label>
                      <input
                        value={ownedModulesRaw}
                        onChange={(e) => setOwnedModulesRaw(e.target.value)}
                        placeholder="auth, schema, ML pipeline"
                        style={{ width: "100%", padding: "7px 9px", borderRadius: 7, border: "1px solid #D1CDC4", fontSize: 13 }}
                      />
                    </div>
                  </div>

                  <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, color: "#475467", cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={aiUsageDeclared}
                      onChange={(e) => setAiUsageDeclared(e.target.checked)}
                    />
                    <span>
                      I used AI coding assistants (Cursor/ChatGPT/Copilot) while building —{" "}
                      <strong>zero penalty</strong>; Cognalyze focuses on verifying your actual understanding.
                    </span>
                  </label>

                  <div>
                    <button
                      type="submit"
                      disabled={submitting}
                      style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "10px 20px", borderRadius: 8, border: "none", background: "#356AE6", color: "#FFFFFF", fontSize: 13.5, fontWeight: 700, cursor: "pointer" }}
                    >
                      <Sparkles size={15} />
                      {submitting ? "Building Context & Feasibility Plan..." : "Initialize Project Workspace"}
                    </button>
                  </div>
                </form>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}

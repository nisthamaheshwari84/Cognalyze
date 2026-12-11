"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  Clock,
  FileText,
  History,
  Layers,
  ShieldCheck,
  Sparkles,
  Target,
  Upload,
  Wrench,
} from "lucide-react";
import AppNav from "@/components/AppNav";
import ResumeBuilderView from "@/components/resume/ResumeBuilderView";
import type {
  CompetitiveResumeIntelligenceReport,
  DimensionScoreCard,
  ImprovementTask,
  PersistedResumeVersion,
} from "@/lib/resume/intelligence/types";

export type UnifiedResumeTab =
  | "my-resume"
  | "analyze"
  | "optimize"
  | "role-match"
  | "improvement"
  | "history";

interface RadarOpportunityOption {
  opportunityId: string;
  opportunity: {
    id: string;
    title: string;
    companyName: string;
    opportunityType?: string;
    requiredSkills?: string[];
  };
}

interface HistoryEntry {
  analysis_id: string;
  resume_version_id: string;
  target_role: string;
  audience_mode: string;
  report_status: string;
  overall_score: number;
  overall_coverage_pct: number;
  disagreements_count: number;
  models_used: string[];
  created_at: string;
  full_report: CompetitiveResumeIntelligenceReport;
}

const ROLE_OPTIONS = [
  "Software Engineer",
  "Backend Engineer",
  "Frontend Engineer",
  "Full Stack Developer",
  "AI / ML Engineer",
  "Generative AI Engineer",
  "Data Scientist",
  "Data Analyst",
  "DevOps / Cloud Engineer",
  "Cybersecurity Engineer",
  "Product Manager",
  "Finance / Business Analyst",
];

function mapSearchTab(raw: string | null): UnifiedResumeTab {
  if (!raw) return "my-resume";
  if (raw === "builder" || raw === "my-resume") return "my-resume";
  if (raw === "intelligence" || raw === "diagnostics" || raw === "ats" || raw === "analyze") return "analyze";
  if (raw === "optimize") return "optimize";
  if (raw === "role-match") return "role-match";
  if (raw === "improvement") return "improvement";
  if (raw === "history") return "history";
  return "my-resume";
}

function StatusBadge({ status }: { status: string }) {
  const s = status.toUpperCase();
  const palette =
    s === "VERIFIED" || s === "INDEPENDENTLY_VERIFIED" || s === "COMPLETED" || s === "PUBLISHED" || s === "ACCESSIBLE"
      ? { bg: "#ECFDF5", fg: "#065F46", bd: "#A7F3D0" }
      : s === "PARTIALLY_VERIFIED" || s === "DEMONSTRATED" || s === "PARTIAL" || s === "MEDIUM"
      ? { bg: "#F5F3FF", fg: "#5B21B6", bd: "#DDD6FE" }
      : s === "CONTRADICTED" || s === "FAILED" || s === "BLOCKED" || s === "HIGH"
      ? { bg: "#FEF2F2", fg: "#991B1B", bd: "#FECACA" }
      : { bg: "#FFFBEB", fg: "#92400E", bd: "#FDE68A" };

  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        padding: "2px 8px",
        borderRadius: 999,
        fontSize: 11,
        fontWeight: 600,
        background: palette.bg,
        color: palette.fg,
        border: `1px solid ${palette.bd}`,
      }}
    >
      {status.replace(/_/g, " ")}
    </span>
  );
}

export default function ResumeIntelligenceWorkspace() {
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const [prevTabParam, setPrevTabParam] = useState<string | null>(tabParam);
  const [activeTab, setActiveTab] = useState<UnifiedResumeTab>(() => mapSearchTab(tabParam));
  if (tabParam !== prevTabParam) {
    setPrevTabParam(tabParam);
    setActiveTab(mapSearchTab(tabParam));
  }
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  // Resume text & immutable versions
  const [resumeText, setResumeText] = useState("");
  const [versions, setVersions] = useState<PersistedResumeVersion[]>([]);
  const [selectedVersionId, setSelectedVersionId] = useState<string>("");
  const [parsingFile, setParsingFile] = useState(false);
  const [parsingJdPdf, setParsingJdPdf] = useState(false);

  // Analysis & Role Match controls
  const [audienceMode, setAudienceMode] = useState<"auto" | "student_fresher" | "experienced_pro">("auto");
  const [targetRole, setTargetRole] = useState("Software Engineer");
  const [jdText, setJdText] = useState("");
  const [jdPdfText, setJdPdfText] = useState("");
  const [jdUrl, setJdUrl] = useState("");
  const [selectedOpportunityId, setSelectedOpportunityId] = useState("");
  const [radarOpportunities, setRadarOpportunities] = useState<RadarOpportunityOption[]>([]);

  // Live Pipeline Status & Report
  const [analyzing, setAnalyzing] = useState(false);
  const [optimizing, setOptimizing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [report, setReport] = useState<CompetitiveResumeIntelligenceReport | null>(null);
  const [expandedDim, setExpandedDim] = useState<string | null>("technical_competency");
  const [activeStageNotice, setActiveStageNotice] = useState<string>("");

  // Optimizer output
  const [optimizedMarkdown, setOptimizedMarkdown] = useState("");
  const [clarificationAnswers, setClarificationAnswers] = useState<Record<string, string>>({});

  // History & Improvement Tasks
  const [historyList, setHistoryList] = useState<HistoryEntry[]>([]);
  const [improvementTasks, setImprovementTasks] = useState<ImprovementTask[]>([]);

  const loadHistoryAndVersions = useCallback(async () => {
    try {
      const res = await fetch("/api/resume-intelligence/history");
      if (!res.ok) return;
      const data = await res.json();
      if (data.success) {
        setVersions(Array.isArray(data.versions) ? data.versions : []);
        setHistoryList(Array.isArray(data.analyses) ? data.analyses : []);
        setImprovementTasks(Array.isArray(data.improvementTasks) ? data.improvementTasks : []);
        if (!resumeText && data.versions?.[0]?.parsed_text) {
          setResumeText(data.versions[0].parsed_text);
          setSelectedVersionId(data.versions[0].id);
        }
        if (!report && data.analyses?.[0]?.full_report) {
          setReport(data.analyses[0].full_report);
        }
      }
    } catch {
      // Non-fatal
    }
  }, [resumeText, report]);

  useEffect(() => {
    async function hydrate() {
      try {
        const sRes = await fetch("/api/auth/session");
        if (sRes.ok) {
          const sData = await sRes.json();
          if (sData.authenticated && sData.user?.id) {
            setIsAuthenticated(true);
            await loadHistoryAndVersions();
          }
        }
      } catch {
        // Guest fallback
      }
      try {
        const oppRes = await fetch("/api/opportunities?pageSize=25");
        if (oppRes.ok) {
          const oppData = await oppRes.json();
          if (Array.isArray(oppData.allMatches)) {
            setRadarOpportunities(oppData.allMatches.slice(0, 25));
          }
        }
      } catch {
        // Non-fatal
      }
    }
    hydrate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUploadResumeFile = async (file: File) => {
    setParsingFile(true);
    setErrorMsg(null);
    try {
      const fd = new FormData();
      fd.append("resume", file);
      const res = await fetch("/api/parse-resume", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok || !data.text) {
        throw new Error(data.userMessage || data.error || "Unable to extract text from document.");
      }
      setResumeText(data.text);
      if (isAuthenticated) {
        const verRes = await fetch("/api/resume-intelligence/versions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            parsedText: data.text,
            label: `Uploaded: ${file.name}`,
            isOriginal: versions.length === 0,
            sourceOrigin: "upload",
          }),
        });
        if (verRes.ok) {
          const verData = await verRes.json();
          if (verData.version?.id) setSelectedVersionId(verData.version.id);
          await loadHistoryAndVersions();
        }
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to parse resume file.");
    } finally {
      setParsingFile(false);
    }
  };

  const handleUploadJdPdf = async (file: File) => {
    setParsingJdPdf(true);
    setErrorMsg(null);
    try {
      const fd = new FormData();
      fd.append("resume", file);
      const res = await fetch("/api/parse-resume", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok || !data.text) {
        throw new Error(data.userMessage || "Could not extract text from uploaded JD PDF.");
      }
      setJdPdfText(data.text);
      setJdText(data.text);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "JD PDF parsing failed.");
    } finally {
      setParsingJdPdf(false);
    }
  };

  const runIntelligenceAnalysis = async (navigateToTab?: UnifiedResumeTab) => {
    if (!resumeText.trim() || resumeText.trim().length < 25) {
      setErrorMsg("Upload a readable resume or paste at least 25 characters of resume content before running analysis.");
      return;
    }
    setAnalyzing(true);
    setErrorMsg(null);
    setActiveStageNotice("Running Stage 1–6 multi-agent evaluation (Forensics, Evidence Check, Adversarial Review, Final Adjudication)...");

    try {
      const res = await fetch("/api/resume-intelligence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resumeText,
          resumeVersionId: selectedVersionId || undefined,
          targetRole,
          audienceMode,
          jdText,
          jdPdfText,
          jdUrl,
          opportunityId: selectedOpportunityId || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.competitiveReport) {
        throw new Error(data.error || "Multi-agent analysis failed.");
      }
      setReport(data.competitiveReport);
      setImprovementTasks(data.competitiveReport.improvement_roadmap || []);
      if (navigateToTab) setActiveTab(navigateToTab);
      if (isAuthenticated) {
        await loadHistoryAndVersions();
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Unable to complete analysis.");
    } finally {
      setAnalyzing(false);
      setActiveStageNotice("");
    }
  };

  const runOptimizer = async () => {
    if (!resumeText.trim() || resumeText.trim().length < 25) {
      setErrorMsg("Provide resume text first before running Optimization.");
      return;
    }
    setOptimizing(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/rewrite-resume", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resume: resumeText,
          jd: jdText,
          targetRole,
          saveVariant: isAuthenticated,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Optimization failed.");
      setOptimizedMarkdown(data.rewritten_resume || "");
      if (data.competitiveReport) {
        setReport(data.competitiveReport);
      }
      if (isAuthenticated) {
        await loadHistoryAndVersions();
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Optimization failed.");
    } finally {
      setOptimizing(false);
    }
  };

  const toggleTaskStatus = async (task: ImprovementTask) => {
    const nextStatus: ImprovementTask["status"] =
      task.status === "completed" ? "pending" : task.status === "in_progress" ? "completed" : "in_progress";
    setImprovementTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, status: nextStatus } : t)));
    if (isAuthenticated) {
      await fetch("/api/resume-intelligence/history", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId: task.id, status: nextStatus }),
      }).catch(() => {});
    }
  };

  const tabs: Array<{ id: UnifiedResumeTab; label: string; icon: React.ReactNode }> = [
    { id: "my-resume", label: "My Resume", icon: <FileText size={14} /> },
    { id: "analyze", label: "Analyze", icon: <Activity size={14} /> },
    { id: "optimize", label: "Optimize", icon: <Sparkles size={14} /> },
    { id: "role-match", label: "Role Match", icon: <Target size={14} /> },
    { id: "improvement", label: "Improvement Plan", icon: <Wrench size={14} /> },
    { id: "history", label: "Analysis History", icon: <History size={14} /> },
  ];

  const dimensionCards: DimensionScoreCard[] = report ? Object.values(report.scores.dimensions) : [];

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#FAF9F6",
        color: "#111827",
        fontFamily: "var(--font-inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif)",
      }}
    >
      <AppNav role="student" />

      {/* Header & Unified 6-Section Navigation */}
      <div style={{ background: "#FFFFFF", borderBottom: "1px solid #E5E7EB", padding: "18px 24px 0" }}>
        <div style={{ maxWidth: 1320, margin: "0 auto" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 14, marginBottom: 14 }}>
            <div>
              <div style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "#F5F3FF", color: "#6D28D9", padding: "3px 10px", borderRadius: 999, fontSize: 11, fontWeight: 700, letterSpacing: "0.04em", border: "1px solid #DDD6FE", marginBottom: 6 }}>
                <ShieldCheck size={12} /> COMPETITIVE 12-AGENT EVIDENCE ENGINE
              </div>
              <h1 style={{ fontSize: 24, fontWeight: 700, margin: 0, letterSpacing: "-0.02em", color: "#111827" }}>
                Resume &amp; Career Intelligence Workspace
              </h1>
              <p style={{ fontSize: 13, color: "#6B7280", margin: "4px 0 0" }}>
                Evidence before conclusions · Cross-agent adversarial critique · Deterministic 7-dimension scoring · Zero fabricated claims.
              </p>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <label
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  background: "#FFFFFF",
                  border: "1px solid #D1D5DB",
                  padding: "8px 14px",
                  borderRadius: 8,
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: parsingFile ? "wait" : "pointer",
                  color: "#111827",
                }}
              >
                <Upload size={14} color="#6D28D9" />
                {parsingFile ? "Extracting Resume..." : "Upload PDF / DOCX / Image"}
                <input
                  type="file"
                  accept=".pdf,.docx,.doc,.txt,.md,.png,.jpg,.jpeg,.webp"
                  style={{ display: "none" }}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUploadResumeFile(f);
                  }}
                />
              </label>

              <button
                type="button"
                disabled={analyzing || !resumeText.trim()}
                onClick={() => runIntelligenceAnalysis("analyze")}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  background: analyzing || !resumeText.trim() ? "#C4B5FD" : "#6D28D9",
                  color: "#FFFFFF",
                  border: "none",
                  padding: "8px 16px",
                  borderRadius: 8,
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: analyzing || !resumeText.trim() ? "not-allowed" : "pointer",
                }}
              >
                <Activity size={14} />
                {analyzing ? "Running 12-Agent Audit..." : "Run Multi-Agent Audit"}
              </button>
            </div>
          </div>

          <div style={{ display: "flex", gap: 6, overflowX: "auto" }}>
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "10px 14px",
                    border: "none",
                    borderBottom: active ? "2px solid #6D28D9" : "2px solid transparent",
                    background: active ? "#F5F3FF" : "transparent",
                    color: active ? "#6D28D9" : "#4B5563",
                    fontSize: 13,
                    fontWeight: active ? 700 : 500,
                    cursor: "pointer",
                    borderRadius: "6px 6px 0 0",
                    whiteSpace: "nowrap",
                  }}
                >
                  {tab.icon}
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Honest Error / Active Execution Banner */}
      <div style={{ maxWidth: 1320, margin: "16px auto 0", padding: "0 24px" }}>
        {errorMsg && (
          <div style={{ background: "#FEF2F2", border: "1px solid #FECACA", color: "#991B1B", borderRadius: 10, padding: "12px 16px", marginBottom: 14, display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 13 }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              <AlertTriangle size={16} /> {errorMsg}
            </span>
            <button type="button" onClick={() => setErrorMsg(null)} style={{ background: "none", border: "none", color: "#991B1B", cursor: "pointer", fontWeight: 700 }}>
              Dismiss
            </button>
          </div>
        )}
        {analyzing && activeStageNotice && (
          <div style={{ background: "#F5F3FF", border: "1px solid #DDD6FE", color: "#5B21B6", borderRadius: 10, padding: "12px 16px", marginBottom: 14, fontSize: 13, fontWeight: 500 }}>
            {activeStageNotice}
          </div>
        )}
      </div>

      {/* TAB A: MY RESUME (Preserves existing Builder + Live Editor + Immutable Version Vault) */}
      {activeTab === "my-resume" && (
        <div>
          {versions.length > 0 && (
            <div style={{ maxWidth: 1320, margin: "0 auto 14px", padding: "0 24px" }}>
              <div style={{ background: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: 10, padding: "12px 16px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: "#111827", display: "flex", alignItems: "center", gap: 8 }}>
                  <Layers size={15} color="#6D28D9" />
                  Immutable Version Vault ({versions.length} saved)
                </div>
                <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                  <select
                    value={selectedVersionId}
                    onChange={(e) => {
                      const v = versions.find((item) => item.id === e.target.value);
                      if (v) {
                        setSelectedVersionId(v.id);
                        setResumeText(v.parsed_text);
                      }
                    }}
                    style={{ border: "1px solid #D1D5DB", borderRadius: 6, padding: "6px 10px", fontSize: 12, background: "#FFFFFF" }}
                  >
                    {versions.map((v) => (
                      <option key={v.id} value={v.id}>
                        v{v.version_number}: {v.label} {v.is_original ? "(Original)" : ""}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setActiveTab("analyze")}
                    style={{ background: "#F5F3FF", color: "#6D28D9", border: "1px solid #DDD6FE", borderRadius: 6, padding: "6px 12px", fontSize: 12, fontWeight: 600, cursor: "pointer" }}
                  >
                    Analyze Active Version →
                  </button>
                </div>
              </div>
            </div>
          )}
          <ResumeBuilderView />
        </div>
      )}

      {/* TAB B: ANALYZE (12-Agent Evidence Report, Clickable 7D Scorecards, Disagreement Resolution) */}
      {activeTab === "analyze" && (
        <div style={{ maxWidth: 1320, margin: "0 auto", padding: "8px 24px 48px" }}>
          {/* Input & Target Configuration */}
          <div style={{ background: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: 12, padding: 20, marginBottom: 20 }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12, marginBottom: 12 }}>
              <div>
                <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#374151", marginBottom: 4 }}>
                  Candidate Framework
                </label>
                <select
                  value={audienceMode}
                  onChange={(e) => setAudienceMode(e.target.value as "auto" | "student_fresher" | "experienced_pro")}
                  style={{ width: "100%", border: "1px solid #D1D5DB", borderRadius: 8, padding: "8px 10px", fontSize: 13, background: "#FFFFFF" }}
                >
                  <option value="auto">Auto-Detect (Student vs Experienced)</option>
                  <option value="student_fresher">Student / Fresher (Projects &amp; Placement)</option>
                  <option value="experienced_pro">Experienced Professional (Tenure &amp; Ownership)</option>
                </select>
              </div>
              <div>
                <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#374151", marginBottom: 4 }}>
                  Target Role Framework
                </label>
                <select
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  style={{ width: "100%", border: "1px solid #D1D5DB", borderRadius: 8, padding: "8px 10px", fontSize: 13, background: "#FFFFFF" }}
                >
                  {ROLE_OPTIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#374151", marginBottom: 6 }}>
              Resume Text (Extracted automatically on file upload or paste directly)
            </label>
            <textarea
              value={resumeText}
              onChange={(e) => setResumeText(e.target.value)}
              rows={7}
              placeholder="Paste your resume text or use Upload PDF / DOCX above..."
              style={{ width: "100%", border: "1px solid #D1D5DB", borderRadius: 8, padding: 12, fontSize: 13, fontFamily: "inherit", resize: "vertical", marginBottom: 12 }}
            />
            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() => setActiveTab("role-match")}
                style={{ background: "#FFFFFF", border: "1px solid #D1D5DB", color: "#374151", borderRadius: 8, padding: "9px 14px", fontSize: 13, fontWeight: 600, cursor: "pointer" }}
              >
                Attach JD / Opportunity Radar Role
              </button>
              <button
                type="button"
                disabled={analyzing}
                onClick={() => runIntelligenceAnalysis()}
                style={{ background: "#6D28D9", color: "#FFFFFF", border: "none", borderRadius: 8, padding: "9px 18px", fontSize: 13, fontWeight: 600, cursor: analyzing ? "wait" : "pointer" }}
              >
                {analyzing ? "Evaluating..." : "Execute 6-Stage Competitive Audit"}
              </button>
            </div>
          </div>

          {report && (
            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
              {/* Quality Gate & Executive Summary */}
              <div style={{ background: "#FFFFFF", border: "1px solid #DDD6FE", borderRadius: 12, padding: 20 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 16 }}>
                  <div style={{ flex: 1, minWidth: 280 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
                      <StatusBadge status={report.quality_gate.status} />
                      <StatusBadge status={report.audience_mode} />
                      <span style={{ fontSize: 12, color: "#6B7280" }}>
                        {report.scores.overall_coverage_pct}% criteria assessable · Version: {report.scores.methodology_version}
                      </span>
                    </div>
                    <h2 style={{ fontSize: 18, fontWeight: 700, margin: "0 0 6px" }}>{report.executive_summary.target_role}</h2>
                    <p style={{ fontSize: 13, color: "#374151", margin: "0 0 10px" }}>{report.executive_summary.overall_assessment}</p>
                    <p style={{ fontSize: 12, color: "#6B7280", margin: 0 }}>{report.scores.statistical_calibration_note}</p>
                  </div>
                  <div style={{ textAlign: "right", background: "#F5F3FF", border: "1px solid #DDD6FE", borderRadius: 10, padding: "12px 18px" }}>
                    <div style={{ fontSize: 28, fontWeight: 800, color: "#6D28D9", lineHeight: 1 }}>{report.scores.overall_score}</div>
                    <div style={{ fontSize: 11, fontWeight: 600, color: "#5B21B6", marginTop: 4 }}>WEIGHTED EVIDENCE SCORE</div>
                  </div>
                </div>

                {report.executive_summary.dna_discrepancy_flags.length > 0 && (
                  <div style={{ marginTop: 12, background: "#FFFBEB", border: "1px solid #FDE68A", borderRadius: 8, padding: "10px 14px", fontSize: 12, color: "#92400E" }}>
                    <strong>Discrepancy Check:</strong> {report.executive_summary.dna_discrepancy_flags.join(" | ")}
                  </div>
                )}

                {report.quality_gate.warnings.length > 0 && (
                  <div style={{ marginTop: 10, fontSize: 12, color: "#6B7280" }}>
                    {report.quality_gate.warnings.map((w, i) => (
                      <div key={i}>• {w}</div>
                    ))}
                  </div>
                )}
              </div>

              {/* 7 Clickable Dimension Scorecards */}
              <div style={{ background: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: 12, padding: 20 }}>
                <h3 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 12px" }}>
                  7-Dimensional Deterministic Score Breakdown (Click any dimension to inspect criteria)
                </h3>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))", gap: 10, marginBottom: 14 }}>
                  {dimensionCards.map((dim) => {
                    const selected = expandedDim === dim.key;
                    return (
                      <button
                        key={dim.key}
                        type="button"
                        onClick={() => setExpandedDim(selected ? null : dim.key)}
                        style={{
                          textAlign: "left",
                          background: selected ? "#F5F3FF" : "#FAF9F6",
                          border: selected ? "1px solid #6D28D9" : "1px solid #E5E7EB",
                          borderRadius: 10,
                          padding: 12,
                          cursor: "pointer",
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <span style={{ fontSize: 20, fontWeight: 800, color: "#111827" }}>{dim.score}</span>
                          {selected ? <ChevronDown size={15} color="#6D28D9" /> : <ChevronRight size={15} color="#6B7280" />}
                        </div>
                        <div style={{ fontSize: 12, fontWeight: 700, color: "#111827", marginTop: 4 }}>{dim.label}</div>
                        <div style={{ fontSize: 11, color: "#6B7280", marginTop: 2 }}>
                          Coverage: {dim.assessed_count}/{dim.total_count} ({dim.coverage_pct}%)
                        </div>
                      </button>
                    );
                  })}
                </div>

                {expandedDim && report.scores.dimensions[expandedDim as keyof typeof report.scores.dimensions] && (() => {
                  const activeDim = report.scores.dimensions[expandedDim as keyof typeof report.scores.dimensions];
                  return (
                    <div style={{ background: "#FAF9F6", border: "1px solid #E5E7EB", borderRadius: 10, padding: 14 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
                        <strong style={{ fontSize: 14 }}>{activeDim.label} — Subcriteria Audit</strong>
                        <StatusBadge status={activeDim.confidence} />
                      </div>
                      <p style={{ fontSize: 12, color: "#4B5563", margin: "0 0 10px" }}>{activeDim.calculation_formula}</p>
                      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                        {activeDim.criteria.map((c) => (
                          <div key={c.criterion_id} style={{ background: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: 8, padding: 10, display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                            <div style={{ flex: 1 }}>
                              <div style={{ fontSize: 13, fontWeight: 600 }}>{c.name}</div>
                              <div style={{ fontSize: 12, color: "#6B7280", marginTop: 2 }}>{c.explanation}</div>
                            </div>
                            <div style={{ textAlign: "right" }}>
                              <StatusBadge status={c.status} />
                              <div style={{ fontSize: 12, fontWeight: 700, color: "#6D28D9", marginTop: 4 }}>
                                Rating: {c.evidence_rating}/5 (w={c.weight})
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Stage 1–6 Pipeline Status & Adversarial Disagreements */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16 }}>
                <div style={{ background: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: 12, padding: 20 }}>
                  <h3 style={{ fontSize: 15, fontWeight: 700, margin: "0 0 12px" }}>
                    Multi-Agent Consensus Protocol &amp; Adversarial Challenges ({report.disagreements.length})
                  </h3>
                  {report.disagreements.length === 0 ? (
                    <p style={{ fontSize: 13, color: "#6B7280" }}>
                      Adversarial Review Agent audited all Stage 1 conclusions with zero unresolved disputes.
                    </p>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                      {report.disagreements.map((d) => (
                        <div key={d.disagreement_id} style={{ border: "1px solid #FDE68A", background: "#FFFBEB", borderRadius: 8, padding: 12 }}>
                          <div style={{ display: "flex", justifyContent: "space-between", gap: 8, marginBottom: 4 }}>
                            <span style={{ fontSize: 11, fontWeight: 700, color: "#92400E" }}>
                              {d.challenger_agent} → {d.target_agent}
                            </span>
                            <StatusBadge status={d.resolution_outcome} />
                          </div>
                          <div style={{ fontSize: 12, fontWeight: 600, color: "#111827" }}>{d.challenge_reason}</div>
                          <div style={{ fontSize: 12, color: "#4B5563", marginTop: 4 }}>
                            <strong>Adjudication:</strong> {d.adjudicator_explanation}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div style={{ background: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: 12, padding: 20 }}>
                  <h3 style={{ fontSize: 15, fontWeight: 700, margin: "0 0 12px" }}>
                    6-Stage Execution Timeline &amp; Provider Telemetry
                  </h3>
                  <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 12 }}>
                    {report.stage_timeline.map((s) => (
                      <div key={s.stage} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, fontSize: 12, borderBottom: "1px solid #F3F4F6", paddingBottom: 6 }}>
                        <div>
                          <div style={{ fontWeight: 600 }}>{s.label}</div>
                          <div style={{ color: "#6B7280", fontSize: 11 }}>{s.detail}</div>
                        </div>
                        <StatusBadge status={s.status} />
                      </div>
                    ))}
                  </div>
                  <div style={{ fontSize: 11, color: "#6B7280" }}>
                    ATS Note: {report.ats_intelligence.proprietary_ats_disclaimer}
                  </div>
                </div>
              </div>

              {/* Technical Skill Matrix & Project Intelligence */}
              <div style={{ background: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: 12, padding: 20 }}>
                <h3 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 12px" }}>
                  Technical Competency Audit (Verified vs Demonstrated vs Claimed)
                </h3>
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                    <thead>
                      <tr style={{ borderBottom: "1px solid #E5E7EB", textAlign: "left", color: "#6B7280", fontSize: 12 }}>
                        <th style={{ padding: "8px 10px" }}>Skill</th>
                        <th style={{ padding: "8px 10px" }}>Classification</th>
                        <th style={{ padding: "8px 10px" }}>Sources</th>
                        <th style={{ padding: "8px 10px" }}>Confidence</th>
                        <th style={{ padding: "8px 10px" }}>Missing Proof / Next Step</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.technical_skills.map((sk) => (
                        <tr key={sk.skill} style={{ borderBottom: "1px solid #F3F4F6" }}>
                          <td style={{ padding: "8px 10px", fontWeight: 600 }}>{sk.skill}</td>
                          <td style={{ padding: "8px 10px" }}><StatusBadge status={sk.category} /></td>
                          <td style={{ padding: "8px 10px", color: "#4B5563" }}>{sk.evidence_sources.join(", ") || "None"}</td>
                          <td style={{ padding: "8px 10px" }}><StatusBadge status={sk.confidence} /></td>
                          <td style={{ padding: "8px 10px", color: "#4B5563", fontSize: 12 }}>{sk.missing_proof}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Project Intelligence Cards */}
              {report.project_intelligence.length > 0 && (
                <div style={{ background: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: 12, padding: 20 }}>
                  <h3 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 12px" }}>Project Intelligence &amp; Inspection</h3>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: 12 }}>
                    {report.project_intelligence.map((proj, idx) => (
                      <div key={idx} style={{ border: "1px solid #E5E7EB", borderRadius: 10, padding: 14, background: "#FAF9F6" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 6 }}>
                          <strong style={{ fontSize: 14 }}>{proj.project_name}</strong>
                          <StatusBadge status={proj.code_inspection_status} />
                        </div>
                        <div style={{ fontSize: 12, color: "#374151", marginBottom: 6 }}>{proj.technical_architecture}</div>
                        <div style={{ fontSize: 12, color: "#6B7280", marginBottom: 6 }}>
                          <strong>Complexity:</strong> {proj.complexity_rating} · <strong>Deploy:</strong> {proj.deployment_status} · <strong>Tests:</strong> {proj.testing_signals}
                        </div>
                        {proj.weaknesses.length > 0 && (
                          <div style={{ fontSize: 12, color: "#92400E" }}>
                            <strong>Weaknesses:</strong> {proj.weaknesses.join(" ")}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Evidence & Credibility Table */}
              <div style={{ background: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: 12, padding: 20 }}>
                <h3 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 12px" }}>Evidence &amp; Credibility Table</h3>
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                    <thead>
                      <tr style={{ borderBottom: "1px solid #E5E7EB", textAlign: "left", color: "#6B7280", fontSize: 12 }}>
                        <th style={{ padding: "8px 10px" }}>Claim</th>
                        <th style={{ padding: "8px 10px" }}>Evidence Observed</th>
                        <th style={{ padding: "8px 10px" }}>Status</th>
                        <th style={{ padding: "8px 10px" }}>Confidence</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.evidence_table.map((row, idx) => (
                        <tr key={idx} style={{ borderBottom: "1px solid #F3F4F6" }}>
                          <td style={{ padding: "8px 10px", fontWeight: 600 }}>{row.claim}</td>
                          <td style={{ padding: "8px 10px", color: "#4B5563" }}>{row.evidence}</td>
                          <td style={{ padding: "8px 10px" }}><StatusBadge status={row.verification_status} /></td>
                          <td style={{ padding: "8px 10px" }}><StatusBadge status={row.confidence} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB C: OPTIMIZE (Traceable Rewriter + Clarification Prompts + Immutable Versions) */}
      {activeTab === "optimize" && (
        <div style={{ maxWidth: 1320, margin: "0 auto", padding: "8px 24px 48px" }}>
          <div style={{ background: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: 12, padding: 20, marginBottom: 20 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
              <div>
                <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>Evidence-Grounded Resume Optimizer</h2>
                <p style={{ fontSize: 13, color: "#6B7280", margin: "4px 0 0" }}>
                  Generates traceable diffs (ORIGINAL → PROPOSED → WHY → SOURCE) without fabricating numbers or unverified tools. Original versions stay immutable.
                </p>
              </div>
              <button
                type="button"
                disabled={optimizing || !resumeText.trim()}
                onClick={runOptimizer}
                style={{ background: "#6D28D9", color: "#FFFFFF", border: "none", borderRadius: 8, padding: "9px 18px", fontSize: 13, fontWeight: 600, cursor: optimizing ? "wait" : "pointer" }}
              >
                {optimizing ? "Optimizing..." : "Generate Truthful Optimization"}
              </button>
            </div>
          </div>

          {report?.optimizer.proposals && report.optimizer.proposals.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 14, marginBottom: 20 }}>
              {report.optimizer.proposals.map((p) => (
                <div key={p.proposal_id} style={{ background: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: 12, padding: 16 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                    <span style={{ fontSize: 12, fontWeight: 700, color: "#6D28D9" }}>{p.section}</span>
                    <StatusBadge status={p.introduces_unverified_claim ? "FAILED" : "VERIFIED"} />
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12 }}>
                    <div style={{ background: "#FEF2F2", borderRadius: 8, padding: 10, fontSize: 12 }}>
                      <strong>ORIGINAL:</strong>
                      <div style={{ marginTop: 4 }}>{p.original}</div>
                    </div>
                    <div style={{ background: "#ECFDF5", borderRadius: 8, padding: 10, fontSize: 12 }}>
                      <strong>PROPOSED:</strong>
                      <div style={{ marginTop: 4 }}>{p.proposed}</div>
                    </div>
                  </div>
                  <div style={{ fontSize: 12, color: "#4B5563", marginTop: 8 }}>
                    <strong>Why better:</strong> {p.why_better} · <strong>Source:</strong> {p.supporting_source}
                  </div>
                </div>
              ))}
            </div>
          )}

          {report?.optimizer.clarification_prompts && report.optimizer.clarification_prompts.length > 0 && (
            <div style={{ background: "#FFFBEB", border: "1px solid #FDE68A", borderRadius: 12, padding: 18, marginBottom: 20 }}>
              <h3 style={{ fontSize: 15, fontWeight: 700, color: "#92400E", margin: "0 0 8px" }}>
                Clarifications Needed Before Adding Metrics (Zero-Fabrication Guard)
              </h3>
              <p style={{ fontSize: 12, color: "#78350F", margin: "0 0 12px" }}>
                We never invent percentages or scale metrics. Supply verified numbers below to include them in future iterations:
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {report.optimizer.clarification_prompts.map((cp) => (
                  <div key={cp.id} style={{ background: "#FFFFFF", border: "1px solid #FDE68A", borderRadius: 8, padding: 10 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>{cp.question}</div>
                    <input
                      type="text"
                      value={clarificationAnswers[cp.id] || ""}
                      onChange={(e) => setClarificationAnswers((prev) => ({ ...prev, [cp.id]: e.target.value }))}
                      placeholder="Optional: enter verified metric (e.g. 'Reduced p95 latency from 420ms to 110ms measured in local load test')"
                      style={{ width: "100%", border: "1px solid #D1D5DB", borderRadius: 6, padding: "6px 10px", fontSize: 12 }}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {optimizedMarkdown && (
            <div style={{ background: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: 12, padding: 20 }}>
              <h3 style={{ fontSize: 15, fontWeight: 700, margin: "0 0 10px" }}>Optimized Markdown Output (Saved Variant)</h3>
              <pre style={{ whiteSpace: "pre-wrap", fontSize: 12, background: "#FAF9F6", padding: 14, borderRadius: 8, border: "1px solid #E5E7EB" }}>
                {optimizedMarkdown}
              </pre>
            </div>
          )}
        </div>
      )}

      {/* TAB D: ROLE MATCH (JD Text, JD PDF, SSRF-Safe Public URL, or Opportunity Radar Role) */}
      {activeTab === "role-match" && (
        <div style={{ maxWidth: 1320, margin: "0 auto", padding: "8px 24px 48px" }}>
          <div style={{ background: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: 12, padding: 20, marginBottom: 20 }}>
            <h2 style={{ fontSize: 18, fontWeight: 700, margin: "0 0 6px" }}>Job Description &amp; Opportunity Radar Role Match</h2>
            <p style={{ fontSize: 13, color: "#6B7280", margin: "0 0 16px" }}>
              Supply a JD via text, PDF, accessible public URL, or select a live role directly from Cognalyze Opportunity Radar.
            </p>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 14, marginBottom: 14 }}>
              <div>
                <label style={{ display: "block", fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
                  Pick from Cognalyze Opportunity Radar
                </label>
                <select
                  value={selectedOpportunityId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSelectedOpportunityId(id);
                    const picked = radarOpportunities.find((o) => o.opportunity.id === id);
                    if (picked) setTargetRole(picked.opportunity.title);
                  }}
                  style={{ width: "100%", border: "1px solid #D1D5DB", borderRadius: 8, padding: "8px 10px", fontSize: 13, background: "#FFFFFF" }}
                >
                  <option value="">-- Select live Opportunity Radar role --</option>
                  {radarOpportunities.map((item) => (
                    <option key={item.opportunity.id} value={item.opportunity.id}>
                      {item.opportunity.title} — {item.opportunity.companyName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: "block", fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
                  Or Public Job Posting URL (SSRF-guarded)
                </label>
                <input
                  type="url"
                  value={jdUrl}
                  onChange={(e) => setJdUrl(e.target.value)}
                  placeholder="https://boards.greenhouse.io/..."
                  style={{ width: "100%", border: "1px solid #D1D5DB", borderRadius: 8, padding: "8px 10px", fontSize: 13 }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
                  Or Upload JD PDF
                </label>
                <label style={{ display: "inline-flex", alignItems: "center", gap: 6, border: "1px solid #D1D5DB", borderRadius: 8, padding: "7px 12px", fontSize: 13, cursor: "pointer", background: "#FAF9F6" }}>
                  <Upload size={14} color="#6D28D9" />
                  {parsingJdPdf ? "Parsing JD PDF..." : jdPdfText ? "JD PDF Loaded" : "Upload JD PDF"}
                  <input
                    type="file"
                    accept=".pdf,.txt"
                    style={{ display: "none" }}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadJdPdf(f);
                    }}
                  />
                </label>
              </div>
            </div>

            <label style={{ display: "block", fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Job Description Text</label>
            <textarea
              value={jdText}
              onChange={(e) => setJdText(e.target.value)}
              rows={6}
              placeholder="Paste the complete Job Description here..."
              style={{ width: "100%", border: "1px solid #D1D5DB", borderRadius: 8, padding: 12, fontSize: 13, marginBottom: 12 }}
            />
            <button
              type="button"
              disabled={analyzing}
              onClick={() => runIntelligenceAnalysis("role-match")}
              style={{ background: "#6D28D9", color: "#FFFFFF", border: "none", borderRadius: 8, padding: "9px 18px", fontSize: 13, fontWeight: 600, cursor: analyzing ? "wait" : "pointer" }}
            >
              {analyzing ? "Evaluating JD Alignment..." : "Evaluate Resume Against Role / JD"}
            </button>
          </div>

          {report?.role_alignment && (
            <div style={{ background: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: 12, padding: 20 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
                <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>
                  Alignment Report: {report.role_alignment.job_description?.role_title}
                </h3>
                <StatusBadge status={report.role_alignment.job_description?.source_type || "general_framework"} />
              </div>
              <p style={{ fontSize: 13, color: "#4B5563", margin: "0 0 12px" }}>
                <strong>Experience Expectation:</strong> {report.role_alignment.experience_alignment} · <strong>Coverage:</strong> {report.role_alignment.assessment_coverage}
              </p>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12 }}>
                <div style={{ background: "#ECFDF5", borderRadius: 8, padding: 12 }}>
                  <strong style={{ fontSize: 12, color: "#065F46" }}>Demonstrated Role Skills</strong>
                  <div style={{ fontSize: 13, marginTop: 6 }}>{report.role_alignment.demonstrated_skills.join(", ") || "None yet"}</div>
                </div>
                <div style={{ background: "#FEF2F2", borderRadius: 8, padding: 12 }}>
                  <strong style={{ fontSize: 12, color: "#991B1B" }}>Missing Required Competencies</strong>
                  <div style={{ fontSize: 13, marginTop: 6 }}>{report.role_alignment.missing_skills.join(", ") || "None"}</div>
                </div>
                <div style={{ background: "#F5F3FF", borderRadius: 8, padding: 12 }}>
                  <strong style={{ fontSize: 12, color: "#5B21B6" }}>Relevant Candidate Projects</strong>
                  <div style={{ fontSize: 13, marginTop: 6 }}>{report.role_alignment.relevant_projects.join(", ") || "No direct match tagged"}</div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB E: IMPROVEMENT PLAN */}
      {activeTab === "improvement" && (
        <div style={{ maxWidth: 1320, margin: "0 auto", padding: "8px 24px 48px" }}>
          <div style={{ background: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: 12, padding: 20 }}>
            <h2 style={{ fontSize: 18, fontWeight: 700, margin: "0 0 6px" }}>Personalized Evidence &amp; Career Improvement Roadmap</h2>
            <p style={{ fontSize: 13, color: "#6B7280", margin: "0 0 16px" }}>
              Every task links directly to the identified gap, Skill Practice Hub / Project Lab / Opportunity Radar, and official documentation.
            </p>
            {improvementTasks.length === 0 ? (
              <p style={{ fontSize: 13, color: "#6B7280" }}>Run an analysis in the Analyze tab to generate your personalized improvement plan.</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {improvementTasks.map((task) => (
                  <div key={task.id} style={{ border: "1px solid #E5E7EB", borderRadius: 10, padding: 14, background: task.status === "completed" ? "#F9FAFB" : "#FFFFFF" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 6 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <StatusBadge status={task.horizon} />
                        <StatusBadge status={task.priority} />
                        <span style={{ fontSize: 12, color: "#6B7280" }}>Effort: {task.effort}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleTaskStatus(task)}
                        style={{
                          border: "1px solid #DDD6FE",
                          background: task.status === "completed" ? "#ECFDF5" : "#F5F3FF",
                          color: task.status === "completed" ? "#065F46" : "#6D28D9",
                          borderRadius: 6,
                          padding: "4px 10px",
                          fontSize: 12,
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        {task.status === "completed" ? "✓ Completed" : task.status === "in_progress" ? "In Progress (Mark Done)" : "Start Task"}
                      </button>
                    </div>
                    <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>{task.problem}</div>
                    <div style={{ fontSize: 12, color: "#4B5563", marginBottom: 6 }}>
                      <strong>Action:</strong> {task.recommended_action} · <strong>Verify via:</strong> {task.how_to_demonstrate}
                    </div>
                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                      <Link
                        href={task.cognalyze_module_link.href}
                        style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12, fontWeight: 600, color: "#6D28D9", textDecoration: "none" }}
                      >
                        {task.cognalyze_module_link.label} <ArrowRight size={13} />
                      </Link>
                      {task.resource_links.map((r, i) => (
                        <a
                          key={i}
                          href={r.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ fontSize: 12, color: "#2563EB", textDecoration: "underline" }}
                        >
                          {r.title} ({r.source})
                        </a>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB F: ANALYSIS HISTORY */}
      {activeTab === "history" && (
        <div style={{ maxWidth: 1320, margin: "0 auto", padding: "8px 24px 48px" }}>
          <div style={{ background: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: 12, padding: 20 }}>
            <h2 style={{ fontSize: 18, fontWeight: 700, margin: "0 0 6px" }}>Persisted Analysis History &amp; Score Progression</h2>
            {!isAuthenticated ? (
              <p style={{ fontSize: 13, color: "#6B7280" }}>Sign in to view persisted multi-version analyses and historical score comparisons.</p>
            ) : historyList.length === 0 ? (
              <p style={{ fontSize: 13, color: "#6B7280" }}>No persisted analyses yet. Run a Multi-Agent Audit to save your first baseline.</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 12 }}>
                {historyList.map((item, idx) => {
                  const prev = historyList[idx + 1];
                  const delta = prev ? item.overall_score - prev.overall_score : 0;
                  return (
                    <div key={item.analysis_id} style={{ border: "1px solid #E5E7EB", borderRadius: 10, padding: 14, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                          <strong style={{ fontSize: 14 }}>{item.target_role}</strong>
                          <StatusBadge status={item.report_status} />
                          <StatusBadge status={item.audience_mode} />
                        </div>
                        <div style={{ fontSize: 12, color: "#6B7280" }}>
                          <Clock size={12} style={{ display: "inline", verticalAlign: "-2px" }} /> {new Date(item.created_at).toLocaleString()} · Models: {item.models_used.slice(0, 3).join(", ")}
                        </div>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                        <div style={{ textAlign: "right" }}>
                          <div style={{ fontSize: 18, fontWeight: 800, color: "#6D28D9" }}>{item.overall_score}/100</div>
                          {prev && (
                            <div style={{ fontSize: 11, color: delta >= 0 ? "#065F46" : "#991B1B" }}>
                              {delta >= 0 ? `+${delta}` : delta} vs previous
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setReport(item.full_report);
                            setActiveTab("analyze");
                          }}
                          style={{ background: "#F5F3FF", color: "#6D28D9", border: "1px solid #DDD6FE", borderRadius: 6, padding: "6px 12px", fontSize: 12, fontWeight: 600, cursor: "pointer" }}
                        >
                          Open Report
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

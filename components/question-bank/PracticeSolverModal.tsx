"use client";

import React, { useState, useEffect } from "react";
import {
  Play,
  Send,
  X,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Sparkles,
  BookOpen,
  ExternalLink,
  Lightbulb,
  Brain,
  ShieldCheck,
  Terminal,
  Cpu,
  ChevronRight,
} from "lucide-react";
import { QuestionItem, ProgressiveHintStage } from "@/lib/question-bank-types";

interface VerifiedResourceItem {
  id: string;
  title: string;
  provider: string;
  resourceType: string;
  url: string;
}

interface PracticeSolverModalProps {
  question: QuestionItem;
  isDark: boolean;
  onClose: () => void;
  onSolvedSuccess?: (questionId: string) => void;
  onBrainNoteCaptured?: () => void;
}

export default function PracticeSolverModal({
  question,
  isDark,
  onClose,
  onSolvedSuccess,
  onBrainNoteCaptured,
}: PracticeSolverModalProps) {
  const isCodingLike =
    question.type === "Coding" || question.type === "DSA" || question.type === "SQL";
  const initialLang = question.type === "SQL" ? "sql" : "python";

  const [language, setLanguage] = useState<string>(initialLang);
  const [code, setCode] = useState<string>("");
  const [writtenAnswer, setWrittenAnswer] = useState<string>("");
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [mode, setMode] = useState<"code" | "conceptual">(isCodingLike ? "code" : "conceptual");

  const [isExecuting, setIsExecuting] = useState(false);
  const [execError, setExecError] = useState<string | null>(null);
  const [execResult, setExecResult] = useState<any | null>(null);
  const [tenAgentReport, setTenAgentReport] = useState<any | null>(null);
  const [capturedNoteBanner, setCapturedNoteBanner] = useState<any | null>(null);

  // 5-Stage Hints & Resources
  const [hintStages, setHintStages] = useState<ProgressiveHintStage[]>([]);
  const [revealedHintStage, setRevealedHintStage] = useState<number>(0);
  const [resources, setResources] = useState<VerifiedResourceItem[]>([]);
  const [showSolution, setShowSolution] = useState(false);

  // Manual Takeaway
  const [takeawayText, setTakeawayText] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [savedManualToast, setSavedManualToast] = useState(false);

  // Active internal drawer
  const [activeRightTab, setActiveRightTab] = useState<
    "tests" | "agents" | "hints" | "resources" | "solution"
  >("tests");

  // Populate starter code cleanly
  useEffect(() => {
    const starter = question.starterCode?.[language];
    if (starter) {
      setCode(starter);
    } else if (language === "sql") {
      setCode(`-- Write SQL query for: ${question.title}\nSELECT user_id, full_name FROM users LIMIT 5;\n`);
    } else if (language === "javascript") {
      const fn = question.functionName || "solve";
      setCode(`function ${fn}(input) {\n  // Write your solution here\n  return null;\n}\n`);
    } else {
      const fn = question.functionName || "solve";
      setCode(`def ${fn}(*args):\n    # Write your solution here\n    pass\n`);
    }
  }, [question, language]);

  // Fetch 5-Stage Hints & Verified Free Resources
  useEffect(() => {
    let active = true;
    fetch(`/api/question-bank/resources?questionId=${encodeURIComponent(question.id)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data?.success) return;
        setHintStages(data.hintStages || []);
        setResources(data.resources || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [question.id]);

  const handleExecute = async (execMode: "run" | "submit") => {
    setIsExecuting(true);
    setExecError(null);
    setCapturedNoteBanner(null);

    try {
      const actualMode =
        mode === "conceptual"
          ? question.answerOptions?.length
            ? "mcq"
            : "conceptual"
          : execMode;

      const res = await fetch("/api/question-bank/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionId: question.id,
          mode: actualMode,
          language,
          code,
          writtenAnswer,
          selectedOptionIndex: selectedOption,
          hintStageUsed: revealedHintStage,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setExecError(data.message || "Execution failed. Please sign in or review code.");
        if (data.execution) setExecResult(data.execution);
      } else {
        setExecResult(data.execution);
        if (data.evaluation) {
          setTenAgentReport(data.evaluation);
          setActiveRightTab("agents");
        } else {
          setActiveRightTab("tests");
        }
        if (data.autoCapturedBrainNote) {
          setCapturedNoteBanner(data.autoCapturedBrainNote);
          onBrainNoteCaptured?.();
        }
        if (
          (data.execution?.verdict === "accepted" || data.execution?.verdict === "evaluated") &&
          execMode === "submit"
        ) {
          onSolvedSuccess?.(question.id);
        }
      }
    } catch (err: any) {
      setExecError(err?.message || "Network error during sandbox execution.");
    } finally {
      setIsExecuting(false);
    }
  };

  const handleSaveManualNote = async () => {
    if (!takeawayText.trim()) return;
    setSavingNote(true);
    try {
      const res = await fetch("/api/question-bank/brain-notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionId: question.id,
          noteType: "manual_takeaway",
          title: `${question.title} — Key Takeaway`,
          domain: question.domain,
          topic: question.topic,
          subtopic: question.subtopic,
          companyTag: question.company,
          keyInsight: takeawayText.trim(),
          codeSnippet: mode === "code" ? code : undefined,
          language: mode === "code" ? language : undefined,
          tags: [question.domain, question.topic, ...(question.tags || []).slice(0, 2)],
        }),
      });
      if (res.ok) {
        setSavedManualToast(true);
        setTakeawayText("");
        onBrainNoteCaptured?.();
        setTimeout(() => setSavedManualToast(false), 3000);
      }
    } finally {
      setSavingNote(false);
    }
  };

  const bgMain = isDark ? "#0D1526" : "#FFFFFF";
  const bgSub = isDark ? "#131F36" : "#FAF9F6";
  const borderCol = isDark ? "#1E2D4A" : "#E5E7EB";
  const textMain = isDark ? "#F3F6FC" : "#111827";
  const textMuted = isDark ? "#9CA3AF" : "#6B7280";

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 60,
        backgroundColor: "rgba(15, 23, 42, 0.65)",
        backdropFilter: "blur(4px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 1280,
          maxHeight: "92vh",
          backgroundColor: bgMain,
          borderRadius: 14,
          border: `1px solid ${borderCol}`,
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          boxShadow: "0 24px 60px rgba(0,0,0,0.28)",
        }}
      >
        {/* Top Bar */}
        <div
          style={{
            padding: "14px 20px",
            borderBottom: `1px solid ${borderCol}`,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            backgroundColor: bgSub,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                padding: "3px 9px",
                borderRadius: 999,
                backgroundColor: "#F5F3FF",
                color: "#6D28D9",
                border: "1px solid #DDD6FE",
              }}
            >
              {question.domain} · {question.topic}
            </span>
            {question.company && (
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  padding: "3px 9px",
                  borderRadius: 999,
                  backgroundColor: isDark ? "#1E293B" : "#F3F4F6",
                  color: textMain,
                }}
              >
                {question.company}
              </span>
            )}
            <span
              style={{
                fontSize: 11,
                fontWeight: 600,
                color:
                  question.difficulty === "Easy"
                    ? "#059669"
                    : question.difficulty === "Medium"
                    ? "#D97706"
                    : "#DC2626",
              }}
            >
              {question.difficulty}
            </span>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: textMain }}>
              {question.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close workspace"
            style={{
              border: `1px solid ${borderCol}`,
              backgroundColor: bgMain,
              color: textMuted,
              borderRadius: 8,
              padding: 6,
              cursor: "pointer",
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Split Workspace Body */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1.15fr",
            flex: 1,
            overflow: "hidden",
          }}
        >
          {/* Left Pane: Prompt + Editor + Manual Brain Note Capture */}
          <div
            style={{
              padding: 20,
              overflowY: "auto",
              borderRight: `1px solid ${borderCol}`,
              display: "flex",
              flexDirection: "column",
              gap: 14,
            }}
          >
            {/* Attribution Honesty Pill */}
            <div
              style={{
                fontSize: 11,
                padding: "6px 10px",
                borderRadius: 8,
                backgroundColor: isDark ? "#172554" : "#F5F3FF",
                color: isDark ? "#BFDBFE" : "#5B21B6",
                border: `1px solid ${isDark ? "#1D4ED8" : "#DDD6FE"}`,
                display: "flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              <ShieldCheck size={14} />
              <span>
                Attribution: <strong>{question.sourceType}</strong>
                {question.source ? ` (${question.source})` : ""}
              </span>
            </div>

            <div style={{ fontSize: 14, lineHeight: 1.65, color: textMain }}>
              {question.question}
            </div>

            {question.codeSnippet && (
              <pre
                style={{
                  fontSize: 12,
                  padding: 12,
                  borderRadius: 8,
                  backgroundColor: isDark ? "#090F1C" : "#F9FAFB",
                  border: `1px solid ${borderCol}`,
                  overflowX: "auto",
                  margin: 0,
                  color: textMain,
                }}
              >
                {question.codeSnippet}
              </pre>
            )}

            {/* Mode Switcher + Language */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <div style={{ display: "flex", gap: 6 }}>
                <button
                  type="button"
                  onClick={() => setMode("code")}
                  style={{
                    padding: "6px 12px",
                    borderRadius: 7,
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: "pointer",
                    border: mode === "code" ? "1px solid #6D28D9" : `1px solid ${borderCol}`,
                    backgroundColor: mode === "code" ? "#6D28D9" : bgSub,
                    color: mode === "code" ? "#FFFFFF" : textMain,
                  }}
                >
                  <Terminal size={13} style={{ display: "inline", marginRight: 5 }} />
                  Code / SQL
                </button>
                <button
                  type="button"
                  onClick={() => setMode("conceptual")}
                  style={{
                    padding: "6px 12px",
                    borderRadius: 7,
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: "pointer",
                    border: mode === "conceptual" ? "1px solid #6D28D9" : `1px solid ${borderCol}`,
                    backgroundColor: mode === "conceptual" ? "#6D28D9" : bgSub,
                    color: mode === "conceptual" ? "#FFFFFF" : textMain,
                  }}
                >
                  <Brain size={13} style={{ display: "inline", marginRight: 5 }} />
                  Written / Conceptual
                </button>
              </div>

              {mode === "code" && (
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  style={{
                    padding: "6px 10px",
                    borderRadius: 7,
                    border: `1px solid ${borderCol}`,
                    backgroundColor: bgSub,
                    color: textMain,
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                >
                  <option value="python">Python 3</option>
                  <option value="javascript">JavaScript (Node VM)</option>
                  <option value="sql">SQL (SQLite Engine)</option>
                  <option value="cpp">C++ (Judge0)</option>
                  <option value="java">Java (Judge0)</option>
                </select>
              )}
            </div>

            {/* Editor Surface */}
            {mode === "code" ? (
              <textarea
                value={code}
                onChange={(e) => setCode(e.target.value)}
                spellCheck={false}
                rows={11}
                style={{
                  width: "100%",
                  fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                  fontSize: 13,
                  lineHeight: 1.5,
                  padding: 12,
                  borderRadius: 8,
                  border: `1px solid ${borderCol}`,
                  backgroundColor: isDark ? "#080E1B" : "#FAFAFA",
                  color: textMain,
                  resize: "vertical",
                }}
              />
            ) : question.answerOptions?.length ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {question.answerOptions.map((opt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedOption(idx)}
                    style={{
                      textAlign: "left",
                      padding: "10px 12px",
                      borderRadius: 8,
                      border: selectedOption === idx ? "2px solid #6D28D9" : `1px solid ${borderCol}`,
                      backgroundColor: selectedOption === idx ? "#F5F3FF" : bgSub,
                      color: selectedOption === idx ? "#4C1D95" : textMain,
                      fontSize: 13,
                      cursor: "pointer",
                    }}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            ) : (
              <textarea
                value={writtenAnswer}
                onChange={(e) => setWrittenAnswer(e.target.value)}
                rows={9}
                placeholder="Write your detailed technical explanation, architecture breakdown, root cause, or trade-offs..."
                style={{
                  width: "100%",
                  fontSize: 13,
                  lineHeight: 1.5,
                  padding: 12,
                  borderRadius: 8,
                  border: `1px solid ${borderCol}`,
                  backgroundColor: isDark ? "#080E1B" : "#FAFAFA",
                  color: textMain,
                  resize: "vertical",
                }}
              />
            )}

            {/* Run vs Submit Buttons */}
            <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              {mode === "code" && (
                <button
                  type="button"
                  disabled={isExecuting}
                  onClick={() => handleExecute("run")}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "9px 15px",
                    borderRadius: 8,
                    border: `1px solid ${borderCol}`,
                    backgroundColor: bgSub,
                    color: textMain,
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: isExecuting ? "not-allowed" : "pointer",
                  }}
                >
                  <Play size={14} />
                  {isExecuting ? "Running..." : "Run Sample Tests"}
                </button>
              )}

              <button
                type="button"
                disabled={isExecuting}
                onClick={() => handleExecute("submit")}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "9px 18px",
                  borderRadius: 8,
                  border: "none",
                  backgroundColor: "#6D28D9",
                  color: "#FFFFFF",
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: isExecuting ? "not-allowed" : "pointer",
                }}
              >
                <Send size={14} />
                {isExecuting ? "Evaluating (10 Agents)..." : "Submit & 10-Agent Critique"}
              </button>
            </div>

            {execError && (
              <div
                style={{
                  padding: "10px 12px",
                  borderRadius: 8,
                  backgroundColor: "#FEF2F2",
                  border: "1px solid #FECACA",
                  color: "#991B1B",
                  fontSize: 12,
                }}
              >
                {execError}
              </div>
            )}

            {/* Quick Key Takeaway Capture */}
            <div
              style={{
                marginTop: 6,
                padding: 12,
                borderRadius: 10,
                border: `1px solid ${borderCol}`,
                backgroundColor: bgSub,
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 700, color: textMain, marginBottom: 6 }}>
                Save Key Takeaway to My Technical Brain Notes
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <input
                  type="text"
                  value={takeawayText}
                  onChange={(e) => setTakeawayText(e.target.value)}
                  placeholder="E.g. Always validate left pointer monotonicity in sliding window..."
                  style={{
                    flex: 1,
                    padding: "7px 10px",
                    borderRadius: 7,
                    border: `1px solid ${borderCol}`,
                    backgroundColor: bgMain,
                    color: textMain,
                    fontSize: 12,
                  }}
                />
                <button
                  type="button"
                  disabled={savingNote || !takeawayText.trim()}
                  onClick={handleSaveManualNote}
                  style={{
                    padding: "7px 12px",
                    borderRadius: 7,
                    border: "1px solid #DDD6FE",
                    backgroundColor: "#F5F3FF",
                    color: "#6D28D9",
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {savedManualToast ? "Saved!" : savingNote ? "Saving..." : "Save Note"}
                </button>
              </div>
            </div>
          </div>

          {/* Right Pane: Results, 10-Agent Critique, 5-Stage Hints, Verified Resources */}
          <div style={{ padding: 20, overflowY: "auto", display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", borderBottom: `1px solid ${borderCol}`, paddingBottom: 10 }}>
              {[
                { id: "tests", label: "Test Execution", icon: Terminal },
                { id: "agents", label: "10-Agent Critique", icon: Cpu },
                { id: "hints", label: `Hints (${revealedHintStage}/5)`, icon: Lightbulb },
                { id: "resources", label: "Free Resources", icon: ExternalLink },
                { id: "solution", label: "Reference Solution", icon: BookOpen },
              ].map((t) => {
                const Icon = t.icon;
                const active = activeRightTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveRightTab(t.id as any)}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 5,
                      padding: "6px 11px",
                      borderRadius: 7,
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: "pointer",
                      border: active ? "1px solid #6D28D9" : `1px solid ${borderCol}`,
                      backgroundColor: active ? "#F5F3FF" : bgSub,
                      color: active ? "#6D28D9" : textMuted,
                    }}
                  >
                    <Icon size={13} />
                    {t.label}
                  </button>
                );
              })}
            </div>

            {capturedNoteBanner && (
              <div
                style={{
                  padding: "10px 12px",
                  borderRadius: 9,
                  backgroundColor: "#F5F3FF",
                  border: "1px solid #C4B5FD",
                  color: "#4C1D95",
                  fontSize: 12,
                }}
              >
                <strong>Auto-Captured to My Technical Brain Notes:</strong>{" "}
                {capturedNoteBanner.title}
              </div>
            )}

            {/* TAB 1: REAL EXECUTION RESULTS */}
            {activeRightTab === "tests" && (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {!execResult ? (
                  <div style={{ fontSize: 13, color: textMuted, padding: 14, backgroundColor: bgSub, borderRadius: 8 }}>
                    Run Sample Tests or Submit to see genuine sandbox outcomes, hidden test counts, stdout/stderr, and measured time/space complexity.
                  </div>
                ) : (
                  <>
                    <div
                      style={{
                        padding: 12,
                        borderRadius: 9,
                        border: `1px solid ${
                          execResult.verdict === "accepted" || execResult.verdict === "evaluated"
                            ? "#A7F3D0"
                            : "#FECACA"
                        }`,
                        backgroundColor:
                          execResult.verdict === "accepted" || execResult.verdict === "evaluated"
                            ? "#ECFDF5"
                            : "#FEF2F2",
                        color:
                          execResult.verdict === "accepted" || execResult.verdict === "evaluated"
                            ? "#065F46"
                            : "#991B1B",
                        fontSize: 13,
                        fontWeight: 700,
                        display: "flex",
                        justifyContent: "space-between",
                      }}
                    >
                      <span>Verdict: {String(execResult.verdict).toUpperCase()}</span>
                      <span>
                        Public {execResult.passedPublic}/{execResult.totalPublic}
                        {execResult.hiddenSummary?.executed
                          ? ` · Hidden ${execResult.hiddenSummary.passedCount}/${execResult.hiddenSummary.totalCount}`
                          : ""}
                      </span>
                    </div>

                    {execResult.stderr && (
                      <pre
                        style={{
                          padding: 10,
                          borderRadius: 8,
                          backgroundColor: "#FEF2F2",
                          color: "#991B1B",
                          fontSize: 12,
                          overflowX: "auto",
                        }}
                      >
                        {execResult.stderr}
                      </pre>
                    )}

                    {execResult.conceptualFeedback && (
                      <div style={{ padding: 12, borderRadius: 8, backgroundColor: bgSub, fontSize: 13, color: textMain }}>
                        <strong>Rubric Evaluation ({execResult.conceptualScore}/100):</strong>{" "}
                        {execResult.conceptualFeedback}
                      </div>
                    )}

                    {(execResult.publicResults || []).map((tc: any) => (
                      <div
                        key={tc.index}
                        style={{
                          padding: 10,
                          borderRadius: 8,
                          border: `1px solid ${borderCol}`,
                          backgroundColor: bgSub,
                          fontSize: 12,
                        }}
                      >
                        <div style={{ fontWeight: 700, color: tc.passed ? "#059669" : "#DC2626", marginBottom: 4 }}>
                          Case #{tc.index}: {tc.passed ? "PASSED" : "FAILED"}
                        </div>
                        <div style={{ color: textMuted }}>Input: {tc.input}</div>
                        <div style={{ color: textMain }}>Expected: {tc.expected}</div>
                        <div style={{ color: tc.passed ? "#059669" : "#DC2626" }}>
                          Actual: {tc.actual || tc.error || "(empty)"}
                        </div>
                      </div>
                    ))}
                  </>
                )}
              </div>
            )}

            {/* TAB 2: 10-AGENT COMPETITIVE CRITIQUE */}
            {activeRightTab === "agents" && (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {!tenAgentReport ? (
                  <div style={{ fontSize: 13, color: textMuted, padding: 14, backgroundColor: bgSub, borderRadius: 8 }}>
                    Click <strong>Submit & 10-Agent Critique</strong> to evaluate correctness, time/space complexity, algorithm pattern, edge cases, and interview readiness across all 10 specialized agents.
                  </div>
                ) : (
                  <>
                    <div
                      style={{
                        padding: 14,
                        borderRadius: 10,
                        backgroundColor: "#F5F3FF",
                        border: "1px solid #DDD6FE",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 11, fontWeight: 700, color: "#6D28D9", textTransform: "uppercase" }}>
                          Final Adjudication ({tenAgentReport.evaluationSource})
                        </div>
                        <div style={{ fontSize: 16, fontWeight: 800, color: "#4C1D95" }}>
                          {tenAgentReport.hireBarSignal}
                        </div>
                      </div>
                      <div style={{ fontSize: 22, fontWeight: 800, color: "#6D28D9" }}>
                        {tenAgentReport.overallScore}/100
                      </div>
                    </div>

                    {tenAgentReport.disagreements?.length > 0 && (
                      <div style={{ padding: 10, borderRadius: 8, backgroundColor: "#FFFBEB", border: "1px solid #FDE68A", fontSize: 12, color: "#92400E" }}>
                        <strong>Cross-Agent Challenge:</strong> {tenAgentReport.disagreements.join(" | ")}
                      </div>
                    )}

                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                      {(tenAgentReport.agents || []).map((a: any) => (
                        <div
                          key={a.agentId}
                          style={{
                            padding: 10,
                            borderRadius: 8,
                            border: `1px solid ${borderCol}`,
                            backgroundColor: bgSub,
                            fontSize: 12,
                          }}
                        >
                          <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, marginBottom: 4 }}>
                            <span style={{ color: textMain }}>{a.agentName}</span>
                            <span
                              style={{
                                color:
                                  a.verdict === "Pass"
                                    ? "#059669"
                                    : a.verdict === "Warn"
                                    ? "#D97706"
                                    : "#DC2626",
                              }}
                            >
                              {a.score}/100
                            </span>
                          </div>
                          <div style={{ color: textMain, lineHeight: 1.4 }}>{a.finding}</div>
                        </div>
                      ))}
                    </div>

                    <div style={{ padding: 10, borderRadius: 8, border: `1px solid ${borderCol}`, backgroundColor: bgSub, fontSize: 12 }}>
                      <strong>Interviewer Follow-Up Probe:</strong> {tenAgentReport.interviewFollowUpQuestion}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* TAB 3: 5-STAGE PROGRESSIVE HINTS */}
            {activeRightTab === "hints" && (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <div style={{ fontSize: 12, color: textMuted }}>
                  Reveal one stage at a time. Using Stage 3+ hints automatically adjusts independence credit and records a concept-gap Brain Note.
                </div>
                {hintStages.map((h) => {
                  const unlocked = h.stage <= revealedHintStage;
                  return (
                    <div
                      key={h.stage}
                      style={{
                        padding: 12,
                        borderRadius: 9,
                        border: `1px solid ${borderCol}`,
                        backgroundColor: unlocked ? "#F5F3FF" : bgSub,
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span style={{ fontSize: 12, fontWeight: 700, color: unlocked ? "#5B21B6" : textMain }}>
                          Stage {h.stage}: {h.label}
                        </span>
                        {!unlocked && h.stage === revealedHintStage + 1 && (
                          <button
                            type="button"
                            onClick={() => setRevealedHintStage(h.stage)}
                            style={{
                              padding: "4px 10px",
                              borderRadius: 6,
                              border: "1px solid #DDD6FE",
                              backgroundColor: "#FFFFFF",
                              color: "#6D28D9",
                              fontSize: 11,
                              fontWeight: 700,
                              cursor: "pointer",
                            }}
                          >
                            Reveal Stage {h.stage} <ChevronRight size={12} style={{ display: "inline" }} />
                          </button>
                        )}
                      </div>
                      {unlocked && (
                        <div style={{ marginTop: 6, fontSize: 13, color: "#1F2937", lineHeight: 1.5 }}>
                          {h.content}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* TAB 4: VERIFIED FREE RESOURCES */}
            {activeRightTab === "resources" && (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {resources.map((r) => (
                  <a
                    key={r.id}
                    href={r.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      padding: 12,
                      borderRadius: 9,
                      border: `1px solid ${borderCol}`,
                      backgroundColor: bgSub,
                      textDecoration: "none",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: "#6D28D9" }}>{r.title}</div>
                      <div style={{ fontSize: 11, color: textMuted }}>
                        {r.provider} · Free · {r.resourceType}
                      </div>
                    </div>
                    <ExternalLink size={15} color="#6D28D9" />
                  </a>
                ))}
              </div>
            )}

            {/* TAB 5: REFERENCE SOLUTION */}
            {activeRightTab === "solution" && (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {!showSolution ? (
                  <button
                    type="button"
                    onClick={() => setShowSolution(true)}
                    style={{
                      padding: "10px 14px",
                      borderRadius: 8,
                      border: "1px solid #DDD6FE",
                      backgroundColor: "#F5F3FF",
                      color: "#6D28D9",
                      fontSize: 13,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Reveal Verified Explanation & Reference Approach
                  </button>
                ) : (
                  <div style={{ padding: 14, borderRadius: 9, backgroundColor: bgSub, border: `1px solid ${borderCol}`, fontSize: 13, lineHeight: 1.6, color: textMain }}>
                    <div style={{ fontWeight: 700, marginBottom: 6 }}>Explanation</div>
                    <p style={{ margin: "0 0 10px" }}>{question.explanation}</p>
                    <div style={{ fontWeight: 700, marginBottom: 6 }}>Reference Solution</div>
                    <pre style={{ margin: 0, whiteSpace: "pre-wrap", fontSize: 12 }}>{question.solution}</pre>
                    {(question.timeComplexity || question.spaceComplexity) && (
                      <div style={{ marginTop: 10, fontSize: 12, color: "#6D28D9", fontWeight: 600 }}>
                        Time: {question.timeComplexity || "Optimal"} · Space: {question.spaceComplexity || "Optimal"}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

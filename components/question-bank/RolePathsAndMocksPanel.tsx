"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Briefcase,
  Timer,
  BarChart3,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Play,
  Send,
  ShieldCheck,
} from "lucide-react";

interface PanelProps {
  mode: "roles" | "mocks" | "analytics";
  isDark: boolean;
  companies: readonly string[];
  onBrainNoteCaptured?: () => void;
}

export default function RolePathsAndMocksPanel({
  mode,
  isDark,
  companies,
  onBrainNoteCaptured,
}: PanelProps) {
  const [rolePaths, setRolePaths] = useState<any[]>([]);
  const [selectedRoleSlug, setSelectedRoleSlug] = useState<string>("software-development-engineer");

  const [mocks, setMocks] = useState<any[]>([]);
  const [activeMock, setActiveMock] = useState<any | null>(null);
  const [mockCompany, setMockCompany] = useState<string>("Amazon");
  const [mockRole, setMockRole] = useState<string>("Software Development Engineer");
  const [mockAnswers, setMockAnswers] = useState<Record<string, { language: string; code: string; writtenAnswer: string }>>({});
  const [mockResult, setMockResult] = useState<any | null>(null);
  const [submittingMock, setSubmittingMock] = useState(false);

  const [analytics, setAnalytics] = useState<any | null>(null);
  const [authRequired, setAuthRequired] = useState(false);

  const loadRolePaths = useCallback(async () => {
    const res = await fetch("/api/question-bank/roles");
    const data = await res.json();
    if (data.success) setRolePaths(data.rolePaths || []);
  }, []);

  const loadMocks = useCallback(async () => {
    const res = await fetch("/api/question-bank/mock-assessments");
    if (res.status === 401) {
      setAuthRequired(true);
      return;
    }
    const data = await res.json();
    if (data.success) {
      setAuthRequired(false);
      setMocks(data.mocks || []);
    }
  }, []);

  const loadAnalytics = useCallback(async () => {
    const res = await fetch("/api/question-bank/analytics");
    if (res.status === 401) {
      setAuthRequired(true);
      return;
    }
    const data = await res.json();
    if (data.success) {
      setAuthRequired(false);
      setAnalytics(data.analytics);
    }
  }, []);

  useEffect(() => {
    if (mode === "roles") loadRolePaths();
    if (mode === "mocks") loadMocks();
    if (mode === "analytics") loadAnalytics();
  }, [mode, loadRolePaths, loadMocks, loadAnalytics]);

  const cardBg = isDark ? "#0F172A" : "#FFFFFF";
  const subBg = isDark ? "#131F36" : "#FAF9F6";
  const borderCol = isDark ? "#1E2D4A" : "#E5E7EB";
  const textMain = isDark ? "#F3F6FC" : "#111827";
  const textMuted = isDark ? "#9CA3AF" : "#6B7280";

  // ── 1. ROLE-WISE PREPARATION PATHS ────────────────────────────────────────────
  if (mode === "roles") {
    const activeRole = rolePaths.find((r) => r.slug === selectedRoleSlug) || rolePaths[0];
    return (
      <div style={{ display: "grid", gridTemplateColumns: "320px 1fr", gap: 16 }}>
        <div
          style={{
            padding: 14,
            borderRadius: 12,
            backgroundColor: cardBg,
            border: `1px solid ${borderCol}`,
            maxHeight: 620,
            overflowY: "auto",
            display: "flex",
            flexDirection: "column",
            gap: 6,
          }}
        >
          <div style={{ fontSize: 12, fontWeight: 700, color: "#6D28D9", marginBottom: 4 }}>
            {rolePaths.length} ENGINEERING & DATA ROLE TRACKS
          </div>
          {rolePaths.map((r) => {
            const active = activeRole?.slug === r.slug;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelectedRoleSlug(r.slug)}
                style={{
                  textAlign: "left",
                  padding: "10px 12px",
                  borderRadius: 8,
                  border: active ? "1.5px solid #6D28D9" : `1px solid ${borderCol}`,
                  backgroundColor: active ? "#F5F3FF" : subBg,
                  color: active ? "#4C1D95" : textMain,
                  cursor: "pointer",
                }}
              >
                <div style={{ fontSize: 13, fontWeight: 700 }}>{r.title}</div>
                <div style={{ fontSize: 11, color: active ? "#6D28D9" : textMuted }}>
                  {r.category}
                  {r.dnaAlignment?.readinessEstimatePercent !== null
                    ? ` · ${r.dnaAlignment.readinessEstimatePercent}% DNA Match`
                    : ""}
                </div>
              </button>
            );
          })}
        </div>

        {activeRole && (
          <div
            style={{
              padding: 20,
              borderRadius: 12,
              backgroundColor: cardBg,
              border: `1px solid ${borderCol}`,
              display: "flex",
              flexDirection: "column",
              gap: 14,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
              <div>
                <span style={{ fontSize: 11, fontWeight: 700, color: "#6D28D9" }}>{activeRole.category}</span>
                <h2 style={{ margin: "2px 0 6px", fontSize: 20, fontWeight: 800, color: textMain }}>
                  {activeRole.title}
                </h2>
                <p style={{ margin: 0, fontSize: 13, color: textMuted }}>{activeRole.summary}</p>
              </div>
              {activeRole.dnaAlignment?.readinessEstimatePercent !== null && (
                <div style={{ padding: "8px 14px", borderRadius: 10, backgroundColor: "#F5F3FF", border: "1px solid #DDD6FE", textAlign: "center" }}>
                  <div style={{ fontSize: 10, fontWeight: 700, color: "#6D28D9" }}>DNA MATCH</div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: "#4C1D95" }}>
                    {activeRole.dnaAlignment.readinessEstimatePercent}%
                  </div>
                </div>
              )}
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div style={{ padding: 12, borderRadius: 9, backgroundColor: subBg, border: `1px solid ${borderCol}` }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: textMain, marginBottom: 6 }}>Required Technical Skills</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {activeRole.requiredSkills.map((s: string) => {
                    const matched = activeRole.dnaAlignment?.matchedSkills?.includes(s);
                    return (
                      <span
                        key={s}
                        style={{
                          fontSize: 11,
                          padding: "3px 8px",
                          borderRadius: 999,
                          backgroundColor: matched ? "#ECFDF5" : "#FFFFFF",
                          border: `1px solid ${matched ? "#A7F3D0" : borderCol}`,
                          color: matched ? "#065F46" : textMain,
                        }}
                      >
                        {matched ? "✓ " : ""}{s}
                      </span>
                    );
                  })}
                </div>
              </div>

              <div style={{ padding: 12, borderRadius: 9, backgroundColor: subBg, border: `1px solid ${borderCol}` }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: textMain, marginBottom: 6 }}>Recommended DSA Patterns</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {activeRole.recommendedDsaTopics.map((t: string) => (
                    <span
                      key={t}
                      style={{
                        fontSize: 11,
                        padding: "3px 8px",
                        borderRadius: 999,
                        backgroundColor: "#F5F3FF",
                        color: "#6D28D9",
                      }}
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div style={{ padding: 12, borderRadius: 9, backgroundColor: subBg, border: `1px solid ${borderCol}` }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: textMain, marginBottom: 6 }}>Core CS & Architecture</div>
                <ul style={{ margin: 0, paddingLeft: 16, fontSize: 12, color: textMuted }}>
                  {activeRole.coreSubjects.map((c: string) => <li key={c}>{c}</li>)}
                </ul>
              </div>
              <div style={{ padding: 12, borderRadius: 9, backgroundColor: subBg, border: `1px solid ${borderCol}` }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: textMain, marginBottom: 6 }}>Recommended Portfolio Projects</div>
                <ul style={{ margin: 0, paddingLeft: 16, fontSize: 12, color: textMuted }}>
                  {activeRole.sampleProjectIdeas.map((p: string) => <li key={p}>{p}</li>)}
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ── 2. SIMULATED COMPANY MOCK ASSESSMENTS ────────────────────────────────────
  if (mode === "mocks") {
    if (authRequired) {
      return (
        <div style={{ padding: 28, borderRadius: 12, backgroundColor: cardBg, border: `1px solid ${borderCol}`, textAlign: "center" }}>
          <Timer size={28} color="#6D28D9" style={{ margin: "0 auto 10px" }} />
          <h3 style={{ margin: "0 0 6px", color: textMain }}>Sign In to Launch Timed Mock Assessments</h3>
          <p style={{ margin: 0, fontSize: 13, color: textMuted }}>
            Cognalyze simulated company rounds track section accuracy and auto-save weak areas to your Brain Notes.
          </p>
        </div>
      );
    }

    const handleLaunchMock = async () => {
      const res = await fetch("/api/question-bank/mock-assessments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          companyName: mockCompany,
          roleName: mockRole,
          questionCount: 4,
          durationMinutes: 45,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setActiveMock(data.mock);
        setMockResult(null);
        const initAns: Record<string, any> = {};
        for (const q of data.mock.questions) {
          initAns[q.id] = {
            language: q.type === "SQL" ? "sql" : "python",
            code: q.starterCode?.python || q.starterCode?.sql || "",
            writtenAnswer: "",
          };
        }
        setMockAnswers(initAns);
        loadMocks();
      }
    };

    const handleSubmitMock = async () => {
      if (!activeMock) return;
      setSubmittingMock(true);
      try {
        const answers = Object.entries(mockAnswers).map(([questionId, val]) => ({
          questionId,
          ...val,
        }));
        const res = await fetch("/api/question-bank/mock-assessments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "submit", mockId: activeMock.id, answers }),
        });
        const data = await res.json();
        if (data.success) {
          setMockResult(data.mock);
          setActiveMock(null);
          onBrainNoteCaptured?.();
          loadMocks();
        }
      } finally {
        setSubmittingMock(false);
      }
    };

    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div
          style={{
            padding: 16,
            borderRadius: 12,
            backgroundColor: cardBg,
            border: `1px solid ${borderCol}`,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 12,
          }}
        >
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#6D28D9", display: "flex", alignItems: "center", gap: 5 }}>
              <ShieldCheck size={14} /> COGNALYZE SIMULATED ASSESSMENT (PRACTICE ONLY — NOT OFFICIAL EMPLOYER TEST)
            </div>
            <h2 style={{ margin: "4px 0 0", fontSize: 18, fontWeight: 800, color: textMain }}>
              Company & Role Mock Assessment Runner
            </h2>
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <select
              value={mockCompany}
              onChange={(e) => setMockCompany(e.target.value)}
              style={{ padding: "8px 10px", borderRadius: 8, border: `1px solid ${borderCol}`, backgroundColor: subBg, color: textMain, fontSize: 12 }}
            >
              {companies.filter((c) => c !== "All Companies").slice(0, 30).map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <input
              value={mockRole}
              onChange={(e) => setMockRole(e.target.value)}
              placeholder="Target Role"
              style={{ padding: "8px 10px", borderRadius: 8, border: `1px solid ${borderCol}`, backgroundColor: subBg, color: textMain, fontSize: 12 }}
            />

            <button
              type="button"
              onClick={handleLaunchMock}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "8px 16px",
                borderRadius: 8,
                border: "none",
                backgroundColor: "#6D28D9",
                color: "#FFFFFF",
                fontWeight: 700,
                fontSize: 12,
                cursor: "pointer",
              }}
            >
              <Play size={14} /> Start Mock Round
            </button>
          </div>
        </div>

        {activeMock && (
          <div style={{ padding: 18, borderRadius: 12, backgroundColor: cardBg, border: "1.5px solid #6D28D9", display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ fontSize: 12, color: "#5B21B6", backgroundColor: "#F5F3FF", padding: "8px 12px", borderRadius: 8 }}>
              {activeMock.simulationDisclaimer}
            </div>
            {activeMock.questions.map((q: any, idx: number) => (
              <div key={q.id} style={{ padding: 12, borderRadius: 9, border: `1px solid ${borderCol}`, backgroundColor: subBg }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: textMain, marginBottom: 4 }}>
                  Q{idx + 1}. {q.title} ({q.domain} · {q.difficulty})
                </div>
                <p style={{ fontSize: 12, color: textMuted, margin: "0 0 8px" }}>{q.question}</p>
                {q.type === "Coding" || q.type === "DSA" || q.type === "SQL" ? (
                  <textarea
                    rows={5}
                    value={mockAnswers[q.id]?.code || ""}
                    onChange={(e) =>
                      setMockAnswers((prev) => ({
                        ...prev,
                        [q.id]: { ...prev[q.id], code: e.target.value },
                      }))
                    }
                    placeholder="Write Python/JS/SQL code here..."
                    style={{ width: "100%", fontFamily: "monospace", fontSize: 12, padding: 8, borderRadius: 6, border: `1px solid ${borderCol}` }}
                  />
                ) : (
                  <textarea
                    rows={3}
                    value={mockAnswers[q.id]?.writtenAnswer || ""}
                    onChange={(e) =>
                      setMockAnswers((prev) => ({
                        ...prev,
                        [q.id]: { ...prev[q.id], writtenAnswer: e.target.value },
                      }))
                    }
                    placeholder="Explain root cause, design choice, and edge cases..."
                    style={{ width: "100%", fontSize: 12, padding: 8, borderRadius: 6, border: `1px solid ${borderCol}` }}
                  />
                )}
              </div>
            ))}

            <div>
              <button
                type="button"
                disabled={submittingMock}
                onClick={handleSubmitMock}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "9px 18px",
                  borderRadius: 8,
                  border: "none",
                  backgroundColor: "#6D28D9",
                  color: "#FFFFFF",
                  fontWeight: 700,
                  fontSize: 13,
                  cursor: "pointer",
                }}
              >
                <Send size={14} /> {submittingMock ? "Grading Mock..." : "Submit Mock Assessment"}
              </button>
            </div>
          </div>
        )}

        {mockResult && (
          <div style={{ padding: 18, borderRadius: 12, backgroundColor: "#F5F3FF", border: "1px solid #C4B5FD" }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: "#4C1D95" }}>
              Diagnostic Score: {mockResult.score}/100 ({mockResult.title})
            </div>
            {mockResult.weaknessReport?.length > 0 && (
              <div style={{ marginTop: 8, fontSize: 12, color: "#5B21B6" }}>
                <strong>Weak Areas Auto-Saved to Brain Notes:</strong> {mockResult.weaknessReport.join(" · ")}
              </div>
            )}
          </div>
        )}

        {mocks.length > 0 && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 10 }}>
            {mocks.map((m) => (
              <div key={m.id} style={{ padding: 12, borderRadius: 10, backgroundColor: cardBg, border: `1px solid ${borderCol}`, fontSize: 12 }}>
                <div style={{ fontWeight: 700, color: textMain }}>{m.title}</div>
                <div style={{ color: textMuted, marginTop: 4 }}>
                  Status: {m.status} {m.status === "submitted" ? `· Score: ${m.score}/100` : ""}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // ── 3. PERFORMANCE ANALYTICS & ADAPTIVE DNA PLAN ────────────────────────────
  if (authRequired) {
    return (
      <div style={{ padding: 28, borderRadius: 12, backgroundColor: cardBg, border: `1px solid ${borderCol}`, textAlign: "center" }}>
        <BarChart3 size={28} color="#6D28D9" style={{ margin: "0 auto 10px" }} />
        <h3 style={{ margin: "0 0 6px", color: textMain }}>Sign In to View Question Intelligence Analytics</h3>
        <p style={{ margin: 0, fontSize: 13, color: textMuted }}>
          Track domain accuracy, hint independence, and Student DNA-driven daily practice priorities.
        </p>
      </div>
    );
  }

  if (!analytics) {
    return <div style={{ padding: 20, fontSize: 13, color: textMuted }}>Loading analytics...</div>;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
        {[
          { label: "Verified Attempts", val: analytics.summary.totalAttempts },
          { label: "Acceptance Rate", val: `${analytics.summary.overallAccuracy}%` },
          { label: "Avg 10-Agent Score", val: `${analytics.summary.avgScore}/100` },
          { label: "Brain Notes Captured", val: analytics.summary.totalBrainNotes },
          { label: "Needs Revision", val: analytics.summary.needsRevisionCount },
        ].map((kpi) => (
          <div key={kpi.label} style={{ padding: 14, borderRadius: 10, backgroundColor: cardBg, border: `1px solid ${borderCol}` }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: textMuted }}>{kpi.label}</div>
            <div style={{ fontSize: 22, fontWeight: 800, color: "#6D28D9", marginTop: 4 }}>{kpi.val}</div>
          </div>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
        <div style={{ padding: 16, borderRadius: 12, backgroundColor: cardBg, border: `1px solid ${borderCol}` }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: textMain, marginBottom: 10 }}>
            Adaptive Next Steps ({analytics.recommendations.targetRole})
          </div>
          {analytics.recommendations.revisionDue.length > 0 && (
            <div style={{ marginBottom: 10, padding: 10, borderRadius: 8, backgroundColor: "#FFFBEB", fontSize: 12, color: "#92400E" }}>
              <strong>Revision Due Today:</strong> {analytics.recommendations.revisionDue.map((r: any) => r.title).join(" · ")}
            </div>
          )}
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {analytics.recommendations.highYieldNext.slice(0, 5).map((q: any) => (
              <div key={q.id} style={{ padding: 9, borderRadius: 8, backgroundColor: subBg, border: `1px solid ${borderCol}`, fontSize: 12 }}>
                <div style={{ fontWeight: 700, color: textMain }}>{q.title}</div>
                <div style={{ color: "#6D28D9", fontSize: 11 }}>{q.adaptiveReason}</div>
              </div>
            ))}
          </div>
        </div>

        <div style={{ padding: 16, borderRadius: 12, backgroundColor: cardBg, border: `1px solid ${borderCol}` }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: textMain, marginBottom: 10 }}>
            Domain Accuracy & Hint Independence
          </div>
          {analytics.domainBreakdown.length === 0 ? (
            <div style={{ fontSize: 12, color: textMuted }}>
              No graded submissions yet. Complete your first coding or conceptual submission to unlock honest domain analytics.
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {analytics.domainBreakdown.map((d: any) => (
                <div key={d.domain} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, padding: 8, borderRadius: 7, backgroundColor: subBg }}>
                  <span style={{ fontWeight: 700, color: textMain }}>{d.domain}</span>
                  <span style={{ color: "#6D28D9", fontWeight: 700 }}>{d.accuracyPercent}% ({d.attempts} runs)</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

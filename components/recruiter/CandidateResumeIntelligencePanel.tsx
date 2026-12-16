"use client";

import React, { useEffect, useState } from "react";
import { ShieldCheck, MessageSquare, AlertTriangle, FileCheck2 } from "lucide-react";
import type { CompetitiveResumeIntelligenceReport, EvidenceObject } from "@/lib/resume/intelligence/types";

export default function CandidateResumeIntelligencePanel({ candidateId }: { candidateId: string }) {
  const [loading, setLoading] = useState(true);
  const [consentNote, setConsentNote] = useState("");
  const [advisoryNotice, setAdvisoryNotice] = useState("");
  const [dnaAuthorized, setDnaAuthorized] = useState(false);
  const [report, setReport] = useState<CompetitiveResumeIntelligenceReport | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [qaResult, setQaResult] = useState<{
    answer: string;
    citedEvidence: EvidenceObject[];
    needsInterviewValidation: string[];
  } | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetch(`/api/recruiter/candidates/${candidateId}/intelligence`);
        const data = await res.json();
        if (!res.ok) {
          if (active) setErrorMsg(data.error || "Unable to load consent-gated candidate intelligence.");
          return;
        }
        if (active) {
          setDnaAuthorized(Boolean(data.studentDnaAuthorized));
          setConsentNote(data.consentNote || "");
          setAdvisoryNotice(data.advisoryNotice || "");
          setReport(data.intelligence || null);
        }
      } catch {
        if (active) setErrorMsg("Failed to fetch candidate intelligence dossier.");
      } finally {
        if (active) setLoading(false);
      }
    }
    if (candidateId) load();
    return () => {
      active = false;
    };
  }, [candidateId]);

  const handleAsk = async (presetQ?: string) => {
    const q = (presetQ || question).trim();
    if (!q) return;
    if (presetQ) setQuestion(presetQ);
    setAsking(true);
    try {
      const res = await fetch(`/api/recruiter/candidates/${candidateId}/intelligence`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setQaResult({
          answer: data.answer,
          citedEvidence: Array.isArray(data.citedEvidence) ? data.citedEvidence : [],
          needsInterviewValidation: Array.isArray(data.needsInterviewValidation) ? data.needsInterviewValidation : [],
        });
      }
    } finally {
      setAsking(false);
    }
  };

  if (loading) {
    return (
      <div style={{ background: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: 10, padding: 18, marginTop: 20, fontSize: 13, color: "#6B7280" }}>
        Loading consent-gated Resume &amp; Student DNA Intelligence...
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div style={{ background: "#FEF2F2", border: "1px solid #FECACA", borderRadius: 10, padding: 16, marginTop: 20, fontSize: 13, color: "#991B1B", display: "flex", alignItems: "center", gap: 8 }}>
        <AlertTriangle size={16} /> {errorMsg}
      </div>
    );
  }

  return (
    <div style={{ background: "#FFFFFF", border: "1px solid #DDD6FE", borderRadius: 12, padding: 20, marginTop: 24 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <ShieldCheck size={18} color="#6D28D9" />
          <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: "#111827" }}>
            Multi-Agent Candidate Evidence &amp; Recruiter Assistant
          </h3>
        </div>
        <span
          style={{
            fontSize: 11,
            fontWeight: 700,
            padding: "3px 10px",
            borderRadius: 999,
            background: dnaAuthorized ? "#ECFDF5" : "#FFFBEB",
            color: dnaAuthorized ? "#065F46" : "#92400E",
            border: `1px solid ${dnaAuthorized ? "#A7F3D0" : "#FDE68A"}`,
          }}
        >
          {dnaAuthorized ? "Student DNA Consent Verified" : "Application Resume Only"}
        </span>
      </div>

      <p style={{ fontSize: 12, color: "#4B5563", margin: "0 0 12px" }}>
        {consentNote} {advisoryNotice}
      </p>

      {report && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10, marginBottom: 16 }}>
          <div style={{ background: "#F5F3FF", borderRadius: 8, padding: 10 }}>
            <div style={{ fontSize: 18, fontWeight: 800, color: "#6D28D9" }}>{report.scores.overall_score}/100</div>
            <div style={{ fontSize: 11, color: "#5B21B6" }}>Overall Evidence Score</div>
          </div>
          <div style={{ background: "#FAF9F6", border: "1px solid #E5E7EB", borderRadius: 8, padding: 10 }}>
            <div style={{ fontSize: 18, fontWeight: 800 }}>{report.technical_skills.filter((s) => s.category === "INDEPENDENTLY_VERIFIED" || s.category === "DEMONSTRATED").length}</div>
            <div style={{ fontSize: 11, color: "#4B5563" }}>Demonstrated Skills</div>
          </div>
          <div style={{ background: "#FAF9F6", border: "1px solid #E5E7EB", borderRadius: 8, padding: 10 }}>
            <div style={{ fontSize: 18, fontWeight: 800 }}>{report.technical_skills.filter((s) => s.category === "CLAIMED").length}</div>
            <div style={{ fontSize: 11, color: "#4B5563" }}>Claims Needing Interview Check</div>
          </div>
          <div style={{ background: "#FAF9F6", border: "1px solid #E5E7EB", borderRadius: 8, padding: 10 }}>
            <div style={{ fontSize: 18, fontWeight: 800 }}>{report.disagreements.length}</div>
            <div style={{ fontSize: 11, color: "#4B5563" }}>Adversarial Flags</div>
          </div>
        </div>
      )}

      {/* Evidence-Linked Recruiter Q&A Assistant */}
      <div style={{ background: "#FAF9F6", border: "1px solid #E5E7EB", borderRadius: 10, padding: 14 }}>
        <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}>
          <MessageSquare size={14} color="#6D28D9" /> Ask Evidence-Linked Questions
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
          {[
            "What supports this candidate's core technical proficiency?",
            "Which claims need validation in an interview?",
            "Which role requirements lack verified evidence?",
          ].map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => handleAsk(preset)}
              style={{ fontSize: 11, padding: "4px 8px", borderRadius: 6, border: "1px solid #DDD6FE", background: "#FFFFFF", color: "#5B21B6", cursor: "pointer" }}
            >
              {preset}
            </button>
          ))}
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about specific skills, projects, or verification gaps..."
            style={{ flex: "1 1 200px", minWidth: 0, border: "1px solid #D1D5DB", borderRadius: 8, padding: "8px 10px", fontSize: 13 }}
          />
          <button
            type="button"
            disabled={asking || !question.trim()}
            onClick={() => handleAsk()}
            style={{ background: "#6D28D9", color: "#FFFFFF", border: "none", borderRadius: 8, padding: "8px 14px", fontSize: 13, fontWeight: 600, cursor: asking ? "wait" : "pointer" }}
          >
            {asking ? "Analyzing..." : "Ask Assistant"}
          </button>
        </div>

        {qaResult && (
          <div style={{ marginTop: 12, background: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: 8, padding: 12 }}>
            <div style={{ whiteSpace: "pre-wrap", fontSize: 13, color: "#111827", marginBottom: 8 }}>{qaResult.answer}</div>
            {qaResult.citedEvidence.length > 0 && (
              <div style={{ fontSize: 11, color: "#4B5563" }}>
                <strong style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                  <FileCheck2 size={12} color="#6D28D9" /> Supporting Evidence IDs:
                </strong>{" "}
                {qaResult.citedEvidence.map((e) => `[${e.evidence_id}: ${e.source_reference}]`).join(" · ")}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

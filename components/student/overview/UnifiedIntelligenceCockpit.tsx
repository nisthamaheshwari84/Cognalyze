"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Brain,
  Code2,
  Briefcase,
  FileText,
  Mic,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";

interface CockpitProps {
  isDark: boolean;
  isAuthenticated: boolean;
}

export default function UnifiedIntelligenceCockpit({ isDark, isAuthenticated }: CockpitProps) {
  const [osData, setOsData] = useState<any | null>(null);
  const [featuredOpps, setFeaturedOpps] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) {
      setOsData(null);
      setFeaturedOpps([]);
      return;
    }

    let active = true;
    setLoading(true);
    Promise.allSettled([
      fetch("/api/student/intelligence-os").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/opportunities?page=1&pageSize=6").then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([osRes, oppRes]) => {
        if (!active) return;
        if (osRes.status === "fulfilled" && osRes.value?.intelligence) {
          setOsData(osRes.value.intelligence);
        }
        if (oppRes.status === "fulfilled" && oppRes.value) {
          const list = oppRes.value.featuredForYou || oppRes.value.allMatches || [];
          setFeaturedOpps(list.slice(0, 3));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  if (!isAuthenticated || (!loading && !osData)) return null;

  const cardBg = isDark ? "#0D1A2D" : "#FFFFFF";
  const subBg = isDark ? "#13243A" : "#FAF9F6";
  const borderCol = isDark ? "#243A55" : "#E5E7EB";
  const textMain = isDark ? "#F3F6FC" : "#111827";
  const textMuted = isDark ? "#9CA3AF" : "#6B7280";

  if (loading && !osData) {
    return (
      <div
        style={{
          padding: 18,
          borderRadius: 12,
          backgroundColor: cardBg,
          border: `1px solid ${borderCol}`,
          fontSize: 13,
          color: textMuted,
        }}
      >
        Synchronizing Unified Career Intelligence OS across Student DNA, Placement Profile, Projects, Resume, Interview & Opportunity Radar...
      </div>
    );
  }

  if (!osData) return null;

  return (
    <section
      aria-label="Unified Career Intelligence OS"
      style={{
        padding: 20,
        borderRadius: 14,
        backgroundColor: cardBg,
        border: `1.5px solid ${isDark ? "#4C1D95" : "#DDD6FE"}`,
        display: "flex",
        flexDirection: "column",
        gap: 16,
      }}
    >
      {/* Top Status & Readiness */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12 }}>
        <div>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11, fontWeight: 700, color: "#6D28D9", textTransform: "uppercase" }}>
            <Sparkles size={13} />
            Unified Student Career Intelligence OS · {osData.careerTargets.primaryRole}
          </div>
          <h2 style={{ margin: "4px 0 4px", fontSize: 18, fontWeight: 800, color: textMain }}>
            {osData.dashboardBrief.whereStudentStands}
          </h2>
          <p style={{ margin: 0, fontSize: 12, color: textMuted }}>{osData.readiness.explanation}</p>
        </div>

        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <div style={{ padding: "8px 14px", borderRadius: 10, backgroundColor: "#F5F3FF", border: "1px solid #DDD6FE", textAlign: "center" }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: "#6D28D9" }}>READINESS</div>
            <div style={{ fontSize: 18, fontWeight: 800, color: "#4C1D95" }}>
              {osData.readiness.overallReadinessScore === null ? "Unassessed" : `${osData.readiness.overallReadinessScore}/100`}
            </div>
          </div>

          <Link
            href={osData.dashboardBrief.doTodayAction.href}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: "10px 15px",
              borderRadius: 9,
              backgroundColor: "#6D28D9",
              color: "#FFFFFF",
              fontSize: 12,
              fontWeight: 700,
              textDecoration: "none",
            }}
          >
            <span>Do Today: {osData.dashboardBrief.doTodayAction.title}</span>
            <ArrowRight size={14} />
          </Link>
        </div>
      </div>

      {/* Connected Module Signals Strip */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 10 }}>
        <Link href="/question-bank" style={{ textDecoration: "none", padding: 12, borderRadius: 10, backgroundColor: subBg, border: `1px solid ${borderCol}` }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#6D28D9", display: "flex", alignItems: "center", gap: 5 }}>
            <Code2 size={13} /> Question Bank & Brain Notes
          </div>
          <div style={{ fontSize: 14, fontWeight: 800, color: textMain, marginTop: 4 }}>
            {osData.moduleSignals.dsaAndQuestionBank.totalAttempts} Attempts · {osData.moduleSignals.dsaAndQuestionBank.acceptanceRate}% Pass
          </div>
          <div style={{ fontSize: 11, color: textMuted }}>
            {osData.moduleSignals.dsaAndQuestionBank.needsRevisionCount} Brain Note(s) due for revision
          </div>
        </Link>

        <Link href="/student/projects" style={{ textDecoration: "none", padding: 12, borderRadius: 10, backgroundColor: subBg, border: `1px solid ${borderCol}` }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#6D28D9", display: "flex", alignItems: "center", gap: 5 }}>
            <Briefcase size={13} /> Project Intelligence Lab
          </div>
          <div style={{ fontSize: 14, fontWeight: 800, color: textMain, marginTop: 4 }}>
            {osData.moduleSignals.projectLab.evaluatedProjects}/{osData.moduleSignals.projectLab.totalProjects} Evaluated
          </div>
          <div style={{ fontSize: 11, color: textMuted }}>
            {osData.moduleSignals.projectLab.verifiedRepoNames[0] || "Connect & defend a project"}
          </div>
        </Link>

        <Link href="/student/resume" style={{ textDecoration: "none", padding: 12, borderRadius: 10, backgroundColor: subBg, border: `1px solid ${borderCol}` }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#6D28D9", display: "flex", alignItems: "center", gap: 5 }}>
            <FileText size={13} /> Resume Intelligence
          </div>
          <div style={{ fontSize: 14, fontWeight: 800, color: textMain, marginTop: 4 }}>
            {osData.moduleSignals.resumeIntelligence.latestScore !== null
              ? `Score ${osData.moduleSignals.resumeIntelligence.latestScore}/100`
              : "Not Evaluated Yet"}
          </div>
          <div style={{ fontSize: 11, color: textMuted }}>
            {osData.moduleSignals.resumeIntelligence.versionCount} saved version(s)
          </div>
        </Link>

        <Link href="/interview" style={{ textDecoration: "none", padding: 12, borderRadius: 10, backgroundColor: subBg, border: `1px solid ${borderCol}` }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#6D28D9", display: "flex", alignItems: "center", gap: 5 }}>
            <Mic size={13} /> Interview & GD Arenas
          </div>
          <div style={{ fontSize: 14, fontWeight: 800, color: textMain, marginTop: 4 }}>
            {osData.moduleSignals.interviewAndGd.interviewEvidenceCount} Interview · {osData.moduleSignals.interviewAndGd.gdEvidenceCount} GD
          </div>
          <div style={{ fontSize: 11, color: textMuted }}>
            {osData.moduleSignals.interviewAndGd.communicationSignal}
          </div>
        </Link>
      </div>

      {/* Contradictions / Unverified Claims Guardrail */}
      {osData.skillMatrix.contradictions?.length > 0 && (
        <div style={{ padding: "10px 14px", borderRadius: 9, backgroundColor: "#FFFBEB", border: "1px solid #FDE68A", fontSize: 12, color: "#92400E", display: "flex", alignItems: "center", gap: 8 }}>
          <AlertTriangle size={15} />
          <span>
            <strong>Evidence Gap Detected:</strong> {osData.skillMatrix.contradictions[0].conflict}
          </span>
        </div>
      )}

      {/* Strengths vs Missing + Featured Opportunities */}
      <div className="grid grid-cols-1 md:grid-cols-[1fr_1.2fr] gap-3.5">
        <div style={{ padding: 14, borderRadius: 10, backgroundColor: subBg, border: `1px solid ${borderCol}`, fontSize: 12 }}>
          <div style={{ fontWeight: 700, color: textMain, marginBottom: 8 }}>
            Verified Strengths vs Missing Requirements
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
            {osData.skillMatrix.verified.map((v: any) => (
              <span key={v.skill} style={{ padding: "2px 8px", borderRadius: 999, backgroundColor: "#ECFDF5", color: "#065F46", fontWeight: 600 }}>
                ✓ {v.skill} ({v.tier})
              </span>
            ))}
            {osData.skillMatrix.declaredOnly.slice(0, 4).map((d: string) => (
              <span key={d} style={{ padding: "2px 8px", borderRadius: 999, backgroundColor: "#F3F4F6", color: "#4B5563" }}>
                Claimed only: {d}
              </span>
            ))}
          </div>
          {osData.skillMatrix.criticalGaps.length > 0 && (
            <div style={{ color: "#B91C1C" }}>
              <strong>Priority Gaps:</strong> {osData.skillMatrix.criticalGaps.slice(0, 3).map((g: any) => g.skill).join(" · ")}
            </div>
          )}
        </div>

        <div style={{ padding: 14, borderRadius: 10, backgroundColor: subBg, border: `1px solid ${borderCol}`, fontSize: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <span style={{ fontWeight: 700, color: textMain }}>Featured Opportunities For You</span>
            <Link href="/opportunities" style={{ fontSize: 11, fontWeight: 700, color: "#6D28D9", textDecoration: "none" }}>
              Explore All Opportunities →
            </Link>
          </div>
          {featuredOpps.length === 0 ? (
            <div style={{ color: textMuted }}>
              Open Opportunity Radar to view live eligible internships, jobs, and hackathons matched to your DNA.
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {featuredOpps.map((m: any) => (
                <div key={m.opportunityId || m.opportunity?.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <span style={{ fontWeight: 600, color: textMain }}>
                    {m.opportunity?.title} · <span style={{ color: textMuted }}>{m.opportunity?.companyName}</span>
                  </span>
                  <span style={{ fontSize: 11, fontWeight: 700, color: "#6D28D9", whiteSpace: "nowrap" }}>
                    {m.fitScore ?? m.matchScore}% · {m.eligibilityLabel || "Match"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

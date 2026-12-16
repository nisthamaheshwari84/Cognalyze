"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  FolderGit2,
  Code2,
  ArrowRight,
  GitPullRequest,
  Dna,
  Users,
  Compass,
  FileCheck
} from "lucide-react";
import { Button, Badge, Card } from "@/components/ui/design-system";
import CognalyzeLogo from "@/components/CognalyzeLogo";
import InteractiveScreeningWorkflow from "@/components/landing/InteractiveScreeningWorkflow";

export default function Home() {
  const router = useRouter();
  const [loadingSection, setLoadingSection] = useState<string | null>(null);
  const [session, setSession] = useState<{
    loading: boolean;
    authenticated: boolean;
    user?: any;
    studentProfile?: any;
    recruiterProfile?: any;
  }>({ loading: true, authenticated: false });

  useEffect(() => {
    let isMounted = true;
    async function checkSession() {
      try {
        const res = await fetch("/api/auth/session");
        if (res.ok) {
          const data = await res.json();
          if (isMounted) {
            setSession({
              loading: false,
              authenticated: !!data.authenticated,
              user: data.user,
              studentProfile: data.studentProfile,
              recruiterProfile: data.recruiterProfile,
            });
          }
        } else {
          if (isMounted) setSession({ loading: false, authenticated: false });
        }
      } catch {
        if (isMounted) setSession({ loading: false, authenticated: false });
      }
    }
    checkSession();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleSelect = async (section: "student" | "recruiter" | "post") => {
    if (loadingSection !== null) return;
    setLoadingSection(section);

    const resetTimer = setTimeout(() => {
      setLoadingSection(null);
    }, 3000);

    const targetUrl =
      section === "post"
        ? "/post"
        : section === "student"
        ? "/student/dashboard"
        : "/recruiter/dashboard";

    try {
      if (section === "recruiter") {
        await fetch("/api/auth/demo", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ role: "recruiter" }),
        }).catch(() => {});
      } else if (section === "student") {
        await fetch("/api/auth/role", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ role: "student" }),
        }).catch(() => {});
      }
    } catch {}

    clearTimeout(resetTimer);
    if (typeof window !== "undefined") {
      window.location.assign(targetUrl);
    } else {
      router.push(targetUrl);
    }
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundColor: "#F6F5F1",
        color: "#17191C",
        fontFamily: "var(--font-inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif)",
      }}
    >
      {/* ── TOP HEADER (Minimal, Professional) ── */}
      <header
        style={{
          borderBottom: "1px solid #E4E1DA",
          backgroundColor: "#FFFFFF",
          minHeight: 60,
          display: "flex",
          alignItems: "center",
          position: "sticky",
          top: 0,
          zIndex: 30,
        }}
        className="px-3 sm:px-8 py-2 sm:py-0"
      >
        <div style={{ maxWidth: 1280, width: "100%", margin: "0 auto", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <Link href="/" style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
            <CognalyzeLogo variant="symbol-only" size={28} priority />
            <span
              style={{
                fontSize: 15,
                fontWeight: 700,
                letterSpacing: "-0.4px",
                color: "var(--text-primary, #162A43)",
              }}
            >
              COGNALYZE
            </span>
          </Link>

          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <Link href="/post" style={{ textDecoration: "none" }}>
              <button
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  minHeight: 32,
                  padding: "0 10px",
                  fontSize: 12,
                  fontWeight: 600,
                  borderRadius: 6,
                  border: "1px solid #E4E1DA",
                  backgroundColor: "#EEF4FD",
                  color: "#356AE6",
                  cursor: "pointer",
                  transition: "all 150ms ease",
                }}
                className="hover:bg-[#DCE7FB]"
                title="Browse Unified Feed"
              >
                <span>📢</span>
                <span className="hidden sm:inline">Feed / Post</span>
                <span className="sm:hidden">Feed</span>
              </button>
            </Link>
            {session.authenticated ? (
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span className="hidden md:inline" style={{ fontSize: 12, color: "#667085" }}>
                  Signed in as <strong>{session.user?.fullName || session.user?.name || "Member"}</strong>
                </span>
                <Link href={session.user?.accountType === "recruiter" || session.user?.role === "recruiter" ? "/recruiter/dashboard" : "/student/dashboard"}>
                  <Button variant="primary" size="sm">
                    Open Workspace →
                  </Button>
                </Link>
              </div>
            ) : (
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <Link href="/login">
                  <Button variant="ghost" size="sm">
                    Sign In
                  </Button>
                </Link>
                <Link href="/signup">
                  <Button variant="primary" size="sm">
                    Get Started
                  </Button>
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ── HERO SECTION (Section 24: Evidence before decisions) ── */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-10 sm:pt-16 pb-10 sm:pb-12 text-center">
        <div style={{ display: "inline-flex", marginBottom: 16 }}>
          <Badge variant="cobalt" icon={false}>
            EVIDENCE-FIRST HIRING & CAREER INTELLIGENCE
          </Badge>
        </div>

        <h1
          style={{
            fontSize: "clamp(2rem, 4.5vw, 3.2rem)",
            fontWeight: 700,
            lineHeight: 1.15,
            letterSpacing: "-0.8px",
            color: "#162A43",
            margin: "0 auto 16px",
            maxWidth: 820,
          }}
        >
          Evidence before decisions.
          <br />
          <span style={{ color: "#356AE6" }}>Understand candidates beyond the resume.</span>
        </h1>

        <p
          style={{
            fontSize: "clamp(1rem, 1.8vw, 1.15rem)",
            color: "#667085",
            maxWidth: 640,
            margin: "0 auto 32px",
            lineHeight: 1.55,
          }}
        >
          Connect resumes, projects, GitHub activity, skills, and real verified evidence into one cohesive hiring intelligence layer.
        </p>

        {/* ── THE 3 CORE ENTRY OPTIONS (Student, Recruiter, Post) ── */}
        <div
          style={{
            maxWidth: 1120,
            margin: "0 auto 56px",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 280px), 1fr))",
            gap: 24,
            textAlign: "left",
          }}
        >
          {/* 1. STUDENT OPTION */}
          <div
            id="option-student"
            onClick={() => handleSelect("student")}
            style={{
              backgroundColor: "#FFFFFF",
              border: "1px solid #E4E1DA",
              borderRadius: 14,
              padding: "28px 24px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              boxShadow: "0 1px 3px rgba(16, 24, 40, 0.05)",
              cursor: "pointer",
              transition: "all 200ms cubic-bezier(0.2, 0.8, 0.2, 1)",
              position: "relative",
              overflow: "hidden",
            }}
            className="hover:-translate-y-1 hover:shadow-lg hover:border-[#356AE6]"
          >
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
                <div
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 12,
                    backgroundColor: "#EEF4FD",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 24,
                  }}
                >
                  🎓
                </div>
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    letterSpacing: "0.8px",
                    padding: "3px 8px",
                    borderRadius: 4,
                    backgroundColor: "#EEF4FD",
                    color: "#356AE6",
                    border: "1px solid #D2E0FB",
                  }}
                >
                  STUDENT PORTAL
                </span>
              </div>

              <h2 style={{ fontSize: 24, fontWeight: 700, margin: "0 0 8px", color: "#162A43", letterSpacing: "-0.5px" }}>
                Student
              </h2>

              <p style={{ fontSize: 13, color: "#667085", lineHeight: 1.5, margin: "0 0 20px" }}>
                Track opportunities, prep for interviews, build your resume.
              </p>

              <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 24 }}>
                {[
                  "Verified Opportunities & Hackathons",
                  "100% Gated 6-Stage Recruitment Sim",
                  "SDE 455 DSA Mastery Tracker",
                  "6-Template Resume Builder & ATS Diagnostics",
                ].map((feat, idx) => (
                  <div key={idx} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: "#475467" }}>
                    <span style={{ color: "#356AE6", fontWeight: 700, fontSize: 13 }}>✓</span>
                    <span>{feat}</span>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleSelect("student");
              }}
              disabled={loadingSection !== null}
              style={{
                width: "100%",
                padding: "12px 16px",
                borderRadius: 8,
                border: "none",
                backgroundColor: "#356AE6",
                color: "#FFFFFF",
                fontSize: 13,
                fontWeight: 600,
                cursor: "pointer",
                boxShadow: "0 2px 4px rgba(53, 106, 230, 0.2)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                transition: "all 150ms ease",
              }}
              className="hover:bg-[#2858C7]"
            >
              <span>{loadingSection === "student" ? "Opening Student..." : "Open Student"}</span>
              <ArrowRight size={14} />
            </button>
          </div>

          {/* 2. RECRUITER OPTION */}
          <div
            id="option-recruiter"
            onClick={() => handleSelect("recruiter")}
            style={{
              backgroundColor: "#FFFFFF",
              border: "1px solid #E4E1DA",
              borderRadius: 14,
              padding: "28px 24px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              boxShadow: "0 1px 3px rgba(16, 24, 40, 0.05)",
              cursor: "pointer",
              transition: "all 200ms cubic-bezier(0.2, 0.8, 0.2, 1)",
              position: "relative",
              overflow: "hidden",
            }}
            className="hover:-translate-y-1 hover:shadow-lg hover:border-[#162A43]"
          >
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
                <div
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 12,
                    backgroundColor: "#F0EFEA",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 24,
                  }}
                >
                  💼
                </div>
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    letterSpacing: "0.8px",
                    padding: "3px 8px",
                    borderRadius: 4,
                    backgroundColor: "#F0EFEA",
                    color: "#162A43",
                    border: "1px solid #D1CDC4",
                  }}
                >
                  ENTERPRISE SUITE
                </span>
              </div>

              <h2 style={{ fontSize: 24, fontWeight: 700, margin: "0 0 8px", color: "#162A43", letterSpacing: "-0.5px" }}>
                Recruiter
              </h2>

              <p style={{ fontSize: 13, color: "#667085", lineHeight: 1.5, margin: "0 0 20px" }}>
                Manage hiring, screen candidates, run assessments.
              </p>

              <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 24 }}>
                {[
                  "5-Agent Adversarial Hiring Committee",
                  "Two-Pass Two-Tier Candidate Ranker",
                  "JD Intelligence & Nuanced Dealbreakers",
                  "Proctored Technical & Behavioral Analytics",
                ].map((feat, idx) => (
                  <div key={idx} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: "#475467" }}>
                    <span style={{ color: "#162A43", fontWeight: 700, fontSize: 13 }}>✓</span>
                    <span>{feat}</span>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleSelect("recruiter");
              }}
              disabled={loadingSection !== null}
              style={{
                width: "100%",
                padding: "12px 16px",
                borderRadius: 8,
                border: "none",
                backgroundColor: "#162A43",
                color: "#FFFFFF",
                fontSize: 13,
                fontWeight: 600,
                cursor: "pointer",
                boxShadow: "0 2px 4px rgba(22, 42, 67, 0.2)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                transition: "all 150ms ease",
              }}
              className="hover:opacity-90"
            >
              <span>{loadingSection === "recruiter" ? "Opening Recruiter..." : "Open Recruiter"}</span>
              <ArrowRight size={14} />
            </button>
          </div>

          {/* 3. POST OPTION */}
          <div
            id="option-post"
            onClick={() => handleSelect("post")}
            style={{
              backgroundColor: "#FFFFFF",
              border: "1px solid #E4E1DA",
              borderRadius: 14,
              padding: "28px 24px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              boxShadow: "0 1px 3px rgba(16, 24, 40, 0.05)",
              cursor: "pointer",
              transition: "all 200ms cubic-bezier(0.2, 0.8, 0.2, 1)",
              position: "relative",
              overflow: "hidden",
            }}
            className="hover:-translate-y-1 hover:shadow-lg hover:border-[#059669]"
          >
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
                <div
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 12,
                    backgroundColor: "#EAF4EE",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 24,
                  }}
                >
                  📢
                </div>
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    letterSpacing: "0.8px",
                    padding: "3px 8px",
                    borderRadius: 4,
                    backgroundColor: "#EAF4EE",
                    color: "#059669",
                    border: "1px solid #B7DFC7",
                  }}
                >
                  SHARED COMMUNITY
                </span>
              </div>

              <h2 style={{ fontSize: 24, fontWeight: 700, margin: "0 0 8px", color: "#162A43", letterSpacing: "-0.5px" }}>
                Post
              </h2>

              <p style={{ fontSize: 13, color: "#667085", lineHeight: 1.5, margin: "0 0 20px" }}>
                Browse hiring posts, opportunities, and community updates.
              </p>

              <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 24 }}>
                {[
                  "Hiring Posts with Real Student Fit-Scores",
                  "Recruiter Indicators & Potential Candidate Counts",
                  "Professional Architecture & Interview Debriefs",
                  "Hackathon & Open-Source Collaboration Requests",
                ].map((feat, idx) => (
                  <div key={idx} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: "#475467" }}>
                    <span style={{ color: "#059669", fontWeight: 700, fontSize: 13 }}>✓</span>
                    <span>{feat}</span>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleSelect("post");
              }}
              disabled={loadingSection !== null}
              style={{
                width: "100%",
                padding: "12px 16px",
                borderRadius: 8,
                border: "none",
                backgroundColor: "#059669",
                color: "#FFFFFF",
                fontSize: 13,
                fontWeight: 600,
                cursor: "pointer",
                boxShadow: "0 2px 4px rgba(5, 150, 105, 0.2)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                transition: "all 150ms ease",
              }}
              className="hover:bg-[#047857]"
            >
              <span>{loadingSection === "post" ? "Opening Post..." : "Open Post"}</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>

        {/* ── INTERACTIVE 5-STAGE EVIDENCE WORKFLOW ── */}
        <InteractiveScreeningWorkflow />
      </section>

      {/* ── 3 CORE PILLARS (Sections 13, 14, 15) ── */}
      <section style={{ maxWidth: 1200, margin: "0 auto", padding: "32px 24px 64px" }}>
        <div style={{ textAlign: "center", marginBottom: 40 }}>
          <h2 style={{ fontSize: 24, fontWeight: 700, color: "#162A43", margin: "0 0 8px" }}>
            Complex Engine. Simple Interface.
          </h2>
          <p style={{ fontSize: 14, color: "#667085", maxWidth: 520, margin: "0 auto" }}>
            Every screen answers: What am I looking at? Why does it matter? What evidence supports it? What should I do next?
          </p>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 280px), 1fr))", gap: 20 }}>
          {/* Pillar 1: Decision Room */}
          <Card>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
              <div style={{ width: 32, height: 32, borderRadius: 6, backgroundColor: "#EEF4FD", color: "#356AE6", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <GitPullRequest size={16} />
              </div>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "#162A43" }}>
                The Decision Room
              </h3>
            </div>
            <p style={{ fontSize: 13, color: "#667085", lineHeight: 1.5, margin: "0 0 16px" }}>
              Progressive candidate screening without black-box AI scores. Clear funnel gating from 1,000 resumes down to the 5 top-evidence finalists.
            </p>
            <div style={{ padding: "8px 12px", background: "#F6F5F1", borderRadius: 6, fontSize: 11, color: "#162A43", fontWeight: 600 }}>
              Illustrative Funnel: Large applicant pool → Screened → Shortlisted → Final Review
            </div>
          </Card>

          {/* Pillar 2: Candidate & Role DNA */}
          <Card>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
              <div style={{ width: 32, height: 32, borderRadius: 6, backgroundColor: "#EAF4EE", color: "#2E7D5B", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Dna size={16} />
              </div>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "#162A43" }}>
                Candidate & Role DNA
              </h3>
            </div>
            <p style={{ fontSize: 13, color: "#667085", lineHeight: 1.5, margin: "0 0 16px" }}>
              Rigorous distinction between MUST HAVE and GOOD TO HAVE requirements. Living capability profiles that update continuously as projects deploy.
            </p>
            <div style={{ padding: "8px 12px", background: "#F6F5F1", borderRadius: 6, fontSize: 11, color: "#2E7D5B", fontWeight: 600 }}>
              ✓ Verified Skills • Gaps Identified • Evidence-Backed
            </div>
          </Card>

          {/* Pillar 3: Evidence Ledger */}
          <Card>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
              <div style={{ width: 32, height: 32, borderRadius: 6, backgroundColor: "#FDF6E9", color: "#B7791F", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <ShieldCheck size={16} />
              </div>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "#162A43" }}>
                Evidence-First Trust Layer
              </h3>
            </div>
            <p style={{ fontSize: 13, color: "#667085", lineHeight: 1.5, margin: "0 0 16px" }}>
              Every skill claim visually links to its source: GitHub commits, LeetCode performance, live apps, or flags uncorroborated resume claims.
            </p>
            <div style={{ padding: "8px 12px", background: "#F6F5F1", borderRadius: 6, fontSize: 11, color: "#B7791F", fontWeight: 600 }}>
              Zero Hallucinations • Verifiable Provenance
            </div>
          </Card>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer style={{ borderTop: "1px solid #E4E1DA", backgroundColor: "#FFFFFF", padding: "32px 24px", textAlign: "center", fontSize: 12, color: "#6B7280" }}>
        <div style={{ maxWidth: 1200, margin: "0 auto", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <CognalyzeLogo variant="symbol-only" size={22} />
            <span style={{ fontWeight: 700, color: "#162A43" }}>COGNALYZE</span>
            <span>• Evidence-first Career & Hiring Intelligence</span>
          </div>
          <nav aria-label="Footer legal links" style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "center" }}>
            <Link href="/about" style={{ color: "#4B5563", textDecoration: "none", fontWeight: 600 }}>About</Link>
            <Link href="/about#faq" style={{ color: "#4B5563", textDecoration: "none", fontWeight: 600 }}>FAQ</Link>
            <Link href="/privacy" style={{ color: "#4B5563", textDecoration: "none", fontWeight: 600 }}>Privacy Policy</Link>
            <Link href="/terms" style={{ color: "#4B5563", textDecoration: "none", fontWeight: 600 }}>Terms of Service</Link>
            <Link href="/cookies" style={{ color: "#4B5563", textDecoration: "none", fontWeight: 600 }}>Cookies</Link>
            <Link href="/refund" style={{ color: "#4B5563", textDecoration: "none", fontWeight: 600 }}>Refund Policy</Link>
            <Link href="/trust" style={{ color: "#6D28D9", textDecoration: "none", fontWeight: 700 }}>Trust &amp; Data Rights</Link>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event("cognalyze:open-cookie-preferences"))}
              style={{ background: "none", border: "none", padding: 0, color: "#4B5563", fontSize: 12, fontWeight: 600, cursor: "pointer", textDecoration: "underline" }}
            >
              Cookie Preferences
            </button>
          </nav>
        </div>
      </footer>
    </div>
  );
}
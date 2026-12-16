"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Compass,
  FolderGit2,
  Layers,
  Search,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import { CompanyTrack } from "@/lib/skill-hub-store";
import {
  generateSessionBrief,
  getDomainStatus,
  registerStudentAdaptiveProfile,
  getDailyAdaptivePlan,
  getDomainReadiness,
  SessionBrief,
} from "@/lib/skills/adaptive-engine";
import SessionBriefModal from "@/components/skills/SessionBriefModal";
import CustomInterviewModal from "@/components/skills/CustomInterviewModal";
import { getAdaptiveRecommendation } from "@/lib/skills/candidate-history";
import AppNav from "@/components/AppNav";
import {
  V2_DOMAINS,
  V2_SKILLS,
  getSkillBySlug,
  searchSkillsAndDomains,
} from "@/lib/skills/v2/catalog";
import {
  CAREER_PATHWAY_CLUSTERS,
  V2_CAREER_PATHWAYS,
  computePathwayProgress,
  getPathwayBySlug,
  searchPathways,
} from "@/lib/skills/v2/pathways";
import {
  CandidateSkillMasterySnapshot,
  CareerPathwayCategory,
  SkillAvailabilityStatus,
  SkillDifficulty,
  SkillEvidenceRecord,
  SkillTechnologyType,
} from "@/lib/skills/v2/types";
import { PathwayCatalogCard, SkillCatalogCard } from "@/components/skills/v2/SkillHubCards";

type PrimaryTab = "home" | "explore" | "learning" | "evidence";
type ExploreSubTab = "skills" | "domains" | "pathways" | "arenas";
type LearningStatusFilter = "all" | "not_started" | "in_progress" | "completed";

const SKILLS_PAGE_SIZE = 24;

const PRESERVED_ARENAS = [
  { slug: "ai_data_arena", name: "AI & Data Arena", icon: "🧠", href: "/student/skills/ai-data" },
  { slug: "dsa_coding", name: "DSA Coding & 455 Sheet", icon: "⚡", href: "/student/skills/dsa" },
  { slug: "cs_fundamentals", name: "CS Fundamentals", icon: "💻", href: "/student/skills/cs-interview" },
  { slug: "code_comprehension", name: "Code Comprehension", icon: "🔬", href: "/student/skills/code-comprehension" },
  { slug: "system_design", name: "System Design", icon: "🏗️", href: "/student/skills/system-design" },
  { slug: "behavioral_hr", name: "Behavioral & HR", icon: "🤝", href: "/student/skills/behavioral" },
  { slug: "aptitude_reasoning", name: "Aptitude & Reasoning", icon: "🧮", href: "/student/skills/aptitude" },
  { slug: "communication_english", name: "Spoken English", icon: "🎙️", href: "/student/skills/communication" },
];

export default function SkillPracticeHubPage() {
  const [candidateId, setCandidateId] = useState("");
  const [userProfileName, setUserProfileName] = useState("");
  const [allTracks, setAllTracks] = useState<CompanyTrack[]>([]);
  const [selectedTrackSlug, setSelectedTrackSlug] = useState<
    "service_mass" | "service_elite" | "product_mid" | "product_faang"
  >("product_mid");

  // Navigation State
  const [activePrimaryTab, setActivePrimaryTab] = useState<PrimaryTab>("home");
  const [exploreSubTab, setExploreSubTab] = useState<ExploreSubTab>("skills");

  // Discovery Search & Filters
  const [skillQuery, setSkillQuery] = useState("");
  const [domainFilter, setDomainFilter] = useState("");
  const [levelFilter, setLevelFilter] = useState<SkillDifficulty | "">("");
  const [typeFilter, setTypeFilter] = useState<SkillTechnologyType | "">("");
  const [availabilityFilter, setAvailabilityFilter] = useState<SkillAvailabilityStatus | "">("");
  const [learningStatusFilter, setLearningStatusFilter] = useState<LearningStatusFilter>("all");
  const [careerFilter, setCareerFilter] = useState("");
  const [visibleSkillsCount, setVisibleSkillsCount] = useState(SKILLS_PAGE_SIZE);
  const [selectedCluster, setSelectedCluster] = useState<CareerPathwayCategory | "all">("all");

  // Student-Scoped Preferences & Evidence State
  const [selectedPathwaySlug, setSelectedPathwaySlug] = useState<string | null>(null);
  const [savedSkillSlugs, setSavedSkillSlugs] = useState<string[]>([]);
  const [v2Snapshots, setV2Snapshots] = useState<Record<string, CandidateSkillMasterySnapshot>>({});
  const [evidenceRecords, setEvidenceRecords] = useState<SkillEvidenceRecord[]>([]);
  const [remediationItems, setRemediationItems] = useState<
    Array<{
      skillSlug: string;
      assessmentId: string;
      assessmentType: string;
      scorePercent: number;
      weakConceptTags: string[];
      recommendedLessonSlugs: string[];
      attemptedAt: string;
    }>
  >([]);
  const [dnaSyncSummary, setDnaSyncSummary] = useState<{
    verifiedRecordsCount: number;
    exposureOnlyCount: number;
    syncedToDnaCount: number;
  }>({ verifiedRecordsCount: 0, exposureOnlyCount: 0, syncedToDnaCount: 0 });
  const [revisionCards, setRevisionCards] = useState<
    Array<{ id: string; skillSlug: string; lessonSlug: string; cardId: string; status: string; nextReviewAt: string }>
  >([]);
  const [loading, setLoading] = useState(true);

  // Preserved Adaptive Modals & Progressive Disclosure State
  const [exploreTracksOpen, setExploreTracksOpen] = useState(false);
  const [funnelExpanded, setFunnelExpanded] = useState(false);
  const [expandedRoundIdx, setExpandedRoundIdx] = useState<number | null>(null);
  const [activeWhyDomain, setActiveWhyDomain] = useState<string | null>(null);
  const [showDailyPlanSteps, setShowDailyPlanSteps] = useState(false);
  const [activeBrief, setActiveBrief] = useState<SessionBrief | null>(null);
  const [briefTargetHref, setBriefTargetHref] = useState<string>("");
  const [isBriefOpen, setIsBriefOpen] = useState(false);
  const [isCustomInterviewOpen, setIsCustomInterviewOpen] = useState(false);

  const loadHubData = async (cId: string) => {
    setLoading(true);
    try {
      const [tracksRes, v2Res, prefRes, evRes, memRes] = await Promise.all([
        fetch(`/api/skills/tracks?candidateId=${encodeURIComponent(cId)}`),
        fetch(`/api/skills/v2/catalog${cId ? `?candidateId=${encodeURIComponent(cId)}` : ""}`),
        cId
          ? fetch(`/api/skills/v2/preferences?candidateId=${encodeURIComponent(cId)}`)
          : Promise.resolve(null),
        cId
          ? fetch(`/api/skills/v2/evidence?candidateId=${encodeURIComponent(cId)}`)
          : Promise.resolve(null),
        cId
          ? fetch(`/api/skills/v2/memory?candidateId=${encodeURIComponent(cId)}`)
          : Promise.resolve(null),
      ]);

      if (tracksRes.ok) {
        const tracksData = await tracksRes.json();
        if (tracksData.tracks) setAllTracks(tracksData.tracks);
        if (tracksData.studentTracks?.length > 0) {
          setSelectedTrackSlug(tracksData.studentTracks[0]);
        }
      }

      if (v2Res.ok) {
        const v2Json = await v2Res.json();
        if (v2Json?.snapshots) setV2Snapshots(v2Json.snapshots);
      }

      if (prefRes?.ok) {
        const prefJson = await prefRes.json();
        if (prefJson?.preferences) {
          setSelectedPathwaySlug(prefJson.preferences.selectedPathwaySlug || null);
          setSavedSkillSlugs(prefJson.preferences.savedSkillSlugs || []);
        }
      } else {
        setSelectedPathwaySlug(null);
        setSavedSkillSlugs([]);
      }

      if (evRes?.ok) {
        const evJson = await evRes.json();
        if (Array.isArray(evJson?.records)) {
          setEvidenceRecords(evJson.records);
        }
        if (Array.isArray(evJson?.remediationItems)) {
          setRemediationItems(evJson.remediationItems);
        } else {
          setRemediationItems([]);
        }
        if (evJson?.dnaSyncSummary) {
          setDnaSyncSummary(evJson.dnaSyncSummary);
        }
      } else {
        setEvidenceRecords([]);
        setRemediationItems([]);
        setDnaSyncSummary({ verifiedRecordsCount: 0, exposureOnlyCount: 0, syncedToDnaCount: 0 });
      }

      if (memRes?.ok) {
        const memJson = await memRes.json();
        if (Array.isArray(memJson?.revisionQueue)) {
          setRevisionCards(memJson.revisionQueue);
        }
      } else {
        setRevisionCards([]);
      }
    } catch {
      // Non-fatal fallback
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("openInterview") === "custom") setIsCustomInterviewOpen(true);
      const tabParam = params.get("tab");
      if (tabParam === "explore" || tabParam === "learning" || tabParam === "evidence" || tabParam === "home") {
        setActivePrimaryTab(tabParam);
      }
      const viewParam = params.get("view");
      if (viewParam === "domains" || viewParam === "pathways" || viewParam === "arenas" || viewParam === "skills") {
        setActivePrimaryTab("explore");
        setExploreSubTab(viewParam);
      }
    }

    async function initUser() {
      try {
        const sess = await fetch("/api/auth/session").then((r) => (r.ok ? r.json() : null));
        if (sess?.authenticated && sess?.user?.id) {
          setCandidateId(sess.user.id);
          const name = sess.studentProfile?.fullName || sess.user.fullName || "My Profile";
          setUserProfileName(name);
          if (typeof window !== "undefined") {
            localStorage.setItem("cognalyze_student_id", sess.user.id);
          }

          if (sess.studentProfile) {
            const strong = (sess.studentProfile.skills || [])
              .filter((s: any) => s.level === "Advanced" || s.level === "Expert")
              .map((s: any) => s.name || s);
            const weak = (sess.studentProfile.skills || [])
              .filter((s: any) => s.level === "Beginner")
              .map((s: any) => s.name || s);
            const claims = (sess.studentProfile.projects || []).map(
              (p: any) => `Built ${p.title || p.name || "Project"}`
            );

            registerStudentAdaptiveProfile({
              id: sess.user.id,
              name,
              strongAreas: strong.length > 0 ? strong : ["Core Problem Solving"],
              weakAreas: weak.length > 0 ? weak : ["System Depth"],
              verifiedClaims: claims,
            });
          }

          void loadHubData(sess.user.id);
          return;
        }
      } catch {
        // Fallback to unauthenticated catalog view
      }
      void loadHubData("");
    }

    void initUser();
  }, []);

  const handleSelectTrack = async (
    slug: "service_mass" | "service_elite" | "product_mid" | "product_faang"
  ) => {
    setSelectedTrackSlug(slug);
    try {
      await fetch("/api/skills/tracks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ candidateId, targetTracks: [slug] }),
      });
    } catch {}
  };

  const handleSwitchCandidateProfile = (newId: string) => {
    setCandidateId(newId);
    if (typeof window !== "undefined") {
      localStorage.setItem("cognalyze_student_id", newId);
    }
    void loadHubData(newId);
  };

  const handleSelectTargetPathway = async (slug: string) => {
    const nextSlug = slug || null;
    setSelectedPathwaySlug(nextSlug);
    if (!candidateId) return;
    try {
      const res = await fetch("/api/skills/v2/preferences", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          candidateId,
          selectedPathwaySlug: nextSlug,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        setSelectedPathwaySlug(json?.preferences?.selectedPathwaySlug || null);
      }
    } catch {}
  };

  const handleToggleSaveSkill = async (skillSlug: string) => {
    if (!candidateId) return;
    try {
      const res = await fetch("/api/skills/v2/preferences", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          candidateId,
          toggleSaveSkillSlug: skillSlug,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        setSavedSkillSlugs(json?.preferences?.savedSkillSlugs || []);
      }
    } catch {}
  };

  const openSessionBrief = (domainSlug: string, href: string) => {
    const brief = generateSessionBrief(selectedTrackSlug, domainSlug, candidateId);
    setActiveBrief(brief);
    setBriefTargetHref(`${href}?track=${selectedTrackSlug}&candidateId=${candidateId}`);
    setIsBriefOpen(true);
  };

  const openFunnelRoundBrief = (roundName: string) => {
    let domainSlug = "cs_fundamentals";
    let targetHref = "/student/skills/cs-interview";
    const nameLower = roundName.toLowerCase();
    if (nameLower.includes("communication") || nameLower.includes("english")) {
      domainSlug = "communication_english";
      targetHref = "/student/skills/communication";
    } else if (nameLower.includes("aptitude") || nameLower.includes("nqt") || nameLower.includes("reasoning")) {
      domainSlug = "aptitude_reasoning";
      targetHref = "/student/skills/aptitude";
    } else if (nameLower.includes("system design") || nameLower.includes("architecture") || nameLower.includes("lld") || nameLower.includes("hld")) {
      domainSlug = "system_design";
      targetHref = "/student/skills/system-design";
    } else if (nameLower.includes("comprehension") || nameLower.includes("code review")) {
      domainSlug = "code_comprehension";
      targetHref = "/student/skills/code-comprehension";
    } else if (nameLower.includes("python") || nameLower.includes("ai") || nameLower.includes("machine learning") || nameLower.includes("data")) {
      domainSlug = "ai_data_arena";
      targetHref = "/student/skills/ai-data";
    } else if (nameLower.includes("behavioral") || nameLower.includes("culture") || nameLower.includes("hr")) {
      domainSlug = "behavioral_hr";
      targetHref = "/student/skills/behavioral";
    } else if (nameLower.includes("coding") || nameLower.includes("dsa") || nameLower.includes("oa")) {
      domainSlug = "dsa_coding";
      targetHref = "/student/skills/dsa";
    }

    const brief = generateSessionBrief(selectedTrackSlug, domainSlug, candidateId);
    setActiveBrief(brief);
    setBriefTargetHref(`${targetHref}?track=${selectedTrackSlug}&candidateId=${candidateId}`);
    setIsBriefOpen(true);
  };

  // Derived Personalized & Catalogue Views
  const activeTrackDetails =
    allTracks.find((t) => t.slug === selectedTrackSlug) || allTracks[2] || allTracks[0];
  const dailyPlan = getDailyAdaptivePlan(candidateId, selectedTrackSlug);
  const recommendedNow = getAdaptiveRecommendation(candidateId, selectedTrackSlug);

  const selectedPathway = useMemo(
    () => (selectedPathwaySlug ? getPathwayBySlug(selectedPathwaySlug) || null : null),
    [selectedPathwaySlug]
  );
  const selectedPathwayProgress = useMemo(
    () => (selectedPathway ? computePathwayProgress(selectedPathway, v2Snapshots) : null),
    [selectedPathway, v2Snapshots]
  );

  // Real student progress splits (no fabricated numbers)
  const snapshotList = useMemo(() => Object.values(v2Snapshots), [v2Snapshots]);
  const inProgressSkills = useMemo(
    () =>
      snapshotList
        .filter((s) => s.highestTier >= 1 && s.highestTier < 5)
        .map((snap) => ({ snap, skill: getSkillBySlug(snap.skillSlug) }))
        .filter((x): x is { snap: CandidateSkillMasterySnapshot; skill: NonNullable<ReturnType<typeof getSkillBySlug>> } => Boolean(x.skill)),
    [snapshotList]
  );
  const completedSkills = useMemo(
    () =>
      snapshotList
        .filter((s) => s.highestTier >= 5)
        .map((snap) => ({ snap, skill: getSkillBySlug(snap.skillSlug) }))
        .filter((x): x is { snap: CandidateSkillMasterySnapshot; skill: NonNullable<ReturnType<typeof getSkillBySlug>> } => Boolean(x.skill)),
    [snapshotList]
  );
  const savedSkills = useMemo(
    () =>
      savedSkillSlugs
        .map((slug) => getSkillBySlug(slug))
        .filter((s): s is NonNullable<ReturnType<typeof getSkillBySlug>> => Boolean(s)),
    [savedSkillSlugs]
  );

  const demonstratedEvidence = useMemo(
    () => snapshotList.filter((s) => s.highestTier >= 3),
    [snapshotList]
  );
  const checkpointTestedEvidence = useMemo(
    () => snapshotList.filter((s) => s.highestTier === 2),
    [snapshotList]
  );
  const exposureOnlySkills = useMemo(
    () => snapshotList.filter((s) => s.highestTier === 1),
    [snapshotList]
  );
  const assessmentRecords = useMemo(
    () => evidenceRecords.filter((r) => r.verifiedOnServer && r.evidenceTier >= 5),
    [evidenceRecords]
  );
  const projectRecords = useMemo(
    () => evidenceRecords.filter((r) => r.verifiedOnServer && r.evidenceTier >= 7),
    [evidenceRecords]
  );

  const filteredCatalog = useMemo(() => {
    const base = searchSkillsAndDomains({
      query: skillQuery,
      domainSlug: domainFilter || undefined,
      level: levelFilter || undefined,
      technologyType: typeFilter || undefined,
      availability: availabilityFilter || undefined,
      career: careerFilter || undefined,
    });

    const skills = base.skills.filter((sk) => {
      if (learningStatusFilter === "all") return true;
      const snap = v2Snapshots[sk.slug];
      const tier = snap?.highestTier || 0;
      if (learningStatusFilter === "not_started") return tier === 0;
      if (learningStatusFilter === "in_progress") return tier >= 1 && tier < 5;
      if (learningStatusFilter === "completed") return tier >= 5;
      return true;
    });

    return { domains: base.domains, skills };
  }, [
    skillQuery,
    domainFilter,
    levelFilter,
    typeFilter,
    availabilityFilter,
    careerFilter,
    learningStatusFilter,
    v2Snapshots,
  ]);

  const filteredPathways = useMemo(() => {
    const byQuery = skillQuery.trim() ? searchPathways(skillQuery) : V2_CAREER_PATHWAYS;
    return byQuery.filter((p) => selectedCluster === "all" || p.category === selectedCluster);
  }, [skillQuery, selectedCluster]);

  const homeSearchMatches = useMemo(() => {
    if (!skillQuery.trim()) return null;
    return {
      skills: filteredCatalog.skills.slice(0, 8),
      domains: filteredCatalog.domains.slice(0, 4),
      pathways: filteredPathways.slice(0, 4),
    };
  }, [skillQuery, filteredCatalog, filteredPathways]);

  const availableSkillsSample = useMemo(
    () =>
      V2_SKILLS.filter(
        (s) =>
          s.readinessState === "Published" || s.readinessState === "Content In Progress"
      ).slice(0, 8),
    []
  );

  const getReadinessSemanticStyle = (status: string) => {
    switch (status?.toUpperCase()) {
      case "READY":
      case "VERIFIED":
      case "VERIFIED MASTERY":
      case "HIGH":
        return { bg: "#EAF4EE", text: "#2E7D5B", border: "#C8E4D3" };
      case "DEMONSTRATED":
      case "PROFICIENT":
      case "NEEDS_WORK":
      case "MODERATE":
      case "PRACTICING":
        return { bg: "#FEF7ED", text: "#B7791F", border: "#F8D8A7" };
      case "IN_PROGRESS":
      case "ACTIVE":
      case "EXPLORING":
        return { bg: "#EFF4FE", text: "#356AE6", border: "#D2E0FB" };
      default:
        return { bg: "#F6F5F1", text: "#667085", border: "#E4E1DA" };
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F5F1] text-[#162A43]">
      <AppNav role="student" />

      {/* ── PAGE HEADER (PART 3.1) ── */}
      <header className="bg-white border-b border-[#E4E1DA]">
        <div className="max-w-6xl mx-auto px-5 py-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#64748B]">
                <Link href="/student" className="hover:text-[#356AE6]">
                  Student Dashboard
                </Link>
                <span>/</span>
                <span className="text-[#356AE6] font-bold">Skill Practice</span>
              </div>
              <h1 className="text-2xl font-extrabold tracking-tight text-[#162A43]">
                Skill Practice
              </h1>
              <p className="text-sm text-[#526074] max-w-2xl">
                Build the skills required for your career through structured learning, practical challenges and evidence-based assessment.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Target Career Role Selector */}
              <div className="flex items-center gap-1.5 bg-[#FAF9F6] border border-[#E4E1DA] rounded-xl px-3 py-1.5">
                <Target className="w-3.5 h-3.5 text-[#7C3AED] shrink-0" />
                <select
                  aria-label="Target Career Role"
                  value={selectedPathwaySlug || ""}
                  onChange={(e) => void handleSelectTargetPathway(e.target.value)}
                  className="bg-transparent text-xs font-bold text-[#162A43] outline-none cursor-pointer max-w-[190px]"
                >
                  <option value="">Select target career role…</option>
                  {V2_CAREER_PATHWAYS.map((p) => (
                    <option key={p.id} value={p.slug}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>

              {/* Hiring Tier Selector (Preserved Adaptive Engine) */}
              <div className="flex items-center gap-1.5 bg-[#FAF9F6] border border-[#E4E1DA] rounded-xl px-3 py-1.5">
                <span className="text-[11px] font-semibold text-[#64748B]">Tier:</span>
                <select
                  aria-label="Hiring Tier"
                  value={selectedTrackSlug}
                  onChange={(e) => void handleSelectTrack(e.target.value as any)}
                  className="bg-transparent text-xs font-bold text-[#162A43] outline-none cursor-pointer"
                >
                  <option value="service_mass">Service Mass</option>
                  <option value="service_elite">Service Elite</option>
                  <option value="product_mid">Product &amp; Mid-Tier</option>
                  <option value="product_faang">Tier-1 FAANG</option>
                </select>
              </div>

              {/* Learning Profile Switcher (Preserved) */}
              <div className="flex items-center gap-1.5 bg-[#FAF9F6] border border-[#E4E1DA] rounded-xl px-3 py-1.5">
                <span className="text-[11px] font-semibold text-[#64748B]">Profile:</span>
                <select
                  aria-label="Learning Profile"
                  value={candidateId}
                  onChange={(e) => handleSwitchCandidateProfile(e.target.value)}
                  className="bg-transparent text-xs font-bold text-[#162A43] outline-none cursor-pointer max-w-[140px]"
                >
                  {userProfileName && candidateId && (
                    <option value={candidateId}>{userProfileName}</option>
                  )}
                  {candidateId !== "student-demo" && (
                    <option value="student-demo">Standard Benchmark</option>
                  )}
                  {candidateId !== "student_a" && (
                    <option value="student_a">Benchmark A (SQL)</option>
                  )}
                  {candidateId !== "student_b" && (
                    <option value="student_b">Benchmark B (DSA)</option>
                  )}
                </select>
              </div>

              <button
                type="button"
                onClick={() => setIsCustomInterviewOpen(true)}
                className="px-3.5 py-2 rounded-xl bg-[#7C3AED] text-white text-xs font-bold hover:bg-[#6D28D9] transition-colors inline-flex items-center gap-1.5 shadow-sm"
              >
                <Sparkles className="w-3.5 h-3.5" /> Custom Interview
              </button>
            </div>
          </div>

          {/* Global Search + Primary 4-Tab Navigation */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <nav
              aria-label="Skill Practice sections"
              className="flex items-center gap-1 bg-[#F6F5F1] p-1 rounded-xl border border-[#E4E1DA]"
            >
              {(
                [
                  { id: "home", label: "Home" },
                  { id: "explore", label: "Explore" },
                  { id: "learning", label: "My Learning" },
                  { id: "evidence", label: "My Evidence" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActivePrimaryTab(tab.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    activePrimaryTab === tab.id
                      ? "bg-white text-[#162A43] shadow-sm"
                      : "text-[#64748B] hover:text-[#162A43]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </nav>

            <div className="relative flex-1 min-w-[260px] max-w-md">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={skillQuery}
                onChange={(e) => {
                  setSkillQuery(e.target.value);
                  setVisibleSkillsCount(SKILLS_PAGE_SIZE);
                }}
                placeholder="Search Python, React, Next.js, Gatsby, GenAI, SQL, OS, SDE…"
                className="w-full pl-8 pr-14 py-2 rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] text-xs text-[#162A43] focus:outline-none focus:border-[#356AE6]"
              />
              {skillQuery && (
                <button
                  type="button"
                  onClick={() => setSkillQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-bold text-[#64748B] hover:text-[#162A43]"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-5 py-7 space-y-7">
        {/* Global Instant Search Results Banner when searching on Home / Learning / Evidence */}
        {homeSearchMatches && activePrimaryTab !== "explore" && (
          <section className="bg-white border border-[#E4E1DA] rounded-2xl p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold text-[#162A43]">
                  Search results for &ldquo;{skillQuery}&rdquo;
                </h2>
                <p className="text-xs text-[#64748B]">
                  {filteredCatalog.skills.length} skills · {filteredCatalog.domains.length} domains ·{" "}
                  {filteredPathways.length} career pathways
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActivePrimaryTab("explore");
                  setExploreSubTab("skills");
                }}
                className="text-xs font-bold text-[#356AE6] hover:underline"
              >
                View all filtered results in Explore →
              </button>
            </div>

            {homeSearchMatches.skills.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {homeSearchMatches.skills.map((skill) => (
                  <SkillCatalogCard
                    key={skill.id}
                    skill={skill}
                    snapshot={v2Snapshots[skill.slug]}
                    isSaved={savedSkillSlugs.includes(skill.slug)}
                    canSave={Boolean(candidateId)}
                    onToggleSave={handleToggleSaveSkill}
                  />
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#64748B]">
                No individual skill matched &ldquo;{skillQuery}&rdquo;. Check matching domains or pathways below.
              </p>
            )}

            {homeSearchMatches.pathways.length > 0 && (
              <div className="pt-3 border-t border-[#F0EDE6] flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-[#64748B]">Matching Pathways:</span>
                {homeSearchMatches.pathways.map((pw) => (
                  <Link
                    key={pw.id}
                    href={`/student/skills/pathway/${pw.slug}`}
                    className="text-xs font-bold px-3 py-1 rounded-full bg-[#F5F3FF] border border-[#DDD6FE] text-[#6D28D9] hover:bg-[#EDE9FE]"
                  >
                    {pw.title} →
                  </Link>
                ))}
              </div>
            )}
          </section>
        )}

        {/* ══════════════════════════════════════════════════════════════
            TAB 1: HOME
           ══════════════════════════════════════════════════════════════ */}
        {activePrimaryTab === "home" && (
          <div className="space-y-7">
            {/* 3.2 MY CAREER ROADMAP (PRIMARY PERSONALIZED SECTION) */}
            <section className="bg-white border border-[#E4E1DA] rounded-2xl p-6 shadow-sm space-y-4">
              {selectedPathway && selectedPathwayProgress ? (
                <>
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1.5 max-w-2xl">
                      <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#7C3AED]">
                        <Target className="w-3.5 h-3.5" /> My Career Roadmap
                      </div>
                      <h2 className="text-xl font-extrabold text-[#162A43]">
                        {selectedPathway.title}
                      </h2>
                      <p className="text-xs text-[#526074] leading-relaxed">
                        {selectedPathway.description}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-semibold text-[#64748B]">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#FAF9F6] border border-[#E4E1DA]">
                          {selectedPathway.entryLevel}
                        </span>
                        <span>Estimated scope: {selectedPathway.estimatedWeeks} weeks</span>
                        <span>·</span>
                        <span>
                          {selectedPathwayProgress.completedCount} / {selectedPathwayProgress.totalCount} core skills verified
                        </span>
                      </div>
                    </div>

                    <div className="bg-[#FAF9F6] border border-[#E4E1DA] rounded-xl px-4 py-3 min-w-[200px]">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                        Verified Readiness
                      </div>
                      <div className="text-2xl font-extrabold text-[#162A43] mt-0.5">
                        {selectedPathwayProgress.readinessPercent}%
                      </div>
                      <div className="text-[11px] text-[#526074] mt-0.5">
                        Next: {selectedPathwayProgress.nextRecommendedSkillSlug || "Pathway complete"}
                      </div>
                    </div>
                  </div>

                  {/* Recommended Sequence Chips */}
                  <div className="pt-3 border-t border-[#F0EDE6] space-y-2">
                    <div className="text-xs font-bold text-[#162A43]">
                      Recommended Learning Sequence
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {selectedPathway.orderedSkillSlugs.map((slug, idx) => {
                        const sk = getSkillBySlug(slug);
                        const snap = v2Snapshots[slug];
                        const isNext = selectedPathwayProgress.nextRecommendedSkillSlug === slug;
                        const isDone = Boolean(snap && snap.highestTier >= 4);
                        return (
                          <Link
                            key={slug}
                            href={`/student/skills/explore/${slug}`}
                            className={`px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                              isDone
                                ? "bg-[#EAF4EE] border-[#C8E4D3] text-[#2E7D5B]"
                                : isNext
                                ? "bg-[#EFF4FE] border-[#356AE6] text-[#162A43]"
                                : "bg-[#FAF9F6] border-[#E4E1DA] text-[#526074] hover:border-[#356AE6]"
                            }`}
                          >
                            <span>{idx + 1}.</span>
                            <span>{sk?.title || slug}</span>
                          </Link>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <div className="flex flex-wrap gap-2">
                      {selectedPathwayProgress.nextRecommendedSkillSlug && (
                        <Link
                          href={`/student/skills/explore/${selectedPathwayProgress.nextRecommendedSkillSlug}`}
                          className="px-4 py-2 rounded-xl bg-[#356AE6] text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#2558D4]"
                        >
                          Open Next Skill <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      )}
                      <Link
                        href={`/student/skills/pathway/${selectedPathway.slug}`}
                        className="px-4 py-2 rounded-xl bg-white border border-[#E4E1DA] text-[#162A43] text-xs font-bold hover:border-[#7C3AED]"
                      >
                        View Complete Roadmap
                      </Link>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActivePrimaryTab("explore");
                        setExploreSubTab("pathways");
                      }}
                      className="text-xs font-bold text-[#7C3AED] hover:underline"
                    >
                      Change Career Pathway ({V2_CAREER_PATHWAYS.length})
                    </button>
                  </div>
                </>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1 max-w-2xl">
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#7C3AED]">
                      <Target className="w-3.5 h-3.5" /> My Career Roadmap
                    </div>
                    <h2 className="text-lg font-extrabold text-[#162A43]">
                      Choose a Target Career Role to Unlock Your Personalized Roadmap
                    </h2>
                    <p className="text-xs text-[#526074]">
                      Select one of {V2_CAREER_PATHWAYS.length} structured career pathways (Software Engineering, Frontend, Backend, Data Science, AI/ML, GenAI, Cloud, Security &amp; more) using the Target selector above or explore all pathways.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setActivePrimaryTab("explore");
                        setExploreSubTab("pathways");
                      }}
                      className="px-4 py-2.5 rounded-xl bg-[#162A43] text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#1E3A5F]"
                    >
                      <Compass className="w-3.5 h-3.5" /> Explore {V2_CAREER_PATHWAYS.length} Career Pathways
                    </button>
                  </div>
                </div>
              )}
            </section>

            {/* 3.4 RECOMMENDED NEXT ACTION + ADAPTIVE PLAN */}
            <section className="bg-[#162A43] text-white rounded-2xl p-6 shadow-md space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1.5 max-w-2xl">
                  <div className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-[#C4B5FD]">
                    <span>Recommended Next Action</span>
                    <span>·</span>
                    <span>{recommendedNow.domainName}</span>
                  </div>
                  <h2 className="text-xl font-extrabold tracking-tight">{recommendedNow.focusTitle}</h2>
                  <p className="text-xs text-[#D2E0FB] leading-relaxed">{recommendedNow.reason}</p>
                  <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-[#94A3B8]">
                    <span>Duration: {recommendedNow.estimatedMinutes}m</span>
                    <span>·</span>
                    <span>Level: {recommendedNow.difficulty}</span>
                    <span>·</span>
                    <span>Track: {activeTrackDetails?.name || "Product Tier"}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 self-center">
                  <button
                    type="button"
                    onClick={() =>
                      openSessionBrief(recommendedNow.domainSlug, recommendedNow.targetHref)
                    }
                    className="px-4 py-2.5 rounded-xl bg-[#356AE6] text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#2558D4]"
                  >
                    Start Recommended Session <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowDailyPlanSteps((v) => !v)}
                    className="px-3.5 py-2.5 rounded-xl bg-white/10 text-white text-xs font-semibold hover:bg-white/15"
                  >
                    {showDailyPlanSteps ? "Hide Daily Plan" : "View Adaptive Plan"}
                  </button>
                </div>
              </div>

              {showDailyPlanSteps && (
                <div className="pt-4 border-t border-white/15 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {dailyPlan.steps.map((st) => (
                    <Link
                      key={st.stepNumber}
                      href={st.targetHref}
                      className="bg-white/10 hover:bg-white/15 border border-white/15 rounded-xl p-3 flex flex-col justify-between gap-2 transition-colors"
                    >
                      <div>
                        <div className="text-[10px] font-bold uppercase text-[#93C5FD]">
                          Step {st.stepNumber} · {st.type} · {st.durationMins}m
                        </div>
                        <div className="text-xs font-extrabold text-white mt-1">{st.title}</div>
                      </div>
                      <div className="text-[11px] text-[#D2E0FB] font-semibold">
                        {st.domainName} →
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            {/* 3.3 CONTINUE LEARNING */}
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-extrabold text-[#162A43]">Continue Learning</h2>
                <button
                  type="button"
                  onClick={() => setActivePrimaryTab("learning")}
                  className="text-xs font-bold text-[#356AE6] hover:underline"
                >
                  Open My Learning →
                </button>
              </div>

              {loading ? (
                <div className="bg-white border border-[#E4E1DA] rounded-xl p-5 text-xs text-[#64748B]">
                  Loading your skill progress…
                </div>
              ) : inProgressSkills.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {inProgressSkills.slice(0, 4).map(({ skill, snap }) => (
                    <SkillCatalogCard
                      key={skill.id}
                      skill={skill}
                      snapshot={snap}
                      isSaved={savedSkillSlugs.includes(skill.slug)}
                      canSave={Boolean(candidateId)}
                      onToggleSave={handleToggleSaveSkill}
                    />
                  ))}
                </div>
              ) : (
                <div className="bg-white border border-[#E4E1DA] rounded-xl p-5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-extrabold text-[#162A43]">
                      No skills in progress yet
                    </div>
                    <p className="text-xs text-[#526074] mt-0.5">
                      Start any available interactive workspace or choose a domain to begin recording verified evidence.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActivePrimaryTab("explore");
                      setExploreSubTab("skills");
                    }}
                    className="px-3.5 py-2 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA] text-xs font-bold text-[#162A43] hover:border-[#356AE6]"
                  >
                    Browse Interactive Skills →
                  </button>
                </div>
              )}
            </section>

            {/* 3.5 EXPLORE SKILLS + PRESERVED ARENAS (CONSOLIDATED, NON-DUPLICATED) */}
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-extrabold text-[#162A43]">
                    Explore Skills &amp; Practice Arenas
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Open any individual skill directly or launch Cognalyze&apos;s interactive practice arenas across{" "}
                    {V2_DOMAINS.length} domains and {V2_SKILLS.length} indexed skills.
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setExploreTracksOpen(true)}
                    className="text-xs font-bold text-[#64748B] hover:text-[#162A43]"
                  >
                    Compare 4 Hiring Tiers
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActivePrimaryTab("explore");
                      setExploreSubTab("skills");
                    }}
                    className="text-xs font-bold text-[#356AE6] hover:underline"
                  >
                    Explore All {V2_SKILLS.length} Skills →
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {availableSkillsSample.map((skill) => (
                  <SkillCatalogCard
                    key={skill.id}
                    skill={skill}
                    snapshot={v2Snapshots[skill.slug]}
                    isSaved={savedSkillSlugs.includes(skill.slug)}
                    canSave={Boolean(candidateId)}
                    onToggleSave={handleToggleSaveSkill}
                  />
                ))}
              </div>

              {/* Compact Preserved Interactive Arenas Strip */}
              <div className="bg-white border border-[#E4E1DA] rounded-2xl p-4 shadow-sm space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#162A43]">
                    Interactive Practice &amp; Preparation Arenas
                  </span>
                  <div className="flex items-center gap-3">
                    <Link
                      href="/student/skills/patterns"
                      className="text-xs font-bold text-[#356AE6] hover:underline"
                    >
                      Company Patterns Bank
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setActivePrimaryTab("explore");
                        setExploreSubTab("arenas");
                      }}
                      className="text-xs font-bold text-[#7C3AED] hover:underline"
                    >
                      Open Arena Readiness &amp; Hiring Funnel →
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {PRESERVED_ARENAS.map((arena) => (
                    <Link
                      key={arena.slug}
                      href={arena.href}
                      className="px-3 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA] hover:border-[#356AE6] transition-colors flex items-center gap-2 text-xs font-bold text-[#162A43]"
                    >
                      <span>{arena.icon}</span>
                      <span className="truncate">{arena.name}</span>
                    </Link>
                  ))}
                </div>
              </div>
            </section>

            {/* 3.6 COMPACT LEARNING & EVIDENCE OVERVIEW */}
            <section className="bg-white border border-[#E4E1DA] rounded-2xl p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-sm font-extrabold text-[#162A43]">
                    My Learning &amp; Verified Evidence Summary
                  </h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Real counts derived solely from verified executions, assessments, projects, and saved skills.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActivePrimaryTab("evidence")}
                    className="px-3.5 py-2 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA] text-xs font-bold text-[#162A43] hover:border-[#356AE6]"
                  >
                    Inspect Evidence
                  </button>
                  <Link
                    href="/student/dna"
                    className="px-3.5 py-2 rounded-xl bg-[#F5F3FF] border border-[#DDD6FE] text-xs font-bold text-[#6D28D9] hover:bg-[#EDE9FE]"
                  >
                    Open Student DNA →
                  </Link>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
                {[
                  { label: "Skills In Progress", value: inProgressSkills.length },
                  { label: "Skills Mastered (Tier 5+)", value: completedSkills.length },
                  { label: "Saved Skills", value: savedSkills.length },
                  { label: "Verified Assessments", value: assessmentRecords.length },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="p-3 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA]"
                  >
                    <div className="text-xl font-extrabold text-[#162A43]">{stat.value}</div>
                    <div className="text-[11px] font-semibold text-[#64748B] mt-0.5">
                      {stat.label}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════
            TAB 2: EXPLORE (ALL SKILLS · 20 DOMAINS · 54 PATHWAYS · ARENAS)
           ══════════════════════════════════════════════════════════════ */}
        {activePrimaryTab === "explore" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5 bg-white p-1 rounded-xl border border-[#E4E1DA]">
                {(
                  [
                    { id: "skills", label: `All Skills (${V2_SKILLS.length})` },
                    { id: "domains", label: `Learning Domains (${V2_DOMAINS.length})` },
                    { id: "pathways", label: `Career Pathways (${V2_CAREER_PATHWAYS.length})` },
                    { id: "arenas", label: "Practice Arenas & Funnel" },
                  ] as const
                ).map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setExploreSubTab(sub.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      exploreSubTab === sub.id
                        ? "bg-[#162A43] text-white"
                        : "text-[#526074] hover:text-[#162A43]"
                    }`}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>

              {(domainFilter || levelFilter || typeFilter || availabilityFilter || careerFilter || learningStatusFilter !== "all" || skillQuery) && (
                <button
                  type="button"
                  onClick={() => {
                    setSkillQuery("");
                    setDomainFilter("");
                    setLevelFilter("");
                    setTypeFilter("");
                    setAvailabilityFilter("");
                    setCareerFilter("");
                    setLearningStatusFilter("all");
                    setVisibleSkillsCount(SKILLS_PAGE_SIZE);
                  }}
                  className="text-xs font-bold text-[#356AE6] hover:underline"
                >
                  Reset All Filters
                </button>
              )}
            </div>

            {exploreSubTab === "skills" && (
              <div className="space-y-4">
                {/* Filter Strip */}
                <div className="bg-white border border-[#E4E1DA] rounded-2xl p-4 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
                  <select
                    aria-label="Filter by Domain"
                    value={domainFilter}
                    onChange={(e) => {
                      setDomainFilter(e.target.value);
                      setVisibleSkillsCount(SKILLS_PAGE_SIZE);
                    }}
                    className="px-2.5 py-2 rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] text-xs font-semibold"
                  >
                    <option value="">All Domains ({V2_DOMAINS.length})</option>
                    {V2_DOMAINS.map((d) => (
                      <option key={d.id} value={d.slug}>
                        {d.code}: {d.title}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Filter by Level"
                    value={levelFilter}
                    onChange={(e) => {
                      setLevelFilter(e.target.value as SkillDifficulty | "");
                      setVisibleSkillsCount(SKILLS_PAGE_SIZE);
                    }}
                    className="px-2.5 py-2 rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] text-xs font-semibold"
                  >
                    <option value="">All Levels</option>
                    <option value="beginner">Beginner</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="advanced">Advanced</option>
                  </select>

                  <select
                    aria-label="Filter by Technology Type"
                    value={typeFilter}
                    onChange={(e) => {
                      setTypeFilter(e.target.value as SkillTechnologyType | "");
                      setVisibleSkillsCount(SKILLS_PAGE_SIZE);
                    }}
                    className="px-2.5 py-2 rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] text-xs font-semibold"
                  >
                    <option value="">All Types</option>
                    <option value="language">Language</option>
                    <option value="framework">Framework</option>
                    <option value="library">Library</option>
                    <option value="database">Database</option>
                    <option value="tool">Tool</option>
                    <option value="platform">Platform</option>
                    <option value="concept">Concept</option>
                    <option value="practice_track">Practice Track</option>
                  </select>

                  <select
                    aria-label="Filter by Availability"
                    value={availabilityFilter}
                    onChange={(e) => {
                      setAvailabilityFilter(e.target.value as SkillAvailabilityStatus | "");
                      setVisibleSkillsCount(SKILLS_PAGE_SIZE);
                    }}
                    className="px-2.5 py-2 rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] text-xs font-semibold"
                  >
                    <option value="">All Readiness / Availability</option>
                    <option value="Available">Published Curriculum</option>
                    <option value="In Progress">In Progress / Legacy Arena</option>
                    <option value="Planned">Planned / Not Authored</option>
                  </select>

                  <select
                    aria-label="Filter by Learning Status"
                    value={learningStatusFilter}
                    onChange={(e) =>
                      setLearningStatusFilter(e.target.value as LearningStatusFilter)
                    }
                    className="px-2.5 py-2 rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] text-xs font-semibold"
                  >
                    <option value="all">All Progress Status</option>
                    <option value="not_started">Not Started</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Mastered (Tier 5+)</option>
                  </select>

                  <input
                    type="text"
                    aria-label="Filter by Career Role"
                    value={careerFilter}
                    onChange={(e) => {
                      setCareerFilter(e.target.value);
                      setVisibleSkillsCount(SKILLS_PAGE_SIZE);
                    }}
                    placeholder="Filter career (e.g. Frontend, ML)"
                    className="px-2.5 py-2 rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] text-xs"
                  />
                </div>

                <div className="flex items-center justify-between text-xs text-[#64748B]">
                  <span>
                    Showing{" "}
                    <strong className="text-[#162A43]">
                      {Math.min(visibleSkillsCount, filteredCatalog.skills.length)}
                    </strong>{" "}
                    of <strong className="text-[#162A43]">{filteredCatalog.skills.length}</strong>{" "}
                    matching skills
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {filteredCatalog.skills.slice(0, visibleSkillsCount).map((skill) => (
                    <SkillCatalogCard
                      key={skill.id}
                      skill={skill}
                      snapshot={v2Snapshots[skill.slug]}
                      isSaved={savedSkillSlugs.includes(skill.slug)}
                      canSave={Boolean(candidateId)}
                      onToggleSave={handleToggleSaveSkill}
                    />
                  ))}
                </div>

                {visibleSkillsCount < filteredCatalog.skills.length && (
                  <div className="flex justify-center pt-2">
                    <button
                      type="button"
                      onClick={() => setVisibleSkillsCount((n) => n + SKILLS_PAGE_SIZE)}
                      className="px-5 py-2.5 rounded-xl bg-white border border-[#E4E1DA] text-xs font-bold text-[#162A43] hover:border-[#356AE6] shadow-sm"
                    >
                      Show More Skills ({filteredCatalog.skills.length - visibleSkillsCount} remaining)
                    </button>
                  </div>
                )}
              </div>
            )}

            {exploreSubTab === "domains" && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {V2_DOMAINS.map((d) => {
                  const domainSkills = V2_SKILLS.filter((s) => s.domainId === d.id);
                  const availableCount = domainSkills.filter(
                    (s) => s.availabilityStatus === "Available" || s.availabilityStatus === "In Progress"
                  ).length;
                  return (
                    <div
                      key={d.id}
                      className="bg-white border border-[#E4E1DA] rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-sm"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full border border-[#E4E1DA] bg-[#FAF9F6]"
                            style={{ color: d.accentColor }}
                          >
                            {d.code}
                          </span>
                          <span className="text-[11px] font-semibold text-[#64748B]">
                            {domainSkills.length} skills ({availableCount} active)
                          </span>
                        </div>
                        <h3 className="text-base font-extrabold text-[#162A43] mt-2">{d.title}</h3>
                        <p className="text-xs text-[#526074] mt-1 leading-relaxed">{d.description}</p>
                      </div>

                      <div className="pt-3 border-t border-[#F0EDE6] flex items-center justify-between gap-2">
                        <Link
                          href={`/student/skills/domain/${d.slug}`}
                          className="text-xs font-bold text-[#356AE6] hover:underline"
                        >
                          Browse Domain Skills →
                        </Link>
                        {d.featuredRoute && !d.featuredRoute.includes(`/domain/${d.slug}`) && (
                          <Link
                            href={d.featuredRoute}
                            className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-[#FAF9F6] border border-[#E4E1DA] text-[#162A43] hover:border-[#356AE6]"
                          >
                            Open Arena
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {exploreSubTab === "pathways" && (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedCluster("all")}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold border ${
                      selectedCluster === "all"
                        ? "bg-[#7C3AED] border-[#7C3AED] text-white"
                        : "bg-white border-[#E4E1DA] text-[#526074]"
                    }`}
                  >
                    All Pathways ({V2_CAREER_PATHWAYS.length})
                  </button>
                  {CAREER_PATHWAY_CLUSTERS.map((cl) => {
                    const count = V2_CAREER_PATHWAYS.filter((p) => p.category === cl.id).length;
                    return (
                      <button
                        key={cl.id}
                        type="button"
                        onClick={() => setSelectedCluster(cl.id)}
                        className={`px-3 py-1.5 rounded-full text-xs font-bold border ${
                          selectedCluster === cl.id
                            ? "bg-[#7C3AED] border-[#7C3AED] text-white"
                            : "bg-white border-[#E4E1DA] text-[#526074]"
                        }`}
                      >
                        {cl.title} ({count})
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredPathways.map((pathway) => (
                    <PathwayCatalogCard
                      key={pathway.id}
                      pathway={pathway}
                      progress={computePathwayProgress(pathway, v2Snapshots)}
                      isTarget={selectedPathwaySlug === pathway.slug}
                      canSetTarget={Boolean(candidateId)}
                      onSelectTarget={(slug) => void handleSelectTargetPathway(slug)}
                    />
                  ))}
                </div>
              </div>
            )}

            {exploreSubTab === "arenas" && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {PRESERVED_ARENAS.map((dom) => {
                    const domainStatus = getDomainStatus(candidateId, dom.slug, selectedTrackSlug);
                    const readiness = getDomainReadiness(candidateId, dom.slug);
                    const isWhyOpen = activeWhyDomain === dom.slug;
                    const badgeStyle = getReadinessSemanticStyle(readiness.status);

                    return (
                      <div
                        key={dom.slug}
                        className="bg-white border border-[#E4E1DA] rounded-2xl p-5 flex flex-col justify-between gap-3 shadow-sm"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="text-lg">{dom.icon}</span>
                              <h3 className="text-sm font-extrabold text-[#162A43]">{dom.name}</h3>
                            </div>
                            <span
                              style={{
                                background: badgeStyle.bg,
                                color: badgeStyle.text,
                                borderColor: badgeStyle.border,
                              }}
                              className="text-[10px] font-bold uppercase px-2 py-0.5 rounded border"
                            >
                              {readiness.status.replace("_", " ")}
                            </span>
                          </div>

                          <div className="text-xs text-[#162A43]">
                            <span className="text-[#64748B]">Focus: </span>
                            <strong>{domainStatus.focusToday.split("&")[0].trim()}</strong>
                          </div>
                          <p className="text-[11px] text-[#64748B] leading-relaxed">{readiness.reason}</p>

                          {isWhyOpen ? (
                            <div className="p-2.5 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA] text-[11px] text-[#162A43]">
                              <div className="flex justify-between items-center mb-1">
                                <span className="font-bold text-[#356AE6]">Why this:</span>
                                <button
                                  type="button"
                                  onClick={() => setActiveWhyDomain(null)}
                                  className="text-[#64748B]"
                                >
                                  ✕
                                </button>
                              </div>
                              {domainStatus.whyRecommended}
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setActiveWhyDomain(dom.slug)}
                              className="text-[11px] font-bold text-[#356AE6]"
                            >
                              Why this? ▾
                            </button>
                          )}
                        </div>

                        <div className="pt-3 border-t border-[#F0EDE6] space-y-2">
                          <div className="grid grid-cols-3 gap-1.5">
                            <Link
                              href={`${dom.href}?mode=learn`}
                              className="py-1.5 rounded-lg bg-[#FAF9F6] border border-[#E4E1DA] text-[11px] font-bold text-center text-[#162A43]"
                            >
                              Learn
                            </Link>
                            <Link
                              href={`${dom.href}?mode=practice`}
                              className="py-1.5 rounded-lg bg-[#FAF9F6] border border-[#E4E1DA] text-[11px] font-bold text-center text-[#162A43]"
                            >
                              Practice
                            </Link>
                            <Link
                              href={`${dom.href}?mode=interview`}
                              className="py-1.5 rounded-lg bg-[#FAF9F6] border border-[#E4E1DA] text-[11px] font-bold text-center text-[#162A43]"
                            >
                              Interview
                            </Link>
                          </div>
                          <button
                            type="button"
                            onClick={() => openSessionBrief(dom.slug, dom.href)}
                            className="w-full py-2 rounded-xl bg-[#356AE6] text-white text-xs font-bold hover:bg-[#2558D4]"
                          >
                            Start Calibrated Session →
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Preserved Hiring Funnel */}
                {activeTrackDetails && (
                  <div className="bg-white border border-[#E4E1DA] rounded-2xl overflow-hidden shadow-sm">
                    <button
                      type="button"
                      onClick={() => setFunnelExpanded(!funnelExpanded)}
                      className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-[#FAF9F6]"
                    >
                      <div>
                        <div className="text-sm font-extrabold text-[#162A43]">
                          Hiring Funnel · {activeTrackDetails.name}
                        </div>
                        <div className="text-xs text-[#64748B]">
                          {activeTrackDetails.round_structure?.length || 4} hiring rounds calibrated to{" "}
                          {activeTrackDetails.typical_ctc_range}
                        </div>
                      </div>
                      <span className="text-xs font-bold text-[#356AE6]">
                        {funnelExpanded ? "Hide Funnel ↑" : "View Funnel ↓"}
                      </span>
                    </button>

                    {funnelExpanded && (
                      <div className="px-5 pb-5 pt-3 border-t border-[#E4E1DA] space-y-2.5">
                        {activeTrackDetails.round_structure?.map((round, idx) => {
                          const isExpanded = expandedRoundIdx === idx;
                          return (
                            <div
                              key={round.round_number}
                              className="rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] p-3.5 space-y-2"
                            >
                              <button
                                type="button"
                                onClick={() => setExpandedRoundIdx(isExpanded ? null : idx)}
                                className="w-full flex items-center justify-between text-left"
                              >
                                <div className="flex items-center gap-2">
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#EFF4FE] text-[#356AE6]">
                                    Round {round.round_number}
                                  </span>
                                  <span className="text-xs font-extrabold text-[#162A43]">
                                    {round.name}
                                  </span>
                                </div>
                                <span className="text-xs font-bold text-[#B7791F]">
                                  {round.typical_elimination_rate}
                                </span>
                              </button>
                              {isExpanded && (
                                <div className="pt-2 border-t border-[#E4E1DA] flex flex-wrap items-center justify-between gap-2">
                                  <p className="text-xs text-[#526074] max-w-xl">{round.description}</p>
                                  <button
                                    type="button"
                                    onClick={() => openFunnelRoundBrief(round.name)}
                                    className="px-3.5 py-1.5 rounded-xl bg-[#356AE6] text-white text-xs font-bold"
                                  >
                                    Practice This Round →
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════
            TAB 3: MY LEARNING (ACTIVE · SAVED · COMPLETED · PROJECTS · ASSESSMENTS)
           ══════════════════════════════════════════════════════════════ */}
        {activePrimaryTab === "learning" && (
          <div className="space-y-6">
            <section className="space-y-3">
              <h2 className="text-base font-extrabold flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#356AE6]" /> Active Skills ({inProgressSkills.length})
              </h2>
              {inProgressSkills.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {inProgressSkills.map(({ skill, snap }) => (
                    <SkillCatalogCard
                      key={skill.id}
                      skill={skill}
                      snapshot={snap}
                      isSaved={savedSkillSlugs.includes(skill.slug)}
                      canSave={Boolean(candidateId)}
                      onToggleSave={handleToggleSaveSkill}
                    />
                  ))}
                </div>
              ) : (
                <p className="bg-white border border-[#E4E1DA] rounded-xl p-4 text-xs text-[#64748B]">
                  No skills currently in progress. Start an available skill from Explore to track real progress here.
                </p>
              )}
            </section>

            <section className="space-y-3">
              <h2 className="text-base font-extrabold flex items-center gap-2">
                <Target className="w-4 h-4 text-[#B7791F]" /> Targeted Remediation Queue ({remediationItems.length})
              </h2>
              {remediationItems.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {remediationItems.slice(0, 6).map((rem) => (
                    <Link
                      key={`${rem.skillSlug}:${rem.assessmentId}`}
                      href={`/student/skills/explore/${rem.skillSlug}${
                        rem.recommendedLessonSlugs[0]
                          ? `?lesson=${encodeURIComponent(rem.recommendedLessonSlugs[0])}`
                          : ""
                      }`}
                      className="p-4 rounded-xl bg-[#FEF7ED] border border-[#F8D8A7] hover:border-[#7C3AED] flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="font-extrabold text-[#162A43] truncate">
                          {getSkillBySlug(rem.skillSlug)?.title || rem.skillSlug} · {rem.scorePercent}%
                        </div>
                        <div className="text-[11px] text-[#9A3412] truncate">
                          Weak concepts: {rem.weakConceptTags.slice(0, 3).join(", ") || "Review recommended lesson"}
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg bg-[#7C3AED] text-white text-[11px] font-bold shrink-0">
                        Revise &amp; Retry →
                      </span>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="bg-white border border-[#E4E1DA] rounded-xl p-4 text-xs text-[#64748B]">
                  No unresolved assessment remediation gaps right now. Failed checkpoint or module quizzes surface exact weak concept lessons here automatically.
                </p>
              )}
            </section>

            <section className="space-y-3">
              <h2 className="text-base font-extrabold flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#7C3AED]" /> Spaced Revision Queue ({revisionCards.length})
              </h2>
              {revisionCards.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {revisionCards.slice(0, 9).map((rc) => (
                    <Link
                      key={rc.id}
                      href={`/student/skills/explore/${rc.skillSlug}`}
                      className="p-3.5 rounded-xl bg-white border border-[#E4E1DA] hover:border-[#7C3AED] flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-extrabold text-[#162A43] truncate">
                          {getSkillBySlug(rc.skillSlug)?.title || rc.skillSlug}
                        </div>
                        <div className="text-[11px] text-[#64748B] truncate">
                          Lesson: {rc.lessonSlug} · Card: {rc.cardId.split(":").pop()}
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 capitalize ${
                          rc.status === "difficult"
                            ? "bg-amber-50 text-amber-800 border border-amber-200"
                            : "bg-[#F5F3FF] text-[#6D28D9] border border-[#DDD6FE]"
                        }`}
                      >
                        {rc.status}
                      </span>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="bg-white border border-[#E4E1DA] rounded-xl p-4 text-xs text-[#64748B]">
                  No flashcards marked for revision yet. Use the Flashcards tab inside any skill lesson to build your active recall queue.
                </p>
              )}
            </section>

            <section className="space-y-3">
              <h2 className="text-base font-extrabold flex items-center gap-2">
                <Bookmark className="w-4 h-4 text-[#7C3AED]" /> Saved Learning ({savedSkills.length})
              </h2>
              {savedSkills.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {savedSkills.map((skill) => (
                    <SkillCatalogCard
                      key={skill.id}
                      skill={skill}
                      snapshot={v2Snapshots[skill.slug]}
                      isSaved={true}
                      canSave={Boolean(candidateId)}
                      onToggleSave={handleToggleSaveSkill}
                    />
                  ))}
                </div>
              ) : (
                <p className="bg-white border border-[#E4E1DA] rounded-xl p-4 text-xs text-[#64748B]">
                  No saved skills yet. Bookmark any skill while exploring to organize your study queue.
                </p>
              )}
            </section>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <section className="bg-white border border-[#E4E1DA] rounded-2xl p-5 space-y-2">
                <h3 className="text-sm font-extrabold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#2E7D5B]" /> Completed Learning ({completedSkills.length})
                </h3>
                {completedSkills.length > 0 ? (
                  <ul className="space-y-1.5 text-xs">
                    {completedSkills.map(({ skill, snap }) => (
                      <li key={skill.id} className="flex justify-between">
                        <Link href={`/student/skills/explore/${skill.slug}`} className="font-bold text-[#356AE6]">
                          {skill.title}
                        </Link>
                        <span className="text-[#2E7D5B] font-semibold">Tier {snap.highestTier}/8</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-[#64748B]">Complete assessments (Tier 5+) to earn verified skill completions.</p>
                )}
              </section>

              <section className="bg-white border border-[#E4E1DA] rounded-2xl p-5 space-y-2">
                <h3 className="text-sm font-extrabold flex items-center gap-1.5">
                  <FolderGit2 className="w-4 h-4 text-[#7C3AED]" /> Projects &amp; Labs ({projectRecords.length})
                </h3>
                {projectRecords.length > 0 ? (
                  <ul className="space-y-1.5 text-xs">
                    {projectRecords.map((rec) => (
                      <li key={rec.id} className="flex justify-between">
                        <span className="font-semibold">{rec.skillSlug}</span>
                        <span className="text-[#2E7D5B] font-bold">{rec.score}%</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-[#64748B]">
                    Submit verified applied projects in interactive workspaces or Project Intelligence Lab.
                  </p>
                )}
              </section>

              <section className="bg-white border border-[#E4E1DA] rounded-2xl p-5 space-y-2">
                <h3 className="text-sm font-extrabold flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-[#356AE6]" /> Assessments ({assessmentRecords.length})
                </h3>
                {assessmentRecords.length > 0 ? (
                  <ul className="space-y-1.5 text-xs">
                    {assessmentRecords.slice(0, 6).map((rec) => (
                      <li key={rec.id} className="flex justify-between">
                        <span className="font-semibold">{rec.skillSlug}</span>
                        <span className="font-bold text-[#162A43]">{rec.score}%</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-[#64748B]">No server-verified assessments submitted yet.</p>
                )}
              </section>
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════
            TAB 4: MY EVIDENCE
           ══════════════════════════════════════════════════════════════ */}
        {activePrimaryTab === "evidence" && (
          <div className="space-y-6">
            <section className="bg-white border border-[#E4E1DA] rounded-2xl p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-extrabold text-[#162A43] flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-[#2E7D5B]" /> Verified Skill Evidence &amp; Readiness
                </h2>
                <p className="text-xs text-[#526074] mt-1 max-w-2xl">
                  Only server-verified code runs, comprehension debugging tasks, assessments, applied projects, and interview probes contribute to your demonstrated readiness in Student DNA. Tier 1 lesson views record exposure only and never grant mastery.
                </p>
                <div className="flex flex-wrap gap-2 mt-3">
                  <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#EAF4EE] text-[#2E7D5B] border border-[#C8E4D3]">
                    {dnaSyncSummary.syncedToDnaCount} Synced to Student DNA (Tier 3+)
                  </span>
                  <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#F5F3FF] text-[#6D28D9] border border-[#DDD6FE]">
                    {dnaSyncSummary.verifiedRecordsCount} Verified Server Proofs
                  </span>
                  <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#FAF9F6] text-[#64748B] border border-[#E4E1DA]">
                    {exposureOnlySkills.length} Exposure-Only (Tier 1)
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  href="/opportunities"
                  className="px-4 py-2 rounded-xl bg-[#F5F3FF] border border-[#DDD6FE] text-[#6D28D9] text-xs font-bold hover:bg-[#EDE9FE]"
                >
                  Opportunity Radar →
                </Link>
                <Link
                  href="/student/dna"
                  className="px-4 py-2 rounded-xl bg-[#162A43] text-white text-xs font-bold hover:bg-[#1E3A5F]"
                >
                  Open Full Student DNA →
                </Link>
              </div>
            </section>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <section className="bg-white border border-[#E4E1DA] rounded-2xl p-5 space-y-3">
                <h3 className="text-sm font-extrabold text-[#162A43]">
                  Verified &amp; Demonstrated Skills ({demonstratedEvidence.length})
                </h3>
                {demonstratedEvidence.length > 0 ? (
                  <div className="space-y-2">
                    {demonstratedEvidence.map((snap) => (
                      <Link
                        key={snap.skillSlug}
                        href={`/student/skills/explore/${snap.skillSlug}`}
                        className="flex items-center justify-between p-3 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA] hover:border-[#356AE6]"
                      >
                        <div>
                          <div className="text-xs font-extrabold text-[#162A43]">
                            {getSkillBySlug(snap.skillSlug)?.title || snap.skillSlug}
                          </div>
                          <div className="text-[10px] text-[#64748B]">
                            {snap.verifiedEvidenceCount} verified records · {snap.highestTierLabel}
                          </div>
                        </div>
                        <span className="text-xs font-bold text-[#2E7D5B]">
                          Tier {snap.highestTier}/8 · {snap.readinessLabel}
                        </span>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#64748B]">
                    No Tier 3+ demonstrated skills yet. Execute labs and pass comprehension or assessment challenges to build evidence.
                  </p>
                )}

                {checkpointTestedEvidence.length > 0 && (
                  <div className="pt-2 border-t border-[#F0EDE6] space-y-1.5">
                    <div className="text-[11px] font-bold text-[#6D28D9]">
                      Diagnostic / Checkpoint Tested — Tier 2 ({checkpointTestedEvidence.length})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {checkpointTestedEvidence.map((s) => (
                        <Link
                          key={s.skillSlug}
                          href={`/student/skills/explore/${s.skillSlug}`}
                          className="text-[11px] font-semibold px-2 py-0.5 rounded-lg bg-[#F5F3FF] text-[#6D28D9] border border-[#DDD6FE]"
                        >
                          {getSkillBySlug(s.skillSlug)?.title || s.skillSlug} · Tier 2
                        </Link>
                      ))}
                    </div>
                  </div>
                )}

                {exposureOnlySkills.length > 0 && (
                  <div className="pt-2 border-t border-[#F0EDE6] space-y-1.5">
                    <div className="text-[11px] font-bold text-[#64748B]">
                      Exploring / Exposure Only — Unverified ({exposureOnlySkills.length})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {exposureOnlySkills.slice(0, 8).map((s) => (
                        <Link
                          key={s.skillSlug}
                          href={`/student/skills/explore/${s.skillSlug}?tab=practice`}
                          className="text-[11px] font-semibold px-2 py-0.5 rounded-lg bg-[#FAF9F6] text-[#64748B] border border-[#E4E1DA]"
                        >
                          {getSkillBySlug(s.skillSlug)?.title || s.skillSlug} (Pass lab to verify)
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </section>

              <section className="bg-white border border-[#E4E1DA] rounded-2xl p-5 space-y-3">
                <h3 className="text-sm font-extrabold text-[#162A43]">
                  Pathway Gap Bridge &amp; Interview Readiness
                </h3>
                <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA] space-y-1 text-xs">
                  <div className="font-bold text-[#162A43]">Current Adaptive Focus</div>
                  <div className="text-[#526074]">{recommendedNow.reason}</div>
                </div>
                {selectedPathway && selectedPathwayProgress && (
                  <div className="p-3 rounded-xl bg-[#F5F3FF] border border-[#DDD6FE] space-y-1.5 text-xs">
                    <div className="flex items-center justify-between font-bold text-[#162A43]">
                      <span>{selectedPathway.title}</span>
                      <span className="text-[#6D28D9]">
                        {selectedPathwayProgress.completedCount}/{selectedPathwayProgress.totalCount} verified ({selectedPathwayProgress.readinessPercent}%)
                      </span>
                    </div>
                    {selectedPathwayProgress.nextRecommendedSkillSlug && (
                      <Link
                        href={`/student/skills/explore/${selectedPathwayProgress.nextRecommendedSkillSlug}`}
                        className="inline-block text-[11px] font-bold text-[#6D28D9] hover:underline"
                      >
                        Close next required skill: {getSkillBySlug(selectedPathwayProgress.nextRecommendedSkillSlug)?.title || selectedPathwayProgress.nextRecommendedSkillSlug} →
                      </Link>
                    )}
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      openSessionBrief(recommendedNow.domainSlug, recommendedNow.targetHref)
                    }
                    className="px-3.5 py-2 rounded-xl bg-[#356AE6] text-white text-xs font-bold"
                  >
                    Launch Recommended Practice →
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsCustomInterviewOpen(true)}
                    className="px-3.5 py-2 rounded-xl bg-[#F5F3FF] border border-[#DDD6FE] text-[#6D28D9] text-xs font-bold"
                  >
                    Test Readiness in Custom Interview
                  </button>
                </div>
              </section>
            </div>
          </div>
        )}
      </main>

      {/* Explore All 4 Hiring Tracks Modal (Preserved) */}
      {exploreTracksOpen && (
        <div
          onClick={() => setExploreTracksOpen(false)}
          className="fixed inset-0 bg-[#162A43]/45 backdrop-blur-sm z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white border border-[#E4E1DA] rounded-2xl p-6 max-h-[85vh] overflow-y-auto shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-[#162A43]">
                  Compare Target Hiring Tiers
                </h3>
                <p className="text-xs text-[#64748B]">
                  Calibrates difficulty, follow-up rigor, and hiring funnel simulation across preserved arenas.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExploreTracksOpen(false)}
                className="text-sm font-bold text-[#64748B]"
              >
                ✕
              </button>
            </div>

            <div className="space-y-2.5">
              {allTracks.map((track) => {
                const isSelected = track.slug === selectedTrackSlug;
                return (
                  <button
                    key={track.slug}
                    type="button"
                    onClick={() => {
                      void handleSelectTrack(track.slug as any);
                      setExploreTracksOpen(false);
                    }}
                    className={`w-full text-left p-4 rounded-xl border flex items-center justify-between gap-3 ${
                      isSelected
                        ? "bg-[#EFF4FE] border-[#356AE6]"
                        : "bg-[#FAF9F6] border-[#E4E1DA]"
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <strong className="text-sm text-[#162A43]">{track.name}</strong>
                        <span className="text-xs font-bold text-[#2E7D5B]">
                          {track.typical_ctc_range}
                        </span>
                      </div>
                      <p className="text-xs text-[#64748B] mt-1">{track.description}</p>
                    </div>
                    <span className="text-xs font-bold text-[#356AE6] shrink-0">
                      {isSelected ? "Active ✓" : "Select"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Preserved Context Modals */}
      <SessionBriefModal
        brief={activeBrief}
        isOpen={isBriefOpen}
        onClose={() => setIsBriefOpen(false)}
        targetHref={briefTargetHref}
      />

      <CustomInterviewModal
        isOpen={isCustomInterviewOpen}
        onClose={() => setIsCustomInterviewOpen(false)}
        candidateId={candidateId}
      />
    </div>
  );
}

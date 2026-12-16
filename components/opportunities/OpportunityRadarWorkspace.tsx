"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import AppNav from "@/components/AppNav";
import CompanyLogo from "@/components/CompanyLogo";
import { VerifiedApplyButton } from "@/components/opportunity/verification-trust-bar";
import { CompareDrawer, type CompareItem } from "@/components/opportunity/CompareDrawer";
import { isActionableOpportunityUrl } from "@/lib/ai/placement-intelligence";
import {
  AlertCircle,
  ArrowRight,
  Bookmark,
  Briefcase,
  Calendar,
  ChevronRight,
  Clock,
  Compass,
  Dna,
  ExternalLink,
  Filter,
  GitPullRequest,
  Kanban,
  Laptop,
  Radar,
  RefreshCw,
  Scale,
  Search,
  Sparkles,
  Target,
  Trophy,
  X,
} from "lucide-react";

export type RadarTabId =
  | "for_you"
  | "all_opportunities"
  | "internships"
  | "jobs"
  | "hackathons"
  | "opensource"
  | "saved"
  | "tracker"
  | "gaps"
  | "deadlines";

export const TRACKER_STAGES = [
  "Saved",
  "Interested",
  "Preparing",
  "Applied",
  "Assessment",
  "Interview",
  "Selected",
  "Rejected",
  "Withdrawn",
] as const;

export type TrackerStage = (typeof TRACKER_STAGES)[number];

interface StudentContextSummary {
  userId: string;
  fullName: string;
  primaryGoal: string;
  targetRoles: string[];
  preferredLocations: string[];
  experienceTarget: string;
  topDemonstratedSkills: string[];
  topSkillsDetailed?: Array<{ name: string; tier: string; evidenceCount: number }>;
  totalEvidenceCount: number;
  completenessPct: number;
  missingProfileFields: string[];
  isProfileIncomplete: boolean;
  syncedAt: string;
}

interface FeedMatchItem {
  candidateId: string;
  opportunityId: string;
  opportunity: {
    id: string;
    source: string;
    sourceType: string;
    sourceUrl: string;
    applicationUrl: string;
    companyName: string;
    organizer?: string;
    companyType?: string;
    title: string;
    opportunityType: string;
    description: string;
    location: string;
    country: string;
    remoteType: "remote" | "hybrid" | "onsite";
    employmentType?: string;
    experienceLevel?: string;
    requiredSkills: string[];
    preferredSkills?: string[];
    deadline: string | null;
    compensation?: { stipendText?: string; max?: number; min?: number; currency?: string };
    prize?: string;
    tags?: string[];
    status: string;
    freshness: string;
    verificationStatus?: string;
    lastVerifiedAt?: string | null;
  };
  eligibilityResult: {
    status: string;
    satisfiedRequirements: string[];
    failedRequirements: string[];
    unknownRequirements: string[];
    blockers: string[];
    explanation: string;
  };
  eligibilityLabel?: "Eligible" | "Potentially Eligible" | "Not Eligible" | "Insufficient Information";
  recommendation: string;
  recommendationReason: string;
  priority: string;
  internalScore: number;
  matchPercentage?: number;
  matchCriteriaBreakdown?: Array<{
    criterion: string;
    score: number;
    maxScore: number;
    detail: string;
  }>;
  recommendedNextAction?: string;
  prepLinks?: Array<{
    moduleName: string;
    label: string;
    description: string;
    href: string;
    skill?: string;
  }>;
  evidenceMapping?: Array<{
    requirement: string;
    isMustHave: boolean;
    status: string;
    evidenceCount: number;
  }>;
  matchedRequirements: string[];
  missingRequirements: string[];
  why: {
    whyThisCandidate: string;
    whyThisOpportunity: string;
    whyNow: string;
    summary: string;
  };
  actionPlan?: {
    title: string;
    description: string;
    projectIdea: string;
    deliverable: string;
    targetSkills: string[];
    actionUrl: string;
  };
}

interface ApplicationTrackerEntry {
  id: string;
  userId?: string;
  candidateId?: string;
  opportunityId: string;
  stage: string;
  appliedAt?: string | null;
  deadline?: string | null;
  organizationName: string;
  positionTitle: string;
  applyUrl: string;
  notes?: string;
  followUpDate?: string | null;
  updatedAt: string;
  opportunity?: FeedMatchItem["opportunity"] | null;
}

const TABS: Array<{ id: RadarTabId; label: string; icon: React.ComponentType<{ size?: number }> }> = [
  { id: "for_you", label: "Featured For You", icon: Sparkles },
  { id: "all_opportunities", label: "All Opportunities", icon: Radar },
  { id: "internships", label: "Internships", icon: Briefcase },
  { id: "jobs", label: "Jobs", icon: Laptop },
  { id: "hackathons", label: "Hackathons & Challenges", icon: Trophy },
  { id: "opensource", label: "Open Source & Programs", icon: GitPullRequest },
  { id: "saved", label: "Saved", icon: Bookmark },
  { id: "tracker", label: "Application Tracker", icon: Kanban },
  { id: "gaps", label: "Skill Gap & Prep", icon: Target },
  { id: "deadlines", label: "Deadlines & Upcoming", icon: Calendar },
];

function formatDeadline(deadline: string | null): { text: string; urgent: boolean; expired: boolean } {
  if (!deadline) {
    return { text: "Rolling / Not disclosed", urgent: false, expired: false };
  }
  const ms = new Date(deadline).getTime();
  if (Number.isNaN(ms)) {
    return { text: "Rolling / Not disclosed", urgent: false, expired: false };
  }
  const diffDays = (ms - Date.now()) / (1000 * 60 * 60 * 24);
  if (diffDays < 0) {
    return { text: "Expired", urgent: false, expired: true };
  }
  if (diffDays <= 1) {
    return { text: "Closes today", urgent: true, expired: false };
  }
  if (diffDays <= 7) {
    return { text: `Closes in ${Math.ceil(diffDays)}d`, urgent: true, expired: false };
  }
  return {
    text: new Date(deadline).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }),
    urgent: false,
    expired: false,
  };
}

function getEligibilityBadgeStyle(label?: string): { bg: string; color: string; border: string } {
  if (label === "Eligible") {
    return { bg: "#ECFDF5", color: "#065F46", border: "#A7F3D0" };
  }
  if (label === "Potentially Eligible") {
    return { bg: "#EEF2FF", color: "#3730A3", border: "#C7D2FE" };
  }
  if (label === "Not Eligible") {
    return { bg: "#FEF2F2", color: "#991B1B", border: "#FECACA" };
  }
  return { bg: "#FFFBEB", color: "#92400E", border: "#FDE68A" };
}

function getCategoryBadgeLabel(opp: FeedMatchItem["opportunity"]): string {
  const t = (opp.opportunityType || "").toUpperCase();
  if (t === "INTERNSHIP") return "Internship";
  if (t === "FULL_TIME" || t === "JOB") return "Full-Time Job";
  if (t === "HACKATHON") return "Hackathon";
  if (t === "COMPETITION") return "Competition";
  if (t === "FELLOWSHIP") return "Fellowship";
  if (t === "RESEARCH" || opp.sourceType === "OPEN_SOURCE") return "Open Source / Research";
  return opp.opportunityType || "Opportunity";
}

function normalizeDisplayStage(raw: string): TrackerStage {
  const found = TRACKER_STAGES.find((s) => s.toLowerCase() === (raw || "").toLowerCase());
  if (found) return found;
  const l = (raw || "").toLowerCase();
  if (l === "bookmarked") return "Saved";
  if (l === "considering") return "Interested";
  if (l === "drafting") return "Preparing";
  if (l === "interviewing") return "Interview";
  if (l === "offer" || l === "accepted") return "Selected";
  return "Saved";
}

export default function OpportunityRadarWorkspace({ initialTab = "for_you" }: { initialTab?: RadarTabId }) {
  const [activeTab, setActiveTab] = useState<RadarTabId>(initialTab);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [sessionRole, setSessionRole] = useState<"student" | "recruiter" | null>(null);
  const [userName, setUserName] = useState<string>("");
  const [sessionChecked, setSessionChecked] = useState(false);

  const [matches, setMatches] = useState<FeedMatchItem[]>([]);
  const [studentContext, setStudentContext] = useState<StudentContextSummary | null>(null);
  const [personalized, setPersonalized] = useState(false);
  const [categoryCounts, setCategoryCounts] = useState<{
    all: number;
    internships: number;
    jobs: number;
    hackathons: number;
    opensource: number;
    deadlines: number;
  } | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [totalInTab, setTotalInTab] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);

  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [applications, setApplications] = useState<ApplicationTrackerEntry[]>([]);

  const [sourceCoverage, setSourceCoverage] = useState<{ active?: number; total?: number } | null>(null);
  const [feedsConnected, setFeedsConnected] = useState<number>(0);
  const [sourceMessage, setSourceMessage] = useState<string>("");
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [workModeFilter, setWorkModeFilter] = useState<"all" | "remote" | "hybrid" | "onsite">("all");
  const [eligibilityFilter, setEligibilityFilter] = useState<"all" | "eligible">("all");
  const [trackerStageFilter, setTrackerStageFilter] = useState<"all" | TrackerStage>("all");

  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [toast, setToast] = useState<string>("");

  const [selectedMatch, setSelectedMatch] = useState<FeedMatchItem | null>(null);
  const [compareList, setCompareList] = useState<CompareItem[]>([]);
  const [editingNotesId, setEditingNotesId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState<string>("");

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  }, []);

  const fetchRadarMeta = useCallback(async () => {
    try {
      const res = await fetch("/api/opportunities/radar");
      if (res.ok) {
        const data = await res.json();
        setSourceCoverage(data.sourceCoverage || null);
        setSourceMessage(data.message || "");
        setLastSyncedAt(data.lastRefresh || data.last_scanned_at || null);
      }
    } catch {
      // Non-fatal degraded mode
    }
  }, []);

  const fetchFeed = useCallback(
    async (opts?: {
      forceRefresh?: boolean;
      tab?: RadarTabId;
      q?: string;
      workMode?: "all" | "remote" | "hybrid" | "onsite";
      targetPage?: number;
      append?: boolean;
    }) => {
      const targetTab = opts?.tab ?? activeTab;
      const targetQ = opts?.q ?? searchQuery;
      const targetMode = opts?.workMode ?? workModeFilter;
      const targetPage = opts?.targetPage ?? 1;
      const append = Boolean(opts?.append);

      if (append) setLoadingMore(true);
      else setLoading(true);
      setApiError(null);

      try {
        const params = new URLSearchParams();
        params.set("page", String(targetPage));
        params.set("pageSize", "48");
        if (opts?.forceRefresh) params.set("forceRefresh", "true");
        if (targetQ.trim()) params.set("q", targetQ.trim());
        if (targetMode !== "all") params.set("workMode", targetMode);
        if (targetTab === "all_opportunities") {
          params.set("scope", "all");
        }
        if (
          targetTab === "internships" ||
          targetTab === "jobs" ||
          targetTab === "hackathons" ||
          targetTab === "opensource" ||
          targetTab === "deadlines"
        ) {
          params.set("category", targetTab);
        }

        const res = await fetch(`/api/opportunities?${params.toString()}`);
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || `Feed returned HTTP ${res.status}`);
        }
        const data = await res.json();
        const incoming: FeedMatchItem[] = Array.isArray(data.allMatches) ? data.allMatches : [];
        setMatches((prev) => (append ? [...prev, ...incoming] : incoming));
        setStudentContext(data.studentContext || null);
        setPersonalized(Boolean(data.personalized));
        if (data.summary?.feedsConnected) setFeedsConnected(data.summary.feedsConnected);
        if (data.summary?.lastResearchedAt) setLastSyncedAt(data.summary.lastResearchedAt);
        if (data.categoryCounts) setCategoryCounts(data.categoryCounts);
        if (data.pagination) {
          setPage(data.pagination.page || targetPage);
          setHasMore(Boolean(data.pagination.hasMore));
          setTotalInTab(data.pagination.total ?? incoming.length);
        } else {
          setHasMore(false);
          setTotalInTab(incoming.length);
        }
      } catch (err: unknown) {
        setApiError(
          err instanceof Error ? err.message : "Unable to fetch opportunities right now. Showing any cached items."
        );
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [activeTab, searchQuery, workModeFilter]
  );

  const fetchUserRecords = useCallback(async (authenticated: boolean) => {
    if (!authenticated) {
      setSavedIds(new Set());
      setApplications([]);
      return;
    }

    try {
      const [savedRes, appsRes] = await Promise.all([
        fetch("/api/opportunities/saved"),
        fetch("/api/student/opportunity-applications"),
      ]);

      if (savedRes.ok) {
        const sData = await savedRes.json();
        setSavedIds(new Set(Array.isArray(sData.savedIds) ? sData.savedIds : []));
      }

      if (appsRes.ok) {
        const aData = await appsRes.json();
        setApplications(Array.isArray(aData.applications) ? aData.applications : []);
      }
    } catch {
      // Preserve UI resilience on transient failures
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      let authOk = false;
      try {
        const res = await fetch("/api/auth/session");
        if (res.ok) {
          const data = await res.json();
          if (data.authenticated && data.user?.id) {
            authOk = true;
            if (active) {
              setIsAuthenticated(true);
              setSessionRole(data.user.accountType === "recruiter" ? "recruiter" : "student");
              setUserName(data.user.fullName || data.user.email || "Student");
            }
          }
        }
      } catch {
        // Silent guest fallback
      } finally {
        if (active) setSessionChecked(true);
      }

      await Promise.all([
        fetchFeed({ forceRefresh: false, tab: initialTab, targetPage: 1 }),
        fetchRadarMeta(),
        fetchUserRecords(authOk),
      ]);
    }
    init();
    return () => {
      active = false;
    };
    // Run initial hydration once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-query backend dynamically when discovery tab, search, or work mode changes
  useEffect(() => {
    if (!sessionChecked) return;
    if (activeTab === "tracker" || activeTab === "gaps" || activeTab === "saved") return;

    const timer = setTimeout(() => {
      fetchFeed({
        tab: activeTab,
        q: searchQuery,
        workMode: workModeFilter,
        targetPage: 1,
        append: false,
      });
    }, searchQuery.trim() ? 220 : 0);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, searchQuery, workModeFilter, sessionChecked]);

  const handleManualSync = async () => {
    if (!isAuthenticated) {
      showToast("Sign in to trigger a live source refresh.");
      return;
    }
    setSyncing(true);
    try {
      const res = await fetch("/api/opportunities/radar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast(data.message || "Live opportunity feeds synchronized.");
        await Promise.all([
          fetchFeed({ forceRefresh: false, tab: activeTab, q: searchQuery, workMode: workModeFilter, targetPage: 1 }),
          fetchRadarMeta(),
        ]);
      } else {
        showToast(data.error || "Live sync partially skipped.");
      }
    } catch {
      showToast("Network unavailable; preserved cached catalog.");
    } finally {
      setSyncing(false);
    }
  };

  const handleToggleSave = async (match: FeedMatchItem) => {
    if (!isAuthenticated) {
      showToast("Sign in with Cognalyze to save opportunities.");
      return;
    }
    const oppId = match.opportunity.id;
    const currentlySaved = savedIds.has(oppId);
    const nextSaved = new Set(savedIds);
    if (currentlySaved) nextSaved.delete(oppId);
    else nextSaved.add(oppId);
    setSavedIds(nextSaved);

    try {
      const res = await fetch("/api/opportunities/saved", {
        method: currentlySaved ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ opportunityId: oppId }),
      });
      if (!res.ok) throw new Error("Save failed");
      showToast(currentlySaved ? "Removed from Saved Opportunities" : `Saved: ${match.opportunity.title}`);
      await fetchUserRecords(true);
    } catch {
      // Revert optimistic state
      setSavedIds(savedIds);
      showToast("Unable to update bookmark right now.");
    }
  };

  const handleStageUpdate = async (
    opportunityId: string,
    nextStage: TrackerStage,
    oppMeta?: FeedMatchItem["opportunity"],
    notes?: string
  ) => {
    if (!isAuthenticated) {
      showToast("Sign in with Cognalyze to track applications.");
      return;
    }

    try {
      const res = await fetch("/api/opportunities/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          opportunityId,
          stage: nextStage,
          organizationName: oppMeta?.companyName || oppMeta?.organizer,
          positionTitle: oppMeta?.title,
          applyUrl: oppMeta?.applicationUrl || oppMeta?.sourceUrl,
          notes,
        }),
      });
      if (!res.ok) throw new Error("Update failed");
      showToast(`Tracker stage updated -> ${nextStage}`);
      await fetchUserRecords(true);
    } catch {
      showToast("Failed to update application stage.");
    }
  };

  const handleRemoveTracked = async (opportunityId: string) => {
    if (!isAuthenticated) return;
    try {
      await fetch("/api/opportunities/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ opportunityId, action: "remove" }),
      });
      showToast("Removed from Application Tracker");
      await fetchUserRecords(true);
    } catch {
      showToast("Failed to remove application record.");
    }
  };

  const handleToggleCompare = (match: FeedMatchItem) => {
    const opp = match.opportunity;
    setCompareList((prev) => {
      if (prev.some((c) => c.id === opp.id)) {
        return prev.filter((c) => c.id !== opp.id);
      }
      if (prev.length >= 3) {
        showToast("Compare limit reached (max 3 opportunities).");
        return prev;
      }
      return [
        ...prev,
        {
          id: opp.id,
          title: opp.title,
          organizer: opp.companyName || opp.organizer || "Organization",
          category: getCategoryBadgeLabel(opp),
          location: opp.location || "Remote",
          workMode: opp.remoteType,
          deadline: opp.deadline,
          fitScore: match.matchPercentage ?? match.internalScore,
          eligibilityStatus: match.eligibilityLabel || match.eligibilityResult.status,
          verificationBadge: opp.verificationStatus === "VERIFIED" ? "Verified Live Posting" : "Curated Benchmark",
          requiredSkills: opp.requiredSkills || [],
          missingSkills: match.missingRequirements || [],
          applyUrl: opp.applicationUrl || opp.sourceUrl,
        },
      ];
    });
  };

  const appByOppId = useMemo(() => {
    const map = new Map<string, ApplicationTrackerEntry>();
    for (const app of applications) {
      map.set(app.opportunityId, app);
    }
    return map;
  }, [applications]);

  // Filter active non-expired matches cleanly per active tab + user filters
  const filteredMatches = useMemo(() => {
    const base = matches.filter((m) => {
      const opp = m.opportunity;
      if (!opp) return false;
      const dl = formatDeadline(opp.deadline);
      if (dl.expired || opp.status === "EXPIRED" || opp.status === "REMOVED") {
        return false;
      }

      if (activeTab === "internships") {
        if (opp.opportunityType !== "INTERNSHIP" && opp.employmentType !== "internship") return false;
      } else if (activeTab === "jobs") {
        if (
          opp.opportunityType !== "FULL_TIME" &&
          opp.opportunityType !== "JOB" &&
          opp.employmentType !== "full_time"
        ) {
          return false;
        }
      } else if (activeTab === "hackathons") {
        if (opp.opportunityType !== "HACKATHON" && opp.opportunityType !== "COMPETITION") return false;
      } else if (activeTab === "opensource") {
        const isOss =
          opp.sourceType === "OPEN_SOURCE" ||
          opp.opportunityType === "FELLOWSHIP" ||
          opp.opportunityType === "RESEARCH" ||
          opp.opportunityType === "SCHOLARSHIP" ||
          (opp.tags || []).some((t) => /open source|gsoc|fellowship|research/i.test(t));
        if (!isOss) return false;
      } else if (activeTab === "saved") {
        if (!savedIds.has(opp.id)) return false;
      } else if (activeTab === "deadlines") {
        if (!opp.deadline) return false;
      }

      if (workModeFilter !== "all" && opp.remoteType !== workModeFilter) {
        return false;
      }

      if (eligibilityFilter === "eligible" && m.eligibilityResult.status === "INELIGIBLE") {
        return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const blob = `${opp.title} ${opp.companyName} ${opp.organizer || ""} ${opp.location} ${(opp.requiredSkills || []).join(" ")} ${(opp.tags || []).join(" ")}`.toLowerCase();
        if (!blob.includes(q)) return false;
      }

      return true;
    });

    if (activeTab === "deadlines") {
      return [...base].sort((a, b) => {
        const da = a.opportunity.deadline ? new Date(a.opportunity.deadline).getTime() : Number.MAX_SAFE_INTEGER;
        const db = b.opportunity.deadline ? new Date(b.opportunity.deadline).getTime() : Number.MAX_SAFE_INTEGER;
        return da - db;
      });
    }

    return base;
  }, [matches, activeTab, savedIds, workModeFilter, eligibilityFilter, searchQuery]);

  // Aggregate skill gaps for Skill Gap & Preparation tab
  const aggregatedGaps = useMemo(() => {
    const counts = new Map<string, { skill: string; count: number; sampleOpps: string[] }>();
    for (const m of matches.slice(0, 40)) {
      for (const sk of m.missingRequirements || []) {
        const clean = sk.trim();
        if (!clean) continue;
        const key = clean.toLowerCase();
        const existing = counts.get(key) || { skill: clean, count: 0, sampleOpps: [] };
        existing.count++;
        if (existing.sampleOpps.length < 3) {
          existing.sampleOpps.push(`${m.opportunity.companyName}: ${m.opportunity.title}`);
        }
        counts.set(key, existing);
      }
    }
    return Array.from(counts.values()).sort((a, b) => b.count - a.count).slice(0, 12);
  }, [matches]);

  const filteredApplications = useMemo(() => {
    if (trackerStageFilter === "all") return applications;
    return applications.filter((a) => normalizeDisplayStage(a.stage) === trackerStageFilter);
  }, [applications, trackerStageFilter]);

  return (
    <div style={{ minHeight: "100vh", backgroundColor: "#F6F5F1", color: "#17191C" }}>
      <AppNav role={sessionRole === "recruiter" ? "recruiter" : "student"} />

      {toast && (
        <div
          style={{
            position: "fixed",
            bottom: 24,
            right: 24,
            zIndex: 90,
            background: "#1E1B4B",
            border: "1px solid #6D28D9",
            color: "#FFFFFF",
            padding: "12px 18px",
            borderRadius: 10,
            boxShadow: "0 10px 25px rgba(30, 27, 75, 0.28)",
            fontSize: 13,
            fontWeight: 500,
          }}
        >
          {toast}
        </div>
      )}

      <main style={{ maxWidth: 1260, margin: "0 auto", padding: "28px 24px 96px" }}>
        {/* Header Row */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            flexWrap: "wrap",
            gap: 16,
            marginBottom: 20,
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  background: "#F3E8FF",
                  color: "#6D28D9",
                  border: "1px solid #DDD6FE",
                  padding: "3px 10px",
                  borderRadius: 999,
                  fontSize: 11,
                  fontWeight: 700,
                  letterSpacing: "0.03em",
                  textTransform: "uppercase",
                }}
              >
                <Radar size={13} /> Cognalyze Opportunity Radar
              </span>
              {(feedsConnected > 0 || sourceCoverage) && (
                <span style={{ fontSize: 12, color: "#64748B" }}>
                  {feedsConnected || sourceCoverage?.active || 0} live sources connected · {(categoryCounts?.all ?? totalInTab ?? matches.length).toLocaleString()} active opportunities
                </span>
              )}
            </div>
            <h1 style={{ fontSize: 28, fontWeight: 700, letterSpacing: "-0.02em", color: "#111827", margin: 0 }}>
              Personalized Career &amp; Opportunity Intelligence
            </h1>
            <p style={{ fontSize: 14, color: "#4B5563", marginTop: 4, marginBottom: 0 }}>
              Live ATS &amp; developer opportunities ranked deterministically from your Cognalyze Student DNA and verified evidence.
            </p>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            {lastSyncedAt && (
              <span style={{ fontSize: 12, color: "#6B7280" }}>
                Last synced: {new Date(lastSyncedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
              </span>
            )}
            <button
              type="button"
              onClick={handleManualSync}
              disabled={syncing}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                background: "#FFFFFF",
                border: "1px solid #D1D5DB",
                color: "#111827",
                padding: "8px 14px",
                borderRadius: 8,
                fontSize: 13,
                fontWeight: 600,
                cursor: syncing ? "not-allowed" : "pointer",
              }}
            >
              <RefreshCw size={14} className={syncing ? "animate-spin" : ""} />
              {syncing ? "Syncing Live Feeds..." : "Refresh Live Feeds"}
            </button>
          </div>
        </div>

        {/* Auth / Student DNA Live Identity Banner (Zero Separate Login/Onboarding) */}
        {sessionChecked && !isAuthenticated ? (
          <div
            style={{
              background: "#FFFFFF",
              border: "1px solid #DDD6FE",
              borderRadius: 12,
              padding: "16px 20px",
              marginBottom: 20,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 12,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <Dna size={20} color="#6D28D9" />
              <div>
                <div style={{ fontSize: 14, fontWeight: 600, color: "#111827" }}>
                  Browsing Public Opportunity Catalog
                </div>
                <div style={{ fontSize: 13, color: "#4B5563" }}>
                  Sign in to Cognalyze to unlock Student DNA personalized match percentages, eligibility checks, and private application tracking.
                </div>
              </div>
            </div>
            <Link
              href="/login?redirect=/opportunities"
              style={{
                background: "#6D28D9",
                color: "#FFFFFF",
                padding: "9px 16px",
                borderRadius: 8,
                fontSize: 13,
                fontWeight: 600,
                textDecoration: "none",
              }}
            >
              Sign in with Cognalyze →
            </Link>
          </div>
        ) : studentContext ? (
          <div
            style={{
              background: "#FFFFFF",
              border: "1px solid #E5E7EB",
              borderRadius: 12,
              padding: "16px 20px",
              marginBottom: 20,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 12,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 9,
                    background: "#F3E8FF",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#6D28D9",
                  }}
                >
                  <Dna size={18} />
                </div>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: "#111827" }}>
                    Synced Student DNA · {studentContext.fullName || userName}
                  </div>
                  <div style={{ fontSize: 12.5, color: "#4B5563" }}>
                    Target Role: <strong>{studentContext.primaryGoal}</strong> · Locations:{" "}
                    <strong>{(studentContext.preferredLocations || ["Global"]).join(", ")}</strong> · Evidence:{" "}
                    <strong>{studentContext.totalEvidenceCount} verified items</strong> ({studentContext.completenessPct}% profile completeness)
                  </div>
                </div>
              </div>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <Link
                  href="/student/placement-profile"
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: "#6D28D9",
                    background: "#F5F3FF",
                    border: "1px solid #DDD6FE",
                    padding: "6px 12px",
                    borderRadius: 7,
                    textDecoration: "none",
                  }}
                >
                  Update Career Goal / Profile
                </Link>
                <Link
                  href="/student/dna"
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: "#374151",
                    background: "#F9FAFB",
                    border: "1px solid #E5E7EB",
                    padding: "6px 12px",
                    borderRadius: 7,
                    textDecoration: "none",
                  }}
                >
                  View Student DNA
                </Link>
              </div>
            </div>

            {studentContext.isProfileIncomplete && studentContext.missingProfileFields.length > 0 && (
              <div
                style={{
                  marginTop: 12,
                  padding: "8px 12px",
                  borderRadius: 8,
                  background: "#FFFBEB",
                  border: "1px solid #FDE68A",
                  color: "#92400E",
                  fontSize: 12.5,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 8,
                }}
              >
                <span>
                  Incomplete profile detected ({studentContext.missingProfileFields.join(", ")}). Recommendations use available evidence; complete your Placement Profile for full accuracy.
                </span>
                <Link href="/student/placement-profile" style={{ color: "#92400E", fontWeight: 700, textDecoration: "underline" }}>
                  Complete Profile →
                </Link>
              </div>
            )}

            {studentContext.topDemonstratedSkills.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 12 }}>
                {studentContext.topDemonstratedSkills.map((sk) => (
                  <span
                    key={sk}
                    style={{
                      fontSize: 11.5,
                      fontWeight: 600,
                      color: "#4C1D95",
                      background: "#F5F3FF",
                      border: "1px solid #EDE9FE",
                      padding: "3px 9px",
                      borderRadius: 6,
                    }}
                  >
                    ✓ {sk}
                  </span>
                ))}
              </div>
            )}
          </div>
        ) : null}

        {/* API Failure Graceful Degradation Banner */}
        {apiError && (
          <div
            style={{
              background: "#FEF2F2",
              border: "1px solid #FECACA",
              color: "#991B1B",
              borderRadius: 10,
              padding: "12px 16px",
              marginBottom: 16,
              fontSize: 13,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <AlertCircle size={16} />
              <span>{apiError}</span>
            </div>
            <button
              type="button"
              onClick={() => fetchFeed({ tab: activeTab, q: searchQuery, workMode: workModeFilter, targetPage: 1 })}
              style={{
                background: "#FFFFFF",
                border: "1px solid #FCA5A5",
                color: "#991B1B",
                padding: "5px 10px",
                borderRadius: 6,
                fontSize: 12,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Retry
            </button>
          </div>
        )}

        {/* 9 Native Section Tabs */}
        <div
          style={{
            display: "flex",
            gap: 6,
            overflowX: "auto",
            paddingBottom: 8,
            marginBottom: 16,
            borderBottom: "1px solid #E5E7EB",
          }}
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            const badge =
              tab.id === "saved"
                ? savedIds.size
                : tab.id === "tracker"
                ? applications.length
                : tab.id === "for_you" || tab.id === "all_opportunities"
                ? categoryCounts?.all ?? null
                : tab.id === "internships"
                ? categoryCounts?.internships ?? null
                : tab.id === "jobs"
                ? categoryCounts?.jobs ?? null
                : tab.id === "hackathons"
                ? categoryCounts?.hackathons ?? null
                : tab.id === "opensource"
                ? categoryCounts?.opensource ?? null
                : tab.id === "deadlines"
                ? categoryCounts?.deadlines ?? null
                : null;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "8px 13px",
                  borderRadius: 8,
                  border: active ? "1px solid #6D28D9" : "1px solid transparent",
                  background: active ? "#6D28D9" : "transparent",
                  color: active ? "#FFFFFF" : "#374151",
                  fontSize: 13,
                  fontWeight: 600,
                  whiteSpace: "nowrap",
                  cursor: "pointer",
                }}
              >
                <Icon size={14} />
                <span>{tab.label}</span>
                {badge !== null && (
                  <span
                    style={{
                      fontSize: 11,
                      padding: "1px 6px",
                      borderRadius: 999,
                      background: active ? "rgba(255,255,255,0.2)" : "#E5E7EB",
                      color: active ? "#FFFFFF" : "#111827",
                    }}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Search & Facet Controls for Discovery Tabs */}
        {activeTab !== "tracker" && activeTab !== "gaps" && (
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 10,
              alignItems: "center",
              marginBottom: 20,
              background: "#FFFFFF",
              padding: "12px 14px",
              borderRadius: 10,
              border: "1px solid #E5E7EB",
            }}
          >
            <div style={{ flex: "1 1 260px", position: "relative" }}>
              <Search
                size={15}
                style={{ position: "absolute", left: 11, top: "50%", transform: "translateY(-50%)", color: "#9CA3AF" }}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, company, skills (Python, React, FastAPI, ML)..."
                style={{
                  width: "100%",
                  paddingLeft: 34,
                  paddingRight: 12,
                  paddingTop: 8,
                  paddingBottom: 8,
                  borderRadius: 7,
                  border: "1px solid #D1D5DB",
                  fontSize: 13,
                  outline: "none",
                }}
              />
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
              <Filter size={14} color="#6B7280" />
              <select
                value={workModeFilter}
                onChange={(e) => setWorkModeFilter(e.target.value as "all" | "remote" | "hybrid" | "onsite")}
                style={{
                  padding: "7px 10px",
                  borderRadius: 7,
                  border: "1px solid #D1D5DB",
                  background: "#FFFFFF",
                  fontSize: 12.5,
                  fontWeight: 500,
                }}
              >
                <option value="all">All Work Modes</option>
                <option value="remote">Remote</option>
                <option value="hybrid">Hybrid</option>
                <option value="onsite">On-site</option>
              </select>

              <select
                value={eligibilityFilter}
                onChange={(e) => setEligibilityFilter(e.target.value as "all" | "eligible")}
                style={{
                  padding: "7px 10px",
                  borderRadius: 7,
                  border: "1px solid #D1D5DB",
                  background: "#FFFFFF",
                  fontSize: 12.5,
                  fontWeight: 500,
                }}
              >
                <option value="all">All Eligibility</option>
                <option value="eligible">Eligible / Conditional Only</option>
              </select>

              {compareList.length > 0 && (
                <button
                  type="button"
                  onClick={() => showToast(`Comparing ${compareList.length} opportunities`)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 5,
                    background: "#F3E8FF",
                    color: "#6D28D9",
                    border: "1px solid #DDD6FE",
                    padding: "7px 11px",
                    borderRadius: 7,
                    fontSize: 12.5,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  <Scale size={14} /> Compare ({compareList.length}/3)
                </button>
              )}
            </div>
          </div>
        )}

        {/* TAB 7: APPLICATION TRACKER */}
        {activeTab === "tracker" ? (
          <section>
            {!isAuthenticated ? (
              <div
                style={{
                  background: "#FFFFFF",
                  border: "1px solid #E5E7EB",
                  borderRadius: 12,
                  padding: 36,
                  textAlign: "center",
                }}
              >
                <Kanban size={32} color="#6D28D9" style={{ margin: "0 auto 10px" }} />
                <h2 style={{ fontSize: 18, fontWeight: 700, margin: "0 0 6px" }}>Sign in to access your Application Tracker</h2>
                <p style={{ fontSize: 13.5, color: "#6B7280", margin: "0 0 16px" }}>
                  Track every application cleanly from Saved to Selected, strictly isolated to your Cognalyze student account.
                </p>
                <Link
                  href="/login?redirect=/opportunities"
                  style={{
                    display: "inline-block",
                    background: "#6D28D9",
                    color: "#FFFFFF",
                    padding: "9px 18px",
                    borderRadius: 8,
                    fontSize: 13,
                    fontWeight: 600,
                    textDecoration: "none",
                  }}
                >
                  Sign in with Cognalyze →
                </Link>
              </div>
            ) : (
              <div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 16 }}>
                  <button
                    type="button"
                    onClick={() => setTrackerStageFilter("all")}
                    style={{
                      padding: "6px 12px",
                      borderRadius: 999,
                      border: "1px solid #D1D5DB",
                      background: trackerStageFilter === "all" ? "#111827" : "#FFFFFF",
                      color: trackerStageFilter === "all" ? "#FFFFFF" : "#374151",
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    All ({applications.length})
                  </button>
                  {TRACKER_STAGES.map((st) => {
                    const count = applications.filter((a) => normalizeDisplayStage(a.stage) === st).length;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setTrackerStageFilter(st)}
                        style={{
                          padding: "6px 12px",
                          borderRadius: 999,
                          border: "1px solid #D1D5DB",
                          background: trackerStageFilter === st ? "#6D28D9" : "#FFFFFF",
                          color: trackerStageFilter === st ? "#FFFFFF" : "#374151",
                          fontSize: 12,
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        {st} ({count})
                      </button>
                    );
                  })}
                </div>

                {filteredApplications.length === 0 ? (
                  <div
                    style={{
                      background: "#FFFFFF",
                      border: "1px solid #E5E7EB",
                      borderRadius: 12,
                      padding: 32,
                      textAlign: "center",
                    }}
                  >
                    <p style={{ fontSize: 14, color: "#4B5563", margin: 0 }}>
                      No tracked applications in this stage yet. Save or track an opportunity from any discovery tab.
                    </p>
                  </div>
                ) : (
                  <div style={{ display: "grid", gap: 12 }}>
                    {filteredApplications.map((app) => {
                      const stageNow = normalizeDisplayStage(app.stage);
                      const dl = formatDeadline(app.deadline || null);
                      return (
                        <div
                          key={app.id}
                          style={{
                            background: "#FFFFFF",
                            border: "1px solid #E5E7EB",
                            borderRadius: 10,
                            padding: "16px 18px",
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "flex-start",
                            flexWrap: "wrap",
                            gap: 14,
                          }}
                        >
                          <div style={{ flex: "1 1 320px" }}>
                            <div style={{ fontSize: 15, fontWeight: 700, color: "#111827" }}>
                              {app.positionTitle}
                            </div>
                            <div style={{ fontSize: 13, color: "#4B5563", marginTop: 2 }}>
                              {app.organizationName} · Deadline: <strong>{dl.text}</strong> · Updated{" "}
                              {new Date(app.updatedAt).toLocaleDateString()}
                            </div>
                            {app.notes && editingNotesId !== app.opportunityId && (
                              <div style={{ fontSize: 12.5, color: "#374151", marginTop: 6, background: "#F9FAFB", padding: "6px 10px", borderRadius: 6 }}>
                                Note: {app.notes}
                              </div>
                            )}
                            {editingNotesId === app.opportunityId && (
                              <div style={{ marginTop: 8, display: "flex", gap: 6 }}>
                                <input
                                  type="text"
                                  value={noteDraft}
                                  onChange={(e) => setNoteDraft(e.target.value)}
                                  placeholder="Add interview prep or referral notes..."
                                  style={{
                                    flex: 1,
                                    padding: "6px 10px",
                                    borderRadius: 6,
                                    border: "1px solid #D1D5DB",
                                    fontSize: 12.5,
                                  }}
                                />
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await handleStageUpdate(app.opportunityId, stageNow, undefined, noteDraft);
                                    setEditingNotesId(null);
                                  }}
                                  style={{
                                    background: "#6D28D9",
                                    color: "#FFFFFF",
                                    border: "none",
                                    padding: "6px 12px",
                                    borderRadius: 6,
                                    fontSize: 12,
                                    fontWeight: 600,
                                    cursor: "pointer",
                                  }}
                                >
                                  Save Note
                                </button>
                              </div>
                            )}
                          </div>

                          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                            <select
                              value={stageNow}
                              onChange={(e) => handleStageUpdate(app.opportunityId, e.target.value as TrackerStage)}
                              style={{
                                padding: "6px 10px",
                                borderRadius: 7,
                                border: "1px solid #C4B5FD",
                                background: "#F5F3FF",
                                color: "#4C1D95",
                                fontSize: 12.5,
                                fontWeight: 600,
                              }}
                            >
                              {TRACKER_STAGES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>

                            <button
                              type="button"
                              onClick={() => {
                                setEditingNotesId(app.opportunityId);
                                setNoteDraft(app.notes || "");
                              }}
                              style={{
                                background: "#F9FAFB",
                                border: "1px solid #D1D5DB",
                                color: "#374151",
                                padding: "6px 10px",
                                borderRadius: 7,
                                fontSize: 12,
                                fontWeight: 600,
                                cursor: "pointer",
                              }}
                            >
                              Note
                            </button>

                            <Link
                              href={`/opportunities/${app.opportunityId}`}
                              style={{
                                background: "#F9FAFB",
                                border: "1px solid #D1D5DB",
                                color: "#111827",
                                padding: "6px 10px",
                                borderRadius: 7,
                                fontSize: 12,
                                fontWeight: 600,
                                textDecoration: "none",
                              }}
                            >
                              Prep Kit
                            </Link>

                            <button
                              type="button"
                              onClick={() => handleRemoveTracked(app.opportunityId)}
                              style={{
                                background: "#FEF2F2",
                                border: "1px solid #FECACA",
                                color: "#991B1B",
                                padding: "6px 10px",
                                borderRadius: 7,
                                fontSize: 12,
                                fontWeight: 600,
                                cursor: "pointer",
                              }}
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </section>
        ) : activeTab === "gaps" ? (
          /* TAB 8: SKILL GAP & PREPARATION CONNECTED TO COGNALYZE MODULES */
          <section>
            <div style={{ marginBottom: 16 }}>
              <h2 style={{ fontSize: 18, fontWeight: 700, margin: "0 0 4px" }}>
                Priority Skill Gaps Across Your Matched Opportunities
              </h2>
              <p style={{ fontSize: 13.5, color: "#4B5563", margin: 0 }}>
                Close missing skills directly inside Cognalyze’s Skill Practice Hub, Project Intelligence Lab, DSA Tracker, and Interview Arena.
              </p>
            </div>

            {aggregatedGaps.length === 0 ? (
              <div style={{ background: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: 12, padding: 28, textAlign: "center" }}>
                <p style={{ fontSize: 14, color: "#4B5563", margin: 0 }}>
                  {isAuthenticated
                    ? "Great coverage! No major skill gaps detected across your top current listings."
                    : "Sign in with Cognalyze to compute personalized missing skill gaps from your Student DNA."}
                </p>
              </div>
            ) : (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 280px), 1fr))", gap: 14 }}>
                {aggregatedGaps.map((gap) => (
                  <div
                    key={gap.skill}
                    style={{
                      background: "#FFFFFF",
                      border: "1px solid #E5E7EB",
                      borderRadius: 12,
                      padding: 18,
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                      gap: 12,
                    }}
                  >
                    <div>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span style={{ fontSize: 15.5, fontWeight: 700, color: "#111827" }}>{gap.skill}</span>
                        <span
                          style={{
                            fontSize: 11.5,
                            fontWeight: 600,
                            background: "#FEF3C7",
                            color: "#92400E",
                            padding: "2px 8px",
                            borderRadius: 999,
                          }}
                        >
                          Needed in {gap.count} role{gap.count === 1 ? "" : "s"}
                        </span>
                      </div>
                      <div style={{ fontSize: 12.5, color: "#6B7280", marginTop: 6 }}>
                        Examples: {gap.sampleOpps.join(" · ")}
                      </div>
                    </div>

                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                      <Link
                        href={`/skill-practice?topic=${encodeURIComponent(gap.skill)}`}
                        style={{
                          fontSize: 12,
                          fontWeight: 600,
                          color: "#FFFFFF",
                          background: "#6D28D9",
                          padding: "6px 11px",
                          borderRadius: 7,
                          textDecoration: "none",
                        }}
                      >
                        Practice in Skill Hub →
                      </Link>
                      <Link
                        href={`/student/projects?focus=${encodeURIComponent(gap.skill)}`}
                        style={{
                          fontSize: 12,
                          fontWeight: 600,
                          color: "#4C1D95",
                          background: "#F5F3FF",
                          border: "1px solid #DDD6FE",
                          padding: "6px 11px",
                          borderRadius: 7,
                          textDecoration: "none",
                        }}
                      >
                        Build Project Proof
                      </Link>
                      <Link
                        href="/student/practice-interview"
                        style={{
                          fontSize: 12,
                          fontWeight: 600,
                          color: "#374151",
                          background: "#F9FAFB",
                          border: "1px solid #E5E7EB",
                          padding: "6px 11px",
                          borderRadius: 7,
                          textDecoration: "none",
                        }}
                      >
                        Mock Viva
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : loading ? (
          <div style={{ display: "grid", gap: 12 }}>
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                style={{
                  background: "#FFFFFF",
                  border: "1px solid #E5E7EB",
                  borderRadius: 12,
                  padding: 20,
                  height: 128,
                }}
              >
                <div style={{ width: "45%", height: 16, background: "#F3F4F6", borderRadius: 4, marginBottom: 10 }} />
                <div style={{ width: "75%", height: 12, background: "#F3F4F6", borderRadius: 4 }} />
              </div>
            ))}
          </div>
        ) : filteredMatches.length === 0 ? (
          <div
            style={{
              background: "#FFFFFF",
              border: "1px solid #E5E7EB",
              borderRadius: 12,
              padding: 40,
              textAlign: "center",
            }}
          >
            <Compass size={32} color="#6D28D9" style={{ margin: "0 auto 10px" }} />
            <h3 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 6px" }}>No matching opportunities in this view</h3>
            <p style={{ fontSize: 13.5, color: "#6B7280", margin: "0 0 14px" }}>
              {sourceMessage || "Try clearing filters or triggering a live source refresh above."}
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setWorkModeFilter("all");
                setEligibilityFilter("all");
              }}
              style={{
                background: "#F5F3FF",
                color: "#6D28D9",
                border: "1px solid #DDD6FE",
                padding: "7px 14px",
                borderRadius: 7,
                fontSize: 13,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Reset Filters
            </button>
          </div>
        ) : (
          /* DISCOVERY LISTING CARDS */
          <div style={{ display: "grid", gap: 14 }}>
            {filteredMatches.map((m) => {
              const opp = m.opportunity;
              const matchPct = personalized ? m.matchPercentage ?? m.internalScore : null;
              const eligLabel = m.eligibilityLabel || m.eligibilityResult.status;
              const eligStyle = getEligibilityBadgeStyle(eligLabel);
              const dl = formatDeadline(opp.deadline);
              const isSaved = savedIds.has(opp.id);
              const tracked = appByOppId.get(opp.id);
              const applyUrl = opp.applicationUrl || opp.sourceUrl;
              const linkValid = isActionableOpportunityUrl(applyUrl);

              return (
                <article
                  key={opp.id}
                  style={{
                    background: "#FFFFFF",
                    border: "1px solid #E5E7EB",
                    borderRadius: 12,
                    padding: "18px 20px",
                    display: "flex",
                    flexDirection: "column",
                    gap: 12,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12 }}>
                    <div style={{ display: "flex", gap: 12, alignItems: "flex-start", flex: "1 1 340px" }}>
                      <CompanyLogo
                        companyName={opp.companyName || opp.organizer || "Company"}
                        source={opp.source}
                        sourceUrl={opp.sourceUrl}
                      />
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                          <span style={{ fontSize: 12.5, fontWeight: 700, color: "#4B5563" }}>
                            {opp.companyName || opp.organizer}
                          </span>
                          <span
                            style={{
                              fontSize: 11,
                              fontWeight: 600,
                              background: "#F3F4F6",
                              color: "#374151",
                              padding: "2px 8px",
                              borderRadius: 999,
                            }}
                          >
                            {getCategoryBadgeLabel(opp)}
                          </span>
                          <span
                            style={{
                              fontSize: 11,
                              fontWeight: 600,
                              background: eligStyle.bg,
                              color: eligStyle.color,
                              border: `1px solid ${eligStyle.border}`,
                              padding: "2px 8px",
                              borderRadius: 999,
                            }}
                          >
                            {personalized ? eligLabel : "Public Listing"}
                          </span>
                          <span style={{ fontSize: 11, color: "#6B7280" }}>
                            Source: {opp.source}
                          </span>
                        </div>

                        <h2 style={{ fontSize: 16.5, fontWeight: 700, color: "#111827", margin: "4px 0" }}>
                          {opp.title}
                        </h2>

                        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, fontSize: 12.5, color: "#4B5563" }}>
                          <span>{opp.location || "Remote"} ({opp.remoteType})</span>
                          <span style={{ color: dl.urgent ? "#DC2626" : "#4B5563", fontWeight: dl.urgent ? 700 : 400 }}>
                            <Clock size={12} style={{ display: "inline", marginRight: 4, verticalAlign: "middle" }} />
                            Deadline: {dl.text}
                          </span>
                          {opp.prize && <span>Compensation / Prize: {opp.prize}</span>}
                        </div>
                      </div>
                    </div>

                    {/* Deterministic Match Score Pill (Explainable, Never LLM-Fabricated) */}
                    {matchPct !== null && (
                      <div
                        style={{
                          textAlign: "right",
                          minWidth: 110,
                          background: "#FAF5FF",
                          border: "1px solid #E9D5FF",
                          borderRadius: 10,
                          padding: "8px 12px",
                        }}
                      >
                        <div style={{ fontSize: 22, fontWeight: 800, color: "#6D28D9", lineHeight: 1.1 }}>
                          {matchPct}%
                        </div>
                        <div style={{ fontSize: 11, fontWeight: 600, color: "#5B21B6" }}>
                          DNA Match
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Why It Matches + Matched vs Missing Skills */}
                  <div style={{ fontSize: 13, color: "#374151", lineHeight: 1.5 }}>
                    <strong>Why it matches: </strong>
                    {personalized ? m.why?.summary || m.recommendationReason : opp.description?.slice(0, 220)}
                  </div>

                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
                    {(m.matchedRequirements || []).map((sk) => (
                      <span
                        key={`has-${sk}`}
                        style={{
                          fontSize: 11.5,
                          fontWeight: 600,
                          background: "#ECFDF5",
                          color: "#065F46",
                          border: "1px solid #A7F3D0",
                          padding: "2px 8px",
                          borderRadius: 6,
                        }}
                      >
                        ✓ {sk}
                      </span>
                    ))}
                    {(m.missingRequirements || []).map((sk) => (
                      <span
                        key={`miss-${sk}`}
                        style={{
                          fontSize: 11.5,
                          fontWeight: 600,
                          background: "#FFFBEB",
                          color: "#92400E",
                          border: "1px solid #FDE68A",
                          padding: "2px 8px",
                          borderRadius: 6,
                        }}
                      >
                        Gap: {sk}
                      </span>
                    ))}
                  </div>

                  {personalized && m.recommendedNextAction && (
                    <div
                      style={{
                        background: "#F9FAFB",
                        border: "1px solid #E5E7EB",
                        borderRadius: 8,
                        padding: "8px 12px",
                        fontSize: 12.5,
                        color: "#1F2937",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        flexWrap: "wrap",
                        gap: 8,
                      }}
                    >
                      <span>
                        <strong>Next Step:</strong> {m.recommendedNextAction}
                      </span>
                      {m.prepLinks?.[0] && (
                        <Link
                          href={m.prepLinks[0].href}
                          style={{ color: "#6D28D9", fontWeight: 700, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 4 }}
                        >
                          {m.prepLinks[0].label} <ChevronRight size={14} />
                        </Link>
                      )}
                    </div>
                  )}

                  {/* Card Actions Row */}
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: 10,
                      paddingTop: 6,
                      borderTop: "1px solid #F3F4F6",
                    }}
                  >
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                      <button
                        type="button"
                        onClick={() => handleToggleSave(m)}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 5,
                          padding: "6px 11px",
                          borderRadius: 7,
                          border: "1px solid #D1D5DB",
                          background: isSaved ? "#F5F3FF" : "#FFFFFF",
                          color: isSaved ? "#6D28D9" : "#374151",
                          fontSize: 12.5,
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        <Bookmark size={13} fill={isSaved ? "#6D28D9" : "none"} />
                        {isSaved ? "Saved" : "Save"}
                      </button>

                      {isAuthenticated && (
                        <select
                          value={tracked ? normalizeDisplayStage(tracked.stage) : ""}
                          onChange={(e) => {
                            if (e.target.value) {
                              handleStageUpdate(opp.id, e.target.value as TrackerStage, opp);
                            }
                          }}
                          style={{
                            padding: "6px 10px",
                            borderRadius: 7,
                            border: "1px solid #D1D5DB",
                            background: tracked ? "#EEF2FF" : "#FFFFFF",
                            color: "#111827",
                            fontSize: 12.5,
                            fontWeight: 600,
                          }}
                        >
                          <option value="" disabled>
                            {tracked ? `Stage: ${normalizeDisplayStage(tracked.stage)}` : "+ Track Application"}
                          </option>
                          {TRACKER_STAGES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      )}

                      <button
                        type="button"
                        onClick={() => handleToggleCompare(m)}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 5,
                          padding: "6px 10px",
                          borderRadius: 7,
                          border: "1px solid #D1D5DB",
                          background: "#FFFFFF",
                          color: "#374151",
                          fontSize: 12.5,
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        <Scale size={13} />
                        Compare
                      </button>
                    </div>

                    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                      <button
                        type="button"
                        onClick={() => setSelectedMatch(m)}
                        style={{
                          background: "#F9FAFB",
                          border: "1px solid #D1D5DB",
                          color: "#111827",
                          padding: "7px 12px",
                          borderRadius: 7,
                          fontSize: 12.5,
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        Match &amp; Action Plan
                      </button>

                      <Link
                        href={`/opportunities/${opp.id}`}
                        style={{
                          background: "#F5F3FF",
                          border: "1px solid #DDD6FE",
                          color: "#6D28D9",
                          padding: "7px 12px",
                          borderRadius: 7,
                          fontSize: 12.5,
                          fontWeight: 600,
                          textDecoration: "none",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        Deep Prep <ArrowRight size={13} />
                      </Link>

                      {linkValid ? (
                        <VerifiedApplyButton
                          url={applyUrl}
                          sourceUrl={opp.sourceUrl}
                          title={opp.title}
                          organizer={opp.companyName || opp.organizer}
                          opportunityId={opp.id}
                        />
                      ) : (
                        <span
                          style={{
                            fontSize: 12,
                            color: "#991B1B",
                            background: "#FEF2F2",
                            border: "1px solid #FECACA",
                            padding: "6px 10px",
                            borderRadius: 7,
                          }}
                        >
                          Link Unavailable
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}

            {hasMore && activeTab !== "saved" && (
              <div style={{ display: "flex", justifyContent: "center", paddingTop: 10 }}>
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() =>
                    fetchFeed({
                      tab: activeTab,
                      q: searchQuery,
                      workMode: workModeFilter,
                      targetPage: page + 1,
                      append: true,
                    })
                  }
                  style={{
                    background: "#FFFFFF",
                    border: "1px solid #C4B5FD",
                    color: "#6D28D9",
                    padding: "10px 22px",
                    borderRadius: 9,
                    fontSize: 13.5,
                    fontWeight: 700,
                    cursor: loadingMore ? "not-allowed" : "pointer",
                  }}
                >
                  {loadingMore
                    ? "Loading more opportunities..."
                    : `Load More Opportunities (Showing ${matches.length} of ${totalInTab})`}
                </button>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Side-by-Side Comparison Drawer */}
      <CompareDrawer
        items={compareList}
        onRemove={(id) => setCompareList((prev) => prev.filter((item) => item.id !== id))}
        onClear={() => setCompareList([])}
      />

      {/* Explainable Match & Action Plan Modal Drawer */}
      {selectedMatch && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 80,
            background: "rgba(17, 24, 39, 0.55)",
            display: "flex",
            justifyContent: "flex-end",
          }}
          onClick={() => setSelectedMatch(null)}
        >
          <div
            style={{
              width: "100%",
              maxWidth: 560,
              background: "#FFFFFF",
              height: "100%",
              overflowY: "auto",
              padding: 24,
              boxShadow: "-8px 0 30px rgba(0,0,0,0.18)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 16 }}>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#6D28D9" }}>
                  {selectedMatch.opportunity.companyName} · {selectedMatch.opportunity.source}
                </div>
                <h2 style={{ fontSize: 20, fontWeight: 700, margin: "4px 0 0" }}>
                  {selectedMatch.opportunity.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMatch(null)}
                style={{
                  border: "1px solid #E5E7EB",
                  background: "#F9FAFB",
                  borderRadius: 8,
                  padding: 6,
                  cursor: "pointer",
                }}
              >
                <X size={18} />
              </button>
            </div>

            {selectedMatch.matchCriteriaBreakdown && (
              <div style={{ marginBottom: 18 }}>
                <h3 style={{ fontSize: 13.5, fontWeight: 700, margin: "0 0 8px", color: "#111827" }}>
                  Transparent Match Scoring Breakdown ({selectedMatch.matchPercentage ?? selectedMatch.internalScore}%)
                </h3>
                <div style={{ display: "grid", gap: 8 }}>
                  {selectedMatch.matchCriteriaBreakdown.map((item) => (
                    <div
                      key={item.criterion}
                      style={{
                        background: "#F9FAFB",
                        border: "1px solid #E5E7EB",
                        borderRadius: 8,
                        padding: "9px 12px",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, fontWeight: 600 }}>
                        <span>{item.criterion}</span>
                        <span style={{ color: "#6D28D9" }}>
                          {item.score}/{item.maxScore}
                        </span>
                      </div>
                      <div style={{ fontSize: 12, color: "#4B5563", marginTop: 2 }}>{item.detail}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div style={{ marginBottom: 18 }}>
              <h3 style={{ fontSize: 13.5, fontWeight: 700, margin: "0 0 8px", color: "#111827" }}>
                Eligibility Assessment ({selectedMatch.eligibilityLabel || selectedMatch.eligibilityResult.status})
              </h3>
              <p style={{ fontSize: 13, color: "#374151", margin: "0 0 8px" }}>
                {selectedMatch.eligibilityResult.explanation}
              </p>
              {selectedMatch.eligibilityResult.blockers.length > 0 && (
                <div style={{ fontSize: 12.5, color: "#991B1B", background: "#FEF2F2", padding: "8px 10px", borderRadius: 6 }}>
                  Blockers: {selectedMatch.eligibilityResult.blockers.join("; ")}
                </div>
              )}
            </div>

            {selectedMatch.prepLinks && selectedMatch.prepLinks.length > 0 && (
              <div style={{ marginBottom: 18 }}>
                <h3 style={{ fontSize: 13.5, fontWeight: 700, margin: "0 0 8px", color: "#111827" }}>
                  Cognalyze Personalized Preparation Loop
                </h3>
                <div style={{ display: "grid", gap: 8 }}>
                  {selectedMatch.prepLinks.map((pl) => (
                    <Link
                      key={pl.moduleName}
                      href={pl.href}
                      style={{
                        display: "block",
                        background: "#F5F3FF",
                        border: "1px solid #DDD6FE",
                        borderRadius: 8,
                        padding: "10px 12px",
                        textDecoration: "none",
                      }}
                    >
                      <div style={{ fontSize: 13, fontWeight: 700, color: "#4C1D95" }}>
                        {pl.label} <ExternalLink size={12} style={{ display: "inline", marginLeft: 4 }} />
                      </div>
                      <div style={{ fontSize: 12, color: "#5B21B6", marginTop: 2 }}>{pl.description}</div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            <div>
              <h3 style={{ fontSize: 13.5, fontWeight: 700, margin: "0 0 6px", color: "#111827" }}>
                Official Role Description
              </h3>
              <p style={{ fontSize: 13, color: "#4B5563", lineHeight: 1.55, whiteSpace: "pre-line" }}>
                {selectedMatch.opportunity.description || "View full description on official portal."}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

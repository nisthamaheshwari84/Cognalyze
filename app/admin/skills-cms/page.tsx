"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpenCheck,
  CheckCircle2,
  Eye,
  GitBranch,
  History,
  Layers,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  FullSkillPackage,
  PublicationStatus,
  SkillLessonPackage,
  SkillSourceRecord,
} from "@/lib/skills/v2/types";
import { ContentValidationReport } from "@/lib/skills/v2/publishing-service";
import LessonAuthoringEditor from "@/components/admin/skills-cms/LessonAuthoringEditor";
import VideoAndSourceEditor from "@/components/admin/skills-cms/VideoAndSourceEditor";
import StudentPreviewModal from "@/components/admin/skills-cms/StudentPreviewModal";

interface CmsSkillRow {
  id: string;
  slug: string;
  title: string;
  domainId: string;
  practiceMode: string;
  publicationStatus: string;
  cmsOverrideStatus: string | null;
  hasDraftOverride?: boolean;
  sourcesCount: number;
}

interface VersionSummary {
  id: string;
  version: number;
  status: string;
  publishedBy: string;
  publishedAt: string;
  rollbackOfId?: string;
  lessonsCount: number;
}

type StudioTab = "curriculum" | "lesson" | "media" | "projects" | "publish";

function createNewDraftLesson(pkg: FullSkillPackage): SkillLessonPackage {
  const idx = pkg.lessons.length + 1;
  const modId = pkg.curriculumHierarchy?.[1]?.id || `${pkg.skill.slug}-mod-1`;
  const modTitle =
    pkg.curriculumHierarchy?.[1]?.title || `Module 1: ${pkg.skill.title} Foundations`;
  const slug = `${pkg.skill.slug}-lesson-${idx}-${Date.now().toString().slice(-4)}`;
  const srcId = pkg.sources?.[0]?.id || "";
  return {
    id: slug,
    skillSlug: pkg.skill.slug,
    moduleId: modId,
    moduleTitle: modTitle,
    slug,
    title: `New Lesson ${idx}: Applied Concepts in ${pkg.skill.title}`,
    order: idx,
    levelNumber: 1,
    subtopics: ["Core invariant", "Practical pattern", "Edge-case check"],
    practiceMode: pkg.skill.practiceMode,
    prerequisites: pkg.lessons[pkg.lessons.length - 1]
      ? [pkg.lessons[pkg.lessons.length - 1].slug]
      : [],
    estimatedMinutes: 15,
    sourceIds: srcId ? [srcId] : [],
    publicationStatus: "draft",
    en: {
      whatIsIt: `Foundational concept explanation for ${pkg.skill.title}.`,
      whyItMatters: `Builds verifiable engineering intuition for ${pkg.skill.title}.`,
      whereUsed: `Applied production workflows in ${pkg.skill.title}.`,
      howItWorksInternally: "1. Validate input boundaries.\n2. Execute transformation.\n3. Verify output.",
      detailedExplanation: `This lesson teaches core concepts in ${pkg.skill.title} systematically from first principles, covering common traps and practical verification criteria across realistic inputs.`,
      mentalModel: "Validate inputs -> Apply invariant -> Verify result.",
      syntaxAndTerminology: [
        "Contract Rule: enforce precondition boundaries before transforming state.",
        "Guard Pattern: handle empty or invalid inputs deterministically.",
      ],
      analogySteps: [
        { title: "1. Input", detail: "Inspect raw state safely." },
        { title: "2. Process", detail: "Apply deterministic step." },
        { title: "3. Output", detail: "Verify expected result." },
      ],
      flowchartSteps: [
        { id: "s1", label: "Start", type: "start" },
        { id: "s2", label: "Apply Core Rule", type: "process" },
        { id: "s3", label: "Verify Edge Case", type: "end" },
      ],
      stepByStepExamples: [
        {
          title: "Reference Example",
          code: `// ${pkg.skill.title} example\nconsole.log("ready");`,
          walkthrough: "Demonstrates clean input-to-output behavior.",
          expectedOutput: "ready",
        },
      ],
      commonMistakes: [
        {
          mistake: "Skipping null/empty boundary checks.",
          fix: "Add explicit guard clauses first.",
        },
      ],
      industryApplications: [`Production ${pkg.skill.title} workflows.`],
      interviewRelevance: [`Explain boundary trade-offs cleanly in ${pkg.skill.title}.`],
      revisionNotes: {
        keyDefinitions: [{ term: "Core Invariant", definition: "Guarantee preserved across valid runs." }],
        syntaxReference: ["Guard invalid state early."],
        interviewBullets: ["Verify boundary inputs cleanly."],
      },
      connectionToPrevious: "Continues structured progression cleanly.",
    },
    hinglish: {
      whatIsIt: `${pkg.skill.title} ka foundational concept aur sahi workflow.`,
      whyItMatters: `Real-world projects aur technical interviews ke liye clear fundamentals zaroori hain.`,
      whereUsed: `Production ${pkg.skill.title} systems mein.`,
      howItWorksInternally: "Pehle input validate hota hai, phir core rule chalta hai, aur end mein output check hota hai.",
      detailedExplanation: `Is lesson mein ${pkg.skill.title} ke core concepts ko simple Hinglish aur practical examples ke saath samjhaya gaya hai taaki har boundary case clear rahe.`,
      mentalModel: "Input validate karo -> Rule lagao -> Result verify karo.",
      syntaxAndTerminology: [
        "Input Guard: invalid data shuru mein hi filter karein.",
        "Deterministic Step: har operation predictable hona chahiye.",
      ],
      stepByStepExamples: [
        {
          title: "Hinglish Example",
          code: `// ${pkg.skill.title} example\nconsole.log("ready");`,
          walkthrough: "Clean input-output behavior dikhata hai.",
          expectedOutput: "ready",
        },
      ],
      commonMistakes: [
        {
          mistake: "Empty ya null input bina check kiye use karna.",
          fix: "Hamesha early guard lagayein.",
        },
      ],
      industryApplications: [`${pkg.skill.title} production apps.`],
      interviewRelevance: [`Boundary cases aur trade-offs clearly explain karein.`],
      revisionNotes: {
        keyDefinitions: [{ term: "Core Invariant", definition: "Har valid execution par safe condition." }],
        syntaxReference: ["Boundary inputs pehle check karein."],
        interviewBullets: ["Edge cases aur complexity discuss karein."],
      },
      connectionToPrevious: "Pichle module ko aage badhata hai.",
    },
    exercises: [
      {
        id: `${slug}-ex-1`,
        kind: "guided_coding",
        difficulty: "beginner",
        promptEn: `Complete the guided task for ${pkg.skill.title}.`,
        promptHinglish: `${pkg.skill.title} ka guided exercise complete karein.`,
        starterCode: `function solve(x) { return x; }`,
        language: "javascript",
        testCases: [
          { id: "tc-1", input: "1", args: [1], expected: 1 },
          { id: "tc-2", input: "2", args: [2], expected: 2 },
        ],
        explanationEn: "Returns validated input cleanly.",
        explanationHinglish: "Validated input cleanly return karta hai.",
      },
      {
        id: `${slug}-mcq-1`,
        kind: "assessment_mcq",
        difficulty: "beginner",
        promptEn: `Which habit prevents silent boundary errors in ${pkg.skill.title}?`,
        promptHinglish: `${pkg.skill.title} mein silent errors kaunsi habit rokti hai?`,
        options: [
          "Ignoring all edge inputs",
          "Adding explicit boundary guards before core logic",
          "Removing tests",
          "Hardcoding random values",
        ],
        correctIndex: 1,
        explanationEn: "Explicit boundary checks stop invalid inputs early.",
        explanationHinglish: "Early boundary guards invalid inputs shuru mein hi pakad lete hain.",
      },
    ],
  };
}

export default function AdminSkillsCmsPage() {
  const [adminToken, setAdminToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const [overview, setOverview] = useState<{
    dagValid: boolean;
    totalDomains: number;
    totalSkills: number;
    publishedSkillsCount: number;
    sourcesCount: number;
    domains: Array<{ id: string; slug: string; title: string }>;
    skills: CmsSkillRow[];
    trustedPublishers: string[];
  } | null>(null);

  const [query, setQuery] = useState("");
  const [domainFilter, setDomainFilter] = useState("");
  const [selectedSlug, setSelectedSlug] = useState("python");

  // Detailed Studio State
  const [studioTab, setStudioTab] = useState<StudioTab>("lesson");
  const [draftPkg, setDraftPkg] = useState<FullSkillPackage | null>(null);
  const [previewPkg, setPreviewPkg] = useState<FullSkillPackage | null>(null);
  const [cmsStatus, setCmsStatus] = useState<string>("draft");
  const [hasDraftOverride, setHasDraftOverride] = useState(false);
  const [validation, setValidation] = useState<ContentValidationReport | null>(null);
  const [versions, setVersions] = useState<VersionSummary[]>([]);
  const [skillSources, setSkillSources] = useState<SkillSourceRecord[]>([]);
  const [selectedLessonIdx, setSelectedLessonIdx] = useState(0);
  const [reviewNotes, setReviewNotes] = useState("");
  const [aiDraftText, setAiDraftText] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const authHeaders = useCallback(
    (): Record<string, string> => (adminToken ? { "x-admin-key": adminToken } : {}),
    [adminToken]
  );

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/skills-cms", { headers: authHeaders() });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || `HTTP ${res.status} — Admin authorization required.`);
        setOverview(null);
      } else {
        setOverview(json);
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Network error loading CMS.");
    } finally {
      setLoading(false);
    }
  }, [authHeaders]);

  const loadSkillDetail = useCallback(
    async (slug: string) => {
      if (!slug) return;
      setError(null);
      try {
        const res = await fetch(
          `/api/admin/skills-cms?skillSlug=${encodeURIComponent(slug)}`,
          { headers: authHeaders() }
        );
        const json = await res.json();
        if (res.ok && json.success) {
          setDraftPkg(json.draftPackage);
          setPreviewPkg(json.previewStudentPackage || json.draftPackage);
          setCmsStatus(json.cmsStatus || "draft");
          setHasDraftOverride(Boolean(json.hasDraftOverride));
          setValidation(json.validationReport || null);
          setVersions(json.versions || []);
          setSkillSources(json.sources || []);
          setSelectedLessonIdx(0);
          setAiDraftText(null);
        }
      } catch {}
    },
    [authHeaders]
  );

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (overview && selectedSlug) {
      void loadSkillDetail(selectedSlug);
    }
  }, [overview, selectedSlug, loadSkillDetail]);

  const filteredSkills = useMemo(() => {
    if (!overview) return [];
    const q = query.trim().toLowerCase();
    return overview.skills.filter((s) => {
      if (domainFilter && s.domainId !== domainFilter) return false;
      if (q && !s.title.toLowerCase().includes(q) && !s.slug.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [overview, query, domainFilter]);

  const handleSaveDraft = async () => {
    if (!draftPkg) return;
    setSaving(true);
    setError(null);
    setBanner(null);
    try {
      const res = await fetch("/api/admin/skills-cms", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({
          action: "save_draft",
          entityId: draftPkg.skill.slug,
          packageData: draftPkg,
          notes: reviewNotes || "Saved draft in Admin Studio",
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || "Failed to save draft.");
        return;
      }
      setValidation(json.validationReport || null);
      setHasDraftOverride(true);
      setPreviewPkg(draftPkg);
      setBanner("Draft saved privately (hidden from students until reviewed & published).");
      await loadOverview();
    } finally {
      setSaving(false);
    }
  };

  const handleTransition = async (targetStatus: PublicationStatus) => {
    if (!draftPkg) return;
    setSaving(true);
    setError(null);
    setBanner(null);
    try {
      const res = await fetch("/api/admin/skills-cms", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({
          action: "transition",
          entityType: "skill",
          entityId: draftPkg.skill.slug,
          targetStatus,
          packageData: draftPkg,
          notes: reviewNotes || `Status -> ${targetStatus}`,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || "Transition blocked by quality gate or RBAC.");
        if (json.validationReport) setValidation(json.validationReport);
        return;
      }
      setBanner(
        targetStatus === "published"
          ? `Published v${json.publication?.version} cleanly! Approved lessons are now live.`
          : `Transitioned cleanly to '${targetStatus}'.`
      );
      await loadSkillDetail(draftPkg.skill.slug);
      await loadOverview();
    } finally {
      setSaving(false);
    }
  };

  const handleRollback = async (versionId: string) => {
    if (!draftPkg) return;
    setSaving(true);
    setError(null);
    setBanner(null);
    try {
      const res = await fetch("/api/admin/skills-cms", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({
          action: "rollback",
          entityId: draftPkg.skill.slug,
          versionId,
          notes: reviewNotes || `Rollback to ${versionId}`,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || "Rollback failed.");
        return;
      }
      setBanner(`Rolled back cleanly to new version v${json.publication?.version}.`);
      await loadSkillDetail(draftPkg.skill.slug);
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateAiScaffold = async () => {
    if (!draftPkg) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/skills-cms", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({
          action: "generate_draft",
          entityId: draftPkg.skill.slug,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setAiDraftText(json.draftPreview || "");
        setBanner(`AI outline scaffold generated (${json.status}) — inspect before applying.`);
      } else {
        setError(json.error || "Draft generation failed.");
      }
    } finally {
      setSaving(false);
    }
  };

  const activeLesson =
    draftPkg?.lessons?.[selectedLessonIdx] || draftPkg?.lessons?.[0] || null;

  return (
    <div className="min-h-screen bg-[#F6F5F1] text-[#162A43] p-4 sm:p-6">
      <div className="max-w-[1460px] mx-auto space-y-4">
        {/* Header Bar */}
        <div className="bg-white border border-[#E4E1DA] rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-xs">
          <div>
            <Link
              href="/student/skills"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#356AE6] hover:underline mb-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Skill Practice Hub
            </Link>
            <h1 className="text-xl font-extrabold tracking-tight flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#7C3AED]" />
              Skill Practice Authoring & Content Ops Studio
            </h1>
            <p className="text-xs text-[#526074] mt-0.5">
              Bilingual curriculum builder, hybrid videos, automated quality gates, student preview & versioned publishing.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="password"
              value={adminToken}
              onChange={(e) => setAdminToken(e.target.value)}
              placeholder="Admin secret header (optional)"
              className="px-3 py-1.5 text-xs bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg w-52"
            />
            <button
              type="button"
              onClick={() => void loadOverview()}
              className="px-3 py-1.5 text-xs font-bold rounded-lg bg-[#162A43] text-white inline-flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
            </button>
          </div>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
            <span>{error}</span>
          </div>
        )}

        {banner && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>{banner}</span>
          </div>
        )}

        {overview && (
          <>
            {/* KPI Summary Row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-white border border-[#E4E1DA] rounded-xl p-3.5">
                <div className="text-[11px] font-bold uppercase text-[#64748B]">Domains</div>
                <div className="text-xl font-extrabold mt-0.5">{overview.totalDomains}</div>
              </div>
              <div className="bg-white border border-[#E4E1DA] rounded-xl p-3.5">
                <div className="text-[11px] font-bold uppercase text-[#64748B]">Skills Catalogue</div>
                <div className="text-xl font-extrabold mt-0.5">
                  {overview.publishedSkillsCount} published{" "}
                  <span className="text-xs font-normal text-[#64748B]">/ {overview.totalSkills}</span>
                </div>
              </div>
              <div className="bg-white border border-[#E4E1DA] rounded-xl p-3.5">
                <div className="text-[11px] font-bold uppercase text-[#64748B]">Verified Sources</div>
                <div className="text-xl font-extrabold mt-0.5">{overview.sourcesCount}</div>
              </div>
              <div className="bg-white border border-[#E4E1DA] rounded-xl p-3.5">
                <div className="text-[11px] font-bold uppercase text-[#64748B]">Prerequisite DAG</div>
                <div
                  className={`text-sm font-extrabold mt-1 flex items-center gap-1.5 ${
                    overview.dagValid ? "text-emerald-700" : "text-rose-700"
                  }`}
                >
                  <GitBranch className="w-4 h-4" />
                  {overview.dagValid ? "Cycle-Free Verified" : "Cycle Detected"}
                </div>
              </div>
            </div>

            {/* Main 2-Pane Authoring Studio */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Left Skill Directory */}
              <div className="lg:col-span-3 bg-white border border-[#E4E1DA] rounded-2xl p-3.5 space-y-3 shadow-xs">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Filter 348 skills..."
                    className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-[#E4E1DA] bg-[#FAF9F6] text-xs"
                  />
                </div>

                <select
                  value={domainFilter}
                  onChange={(e) => setDomainFilter(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#E4E1DA] bg-[#FAF9F6] text-xs font-semibold"
                >
                  <option value="">All 20 Learning Domains</option>
                  {overview.domains.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
                </select>

                <div className="max-h-[580px] overflow-y-auto space-y-1 pr-1">
                  {filteredSkills.map((s) => {
                    const eff = s.cmsOverrideStatus || s.publicationStatus;
                    const active = s.slug === selectedSlug;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSelectedSlug(s.slug)}
                        className={`w-full text-left p-2.5 rounded-xl border text-xs transition-colors ${
                          active
                            ? "bg-[#F5F3FF] border-[#7C3AED] font-bold"
                            : "bg-white border-transparent hover:bg-[#FAF9F6]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate text-[#162A43]">{s.title}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold shrink-0">
                            {eff}
                          </span>
                        </div>
                        <div className="text-[10px] text-[#64748B] flex items-center justify-between mt-0.5">
                          <span>{s.practiceMode}</span>
                          {s.hasDraftOverride && (
                            <span className="text-[#7C3AED] font-bold">● draft edited</span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right Full Authoring Workspace */}
              {draftPkg && (
                <div className="lg:col-span-9 bg-white border border-[#E4E1DA] rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs">
                  {/* Studio Top Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFECE6] pb-3.5">
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-lg font-extrabold text-[#162A43]">
                          {draftPkg.skill.title}
                        </h2>
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#F5F3FF] text-[#6D28D9] border border-[#DDD6FE]">
                          CMS Status: {cmsStatus}
                        </span>
                        {hasDraftOverride && (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                            Draft Override Active
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#64748B]">
                        {draftPkg.lessons.length} lessons · {draftPkg.projects.length} project(s) · {skillSources.length} verified sources
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setPreviewPkg(draftPkg);
                          setPreviewOpen(true);
                        }}
                        className="px-3 py-1.5 rounded-xl border border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9] text-xs font-extrabold inline-flex items-center gap-1.5 hover:bg-[#EDE9FE]"
                      >
                        <Eye className="w-3.5 h-3.5" /> Student Preview
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleSaveDraft()}
                        className="px-3.5 py-1.5 rounded-xl bg-[#7C3AED] text-white text-xs font-extrabold inline-flex items-center gap-1.5 hover:bg-[#6D28D9] disabled:opacity-50"
                      >
                        <Save className="w-3.5 h-3.5" /> {saving ? "Saving..." : "Save Draft"}
                      </button>
                    </div>
                  </div>

                  {/* Studio Sub-Navigation */}
                  <div className="flex flex-wrap gap-1.5 bg-[#FAF9F6] p-1 rounded-xl border border-[#E4E1DA]">
                    {(
                      [
                        { id: "curriculum", label: "Curriculum & Modules", icon: Layers },
                        { id: "lesson", label: "Lesson Studio (EN / Hinglish)", icon: BookOpenCheck },
                        { id: "media", label: "Videos & Sources", icon: Sparkles },
                        { id: "projects", label: "Projects & Assessments", icon: ShieldCheck },
                        { id: "publish", label: "Validate, Publish & Rollback", icon: History },
                      ] as const
                    ).map((t) => {
                      const Icon = t.icon;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setStudioTab(t.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 ${
                            studioTab === t.id
                              ? "bg-[#7C3AED] text-white shadow-xs"
                              : "text-[#526074] hover:text-[#162A43]"
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          {t.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* TAB 1: CURRICULUM & MODULES */}
                  {studioTab === "curriculum" && (
                    <div className="space-y-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-[#162A43]">
                          Lesson Sequence & Module Ordering
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const newL = createNewDraftLesson(draftPkg);
                            const nextLessons = [...draftPkg.lessons, newL];
                            setDraftPkg({ ...draftPkg, lessons: nextLessons });
                            setSelectedLessonIdx(nextLessons.length - 1);
                            setStudioTab("lesson");
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#162A43] text-white font-bold inline-flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" /> Add Draft Lesson
                        </button>
                      </div>

                      <div className="space-y-2">
                        {draftPkg.lessons.map((l, idx) => (
                          <div
                            key={l.id}
                            className="p-3 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA] flex flex-wrap items-center justify-between gap-2"
                          >
                            <div>
                              <div className="font-bold text-[#162A43]">
                                {idx + 1}. {l.title}
                              </div>
                              <div className="text-[11px] text-[#64748B]">
                                {l.moduleTitle} · {(l.subtopics || []).length} subtopics ·{" "}
                                {(l.videos || []).length} video(s) · Status:{" "}
                                <strong>{l.publicationStatus}</strong>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedLessonIdx(idx);
                                setStudioTab("lesson");
                              }}
                              className="px-2.5 py-1 rounded-lg border border-[#DDD6FE] bg-white text-[#6D28D9] font-bold"
                            >
                              Edit Lesson
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* TAB 2: BILINGUAL LESSON STUDIO */}
                  {studioTab === "lesson" && activeLesson && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-[#64748B]">Editing Lesson:</span>
                        <select
                          value={selectedLessonIdx}
                          onChange={(e) => setSelectedLessonIdx(Number(e.target.value))}
                          className="px-3 py-1.5 rounded-lg border border-[#E4E1DA] bg-[#FAF9F6] text-xs font-bold"
                        >
                          {draftPkg.lessons.map((l, idx) => (
                            <option key={l.id} value={idx}>
                              {idx + 1}. {l.title} ({l.publicationStatus})
                            </option>
                          ))}
                        </select>
                      </div>
                      <LessonAuthoringEditor
                        lesson={activeLesson}
                        onChange={(updatedLesson) => {
                          const nextLessons = [...draftPkg.lessons];
                          nextLessons[selectedLessonIdx] = updatedLesson;
                          setDraftPkg({ ...draftPkg, lessons: nextLessons });
                        }}
                      />
                    </div>
                  )}

                  {/* TAB 3: HYBRID VIDEOS & VERIFIED SOURCES */}
                  {studioTab === "media" && activeLesson && (
                    <VideoAndSourceEditor
                      skillSlug={draftPkg.skill.slug}
                      lesson={activeLesson}
                      sources={skillSources}
                      trustedPublishers={overview.trustedPublishers}
                      onUpdateLesson={(updatedLesson) => {
                        const nextLessons = [...draftPkg.lessons];
                        nextLessons[selectedLessonIdx] = updatedLesson;
                        setDraftPkg({ ...draftPkg, lessons: nextLessons });
                      }}
                      onSaveSource={async (src) => {
                        const res = await fetch("/api/admin/skills-cms", {
                          method: "POST",
                          headers: { "Content-Type": "application/json", ...authHeaders() },
                          body: JSON.stringify({ action: "save_source", sourceData: src }),
                        });
                        const json = await res.json();
                        if (res.ok && json.success && json.source) {
                          setSkillSources((prev) => [json.source, ...prev]);
                          setDraftPkg((prev) =>
                            prev
                              ? { ...prev, sources: [json.source, ...(prev.sources || [])] }
                              : prev
                          );
                          setBanner("Verified source saved cleanly.");
                        } else {
                          setError(json.error || "Invalid source publisher/URL.");
                        }
                      }}
                    />
                  )}

                  {/* TAB 4: PROJECTS & ASSESSMENTS */}
                  {studioTab === "projects" && (
                    <div className="space-y-3 text-xs">
                      {draftPkg.projects.map((proj, idx) => (
                        <div
                          key={proj.id}
                          className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA] space-y-2"
                        >
                          <div className="font-extrabold text-[#162A43]">
                            Project #{idx + 1}: {proj.title}
                          </div>
                          <textarea
                            rows={2}
                            value={proj.problemStatement}
                            onChange={(e) => {
                              const next = [...draftPkg.projects];
                              next[idx] = { ...proj, problemStatement: e.target.value };
                              setDraftPkg({ ...draftPkg, projects: next });
                            }}
                            className="w-full p-2.5 rounded-lg border border-[#E4E1DA] bg-white"
                          />
                          <div className="text-[11px] text-[#64748B]">
                            Rubric Criteria: {proj.rubric.map((r) => `${r.criterion} (${r.maxPoints}pt)`).join(" · ")}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* TAB 5: VALIDATE, REVIEW, PUBLISH & ROLLBACK */}
                  {studioTab === "publish" && (
                    <div className="space-y-4 text-xs">
                      {/* Quality Gate Report */}
                      {validation && (
                        <div
                          className={`p-4 rounded-xl border space-y-2 ${
                            validation.passed
                              ? "bg-emerald-50/70 border-emerald-200"
                              : "bg-rose-50/70 border-rose-200"
                          }`}
                        >
                          <div className="font-extrabold flex items-center justify-between">
                            <span>
                              Automated Quality Gate:{" "}
                              {validation.passed
                                ? "PASSED (0 blocking errors)"
                                : `BLOCKED (${validation.errorsCount} error(s))`}
                            </span>
                            <span>{validation.warningsCount} warning(s)</span>
                          </div>
                          {validation.issues.length > 0 && (
                            <ul className="space-y-1 text-[11px]">
                              {validation.issues.map((iss, i) => (
                                <li key={i}>
                                  <strong className="uppercase">{iss.severity}</strong> [{iss.code}]{" "}
                                  {iss.target}: {iss.message}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      )}

                      {/* Reviewer Notes + Workflow Transition Controls */}
                      <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA] space-y-3">
                        <label className="block font-extrabold text-[#162A43]">
                          Human Review Notes & Publishing Action
                        </label>
                        <input
                          type="text"
                          value={reviewNotes}
                          onChange={(e) => setReviewNotes(e.target.value)}
                          placeholder="Reviewer notes (e.g., Verified Python benchmarks and Hinglish explanations)"
                          className="w-full px-3 py-2 rounded-lg border border-[#E4E1DA] bg-white"
                        />
                        <div className="flex flex-wrap gap-2">
                          {(
                            ["draft", "in_review", "approved", "published", "archived"] as const
                          ).map((st) => (
                            <button
                              key={st}
                              type="button"
                              disabled={saving}
                              onClick={() => void handleTransition(st)}
                              className={`px-3 py-1.5 rounded-lg font-bold capitalize border ${
                                st === "published"
                                  ? "bg-[#7C3AED] text-white border-[#6D28D9]"
                                  : "bg-white text-[#162A43] border-[#E4E1DA] hover:border-[#7C3AED]"
                              }`}
                            >
                              {st.replace("_", " ")}
                            </button>
                          ))}
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => void handleGenerateAiScaffold()}
                            className="ml-auto px-3 py-1.5 rounded-lg bg-[#162A43] text-white font-bold inline-flex items-center gap-1"
                          >
                            <Sparkles className="w-3.5 h-3.5" /> Generate AI Curriculum Draft
                          </button>
                        </div>
                        {aiDraftText && (
                          <pre className="p-3 rounded-lg bg-white border border-[#E4E1DA] text-[11px] overflow-x-auto max-h-48">
                            {aiDraftText}
                          </pre>
                        )}
                      </div>

                      {/* Published Version Snapshots & One-Click Rollback */}
                      <div className="p-4 rounded-xl bg-white border border-[#E4E1DA] space-y-2.5">
                        <div className="font-extrabold text-[#162A43] flex items-center gap-1.5">
                          <History className="w-3.5 h-3.5 text-[#7C3AED]" /> Version History & Safe Rollback
                        </div>
                        {versions.length === 0 ? (
                          <p className="text-[#64748B]">
                            No custom CMS version snapshots published for this skill yet.
                          </p>
                        ) : (
                          <div className="space-y-1.5">
                            {versions.map((v) => (
                              <div
                                key={v.id}
                                className="p-2.5 rounded-lg bg-[#FAF9F6] border border-[#E4E1DA] flex items-center justify-between gap-2"
                              >
                                <div>
                                  <span className="font-bold text-[#162A43]">v{v.version}</span> ·{" "}
                                  <span>{v.lessonsCount} lessons</span> ·{" "}
                                  <span className="text-[#64748B]">
                                    {new Date(v.publishedAt).toLocaleString()}
                                  </span>
                                  {v.rollbackOfId && (
                                    <span className="ml-1.5 text-[10px] text-[#7C3AED] font-bold">
                                      (rollback)
                                    </span>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={() => void handleRollback(v.id)}
                                  className="px-2.5 py-1 rounded border border-[#E4E1DA] bg-white font-bold text-[#162A43] hover:border-[#7C3AED] inline-flex items-center gap-1"
                                >
                                  <RotateCcw className="w-3 h-3" /> Rollback
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}

        {previewPkg && (
          <StudentPreviewModal
            isOpen={previewOpen}
            onClose={() => setPreviewOpen(false)}
            previewPackage={previewPkg}
            sources={skillSources}
          />
        )}
      </div>
    </div>
  );
}

"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import AppNav from "@/components/AppNav";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  GitBranch,
  ShieldCheck,
} from "lucide-react";
import {
  CandidateSkillMasterySnapshot,
  EVIDENCE_TIERS,
  FullSkillPackage,
  SkillDefinition,
  SkillDomainDefinition,
  SkillSourceRecord,
} from "@/lib/skills/v2/types";
import { StudentSkillStateRecord } from "@/lib/skills/v2/assessment-types";
import { V2_CAREER_PATHWAYS } from "@/lib/skills/v2/pathways";
import UniversalSkillWorkspace from "./UniversalSkillWorkspace";

interface Props {
  skill: SkillDefinition;
  domain: SkillDomainDefinition | null;
  sources: SkillSourceRecord[];
  skillPackage?: FullSkillPackage | null;
}

export default function SkillExploreClient({ skill, domain, sources, skillPackage }: Props) {
  const [mastery, setMastery] = useState<CandidateSkillMasterySnapshot | null>(null);
  const [skillState, setSkillState] = useState<StudentSkillStateRecord | null>(null);
  const [candidateId, setCandidateId] = useState<string>("");
  const [isSaved, setIsSaved] = useState(false);
  const [savingBookmark, setSavingBookmark] = useState(false);
  const goalAnchorRef = useRef<HTMLDivElement | null>(null);
  const [initialGoalOpen, setInitialGoalOpen] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get("goal") === "open") {
        setInitialGoalOpen(true);
      }
    }
  }, [skill.slug]);

  const refreshSkillMastery = async (cId: string) => {
    try {
      const url = `/api/skills/v2/catalog?skill=${encodeURIComponent(skill.slug)}${
        cId ? `&candidateId=${encodeURIComponent(cId)}` : ""
      }`;
      const res = await fetch(url);
      if (res.ok) {
        const json = await res.json();
        if (json?.mastery) setMastery(json.mastery);
      }
      if (cId) {
        const stRes = await fetch(
          `/api/skills/v2/assessment-session?candidateId=${encodeURIComponent(cId)}&skillSlug=${encodeURIComponent(skill.slug)}`
        );
        if (stRes.ok) {
          const stJson = await stRes.json();
          if (stJson?.skillState) setSkillState(stJson.skillState);
        }
      }
    } catch {}
  };

  useEffect(() => {
    async function hydrate() {
      let cId = "";
      try {
        const sess = await fetch("/api/auth/session").then((r) => (r.ok ? r.json() : null));
        if (sess?.authenticated && sess?.user?.id) {
          cId = sess.user.id;
          setCandidateId(cId);
        }
      } catch {}

      await refreshSkillMastery(cId);

      // Record Tier 1 Exposure cleanly ONLY when authenticated
      if (cId) {
        void fetch(`/api/skills/v2/preferences?candidateId=${encodeURIComponent(cId)}`)
          .then((r) => (r.ok ? r.json() : null))
          .then((pref) => {
            if (Array.isArray(pref?.preferences?.savedSkillSlugs)) {
              setIsSaved(pref.preferences.savedSkillSlugs.includes(skill.slug));
            }
          })
          .catch(() => {});

        void fetch("/api/skills/v2/evidence", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "record_exposure",
            candidateId: cId,
            skillSlug: skill.slug,
            sourceModule: "skill_explore_page",
            referenceId: `view:${skill.slug}`,
          }),
        }).catch(() => {});
      }
    }
    void hydrate();
  }, [skill.slug]);

  const matchingPathways = V2_CAREER_PATHWAYS.filter(
    (p) =>
      p.orderedSkillSlugs.includes(skill.slug) ||
      (p.optionalSkillSlugs || []).includes(skill.slug)
  );

  const handleToggleSave = async () => {
    if (!candidateId || savingBookmark) return;
    setSavingBookmark(true);
    try {
      const res = await fetch("/api/skills/v2/preferences", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          candidateId,
          toggleSaveSkillSlug: skill.slug,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        const savedList: string[] = json?.preferences?.savedSkillSlugs || [];
        setIsSaved(savedList.includes(skill.slug));
      }
    } finally {
      setSavingBookmark(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F5F1] text-[#162A43]">
      <AppNav role="student" />
      <main className="w-full max-w-none px-3 sm:px-5 lg:px-6 py-3 space-y-3.5">
        {/* Compact Reference-Aligned Skill Header Bar (Full Width, Classroom Immediate Above Fold) */}
        <section className="bg-white border border-[#E4E1DA] rounded-2xl px-4 py-3 shadow-sm flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <div
                ref={goalAnchorRef}
                data-skill-goal-anchor={skill.slug}
                className="w-[128px] h-7 shrink-0"
                aria-hidden="true"
              />
              <Link
                href={domain ? `/student/skills/domain/${domain.slug}` : "/student/skills"}
                className="inline-flex items-center gap-1 font-bold text-[#356AE6] hover:underline"
              >
                <ArrowLeft className="w-3 h-3" /> {domain?.title || "Skill Practice Hub"}
              </Link>
              <span className="text-[#CBD5E1]">·</span>
              <span
                className={`font-bold px-2 py-0.5 rounded-full border text-[10px] ${
                  skill.readinessState === "Published"
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-[#F5F3FF] text-[#6D28D9] border-[#DDD6FE]"
                }`}
              >
                {skill.readinessState || "Structured Workspace"}
              </span>
              <span className="font-semibold px-2 py-0.5 rounded-full bg-[#FAF9F6] border border-[#E4E1DA] text-[#526074] text-[10px]">
                {skill.levelRange || "Beginner → Advanced"}
              </span>
            </div>

            <div className="flex flex-wrap items-baseline gap-2.5">
              <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-[#162A43]">
                {skill.title}
              </h1>
              <span className="text-xs text-[#64748B] truncate max-w-2xl">
                {skill.tagline || skill.description}
              </span>
            </div>
          </div>

          {/* Right Progress Strip + Save + Action */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="bg-[#FAF9F6] border border-[#E4E1DA] rounded-xl px-3 py-1.5 min-w-[220px]">
              <div className="flex items-center justify-between text-[10px] font-bold text-[#64748B]">
                <span>Learning vs Verification</span>
                <span className="text-[#6D28D9]">
                  {skillState
                    ? skillState.lifecycleState.replace(/_/g, " ")
                    : mastery && mastery.highestTier > 0
                    ? `Tier ${mastery.highestTier}/8 · ${mastery.verifiedEvidenceCount} verified`
                    : "NOT STARTED"}
                </span>
              </div>
              <div className="text-[10px] text-[#526074] truncate mt-0.5">
                {skillState
                  ? skillState.displayLabels.proficiencyLabel
                  : `${skill.title} — Verified Proficiency: Not Established`}
              </div>
            </div>

            <Link
              href={`/student/skills/assess/${skill.slug}`}
              className="px-3.5 py-2 rounded-xl bg-[#7C3AED] text-white text-xs font-extrabold inline-flex items-center gap-1.5 hover:bg-[#6D28D9]"
            >
              <ShieldCheck className="w-3.5 h-3.5" /> Independent Assessment
            </Link>

            {candidateId && (
              <button
                type="button"
                onClick={handleToggleSave}
                disabled={savingBookmark}
                className={`px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                  isSaved
                    ? "bg-[#F5F3FF] border-[#C4B5FD] text-[#6D28D9]"
                    : "bg-white border-[#E4E1DA] text-[#162A43] hover:border-[#7C3AED]"
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                {isSaved ? "Saved" : "Save"}
              </button>
            )}

            {skill.legacyRoute && !skill.legacyRoute.includes(`/explore/${skill.slug}`) && (
              <Link
                href={skill.legacyRoute}
                className="px-3.5 py-2 rounded-xl bg-[#7C3AED] text-white text-xs font-extrabold inline-flex items-center gap-1.5 hover:bg-[#6D28D9]"
              >
                Practice Arena <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        </section>

        {skillPackage ? (
          <UniversalSkillWorkspace
            skillPackage={skillPackage}
            sources={sources}
            candidateId={candidateId}
            goalAnchorRef={goalAnchorRef}
            initialGoalOpen={initialGoalOpen}
            onEvidenceUpdated={() => void refreshSkillMastery(candidateId)}
          />
        ) : (
          <section className="bg-white border border-[#E4E1DA] rounded-2xl p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#6D28D9]">
                  Curriculum Blueprint &amp; Readiness Preview
                </div>
                <h2 className="text-base font-extrabold text-[#162A43] mt-0.5">
                  {skill.title} — Planned Learning Progression ({skill.readinessState || "Not Authored"})
                </h2>
              </div>
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800">
                Practice mode: {(skill.practiceMode || "interactive").replace("_", " ")}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              {[
                {
                  stage: "Level 0–1 · Diagnostic & Foundations",
                  detail: `Core syntax, mental model, prerequisite checks (${skill.prerequisites.length ? skill.prerequisites.join(", ") : "Entry level"}), and guided exercises.`,
                },
                {
                  stage: "Level 2–3 · Applied Implementation & Internals",
                  detail: `Real-world patterns, debugging drills, and modular checkpoints mapped directly to ${skill.title}.`,
                },
                {
                  stage: "Level 4–5 · Capstone & Placement Readiness",
                  detail: `Rubric-verified project submission, interview scenarios, and Student DNA Tier 6–7 mastery propagation.`,
                },
              ].map((row, idx) => (
                <div key={idx} className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA] space-y-1">
                  <div className="font-extrabold text-[#162A43]">{row.stage}</div>
                  <p className="text-[11px] text-[#526074] leading-relaxed">{row.detail}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <section className="bg-white border border-[#E4E1DA] rounded-2xl p-5 shadow-sm space-y-3">
            <h2 className="text-sm font-extrabold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#2E7D5B]" /> Verified Learning Outcomes
            </h2>
            <ul className="space-y-2 text-xs text-[#334155]">
              {skill.learningOutcomes.map((outcome, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="text-[#356AE6] font-bold">•</span>
                  <span>{outcome}</span>
                </li>
              ))}
            </ul>

            <div className="pt-3 border-t border-[#F0EDE6]">
              <h3 className="text-xs font-extrabold text-[#162A43] flex items-center gap-1.5 mb-2">
                <GitBranch className="w-3.5 h-3.5 text-[#7C3AED]" /> Prerequisites &amp; Next Progression
              </h3>
              <div className="flex flex-wrap gap-2 text-xs">
                {skill.prerequisites.length === 0 ? (
                  <span className="px-2.5 py-1 rounded bg-[#EAF4EE] text-[#2E7D5B] font-semibold">
                    No prior prerequisites (Entry Skill)
                  </span>
                ) : (
                  skill.prerequisites.map((p) => (
                    <Link
                      key={p}
                      href={`/student/skills/explore/${p}`}
                      className="px-2.5 py-1 rounded bg-[#FAF9F6] border border-[#E4E1DA] font-semibold hover:border-[#356AE6]"
                    >
                      Requires: {p}
                    </Link>
                  ))
                )}
                {skill.recommendedNext.map((n) => (
                  <Link
                    key={n}
                    href={`/student/skills/explore/${n}`}
                    className="px-2.5 py-1 rounded bg-[#EFF4FE] border border-[#D2E0FB] text-[#356AE6] font-semibold"
                  >
                    Next → {n}
                  </Link>
                ))}
              </div>
            </div>
          </section>

          <section className="bg-white border border-[#E4E1DA] rounded-2xl p-5 shadow-sm space-y-3">
            <h2 className="text-sm font-extrabold flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#356AE6]" /> Official Sources &amp; Career Pathways
            </h2>
            {sources.length > 0 ? (
              <div className="space-y-2">
                {sources.map((src) => (
                  <a
                    key={src.id}
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="block p-3 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA] hover:border-[#356AE6]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#162A43]">{src.title}</span>
                      <ExternalLink className="w-3.5 h-3.5 text-[#356AE6] shrink-0" />
                    </div>
                    <div className="text-[11px] text-[#64748B] mt-0.5">
                      {src.publisher} · {src.licenseOrPermission}
                    </div>
                  </a>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#64748B]">
                Official documentation links for this skill will appear when its interactive lesson package is promoted through CMS review.
              </p>
            )}

            {matchingPathways.length > 0 && (
              <div className="pt-3 border-t border-[#F0EDE6]">
                <div className="text-xs font-extrabold text-[#162A43] mb-2">
                  Part of Career Pathways ({matchingPathways.length})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {matchingPathways.map((p) => (
                    <Link
                      key={p.id}
                      href={`/student/skills/pathway/${p.slug}`}
                      className="text-[11px] px-2.5 py-1 rounded-full bg-[#F5F3FF] border border-[#DDD6FE] text-[#6D28D9] font-semibold hover:bg-[#EDE9FE]"
                    >
                      {p.title} →
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>

        <section className="bg-white border border-[#E4E1DA] rounded-2xl p-5 shadow-sm">
          <h2 className="text-sm font-extrabold mb-3">8-Tier Evidence Progression Model</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {Object.values(EVIDENCE_TIERS).map((t) => {
              const reached = Boolean(mastery && mastery.highestTier >= t.tier);
              return (
                <div
                  key={t.tier}
                  className={`p-3 rounded-xl border text-xs ${
                    reached
                      ? "bg-[#EAF4EE] border-[#C8E4D3] text-[#162A43]"
                      : "bg-[#FAF9F6] border-[#E4E1DA] text-[#64748B]"
                  }`}
                >
                  <div className="font-extrabold">
                    Tier {t.tier}: {t.label}
                  </div>
                  <div className="text-[11px] mt-1 leading-snug">{t.description}</div>
                </div>
              );
            })}
          </div>
          {!candidateId && (
            <p className="text-[11px] text-[#64748B] mt-3">
              Sign in as a student to save Tier 1–8 verified skill evidence to Student DNA.
            </p>
          )}
        </section>
      </main>
    </div>
  );
}

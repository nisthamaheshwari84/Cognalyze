"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import AppNav from "@/components/AppNav";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Compass,
  Layers,
  Target,
} from "lucide-react";
import {
  CandidateSkillMasterySnapshot,
  CareerPathwayDefinition,
  SkillDefinition,
} from "@/lib/skills/v2/types";
import { computePathwayProgress } from "@/lib/skills/v2/pathways";

interface Props {
  pathway: CareerPathwayDefinition;
  orderedSkills: SkillDefinition[];
  optionalSkills: SkillDefinition[];
}

export default function PathwayExploreClient({
  pathway,
  orderedSkills,
  optionalSkills,
}: Props) {
  const [candidateId, setCandidateId] = useState("");
  const [snapshots, setSnapshots] = useState<Record<string, CandidateSkillMasterySnapshot>>({});
  const [selectedPathwaySlug, setSelectedPathwaySlug] = useState<string | null>(null);
  const [savingTarget, setSavingTarget] = useState(false);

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

      try {
        const catRes = await fetch(
          `/api/skills/v2/catalog?pathway=${encodeURIComponent(pathway.slug)}${
            cId ? `&candidateId=${encodeURIComponent(cId)}` : ""
          }`
        ).then((r) => (r.ok ? r.json() : null));
        if (catRes?.snapshots) setSnapshots(catRes.snapshots);
      } catch {}

      if (cId) {
        try {
          const prefRes = await fetch(
            `/api/skills/v2/preferences?candidateId=${encodeURIComponent(cId)}`
          ).then((r) => (r.ok ? r.json() : null));
          if (prefRes?.preferences) {
            setSelectedPathwaySlug(prefRes.preferences.selectedPathwaySlug || null);
          }
        } catch {}
      }
    }
    void hydrate();
  }, [pathway.slug]);

  const progress = useMemo(
    () => computePathwayProgress(pathway, snapshots),
    [pathway, snapshots]
  );

  const isTargetRole = selectedPathwaySlug === pathway.slug;

  const handleSetTargetRole = async () => {
    if (!candidateId || savingTarget) return;
    setSavingTarget(true);
    try {
      const res = await fetch("/api/skills/v2/preferences", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          candidateId,
          selectedPathwaySlug: isTargetRole ? null : pathway.slug,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        setSelectedPathwaySlug(json?.preferences?.selectedPathwaySlug || null);
      }
    } finally {
      setSavingTarget(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F5F1] text-[#162A43]">
      <AppNav role="student" />
      <main className="max-w-5xl mx-auto px-5 py-8 space-y-6">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/student/skills?tab=explore"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#356AE6] hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Skill Practice
          </Link>
          <span className="text-xs font-semibold text-[#64748B]">
            Estimated Scope: {pathway.estimatedWeeks} weeks · {pathway.entryLevel}
          </span>
        </div>

        <section className="bg-white border border-[#E4E1DA] rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#7C3AED]">
                <Compass className="w-3.5 h-3.5" /> Career Pathway · {pathway.category.replace("_", " & ")}
              </div>
              <h1 className="text-2xl font-extrabold tracking-tight">{pathway.title}</h1>
              <p className="text-sm text-[#526074] leading-relaxed">{pathway.description}</p>
            </div>

            <div className="bg-[#FAF9F6] border border-[#E4E1DA] rounded-xl px-4 py-3 min-w-[220px] space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                Verified Pathway Readiness
              </div>
              <div className="text-2xl font-extrabold text-[#162A43]">
                {progress.readinessPercent}%
              </div>
              <div className="text-xs text-[#526074]">
                {progress.completedCount} completed · {progress.inProgressCount} in progress ·{" "}
                {progress.totalCount} core skills
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#F0EDE6]">
            {candidateId ? (
              <button
                type="button"
                onClick={handleSetTargetRole}
                disabled={savingTarget}
                className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-colors ${
                  isTargetRole
                    ? "bg-[#7C3AED] text-white"
                    : "bg-[#162A43] text-white hover:bg-[#1E3A5F]"
                }`}
              >
                <Target className="w-3.5 h-3.5" />
                {isTargetRole ? "Active Target Career Role" : "Set as My Target Career Role"}
              </button>
            ) : (
              <span className="text-xs text-[#64748B]">
                Sign in to save this career pathway as your personalized roadmap.
              </span>
            )}

            {progress.nextRecommendedSkillSlug && (
              <Link
                href={`/student/skills/explore/${progress.nextRecommendedSkillSlug}`}
                className="px-4 py-2 rounded-xl bg-[#356AE6] text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#2558D4]"
              >
                Continue Next Skill <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-extrabold flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#7C3AED]" />
            Recommended Learning Sequence ({orderedSkills.length} Required Skills)
          </h2>

          <div className="space-y-3">
            {orderedSkills.map((skill, idx) => {
              const snap = snapshots[skill.slug];
              const isMastered = Boolean(snap && snap.highestTier >= 4);
              const isStarted = Boolean(snap && snap.highestTier > 0);
              return (
                <Link
                  key={skill.id}
                  href={`/student/skills/explore/${skill.slug}`}
                  className="bg-white border border-[#E4E1DA] rounded-xl p-4 hover:border-[#356AE6] transition-colors flex flex-wrap items-center justify-between gap-4 shadow-sm"
                >
                  <div className="flex items-start gap-3 max-w-2xl">
                    <span className="w-7 h-7 rounded-full bg-[#FAF9F6] border border-[#E4E1DA] flex items-center justify-center text-xs font-extrabold text-[#162A43] shrink-0">
                      {idx + 1}
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-extrabold text-sm text-[#162A43]">{skill.title}</h3>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            skill.availabilityStatus === "Available"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-slate-50 text-slate-600 border-slate-200"
                          }`}
                        >
                          {skill.availabilityStatus || "Planned"}
                        </span>
                      </div>
                      <p className="text-xs text-[#526074] mt-1">{skill.tagline}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={`text-xs font-bold px-2.5 py-1 rounded-lg ${
                        isMastered
                          ? "bg-[#EAF4EE] text-[#2E7D5B]"
                          : isStarted
                          ? "bg-[#EFF4FE] text-[#356AE6]"
                          : "bg-[#FAF9F6] text-[#64748B]"
                      }`}
                    >
                      {snap ? snap.readinessLabel : "Not Started"}
                    </span>
                    <ArrowRight className="w-4 h-4 text-[#356AE6]" />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {optionalSkills.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-sm font-extrabold text-[#162A43]">
              Optional &amp; Specialization Skills ({optionalSkills.length})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {optionalSkills.map((skill) => (
                <Link
                  key={skill.id}
                  href={`/student/skills/explore/${skill.slug}`}
                  className="bg-white border border-[#E4E1DA] rounded-xl p-4 hover:border-[#7C3AED] transition-colors flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-bold text-sm text-[#162A43]">{skill.title}</div>
                    <div className="text-xs text-[#526074] mt-0.5">{skill.tagline}</div>
                  </div>
                  <Bookmark className="w-4 h-4 text-[#64748B] shrink-0" />
                </Link>
              ))}
            </div>
          </section>
        )}

        <section className="bg-white border border-[#E4E1DA] rounded-2xl p-5 shadow-sm">
          <h2 className="text-sm font-extrabold flex items-center gap-2 mb-3">
            <CheckCircle2 className="w-4 h-4 text-[#2E7D5B]" /> Pathway Milestones
          </h2>
          <ul className="space-y-2 text-xs text-[#334155]">
            {pathway.milestones.map((m, i) => (
              <li key={i} className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-[#F5F3FF] text-[#7C3AED] font-bold flex items-center justify-center text-[10px]">
                  {i + 1}
                </span>
                <span>{m}</span>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}

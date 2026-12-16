"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import AppNav from "@/components/AppNav";
import { ArrowLeft, ArrowRight, CheckCircle2, Layers } from "lucide-react";
import { SkillDefinition, SkillDomainDefinition, CandidateSkillMasterySnapshot } from "@/lib/skills/v2/types";

interface Props {
  domain: SkillDomainDefinition;
  skills: SkillDefinition[];
}

export default function DomainExploreClient({ domain, skills }: Props) {
  const [snapshots, setSnapshots] = useState<Record<string, CandidateSkillMasterySnapshot>>({});

  useEffect(() => {
    fetch(`/api/skills/v2/catalog?domain=${encodeURIComponent(domain.slug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.snapshots) setSnapshots(json.snapshots);
      })
      .catch(() => {});
  }, [domain.slug]);

  return (
    <div className="min-h-screen bg-[#F6F5F1] text-[#162A43]">
      <AppNav role="student" />
      <main className="max-w-5xl mx-auto px-5 py-8 space-y-6">
        <div>
          <Link
            href="/student/skills"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#356AE6] hover:underline mb-3"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Skill Practice Hub
          </Link>

          <div className="bg-white border border-[#E4E1DA] rounded-2xl p-6 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <span
                  className="inline-block text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full border"
                  style={{ color: domain.accentColor, borderColor: "#E4E1DA", background: "#FAF9F6" }}
                >
                  {domain.code}
                </span>
                <h1 className="text-2xl font-extrabold mt-2 tracking-tight">{domain.title}</h1>
                <p className="text-sm text-[#526074] mt-1 max-w-2xl">{domain.description}</p>
              </div>
              {domain.featuredRoute && !domain.featuredRoute.includes(`/domain/${domain.slug}`) && (
                <Link
                  href={domain.featuredRoute}
                  className="px-4 py-2.5 rounded-xl bg-[#162A43] text-white text-xs font-bold inline-flex items-center gap-2 hover:bg-[#1E3A5F]"
                >
                  Open Dedicated Domain Workspace <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>
          </div>
        </div>

        <section className="space-y-3">
          <h2 className="text-base font-extrabold flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#7C3AED]" />
            Skills in {domain.title} ({skills.length})
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {skills.map((skill) => {
              const snap = snapshots[skill.slug];
              return (
                <Link
                  key={skill.id}
                  href={`/student/skills/explore/${skill.slug}`}
                  className="bg-white border border-[#E4E1DA] rounded-xl p-5 hover:border-[#356AE6] transition-colors flex flex-col justify-between gap-4 shadow-sm"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-extrabold text-base text-[#162A43]">{skill.title}</h3>
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                          skill.readinessState === "Published"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : skill.availabilityStatus === "In Progress"
                            ? "bg-amber-50 text-amber-800 border-amber-200"
                            : "bg-slate-50 text-slate-600 border-slate-200"
                        }`}
                      >
                        {skill.readinessState || skill.availabilityStatus || "Not Authored"}
                      </span>
                    </div>
                    <p className="text-xs text-[#526074] mt-1.5 leading-relaxed">{skill.tagline}</p>

                    {skill.prerequisites.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        <span className="text-[11px] font-semibold text-[#64748B]">Prerequisites:</span>
                        {skill.prerequisites.map((p) => (
                          <span
                            key={p}
                            className="text-[11px] px-2 py-0.5 rounded bg-[#F6F5F1] border border-[#E4E1DA] font-medium"
                          >
                            {p}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-[#F0EDE6] text-xs font-bold">
                    <span className="text-[#475569] inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#7C3AED]" />
                      {snap && snap.highestTier > 0
                        ? `Tier ${snap.highestTier}: ${snap.highestTierLabel} (${snap.masteryPercent}%)`
                        : "Not Started · 0% Verified"}
                    </span>
                    <span className="text-[#356AE6] inline-flex items-center gap-1">
                      Open <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}

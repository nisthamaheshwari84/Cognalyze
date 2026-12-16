"use client";

import React from "react";
import Link from "next/link";
import { Bookmark, ArrowRight, Target } from "lucide-react";
import {
  CandidateSkillMasterySnapshot,
  CareerPathwayDefinition,
  SkillDefinition,
} from "@/lib/skills/v2/types";

export function SkillCatalogCard({
  skill,
  snapshot,
  isSaved,
  canSave,
  onToggleSave,
}: {
  skill: SkillDefinition;
  snapshot?: CandidateSkillMasterySnapshot | null;
  isSaved: boolean;
  canSave: boolean;
  onToggleSave: (slug: string) => void;
}) {
  const isStarted = Boolean(snapshot && snapshot.highestTier > 0);
  const readinessLabel = skill.readinessState || skill.availabilityStatus || "Not Authored";
  const ctaLabel =
    isStarted
      ? "Continue Learning"
      : skill.availabilityStatus === "Available"
      ? "Start Learning"
      : skill.availabilityStatus === "In Progress"
      ? "Open Workspace"
      : "View Roadmap";

  return (
    <div className="bg-white border border-[#E4E1DA] rounded-xl p-4 flex flex-col justify-between gap-3 hover:border-[#356AE6] transition-colors shadow-sm">
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <Link
                href={`/student/skills/explore/${skill.slug}?goal=open`}
                aria-label={`Goal Assistant for ${skill.title}`}
                title={`Open ${skill.title} Goal Helper (Snapshot, Screen Share, Voice & Text)`}
                className="p-1 rounded-full bg-[#F5F3FF] border border-[#DDD6FE] text-[#6D28D9] hover:bg-[#7C3AED] hover:text-white transition-colors shrink-0"
              >
                <Target className="w-3 h-3" />
              </Link>
              <Link
                href={`/student/skills/explore/${skill.slug}`}
                className="font-extrabold text-sm text-[#162A43] hover:text-[#356AE6] transition-colors block truncate"
              >
                {skill.title}
              </Link>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 mt-1">
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                  readinessLabel === "Published"
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : readinessLabel === "Content In Progress" || readinessLabel === "Curriculum Draft"
                    ? "bg-amber-50 text-amber-800 border-amber-200"
                    : "bg-slate-50 text-slate-600 border-slate-200"
                }`}
              >
                {readinessLabel}
              </span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#FAF9F6] border border-[#E4E1DA] text-[#526074] capitalize">
                {skill.levelRange || skill.difficulty}
              </span>
            </div>
          </div>

          {canSave && (
            <button
              type="button"
              onClick={() => onToggleSave(skill.slug)}
              aria-label={isSaved ? `Unsave ${skill.title}` : `Save ${skill.title}`}
              title={isSaved ? "Saved in My Learning" : "Save skill"}
              className={`p-1.5 rounded-lg border transition-colors shrink-0 ${
                isSaved
                  ? "bg-[#F5F3FF] border-[#C4B5FD] text-[#6D28D9]"
                  : "bg-[#FAF9F6] border-[#E4E1DA] text-[#64748B] hover:border-[#7C3AED]"
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" fill={isSaved ? "currentColor" : "none"} />
            </button>
          )}
        </div>

        <p className="text-xs text-[#526074] leading-relaxed line-clamp-2">{skill.tagline}</p>
      </div>

      <div className="pt-2.5 border-t border-[#F0EDE6] flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-[#64748B] truncate">
          {snapshot && snapshot.highestTier > 0
            ? `Tier ${snapshot.highestTier}/8 · ${snapshot.readinessLabel}`
            : "Not Started"}
        </span>

        <Link
          href={`/student/skills/explore/${skill.slug}`}
          className="text-xs font-bold text-[#356AE6] inline-flex items-center gap-1 hover:underline shrink-0"
        >
          {ctaLabel} <ArrowRight className="w-3 h-3" />
        </Link>
      </div>
    </div>
  );
}

export function PathwayCatalogCard({
  pathway,
  progress,
  isTarget,
  canSetTarget,
  onSelectTarget,
}: {
  pathway: CareerPathwayDefinition;
  progress: {
    completedCount: number;
    inProgressCount: number;
    totalCount: number;
    readinessPercent: number;
    nextRecommendedSkillSlug: string | null;
  };
  isTarget: boolean;
  canSetTarget: boolean;
  onSelectTarget: (slug: string) => void;
}) {
  return (
    <div
      className={`bg-white rounded-xl p-4 flex flex-col justify-between gap-3 transition-colors shadow-sm border ${
        isTarget ? "border-[#7C3AED] ring-1 ring-[#EDE9FE]" : "border-[#E4E1DA] hover:border-[#356AE6]"
      }`}
    >
      <div className="space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <Link
            href={`/student/skills/pathway/${pathway.slug}`}
            className="font-extrabold text-sm text-[#162A43] hover:text-[#356AE6] leading-snug"
          >
            {pathway.title}
          </Link>
          <span className="text-[11px] font-extrabold text-[#7C3AED] bg-[#F5F3FF] border border-[#DDD6FE] px-2 py-0.5 rounded-full shrink-0">
            {progress.readinessPercent}%
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold text-[#64748B]">
          <span className="px-2 py-0.5 rounded bg-[#FAF9F6] border border-[#E4E1DA]">
            {pathway.entryLevel}
          </span>
          <span>· {pathway.estimatedWeeks}w scope</span>
          <span>· {progress.totalCount} skills</span>
        </div>

        <p className="text-xs text-[#526074] leading-relaxed line-clamp-2">{pathway.description}</p>
      </div>

      <div className="pt-2.5 border-t border-[#F0EDE6] flex items-center justify-between gap-2">
        {canSetTarget ? (
          <button
            type="button"
            onClick={() => onSelectTarget(pathway.slug)}
            className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border transition-colors ${
              isTarget
                ? "bg-[#7C3AED] border-[#7C3AED] text-white"
                : "bg-[#FAF9F6] border-[#E4E1DA] text-[#162A43] hover:border-[#7C3AED]"
            }`}
          >
            {isTarget ? "Active Target" : "Set Target"}
          </button>
        ) : (
          <span className="text-[11px] text-[#64748B]">
            {progress.completedCount}/{progress.totalCount} verified
          </span>
        )}

        <Link
          href={`/student/skills/pathway/${pathway.slug}`}
          className="text-xs font-bold text-[#356AE6] inline-flex items-center gap-1 hover:underline"
        >
          View Roadmap <ArrowRight className="w-3 h-3" />
        </Link>
      </div>
    </div>
  );
}

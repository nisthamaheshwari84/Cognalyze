"use client";

import React, { useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  ExternalLink,
  HelpCircle,
  Lock,
  PanelLeftClose,
  Search,
} from "lucide-react";
import {
  CurriculumModuleSpec,
  SkillLessonPackage,
  SkillSourceRecord,
} from "@/lib/skills/v2/types";

interface Props {
  skillTitle: string;
  modules: CurriculumModuleSpec[];
  lessons: SkillLessonPackage[];
  sources: SkillSourceRecord[];
  activeLessonSlug: string;
  completedLessonSlugs: string[];
  passedAssessmentIds: string[];
  exemptedModuleIds: string[];
  onSelectLesson: (slug: string) => void;
  onSelectAssessment: (assessmentId: string) => void;
  nextIncompleteLessonSlug?: string | null;
  onCollapseSidebar?: () => void;
}

export default function CurriculumSidebar({
  skillTitle,
  modules,
  lessons,
  sources,
  activeLessonSlug,
  completedLessonSlugs,
  passedAssessmentIds,
  exemptedModuleIds,
  onSelectLesson,
  onSelectAssessment,
  nextIncompleteLessonSlug,
  onCollapseSidebar,
}: Props) {
  const [sidebarTab, setSidebarTab] = useState<"syllabus" | "resources">("syllabus");
  const [sidebarQuery, setSidebarQuery] = useState("");

  // Expand only the module containing the active lesson (or Module 1) cleanly on initial load
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    modules.forEach((m, i) => {
      init[m.id] =
        m.topics.some((t) => t.lessonSlug === activeLessonSlug) ||
        (modules.length <= 2 && i === 0);
    });
    return init;
  });

  const totalTopics = lessons.length;
  const completedCount = lessons.filter((l) => completedLessonSlugs.includes(l.slug)).length;
  const progressPct = totalTopics > 0 ? Math.round((completedCount / totalTopics) * 100) : 0;

  const q = sidebarQuery.trim().toLowerCase();
  const filteredModules = modules.filter((mod) => {
    if (!q) return true;
    if (mod.title.toLowerCase().includes(q) || mod.levelTitle.toLowerCase().includes(q)) return true;
    return mod.topics.some(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.subtopics.some((sub) => sub.toLowerCase().includes(q))
    );
  });

  const toggleModule = (modId: string) => {
    setExpandedModules((prev) => ({ ...prev, [modId]: !prev[modId] }));
  };

  return (
    <aside className="bg-white border border-[#E4E1DA] rounded-2xl shadow-sm flex flex-col overflow-hidden lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)]">
      {/* Curriculum Header + Progress */}
      <div className="p-4 border-b border-[#E4E1DA] space-y-3 bg-[#FAF9F6]">
        <div>
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-extrabold text-[#162A43]">
              {skillTitle} — Complete Curriculum
            </div>
            {onCollapseSidebar && (
              <button
                type="button"
                onClick={onCollapseSidebar}
                title="Collapse curriculum sidebar for wider reading"
                aria-label="Collapse curriculum sidebar"
                className="p-1 rounded-lg border border-[#E4E1DA] bg-white text-[#64748B] hover:border-[#7C3AED] hover:text-[#6D28D9] shrink-0"
              >
                <PanelLeftClose className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="mt-2 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full border-2 border-[#7C3AED] bg-white flex items-center justify-center text-[11px] font-extrabold text-[#6D28D9] shrink-0">
              {progressPct}%
            </div>
            <div>
              <div className="text-xs font-bold text-[#162A43]">Course Progress</div>
              <div className="text-[11px] text-[#64748B]">
                {completedCount} / {totalTopics} Topics Verified
              </div>
            </div>
          </div>
          {nextIncompleteLessonSlug && nextIncompleteLessonSlug !== activeLessonSlug && (
            <button
              type="button"
              onClick={() => onSelectLesson(nextIncompleteLessonSlug)}
              className="mt-2.5 w-full px-2.5 py-1.5 rounded-lg bg-[#F5F3FF] border border-[#DDD6FE] text-[#6D28D9] text-[11px] font-bold flex items-center justify-between hover:bg-[#EDE9FE]"
            >
              <span className="truncate">Next Incomplete Topic</span>
              <ArrowRight className="w-3 h-3 shrink-0" />
            </button>
          )}
        </div>

        {/* Course Content / Resources Switcher */}
        <div className="grid grid-cols-2 gap-1 bg-white p-1 rounded-xl border border-[#E4E1DA]">
          <button
            type="button"
            onClick={() => setSidebarTab("syllabus")}
            className={`py-1.5 rounded-lg text-[11px] font-bold ${
              sidebarTab === "syllabus"
                ? "bg-[#7C3AED] text-white"
                : "text-[#64748B] hover:text-[#162A43]"
            }`}
          >
            Course Content
          </button>
          <button
            type="button"
            onClick={() => setSidebarTab("resources")}
            className={`py-1.5 rounded-lg text-[11px] font-bold ${
              sidebarTab === "resources"
                ? "bg-[#7C3AED] text-white"
                : "text-[#64748B] hover:text-[#162A43]"
            }`}
          >
            Resources ({sources.length})
          </button>
        </div>

        {sidebarTab === "syllabus" && (
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={sidebarQuery}
              onChange={(e) => setSidebarQuery(e.target.value)}
              placeholder="Search topics or subtopics…"
              className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-[#E4E1DA] bg-white text-[11px] text-[#162A43] focus:outline-none focus:border-[#7C3AED]"
            />
          </div>
        )}
      </div>

      {/* Scrollable Curriculum Tree */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {sidebarTab === "syllabus" ? (
          filteredModules.map((mod) => {
            const isOpen = q ? true : Boolean(expandedModules[mod.id]);
            const isExempt = exemptedModuleIds.includes(mod.id);
            const assessmentId = mod.checkpointAssessmentId || mod.moduleAssessmentId;
            const modAssessmentPassed = assessmentId
              ? passedAssessmentIds.includes(assessmentId)
              : false;
            const modTopicsDone = mod.topics.filter(
              (t) => t.lessonSlug && completedLessonSlugs.includes(t.lessonSlug)
            ).length;

            // Real prerequisite locking only when prerequisite module hasn't been completed/exempted
            const prereqMissing = mod.prerequisiteModuleIds.some((pid) => {
              const pMod = modules.find((m) => m.id === pid);
              if (!pMod) return false;
              const pAssess = pMod.checkpointAssessmentId || pMod.moduleAssessmentId;
              const pDone = pMod.topics.some(
                (t) => t.lessonSlug && completedLessonSlugs.includes(t.lessonSlug)
              );
              const pPassed = pAssess ? passedAssessmentIds.includes(pAssess) : false;
              return !pDone && !pPassed && !exemptedModuleIds.includes(pid);
            });

            return (
              <div key={mod.id} className="border border-[#E4E1DA] rounded-xl overflow-hidden bg-white">
                <button
                  type="button"
                  onClick={() => toggleModule(mod.id)}
                  className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[#FAF9F6]"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-extrabold text-[#162A43] leading-snug">
                      {mod.title}
                    </div>
                    <div className="text-[10px] font-semibold text-[#64748B]">
                      Level {mod.levelNumber}{isExempt ? " · Exempted" : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[11px] font-bold text-[#6D28D9]">
                      {modTopicsDone}/{mod.topics.length}
                    </span>
                    {isOpen ? (
                      <ChevronDown className="w-3.5 h-3.5 text-[#64748B]" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-[#64748B]" />
                    )}
                  </div>
                </button>

                {isOpen && (
                  <div className="px-2 pb-2 pt-1 border-t border-[#F0EDE6] space-y-1 bg-[#FAF9F6]/60">
                    {mod.topics.map((topic) => {
                      const isActive = topic.lessonSlug === activeLessonSlug;
                      const isDone = Boolean(
                        topic.lessonSlug && completedLessonSlugs.includes(topic.lessonSlug)
                      );
                      return (
                        <div key={topic.id} className="space-y-0.5">
                          <button
                            type="button"
                            onClick={() => {
                              if (topic.lessonSlug) {
                                onSelectLesson(topic.lessonSlug);
                              } else if (assessmentId) {
                                onSelectAssessment(assessmentId);
                              }
                            }}
                            className={`w-full px-2.5 py-2 rounded-lg text-left text-xs flex items-start gap-2 transition-colors ${
                              isActive
                                ? "bg-[#F5F3FF] border border-[#DDD6FE] text-[#6D28D9] font-extrabold"
                                : "hover:bg-white text-[#334155] font-semibold"
                            }`}
                          >
                            {isDone ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#2E7D5B] shrink-0 mt-0.5" />
                            ) : prereqMissing && mod.levelNumber >= 3 ? (
                              <Lock className="w-3.5 h-3.5 text-[#94A3B8] shrink-0 mt-0.5" />
                            ) : (
                              <Circle className="w-3.5 h-3.5 text-[#94A3B8] shrink-0 mt-0.5" />
                            )}
                            <span className="leading-snug">{topic.title}</span>
                          </button>

                          {topic.subtopics.length > 0 && isActive && (
                            <ul className="pl-7 pr-2 py-1 space-y-0.5 text-[11px] text-[#64748B]">
                              {topic.subtopics.map((sub, sIdx) => (
                                <li key={sIdx} className="flex items-center gap-1.5">
                                  <span className="w-1 h-1 rounded-full bg-[#7C3AED]" />
                                  <span className="truncate">{sub}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      );
                    })}

                    {assessmentId && (
                      <button
                        type="button"
                        onClick={() => onSelectAssessment(assessmentId)}
                        className="w-full px-2.5 py-2 rounded-lg hover:bg-white text-[11px] font-bold text-[#6D28D9] flex items-center justify-between gap-2"
                      >
                        <span className="inline-flex items-center gap-2">
                          <HelpCircle className="w-3.5 h-3.5 shrink-0" />
                          {mod.checkpointAssessmentId ? "Practice Quiz" : "Module Quiz"}
                        </span>
                        {modAssessmentPassed ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#2E7D5B]" />
                        ) : (
                          <span className="text-[10px] text-[#94A3B8]">Quiz</span>
                        )}
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })
        ) : (
          <div className="space-y-2">
            {sources.map((src) => (
              <a
                key={src.id}
                href={src.url}
                target="_blank"
                rel="noreferrer"
                className="block p-3 rounded-xl border border-[#E4E1DA] hover:border-[#7C3AED] bg-white space-y-1"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#162A43]">
                  <span className="inline-flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-[#7C3AED]" />
                    {src.title}
                  </span>
                  <ExternalLink className="w-3 h-3 text-[#356AE6] shrink-0" />
                </div>
                <div className="text-[11px] text-[#64748B]">
                  {src.publisher} · {src.licenseOrPermission}
                </div>
              </a>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}

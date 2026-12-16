"use client";

import React, { useState } from "react";
import { Plus, Trash2, Sparkles, BookOpen, GitBranch, Code2, HelpCircle } from "lucide-react";
import {
  LocalizedTeachingBlock,
  PublicationStatus,
  SkillLessonPackage,
} from "@/lib/skills/v2/types";

interface Props {
  lesson: SkillLessonPackage;
  onChange: (updated: SkillLessonPackage) => void;
}

export default function LessonAuthoringEditor({ lesson, onChange }: Props) {
  const [editLang, setEditLang] = useState<"en" | "hinglish">("en");
  const block: LocalizedTeachingBlock = editLang === "hinglish" ? lesson.hinglish : lesson.en;

  const updateBlock = (patch: Partial<LocalizedTeachingBlock>) => {
    if (editLang === "hinglish") {
      onChange({ ...lesson, hinglish: { ...lesson.hinglish, ...patch } });
    } else {
      onChange({ ...lesson, en: { ...lesson.en, ...patch } });
    }
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Lesson Header Metadata */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-[#FAF9F6] p-3.5 rounded-xl border border-[#E4E1DA]">
        <div>
          <label className="block font-bold text-[#64748B] mb-1">Lesson Title</label>
          <input
            type="text"
            value={lesson.title}
            onChange={(e) => onChange({ ...lesson, title: e.target.value })}
            className="w-full px-2.5 py-1.5 rounded-lg border border-[#E4E1DA] bg-white text-[#162A43] font-semibold"
          />
        </div>
        <div>
          <label className="block font-bold text-[#64748B] mb-1">Module Title</label>
          <input
            type="text"
            value={lesson.moduleTitle}
            onChange={(e) => onChange({ ...lesson, moduleTitle: e.target.value })}
            className="w-full px-2.5 py-1.5 rounded-lg border border-[#E4E1DA] bg-white text-[#162A43]"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block font-bold text-[#64748B] mb-1">Est. Minutes</label>
            <input
              type="number"
              min={2}
              max={120}
              value={lesson.estimatedMinutes}
              onChange={(e) =>
                onChange({ ...lesson, estimatedMinutes: Number(e.target.value) || 10 })
              }
              className="w-full px-2.5 py-1.5 rounded-lg border border-[#E4E1DA] bg-white text-[#162A43]"
            />
          </div>
          <div>
            <label className="block font-bold text-[#64748B] mb-1">Lesson Status</label>
            <select
              value={lesson.publicationStatus}
              onChange={(e) =>
                onChange({
                  ...lesson,
                  publicationStatus: e.target.value as PublicationStatus,
                })
              }
              className="w-full px-2 py-1.5 rounded-lg border border-[#E4E1DA] bg-white font-bold text-[#6D28D9]"
            >
              <option value="draft">draft (hidden from students)</option>
              <option value="in_review">in_review</option>
              <option value="approved">approved</option>
              <option value="published">published</option>
              <option value="archived">archived</option>
            </select>
          </div>
        </div>
      </div>

      {/* Subtopics Strip */}
      <div className="bg-white p-3.5 rounded-xl border border-[#E4E1DA] space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-bold text-[#162A43]">Subtopics Covered (comma-separated)</span>
        </div>
        <input
          type="text"
          value={(lesson.subtopics || []).join(", ")}
          onChange={(e) =>
            onChange({
              ...lesson,
              subtopics: e.target.value
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean),
            })
          }
          placeholder="Variables, Reference Semantics, Mutability Guards"
          className="w-full px-2.5 py-1.5 rounded-lg border border-[#E4E1DA] bg-[#FAF9F6] text-[#162A43]"
        />
      </div>

      {/* Language Variant Switcher (English <-> Hinglish) */}
      <div className="flex items-center justify-between bg-[#F5F3FF] px-3.5 py-2 rounded-xl border border-[#DDD6FE]">
        <div className="font-extrabold text-[#6D28D9] flex items-center gap-1.5">
          <BookOpen className="w-3.5 h-3.5" /> Editing Bilingual Teaching Variant
        </div>
        <div className="flex gap-1 bg-white p-0.5 rounded-lg border border-[#DDD6FE]">
          <button
            type="button"
            onClick={() => setEditLang("en")}
            className={`px-3 py-1 rounded-md font-bold ${
              editLang === "en" ? "bg-[#7C3AED] text-white" : "text-[#526074]"
            }`}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => setEditLang("hinglish")}
            className={`px-3 py-1 rounded-md font-bold ${
              editLang === "hinglish" ? "bg-[#7C3AED] text-white" : "text-[#526074]"
            }`}
          >
            Hinglish
          </button>
        </div>
      </div>

      {/* Core Concept Teaching Fields */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label className="block font-bold text-[#162A43] mb-1">
            What is this concept? ({editLang.toUpperCase()})
          </label>
          <textarea
            rows={3}
            value={block.whatIsIt}
            onChange={(e) => updateBlock({ whatIsIt: e.target.value })}
            className="w-full p-2.5 rounded-xl border border-[#E4E1DA] bg-white"
          />
        </div>
        <div>
          <label className="block font-bold text-[#162A43] mb-1">
            Why it matters & Real-World Use ({editLang.toUpperCase()})
          </label>
          <textarea
            rows={3}
            value={block.whyItMatters}
            onChange={(e) => updateBlock({ whyItMatters: e.target.value })}
            className="w-full p-2.5 rounded-xl border border-[#E4E1DA] bg-white"
          />
        </div>
      </div>

      <div>
        <label className="block font-bold text-[#162A43] mb-1">
          Detailed Explanation (min {editLang === "en" ? "120" : "100"} chars for Quality Gate)
        </label>
        <textarea
          rows={3}
          value={block.detailedExplanation}
          onChange={(e) => updateBlock({ detailedExplanation: e.target.value })}
          className="w-full p-2.5 rounded-xl border border-[#E4E1DA] bg-white"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label className="block font-bold text-[#162A43] mb-1">
            Mental Model / Analogy Summary
          </label>
          <input
            type="text"
            value={block.mentalModel || ""}
            onChange={(e) => updateBlock({ mentalModel: e.target.value })}
            className="w-full px-2.5 py-1.5 rounded-lg border border-[#E4E1DA] bg-white"
          />
        </div>
        <div>
          <label className="block font-bold text-[#162A43] mb-1">
            How It Works Internally (Step-by-Step)
          </label>
          <input
            type="text"
            value={block.howItWorksInternally}
            onChange={(e) => updateBlock({ howItWorksInternally: e.target.value })}
            className="w-full px-2.5 py-1.5 rounded-lg border border-[#E4E1DA] bg-white"
          />
        </div>
      </div>

      {/* Analogy Steps + Flowchart Visual Builder */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="p-3.5 rounded-xl border border-[#FDE68A] bg-[#FFFDF5] space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-extrabold text-[#92400E] flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" /> Real-life Analogy Steps
            </span>
            <button
              type="button"
              onClick={() =>
                updateBlock({
                  analogySteps: [
                    ...(block.analogySteps || []),
                    { title: "Next Step", detail: "Explain step clearly" },
                  ],
                })
              }
              className="px-2 py-0.5 rounded bg-white border border-[#FDE68A] font-bold text-[#92400E] inline-flex items-center gap-1"
            >
              <Plus className="w-3 h-3" /> Add Step
            </button>
          </div>
          {(block.analogySteps || []).map((st, idx) => (
            <div key={idx} className="flex gap-1.5 items-center">
              <input
                type="text"
                value={st.title}
                onChange={(e) => {
                  const next = [...(block.analogySteps || [])];
                  next[idx] = { ...next[idx], title: e.target.value };
                  updateBlock({ analogySteps: next });
                }}
                className="w-1/3 px-2 py-1 rounded border border-[#FDE68A] bg-white font-semibold"
              />
              <input
                type="text"
                value={st.detail}
                onChange={(e) => {
                  const next = [...(block.analogySteps || [])];
                  next[idx] = { ...next[idx], detail: e.target.value };
                  updateBlock({ analogySteps: next });
                }}
                className="flex-1 px-2 py-1 rounded border border-[#FDE68A] bg-white"
              />
              <button
                type="button"
                onClick={() =>
                  updateBlock({
                    analogySteps: (block.analogySteps || []).filter((_, i) => i !== idx),
                  })
                }
                className="text-rose-600 p-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        <div className="p-3.5 rounded-xl border border-[#DDD6FE] bg-[#F5F3FF]/40 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-extrabold text-[#6D28D9] flex items-center gap-1">
              <GitBranch className="w-3.5 h-3.5" /> Visual Flowchart Steps
            </span>
            <button
              type="button"
              onClick={() =>
                updateBlock({
                  flowchartSteps: [
                    ...(block.flowchartSteps || []),
                    {
                      id: `fl-${Date.now()}`,
                      label: "New Process Step",
                      type: "process",
                    },
                  ],
                })
              }
              className="px-2 py-0.5 rounded bg-white border border-[#DDD6FE] font-bold text-[#6D28D9] inline-flex items-center gap-1"
            >
              <Plus className="w-3 h-3" /> Add Node
            </button>
          </div>
          {(block.flowchartSteps || []).map((fn, idx) => (
            <div key={fn.id || idx} className="flex gap-1.5 items-center">
              <select
                value={fn.type}
                onChange={(e) => {
                  const next = [...(block.flowchartSteps || [])];
                  next[idx] = {
                    ...next[idx],
                    type: e.target.value as "start" | "process" | "decision" | "end",
                  };
                  updateBlock({ flowchartSteps: next });
                }}
                className="px-1.5 py-1 rounded border border-[#DDD6FE] bg-white font-semibold"
              >
                <option value="start">start</option>
                <option value="process">process</option>
                <option value="decision">decision</option>
                <option value="end">end</option>
              </select>
              <input
                type="text"
                value={fn.label}
                onChange={(e) => {
                  const next = [...(block.flowchartSteps || [])];
                  next[idx] = { ...next[idx], label: e.target.value };
                  updateBlock({ flowchartSteps: next });
                }}
                className="flex-1 px-2 py-1 rounded border border-[#DDD6FE] bg-white"
              />
              <button
                type="button"
                onClick={() =>
                  updateBlock({
                    flowchartSteps: (block.flowchartSteps || []).filter((_, i) => i !== idx),
                  })
                }
                className="text-rose-600 p-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Worked Code Example & Common Mistakes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="p-3.5 rounded-xl border border-[#E4E1DA] bg-white space-y-2">
          <div className="font-extrabold text-[#162A43] flex items-center gap-1.5">
            <Code2 className="w-3.5 h-3.5 text-[#7C3AED]" /> Worked Code Example ({editLang})
          </div>
          <textarea
            rows={4}
            value={block.stepByStepExamples?.[0]?.code || ""}
            onChange={(e) => {
              const ex0 = block.stepByStepExamples?.[0] || {
                title: `${lesson.title} Example`,
                code: "",
                walkthrough: "",
                expectedOutput: "",
              };
              updateBlock({
                stepByStepExamples: [
                  { ...ex0, code: e.target.value },
                  ...(block.stepByStepExamples || []).slice(1),
                ],
              });
            }}
            className="w-full p-2.5 rounded-lg bg-[#0F172A] text-slate-100 font-mono text-[11px]"
          />
          <input
            type="text"
            placeholder="Expected output"
            value={block.stepByStepExamples?.[0]?.expectedOutput || ""}
            onChange={(e) => {
              const ex0 = block.stepByStepExamples?.[0] || {
                title: `${lesson.title} Example`,
                code: "",
                walkthrough: "",
                expectedOutput: "",
              };
              updateBlock({
                stepByStepExamples: [
                  { ...ex0, expectedOutput: e.target.value },
                  ...(block.stepByStepExamples || []).slice(1),
                ],
              });
            }}
            className="w-full px-2.5 py-1.5 rounded-lg border border-[#E4E1DA] bg-[#FAF9F6]"
          />
        </div>

        <div className="p-3.5 rounded-xl border border-[#E4E1DA] bg-white space-y-2">
          <div className="font-extrabold text-[#162A43]">Syntax Rules (1 per line)</div>
          <textarea
            rows={3}
            value={(block.syntaxAndTerminology || []).join("\n")}
            onChange={(e) =>
              updateBlock({
                syntaxAndTerminology: e.target.value
                  .split("\n")
                  .map((s) => s.trim())
                  .filter(Boolean),
              })
            }
            className="w-full p-2.5 rounded-lg border border-[#E4E1DA] bg-[#FAF9F6]"
          />
          <div className="font-extrabold text-[#162A43] pt-1">
            Common Mistake & Fix ({editLang})
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            <input
              type="text"
              placeholder="Common mistake"
              value={block.commonMistakes?.[0]?.mistake || ""}
              onChange={(e) =>
                updateBlock({
                  commonMistakes: [
                    {
                      mistake: e.target.value,
                      fix: block.commonMistakes?.[0]?.fix || "",
                    },
                    ...(block.commonMistakes || []).slice(1),
                  ],
                })
              }
              className="px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50/40"
            />
            <input
              type="text"
              placeholder="Recommended fix"
              value={block.commonMistakes?.[0]?.fix || ""}
              onChange={(e) =>
                updateBlock({
                  commonMistakes: [
                    {
                      mistake: block.commonMistakes?.[0]?.mistake || "",
                      fix: e.target.value,
                    },
                    ...(block.commonMistakes || []).slice(1),
                  ],
                })
              }
              className="px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50/40"
            />
          </div>
        </div>
      </div>

      {/* Inline Lesson Checkpoint Quiz Editor */}
      {lesson.exercises.map((ex, exIdx) =>
        ex.kind === "assessment_mcq" ? (
          <div
            key={ex.id}
            className="p-3.5 rounded-xl border border-[#DDD6FE] bg-[#FAF9F6] space-y-2"
          >
            <div className="font-extrabold text-[#6D28D9] flex items-center gap-1.5">
              <HelpCircle className="w-3.5 h-3.5" /> Inline Lesson MCQ Checkpoint ({editLang})
            </div>
            <input
              type="text"
              value={editLang === "hinglish" ? ex.promptHinglish : ex.promptEn}
              onChange={(e) => {
                const nextEx = [...lesson.exercises];
                nextEx[exIdx] = {
                  ...ex,
                  ...(editLang === "hinglish"
                    ? { promptHinglish: e.target.value }
                    : { promptEn: e.target.value }),
                };
                onChange({ ...lesson, exercises: nextEx });
              }}
              className="w-full px-2.5 py-1.5 rounded-lg border border-[#E4E1DA] bg-white font-semibold"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {(ex.options || []).map((opt, optIdx) => (
                <div key={optIdx} className="flex items-center gap-1.5">
                  <input
                    type="radio"
                    checked={ex.correctIndex === optIdx}
                    onChange={() => {
                      const nextEx = [...lesson.exercises];
                      nextEx[exIdx] = { ...ex, correctIndex: optIdx };
                      onChange({ ...lesson, exercises: nextEx });
                    }}
                  />
                  <input
                    type="text"
                    value={opt}
                    onChange={(e) => {
                      const opts = [...(ex.options || [])];
                      opts[optIdx] = e.target.value;
                      const nextEx = [...lesson.exercises];
                      nextEx[exIdx] = { ...ex, options: opts };
                      onChange({ ...lesson, exercises: nextEx });
                    }}
                    className="flex-1 px-2 py-1 rounded border border-[#E4E1DA] bg-white"
                  />
                </div>
              ))}
            </div>
          </div>
        ) : null
      )}
    </div>
  );
}

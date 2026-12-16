"use client";

import React, { useState } from "react";
import { AlertTriangle, CheckCircle2, ClipboardCheck, Compass, RotateCcw } from "lucide-react";
import { LessonLanguage, QuizQuestionSpec, SkillAssessmentSpec } from "@/lib/skills/v2/types";

interface Props {
  skillSlug: string;
  candidateId: string;
  lang: LessonLanguage;
  assessments: SkillAssessmentSpec[];
  passedAssessmentIds: string[];
  exemptedModuleIds: string[];
  onJumpToLessonSlug?: (slug: string) => void;
  onAssessmentCompleted?: () => void;
}

interface GradedResult {
  scorePercent: number;
  passed: boolean;
  weakConceptTags: string[];
  recommendedLessonSlugs: string[];
  exemptedModuleIds?: string[];
  questionResults: Array<{
    questionId: string;
    isCorrect: boolean;
    conceptTag: string;
    remediationLessonSlug?: string;
    explanation: string;
  }>;
}

export default function SkillAssessmentPanel({
  skillSlug,
  candidateId,
  lang,
  assessments,
  passedAssessmentIds,
  exemptedModuleIds,
  onJumpToLessonSlug,
  onAssessmentCompleted,
}: Props) {
  const [selectedId, setSelectedId] = useState<string>(assessments[0]?.id || "");
  const active = assessments.find((a) => a.id === selectedId) || assessments[0];

  const [singleAnswers, setSingleAnswers] = useState<Record<string, number>>({});
  const [multiAnswers, setMultiAnswers] = useState<Record<string, number[]>>({});
  const [textAnswers, setTextAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<GradedResult | null>(null);

  if (!active) {
    return (
      <div className="bg-white border border-[#E4E1DA] rounded-2xl p-6 text-xs text-[#64748B]">
        Standalone module &amp; final assessments are being authored for this skill.
      </div>
    );
  }

  const toggleMultiOption = (qId: string, idx: number) => {
    setMultiAnswers((prev) => {
      const cur = prev[qId] || [];
      const next = cur.includes(idx) ? cur.filter((x) => x !== idx) : [...cur, idx];
      return { ...prev, [qId]: next };
    });
  };

  const handleSubmit = async () => {
    if (!candidateId || submitting) return;
    setSubmitting(true);
    try {
      const answers = active.questions.map((q) => ({
        questionId: q.id,
        selectedIndex: singleAnswers[q.id],
        selectedIndices: multiAnswers[q.id],
        textAnswer: textAnswers[q.id],
      }));
      const res = await fetch("/api/skills/v2/practice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit_assessment",
          candidateId,
          skillSlug,
          assessmentId: active.id,
          answers,
          language: lang,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.attempt) setResult(json.attempt);
        if (onAssessmentCompleted) onAssessmentCompleted();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSelectAssessment = (id: string) => {
    setSelectedId(id);
    setResult(null);
  };

  return (
    <div className="bg-white border border-[#E4E1DA] rounded-2xl p-6 shadow-sm space-y-5">
      <div className="flex flex-wrap gap-2">
        {assessments.map((a) => {
          const isPassed = passedAssessmentIds.includes(a.id);
          return (
            <button
              key={a.id}
              type="button"
              onClick={() => handleSelectAssessment(a.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 ${
                a.id === active.id
                  ? "bg-[#162A43] text-white border-[#162A43]"
                  : "bg-[#FAF9F6] text-[#475569] border-[#E4E1DA] hover:border-[#356AE6]"
              }`}
            >
              <span className="capitalize">{a.assessmentType}</span>: {a.title.split(":")[0]}
              {isPassed && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
            </button>
          );
        })}
      </div>

      <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA] flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#7C3AED] flex items-center gap-1.5">
            {active.assessmentType === "diagnostic" ? <Compass className="w-3.5 h-3.5" /> : <ClipboardCheck className="w-3.5 h-3.5" />}
            {active.assessmentType} Assessment · Passing Threshold: {active.passingPercent}%
          </div>
          <h3 className="text-base font-extrabold text-[#162A43] mt-0.5">{active.title}</h3>
        </div>
        {exemptedModuleIds.length > 0 && active.assessmentType === "diagnostic" && (
          <span className="text-xs font-bold px-3 py-1 rounded-full bg-[#EAF4EE] border border-[#C8E4D3] text-[#2E7D5B]">
            {exemptedModuleIds.length} foundational modules exempted by diagnostic evidence
          </span>
        )}
      </div>

      <div className="space-y-4">
        {active.questions.map((q: QuizQuestionSpec, idx: number) => {
          const qRes = result?.questionResults.find((r) => r.questionId === q.id);
          return (
            <div key={q.id} className="p-4 rounded-xl border border-[#E4E1DA] bg-white space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-[#FAF9F6] border border-[#E4E1DA] text-[#64748B]">
                  {q.format.replace(/_/g, " ")} · {q.difficulty}
                </span>
                <span className="text-[11px] font-semibold text-[#64748B]">{q.conceptTag}</span>
              </div>
              <div className="text-xs font-bold text-[#162A43] whitespace-pre-wrap">
                Q{idx + 1}. {lang === "hinglish" ? q.promptHinglish : q.promptEn}
              </div>

              {q.format === "multiple_select" && q.options ? (
                <div className="space-y-2">
                  {q.options.map((opt, optIdx) => {
                    const checked = (multiAnswers[q.id] || []).includes(optIdx);
                    return (
                      <label key={optIdx} className={`flex items-start gap-2.5 p-2.5 rounded-xl border text-xs cursor-pointer ${checked ? "border-[#356AE6] bg-[#EFF4FE]/60" : "border-[#E4E1DA] bg-[#FAF9F6]"}`}>
                        <input type="checkbox" checked={checked} onChange={() => toggleMultiOption(q.id, optIdx)} />
                        <span>{opt}</span>
                      </label>
                    );
                  })}
                </div>
              ) : q.options && q.options.length > 0 ? (
                <div className="space-y-2">
                  {q.options.map((opt, optIdx) => {
                    const checked = singleAnswers[q.id] === optIdx;
                    return (
                      <label key={optIdx} className={`flex items-start gap-2.5 p-2.5 rounded-xl border text-xs cursor-pointer ${checked ? "border-[#356AE6] bg-[#EFF4FE]/60" : "border-[#E4E1DA] bg-[#FAF9F6]"}`}>
                        <input
                          type="radio"
                          name={q.id}
                          checked={checked}
                          onChange={() => setSingleAnswers((p) => ({ ...p, [q.id]: optIdx }))}
                        />
                        <span>{opt}</span>
                      </label>
                    );
                  })}
                </div>
              ) : (
                <textarea
                  rows={3}
                  value={textAnswers[q.id] || ""}
                  onChange={(e) => setTextAnswers((p) => ({ ...p, [q.id]: e.target.value }))}
                  placeholder="Write your concise technical answer or fix..."
                  className="w-full p-3 rounded-xl border border-[#D8D3C8] bg-[#FAF9F6] text-xs text-[#162A43]"
                />
              )}

              {qRes && (
                <div className={`p-3 rounded-xl text-xs border ${qRes.isCorrect ? "bg-emerald-50 border-emerald-200 text-emerald-900" : "bg-amber-50 border-amber-200 text-amber-900"}`}>
                  <strong>{qRes.isCorrect ? "✓ Verified:" : "Review Concept:"}</strong> {qRes.explanation}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => void handleSubmit()}
          disabled={submitting || !candidateId}
          className="px-5 py-2.5 rounded-xl bg-[#356AE6] text-white text-xs font-bold hover:bg-[#2558D4] disabled:opacity-60"
        >
          {submitting ? "Grading on Server..." : candidateId ? "Submit Assessment" : "Sign in to Submit"}
        </button>

        {result && (
          <button
            type="button"
            onClick={() => setResult(null)}
            className="px-3.5 py-2 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA] text-xs font-bold text-[#162A43] inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Retry (History Preserved)
          </button>
        )}
      </div>

      {result && (
        <div className={`p-4 rounded-xl border text-xs space-y-2 ${result.passed ? "bg-emerald-50 border-emerald-200 text-emerald-950" : "bg-amber-50 border-amber-200 text-amber-950"}`}>
          <div className="font-extrabold flex items-center gap-1.5">
            {result.passed ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
            {result.passed ? "Assessment Passed" : "Remediation Recommended Before Advancing"} · Score: {result.scorePercent}%
          </div>
          {!result.passed && result.weakConceptTags.length > 0 && (
            <div className="space-y-1.5">
              <div><strong>Weak concepts identified:</strong> {result.weakConceptTags.join(", ")}</div>
              {result.recommendedLessonSlugs.length > 0 && onJumpToLessonSlug && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <span className="font-bold">Recommended lessons to review:</span>
                  {result.recommendedLessonSlugs.map((slug) => (
                    <button
                      key={slug}
                      type="button"
                      onClick={() => onJumpToLessonSlug(slug)}
                      className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 text-amber-900 font-bold hover:bg-amber-100"
                    >
                      Review: {slug} →
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

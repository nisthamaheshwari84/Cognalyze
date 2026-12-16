"use client";

import React, { useState } from "react";
import {
  BookOpen,
  ClipboardCheck,
  Code2,
  CheckCircle2,
  FileText,
  FolderGit2,
  HelpCircle,
  Play,
  Languages,
  AlertTriangle,
} from "lucide-react";
import {
  FullSkillPackage,
  InteractiveExerciseSpec,
  LessonLanguage,
} from "@/lib/skills/v2/types";
import ReactLivePreviewSandbox from "./ReactLivePreviewSandbox";
import SkillAssessmentPanel from "./SkillAssessmentPanel";

interface Props {
  skillPackage: FullSkillPackage;
  candidateId: string;
  onEvidenceUpdated?: () => void;
}

type WorkspaceTab = "concept" | "notes" | "lab" | "quiz" | "assessments" | "project";

export default function BatchSkillWorkspace({
  skillPackage,
  candidateId,
  onEvidenceUpdated,
}: Props) {
  const [activeLessonIdx, setActiveLessonIdx] = useState(0);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("concept");
  const [lang, setLang] = useState<LessonLanguage>("en");

  const lesson = skillPackage.lessons[activeLessonIdx] || skillPackage.lessons[0];
  const block = lang === "hinglish" ? lesson.hinglish : lesson.en;

  const codingExercises = lesson.exercises.filter(
    (e) => e.kind === "guided_coding" || e.kind === "practical_lab"
  );
  const mcqExercises = skillPackage.lessons
    .flatMap((l) => l.exercises)
    .filter((e) => e.kind === "assessment_mcq");

  const [selectedExId, setSelectedExId] = useState<string>(
    codingExercises[0]?.id || ""
  );
  const activeExercise: InteractiveExerciseSpec | undefined =
    codingExercises.find((e) => e.id === selectedExId) || codingExercises[0];

  const [codeDraft, setCodeDraft] = useState<string>(
    activeExercise?.starterCode || ""
  );
  const [submittingCode, setSubmittingCode] = useState(false);
  const [codeFeedback, setCodeFeedback] = useState<{
    passed: boolean;
    score: number;
    verdict: string;
    results?: Array<{ id: string; passed: boolean; expected?: unknown; actual?: unknown; error?: string }>;
  } | null>(null);

  const [selectedMcqOpts, setSelectedMcqOpts] = useState<Record<string, number>>({});
  const [mcqFeedback, setMcqFeedback] = useState<
    Record<string, { isCorrect: boolean; explanation: string }>
  >({});

  const [activeProjectIdx, setActiveProjectIdx] = useState(0);
  const activeProject = skillPackage.projects[activeProjectIdx] || skillPackage.projects[0];
  const [projectCode, setProjectCode] = useState<string>(
    activeProject?.starterTemplate || ""
  );
  const [projectFeedback, setProjectFeedback] = useState<{
    passed: boolean;
    score: number;
    verdict: string;
  } | null>(null);
  const [passedAssessmentIds, setPassedAssessmentIds] = useState<string[]>([]);
  const [exemptedModuleIds, setExemptedModuleIds] = useState<string[]>([]);

  React.useEffect(() => {
    if (!candidateId) return;
    fetch(`/api/skills/v2/practice?candidateId=${encodeURIComponent(candidateId)}&skillSlug=${encodeURIComponent(skillPackage.skill.slug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.unlockedState) {
          setPassedAssessmentIds(json.unlockedState.passedAssessmentIds || []);
          setExemptedModuleIds(json.unlockedState.exemptedModuleIds || []);
        }
      })
      .catch(() => {});
  }, [candidateId, skillPackage.skill.slug]);

  const handleSelectLesson = (idx: number) => {
    setActiveLessonIdx(idx);
    const nextLesson = skillPackage.lessons[idx];
    const nextCoding = nextLesson?.exercises.find(
      (e) => e.kind === "guided_coding" || e.kind === "practical_lab"
    );
    if (nextCoding) {
      setSelectedExId(nextCoding.id);
      setCodeDraft(nextCoding.starterCode || "");
      setCodeFeedback(null);
    }
  };

  const handleSelectExercise = (ex: InteractiveExerciseSpec) => {
    setSelectedExId(ex.id);
    setCodeDraft(ex.starterCode || "");
    setCodeFeedback(null);
  };

  const handleRunExercise = async () => {
    if (!activeExercise) return;
    if (!candidateId) {
      setCodeFeedback({
        passed: false,
        score: 0,
        verdict: "Sign in to submit and verify exercise execution to Student DNA.",
      });
      return;
    }
    setSubmittingCode(true);
    try {
      const res = await fetch("/api/skills/v2/practice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit_exercise",
          candidateId,
          skillSlug: skillPackage.skill.slug,
          exerciseId: activeExercise.id,
          code: codeDraft,
        }),
      });
      const json = await res.json();
      setCodeFeedback(json);
      if (json.passed && onEvidenceUpdated) {
        onEvidenceUpdated();
      }
    } catch {
      setCodeFeedback({
        passed: false,
        score: 0,
        verdict: "Network error submitting exercise.",
      });
    } finally {
      setSubmittingCode(false);
    }
  };

  const handleSubmitMcq = async (ex: InteractiveExerciseSpec) => {
    const selectedIndex = selectedMcqOpts[ex.id];
    if (typeof selectedIndex !== "number") return;
    if (!candidateId) {
      setMcqFeedback((prev) => ({
        ...prev,
        [ex.id]: { isCorrect: false, explanation: "Sign in to grade and save quiz evidence." },
      }));
      return;
    }
    const res = await fetch("/api/skills/v2/practice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "submit_mcq",
        candidateId,
        skillSlug: skillPackage.skill.slug,
        exerciseId: ex.id,
        selectedIndex,
      }),
    });
    const json = await res.json();
    setMcqFeedback((prev) => ({
      ...prev,
      [ex.id]: {
        isCorrect: Boolean(json.isCorrect),
        explanation: lang === "hinglish" ? json.explanationHinglish : json.explanationEn,
      },
    }));
    if (json.isCorrect && onEvidenceUpdated) {
      onEvidenceUpdated();
    }
  };

  const handleSubmitProject = async () => {
    if (!activeProject || !candidateId) return;
    const res = await fetch("/api/skills/v2/practice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "submit_project",
        candidateId,
        skillSlug: skillPackage.skill.slug,
        projectId: activeProject.id,
        code: projectCode,
      }),
    });
    const json = await res.json();
    setProjectFeedback(json);
    if (json.passed && onEvidenceUpdated) {
      onEvidenceUpdated();
    }
  };

  return (
    <div className="space-y-5">
      {/* Lesson Selector + Language Toggle */}
      <div className="bg-white border border-[#E4E1DA] rounded-2xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {skillPackage.lessons.map((l, idx) => (
            <button
              key={l.id}
              type="button"
              onClick={() => handleSelectLesson(idx)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                idx === activeLessonIdx
                  ? "bg-[#162A43] text-white border-[#162A43]"
                  : "bg-[#FAF9F6] text-[#475569] border-[#E4E1DA] hover:border-[#356AE6]"
              }`}
            >
              Lesson {l.order}: {l.moduleTitle}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setLang((prev) => (prev === "en" ? "hinglish" : "en"))}
          className="px-3 py-1.5 rounded-lg bg-[#F5F3FF] border border-[#DDD6FE] text-[#6D28D9] text-xs font-bold inline-flex items-center gap-1.5"
        >
          <Languages className="w-3.5 h-3.5" />
          Language: {lang === "en" ? "English" : "Hinglish"}
        </button>
      </div>

      {/* Workspace Mode Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: "concept", label: "1. Lesson & Examples", icon: BookOpen },
            { id: "notes", label: "2. Revision Notes", icon: FileText },
            {
              id: "lab",
              label:
                skillPackage.skill.practiceMode === "frontend_live_preview"
                  ? "3. Live React Preview"
                  : "3. Coding & Debug Lab",
              icon: Code2,
            },
            { id: "quiz", label: "4. Practice Checks", icon: HelpCircle },
            { id: "assessments", label: "5. Diagnostic & Assessments", icon: ClipboardCheck },
            { id: "project", label: `6. Projects (${skillPackage.projects.length})`, icon: FolderGit2 },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-4 py-2 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 ${
                active
                  ? "bg-[#356AE6] text-white border-[#356AE6] shadow-sm"
                  : "bg-white text-[#475569] border-[#E4E1DA] hover:border-[#356AE6]"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: CONCEPTUAL LEARNING */}
      {activeTab === "concept" && (
        <div className="bg-white border border-[#E4E1DA] rounded-2xl p-6 shadow-sm space-y-5">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#7C3AED]">
              {lesson.moduleTitle} · {lesson.estimatedMinutes} mins
            </div>
            <h2 className="text-xl font-extrabold text-[#162A43] mt-1">{lesson.title}</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs leading-relaxed">
            <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA]">
              <div className="font-extrabold text-[#162A43] mb-1">What is it &amp; Why it matters</div>
              <p className="text-[#334155]">{block.whatIsIt}</p>
              <p className="text-[#475569] mt-2">{block.whyItMatters}</p>
            </div>
            <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA]">
              <div className="font-extrabold text-[#162A43] mb-1">How It Works Internally</div>
              <p className="text-[#334155]">{block.howItWorksInternally}</p>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#EFF4FE]/50 border border-[#D2E0FB] text-xs leading-relaxed text-[#1E293B]">
            <div className="font-extrabold text-[#162A43] mb-1">Instructor Deep Explanation</div>
            <p>{block.detailedExplanation}</p>
          </div>

          {block.visualDiagramAscii && (
            <pre className="p-4 rounded-xl bg-[#162A43] text-[#E2E8F0] text-xs font-mono overflow-x-auto">
              {block.visualDiagramAscii}
            </pre>
          )}

          {block.dryRunTrace && block.dryRunTrace.length > 0 && (
            <div className="border border-[#E4E1DA] rounded-xl overflow-hidden text-xs">
              <div className="px-4 py-2 bg-[#FAF9F6] border-b border-[#E4E1DA] font-extrabold text-[#162A43]">
                Deterministic State Trace (Dry Run)
              </div>
              <div className="divide-y divide-[#F0EDE6]">
                {block.dryRunTrace.map((st) => (
                  <div key={st.step} className="px-4 py-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[#334155]">Step {st.step}: {st.lineSummary}</span>
                    <span className="font-mono text-[11px] text-[#356AE6]">{JSON.stringify(st.variables)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {block.stepByStepExamples.map((ex, i) => (
            <div key={i} className="border border-[#E4E1DA] rounded-xl overflow-hidden">
              <div className="px-4 py-2 bg-[#FAF9F6] border-b border-[#E4E1DA] text-xs font-bold">
                Example: {ex.title}
              </div>
              <pre className="p-4 bg-[#0F172A] text-slate-100 text-xs font-mono overflow-x-auto">
                {ex.code}
              </pre>
              <div className="p-3.5 text-xs text-[#475569] bg-white space-y-1">
                <div><strong>Walkthrough:</strong> {ex.walkthrough}</div>
                <div><strong>Expected Output:</strong> <code>{ex.expectedOutput}</code></div>
              </div>
            </div>
          ))}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200">
              <div className="font-extrabold text-amber-900 mb-2">Common Mistakes &amp; Fixes</div>
              {block.commonMistakes.map((m, idx) => (
                <div key={idx} className="mb-2 last:mb-0">
                  <div className="font-semibold text-amber-950">✗ {m.mistake}</div>
                  <div className="text-emerald-800">✓ {m.fix}</div>
                </div>
              ))}
            </div>
            <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA]">
              <div className="font-extrabold text-[#162A43] mb-2">Interview &amp; Production Context</div>
              <p className="text-[#475569] mb-2"><strong>Where used:</strong> {block.whereUsed}</p>
              <ul className="list-disc pl-4 space-y-1 text-[#334155]">
                {block.interviewRelevance.map((ir, idx) => (
                  <li key={idx}>{ir}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: STRUCTURED REVISION NOTES */}
      {activeTab === "notes" && (
        <div className="bg-white border border-[#E4E1DA] rounded-2xl p-6 shadow-sm space-y-5 text-xs">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#7C3AED]">
              Revision Notes · {lesson.title}
            </div>
            <h3 className="text-lg font-extrabold text-[#162A43] mt-1">Structured Key Rules, Syntax &amp; Exam Cheat Sheet</h3>
          </div>

          {block.revisionNotes ? (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA] space-y-2">
                  <div className="font-extrabold text-[#162A43]">Key Definitions</div>
                  {block.revisionNotes.keyDefinitions.map((kd, i) => (
                    <div key={i}>
                      <strong className="text-[#162A43]">{kd.term}:</strong>{" "}
                      <span className="text-[#475569]">{kd.definition}</span>
                    </div>
                  ))}
                </div>
                <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA] space-y-2">
                  <div className="font-extrabold text-[#162A43]">Syntax Reference</div>
                  <ul className="space-y-1.5 font-mono text-[11px] text-[#1E293B]">
                    {block.revisionNotes.syntaxReference.map((s, i) => (
                      <li key={i}>• {s}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {block.revisionNotes.comparisonRows && block.revisionNotes.comparisonRows.length > 0 && (
                <div className="border border-[#E4E1DA] rounded-xl overflow-hidden">
                  <div className="px-4 py-2 bg-[#FAF9F6] border-b border-[#E4E1DA] font-extrabold">Comparison Matrix</div>
                  <div className="divide-y divide-[#F0EDE6]">
                    {block.revisionNotes.comparisonRows.map((row, idx) => (
                      <div key={idx} className="grid grid-cols-1 md:grid-cols-3 gap-2 p-3">
                        <div className="font-bold text-[#162A43]">{row.aspect}</div>
                        <div><strong>{row.leftLabel}:</strong> {row.leftValue}</div>
                        <div><strong>{row.rightLabel}:</strong> {row.rightValue}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="p-4 rounded-xl bg-[#F5F3FF] border border-[#DDD6FE] space-y-1.5">
                <div className="font-extrabold text-[#6D28D9]">Interview Revision Bullets</div>
                <ul className="list-disc pl-4 space-y-1 text-[#334155]">
                  {block.revisionNotes.interviewBullets.map((b, i) => (
                    <li key={i}>{b}</li>
                  ))}
                </ul>
              </div>
            </>
          ) : (
            <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA] space-y-2">
              <div className="font-extrabold text-[#162A43]">Key Syntax &amp; Takeaways</div>
              <ul className="list-disc pl-4 space-y-1 text-[#334155]">
                {block.syntaxAndTerminology.map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: INTERACTIVE PRACTICE & LIVE LAB */}
      {activeTab === "lab" && activeExercise && (
        <div className="bg-white border border-[#E4E1DA] rounded-2xl p-6 shadow-sm space-y-4">
          {codingExercises.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {codingExercises.map((ex, i) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => handleSelectExercise(ex)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold border ${
                    ex.id === activeExercise.id
                      ? "bg-[#EFF4FE] text-[#356AE6] border-[#356AE6]"
                      : "bg-[#FAF9F6] text-[#475569] border-[#E4E1DA]"
                  }`}
                >
                  Exercise {i + 1} ({ex.difficulty})
                </button>
              ))}
            </div>
          )}

          <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA] text-xs text-[#162A43] space-y-2">
            <div>
              <div className="font-extrabold mb-1">Task Prompt</div>
              <p>{lang === "hinglish" ? activeExercise.promptHinglish : activeExercise.promptEn}</p>
            </div>
            {skillPackage.skill.practiceMode === "sql_lab" && (
              <div className="pt-2 border-t border-[#E4E1DA] text-[11px] font-mono text-[#475569]">
                <strong>Schema (`ecommerce_analytics`):</strong>{" "}
                <code>users(user_id, full_name, email, signup_date, acquisition_channel, country)</code> ·{" "}
                <code>orders(order_id, user_id, order_date, amount_cents, status)</code>
              </div>
            )}
          </div>

          <textarea
            value={codeDraft}
            onChange={(e) => setCodeDraft(e.target.value)}
            rows={12}
            spellCheck={false}
            className="w-full p-4 rounded-xl border border-[#D8D3C8] bg-[#0F172A] text-slate-100 font-mono text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#356AE6]"
          />

          {activeExercise.language === "jsx" && (
            <ReactLivePreviewSandbox code={codeDraft} />
          )}

          <div className="flex items-center justify-between flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void handleRunExercise()}
              disabled={submittingCode}
              className="px-5 py-2.5 rounded-xl bg-[#356AE6] text-white text-xs font-bold inline-flex items-center gap-2 hover:bg-[#2558D4] disabled:opacity-60"
            >
              <Play className="w-3.5 h-3.5" />
              {submittingCode ? "Verifying on Server..." : "Run & Verify Against Server Tests"}
            </button>
            <span className="text-[11px] text-[#64748B]">
              Hidden edge-case assertions execute strictly on the server.
            </span>
          </div>

          {codeFeedback && (
            <div
              className={`p-4 rounded-xl border text-xs space-y-2 ${
                codeFeedback.passed
                  ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                  : "bg-amber-50 border-amber-200 text-amber-900"
              }`}
            >
              <div className="font-extrabold flex items-center gap-1.5">
                {codeFeedback.passed ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                {codeFeedback.verdict} (Score: {codeFeedback.score}/100)
              </div>
              {codeFeedback.results && codeFeedback.results.length > 0 && (
                <div className="space-y-1 font-mono text-[11px]">
                  {codeFeedback.results.map((r) => (
                    <div key={r.id}>
                      {r.passed ? "✓" : "✗"} {r.id}: expected {JSON.stringify(r.expected)} | actual {JSON.stringify(r.actual ?? r.error)}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: CODE COMPREHENSION & QUIZ */}
      {activeTab === "quiz" && (
        <div className="space-y-4">
          {mcqExercises.map((ex, idx) => {
            const fb = mcqFeedback[ex.id];
            return (
              <div key={ex.id} className="bg-white border border-[#E4E1DA] rounded-2xl p-5 shadow-sm space-y-3">
                <div className="text-xs font-extrabold text-[#162A43]">
                  Q{idx + 1}. {lang === "hinglish" ? ex.promptHinglish : ex.promptEn}
                </div>
                <div className="space-y-2">
                  {(ex.options || []).map((opt, optIdx) => {
                    const checked = selectedMcqOpts[ex.id] === optIdx;
                    return (
                      <label
                        key={optIdx}
                        className={`flex items-start gap-2.5 p-3 rounded-xl border text-xs cursor-pointer ${
                          checked ? "border-[#356AE6] bg-[#EFF4FE]/60" : "border-[#E4E1DA] bg-[#FAF9F6]"
                        }`}
                      >
                        <input
                          type="radio"
                          name={ex.id}
                          checked={checked}
                          onChange={() =>
                            setSelectedMcqOpts((prev) => ({ ...prev, [ex.id]: optIdx }))
                          }
                        />
                        <span>{opt}</span>
                      </label>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => void handleSubmitMcq(ex)}
                  className="px-4 py-2 rounded-lg bg-[#162A43] text-white text-xs font-bold"
                >
                  Check Answer
                </button>
                {fb && (
                  <div
                    className={`p-3 rounded-xl text-xs border ${
                      fb.isCorrect
                        ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                        : "bg-red-50 border-red-200 text-red-900"
                    }`}
                  >
                    <strong>{fb.isCorrect ? "✓ Correct!" : "✗ Not quite:"}</strong> {fb.explanation}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 5: DIAGNOSTIC, CHECKPOINTS, MODULE & FINAL ASSESSMENTS */}
      {activeTab === "assessments" && (
        <SkillAssessmentPanel
          skillSlug={skillPackage.skill.slug}
          candidateId={candidateId}
          lang={lang}
          assessments={[
            ...(skillPackage.diagnosticAssessment ? [skillPackage.diagnosticAssessment] : []),
            ...(skillPackage.assessments || []),
          ]}
          passedAssessmentIds={passedAssessmentIds}
          exemptedModuleIds={exemptedModuleIds}
          onJumpToLessonSlug={(targetSlug) => {
            const foundIdx = skillPackage.lessons.findIndex((l) => l.slug === targetSlug);
            if (foundIdx >= 0) {
              handleSelectLesson(foundIdx);
              setActiveTab("concept");
            }
          }}
          onAssessmentCompleted={() => {
            if (onEvidenceUpdated) onEvidenceUpdated();
            if (candidateId) {
              fetch(`/api/skills/v2/practice?candidateId=${encodeURIComponent(candidateId)}&skillSlug=${encodeURIComponent(skillPackage.skill.slug)}`)
                .then((r) => (r.ok ? r.json() : null))
                .then((json) => {
                  if (json?.unlockedState) {
                    setPassedAssessmentIds(json.unlockedState.passedAssessmentIds || []);
                    setExemptedModuleIds(json.unlockedState.exemptedModuleIds || []);
                  }
                })
                .catch(() => {});
            }
          }}
        />
      )}

      {/* TAB 6: APPLIED PROJECT & RUBRIC */}
      {activeTab === "project" && activeProject && (
        <div className="bg-white border border-[#E4E1DA] rounded-2xl p-6 shadow-sm space-y-4">
          {skillPackage.projects.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {skillPackage.projects.map((p, idx) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setActiveProjectIdx(idx);
                    setProjectCode(p.starterTemplate || "");
                    setProjectFeedback(null);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border capitalize ${
                    idx === activeProjectIdx
                      ? "bg-[#7C3AED] text-white border-[#7C3AED]"
                      : "bg-[#FAF9F6] text-[#475569] border-[#E4E1DA]"
                  }`}
                >
                  {p.difficulty}: {p.title.split(":")[0]}
                </button>
              ))}
            </div>
          )}
          <div>
            <div className="text-[11px] font-bold uppercase text-[#7C3AED]">
              Tier 7 Verified Project Milestone
            </div>
            <h3 className="text-lg font-extrabold text-[#162A43] mt-0.5">{activeProject.title}</h3>
            <p className="text-xs text-[#475569] mt-1">{activeProject.problemStatement}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA]">
              <div className="font-extrabold mb-2">Acceptance Criteria</div>
              <ul className="list-disc pl-4 space-y-1 text-[#334155]">
                {activeProject.acceptanceCriteria.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </div>
            <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA]">
              <div className="font-extrabold mb-2">Grading Rubric</div>
              <ul className="space-y-1.5 text-[#334155]">
                {activeProject.rubric.map((r) => (
                  <li key={r.id}>
                    <strong>{r.criterion} ({r.maxPoints} pts):</strong> {r.evidenceRequirement}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <textarea
            value={projectCode}
            onChange={(e) => setProjectCode(e.target.value)}
            rows={14}
            spellCheck={false}
            className="w-full p-4 rounded-xl border border-[#D8D3C8] bg-[#0F172A] text-slate-100 font-mono text-xs"
          />

          {skillPackage.skill.slug === "react" && <ReactLivePreviewSandbox code={projectCode} />}

          <button
            type="button"
            onClick={() => void handleSubmitProject()}
            className="px-5 py-2.5 rounded-xl bg-[#7C3AED] text-white text-xs font-bold hover:bg-[#6D28D9]"
          >
            Submit Project for Automated Rubric Verification
          </button>

          {projectFeedback && (
            <div
              className={`p-4 rounded-xl border text-xs ${
                projectFeedback.passed
                  ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                  : "bg-amber-50 border-amber-200 text-amber-900"
              }`}
            >
              <strong>{projectFeedback.passed ? "✓ Project Verified (Tier 7 Recorded):" : "Needs Revision:"}</strong>{" "}
              {projectFeedback.verdict} (Score: {projectFeedback.score}/100)
            </div>
          )}
        </div>
      )}
    </div>
  );
}

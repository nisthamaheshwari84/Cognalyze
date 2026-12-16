"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Code2,
  Copy,
  Cpu,
  HelpCircle,
  Lightbulb,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  Sparkles,
  Terminal,
  X,
} from "lucide-react";
import {
  InteractiveExerciseSpec,
  LessonLanguage,
  QuizQuestionSpec,
  SkillAssessmentSpec,
  SkillDefinition,
  SkillLessonPackage,
} from "@/lib/skills/v2/types";
import {
  CodeFeedbackSnapshot,
  PlaygroundOutputSnapshot,
  PracticeDrawerTab,
  WorkspaceStateMode,
} from "@/lib/skills/v2/workspace-persistence";
import HtmlCssJsLiveSandbox from "./HtmlCssJsLiveSandbox";
import ReactLivePreviewSandbox from "./ReactLivePreviewSandbox";
import SqlSchemaSandbox from "./SqlSchemaSandbox";
import SkillAssessmentPanel from "./SkillAssessmentPanel";
import DomainPracticeAdapter from "./DomainPracticeAdapters";
import ErrorDiagnosticCard from "./ErrorDiagnosticCard";
import TopicQuestionBankPanel from "./TopicQuestionBankPanel";
import { SkillVisualBundle } from "@/lib/skills/v2/visual-types";
import { TopicQuestionClientItem } from "@/lib/skills/v2/question-bank-types";

interface Props {
  workspaceState: WorkspaceStateMode;
  drawerTab: PracticeDrawerTab;
  onChangeDrawerTab: (tab: PracticeDrawerTab) => void;
  onCloseDrawer: () => void;
  onToggleExpand: () => void;
  drawerWidthPct: number;
  onStartResize?: () => void;
  editorHeightPx?: number;
  onChangeEditorHeightPx?: (px: number) => void;
  skill: SkillDefinition;
  lesson: SkillLessonPackage;
  lang: LessonLanguage;
  candidateId: string;
  isHtmlSandbox: boolean;
  isSqlSandbox: boolean;
  codingExercises: InteractiveExerciseSpec[];
  activeExercise?: InteractiveExerciseSpec;
  selectedExId: string;
  onSelectExercise: (ex: InteractiveExerciseSpec) => void;
  verifiedExerciseIds: Set<string>;
  codeDraft: string;
  onChangeCodeDraft: (v: string) => void;
  cssDraft: string;
  onChangeCssDraft: (v: string) => void;
  jsDraft: string;
  onChangeJsDraft: (v: string) => void;
  customInput: string;
  onChangeCustomInput: (v: string) => void;
  onResetEditor: () => void;
  onRunPlayground: () => Promise<void>;
  onRunServerTests: () => Promise<void>;
  runningPlayground: boolean;
  submittingCode: boolean;
  playgroundOutput: PlaygroundOutputSnapshot | null;
  codeFeedback: CodeFeedbackSnapshot | null;
  allMcqs: InteractiveExerciseSpec[];
  quickMcq?: InteractiveExerciseSpec;
  quickQuizIdx: number;
  selectedQuickOpt: number | null;
  quickQuizFeedback: { isCorrect: boolean; explanation: string } | null;
  onSelectQuickOpt: (idx: number) => void;
  onCheckQuickQuiz: () => Promise<void>;
  onSkipQuickQuiz: () => void;
  assessments: SkillAssessmentSpec[];
  passedAssessmentIds: string[];
  exemptedModuleIds: string[];
  onJumpToLessonSlug: (slug: string) => void;
  onAssessmentCompleted: () => void;
  hintRevealLevel: number;
  onChangeHintRevealLevel: (lvl: number) => void;
  onOpenAiTutor?: () => void;
  visualBundle?: SkillVisualBundle;
  activeQbQuestion?: TopicQuestionClientItem | null;
  onSelectQbQuestion?: (q: TopicQuestionClientItem | null) => void;
  onCancelExecution?: () => void;
  onEvidenceUpdated?: () => void;
}

const TOOL_TABS: Array<{ id: PracticeDrawerTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: "sandbox", label: "Sandbox", icon: Code2 },
  { id: "quick_practice", label: "Practice", icon: Play },
  { id: "quiz", label: "Quiz", icon: HelpCircle },
  { id: "hints", label: "Hints & Tutor", icon: Lightbulb },
  { id: "results", label: "Output & Results", icon: Terminal },
];

export default function PracticeDrawer({
  workspaceState,
  drawerTab,
  onChangeDrawerTab,
  onCloseDrawer,
  onToggleExpand,
  drawerWidthPct,
  onStartResize,
  editorHeightPx = 240,
  onChangeEditorHeightPx,
  skill,
  lesson,
  lang,
  candidateId,
  isHtmlSandbox,
  isSqlSandbox,
  codingExercises,
  activeExercise,
  onSelectExercise,
  verifiedExerciseIds,
  codeDraft,
  onChangeCodeDraft,
  cssDraft,
  onChangeCssDraft,
  jsDraft,
  onChangeJsDraft,
  customInput,
  onChangeCustomInput,
  onResetEditor,
  onRunPlayground,
  onRunServerTests,
  runningPlayground,
  submittingCode,
  playgroundOutput,
  codeFeedback,
  allMcqs,
  quickMcq,
  quickQuizIdx,
  selectedQuickOpt,
  quickQuizFeedback,
  onSelectQuickOpt,
  onCheckQuickQuiz,
  onSkipQuickQuiz,
  assessments,
  passedAssessmentIds,
  exemptedModuleIds,
  onJumpToLessonSlug,
  onAssessmentCompleted,
  hintRevealLevel,
  onChangeHintRevealLevel,
  onOpenAiTutor,
  visualBundle,
  activeQbQuestion,
  onSelectQbQuestion,
  onCancelExecution,
  onEvidenceUpdated,
}: Props) {
  const [traceStepIdx, setTraceStepIdx] = useState(0);
  const [copiedCode, setCopiedCode] = useState(false);
  const [showCustomStdin, setShowCustomStdin] = useState(false);
  const [quizViewMode, setQuizViewMode] = useState<"quick" | "checkpoint">(
    assessments.length > 0 && !quickMcq ? "checkpoint" : "quick"
  );
  const [localEditorHeightPx, setLocalEditorHeightPx] = useState<number>(editorHeightPx);
  const effectiveEditorHeightPx = onChangeEditorHeightPx ? editorHeightPx : localEditorHeightPx;
  const setEditorHeight = (px: number) => {
    const clamped = Math.min(680, Math.max(110, Math.round(px)));
    setLocalEditorHeightPx(clamped);
    if (onChangeEditorHeightPx) onChangeEditorHeightPx(clamped);
  };
  const draggingVerticalRef = useRef<{ active: boolean; startY: number; startH: number }>({
    active: false,
    startY: 0,
    startH: effectiveEditorHeightPx,
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onMove = (e: MouseEvent) => {
      if (!draggingVerticalRef.current.active) return;
      const deltaY = e.clientY - draggingVerticalRef.current.startY;
      setEditorHeight(draggingVerticalRef.current.startH + deltaY);
    };
    const onUp = () => {
      draggingVerticalRef.current.active = false;
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onChangeEditorHeightPx]);

  // Lazy mount invariant: State A ('learning_only') never initializes heavy sandboxes
  if (workspaceState === "learning_only") {
    return null;
  }

  const isExpanded = workspaceState === "expanded_practice";
  const block = lang === "hinglish" ? lesson.hinglish : lesson.en;
  const lineCount = Math.max(8, (codeDraft || "").split("\n").length);
  const effectiveLang = activeExercise?.language || (skill.slug === "python" ? "python" : skill.slug === "sql" ? "sql" : "javascript");

  const hasResultIssue =
    (codeFeedback && !codeFeedback.passed) ||
    Boolean(playgroundOutput?.stderr);
  const hasAnyOutput = Boolean(playgroundOutput || codeFeedback);
  const activeDiagnostic =
    (!codeFeedback?.passed ? codeFeedback?.diagnostic : null) ||
    playgroundOutput?.diagnostic ||
    null;
  const activeSubmissionId = codeFeedback?.submissionId || playgroundOutput?.submissionId;
  const activeCorrelationId = codeFeedback?.correlationId || playgroundOutput?.correlationId;
  const errorLineSet = new Set<number>(
    activeDiagnostic?.inlineMarkers.map((m) => m.line) || []
  );

  const progressiveHints = [
    {
      level: 1,
      title: "Hint 1 — Conceptual Direction",
      body: block.mentalModel || block.whatIsIt,
    },
    {
      level: 2,
      title: "Hint 2 — Execution Mechanics & Pitfalls",
      body:
        block.commonMistakes[0]
          ? `${block.howItWorksInternally.slice(0, 220)} Avoid: ${block.commonMistakes[0].mistake} -> ${block.commonMistakes[0].fix}`
          : block.howItWorksInternally,
    },
    {
      level: 3,
      title: "Hint 3 — Worked Solution Pattern",
      body: block.stepByStepExamples[0]
        ? `${block.stepByStepExamples[0].title}: ${block.stepByStepExamples[0].walkthrough}`
        : block.detailedExplanation,
      code: block.stepByStepExamples[0]?.code,
    },
  ];

  return (
    <>
      {/* Desktop Resizable Left Boundary Handle (State B only) */}
      {!isExpanded && onStartResize && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize practice drawer width"
          onMouseDown={onStartResize}
          className="hidden lg:flex w-1.5 self-stretch cursor-col-resize items-center justify-center group shrink-0"
          title="Drag left edge to resize Practice Drawer"
        >
          <div className="w-0.5 h-20 rounded-full bg-[#DDD6FE] group-hover:bg-[#7C3AED] transition-colors" />
        </div>
      )}

      <aside
        aria-label="Contextual Practice Drawer"
        data-drawer-state={workspaceState}
        data-split-pct={drawerWidthPct}
        className={
          isExpanded
            ? "fixed inset-2 sm:inset-4 z-50 bg-white border border-[#DDD6FE] rounded-2xl shadow-2xl flex flex-col overflow-hidden"
            : "fixed inset-0 z-40 lg:static lg:z-auto w-full lg:shrink-0 bg-white border border-[#E4E1DA] lg:rounded-2xl shadow-xl lg:shadow-sm flex flex-col overflow-hidden"
        }
      >
        {!isExpanded && (
          <style>{`@media (min-width: 1024px) { [data-split-pct="${drawerWidthPct}"] { width: ${drawerWidthPct}% !important; } }`}</style>
        )}

        {/* Drawer Header */}
        <div className="px-4 py-3 bg-[#FAF9F6] border-b border-[#E4E1DA] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#6D28D9]">
              <span>{skill.title}</span>
              <span>&rsaquo;</span>
              <span className="truncate max-w-[180px] text-[#475569]">{lesson.title}</span>
            </div>
            <div className="text-xs font-extrabold text-[#162A43] flex items-center gap-1.5 mt-0.5">
              <span>Practice Workspace</span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F5F3FF] text-[#6D28D9] border border-[#DDD6FE]">
                {(skill.practiceMode || "code_runner").replace(/_/g, " ")}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isExpanded ? (
              <button
                type="button"
                onClick={onToggleExpand}
                className="px-2.5 py-1.5 rounded-lg bg-[#7C3AED] text-white text-[11px] font-bold inline-flex items-center gap-1 hover:bg-[#6D28D9]"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Return to Learning
              </button>
            ) : (
              <button
                type="button"
                onClick={onToggleExpand}
                title="Expand to full Practice workspace (State C)"
                className="px-2 py-1.5 rounded-lg border border-[#E4E1DA] bg-white text-[11px] font-bold text-[#162A43] hover:border-[#7C3AED] inline-flex items-center gap-1"
              >
                <Maximize2 className="w-3.5 h-3.5 text-[#7C3AED]" /> Expand
              </button>
            )}

            <button
              type="button"
              onClick={onCloseDrawer}
              title="Close Practice Drawer (Return to Learning-Only State A)"
              aria-label="Close Practice Drawer"
              className="p-1.5 rounded-lg border border-[#E4E1DA] bg-white text-[#475569] hover:border-[#7C3AED] hover:text-[#162A43]"
            >
              {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Context-Aware Tool Tabs */}
        <div className="px-3 py-2 bg-[#F6F5F1] border-b border-[#E4E1DA] flex items-center gap-1 overflow-x-auto whitespace-nowrap shrink-0">
          {TOOL_TABS.map((t) => {
            const Icon = t.icon;
            const active = drawerTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onChangeDrawerTab(t.id)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 shrink-0 transition-colors ${
                  active
                    ? "bg-[#7C3AED] text-white shadow-xs"
                    : "text-[#526074] hover:text-[#162A43] hover:bg-white/70"
                }`}
              >
                <Icon className="w-3 h-3" />
                {t.label}
                {t.id === "results" && hasAnyOutput && (
                  <span
                    className={`w-2 h-2 rounded-full ${
                      hasResultIssue ? "bg-amber-400" : "bg-emerald-400"
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Independently Scrollable Drawer Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* ── TOOL TAB 1: SANDBOX / CODE EDITOR ── */}
          {drawerTab === "sandbox" && (
            <div className="space-y-3">
              {isHtmlSandbox ? (
                <div className="space-y-3">
                  <HtmlCssJsLiveSandbox
                    html={codeDraft}
                    css={cssDraft}
                    js={jsDraft}
                    onChangeHtml={onChangeCodeDraft}
                    onChangeCss={onChangeCssDraft}
                    onChangeJs={onChangeJsDraft}
                    onReset={onResetEditor}
                    editorMode={isExpanded ? "wide" : "split"}
                    onChangeEditorMode={() => onToggleExpand()}
                  />
                  {activeExercise && (
                    <div className="bg-[#FAF9F6] border border-[#E4E1DA] rounded-xl p-3 space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-[#162A43]">
                          Lab Check · {activeExercise.difficulty}
                        </span>
                        <button
                          type="button"
                          onClick={() => void onRunServerTests()}
                          disabled={submittingCode || !candidateId}
                          className="px-3 py-1.5 rounded-lg bg-[#7C3AED] text-white font-bold hover:bg-[#6D28D9] disabled:opacity-50"
                        >
                          {submittingCode ? "Verifying..." : candidateId ? "Verify HTML Lab" : "Sign in to Verify"}
                        </button>
                      </div>
                      <p className="text-[11px] text-[#526074]">
                        {lang === "hinglish" ? activeExercise.promptHinglish : activeExercise.promptEn}
                      </p>
                    </div>
                  )}
                </div>
              ) : isSqlSandbox ? (
                <SqlSchemaSandbox
                  skillSlug={skill.slug}
                  candidateId={candidateId}
                  query={codeDraft}
                  onChangeQuery={onChangeCodeDraft}
                  onReset={onResetEditor}
                  onVerifySolution={
                    activeExercise && candidateId ? () => void onRunServerTests() : undefined
                  }
                  submittingVerify={submittingCode}
                  editorMode={isExpanded ? "wide" : "split"}
                  onChangeEditorMode={() => onToggleExpand()}
                />
              ) : (
                <div className="space-y-3">
                  <DomainPracticeAdapter
                    skill={skill}
                    codeDraft={codeDraft}
                    onChangeCode={onChangeCodeDraft}
                    lessonTitle={lesson.title}
                  />

                  <div className="bg-white border border-[#E4E1DA] rounded-2xl overflow-hidden shadow-xs">
                    <div className="px-3 py-2 bg-[#FAF9F6] border-b border-[#E4E1DA] flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-extrabold text-[#162A43]">
                          &lt;/&gt; Editor ({effectiveLang})
                        </span>
                        {(playgroundOutput?.runtimeSpec || codeFeedback?.runtimeSpec) && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-white border border-[#E4E1DA] text-[#64748B]">
                            {(playgroundOutput?.runtimeSpec || codeFeedback?.runtimeSpec)!.version}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditorHeight(Math.max(110, effectiveEditorHeightPx - 90))}
                          disabled={effectiveEditorHeightPx <= 115}
                          title="Shorten code runner height"
                          aria-label="Shorten code runner"
                          className="px-2 py-1 rounded-lg border border-[#E4E1DA] bg-white text-[11px] font-bold text-[#475569] hover:border-[#7C3AED] inline-flex items-center gap-0.5 disabled:opacity-40"
                        >
                          <ArrowUp className="w-3 h-3" /> Shorten
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditorHeight(Math.min(680, effectiveEditorHeightPx + 120))}
                          disabled={effectiveEditorHeightPx >= 675}
                          title="Expand code runner downward"
                          aria-label="Expand code runner below"
                          className="px-2 py-1 rounded-lg border border-[#E4E1DA] bg-white text-[11px] font-bold text-[#6D28D9] hover:border-[#7C3AED] inline-flex items-center gap-0.5 disabled:opacity-40"
                        >
                          <ArrowDown className="w-3 h-3" /> Taller
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(codeDraft);
                            setCopiedCode(true);
                            setTimeout(() => setCopiedCode(false), 1200);
                          }}
                          className="p-1.5 rounded-lg border border-[#E4E1DA] bg-white text-[#475569]"
                          title="Copy source code"
                        >
                          {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={onResetEditor}
                          className="px-2 py-1 rounded-lg border border-[#E4E1DA] bg-white text-[11px] font-bold text-[#475569] inline-flex items-center gap-1"
                        >
                          <RotateCcw className="w-3 h-3" /> Reset
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowCustomStdin((v) => !v)}
                          className={`px-2 py-1 rounded-lg border text-[11px] font-bold ${
                            showCustomStdin || customInput
                              ? "bg-[#F5F3FF] border-[#DDD6FE] text-[#6D28D9]"
                              : "bg-white border-[#E4E1DA] text-[#475569]"
                          }`}
                        >
                          Stdin
                        </button>
                        {(runningPlayground || submittingCode) && onCancelExecution && (
                          <button
                            type="button"
                            onClick={onCancelExecution}
                            className="px-2 py-1 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 text-[11px] font-bold"
                          >
                            Cancel
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void onRunPlayground()}
                          disabled={runningPlayground}
                          className="px-2.5 py-1 rounded-lg bg-[#356AE6] text-white text-[11px] font-bold inline-flex items-center gap-1 disabled:opacity-50"
                        >
                          <Play className="w-3 h-3" /> {runningPlayground ? "Running..." : "Run"}
                        </button>
                        {(activeExercise || activeQbQuestion) && (
                          <button
                            type="button"
                            onClick={() => void onRunServerTests()}
                            disabled={submittingCode || !candidateId}
                            className="px-2.5 py-1 rounded-lg bg-[#7C3AED] text-white text-[11px] font-bold disabled:opacity-50"
                          >
                            {submittingCode ? "Testing..." : candidateId ? "Verify Tests" : "Sign in"}
                          </button>
                        )}
                      </div>
                    </div>

                    {activeQbQuestion ? (
                      <div className="px-3 py-2 bg-[#F8F7FF] border-b border-[#DDD6FE] text-[11px] text-[#162A43] flex items-center justify-between gap-2">
                        <span>
                          <strong>Topic Challenge ({activeQbQuestion.questionType.replace(/_/g, " ")}):</strong>{" "}
                          {lang === "hinglish" ? activeQbQuestion.promptHinglish : activeQbQuestion.promptEn}
                        </span>
                        {onSelectQbQuestion && (
                          <button
                            type="button"
                            onClick={() => onSelectQbQuestion(null)}
                            className="text-[10px] font-bold text-[#6D28D9] underline shrink-0"
                          >
                            Default Ex
                          </button>
                        )}
                      </div>
                    ) : (
                      activeExercise && (
                        <div className="px-3 py-2 bg-[#FAF9F6]/60 border-b border-[#F0EDE6] text-[11px] text-[#334155]">
                          <strong>Challenge ({activeExercise.difficulty}):</strong>{" "}
                          {lang === "hinglish" ? activeExercise.promptHinglish : activeExercise.promptEn}
                        </div>
                      )
                    )}

                    {activeDiagnostic?.whereItHappened.line && (
                      <div className="px-3 py-1.5 bg-rose-950/95 border-b border-rose-800 text-rose-100 text-[11px] flex items-center justify-between gap-2 font-mono">
                        <span>
                          Line {activeDiagnostic.whereItHappened.line}
                          {activeDiagnostic.whereItHappened.column
                            ? `:${activeDiagnostic.whereItHappened.column}`
                            : ""}{" "}
                          — {activeDiagnostic.whatWentWrong}
                        </span>
                        <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-rose-800/80 text-rose-100">
                          {activeDiagnostic.errorCategory.replace(/_/g, " ")}
                        </span>
                      </div>
                    )}

                    {/* Line-Numbered Vertically Resizable Code Surface */}
                    <div
                      className="flex bg-[#0F172A] text-slate-100 font-mono text-xs overflow-y-auto"
                      style={{
                        height: `${isExpanded ? Math.max(340, effectiveEditorHeightPx) : effectiveEditorHeightPx}px`,
                      }}
                    >
                      <div
                        aria-hidden="true"
                        className="py-3 px-2 text-right select-none text-slate-500 border-r border-slate-800 text-[11px] leading-relaxed shrink-0"
                      >
                        {Array.from({ length: Math.max(10, lineCount) }, (_, i) => {
                          const ln = i + 1;
                          const hasErr = errorLineSet.has(ln);
                          return (
                            <div
                              key={i}
                              title={hasErr ? activeDiagnostic?.whatWentWrong : undefined}
                              className={
                                hasErr
                                  ? "px-1 -mx-1 rounded bg-rose-500/30 text-rose-200 font-bold"
                                  : undefined
                              }
                            >
                              {hasErr ? `● ${ln}` : ln}
                            </div>
                          );
                        })}
                      </div>
                      <textarea
                        aria-label="Practice Code Editor"
                        value={codeDraft}
                        onChange={(e) => onChangeCodeDraft(e.target.value)}
                        spellCheck={false}
                        className="flex-1 h-full p-3 bg-transparent text-slate-100 font-mono text-xs leading-relaxed focus:outline-none resize-none"
                      />
                    </div>

                    {/* Vertical Drag-to-Expand / Shorten Bottom Grip */}
                    <div
                      role="separator"
                      aria-orientation="horizontal"
                      aria-label="Drag vertically to expand or shorten code runner"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        draggingVerticalRef.current = {
                          active: true,
                          startY: e.clientY,
                          startH: effectiveEditorHeightPx,
                        };
                      }}
                      title="Drag down to expand or up to shorten code runner"
                      className="h-3.5 bg-[#1E293B] border-t border-slate-700 cursor-row-resize flex items-center justify-center group select-none"
                    >
                      <span className="w-10 h-1 rounded-full bg-slate-500 group-hover:bg-[#A78BFA] transition-colors" />
                    </div>

                    {/* Optional Custom Input (stdin) */}
                    {(showCustomStdin || customInput.length > 0) && (
                      <div className="p-2.5 border-t border-[#E4E1DA] bg-[#FAF9F6] space-y-1">
                        <label className="text-[10px] font-extrabold uppercase tracking-wider text-[#64748B]">
                          Custom Input (stdin)
                        </label>
                        <textarea
                          rows={2}
                          value={customInput}
                          onChange={(e) => onChangeCustomInput(e.target.value)}
                          placeholder="Enter sample input lines passed to standard input..."
                          className="w-full p-2 rounded-lg border border-[#E4E1DA] bg-white font-mono text-[11px] text-[#162A43]"
                        />
                      </div>
                    )}

                    {activeExercise?.language === "jsx" && (
                      <div className="p-2 border-t border-[#E4E1DA] bg-[#FAF9F6]">
                        <ReactLivePreviewSandbox code={codeDraft} />
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Compact Inline Execution Output Summary under Editor */}
              {hasAnyOutput && (
                <div
                  className={`p-3 rounded-xl border text-xs space-y-1.5 ${
                    playgroundOutput?.runtimeAvailable === false
                      ? "bg-amber-50 border-amber-200 text-amber-900"
                      : hasResultIssue
                      ? "bg-amber-50 border-amber-200 text-amber-900"
                      : "bg-emerald-50 border-emerald-200 text-emerald-900"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 font-extrabold">
                    <span className="inline-flex items-center gap-1.5">
                      {hasResultIssue ? <AlertTriangle className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                      {codeFeedback ? `${codeFeedback.verdict} (${codeFeedback.score}/100)` : playgroundOutput?.verdict}
                    </span>
                    <button
                      type="button"
                      onClick={() => onChangeDrawerTab("results")}
                      className="text-[11px] underline shrink-0"
                    >
                      Inspect Full Results →
                    </button>
                  </div>
                  {playgroundOutput?.stdout && (
                    <pre className="p-2 rounded bg-white border border-black/10 font-mono text-[11px] text-[#162A43] overflow-x-auto">
                      {playgroundOutput.stdout}
                    </pre>
                  )}
                  {playgroundOutput?.stderr && (
                    <pre className="p-2 rounded bg-white/80 border border-amber-300 font-mono text-[11px] text-amber-900 overflow-x-auto">
                      {playgroundOutput.stderr}
                    </pre>
                  )}
                  {activeDiagnostic && (
                    <ErrorDiagnosticCard
                      diagnostic={activeDiagnostic}
                      submissionId={activeSubmissionId}
                      correlationId={activeCorrelationId}
                    />
                  )}
                </div>
              )}
            </div>
          )}

          {/* ── TOOL TAB 2: TOPIC QUESTION BANK & QUICK PRACTICE ── */}
          {drawerTab === "quick_practice" && (
            <div className="space-y-4 text-xs">
              <TopicQuestionBankPanel
                candidateId={candidateId}
                skillSlug={skill.slug}
                topicSlug={lesson.slug}
                topicTitle={lesson.title}
                lang={lang}
                onEvidenceUpdated={onEvidenceUpdated}
                onLoadIntoCodeRunner={(q) => {
                  if (onSelectQbQuestion) onSelectQbQuestion(q);
                  if (q.starterCode) onChangeCodeDraft(q.starterCode);
                  onChangeDrawerTab("sandbox");
                }}
              />

              <div className="flex items-center justify-between pt-2 border-t border-[#E4E1DA]">
                <span className="font-extrabold text-[#162A43]">Guided Lab Exercises</span>
                <span className="text-[11px] font-bold text-[#6D28D9]">
                  {codingExercises.filter((ex) => verifiedExerciseIds.has(ex.id)).length}/{codingExercises.length} Verified
                </span>
              </div>

              {codingExercises.length > 0 ? (
                <div className="space-y-2.5">
                  {codingExercises.map((ex, i) => {
                    const done = verifiedExerciseIds.has(ex.id);
                    const isCurrent = ex.id === activeExercise?.id;
                    return (
                      <div
                        key={ex.id}
                        className={`p-3.5 rounded-xl border space-y-2 ${
                          isCurrent
                            ? "border-[#7C3AED] bg-[#F5F3FF]/50"
                            : "border-[#E4E1DA] bg-[#FAF9F6]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-extrabold text-[#162A43]">
                            {done ? "✓" : `Q${i + 1}.`} {ex.kind.replace(/_/g, " ")} · {ex.difficulty}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              onSelectExercise(ex);
                              onChangeDrawerTab("sandbox");
                            }}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                              done ? "bg-[#EAF4EE] text-[#2E7D5B]" : "bg-[#7C3AED] text-white"
                            }`}
                          >
                            {done ? "Solved · Reopen" : "Open in Sandbox →"}
                          </button>
                        </div>
                        <p className="text-[11px] text-[#334155]">
                          {lang === "hinglish" ? ex.promptHinglish : ex.promptEn}
                        </p>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA] text-[#64748B]">
                  Use the interactive Sandbox or Checkpoint Quiz to demonstrate practical competency for this topic.
                </p>
              )}
            </div>
          )}

          {/* ── TOOL TAB 3: TOPIC QUIZ & CHECKPOINT ASSESSMENT ── */}
          {drawerTab === "quiz" && (
            <div className="space-y-4 text-xs">
              <div className="flex items-center gap-1.5 bg-[#FAF9F6] p-1 rounded-xl border border-[#E4E1DA]">
                {quickMcq && (
                  <button
                    type="button"
                    onClick={() => setQuizViewMode("quick")}
                    className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold ${
                      quizViewMode === "quick" ? "bg-[#7C3AED] text-white" : "text-[#526074]"
                    }`}
                  >
                    Quick Check ({allMcqs.length})
                  </button>
                )}
                {assessments.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setQuizViewMode("checkpoint")}
                    className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold ${
                      quizViewMode === "checkpoint" ? "bg-[#7C3AED] text-white" : "text-[#526074]"
                    }`}
                  >
                    Checkpoint &amp; Module Quiz ({assessments.length})
                  </button>
                )}
              </div>

              {quizViewMode === "quick" && quickMcq && (
                <div className="p-4 rounded-2xl border border-[#E4E1DA] bg-white space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-[#162A43] inline-flex items-center gap-1.5">
                      <ClipboardCheck className="w-4 h-4 text-[#7C3AED]" /> Concept Check
                    </span>
                    <span className="text-[11px] font-bold text-[#64748B]">
                      Q{(quickQuizIdx % Math.max(1, allMcqs.length)) + 1} of {allMcqs.length}
                    </span>
                  </div>

                  <p className="font-bold text-[#162A43]">
                    {lang === "hinglish" ? quickMcq.promptHinglish : quickMcq.promptEn}
                  </p>

                  <div className="space-y-1.5">
                    {(quickMcq.options || []).map((opt, idx) => (
                      <label
                        key={idx}
                        className={`flex items-start gap-2 p-2.5 rounded-xl border cursor-pointer ${
                          selectedQuickOpt === idx
                            ? "border-[#7C3AED] bg-[#F5F3FF]"
                            : "border-[#E4E1DA] bg-[#FAF9F6]"
                        }`}
                      >
                        <input
                          type="radio"
                          name={`drawer-quick-${quickMcq.id}`}
                          checked={selectedQuickOpt === idx}
                          onChange={() => onSelectQuickOpt(idx)}
                        />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => void onCheckQuickQuiz()}
                      disabled={selectedQuickOpt === null || !candidateId}
                      className="col-span-2 py-2 rounded-xl bg-[#7C3AED] text-white font-bold hover:bg-[#6D28D9] disabled:opacity-50"
                    >
                      {candidateId ? "Submit Answer" : "Sign in to Verify"}
                    </button>
                    <button
                      type="button"
                      onClick={onSkipQuickQuiz}
                      className="py-2 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA] font-bold text-[#475569]"
                    >
                      Next Q →
                    </button>
                  </div>

                  {quickQuizFeedback && (
                    <div
                      className={`p-3 rounded-xl border text-[11px] ${
                        quickQuizFeedback.isCorrect
                          ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                          : "bg-amber-50 border-amber-200 text-amber-900"
                      }`}
                    >
                      <strong>{quickQuizFeedback.isCorrect ? "✓ Verified Correct:" : "Review:"}</strong>{" "}
                      {quickQuizFeedback.explanation}
                    </div>
                  )}
                </div>
              )}

              {(quizViewMode === "checkpoint" || !quickMcq) && (
                <SkillAssessmentPanel
                  skillSlug={skill.slug}
                  candidateId={candidateId}
                  lang={lang}
                  assessments={assessments}
                  passedAssessmentIds={passedAssessmentIds}
                  exemptedModuleIds={exemptedModuleIds}
                  onJumpToLessonSlug={(slug) => {
                    onJumpToLessonSlug(slug);
                  }}
                  onAssessmentCompleted={onAssessmentCompleted}
                />
              )}
            </div>
          )}

          {/* ── TOOL TAB 4: PROGRESSIVE HINTS & AI TUTOR ── */}
          {drawerTab === "hints" && (
            <div className="space-y-3 text-xs">
              <div className="p-3.5 rounded-xl bg-[#F8F7FF] border border-[#E9D5FF] space-y-1">
                <div className="font-extrabold text-[#162A43] flex items-center gap-1.5">
                  <Lightbulb className="w-4 h-4 text-[#7C3AED]" /> Progressive Hints ({lesson.title})
                </div>
                <p className="text-[11px] text-[#526074]">
                  Unlock hints step by step so you build problem-solving recall before inspecting the full worked approach.
                </p>
              </div>

              <div className="space-y-2.5">
                {progressiveHints.map((h) => {
                  const unlocked = hintRevealLevel >= h.level;
                  return (
                    <div key={h.level} className="p-3.5 rounded-xl border border-[#E4E1DA] bg-white space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-[#162A43]">{h.title}</span>
                        {!unlocked && (
                          <button
                            type="button"
                            onClick={() => onChangeHintRevealLevel(h.level)}
                            className="px-2.5 py-1 rounded-lg bg-[#F5F3FF] border border-[#DDD6FE] text-[#6D28D9] text-[11px] font-bold"
                          >
                            Reveal Hint {h.level}
                          </button>
                        )}
                      </div>
                      {unlocked ? (
                        <div className="space-y-2 text-[11px] text-[#334155]">
                          <p>{h.body}</p>
                          {h.code && (
                            <pre className="p-2.5 rounded-lg bg-[#0F172A] text-slate-100 font-mono overflow-x-auto">
                              {h.code}
                            </pre>
                          )}
                        </div>
                      ) : (
                        <p className="text-[11px] text-[#94A3B8] italic">
                          Hidden until requested — try solving with your own mental model first.
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              {onOpenAiTutor && (
                <button
                  type="button"
                  onClick={onOpenAiTutor}
                  className="w-full py-2.5 rounded-xl bg-[#7C3AED] text-white font-bold inline-flex items-center justify-center gap-1.5 hover:bg-[#6D28D9]"
                >
                  <Sparkles className="w-4 h-4" /> Ask {skill.title} Goal Assistant (Screen / Voice / Text)
                </button>
              )}
            </div>
          )}

          {/* ── TOOL TAB 5: OUTPUT & VERIFICATION RESULTS ── */}
          {drawerTab === "results" && (
            <div className="space-y-3 text-xs">
              {!hasAnyOutput ? (
                <div className="p-5 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA] text-center space-y-2">
                  <div className="font-extrabold text-[#162A43]">No Execution Results Yet</div>
                  <p className="text-[11px] text-[#64748B]">
                    Run your code or click Verify Tests in the Sandbox tab to inspect stdout, errors, and test-case assertions here.
                  </p>
                  <button
                    type="button"
                    onClick={() => onChangeDrawerTab("sandbox")}
                    className="px-3 py-1.5 rounded-lg bg-[#7C3AED] text-white text-[11px] font-bold"
                  >
                    Open Sandbox Editor →
                  </button>
                </div>
              ) : (
                <>
                  {playgroundOutput && (
                    <div className="p-3.5 rounded-xl border border-[#E4E1DA] bg-white space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-[#162A43]">
                          Runtime Output · {playgroundOutput.verdict}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {playgroundOutput.executionStatus && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FAF9F6] border border-[#E4E1DA] text-[#526074] uppercase">
                              {playgroundOutput.executionStatus.replace(/_/g, " ")}
                            </span>
                          )}
                          {typeof playgroundOutput.executionTimeMs === "number" && (
                            <span className="text-[10px] font-bold text-[#64748B]">
                              {playgroundOutput.executionTimeMs} ms
                            </span>
                          )}
                        </div>
                      </div>
                      {playgroundOutput.runtimeSpec && (
                        <div className="text-[11px] text-[#64748B]">
                          <strong>Runtime:</strong> {playgroundOutput.runtimeSpec.runtimeLabel} ({playgroundOutput.runtimeSpec.version})
                          {typeof playgroundOutput.exitCode === "number" ? ` · Exit Code: ${playgroundOutput.exitCode}` : ""}
                        </div>
                      )}
                      {customInput && (
                        <div className="text-[11px] text-[#64748B]">
                          <strong>stdin:</strong> <code>{customInput}</code>
                        </div>
                      )}
                      {playgroundOutput.stdout && (
                        <div>
                          <div className="text-[10px] font-bold uppercase text-[#64748B] mb-1">Stdout</div>
                          <pre className="p-2.5 rounded-lg bg-[#0F172A] text-emerald-300 font-mono text-[11px] overflow-x-auto">
                            {playgroundOutput.stdout}
                          </pre>
                        </div>
                      )}
                      {playgroundOutput.stderr && (
                        <div>
                          <div className="text-[10px] font-bold uppercase text-[#B7791F] mb-1">Stderr / Notice</div>
                          <pre className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 font-mono text-[11px] overflow-x-auto">
                            {playgroundOutput.stderr}
                          </pre>
                        </div>
                      )}
                    </div>
                  )}

                  {codeFeedback && (
                    <div
                      className={`p-3.5 rounded-xl border space-y-2 ${
                        codeFeedback.passed
                          ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                          : "bg-amber-50 border-amber-200 text-amber-900"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-extrabold flex items-center gap-1.5">
                          {codeFeedback.passed ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                          {codeFeedback.verdict} ({codeFeedback.score}/100)
                        </div>
                        {codeFeedback.executionStatus && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/80 border border-black/10 uppercase shrink-0">
                            {codeFeedback.executionStatus.replace(/_/g, " ")}
                          </span>
                        )}
                      </div>
                      {codeFeedback.results && codeFeedback.results.length > 0 && (
                        <div className="space-y-1 font-mono text-[11px]">
                          {codeFeedback.results.map((r) => (
                            <div
                              key={r.id}
                              className="p-2 rounded-lg bg-white border border-black/10 text-[#162A43]"
                            >
                              <div>
                                {r.passed ? "✓ PASS" : "✗ FAIL"} · <strong>{r.id}</strong>
                              </div>
                              <div>Expected: {JSON.stringify(r.expected)}</div>
                              <div>Actual: {JSON.stringify(r.actual ?? r.error)}</div>
                            </div>
                          ))}
                        </div>
                      )}
                      {!codeFeedback.passed && block.commonMistakes[0] && (
                        <div className="p-2.5 rounded-lg bg-white border border-amber-200 text-[11px] text-[#162A43]">
                          <strong>Suggested Check:</strong> {block.commonMistakes[0].mistake} →{" "}
                          {block.commonMistakes[0].fix}
                        </div>
                      )}
                    </div>
                  )}

                  {activeDiagnostic && (
                    <ErrorDiagnosticCard
                      diagnostic={activeDiagnostic}
                      submissionId={activeSubmissionId}
                      correlationId={activeCorrelationId}
                    />
                  )}
                </>
              )}

              {visualBundle && visualBundle.debuggerFrames.length > 0 && (
                <div className="p-3.5 rounded-xl border border-[#DDD6FE] bg-[#F8F7FF] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-[#162A43] inline-flex items-center gap-1.5">
                      <Cpu className="w-3.5 h-3.5 text-[#7C3AED]" /> Visual Execution Trace (Step{" "}
                      {Math.min(traceStepIdx, visualBundle.debuggerFrames.length - 1) + 1}/
                      {visualBundle.debuggerFrames.length})
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setTraceStepIdx((i) => Math.max(0, i - 1))}
                        disabled={traceStepIdx === 0}
                        className="px-2 py-0.5 rounded border border-[#DDD6FE] bg-white text-[10px] font-bold disabled:opacity-40"
                      >
                        Prev
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setTraceStepIdx((i) =>
                            Math.min(visualBundle.debuggerFrames.length - 1, i + 1)
                          )
                        }
                        disabled={traceStepIdx + 1 >= visualBundle.debuggerFrames.length}
                        className="px-2 py-0.5 rounded bg-[#7C3AED] text-white text-[10px] font-bold disabled:opacity-40"
                      >
                        Next Step
                      </button>
                    </div>
                  </div>
                  {(() => {
                    const f =
                      visualBundle.debuggerFrames[
                        Math.min(traceStepIdx, visualBundle.debuggerFrames.length - 1)
                      ];
                    return (
                      <div className="p-2.5 rounded-lg bg-white border border-[#DDD6FE] space-y-1 text-[11px]">
                        <div className="font-mono font-bold text-[#6D28D9]">
                          L{f.lineNumber}: {f.codeLine}
                        </div>
                        <div className="text-[#334155]">
                          {lang === "hinglish" ? f.explanationHinglish : f.explanationEn}
                        </div>
                        <div className="text-[10px] font-mono text-[#64748B]">
                          Stack: {f.stackFrame} · Vars: {JSON.stringify(f.variables)}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>
          )}
        </div>
      </aside>
    </>
  );
}

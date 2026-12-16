"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Bug,
  CheckCircle2,
  Code2,
  Flag,
  HelpCircle,
  Lightbulb,
  Play,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { LessonLanguage } from "@/lib/skills/v2/types";
import {
  QuestionAttemptTelemetryRecord,
  StructuredDiagnosticExplanation,
  TopicQuestionClientItem,
  TopicQuestionDifficulty,
  TopicQuestionType,
  TopicTelemetrySummary,
} from "@/lib/skills/v2/question-bank-types";
import ErrorDiagnosticCard from "./ErrorDiagnosticCard";

interface Props {
  candidateId: string;
  skillSlug: string;
  topicSlug: string;
  topicTitle: string;
  lang: LessonLanguage;
  onLoadIntoCodeRunner: (q: TopicQuestionClientItem) => void;
  onEvidenceUpdated?: () => void;
}

const QUESTION_TYPE_LABELS: Array<{ id: TopicQuestionType | "all"; label: string }> = [
  { id: "all", label: "All Types" },
  { id: "debugging", label: "Debugging" },
  { id: "code_writing", label: "Code Writing" },
  { id: "code_completion", label: "Code Completion" },
  { id: "predict_output", label: "Predict Output" },
  { id: "mcq", label: "MCQ" },
  { id: "error_identification", label: "Find Error" },
  { id: "edge_case", label: "Edge Cases" },
  { id: "conceptual", label: "Conceptual" },
  { id: "fill_blank", label: "Fill Blank" },
  { id: "scenario", label: "Scenario" },
  { id: "interview", label: "Interview" },
  { id: "optimization", label: "Optimization" },
];

export default function TopicQuestionBankPanel({
  candidateId,
  skillSlug,
  topicSlug,
  topicTitle,
  lang,
  onLoadIntoCodeRunner,
  onEvidenceUpdated,
}: Props) {
  const [loading, setLoading] = useState(true);
  const [questions, setQuestions] = useState<TopicQuestionClientItem[]>([]);
  const [subtopics, setSubtopics] = useState<string[]>([]);
  const [telemetry, setTelemetry] = useState<TopicTelemetrySummary | null>(null);
  const [attemptMap, setAttemptMap] = useState<Record<string, QuestionAttemptTelemetryRecord>>({});
  const [adaptiveLabel, setAdaptiveLabel] = useState("L0 · Foundations");

  const [filterSubtopic, setFilterSubtopic] = useState("all");
  const [filterType, setFilterType] = useState<TopicQuestionType | "all">("all");
  const [filterDifficulty, setFilterDifficulty] = useState<TopicQuestionDifficulty | "all">("all");
  const [activeIdx, setActiveIdx] = useState(0);

  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [textDraft, setTextDraft] = useState("");
  const [hintsRevealed, setHintsRevealed] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    passed: boolean;
    score: number;
    explanation?: string;
    verdict?: string;
    diagnostic?: StructuredDiagnosticExplanation | null;
    submissionId?: string;
  } | null>(null);

  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [reportMsg, setReportMsg] = useState("");
  const questionStartRef = useRef<number>(Date.now());

  const loadBank = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        candidateId: candidateId || "guest-preview",
        skillSlug,
        topicSlug,
        subtopic: filterSubtopic,
        questionType: filterType,
        difficulty: filterDifficulty,
      });
      const res = await fetch(`/api/skills/v2/question-bank?${qs.toString()}`);
      if (!res.ok) return;
      const json = await res.json();
      setQuestions(json.questions || []);
      setSubtopics(json.subtopics || []);
      setTelemetry(json.telemetry || null);
      setAttemptMap(json.attemptByQuestionId || {});
      if (json.adaptiveProfile?.shortLabel) setAdaptiveLabel(json.adaptiveProfile.shortLabel);
      setActiveIdx(0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadBank();
  }, [candidateId, skillSlug, topicSlug, filterSubtopic, filterType, filterDifficulty]);

  const currentQuestion = questions[activeIdx] || null;

  useEffect(() => {
    setSelectedChoice(null);
    setTextDraft(currentQuestion?.starterCode || "");
    setHintsRevealed(0);
    setFeedback(null);
    setReportOpen(false);
    setReportMsg("");
    questionStartRef.current = Date.now();
  }, [currentQuestion?.id]);

  const isCodeChallenge = useMemo(() => {
    if (!currentQuestion) return false;
    return (
      Boolean(currentQuestion.publicTestCases && currentQuestion.publicTestCases.length > 0) ||
      Boolean(currentQuestion.starterCode)
    );
  }, [currentQuestion]);

  const handleRevealHint = async (lvl: number) => {
    const next = Math.max(hintsRevealed, lvl);
    setHintsRevealed(next);
    if (!currentQuestion || !candidateId) return;
    await fetch("/api/skills/v2/question-bank", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "record_hint",
        candidateId,
        skillSlug,
        topicSlug,
        questionId: currentQuestion.id,
        hintLevel: next,
      }),
    }).catch(() => {});
  };

  const handleSubmit = async () => {
    if (!currentQuestion || submitting || !candidateId) return;
    setSubmitting(true);
    try {
      const elapsed = Date.now() - questionStartRef.current;
      const payload: Record<string, unknown> = {
        action: "submit_question",
        candidateId,
        skillSlug,
        topicSlug,
        questionId: currentQuestion.id,
        hintsRevealed,
        timeTakenMs: elapsed,
        lang,
      };
      if (currentQuestion.options) {
        payload.selectedIndex = selectedChoice;
      } else if (isCodeChallenge) {
        payload.code = textDraft;
      } else {
        payload.textAnswer = textDraft;
      }

      const res = await fetch("/api/skills/v2/question-bank", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      setFeedback({
        passed: Boolean(json.passed),
        score: Number(json.score || 0),
        explanation: json.explanation,
        verdict: json.verdict,
        diagnostic: json.diagnostic || null,
        submissionId: json.submissionId,
      });
      if (json.topicTelemetry) setTelemetry(json.topicTelemetry);
      if (json.telemetryRecord) {
        setAttemptMap((prev) => ({ ...prev, [currentQuestion.id]: json.telemetryRecord }));
      }
      if (json.passed && onEvidenceUpdated) {
        onEvidenceUpdated();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitReport = async () => {
    if (!currentQuestion || !candidateId || reportReason.trim().length < 6) return;
    const res = await fetch("/api/skills/v2/question-bank", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "report_error",
        candidateId,
        skillSlug,
        topicSlug,
        questionId: currentQuestion.id,
        reason: reportReason.trim(),
      }),
    });
    const json = await res.json();
    if (json.success) {
      setReportMsg("Reported to Cognalyze Content QA queue.");
      setReportReason("");
    }
  };

  return (
    <div className="space-y-3 text-xs">
      {/* Adaptive Telemetry Strip */}
      <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA] space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-extrabold text-[#162A43] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#7C3AED]" />
            Topic Question Bank · {topicTitle} ({questions.length} Questions)
          </div>
          <span className="px-2 py-0.5 rounded-full bg-[#F5F3FF] border border-[#DDD6FE] text-[#6D28D9] text-[10px] font-bold">
            Adaptive: {adaptiveLabel}
          </span>
        </div>

        {telemetry && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[10px]">
            <div className="p-2 rounded-lg bg-white border border-[#E4E1DA]">
              <div className="text-[#64748B]">Solved / Attempted</div>
              <div className="font-extrabold text-[#162A43]">
                {telemetry.questionsSolved} / {telemetry.questionsAttempted}
              </div>
            </div>
            <div className="p-2 rounded-lg bg-white border border-[#E4E1DA]">
              <div className="text-[#64748B]">First-Try / Debug</div>
              <div className="font-extrabold text-[#162A43]">
                {telemetry.firstAttemptSuccessCount} · {telemetry.debuggingSuccessCount} dbg
              </div>
            </div>
            <div className="p-2 rounded-lg bg-white border border-[#E4E1DA]">
              <div className="text-[#64748B]">Test Pass Avg</div>
              <div className="font-extrabold text-[#6D28D9]">{telemetry.averageTestPassRate}%</div>
            </div>
            <div className="p-2 rounded-lg bg-white border border-[#E4E1DA]">
              <div className="text-[#64748B]">Topic Mastery</div>
              <div className="font-extrabold text-emerald-700">{telemetry.topicMasteryPercent}%</div>
            </div>
          </div>
        )}

        {telemetry && telemetry.weakSubtopics.length > 0 && (
          <div className="text-[10px] text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
            <strong>Weak Subtopics Detected:</strong> {telemetry.weakSubtopics.join(", ")} — prioritizing targeted practice first.
          </div>
        )}
      </div>

      {/* Filters Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 text-[11px]">
        <select
          aria-label="Filter by subtopic"
          value={filterSubtopic}
          onChange={(e) => setFilterSubtopic(e.target.value)}
          className="px-2 py-1.5 rounded-lg border border-[#E4E1DA] bg-white font-semibold text-[#162A43]"
        >
          <option value="all">All Subtopics ({subtopics.length})</option>
          {subtopics.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by question format"
          value={filterType}
          onChange={(e) => setFilterType(e.target.value as TopicQuestionType | "all")}
          className="px-2 py-1.5 rounded-lg border border-[#E4E1DA] bg-white font-semibold text-[#162A43]"
        >
          {QUESTION_TYPE_LABELS.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by difficulty"
          value={filterDifficulty}
          onChange={(e) => setFilterDifficulty(e.target.value as TopicQuestionDifficulty | "all")}
          className="px-2 py-1.5 rounded-lg border border-[#E4E1DA] bg-white font-semibold text-[#162A43]"
        >
          <option value="all">All Difficulties</option>
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="advanced">Advanced</option>
          <option value="placement">Placement / Interview</option>
        </select>
      </div>

      {/* Active Question Workspace */}
      {loading ? (
        <div className="p-4 rounded-xl border border-[#E4E1DA] bg-white text-[#64748B]">
          Loading structured topic question bank...
        </div>
      ) : !currentQuestion ? (
        <div className="p-4 rounded-xl border border-[#E4E1DA] bg-white text-[#64748B]">
          No questions matched the selected filters.
        </div>
      ) : (
        <div className="p-3.5 rounded-xl border border-[#DDD6FE] bg-white space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="px-2 py-0.5 rounded-full bg-[#7C3AED] text-white text-[10px] font-bold uppercase">
                Q{activeIdx + 1}/{questions.length}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#F5F3FF] border border-[#DDD6FE] text-[#6D28D9] text-[10px] font-bold">
                {currentQuestion.questionType.replace(/_/g, " ")}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#FAF9F6] border border-[#E4E1DA] text-[#526074] text-[10px] font-bold capitalize">
                {currentQuestion.difficulty}
              </span>
              {attemptMap[currentQuestion.id]?.solved && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> Solved
                </span>
              )}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={activeIdx === 0}
                onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
                className="px-2 py-1 rounded border border-[#E4E1DA] text-[10px] font-bold disabled:opacity-40"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={activeIdx + 1 >= questions.length}
                onClick={() => setActiveIdx((i) => Math.min(questions.length - 1, i + 1))}
                className="px-2 py-1 rounded bg-[#7C3AED] text-white text-[10px] font-bold disabled:opacity-40"
              >
                Next →
              </button>
            </div>
          </div>

          <div className="text-[11px] text-[#64748B]">
            <strong>Subtopic:</strong> {currentQuestion.subtopic} · <strong>Objective:</strong>{" "}
            {currentQuestion.learningObjective}
          </div>

          <p className="font-bold text-[#162A43] leading-relaxed">
            {lang === "hinglish" ? currentQuestion.promptHinglish : currentQuestion.promptEn}
          </p>

          {currentQuestion.codeSnippet && (
            <pre className="p-2.5 rounded-lg bg-[#0F172A] text-slate-100 font-mono text-[11px] overflow-x-auto">
              {currentQuestion.codeSnippet}
            </pre>
          )}

          {/* Choice Input */}
          {currentQuestion.options ? (
            <div className="space-y-1.5">
              {currentQuestion.options.map((opt, idx) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => {
                    setSelectedChoice(idx);
                    setFeedback(null);
                  }}
                  className={`w-full text-left p-2.5 rounded-lg border text-[11px] font-medium transition ${
                    selectedChoice === idx
                      ? "border-[#7C3AED] bg-[#F5F3FF] text-[#162A43] font-bold"
                      : "border-[#E4E1DA] bg-[#FAF9F6] text-[#334155]"
                  }`}
                >
                  <span className="font-extrabold text-[#6D28D9] mr-1.5">
                    {String.fromCharCode(65 + idx)}.
                  </span>
                  {opt}
                </button>
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              <textarea
                rows={isCodeChallenge ? 6 : 3}
                value={textDraft}
                onChange={(e) => setTextDraft(e.target.value)}
                spellCheck={false}
                placeholder={
                  isCodeChallenge
                    ? "Write or fix your code directly here (or open in the full Code Runner editor)..."
                    : "Write your structured explanation or fill-in-the-blank answer..."
                }
                className={`w-full p-2.5 rounded-lg border font-mono text-[11px] ${
                  isCodeChallenge
                    ? "bg-[#0F172A] text-slate-100 border-slate-700"
                    : "bg-[#FAF9F6] text-[#162A43] border-[#E4E1DA]"
                }`}
              />
              {isCodeChallenge && (
                <button
                  type="button"
                  onClick={() => onLoadIntoCodeRunner(currentQuestion)}
                  className="px-2.5 py-1 rounded-lg bg-[#F5F3FF] border border-[#DDD6FE] text-[#6D28D9] text-[11px] font-bold inline-flex items-center gap-1"
                >
                  <Code2 className="w-3.5 h-3.5" /> Open in Code Runner & Line Debugger →
                </button>
              )}
            </div>
          )}

          {/* Progressive Hints 1-3 */}
          <div className="space-y-1.5 pt-1 border-t border-[#F0EDE6]">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold text-[#64748B] inline-flex items-center gap-1">
                <Lightbulb className="w-3 h-3 text-[#7C3AED]" /> Hints:
              </span>
              {[1, 2, 3].map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => void handleRevealHint(lvl)}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                    hintsRevealed >= lvl
                      ? "bg-[#7C3AED] text-white border-[#7C3AED]"
                      : "bg-[#FAF9F6] text-[#526074] border-[#E4E1DA]"
                  }`}
                >
                  Hint {lvl}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setReportOpen((o) => !o)}
                className="ml-auto text-[10px] text-[#64748B] hover:text-[#162A43] inline-flex items-center gap-1"
              >
                <Flag className="w-3 h-3" /> Report Issue
              </button>
            </div>
            {hintsRevealed > 0 && (
              <div className="space-y-1">
                {currentQuestion.progressiveHints.slice(0, hintsRevealed).map((h, i) => (
                  <div
                    key={i}
                    className="p-2 rounded bg-[#F8F7FF] border border-[#E9D5FF] text-[11px] text-[#162A43]"
                  >
                    <strong>Hint {i + 1}:</strong> {h}
                  </div>
                ))}
              </div>
            )}
          </div>

          {reportOpen && (
            <div className="p-2.5 rounded-lg bg-[#FAF9F6] border border-[#E4E1DA] space-y-1.5">
              <input
                type="text"
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                placeholder="Describe expected output/wording issue..."
                className="w-full px-2.5 py-1.5 rounded border border-[#E4E1DA] bg-white text-[11px]"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleSubmitReport()}
                  className="px-2.5 py-1 rounded bg-[#7C3AED] text-white text-[10px] font-bold"
                >
                  Submit Error Report
                </button>
                {reportMsg && <span className="text-[10px] text-emerald-700 font-bold">{reportMsg}</span>}
              </div>
            </div>
          )}

          {/* Action Submit */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleSubmit()}
              disabled={
                submitting ||
                !candidateId ||
                (currentQuestion.options ? selectedChoice === null : textDraft.trim().length === 0)
              }
              className="px-3.5 py-2 rounded-lg bg-[#7C3AED] text-white text-xs font-bold hover:bg-[#6D28D9] disabled:opacity-40 inline-flex items-center gap-1.5"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {submitting ? "Evaluating..." : candidateId ? "Verify Answer" : "Sign in to Verify"}
            </button>
            <span className="text-[10px] text-[#64748B]">
              {currentQuestion.hiddenTestCount > 0
                ? `${currentQuestion.publicTestCases?.length || 0} public + ${currentQuestion.hiddenTestCount} hidden tests`
                : `Source: ${currentQuestion.sourceRef.slice(0, 42)}`}
            </span>
          </div>

          {feedback && (
            <div className="space-y-2">
              <div
                className={`p-3 rounded-lg border text-[11px] space-y-1 ${
                  feedback.passed
                    ? "bg-emerald-50 border-emerald-200 text-emerald-950"
                    : "bg-amber-50 border-amber-200 text-amber-950"
                }`}
              >
                <div className="font-extrabold flex items-center gap-1.5">
                  {feedback.passed ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                  )}
                  {feedback.passed
                    ? `Verified Correct (${feedback.score}/100)`
                    : feedback.verdict || `Review (${feedback.score}/100)`}
                </div>
                {feedback.explanation && <p>{feedback.explanation}</p>}
              </div>

              {!feedback.passed && feedback.diagnostic && (
                <ErrorDiagnosticCard
                  diagnostic={feedback.diagnostic}
                  submissionId={feedback.submissionId}
                />
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

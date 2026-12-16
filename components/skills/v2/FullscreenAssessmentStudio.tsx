"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  CheckCircle2,
  ClipboardCheck,
  Code2,
  Eye,
  Lock,
  Play,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  ClientSafeAssessmentStage,
  ClientSafeAssessmentTask,
  EvidenceBackedAssessmentReport,
  SkillAssessmentBlueprint,
  StageSubmissionAnswer,
  StudentSkillStateRecord,
} from "@/lib/skills/v2/assessment-types";
import ErrorDiagnosticCard from "./ErrorDiagnosticCard";

interface Props {
  skillSlug: string;
}

export default function FullscreenAssessmentStudio({ skillSlug }: Props) {
  const [candidateId, setCandidateId] = useState("");
  const [loading, setLoading] = useState(true);
  const [roleFlavor, setRoleFlavor] = useState("general");
  const [roleFlavors, setRoleFlavors] = useState<Array<{ flavor: string; label: string; emphasis: string }>>([]);
  const [blueprint, setBlueprint] = useState<
    (Omit<SkillAssessmentBlueprint, "stages"> & { stages: ClientSafeAssessmentStage[] }) | null
  >(null);
  const [skillState, setSkillState] = useState<StudentSkillStateRecord | null>(null);

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [stages, setStages] = useState<ClientSafeAssessmentStage[]>([]);
  const [stageIdx, setStageIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, StageSubmissionAnswer>>({});
  const [lastSavedText, setLastSavedText] = useState("");
  const [untimedMode, setUntimedMode] = useState(true);
  const [largeText, setLargeText] = useState(false);

  const [runningCode, setRunningCode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [report, setReport] = useState<EvidenceBackedAssessmentReport | null>(null);
  const [pastReports, setPastReports] = useState<EvidenceBackedAssessmentReport[]>([]);
  const [codeRunOutput, setCodeRunOutput] = useState<Record<string, any>>({});
  const [errorBanner, setErrorBanner] = useState("");

  const autosaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hydrate = async (flavor = roleFlavor) => {
    setLoading(true);
    try {
      let cid = candidateId;
      if (!cid) {
        const sess = await fetch("/api/auth/session").then((r) => (r.ok ? r.json() : null));
        if (sess?.authenticated && sess?.user?.id) {
          cid = sess.user.id;
          setCandidateId(cid);
        }
      }
      const qs = new URLSearchParams({
        candidateId: cid || "guest-preview",
        skillSlug,
        roleFlavor: flavor,
      });
      const res = await fetch(`/api/skills/v2/assessment-session?${qs.toString()}`);
      if (!res.ok) return;
      const json = await res.json();
      setBlueprint(json.blueprint || null);
      setRoleFlavors(json.roleFlavors || []);
      setSkillState(json.skillState || null);
      setPastReports(json.completedReports || []);
      if (json.activeSession) {
        setSessionId(json.activeSession.id);
        setStages(json.activeSession.stages || []);
        setAnswers(json.activeSession.savedResponses || {});
      } else {
        setSessionId(null);
        setStages([]);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void hydrate(roleFlavor);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skillSlug, roleFlavor]);

  // Transparent, non-accusatory contextual visibility logging during active sessions
  useEffect(() => {
    if (!sessionId || !candidateId || report) return;
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        void fetch("/api/skills/v2/assessment-session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "record_integrity",
            candidateId,
            sessionId,
            eventType: "visibility_hidden",
          }),
        }).catch(() => {});
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [sessionId, candidateId, report]);

  const scheduleAutosave = (nextMap: Record<string, StageSubmissionAnswer>) => {
    if (!sessionId || !candidateId) return;
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    autosaveTimer.current = setTimeout(async () => {
      const res = await fetch("/api/skills/v2/assessment-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_stage",
          candidateId,
          sessionId,
          answers: Object.values(nextMap),
        }),
      });
      if (res.ok) {
        setLastSavedText(`Saved at ${new Date().toLocaleTimeString()}`);
      }
    }, 500);
  };

  const updateAnswer = (taskId: string, patch: Partial<StageSubmissionAnswer>) => {
    setAnswers((prev) => {
      const next = {
        ...prev,
        [taskId]: {
          ...(prev[taskId] || { taskId }),
          ...patch,
          taskId,
        },
      };
      scheduleAutosave(next);
      return next;
    });
  };

  const handleStartSession = async () => {
    if (!candidateId) {
      setErrorBanner("Please sign in to launch an independent verified assessment.");
      return;
    }
    setErrorBanner("");
    const res = await fetch("/api/skills/v2/assessment-session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "start_session",
        candidateId,
        skillSlug,
        roleFlavor,
        accommodations: { untimedMode, largeText },
      }),
    });
    const json = await res.json();
    if (!json.success) {
      setErrorBanner(json.error || "Unable to start assessment session.");
      return;
    }
    setReport(null);
    setSessionId(json.session.id);
    setStages(json.session.stages || []);
    setAnswers(json.session.savedResponses || {});
    setStageIdx(0);
  };

  const handleRunStageCode = async (task: ClientSafeAssessmentTask) => {
    if (!sessionId || !candidateId || runningCode) return;
    setRunningCode(true);
    try {
      const code = answers[task.id]?.codeAnswer ?? task.starterCode ?? "";
      const res = await fetch("/api/skills/v2/assessment-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "run_stage_code",
          candidateId,
          sessionId,
          taskId: task.id,
          code,
        }),
      });
      const json = await res.json();
      setCodeRunOutput((prev) => ({ ...prev, [task.id]: json }));
    } finally {
      setRunningCode(false);
    }
  };

  const handleSubmitSession = async () => {
    if (!sessionId || !candidateId || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/skills/v2/assessment-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit_session",
          candidateId,
          sessionId,
          finalAnswers: Object.values(answers),
        }),
      });
      const json = await res.json();
      if (json.success && json.report) {
        setReport(json.report);
        setSkillState(json.skillState || null);
        setSessionId(null);
      } else {
        setErrorBanner(json.error || "Failed to evaluate assessment.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const activeStage = stages[stageIdx] || null;
  const activeReport = report || null;

  return (
    <div className={`min-h-screen bg-[#F6F5F1] text-[#162A43] ${largeText ? "text-base" : "text-sm"}`}>
      {/* Distraction-Minimized Fullscreen Assessment Top Bar (Hides Ordinary Learning Navigation) */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#E4E1DA] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href={`/student/skills/explore/${skillSlug}`}
            className="px-2.5 py-1.5 rounded-lg border border-[#E4E1DA] bg-[#FAF9F6] text-xs font-bold text-[#162A43] hover:border-[#7C3AED] inline-flex items-center gap-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Exit Assessment
          </Link>
          <div className="min-w-0">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#6D28D9] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" /> Independent Verification Environment · Blueprint v
              {blueprint?.version || 1}
            </div>
            <h1 className="text-sm sm:text-base font-extrabold text-[#162A43] truncate">
              {blueprint?.skillTitle || skillSlug} — {blueprint?.roleTitle || "Independent Assessment"}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {sessionId && (
            <span className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 font-bold inline-flex items-center gap-1">
              <Lock className="w-3 h-3" /> AI Hints Disabled
            </span>
          )}
          {lastSavedText && <span className="text-[11px] text-[#64748B]">{lastSavedText}</span>}
          <button
            type="button"
            onClick={() => setLargeText((v) => !v)}
            className="px-2.5 py-1 rounded-lg border border-[#E4E1DA] bg-white text-[11px] font-bold text-[#526074]"
          >
            {largeText ? "Standard Text" : "Large Text (A+)"}
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        {errorBanner && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-semibold">
            {errorBanner}
          </div>
        )}

        {loading ? (
          <div className="bg-white border border-[#E4E1DA] rounded-2xl p-8 text-xs text-[#64748B]">
            Loading independent skill assessment blueprint...
          </div>
        ) : activeReport ? (
          /* ── EVIDENCE-BACKED ASSESSMENT REPORT ── */
          <section className="space-y-4">
            <div className="bg-white border border-[#DDD6FE] rounded-2xl p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#6D28D9]">
                    Independent Verification Report · Session {activeReport.sessionId}
                  </div>
                  <h2 className="text-xl font-extrabold text-[#162A43]">
                    Outcome:{" "}
                    <span
                      className={
                        activeReport.outcome === "VERIFIED"
                          ? "text-emerald-700"
                          : activeReport.outcome === "NEEDS_IMPROVEMENT"
                          ? "text-amber-700"
                          : "text-slate-700"
                      }
                    >
                      {activeReport.outcome.replace(/_/g, " ")}
                    </span>
                  </h2>
                  <p className="text-xs text-[#526074]">
                    {activeReport.verifiedLevel !== null
                      ? `Verified Proficiency Level ${activeReport.verifiedLevel}/4 · Role Flavor: ${activeReport.roleFlavor}`
                      : "Verified Proficiency: Not Established (complete missing practical or competency requirements)"}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 text-center">
                  <div className="px-4 py-2.5 rounded-xl bg-[#F5F3FF] border border-[#DDD6FE]">
                    <div className="text-[10px] font-bold uppercase text-[#6D28D9]">Weighted Score</div>
                    <div className="text-lg font-extrabold text-[#162A43]">
                      {activeReport.overallScorePercent}%
                    </div>
                  </div>
                  <div className="px-4 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA]">
                    <div className="text-[10px] font-bold uppercase text-[#64748B]">Confidence</div>
                    <div className="text-lg font-extrabold text-[#162A43]">
                      {activeReport.confidence.reliabilityBand} ({activeReport.confidence.overallConfidenceScore}%)
                    </div>
                  </div>
                </div>
              </div>

              {/* Credential Separation Banner */}
              <div
                className={`p-3.5 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-2 ${
                  activeReport.credentialEligibility.eligible
                    ? "bg-emerald-50 border-emerald-200 text-emerald-950"
                    : "bg-amber-50 border-amber-200 text-amber-950"
                }`}
              >
                <div className="flex items-center gap-2 font-bold">
                  <Award className="w-4 h-4 shrink-0" />
                  {activeReport.credentialEligibility.eligible
                    ? `Verified Proficiency Credential Issued: ${activeReport.credentialEligibility.credentialId}`
                    : `Credential Withheld: ${activeReport.credentialEligibility.blockingReasons.join(" ")}`}
                </div>
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-white border border-black/10">
                  {activeReport.credentialEligibility.credentialType.replace(/_/g, " ")}
                </span>
              </div>

              {/* Competency Dimensions Breakdown */}
              <div className="space-y-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#162A43]">
                  Competency Dimension Breakdown (Dimensions A–H)
                </h3>
                <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
                  {activeReport.dimensionBreakdown.map((dim) => (
                    <div
                      key={dim.code}
                      className="p-3 rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] space-y-1"
                    >
                      <div className="flex items-center justify-between font-bold">
                        <span>
                          {dim.code}. {dim.name} ({dim.weightPercent}%)
                        </span>
                        <span className={dim.passedThreshold ? "text-emerald-700" : "text-amber-700"}>
                          {dim.scorePercent}%
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-[#E2E8F0] overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            dim.passedThreshold ? "bg-emerald-600" : "bg-amber-500"
                          }`}
                          style={{ width: `${dim.scorePercent}%` }}
                        />
                      </div>
                      {dim.improvementArea && (
                        <div className="text-[11px] text-[#526074]">{dim.improvementArea}</div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Evidence-Backed Strengths, Weaknesses, Practical Provenance & Placement Limitations */}
              <div className="grid md:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/40 space-y-1.5">
                  <div className="font-extrabold text-emerald-900">Verified Strengths</div>
                  {activeReport.strengths.length > 0 ? (
                    <ul className="list-disc pl-4 space-y-1 text-emerald-950">
                      {activeReport.strengths.map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-[#64748B]">Insufficient passing tasks to list verified strengths yet.</p>
                  )}
                </div>
                <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/40 space-y-1.5">
                  <div className="font-extrabold text-amber-900">Observed Gaps & Next Steps</div>
                  <ul className="list-disc pl-4 space-y-1 text-amber-950">
                    {activeReport.recommendedNextSteps.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA] text-[11px] text-[#526074] space-y-1">
                <div>
                  <strong>Practical Execution Summary:</strong> {activeReport.practicalEvaluation.tasksCompleted}/
                  {activeReport.practicalEvaluation.totalTasks} tasks attempted · Code tests passed:{" "}
                  {activeReport.practicalEvaluation.codeTasksPassed}/{activeReport.practicalEvaluation.codeTasksTotal} ·
                  Debugging passed: {activeReport.practicalEvaluation.debuggingTasksPassed}/
                  {activeReport.practicalEvaluation.debuggingTasksTotal}
                </div>
                <div>
                  <strong>Placement Limitation:</strong> {activeReport.placementRelevance.limitationsStatement}
                </div>
                <div>
                  <strong>Integrity Context:</strong> {activeReport.integrityContext.eventsCount} focus transitions
                  recorded ({activeReport.integrityContext.limitationNote})
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/student/skills/explore/${skillSlug}`}
                  className="px-4 py-2 rounded-xl bg-[#7C3AED] text-white text-xs font-bold hover:bg-[#6D28D9]"
                >
                  Return to {blueprint?.skillTitle} Workspace
                </Link>
                <button
                  type="button"
                  onClick={() => void handleStartSession()}
                  className="px-4 py-2 rounded-xl border border-[#DDD6FE] bg-white text-[#6D28D9] text-xs font-bold"
                >
                  Retake Independent Assessment
                </button>
              </div>
            </div>
          </section>
        ) : !sessionId && blueprint ? (
          /* ── PRE-FLIGHT BLUEPRINT & ROLE FLAVOR DISCLOSURE ── */
          <section className="bg-white border border-[#E4E1DA] rounded-2xl p-6 shadow-sm space-y-5">
            {skillState && (
              <div className="grid sm:grid-cols-3 gap-2.5 text-xs">
                <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA]">
                  <div className="text-[10px] font-bold uppercase text-[#64748B]">Learning State</div>
                  <div className="font-extrabold text-[#162A43] mt-0.5">
                    {skillState.displayLabels.learningLabel}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA]">
                  <div className="text-[10px] font-bold uppercase text-[#64748B]">Practice Evidence</div>
                  <div className="font-extrabold text-[#162A43] mt-0.5">
                    {skillState.practiceProgress.questionsSolved} solved · {skillState.practiceProgress.debuggingSolved} debugged
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#F5F3FF] border border-[#DDD6FE]">
                  <div className="text-[10px] font-bold uppercase text-[#6D28D9]">Verification Status</div>
                  <div className="font-extrabold text-[#162A43] mt-0.5">
                    {skillState.displayLabels.proficiencyLabel}
                  </div>
                </div>
              </div>
            )}

            {roleFlavors.length > 1 && (
              <div className="space-y-2">
                <label className="text-xs font-extrabold text-[#162A43] block">
                  Select Target Role Assessment Focus
                </label>
                <div className="grid sm:grid-cols-2 gap-2">
                  {roleFlavors.map((rf) => (
                    <button
                      key={rf.flavor}
                      type="button"
                      onClick={() => setRoleFlavor(rf.flavor)}
                      className={`p-3 rounded-xl border text-left text-xs transition ${
                        roleFlavor === rf.flavor
                          ? "border-[#7C3AED] bg-[#F5F3FF] text-[#162A43]"
                          : "border-[#E4E1DA] bg-[#FAF9F6] text-[#526074]"
                      }`}
                    >
                      <div className="font-extrabold text-[#162A43]">{rf.label}</div>
                      <div className="text-[11px] mt-0.5">{rf.emphasis}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <div className="text-xs font-extrabold uppercase tracking-wider text-[#162A43]">
                Assessment Blueprint ({blueprint.stages.length} Stages · ~{blueprint.estimatedMinutes} min)
              </div>
              <div className="space-y-2">
                {blueprint.stages.map((st) => (
                  <div
                    key={st.id}
                    className="p-3 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA] text-xs space-y-0.5"
                  >
                    <div className="font-extrabold text-[#162A43]">{st.title}</div>
                    <div className="text-[#526074]">{st.description}</div>
                    <div className="text-[10px] text-[#6D28D9] font-semibold">
                      Why this stage: {st.formatRationale}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-[#F8F7FF] border border-[#DDD6FE] space-y-1">
                <div className="font-extrabold text-[#6D28D9]">Rules & Retake Policy</div>
                <ul className="list-disc pl-4 space-y-1 text-[#334155]">
                  {blueprint.rules.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                  <li>{blueprint.retakePolicy}</li>
                </ul>
              </div>
              <div className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA] space-y-2">
                <div className="font-extrabold text-[#162A43]">Accessibility & Transparency</div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={untimedMode}
                    onChange={(e) => setUntimedMode(e.target.checked)}
                    className="accent-[#7C3AED]"
                  />
                  <span>Enable untimed reasoning accommodation (focus on correctness, not speed)</span>
                </label>
                <p className="text-[11px] text-[#64748B]">{blueprint.integrityLimitationsDisclosure}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E4E1DA]">
              <span className="text-[11px] text-[#64748B]">
                Learning completion never requires passing an assessment before exploring other skills.
              </span>
              <button
                type="button"
                onClick={() => void handleStartSession()}
                className="px-5 py-2.5 rounded-xl bg-[#7C3AED] text-white text-xs font-extrabold hover:bg-[#6D28D9] inline-flex items-center gap-1.5"
              >
                <ClipboardCheck className="w-4 h-4" /> Begin Independent Assessment
              </button>
            </div>

            {pastReports.length > 0 && (
              <div className="pt-3 border-t border-[#E4E1DA] space-y-2">
                <div className="text-xs font-extrabold text-[#162A43]">Prior Assessment History</div>
                <div className="grid sm:grid-cols-2 gap-2 text-xs">
                  {pastReports.map((pr) => (
                    <button
                      key={pr.sessionId}
                      type="button"
                      onClick={() => setReport(pr)}
                      className="p-3 rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] text-left hover:border-[#7C3AED]"
                    >
                      <div className="font-extrabold text-[#162A43]">
                        {pr.outcome} · {pr.overallScorePercent}% (v{pr.blueprintVersion})
                      </div>
                      <div className="text-[11px] text-[#64748B]">
                        {new Date(pr.completedAt).toLocaleString()} · Click to inspect report
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
        ) : activeStage ? (
          /* ── ACTIVE MULTI-STAGE ASSESSMENT WORKSPACE ── */
          <section className="space-y-4">
            <div className="flex flex-wrap items-center gap-1.5 bg-white border border-[#E4E1DA] p-2 rounded-2xl">
              {stages.map((st, idx) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStageIdx(idx)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                    idx === stageIdx
                      ? "bg-[#7C3AED] text-white"
                      : "bg-[#FAF9F6] text-[#526074] hover:text-[#162A43]"
                  }`}
                >
                  Stage {st.stageOrder}
                </button>
              ))}
              <button
                type="button"
                onClick={() => void handleSubmitSession()}
                disabled={submitting}
                className="ml-auto px-4 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-extrabold hover:bg-emerald-700 disabled:opacity-50"
              >
                {submitting ? "Evaluating All Stages..." : "Submit Final Assessment"}
              </button>
            </div>

            <div className="bg-white border border-[#DDD6FE] rounded-2xl p-6 shadow-sm space-y-5">
              <div>
                <h2 className="text-base font-extrabold text-[#162A43]">{activeStage.title}</h2>
                <p className="text-xs text-[#526074] mt-0.5">{activeStage.description}</p>
              </div>

              {activeStage.tasks.map((task) => {
                const isCode =
                  task.format === "practical_implementation" ||
                  task.format === "database_query" ||
                  task.format === "code_writing" ||
                  task.format === "code_completion" ||
                  (task.format === "debugging" && Boolean(task.starterCode));
                const ans = answers[task.id];
                const runOut = codeRunOutput[task.id];

                return (
                  <div
                    key={task.id}
                    className="p-4 rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="font-extrabold text-[#6D28D9]">
                        Dimension {task.dimensionCode} · {task.competencyTarget}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-white border border-[#E4E1DA] text-[#526074] font-semibold">
                        {task.format.replace(/_/g, " ")}
                      </span>
                    </div>

                    <p className="text-xs font-bold text-[#162A43] leading-relaxed">{task.prompt}</p>

                    {task.codeOrScenario && (
                      <pre className="p-3 rounded-lg bg-[#0F172A] text-slate-100 font-mono text-[11px] overflow-x-auto">
                        {task.codeOrScenario}
                      </pre>
                    )}

                    {task.options ? (
                      <div className="space-y-1.5">
                        {task.options.map((opt, idx) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => updateAnswer(task.id, { selectedIndex: idx })}
                            className={`w-full text-left p-3 rounded-xl border text-xs font-medium ${
                              ans?.selectedIndex === idx
                                ? "border-[#7C3AED] bg-white text-[#162A43] ring-1 ring-[#7C3AED] font-bold"
                                : "border-[#E4E1DA] bg-white/80 text-[#334155]"
                            }`}
                          >
                            <span className="font-extrabold text-[#6D28D9] mr-1.5">
                              {String.fromCharCode(65 + idx)}.
                            </span>
                            {opt}
                          </button>
                        ))}
                      </div>
                    ) : isCode ? (
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-[#526074] inline-flex items-center gap-1">
                            <Code2 className="w-3.5 h-3.5 text-[#7C3AED]" /> Runtime:{" "}
                            {(task.language || "python").toUpperCase()}
                            {task.hiddenTestCount > 0 ? ` · ${task.hiddenTestCount} hidden evaluation tests withheld` : ""}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleRunStageCode(task)}
                            disabled={runningCode}
                            className="px-3 py-1.5 rounded-lg bg-[#7C3AED] text-white text-xs font-bold inline-flex items-center gap-1 disabled:opacity-50"
                          >
                            <Play className="w-3.5 h-3.5" />
                            {runningCode ? "Executing..." : "Run & Check Public Tests"}
                          </button>
                        </div>

                        <textarea
                          rows={10}
                          value={ans?.codeAnswer ?? task.starterCode ?? ""}
                          onChange={(e) => updateAnswer(task.id, { codeAnswer: e.target.value })}
                          spellCheck={false}
                          className="w-full p-3.5 rounded-xl bg-[#0F172A] text-slate-100 font-mono text-xs border border-slate-700"
                        />

                        {runOut && (
                          <div className="space-y-2">
                            <div
                              className={`p-3 rounded-xl border text-xs ${
                                runOut.passed
                                  ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                                  : "bg-amber-50 border-amber-200 text-amber-900"
                              }`}
                            >
                              <strong>{runOut.verdict}</strong> ({runOut.score}/100) · Correlation:{" "}
                              <code>{runOut.correlationId}</code>
                            </div>
                            {!runOut.passed && runOut.diagnostic && (
                              <ErrorDiagnosticCard
                                diagnostic={runOut.diagnostic}
                                submissionId={runOut.submissionId}
                                correlationId={runOut.correlationId}
                              />
                            )}
                          </div>
                        )}
                      </div>
                    ) : (
                      <textarea
                        rows={5}
                        value={ans?.textAnswer || ""}
                        onChange={(e) => updateAnswer(task.id, { textAnswer: e.target.value })}
                        placeholder="Provide clear, evidence-backed reasoning addressing constraints, failure modes, and trade-offs..."
                        className="w-full p-3 rounded-xl border border-[#E4E1DA] bg-white text-xs text-[#162A43]"
                      />
                    )}
                  </div>
                );
              })}

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  disabled={stageIdx === 0}
                  onClick={() => setStageIdx((i) => Math.max(0, i - 1))}
                  className="px-3.5 py-2 rounded-xl border border-[#E4E1DA] bg-white text-xs font-bold disabled:opacity-40"
                >
                  ← Previous Stage
                </button>
                {stageIdx + 1 < stages.length ? (
                  <button
                    type="button"
                    onClick={() => setStageIdx((i) => Math.min(stages.length - 1, i + 1))}
                    className="px-4 py-2 rounded-xl bg-[#7C3AED] text-white text-xs font-bold"
                  >
                    Continue to Stage {stageIdx + 2} →
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleSubmitSession()}
                    disabled={submitting}
                    className="px-5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-extrabold hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {submitting ? "Submitting..." : "Verify & Complete Assessment →"}
                  </button>
                )}
              </div>
            </div>
          </section>
        ) : null}
      </main>
    </div>
  );
}

"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  FileText,
  HelpCircle,
  SearchCheck,
  ShieldAlert,
} from "lucide-react";
import { Badge } from "@/components/ui/design-system";
import {
  CorroborationStatus,
  RoleMatchStatus,
  SAMPLE_SCREENING_WORKFLOW,
  ScreeningWorkflowDataset,
} from "@/lib/landing/screening-workflow-data";

interface Props {
  dataset?: ScreeningWorkflowDataset;
}

function corroborationBadge(status: CorroborationStatus) {
  if (status === "Verified") return <Badge variant="verified">{status}</Badge>;
  if (status === "Partially Verified") return <Badge variant="limited">{status}</Badge>;
  return <Badge variant="unverified">{status}</Badge>;
}

function roleMatchBadge(status: RoleMatchStatus) {
  if (status === "Demonstrated") return <Badge variant="verified">{status}</Badge>;
  if (status === "Partially Demonstrated") return <Badge variant="limited">{status}</Badge>;
  return <Badge variant="unverified">{status}</Badge>;
}

export default function InteractiveScreeningWorkflow({
  dataset = SAMPLE_SCREENING_WORKFLOW,
}: Props) {
  const [activeStep, setActiveStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [expandedWhyIds, setExpandedWhyIds] = useState<Record<string, boolean>>({
    "why-py": true,
    "why-dist": true,
    "why-aws": true,
    "why-pg": false,
  });

  const activeMeta =
    dataset.stagesMeta.find((s) => s.num === activeStep) || dataset.stagesMeta[0];

  const handleStageKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      const next = Math.min(5, idx + 2) as 1 | 2 | 3 | 4 | 5;
      setActiveStep(next);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      const prev = Math.max(1, idx) as 1 | 2 | 3 | 4 | 5;
      setActiveStep(prev);
    }
  };

  const toggleWhy = (id: string) => {
    setExpandedWhyIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div
      data-testid="landing-five-stage-workflow"
      className="w-full max-w-[1000px] mx-auto bg-white border border-[#E4E1DA] rounded-xl p-4 sm:p-6 md:p-7 shadow-[0_2px_10px_rgba(16,24,40,0.04)] text-left overflow-hidden"
    >
      {/* Sample Demonstration Disclosure Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-4 border-b border-[#E4E1DA]">
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-0.5 rounded-full bg-[#F5F3FF] border border-[#DDD6FE] text-[#6D28D9] text-[10px] font-extrabold uppercase tracking-wider">
            Sample Demonstration Workflow
          </span>
          <span className="text-xs font-semibold text-[#667085]">
            Illustrative Candidate Scenario — Same Profile Tracked Across 5 Analytical Stages
          </span>
        </div>
        <div className="text-[11px] font-bold text-[#162A43]">
          Stage {activeStep} of 5 · {activeMeta.label}
        </div>
      </div>

      {/* Responsive 5-Stage Navigation Bar (Keyboard + Touch Accessible, Zero Cropping) */}
      <div
        role="tablist"
        aria-label="Five-Stage Candidate Screening Workflow"
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 mb-5"
      >
        {dataset.stagesMeta.map((step, idx) => {
          const isSelected = activeStep === step.num;
          return (
            <button
              key={step.num}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`screening-stage-panel-${step.num}`}
              onClick={() => setActiveStep(step.num)}
              onKeyDown={(e) => handleStageKeyDown(e, idx)}
              className={`min-h-[44px] px-3 py-2 rounded-lg border text-left transition-colors flex items-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#356AE6] ${
                isSelected
                  ? "bg-[#EEF4FD] border-[#356AE6] text-[#162A43]"
                  : "bg-[#FAF9F6] border-[#E4E1DA] text-[#526074] hover:border-[#C4B5FD] hover:bg-white"
              }`}
            >
              <span
                className={`w-5 h-5 rounded-full text-[11px] font-extrabold flex items-center justify-center shrink-0 ${
                  isSelected ? "bg-[#356AE6] text-white" : "bg-[#E4E1DA] text-[#526074]"
                }`}
              >
                {step.num}
              </span>
              <span className="text-xs font-bold leading-tight">{step.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active Stage Purpose Strip */}
      <div className="mb-5 px-3.5 py-2.5 rounded-lg bg-[#FAF9F6] border border-[#E4E1DA] flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="text-[#162A43]">
          <strong className="text-[#356AE6]">Stage {activeMeta.num} — {activeMeta.label}:</strong>{" "}
          <span>{activeMeta.purpose}</span>
        </div>
        <span className="text-[11px] font-semibold text-[#64748B]">
          Candidate: {dataset.candidate.name} · Target: {dataset.candidate.targetRole}
        </span>
      </div>

      {/* Main Content Layout: Persistent Candidate Anchor + Stage-Specific Analytical Workspace */}
      <div
        id={`screening-stage-panel-${activeStep}`}
        role="tabpanel"
        key={activeStep}
        className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
      >
        {/* Left Persistent Candidate Identity Card (Preserves Exact Candidate Across All 5 Stages) */}
        <aside className="lg:col-span-4 rounded-xl bg-[#F6F5F1] border border-[#E4E1DA] p-4 space-y-3">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#64748B]">
            Active Candidate Under Review
          </div>
          <div>
            <h4 className="text-base font-extrabold text-[#162A43]">{dataset.candidate.name}</h4>
            <p className="text-xs text-[#526074] mt-0.5">{dataset.candidate.education}</p>
            <div className="mt-2 inline-block px-2.5 py-1 rounded-md bg-white border border-[#E4E1DA] text-[11px] font-bold text-[#162A43]">
              Target Role: {dataset.candidate.targetRole}
            </div>
          </div>

          <div className="pt-2 border-t border-[#E4E1DA] space-y-2 text-[11px] text-[#334155]">
            <div>
              <strong className="text-[#162A43] block">Projects Referenced:</strong>
              <ul className="mt-1 space-y-1">
                {dataset.candidate.projects.map((p) => (
                  <li key={p.name} className="bg-white rounded-md p-2 border border-[#E4E1DA]">
                    <div className="font-bold text-[#162A43]">{p.name}</div>
                    <div className="text-[#64748B]">{p.summary}</div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-1 text-[10px] text-[#64748B]">
              {activeStep === 1
                ? "Status at Stage 1: Raw candidate claims extracted. Zero claims verified yet."
                : activeStep === 2
                ? "Status at Stage 2: Cross-checking claims against inspectable repositories & docs."
                : activeStep === 3
                ? "Status at Stage 3: Mapping verified evidence to Senior Backend Intern criteria."
                : activeStep === 4
                ? "Status at Stage 4: Tracing exact source reasoning for every match & gap."
                : "Status at Stage 5: Complete evidence-backed screening conclusion."}
            </div>
          </div>
        </aside>

        {/* Right Stage-Specific Analytical Panel (Completely Distinct Content Per Stage) */}
        <div className="lg:col-span-8 min-w-0 space-y-4">
          {/* ── STAGE 1: CANDIDATE CLAIM ── */}
          {activeStep === 1 && (
            <div data-stage-view="1" className="space-y-4">
              <div className="p-3.5 rounded-xl border border-[#DDD6FE] bg-[#F8F7FF] text-xs text-[#162A43] flex items-start gap-2.5">
                <FileText className="w-4 h-4 text-[#6D28D9] shrink-0 mt-0.5" />
                <div>
                  <strong>Structured Claim Intake (Unverified):</strong> Cognalyze extracts what{" "}
                  {dataset.candidate.name} explicitly states on their resume, profile, and project
                  descriptions. None of these items are treated as verified facts yet.
                </div>
              </div>

              <div className="rounded-xl border border-[#E4E1DA] bg-white p-4 space-y-2.5">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#64748B]">
                  Extracted Resume Statements
                </div>
                <ul className="space-y-1.5 text-xs text-[#334155]">
                  {dataset.candidate.resumeStatements.map((stmt) => (
                    <li
                      key={stmt}
                      className="p-2.5 rounded-lg bg-[#FAF9F6] border border-[#E4E1DA] flex items-start justify-between gap-2"
                    >
                      <span>&ldquo;{stmt}&rdquo;</span>
                      <Badge variant="unverified" icon={false}>
                        Resume Sourced
                      </Badge>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#64748B]">
                  Structured Claim Inventory ({dataset.stage1Claims.length} Claims Extracted)
                </div>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {dataset.stage1Claims.map((claim) => (
                    <div
                      key={claim.id}
                      className="p-3.5 rounded-xl border border-[#E4E1DA] bg-white space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[#162A43]">{claim.skill}</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#FAF9F6] border border-[#E4E1DA] text-[#526074]">
                          {claim.sourceChannel}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#526074] leading-relaxed">
                        {claim.claimStatement}
                      </p>
                      <div className="flex flex-wrap gap-1 pt-1">
                        {claim.claimLabels.map((lbl) => (
                          <span
                            key={lbl}
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${
                              lbl === "Awaiting Verification"
                                ? "bg-amber-50 border-amber-200 text-amber-800"
                                : "bg-[#F6F5F1] border-[#E4E1DA] text-[#526074]"
                            }`}
                          >
                            {lbl}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ── STAGE 2: EVIDENCE CORROBORATION ── */}
          {activeStep === 2 && (
            <div data-stage-view="2" className="space-y-4">
              <div className="p-3.5 rounded-xl border border-[#D1E2FB] bg-[#EEF4FD] text-xs text-[#162A43] flex items-start gap-2.5">
                <SearchCheck className="w-4 h-4 text-[#356AE6] shrink-0 mt-0.5" />
                <div>
                  <strong>Evidence Verification Workspace:</strong>{" "}
                  {dataset.stage2Corroboration.provenanceNote}
                </div>
              </div>

              <div className="space-y-3">
                {dataset.stage2Corroboration.items.map((ev) => (
                  <div
                    key={ev.id}
                    className="p-4 rounded-xl border border-[#E4E1DA] bg-white space-y-2.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-extrabold text-sm text-[#162A43]">{ev.skill}</span>
                        <span className="text-[11px] text-[#64748B] ml-2">
                          Claim: &ldquo;{ev.originalClaim}&rdquo;
                        </span>
                      </div>
                      {corroborationBadge(ev.status)}
                    </div>

                    <div className="grid sm:grid-cols-2 gap-2 text-[11px]">
                      <div className="p-2.5 rounded-lg bg-[#FAF9F6] border border-[#E4E1DA]">
                        <strong className="text-[#162A43] block">Inspected Source</strong>
                        <span className="text-[#526074]">{ev.evidenceSource}</span>
                      </div>
                      <div className="p-2.5 rounded-lg bg-[#FAF9F6] border border-[#E4E1DA]">
                        <strong className="text-[#162A43] block">Observed Evidence</strong>
                        <span className="text-[#526074]">{ev.evidenceDescription}</span>
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-2 text-[11px]">
                      <div className="p-2 rounded-lg bg-amber-50/60 border border-amber-200 text-amber-900">
                        <strong>Evidence Limitation:</strong> {ev.limitations}
                      </div>
                      <div className="p-2 rounded-lg bg-white border border-[#E4E1DA] text-[#526074]">
                        <strong>Outstanding Check:</strong> {ev.outstandingVerification}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── STAGE 3: ROLE DNA MATCHING ── */}
          {activeStep === 3 && (
            <div data-stage-view="3" className="space-y-4">
              <div className="p-4 rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#64748B]">
                    Role DNA Blueprint Comparison
                  </div>
                  <div className="text-sm font-extrabold text-[#162A43]">
                    {dataset.stage3RoleMatching.roleTitle}
                  </div>
                  <p className="text-[11px] text-[#526074] mt-0.5">
                    {dataset.stage3RoleMatching.scoreCalculationNote}
                  </p>
                </div>
                <div className="px-3.5 py-2 rounded-xl bg-white border border-[#D1E2FB] text-center shrink-0">
                  <div className="text-xl font-extrabold text-[#356AE6] leading-none">
                    {dataset.stage3RoleMatching.computedMatchPercent}%
                  </div>
                  <div className="text-[9px] font-bold uppercase text-[#64748B] mt-1">
                    Illustrative Fit
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                {dataset.stage3RoleMatching.requirements.map((req) => (
                  <div
                    key={req.id}
                    className="p-3.5 rounded-xl border border-[#E4E1DA] bg-white space-y-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-extrabold text-[#162A43]">{req.requirement}</span>
                        <span
                          className={`text-[10px] font-extrabold px-2 py-0.5 rounded uppercase ${
                            req.priority === "Must Have"
                              ? "bg-[#162A43] text-white"
                              : "bg-[#F0EFEA] text-[#526074] border border-[#E4E1DA]"
                          }`}
                        >
                          {req.priority} · {req.weightPercent}%
                        </span>
                      </div>
                      {roleMatchBadge(req.matchStatus)}
                    </div>

                    <div className="grid sm:grid-cols-2 gap-2 text-[11px]">
                      <div className="p-2 rounded bg-[#FAF9F6] border border-[#E4E1DA] text-[#334155]">
                        <strong>Candidate Evidence:</strong> {req.candidateEvidence}
                      </div>
                      <div className="p-2 rounded bg-white border border-[#E4E1DA] text-[#526074]">
                        <strong>Requirement Fit Explanation:</strong> {req.explanation}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── STAGE 4: EVIDENCE MATCH (WHY?) ── */}
          {activeStep === 4 && (
            <div data-stage-view="4" className="space-y-3">
              <div className="p-3.5 rounded-xl border border-[#DDD6FE] bg-[#F8F7FF] text-xs text-[#162A43] flex items-start gap-2.5">
                <HelpCircle className="w-4 h-4 text-[#6D28D9] shrink-0 mt-0.5" />
                <div>
                  <strong>Explainable Traceability (Why Every Score &amp; Gap Exists):</strong> Expand
                  any requirement below to inspect supporting sources, reasoning, and verification
                  limitations. Zero unsupported conclusions are shown.
                </div>
              </div>

              <div className="space-y-2.5">
                {dataset.stage4Explainability.map((item) => {
                  const open = Boolean(expandedWhyIds[item.id]);
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-[#E4E1DA] bg-white overflow-hidden"
                    >
                      <button
                        type="button"
                        aria-expanded={open}
                        onClick={() => toggleWhy(item.id)}
                        className="w-full px-4 py-3 text-left flex items-center justify-between gap-2 hover:bg-[#FAF9F6] transition-colors"
                      >
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <span className="text-xs font-extrabold text-[#162A43]">
                            {item.requirement}
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#FAF9F6] border border-[#E4E1DA] text-[#526074]">
                            {item.priority}
                          </span>
                          {corroborationBadge(item.statusLabel)}
                        </div>
                        {open ? (
                          <ChevronUp className="w-4 h-4 text-[#64748B] shrink-0" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-[#64748B] shrink-0" />
                        )}
                      </button>

                      {open && (
                        <div className="px-4 pb-4 pt-2 border-t border-[#F0EDE6] space-y-2 text-[11px] bg-[#FAF9F6]/50">
                          <div>
                            <strong className="text-[#162A43]">Supporting Evidence:</strong>{" "}
                            <span className="text-[#334155]">{item.supportingEvidence}</span>
                          </div>
                          <div>
                            <strong className="text-[#162A43]">Evidence Source:</strong>{" "}
                            <span className="text-[#356AE6] font-semibold">{item.evidenceSource}</span>
                          </div>
                          <div>
                            <strong className="text-[#162A43]">Reasoning:</strong>{" "}
                            <span className="text-[#334155]">{item.reasoning}</span>
                          </div>
                          <div className="p-2 rounded bg-amber-50/70 border border-amber-200 text-amber-900">
                            <strong>Missing Evidence / Verification Limitation:</strong>{" "}
                            {item.missingOrLimitation}
                          </div>
                          <div className="p-2 rounded bg-white border border-[#E4E1DA] font-semibold text-[#162A43]">
                            <strong>Conclusion:</strong> {item.matchConclusion}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ── STAGE 5: INFORMED DECISION ── */}
          {activeStep === 5 && (
            <div data-stage-view="5" className="space-y-4 text-xs">
              <div className="p-4 rounded-xl border border-[#C8E4D3] bg-[#EAF4EE]/60 space-y-1.5">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#2E7D5B]">
                  Stage 5 Synthesis · Illustrative Screening Outcome
                </div>
                <div className="text-sm font-extrabold text-[#162A43]">
                  Recommended Next Action: {dataset.stage5Decision.recommendedAction}
                </div>
                <p className="text-[#334155]">{dataset.stage5Decision.suitabilitySummary}</p>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl border border-[#C8E4D3] bg-white space-y-1.5">
                  <div className="font-extrabold text-[#2E7D5B] flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Verified Strengths
                  </div>
                  <ul className="space-y-1 text-[#334155] list-disc pl-4">
                    {dataset.stage5Decision.verifiedStrengths.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-3.5 rounded-xl border border-[#F5DFBA] bg-white space-y-1.5">
                  <div className="font-extrabold text-[#B7791F] flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" /> Partially Demonstrated
                  </div>
                  <ul className="space-y-1 text-[#334155] list-disc pl-4">
                    {dataset.stage5Decision.partiallyDemonstrated.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-3.5 rounded-xl border border-[#E4E1DA] bg-white space-y-1.5">
                  <div className="font-extrabold text-[#9F1239] flex items-center gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5" /> Identified Gaps
                  </div>
                  <ul className="space-y-1 text-[#334155] list-disc pl-4">
                    {dataset.stage5Decision.identifiedGaps.map((g) => (
                      <li key={g}>{g}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-3.5 rounded-xl border border-[#E4E1DA] bg-white space-y-1.5">
                  <div className="font-extrabold text-[#162A43] flex items-center gap-1.5">
                    <ClipboardList className="w-3.5 h-3.5 text-[#356AE6]" /> Outstanding Verifications
                  </div>
                  <ul className="space-y-1 text-[#334155] list-disc pl-4">
                    {dataset.stage5Decision.outstandingVerifications.map((o) => (
                      <li key={o}>{o}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="p-3.5 rounded-xl border border-[#E4E1DA] bg-[#FAF9F6] space-y-2">
                <div className="font-extrabold text-[#162A43]">Evidence-Backed Assessment</div>
                <p className="text-[#334155]">{dataset.stage5Decision.evidenceBackedAssessment}</p>
                <div className="grid sm:grid-cols-2 gap-1.5 pt-1">
                  {dataset.stage5Decision.alternativeActionsConsidered.map((alt) => (
                    <div
                      key={alt.action}
                      className={`p-2 rounded-lg border text-[11px] ${
                        alt.selected
                          ? "bg-white border-[#356AE6] text-[#162A43]"
                          : "bg-white/60 border-[#E4E1DA] text-[#64748B]"
                      }`}
                    >
                      <div className="font-bold">
                        {alt.selected ? "✓ Selected: " : "• Alternative: "}
                        {alt.action}
                      </div>
                      <div>{alt.whenApplicable}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="text-[11px] font-semibold text-[#6D28D9] bg-[#F8F7FF] border border-[#DDD6FE] rounded-lg px-3 py-2">
                {dataset.stage5Decision.disclaimer}
              </div>
            </div>
          )}

          {/* Previous / Next Stage Stepper Bar */}
          <div className="pt-3 border-t border-[#E4E1DA] flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              disabled={activeStep === 1}
              onClick={() => setActiveStep((s) => Math.max(1, s - 1) as 1 | 2 | 3 | 4 | 5)}
              className="px-3.5 py-2 rounded-lg border border-[#E4E1DA] bg-[#FAF9F6] text-xs font-bold text-[#162A43] disabled:opacity-40 inline-flex items-center gap-1.5 hover:border-[#356AE6]"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Previous Stage
            </button>

            <div className="flex items-center gap-1.5" aria-hidden="true">
              {[1, 2, 3, 4, 5].map((n) => (
                <span
                  key={n}
                  className={`h-1.5 rounded-full transition-all ${
                    n === activeStep ? "w-5 bg-[#356AE6]" : "w-2 bg-[#E4E1DA]"
                  }`}
                />
              ))}
            </div>

            {activeStep < 5 ? (
              <button
                type="button"
                onClick={() => setActiveStep((s) => Math.min(5, s + 1) as 1 | 2 | 3 | 4 | 5)}
                className="px-4 py-2 rounded-lg bg-[#356AE6] text-white text-xs font-bold hover:opacity-95 inline-flex items-center gap-1.5"
              >
                Next Stage: {dataset.stagesMeta[activeStep].shortTitle}{" "}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveStep(1)}
                className="px-4 py-2 rounded-lg border border-[#356AE6] bg-[#EEF4FD] text-[#356AE6] text-xs font-bold hover:bg-white inline-flex items-center gap-1.5"
              >
                Restart Walkthrough
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

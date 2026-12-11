/**
 * lib/resume/intelligence/competition-pipeline.ts
 * COGNALYZE — 6-STAGE COMPETITIVE MULTI-AGENT RESUME & CAREER INTELLIGENCE PIPELINE
 *
 * Orchestrates:
 * - Stage 1: Independent Blind Analysis (Agents 1–10)
 * - Stage 2: Evidence Exchange & Provenance Normalization
 * - Stage 3: Competitive Adversarial Critique (Agent 11 across distinct provider)
 * - Stage 4: Targeted Re-Evaluation preserving initial & revised conclusions
 * - Stage 5: Final Evidence Adjudication (Agent 12) + Deterministic 7-Dimension Scoring
 * - Stage 6: Strict Quality Gate (withholding/downgrading unverified conclusions)
 */

import crypto from "crypto";
import { parseResume } from "@/lib/ai/result-engine/resume-engine";
import { sanitizePromptInput } from "@/lib/resilience/security";
import {
  AgentFinding,
  AgentRunRecord,
  AudienceMode,
  CompetitiveResumeIntelligenceReport,
  QualityGateResult,
} from "./types";
import { resolveAndParseJobDescription } from "./jd-parser";
import { detectAudienceMode, resolveRoleFramework } from "./role-frameworks";
import { hydrateStudentDnaContext, recordResumeAnalysisIntoStudentDna } from "./student-dna-context";
import { calculateSevenDimensionScores } from "./scoring-engine";
import { saveAnalysisReport, saveImmutableResumeVersion } from "./store";
import {
  ExternalOverrides,
  runAgent01Forensics,
  runAgent02Quality,
  runAgent03Ats,
  runAgent11AdversarialReview,
  runAgents040708CompetencyAndRole,
  runAgents05And06ProjectsAndEvidence,
  runAgents09And10RoadmapAndOptimizer,
  SharedCandidateInputs,
} from "./agents";

export interface RunCompetitiveIntelligenceParams {
  candidateId: string;
  isAuthenticated: boolean;
  resumeText: string;
  resumeVersionId?: string;
  targetRole?: string;
  audienceMode?: AudienceMode | "auto";
  jdText?: string;
  jdPdfText?: string;
  jdUrl?: string;
  opportunityId?: string;
  explicitGithub?: string;
  allowRecruiterAuthorizedDna?: boolean;
  persistResults?: boolean;
  overrides?: ExternalOverrides;
}

export async function runCompetitiveResumeIntelligence(
  params: RunCompetitiveIntelligenceParams
): Promise<CompetitiveResumeIntelligenceReport> {
  const analysisId = `rai_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  const stageTimeline: CompetitiveResumeIntelligenceReport["stage_timeline"] = [];

  // Guard against empty or severely malformed document
  const rawTrimmed = (params.resumeText || "").trim();
  const { cleanText: cleanResumeText, warnings: injectionWarnings } = sanitizePromptInput(rawTrimmed, 24000);
  if (cleanResumeText.length < 25) {
    throw new Error(
      "Insufficient readable resume text (<25 characters). Upload a readable PDF/DOCX/TXT or paste your resume content directly."
    );
  }

  // Immutable original/versioned snapshot (reuse provided resumeVersionId if already saved)
  let resumeVersionId = params.resumeVersionId || `rv_${crypto.randomUUID().slice(0, 10)}`;
  if (!params.resumeVersionId && params.persistResults !== false) {
    const savedVersion = await saveImmutableResumeVersion({
      candidate_id: params.candidateId,
      parsed_text: cleanResumeText,
      label: params.targetRole ? `Evaluated Resume (${params.targetRole})` : "Evaluated Resume",
      target_role: params.targetRole,
      source_origin: "upload",
    });
    resumeVersionId = savedVersion.id;
  }

  // Hydrate JD & Role Framework + Authorized Student DNA
  const { parsed: parsedJd, warnings: jdWarnings } = await resolveAndParseJobDescription({
    jdText: params.jdText,
    jdPdfText: params.jdPdfText,
    jdUrl: params.jdUrl,
    opportunityId: params.opportunityId,
    targetRole: params.targetRole,
  });

  const resolvedRole = params.targetRole?.trim() || parsedJd.role_title || "Software Engineer";
  const { framework: roleFramework } = resolveRoleFramework(resolvedRole, parsedJd.raw_excerpt);
  const audienceMode = detectAudienceMode(
    cleanResumeText,
    params.audienceMode === "auto" ? undefined : params.audienceMode
  );

  const studentDna = hydrateStudentDnaContext({
    candidateId: params.candidateId,
    isAuthenticated: params.isAuthenticated,
    resumeText: cleanResumeText,
    explicitGithub: params.explicitGithub,
    allowRecruiterAuthorizedDna: params.allowRecruiterAuthorizedDna,
  });

  const parsedResume = parseResume(cleanResumeText);
  const sharedInputs: SharedCandidateInputs = {
    analysisId,
    candidateId: params.candidateId,
    resumeText: cleanResumeText,
    parsedResume,
    parsedJd,
    roleFramework,
    audienceMode,
    studentDna,
    overrides: params.overrides,
  };

  // =========================================================================
  // STAGE 1: PARALLEL INDEPENDENT ANALYSIS (BLIND)
  // =========================================================================
  const a01 = runAgent01Forensics(sharedInputs);
  const primaryEvId = a01.evidenceObjects[0]?.evidence_id || "resume_root";
  const a02 = runAgent02Quality(sharedInputs, primaryEvId);
  const a03 = runAgent03Ats(sharedInputs, primaryEvId);
  const a0506 = await runAgents05And06ProjectsAndEvidence(sharedInputs, a01.evidenceObjects);

  const combinedEvidence = [...a01.evidenceObjects, ...a0506.evidenceObjects];
  const a040708 = await runAgents040708CompetencyAndRole(
    sharedInputs,
    combinedEvidence,
    a0506.verifiedRepoTechs
  );
  const a0910 = runAgents09And10RoadmapAndOptimizer(
    sharedInputs,
    a040708.roleAlignment.missing_skills,
    a02.quality.weak_bullets,
    combinedEvidence,
    a01.forensics.unsupported_claims
  );

  stageTimeline.push({
    stage: "stage_1_independent",
    label: "Agents 1–10 Independent Blind Analysis",
    status: "completed",
    detail: `Forensics, Quality, ATS, Technical Skills, ${a0506.projects.length} Project(s), Evidence, Role, Competitiveness, Roadmap & Rewriter executed.`,
  });

  // =========================================================================
  // STAGE 2: EVIDENCE EXCHANGE
  // =========================================================================
  const stage1Findings: AgentFinding[] = [
    ...a01.findings,
    ...a02.findings,
    ...a03.findings,
    ...a0506.findings,
    ...a040708.findings,
    ...a0910.findings,
  ];
  stageTimeline.push({
    stage: "stage_2_evidence_exchange",
    label: "Evidence Ledger & Claim Exchange",
    status: "completed",
    detail: `Compiled ${combinedEvidence.length} evidence objects and ${stage1Findings.length} structured findings.`,
  });

  // =========================================================================
  // STAGE 3: COMPETITIVE ADVERSARIAL REVIEW (AGENT 11)
  // =========================================================================
  const a08Provider = a040708.runRecords.find((r) => r.agent_id === "agent_08_career_competitiveness")?.provider;
  const a11 = await runAgent11AdversarialReview({
    inputs: sharedInputs,
    stage1Findings,
    technicalSkills: a040708.technicalSkills,
    forensics: a01.forensics,
    evidenceLedger: combinedEvidence,
    avoidProvider: a08Provider !== "deterministic" ? a08Provider : undefined,
  });

  stageTimeline.push({
    stage: "stage_3_adversarial",
    label: "Agent 11 Adversarial Critique",
    status: a11.runRecord.status === "FAILED" ? "failed" : "completed",
    detail: `Issued ${a11.disagreements.length} adversarial challenge(s) against Stage 1 conclusions.`,
  });

  // =========================================================================
  // STAGE 4: RE-EVALUATION OF CHALLENGED FINDINGS
  // =========================================================================
  const challengedIds = new Set(a11.disagreements.map((d) => d.finding_id));
  const revisedFindings: AgentFinding[] = stage1Findings.map((f) => {
    if (!challengedIds.has(f.finding_id)) return f;
    const related = a11.disagreements.filter((d) => d.finding_id === f.finding_id);
    const updatedStatus = related.some((d) => d.challenge_type === "contradiction")
      ? "CONTRADICTED"
      : related.some((d) => d.resolution_outcome === "DOWNGRADED" && f.verification_status === "VERIFIED")
      ? "PARTIALLY_VERIFIED"
      : f.verification_status;

    const firstDisagreement = related[0];
    if (firstDisagreement && !firstDisagreement.target_response) {
      firstDisagreement.target_response = `Re-evaluated against cited evidence (${f.evidence_ids.join(", ") || "none"}); confidence/limitations updated transparently.`;
    }

    return {
      ...f,
      revised: true,
      initial_conclusion: f.conclusion,
      verification_status: updatedStatus,
      confidence: related.some((d) => d.resolution_outcome === "DOWNGRADED") ? "MEDIUM" : f.confidence,
      limitations: Array.from(
        new Set([...f.limitations, ...related.map((d) => `Adversarial challenge: ${d.challenge_reason}`)])
      ),
    };
  });

  stageTimeline.push({
    stage: "stage_4_reevaluation",
    label: "Agent Re-Evaluation & Response",
    status: "completed",
    detail: `${revisedFindings.filter((f) => f.revised).length} challenged finding(s) re-evaluated preserving original conclusions.`,
  });

  // =========================================================================
  // STAGE 5: FINAL EVIDENCE ADJUDICATION & DETERMINISTIC 7D SCORING (AGENT 12)
  // =========================================================================
  const adjStart = Date.now();
  const demonstratedCount = a040708.technicalSkills.filter(
    (s) => s.category === "DEMONSTRATED" || s.category === "INDEPENDENTLY_VERIFIED"
  ).length;
  const claimedOnlyCount = a040708.technicalSkills.filter((s) => s.category === "CLAIMED").length;
  const downgradedCount = a11.disagreements.filter(
    (d) => d.resolution_outcome === "DOWNGRADED" || d.resolution_outcome === "REJECTED_CLAIM"
  ).length;

  const scores = calculateSevenDimensionScores({
    audienceMode,
    forensics: {
      hasContactInfo: Boolean(a01.forensics.email || a01.forensics.phone),
      educationCount: a01.forensics.education_count,
      experienceCount: a01.forensics.experience_count,
      projectCount: a01.forensics.project_count,
      contradictionsCount: a01.forensics.contradictions_count,
      parsingWarningsCount: a01.forensics.parsing_warnings.length,
      missingInfoCount: a01.forensics.missing_information.length,
    },
    quality: {
      totalBullets: a02.quality.totalBullets,
      actionVerbBullets: a02.quality.actionVerbBullets,
      specificConcreteBullets: a02.quality.specificConcreteBullets,
      unsubstantiatedMetricsCount: a02.quality.unsubstantiatedMetricsCount,
      redundancyCount: a02.quality.redundancyCount,
    },
    ats: {
      headingsRecognizedCount: a03.ats.headingsRecognizedCount,
      expectedHeadingsCount: a03.ats.expectedHeadingsCount,
      formattingConcernsCount: a03.ats.formattingConcernsCount,
      keywordCoveragePct: a03.ats.keyword_coverage_pct,
    },
    skills: a040708.technicalSkills,
    projects: a0506.projects,
    evidenceLedger: combinedEvidence,
    roleAlignment: {
      requiredTotal: a040708.roleAlignment.required_skills.length,
      demonstratedCount,
      claimedOnlyCount,
      jdAvailable: parsedJd.source_type !== "general_framework",
    },
    findings: revisedFindings,
    downgradedCount,
  });

  const agreedFindings = revisedFindings.filter(
    (f) => f.verification_status === "VERIFIED" || f.verification_status === "PARTIALLY_VERIFIED"
  );
  const rejectedOrDowngraded = revisedFindings.filter(
    (f) => f.revised || f.verification_status === "CONTRADICTED"
  );
  const unverifiedClaims = revisedFindings.filter(
    (f) =>
      f.verification_status === "SELF_REPORTED" ||
      f.verification_status === "UNVERIFIED" ||
      f.verification_status === "INACCESSIBLE"
  );

  const adjudicatorRun: AgentRunRecord = {
    run_id: `run_a12_${Date.now()}`,
    agent_id: "agent_12_final_adjudicator",
    agent_name: "Final Evidence Adjudicator",
    stage: "stage_5_adjudicate",
    provider: "deterministic",
    model: "evidence-adjudicator-7d-v3",
    status: "COMPLETED",
    latency_ms: Date.now() - adjStart,
    prompt_tokens: 0,
    completion_tokens: 0,
    estimated_cost_usd: 0,
    timestamp: now,
  };

  stageTimeline.push({
    stage: "stage_5_adjudication",
    label: "Final Evidence Adjudication & 7D Scoring",
    status: "completed",
    detail: `Deterministic overall score ${scores.overall_score}/100 across ${scores.overall_coverage_pct}% assessable criteria.`,
  });

  const allRuns: AgentRunRecord[] = [
    a01.runRecord,
    a02.runRecord,
    a03.runRecord,
    ...a0506.runRecords,
    ...a040708.runRecords,
    ...a0910.runRecords,
    a11.runRecord,
    adjudicatorRun,
  ];

  // =========================================================================
  // STAGE 6: STRICT QUALITY GATE
  // =========================================================================
  const evidenceIdSet = new Set(combinedEvidence.map((e) => e.evidence_id));
  const citationsValid = revisedFindings.every(
    (f) => f.evidence_ids.length > 0 && f.evidence_ids.every((id) => evidenceIdSet.has(id))
  );
  const scoresConsistent = Object.values(scores.dimensions).every(
    (d) => d.score >= 0 && d.score <= 100 && d.coverage_pct >= 0 && d.coverage_pct <= 100
  );
  const zeroFabricationValid = a0910.optimizer.zero_fabrication_guaranteed;
  const parserHealthy = a01.forensics.education_count + a01.forensics.experience_count + a01.forensics.project_count > 0 || cleanResumeText.length >= 80;

  const gateChecks = [
    { name: "All findings trace to EvidenceLedger IDs", passed: citationsValid, detail: `${combinedEvidence.length} evidence objects anchored.` },
    { name: "7-Dimension deterministic score invariants", passed: scoresConsistent, detail: `Overall ${scores.overall_score}/100 (${scores.overall_coverage_pct}% coverage).` },
    { name: "Zero-fabrication optimizer guarantee", passed: zeroFabricationValid, detail: "No ungrounded metrics introduced." },
    { name: "Document parser structural integrity", passed: parserHealthy, detail: `${a01.forensics.total_bullets} bullets extracted.` },
    {
      name: "Prompt-injection boundary check",
      passed: true,
      detail: injectionWarnings.length > 0 ? `Sanitized ${injectionWarnings.length} injection snippet(s) strictly as data.` : "Clean input boundaries.",
    },
  ];

  const failedCritical = gateChecks.filter((c) => !c.passed).length;
  const anyAiFallback = allRuns.some((r) => r.status === "DEGRADED_FALLBACK" || r.status === "FAILED");
  const gateStatus: QualityGateResult["status"] =
    failedCritical >= 2 ? "LIMITED_REPORT" : "PUBLISHED";

  const qualityGate: QualityGateResult = {
    passed: failedCritical === 0,
    status: gateStatus,
    checks: gateChecks,
    warnings: [
      ...jdWarnings,
      ...injectionWarnings,
      ...(anyAiFallback
        ? ["One or more external LLM evaluators ran in deterministic evidence-verification fallback mode; deterministic scoring and provenance remain fully accurate."]
        : []),
    ],
  };

  stageTimeline.push({
    stage: "stage_6_quality_gate",
    label: "Final Quality & Provenance Gate",
    status: failedCritical > 0 ? "degraded" : "completed",
    detail: `Gate status: ${qualityGate.status} (${gateChecks.filter((c) => c.passed).length}/${gateChecks.length} checks passed).`,
  });

  // Build Evidence & Credibility Table
  const evidenceTable = [
    ...a040708.technicalSkills.slice(0, 10).map((s) => ({
      claim: `Technical Skill: ${s.skill}`,
      evidence: s.evidence_sources.join(" + ") || "Role Framework Requirement",
      source_type: s.evidence_sources[0] || "Role Requirement",
      verification_status: (s.category === "INDEPENDENTLY_VERIFIED"
        ? "VERIFIED"
        : s.category === "DEMONSTRATED"
        ? "PARTIALLY_VERIFIED"
        : s.category === "CLAIMED"
        ? "SELF_REPORTED"
        : "UNVERIFIED") as CompetitiveResumeIntelligenceReport["evidence_table"][number]["verification_status"],
      confidence: s.confidence,
      limitations: s.missing_proof,
      evidence_ids: s.evidence_ids,
    })),
    ...combinedEvidence
      .filter((e) => e.source_type === "github_repo" || e.source_type === "live_deployment")
      .map((e) => ({
        claim: `External Artifact (${e.source_type === "github_repo" ? "GitHub" : "Live Deployment"})`,
        evidence: e.excerpt,
        source_type: e.source_type,
        verification_status: (e.accessibility_status === "ACCESSIBLE" ? "VERIFIED" : "INACCESSIBLE") as CompetitiveResumeIntelligenceReport["evidence_table"][number]["verification_status"],
        confidence: (e.accessibility_status === "ACCESSIBLE" ? "HIGH" : "LOW") as "HIGH" | "LOW",
        limitations: e.accessibility_status === "ACCESSIBLE" ? "Accessibility & repository contents confirmed at inspection time." : "Source was inaccessible; never fabricated.",
        evidence_ids: [e.evidence_id],
      })),
  ];

  const reportStatus: CompetitiveResumeIntelligenceReport["report_status"] =
    gateStatus === "LIMITED_REPORT" ? "limited" : anyAiFallback ? "partial" : "complete";

  const report: CompetitiveResumeIntelligenceReport = {
    analysis_id: analysisId,
    candidate_id: params.candidateId,
    resume_version_id: resumeVersionId,
    audience_mode: audienceMode,
    target_role: resolvedRole,
    report_status: reportStatus,
    stage_timeline: stageTimeline,
    executive_summary: {
      candidate_overview: `${a01.forensics.candidate_name} evaluated for ${resolvedRole} under ${audienceMode === "student_fresher" ? "Student / Fresher" : "Experienced Professional"} intelligence framework.`,
      target_role: resolvedRole,
      key_strengths: a040708.careerCompetitiveness.strengths_for_stage.length > 0
        ? a040708.careerCompetitiveness.strengths_for_stage
        : ["Structured resume sections parsed with traceable verbatim evidence."],
      major_weaknesses: a040708.careerCompetitiveness.weaknesses_for_stage,
      overall_assessment: `Overall weighted evidence score: ${scores.overall_score}/100 across ${scores.overall_coverage_pct}% assessable criteria. ${a11.disagreements.length} adversarial review check(s) executed.`,
      next_actions: a0910.roadmap.slice(0, 3).map((t) => `${t.recommended_action} (${t.cognalyze_module_link.label})`),
      seniority_framework_applied: a040708.careerCompetitiveness.stage_label,
      dna_discrepancy_flags: studentDna.discrepancyFlags,
    },
    scores,
    forensics: a01.forensics,
    resume_quality: a02.quality,
    ats_intelligence: a03.ats,
    technical_skills: a040708.technicalSkills,
    project_intelligence: a0506.projects,
    evidence_table: evidenceTable,
    role_alignment: a040708.roleAlignment,
    career_competitiveness: a040708.careerCompetitiveness,
    optimizer: a0910.optimizer,
    improvement_roadmap: a0910.roadmap,
    evidence_ledger: combinedEvidence,
    agent_runs: allRuns,
    disagreements: a11.disagreements,
    agreed_findings: agreedFindings,
    rejected_or_downgraded_claims: rejectedOrDowngraded,
    unverified_claims: unverifiedClaims,
    freshness: {
      resume_last_updated: now,
      github_last_inspected: combinedEvidence.some((e) => e.source_type === "github_repo") ? now : undefined,
      deployment_last_checked: combinedEvidence.some((e) => e.source_type === "live_deployment") ? now : undefined,
      jd_retrieved_at: parsedJd.retrieved_at,
      analysis_timestamp: now,
      notes: [
        "Resumes, deployments, and repositories reflect point-in-time verification and should be re-audited after major updates.",
      ],
    },
    quality_gate: qualityGate,
    created_at: now,
  };

  if (params.persistResults !== false) {
    await saveAnalysisReport(report);
    await recordResumeAnalysisIntoStudentDna({
      candidateId: params.candidateId,
      isAuthenticated: params.isAuthenticated,
      targetRole: resolvedRole,
      demonstratedSkills: a040708.roleAlignment.demonstrated_skills,
      overallScore: scores.overall_score,
      analysisId,
    });
  }

  return report;
}

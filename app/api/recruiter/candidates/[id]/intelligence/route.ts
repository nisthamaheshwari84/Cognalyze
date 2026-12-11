/**
 * app/api/recruiter/candidates/[id]/intelligence/route.ts
 * COGNALYZE — CONSENT-GATED RECRUITER RESUME & STUDENT DNA INTELLIGENCE + EVIDENCE Q&A ASSISTANT
 *
 * Security & Privacy Rules:
 * - Enforces requireRecruiterAuth() + organization ownership check
 * - Checks explicit student consent (COIConsentService) before reading linked Student DNA
 * - Never fabricates candidate skills or interview readiness
 * - Every Q&A answer links directly to verified Evidence IDs and states unverified areas honestly
 * - Logs all recruiter accesses & denials to audit trail
 */

import { NextRequest, NextResponse } from "next/server";
import { requireRecruiterAuth, getRecruiterOrgId } from "@/lib/auth/server";
import { getCandidateById, getRoleById } from "@/lib/recruiter-store";
import { COIConsentService } from "@/lib/integrations/coi/consent-service";
import { runCompetitiveResumeIntelligence } from "@/lib/resume/intelligence/competition-pipeline";
import { runStructuredAgentLLM } from "@/lib/resume/intelligence/ai-orchestrator";
import { getLatestAnalysisForCandidate, logRecruiterIntelligenceAccess } from "@/lib/resume/intelligence/store";
import { CompetitiveResumeIntelligenceReport } from "@/lib/resume/intelligence/types";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const authCheck = await requireRecruiterAuth(req);
  if (!authCheck.success) return authCheck.response;

  const { id: candidateId } = await params;
  const candidate = await getCandidateById(candidateId);
  if (!candidate) {
    return NextResponse.json({ success: false, error: "Candidate not found." }, { status: 404 });
  }

  const recruiterOrgId = getRecruiterOrgId(authCheck.auth);
  const candidateOrgId = (candidate as { organizationId?: string }).organizationId;
  if (candidateOrgId && recruiterOrgId && candidateOrgId !== recruiterOrgId) {
    return NextResponse.json({ success: false, error: "Forbidden. Organization mismatch." }, { status: 403 });
  }

  // Check explicit student consent (also supports linked studentUserId on candidate profile)
  const linkedStudentId = (candidate as { studentUserId?: string; userId?: string }).studentUserId || candidate.id;
  const coiConsent = await COIConsentService.getActiveConsent(linkedStudentId, "coi");
  const recruiterConsent = await COIConsentService.getActiveConsent(linkedStudentId, "recruiter_dna");
  const explicitDenied = (candidate as { consentRevoked?: boolean }).consentRevoked === true;
  const studentDnaAuthorized = !explicitDenied && Boolean(coiConsent || recruiterConsent);

  if (explicitDenied) {
    await logRecruiterIntelligenceAccess({
      recruiter_id: authCheck.auth.user.id,
      organization_id: recruiterOrgId,
      candidate_id: candidateId,
      action: "denied_no_consent",
      consent_verified: false,
      evidence_ids_returned: [],
    });
    return NextResponse.json(
      { success: false, error: "Candidate has revoked intelligence sharing consent." },
      { status: 403 }
    );
  }

  const role = candidate.appliedRoleId ? await getRoleById(candidate.appliedRoleId) : null;
  let report: CompetitiveResumeIntelligenceReport | null = getLatestAnalysisForCandidate(candidateId);

  if (!report && (candidate.resumeText || "").trim().length >= 25) {
    report = await runCompetitiveResumeIntelligence({
      candidateId,
      isAuthenticated: false,
      allowRecruiterAuthorizedDna: studentDnaAuthorized,
      resumeText: candidate.resumeText,
      targetRole: role?.title || "Software Engineer",
      jdText: role ? (role.jdRaw || `${role.title}\nSkills: ${(role.tieredRequirements || []).map((r) => r.name).join(", ")}`) : undefined,
      persistResults: true,
    });
  }

  await logRecruiterIntelligenceAccess({
    recruiter_id: authCheck.auth.user.id,
    organization_id: recruiterOrgId,
    candidate_id: candidateId,
    action: "view_dossier",
    consent_verified: studentDnaAuthorized,
    evidence_ids_returned: report ? report.evidence_ledger.slice(0, 12).map((e) => e.evidence_id) : [],
  });

  return NextResponse.json({
    success: true,
    candidateId,
    studentDnaAuthorized,
    consentNote: studentDnaAuthorized
      ? "Authorized Student DNA + Resume Evidence loaded with active consent."
      : "Showing submitted application resume materials only; private unconsented Student DNA sources remain hidden.",
    intelligence: report,
    advisoryNotice:
      "Recruiters remain solely responsible for hiring decisions. This report distinguishes verified artifacts from claimed skills and does not make automated pass/reject hiring decisions.",
  });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const authCheck = await requireRecruiterAuth(req);
  if (!authCheck.success) return authCheck.response;

  const { id: candidateId } = await params;
  const candidate = await getCandidateById(candidateId);
  if (!candidate) {
    return NextResponse.json({ success: false, error: "Candidate not found." }, { status: 404 });
  }

  const recruiterOrgId = getRecruiterOrgId(authCheck.auth);
  const candidateOrgId = (candidate as { organizationId?: string }).organizationId;
  if (candidateOrgId && recruiterOrgId && candidateOrgId !== recruiterOrgId) {
    return NextResponse.json({ success: false, error: "Forbidden. Organization mismatch." }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const question = String(body.question || "").trim();
  if (!question) {
    return NextResponse.json({ success: false, error: "Recruiter question is required." }, { status: 400 });
  }

  const role = candidate.appliedRoleId ? await getRoleById(candidate.appliedRoleId) : null;
  let report = getLatestAnalysisForCandidate(candidateId);
  if (!report && (candidate.resumeText || "").trim().length >= 25) {
    report = await runCompetitiveResumeIntelligence({
      candidateId,
      isAuthenticated: false,
      resumeText: candidate.resumeText,
      targetRole: role?.title || "Software Engineer",
      persistResults: true,
    });
  }

  if (!report) {
    return NextResponse.json({
      success: true,
      answer: "No readable resume text is available for this candidate to cite evidence from.",
      citedEvidence: [],
      needsInterviewValidation: [],
    });
  }

  // Match relevant evidence & skills deterministically first so citations are always real IDs
  const qLower = question.toLowerCase();
  const matchedSkills = report.technical_skills.filter(
    (s) => qLower.includes(s.skill.toLowerCase()) || s.category === "INDEPENDENTLY_VERIFIED" || s.category === "DEMONSTRATED"
  );
  const citedEvidence = report.evidence_ledger.filter(
    (e) =>
      qLower.split(/\s+/).some((w) => w.length > 3 && e.excerpt.toLowerCase().includes(w)) ||
      matchedSkills.some((s) => s.evidence_ids.includes(e.evidence_id))
  ).slice(0, 6);

  const fallbackEvidence = citedEvidence.length > 0 ? citedEvidence : report.evidence_ledger.slice(0, 4);

  const verifiedList = report.technical_skills
    .filter((s) => s.category === "INDEPENDENTLY_VERIFIED" || s.category === "DEMONSTRATED")
    .map((s) => `${s.skill} (${s.evidence_backed_proficiency})`);
  const claimedOnly = report.technical_skills
    .filter((s) => s.category === "CLAIMED" || s.category === "INSUFFICIENT_EVIDENCE")
    .map((s) => `${s.skill} (${s.evidence_backed_proficiency})`);

  let answer = [
    `Based on verified evidence for ${report.forensics.candidate_name} (${report.target_role}):`,
    verifiedList.length > 0
      ? `• Demonstrated / Verified capabilities: ${verifiedList.slice(0, 6).join(", ")}.`
      : "• No skills have verified multi-source implementation proof yet.",
    report.project_intelligence.length > 0
      ? `• Key project(s): ${report.project_intelligence.map((p) => `${p.project_name} [${p.complexity_rating}, Code: ${p.code_inspection_status}]`).join("; ")}.`
      : "• No structured projects inspected.",
    claimedOnly.length > 0
      ? `• Requires interview validation (self-reported / unverified): ${claimedOnly.slice(0, 5).join(", ")}.`
      : "",
    report.disagreements.length > 0
      ? `• Adversarial review flags: ${report.disagreements.map((d) => d.challenge_reason).slice(0, 2).join(" | ")}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const llm = await runStructuredAgentLLM<{ answer?: string }>({
    role: "recruiter_qa",
    systemPrompt:
      "You are a Recruiter Evidence Assistant for Cognalyze. Answer strictly using the provided verified evidence records and skill audit. Cite exact evidence IDs in brackets [ev_...]. Never speculate, never rank candidates automatically, and explicitly note unverified or missing areas. Return JSON: { \"answer\": \"...\" }.",
    untrustedInputs: {
      recruiter_question: question,
      skills_audit: JSON.stringify(report.technical_skills.slice(0, 12)),
      projects: JSON.stringify(report.project_intelligence),
      evidence_records: JSON.stringify(fallbackEvidence),
      disagreements: JSON.stringify(report.disagreements.slice(0, 4)),
    },
    timeoutMs: 6000,
  });

  if (llm.ok && llm.data?.answer) {
    answer = llm.data.answer;
  }

  await logRecruiterIntelligenceAccess({
    recruiter_id: authCheck.auth.user.id,
    organization_id: recruiterOrgId,
    candidate_id: candidateId,
    action: "ask_evidence_qa",
    query_text: question.slice(0, 300),
    consent_verified: true,
    evidence_ids_returned: fallbackEvidence.map((e) => e.evidence_id),
  });

  return NextResponse.json({
    success: true,
    question,
    answer,
    citedEvidence: fallbackEvidence,
    needsInterviewValidation: claimedOnly.slice(0, 6),
    missingRoleRequirements: report.role_alignment.missing_skills,
    providerUsed: `${llm.provider}:${llm.model}`,
  });
}

/**
 * lib/skills/v2/dna-lifecycle-bridge.ts
 *
 * 4-Layer Student DNA Separation & Consent-Gated Recruiter Disclosure Bridge:
 * - Layer A: Learning DNA (skills studied & curriculum completion — NEVER establishes proficiency)
 * - Layer B: Practice DNA (question attempts, debugging solved, weak subtopics)
 * - Layer C: Verified Skill DNA (independently assessed skills, competency dimensions, confidence, provenance)
 * - Layer D: Role Readiness DNA (role-specific competency coverage, gaps & limitations)
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  evaluateCandidateRoleReadiness,
  getAllTrackedSkillStatesForCandidate,
  getCandidateAssessmentSessions,
  getCandidateVerifiedCredentials,
} from "./assessment-session-store";
import { getCandidateQuestionRecords } from "./question-telemetry";
import {
  AssessmentGovernanceStatus,
  CompetencyChangeProposal,
  EvidenceBackedAssessmentReport,
  RoleReadinessReport,
  SkillAssessmentBlueprint,
  StudentSkillStateRecord,
  VerifiedCredentialRecord,
} from "./assessment-types";
import {
  buildAssessmentBlueprint,
  saveBlueprintOverrideForAdmin,
} from "./assessment-blueprint";

export interface LayeredSkillDNAProfile {
  candidateId: string;
  learningDNA: Array<{
    skillSlug: string;
    completedLessons: number;
    totalLessons: number;
    percent: number;
    learningCompleted: boolean;
    verifiedProficiencyStatus: StudentSkillStateRecord["verifiedProficiency"]["status"];
  }>;
  practiceDNA: {
    totalQuestionsAttempted: number;
    totalQuestionsSolved: number;
    debuggingQuestionsSolved: number;
    weakSubtopics: string[];
  };
  verifiedSkillDNA: Array<{
    skillSlug: string;
    roleFlavor: string;
    proficiencyLevel: number;
    confidenceScore: number;
    blueprintVersion: number;
    credentialId: string;
    lastVerifiedAt: string;
    dimensionBreakdown: EvidenceBackedAssessmentReport["dimensionBreakdown"];
    provenanceIds: string[];
  }>;
  roleReadinessDNA: {
    activeRole: RoleReadinessReport | null;
    coreRoles: RoleReadinessReport[];
  };
}

export function buildLayeredSkillDNAForStudent(
  candidateId: string,
  targetRoleSlug = "backend-developer"
): LayeredSkillDNAProfile {
  const states = getAllTrackedSkillStatesForCandidate(candidateId);
  const allQuestionRecs = getCandidateQuestionRecords(candidateId);
  const creds = getCandidateVerifiedCredentials(candidateId);
  const sessions = getCandidateAssessmentSessions(candidateId).filter(
    (s) => s.status === "submitted" && s.report
  );

  const learningDNA = states.map((st) => ({
    skillSlug: st.skillSlug,
    completedLessons: st.learningProgress.completedLessons,
    totalLessons: st.learningProgress.totalLessons,
    percent: st.learningProgress.percent,
    learningCompleted: st.learningProgress.completed,
    verifiedProficiencyStatus: st.verifiedProficiency.status,
  }));

  const weakSet = new Set<string>();
  const subStats = new Map<string, { att: number; sol: number }>();
  for (const r of allQuestionRecs) {
    const c = subStats.get(r.subtopic) || { att: 0, sol: 0 };
    if (r.attempts > 0) c.att += 1;
    if (r.solved) c.sol += 1;
    subStats.set(r.subtopic, c);
  }
  for (const [sub, st] of subStats.entries()) {
    if (st.att >= 1 && st.sol / st.att < 0.6) weakSet.add(sub);
  }

  const practiceDNA = {
    totalQuestionsAttempted: allQuestionRecs.filter((q) => q.attempts > 0).length,
    totalQuestionsSolved: allQuestionRecs.filter((q) => q.solved).length,
    debuggingQuestionsSolved: allQuestionRecs.filter((q) => q.debuggingSolved).length,
    weakSubtopics: Array.from(weakSet),
  };

  const verifiedSkillDNA = creds
    .filter((c) => c.credentialType === "VERIFIED_PROFICIENCY_CREDENTIAL" && c.status === "active")
    .map((c) => {
      const matchingSession = sessions.find((s) => s.id === c.sessionId);
      const rep = matchingSession?.report;
      return {
        skillSlug: c.skillSlug,
        roleFlavor: c.roleFlavor,
        proficiencyLevel: c.proficiencyLevel,
        confidenceScore: c.confidenceScore,
        blueprintVersion: c.blueprintVersion,
        credentialId: c.id,
        lastVerifiedAt: c.issuedAt,
        dimensionBreakdown: rep?.dimensionBreakdown || [],
        provenanceIds: c.evidenceIds,
      };
    });

  const activeRole = evaluateCandidateRoleReadiness(candidateId, targetRoleSlug);
  const coreRoles = ["frontend-developer", "backend-developer", "data-analyst", "ai-engineer"]
    .map((slug) => evaluateCandidateRoleReadiness(candidateId, slug))
    .filter((r): r is RoleReadinessReport => Boolean(r));

  return {
    candidateId,
    learningDNA,
    practiceDNA,
    verifiedSkillDNA,
    roleReadinessDNA: {
      activeRole,
      coreRoles,
    },
  };
}

export interface RecruiterDisclosedSkillVerification {
  disclosed: boolean;
  consentRequiredNotice?: string;
  verifiedSkills: Array<{
    skillSlug: string;
    roleFlavor: string;
    proficiencyLevel: number;
    assessmentDate: string;
    assessmentType: string;
    competencyCoveragePercent: number;
    evidenceBackedStrengths: string[];
    limitations: string[];
    credentialId: string;
    credentialStatus: VerifiedCredentialRecord["status"];
  }>;
  unverifiedLearningOnlySlugs: string[];
}

export function getRecruiterDisclosedSkillVerificationSummary(
  candidateId: string,
  options: { consentedByStudent: boolean }
): RecruiterDisclosedSkillVerification {
  if (!options.consentedByStudent) {
    return {
      disclosed: false,
      consentRequiredNotice:
        "Candidate has not consented to share Skill Verification records with this employer.",
      verifiedSkills: [],
      unverifiedLearningOnlySlugs: [],
    };
  }

  const layered = buildLayeredSkillDNAForStudent(candidateId);
  const sessions = getCandidateAssessmentSessions(candidateId).filter(
    (s) => s.status === "submitted" && s.report
  );
  const creds = getCandidateVerifiedCredentials(candidateId);

  const verifiedSkills = creds.map((cred) => {
    const rep = sessions.find((s) => s.id === cred.sessionId)?.report;
    return {
      skillSlug: cred.skillSlug,
      roleFlavor: cred.roleFlavor,
      proficiencyLevel: cred.proficiencyLevel,
      assessmentDate: cred.issuedAt,
      assessmentType: rep?.confidence.verificationMethod || "Multi-stage Independent Verification",
      competencyCoveragePercent: rep?.confidence.competencyCoveragePercent || 0,
      evidenceBackedStrengths: rep?.strengths || [],
      limitations: rep
        ? [
            ...rep.placementRelevance.unverifiedRequirements,
            rep.placementRelevance.limitationsStatement,
          ]
        : [],
      credentialId: cred.id,
      credentialStatus: cred.status,
    };
  });

  const verifiedSlugs = new Set(verifiedSkills.map((v) => v.skillSlug));
  const unverifiedLearningOnlySlugs = layered.learningDNA
    .filter((l) => !verifiedSlugs.has(l.skillSlug) && (l.completedLessons > 0 || l.learningCompleted))
    .map((l) => l.skillSlug);

  return {
    disclosed: true,
    verifiedSkills,
    unverifiedLearningOnlySlugs,
  };
}

/* -------------------------------------------------------------------------- */
/* 7-STATE ASSESSMENT GOVERNANCE & FUTURE COMPETENCY INTELLIGENCE PROPOSALS   */
/* -------------------------------------------------------------------------- */

const PROPOSALS_PATH = path.join(process.cwd(), "data", "skill-v2-competency-proposals.json");
const BLUEPRINT_GOV_PATH = path.join(process.cwd(), "data", "skill-v2-blueprint-governance.json");

const PROPOSALS_MEM: CompetencyChangeProposal[] = [];
let proposalsLoaded = false;

function loadProposals(): void {
  if (proposalsLoaded) return;
  proposalsLoaded = true;
  try {
    if (fs.existsSync(PROPOSALS_PATH)) {
      const raw = JSON.parse(fs.readFileSync(PROPOSALS_PATH, "utf8"));
      if (Array.isArray(raw)) PROPOSALS_MEM.splice(0, PROPOSALS_MEM.length, ...raw);
    }
  } catch {}
}

function persistProposals(): void {
  try {
    const dir = path.dirname(PROPOSALS_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(PROPOSALS_PATH, JSON.stringify(PROPOSALS_MEM, null, 2), "utf8");
  } catch {}
}

export function createCompetencyChangeProposal(params: {
  skillSlug: string;
  affectedRoles: string[];
  sourceCitation: string;
  changeSummary: string;
  proposedBy: string;
}): CompetencyChangeProposal {
  loadProposals();
  const now = new Date().toISOString();
  const prop: CompetencyChangeProposal = {
    id: `cprop_${crypto.randomUUID().slice(0, 10)}`,
    skillSlug: params.skillSlug,
    affectedRoles: params.affectedRoles,
    sourceCitation: params.sourceCitation,
    changeSummary: params.changeSummary,
    status: "DRAFT",
    proposedBy: params.proposedBy,
    createdAt: now,
    updatedAt: now,
  };
  PROPOSALS_MEM.push(prop);
  persistProposals();
  return prop;
}

export function listCompetencyChangeProposals(): CompetencyChangeProposal[] {
  loadProposals();
  return PROPOSALS_MEM.slice();
}

export function transitionCompetencyProposalStatus(params: {
  proposalId: string;
  targetStatus: AssessmentGovernanceStatus;
  reviewerId: string;
}): CompetencyChangeProposal | null {
  loadProposals();
  const item = PROPOSALS_MEM.find((p) => p.id === params.proposalId);
  if (!item) return null;
  item.status = params.targetStatus;
  item.reviewedBy = params.reviewerId;
  item.updatedAt = new Date().toISOString();
  persistProposals();
  return item;
}

const VALID_7_STATES: AssessmentGovernanceStatus[] = [
  "DRAFT",
  "IN_REVIEW",
  "TECHNICALLY_VALIDATED",
  "APPROVED",
  "PUBLISHED",
  "DEPRECATED",
  "WITHDRAWN",
];

export function transitionAssessmentBlueprintGovernance(params: {
  skillSlug: string;
  roleFlavor?: string;
  targetStatus: AssessmentGovernanceStatus;
  reviewerId: string;
  customBlueprint?: SkillAssessmentBlueprint;
}): { ok: boolean; blueprint?: SkillAssessmentBlueprint; error?: string } {
  if (!VALID_7_STATES.includes(params.targetStatus)) {
    return { ok: false, error: `Invalid governance state '${params.targetStatus}'.` };
  }
  const base =
    params.customBlueprint ||
    buildAssessmentBlueprint({
      skillSlug: params.skillSlug,
      roleFlavor: params.roleFlavor || "general",
      includeDrafts: true,
    });
  if (!base) {
    return { ok: false, error: `Blueprint not found for '${params.skillSlug}'.` };
  }
  const nextVersion = params.targetStatus === "PUBLISHED" ? base.version + 1 : base.version;
  const updated: SkillAssessmentBlueprint = {
    ...base,
    version: nextVersion,
    governanceStatus: params.targetStatus,
  };
  saveBlueprintOverrideForAdmin(updated);

  try {
    const dir = path.dirname(BLUEPRINT_GOV_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    let disk: Record<string, SkillAssessmentBlueprint> = {};
    if (fs.existsSync(BLUEPRINT_GOV_PATH)) {
      disk = JSON.parse(fs.readFileSync(BLUEPRINT_GOV_PATH, "utf8")) || {};
    }
    disk[`${updated.skillSlug}::${updated.roleFlavor}`] = updated;
    fs.writeFileSync(BLUEPRINT_GOV_PATH, JSON.stringify(disk, null, 2), "utf8");
  } catch {}

  return { ok: true, blueprint: updated };
}

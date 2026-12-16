/**
 * lib/skills/v2/assessment-session-store.ts
 *
 * Durable Candidate-Isolated Independent Assessment Session Engine &
 * Strict 10-State Skill Lifecycle Store.
 *
 * Enforces non-negotiable principles:
 * - Course/lesson completion NEVER creates Verified Proficiency.
 * - Client cannot self-mark VERIFIED or tamper with scores.
 * - Autosaves in-progress stages & recovers cleanly across network interruptions.
 * - Idempotent final submission evaluates all stages, issues Verified Proficiency Credentials,
 *   and updates Student DNA Tier 6 verified evidence strictly on server pass.
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { getSkillBySlug, resolveSkillSlug, V2_SKILLS } from "./catalog";
import { getUniversalWorkspacePackage } from "./packages/registry";
import { getCandidateQuestionRecords } from "./question-telemetry";
import {
  getCandidateSkillEvidenceRecords,
  recordV2SkillEvidence,
} from "./evidence-ledger";
import {
  buildAssessmentBlueprint,
  getRoleCompetencyMatrix,
  sanitizeBlueprintForClient,
} from "./assessment-blueprint";
import { evaluateAssessmentSubmission } from "./scoring-engine";
import {
  ClientSafeAssessmentStage,
  EvidenceBackedAssessmentReport,
  IntegrityEventRecord,
  RoleReadinessReport,
  SkillAssessmentBlueprint,
  SkillVerificationState,
  StageSubmissionAnswer,
  StudentSkillStateRecord,
  VerifiedCredentialRecord,
} from "./assessment-types";
import { AdaptiveSkillLevel } from "./visual-types";
import { publishStudentIntelligenceEvent } from "@/lib/intelligence/unified-student-os";

export interface StoredAssessmentSession {
  id: string;
  candidateId: string;
  skillSlug: string;
  roleFlavor: string;
  blueprintId: string;
  blueprintVersion: number;
  status: "in_progress" | "submitted" | "abandoned" | "expired";
  blueprintSnapshot: SkillAssessmentBlueprint;
  savedResponses: Record<string, StageSubmissionAnswer>;
  accommodations: {
    untimedMode?: boolean;
    largeText?: boolean;
    reducedMotion?: boolean;
  };
  integrityEvents: IntegrityEventRecord[];
  report?: EvidenceBackedAssessmentReport;
  startedAt: string;
  lastSavedAt: string;
  submittedAt?: string;
}

export interface ClientSafeSessionView {
  id: string;
  candidateId: string;
  skillSlug: string;
  roleFlavor: string;
  blueprintId: string;
  blueprintVersion: number;
  status: "in_progress" | "submitted" | "abandoned" | "expired";
  stages: ClientSafeAssessmentStage[];
  savedResponses: Record<string, StageSubmissionAnswer>;
  accommodations: StoredAssessmentSession["accommodations"];
  integrityEventsCount: number;
  report?: EvidenceBackedAssessmentReport;
  startedAt: string;
  lastSavedAt: string;
  submittedAt?: string;
}

const SESSIONS_PATH = path.join(process.cwd(), "data", "skill-v2-assessment-sessions.json");
const CREDENTIALS_PATH = path.join(process.cwd(), "data", "skill-v2-credentials.json");
const SKILL_STATES_PATH = path.join(process.cwd(), "data", "skill-v2-skill-states.json");

const SESSIONS_MEM = new Map<string, StoredAssessmentSession[]>();
const CREDENTIALS_MEM = new Map<string, VerifiedCredentialRecord[]>();
const SKILL_LEARNING_MEM = new Map<string, Record<string, { completedLessonSlugs: string[]; updatedAt: string }>>();

let loaded = false;

function loadAllStores(): void {
  if (loaded) return;
  loaded = true;
  try {
    if (fs.existsSync(SESSIONS_PATH)) {
      const raw = JSON.parse(fs.readFileSync(SESSIONS_PATH, "utf8"));
      if (raw && typeof raw === "object") {
        for (const [cid, list] of Object.entries(raw)) {
          if (Array.isArray(list)) SESSIONS_MEM.set(cid, list as StoredAssessmentSession[]);
        }
      }
    }
  } catch {}
  try {
    if (fs.existsSync(CREDENTIALS_PATH)) {
      const raw = JSON.parse(fs.readFileSync(CREDENTIALS_PATH, "utf8"));
      if (raw && typeof raw === "object") {
        for (const [cid, list] of Object.entries(raw)) {
          if (Array.isArray(list)) CREDENTIALS_MEM.set(cid, list as VerifiedCredentialRecord[]);
        }
      }
    }
  } catch {}
  try {
    if (fs.existsSync(SKILL_STATES_PATH)) {
      const raw = JSON.parse(fs.readFileSync(SKILL_STATES_PATH, "utf8"));
      if (raw && typeof raw === "object") {
        for (const [cid, map] of Object.entries(raw)) {
          if (map && typeof map === "object") {
            SKILL_LEARNING_MEM.set(
              cid,
              map as Record<string, { completedLessonSlugs: string[]; updatedAt: string }>
            );
          }
        }
      }
    }
  } catch {}
}

function persistSessions(): void {
  try {
    const dir = path.dirname(SESSIONS_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const out: Record<string, StoredAssessmentSession[]> = {};
    for (const [k, v] of SESSIONS_MEM.entries()) out[k] = v;
    fs.writeFileSync(SESSIONS_PATH, JSON.stringify(out, null, 2), "utf8");
  } catch {}
}

function persistCredentials(): void {
  try {
    const dir = path.dirname(CREDENTIALS_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const out: Record<string, VerifiedCredentialRecord[]> = {};
    for (const [k, v] of CREDENTIALS_MEM.entries()) out[k] = v;
    fs.writeFileSync(CREDENTIALS_PATH, JSON.stringify(out, null, 2), "utf8");
  } catch {}
}

function persistSkillLearning(): void {
  try {
    const dir = path.dirname(SKILL_STATES_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const out: Record<string, Record<string, { completedLessonSlugs: string[]; updatedAt: string }>> = {};
    for (const [k, v] of SKILL_LEARNING_MEM.entries()) out[k] = v;
    fs.writeFileSync(SKILL_STATES_PATH, JSON.stringify(out, null, 2), "utf8");
  } catch {}
}

export function sanitizeSessionForClient(session: StoredAssessmentSession): ClientSafeSessionView {
  const safeBp = sanitizeBlueprintForClient(session.blueprintSnapshot);
  return {
    id: session.id,
    candidateId: session.candidateId,
    skillSlug: session.skillSlug,
    roleFlavor: session.roleFlavor,
    blueprintId: session.blueprintId,
    blueprintVersion: session.blueprintVersion,
    status: session.status,
    stages: safeBp.stages,
    savedResponses: session.savedResponses,
    accommodations: session.accommodations,
    integrityEventsCount: session.integrityEvents.length,
    report: session.report,
    startedAt: session.startedAt,
    lastSavedAt: session.lastSavedAt,
    submittedAt: session.submittedAt,
  };
}

/**
 * Records pure curriculum learning completion (explicitly NEVER creates Verified Proficiency).
 */
export function recordLessonLearningProgress(params: {
  candidateId: string;
  skillSlug: string;
  lessonSlug: string;
}): void {
  loadAllStores();
  const slug = resolveSkillSlug(params.skillSlug);
  const map = SKILL_LEARNING_MEM.get(params.candidateId) || {};
  const existing = map[slug]?.completedLessonSlugs || [];
  if (!existing.includes(params.lessonSlug)) {
    existing.push(params.lessonSlug);
  }
  map[slug] = { completedLessonSlugs: existing, updatedAt: new Date().toISOString() };
  SKILL_LEARNING_MEM.set(params.candidateId, map);
  persistSkillLearning();
}

export function getCandidateAssessmentSessions(
  candidateId: string,
  skillSlug?: string
): StoredAssessmentSession[] {
  loadAllStores();
  const list = SESSIONS_MEM.get(candidateId) || [];
  if (!skillSlug) return list;
  const resolved = resolveSkillSlug(skillSlug);
  return list.filter((s) => s.skillSlug === resolved);
}

export function getCandidateVerifiedCredentials(
  candidateId: string,
  skillSlug?: string
): VerifiedCredentialRecord[] {
  loadAllStores();
  const list = CREDENTIALS_MEM.get(candidateId) || [];
  if (!skillSlug) return list;
  const resolved = resolveSkillSlug(skillSlug);
  return list.filter((c) => c.skillSlug === resolved && c.status === "active");
}

export function computeStudentSkillStateRecord(
  candidateId: string,
  skillSlug: string
): StudentSkillStateRecord {
  loadAllStores();
  const slug = resolveSkillSlug(skillSlug);
  const skill = getSkillBySlug(slug);
  const title = skill?.title || slug;
  const pkg = getUniversalWorkspacePackage(slug);
  const totalLessons = Math.max(1, pkg?.lessons.length || 1);

  const learningMap = SKILL_LEARNING_MEM.get(candidateId) || {};
  const learningLessons = new Set(learningMap[slug]?.completedLessonSlugs || []);
  const evidenceRecords = getCandidateSkillEvidenceRecords(candidateId, slug);
  for (const ev of evidenceRecords) {
    if (ev.verifiedOnServer && ev.evidenceTier >= 2 && ev.referenceId.startsWith("complete:")) {
      learningLessons.add(ev.referenceId.slice("complete:".length));
    }
  }
  const completedLessons = Math.min(totalLessons, learningLessons.size);
  const learningPct = Math.round((completedLessons / totalLessons) * 100);
  const learningCompleted = completedLessons >= totalLessons;

  const qTelemetry = getCandidateQuestionRecords(candidateId, slug);
  const questionsAttempted = qTelemetry.filter((q) => q.attempts > 0).length;
  const questionsSolved = qTelemetry.filter((q) => q.solved).length;
  const debuggingSolved = qTelemetry.filter((q) => q.debuggingSolved).length;
  const exercisesVerified = evidenceRecords.filter(
    (e) => e.verifiedOnServer && e.evidenceTier >= 3 && e.evidenceTier <= 5
  ).length;

  const sessions = getCandidateAssessmentSessions(candidateId, slug);
  const latestSession = sessions[sessions.length - 1];
  const submittedReports = sessions
    .filter((s) => s.status === "submitted" && s.report)
    .map((s) => s.report!);
  const latestSubmitted = submittedReports[submittedReports.length - 1];
  const activeCred = getCandidateVerifiedCredentials(candidateId, slug)[0];

  let lifecycleState: SkillVerificationState = "NOT_STARTED";
  let profStatus: StudentSkillStateRecord["verifiedProficiency"]["status"] = "NOT_ESTABLISHED";
  let profLevel: AdaptiveSkillLevel | null = null;
  let confidenceScore: number | null = null;

  if (activeCred && latestSubmitted?.outcome === "VERIFIED") {
    lifecycleState = "VERIFIED";
    profStatus = "ESTABLISHED";
    profLevel = activeCred.proficiencyLevel;
    confidenceScore = activeCred.confidenceScore;
  } else if (latestSession?.status === "in_progress") {
    lifecycleState = "ASSESSMENT_IN_PROGRESS";
    profStatus = "NOT_ESTABLISHED";
  } else if (latestSubmitted?.outcome === "NEEDS_IMPROVEMENT") {
    lifecycleState = "NEEDS_IMPROVEMENT";
    profStatus = "INSUFFICIENT_EVIDENCE";
    confidenceScore = latestSubmitted.confidence.overallConfidenceScore;
  } else if (latestSubmitted?.outcome === "INSUFFICIENT_EVIDENCE") {
    lifecycleState = "ASSESSMENT_COMPLETED";
    profStatus = "INSUFFICIENT_EVIDENCE";
  } else if (learningCompleted && (questionsSolved >= 2 || exercisesVerified >= 1)) {
    lifecycleState = "READY_FOR_ASSESSMENT";
  } else if (learningCompleted) {
    lifecycleState = "LEARNING_COMPLETED";
  } else if (questionsAttempted > 0) {
    lifecycleState = completedLessons > 0 ? "PRACTICE_IN_PROGRESS" : "PRACTICE_IN_PROGRESS";
  } else if (completedLessons > 0 || evidenceRecords.length > 0) {
    lifecycleState = "LEARNING_IN_PROGRESS";
  }

  const learningLabel = learningCompleted
    ? `${title} — Learning Completed`
    : completedLessons > 0
    ? `${title} — Learning In Progress (${learningPct}%)`
    : `${title} — Learning Not Started`;

  const verificationLabel =
    lifecycleState === "VERIFIED"
      ? `${title} — Independently Verified (Level ${profLevel})`
      : lifecycleState === "ASSESSMENT_IN_PROGRESS"
      ? `${title} — Assessment In Progress`
      : lifecycleState === "NEEDS_IMPROVEMENT"
      ? `${title} — Reassessment Recommended`
      : `${title} — Independent Verification Pending`;

  const proficiencyLabel =
    profStatus === "ESTABLISHED" && profLevel !== null
      ? `${title} — Verified Proficiency: Level ${profLevel}`
      : profStatus === "INSUFFICIENT_EVIDENCE"
      ? `${title} — Verified Proficiency: INSUFFICIENT_EVIDENCE`
      : `${title} — Verified Proficiency: Not Established`;

  return {
    candidateId,
    skillSlug: slug,
    lifecycleState,
    learningProgress: {
      completedLessons,
      totalLessons,
      percent: learningPct,
      completed: learningCompleted,
    },
    practiceProgress: {
      questionsAttempted,
      questionsSolved,
      debuggingSolved,
      exercisesVerified,
    },
    assessmentStatus: {
      attemptsCount: sessions.length,
      latestSessionId: latestSession?.id,
      latestSessionStatus: latestSession?.status,
      latestBlueprintVersion: latestSession?.blueprintVersion,
      latestSubmittedAt: latestSubmitted?.completedAt,
    },
    verifiedProficiency: {
      status: profStatus,
      level: profLevel,
      label: proficiencyLabel,
      confidenceScore,
      credentialId: activeCred?.id,
      verifiedAt: activeCred?.issuedAt,
      roleFlavor: activeCred?.roleFlavor,
    },
    displayLabels: {
      learningLabel,
      verificationLabel,
      proficiencyLabel,
    },
    updatedAt: new Date().toISOString(),
  };
}

export function startIndependentAssessmentSession(params: {
  candidateId: string;
  skillSlug: string;
  roleFlavor?: string;
  accommodations?: StoredAssessmentSession["accommodations"];
}): { ok: true; session: StoredAssessmentSession } | { ok: false; error: string } {
  loadAllStores();
  const slug = resolveSkillSlug(params.skillSlug);
  const existingInProgress = getCandidateAssessmentSessions(params.candidateId, slug).find(
    (s) => s.status === "in_progress" && s.roleFlavor === (params.roleFlavor || "general").toLowerCase()
  );
  if (existingInProgress) {
    return { ok: true, session: existingInProgress };
  }

  const blueprint = buildAssessmentBlueprint({
    skillSlug: slug,
    roleFlavor: params.roleFlavor || "general",
  });
  if (!blueprint) {
    return { ok: false, error: `No published assessment blueprint found for '${slug}'.` };
  }

  const now = new Date().toISOString();
  const session: StoredAssessmentSession = {
    id: `asess_${crypto.randomUUID().slice(0, 12)}`,
    candidateId: params.candidateId,
    skillSlug: slug,
    roleFlavor: blueprint.roleFlavor,
    blueprintId: blueprint.id,
    blueprintVersion: blueprint.version,
    status: "in_progress",
    blueprintSnapshot: blueprint,
    savedResponses: {},
    accommodations: params.accommodations || {},
    integrityEvents: [],
    startedAt: now,
    lastSavedAt: now,
  };

  const list = SESSIONS_MEM.get(params.candidateId) || [];
  list.push(session);
  SESSIONS_MEM.set(params.candidateId, list);
  persistSessions();
  return { ok: true, session };
}

export function autosaveAssessmentStage(params: {
  candidateId: string;
  sessionId: string;
  answers: StageSubmissionAnswer[];
}): { ok: true; session: StoredAssessmentSession } | { ok: false; error: string } {
  loadAllStores();
  const list = SESSIONS_MEM.get(params.candidateId) || [];
  const session = list.find((s) => s.id === params.sessionId);
  if (!session) return { ok: false, error: "Assessment session not found." };
  if (session.status !== "in_progress") {
    return { ok: false, error: "Cannot edit a submitted assessment session." };
  }

  for (const ans of params.answers) {
    session.savedResponses[ans.taskId] = ans;
  }
  session.lastSavedAt = new Date().toISOString();
  persistSessions();
  return { ok: true, session };
}

export function logSessionIntegrityEvent(params: {
  candidateId: string;
  sessionId: string;
  eventType: IntegrityEventRecord["eventType"];
  detail?: string;
}): { ok: true; eventsCount: number } | { ok: false; error: string } {
  loadAllStores();
  const list = SESSIONS_MEM.get(params.candidateId) || [];
  const session = list.find((s) => s.id === params.sessionId);
  if (!session) return { ok: false, error: "Assessment session not found." };
  if (session.status !== "in_progress") return { ok: true, eventsCount: session.integrityEvents.length };

  session.integrityEvents.push({
    id: `int_${crypto.randomUUID().slice(0, 10)}`,
    eventType: params.eventType,
    detail: params.detail?.slice(0, 200),
    occurredAt: new Date().toISOString(),
  });
  persistSessions();
  return { ok: true, eventsCount: session.integrityEvents.length };
}

export async function submitIndependentAssessmentSession(params: {
  candidateId: string;
  sessionId: string;
  finalAnswers?: StageSubmissionAnswer[];
}): Promise<
  | { ok: true; session: StoredAssessmentSession; report: EvidenceBackedAssessmentReport }
  | { ok: false; error: string }
> {
  loadAllStores();
  const list = SESSIONS_MEM.get(params.candidateId) || [];
  const session = list.find((s) => s.id === params.sessionId);
  if (!session) return { ok: false, error: "Assessment session not found." };

  // Idempotent return if already submitted
  if (session.status === "submitted" && session.report) {
    return { ok: true, session, report: session.report };
  }

  if (params.finalAnswers) {
    for (const ans of params.finalAnswers) {
      session.savedResponses[ans.taskId] = ans;
    }
  }

  const evalRes = await evaluateAssessmentSubmission({
    sessionId: session.id,
    candidateId: params.candidateId,
    blueprint: session.blueprintSnapshot,
    answersByTaskId: session.savedResponses,
    integrityEvents: session.integrityEvents,
  });

  session.status = "submitted";
  session.submittedAt = evalRes.report.completedAt;
  session.lastSavedAt = evalRes.report.completedAt;
  session.report = evalRes.report;
  persistSessions();

  // Issue Verified Proficiency Credential strictly when eligible & verified
  if (evalRes.outcome === "VERIFIED" && evalRes.report.credentialEligibility.eligible && evalRes.verifiedLevel !== null) {
    const creds = CREDENTIALS_MEM.get(params.candidateId) || [];
    for (const prev of creds) {
      if (prev.skillSlug === session.skillSlug && prev.roleFlavor === session.roleFlavor && prev.status === "active") {
        prev.status = "superseded";
      }
    }
    const cred: VerifiedCredentialRecord = {
      id: evalRes.report.credentialEligibility.credentialId || `cred_${crypto.randomUUID().slice(0, 12)}`,
      candidateId: params.candidateId,
      skillSlug: session.skillSlug,
      roleFlavor: session.roleFlavor,
      credentialType: "VERIFIED_PROFICIENCY_CREDENTIAL",
      proficiencyLevel: evalRes.verifiedLevel,
      blueprintVersion: session.blueprintVersion,
      sessionId: session.id,
      confidenceScore: evalRes.report.confidence.overallConfidenceScore,
      evidenceIds: evalRes.report.practicalEvaluation.executionProvenanceIds.length > 0
        ? evalRes.report.practicalEvaluation.executionProvenanceIds
        : [session.id],
      issuedAt: evalRes.report.completedAt,
      status: "active",
    };
    creds.push(cred);
    CREDENTIALS_MEM.set(params.candidateId, creds);
    persistCredentials();

    // Propagate verified assessment mastery into Student DNA Evidence Ledger (Tier 6 Verified Assessment)
    const ev = await recordV2SkillEvidence({
      candidateId: params.candidateId,
      skillSlug: session.skillSlug,
      evidenceTier: 6,
      sourceModule: "skills_v2_independent_assessment",
      referenceId: session.id,
      score: evalRes.report.overallScorePercent,
      verifiedOnServer: true,
      metadata: {
        roleFlavor: session.roleFlavor,
        verifiedLevel: evalRes.verifiedLevel,
        confidenceScore: evalRes.report.confidence.overallConfidenceScore,
        blueprintVersion: session.blueprintVersion,
        credentialId: cred.id,
      },
    });
    if (ev.recorded) {
      await publishStudentIntelligenceEvent({
        studentId: params.candidateId,
        eventType: "skill_v2_verified",
        sourceModule: "skills_v2_independent_assessment",
        idempotencyKey: `skillassess:${params.candidateId}:${session.id}`,
        payload: {
          skillSlug: session.skillSlug,
          evidenceTier: 6,
          score: evalRes.report.overallScorePercent,
          verifiedLevel: evalRes.verifiedLevel,
          credentialId: cred.id,
          syncedToDna: ev.syncedToDna,
        },
      }).catch(() => null);
    }
  }

  return { ok: true, session, report: evalRes.report };
}

export function evaluateCandidateRoleReadiness(
  candidateId: string,
  roleSlugOrPathway: string
): RoleReadinessReport | null {
  const matrix = getRoleCompetencyMatrix(roleSlugOrPathway);
  if (!matrix) return null;

  let weightedCovered = 0;
  let totalWeight = 0;
  let mandatorySatisfied = 0;
  let mandatoryTotal = 0;
  const missingMandatorySkills: string[] = [];

  const rows = matrix.requirements.map((req) => {
    const state = computeStudentSkillStateRecord(candidateId, req.skillSlug);
    const verifiedLvl = state.verifiedProficiency.status === "ESTABLISHED"
      ? state.verifiedProficiency.level ?? -1
      : -1;
    const satisfied = verifiedLvl >= req.minimumVerifiedLevel;

    if (req.isMandatory) {
      mandatoryTotal += 1;
      if (satisfied) mandatorySatisfied += 1;
      else missingMandatorySkills.push(req.skillTitle);
    }
    totalWeight += req.weightPercent;
    if (satisfied) {
      weightedCovered += req.weightPercent;
    } else if (state.learningProgress.completed) {
      // Learning completion contributes 0 to verified readiness, explicitly explained
      weightedCovered += 0;
    }

    return {
      requirement: req,
      state,
      satisfied,
      gapReason: satisfied
        ? undefined
        : state.learningProgress.completed
        ? `Learning completed, but Independent Verification Level >= ${req.minimumVerifiedLevel} is still required.`
        : `Requires independent verified proficiency at Level ${req.minimumVerifiedLevel}+.`,
    };
  });

  const overallReadinessPercent = totalWeight > 0 ? Math.round((weightedCovered / totalWeight) * 100) : 0;
  const mandatoryCoveragePercent =
    mandatoryTotal > 0 ? Math.round((mandatorySatisfied / mandatoryTotal) * 100) : 0;

  let readinessStatus: RoleReadinessReport["readinessStatus"] = "NOT_READY";
  if (mandatoryTotal > 0 && mandatorySatisfied === mandatoryTotal && overallReadinessPercent >= 80) {
    readinessStatus = "ROLE_READY_WITH_EVIDENCE";
  } else if (mandatorySatisfied > 0 || overallReadinessPercent > 0) {
    readinessStatus = "PARTIAL_VERIFIED";
  } else if (rows.some((r) => r.state.learningProgress.completed || r.state.practiceProgress.questionsAttempted > 0)) {
    readinessStatus = "INSUFFICIENT_EVIDENCE";
  }

  return {
    roleSlug: matrix.roleSlug,
    roleTitle: matrix.roleTitle,
    candidateId,
    mandatoryCoveragePercent,
    overallReadinessPercent,
    readinessStatus,
    requirements: rows,
    missingMandatorySkills,
    limitationsNote:
      "Role readiness measures verified coverage on Cognalyze assessment blueprints only. Learning completion alone never counts as verified proficiency, and passing does not guarantee job placement.",
  };
}

export function getAllTrackedSkillStatesForCandidate(candidateId: string): StudentSkillStateRecord[] {
  loadAllStores();
  const touchedSlugs = new Set<string>();
  const learnMap = SKILL_LEARNING_MEM.get(candidateId) || {};
  for (const s of Object.keys(learnMap)) touchedSlugs.add(s);
  for (const s of getCandidateAssessmentSessions(candidateId)) touchedSlugs.add(s.skillSlug);
  for (const ev of getCandidateSkillEvidenceRecords(candidateId)) touchedSlugs.add(ev.skillSlug);
  for (const qt of getCandidateQuestionRecords(candidateId)) touchedSlugs.add(qt.skillSlug);

  return Array.from(touchedSlugs)
    .filter((slug) => Boolean(getSkillBySlug(slug)))
    .map((slug) => computeStudentSkillStateRecord(candidateId, slug));
}

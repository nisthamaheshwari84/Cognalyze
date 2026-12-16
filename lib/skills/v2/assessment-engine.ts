/**
 * lib/skills/v2/assessment-engine.ts
 *
 * Server-Verified Assessment Engine & Mastery-Based Remediation Loop:
 * - Supports Level 0 Diagnostic, Micro-Lesson Checkpoints, Module Assessments,
 *   Level Assessments, Final Skill Assessments, and Placement Assessments.
 * - Never overwrites historical student attempts (append-only log).
 * - Never exposes answer keys (`correctIndex`, `correctIndices`, `acceptedKeywords`) to clients.
 * - Computes targeted remediation weak concept tags + recommended lesson slugs on fail.
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import {
  AssessmentTierType,
  EvidenceTierNumber,
  LessonLanguage,
  QuizQuestionSpec,
  SkillAssessmentSpec,
} from "./types";
import { recordV2SkillEvidence } from "./evidence-ledger";
import { isSupabaseAvailable, supabaseAdmin } from "@/lib/supabase";

export interface SubmittedAssessmentAnswer {
  questionId: string;
  selectedIndex?: number;
  selectedIndices?: number[];
  textAnswer?: string;
}

export interface QuestionEvaluationDetail {
  questionId: string;
  isCorrect: boolean;
  conceptTag: string;
  remediationLessonSlug?: string;
  explanation: string;
}

export interface StudentAssessmentAttemptRecord {
  id: string;
  candidateId: string;
  skillSlug: string;
  assessmentId: string;
  assessmentType: AssessmentTierType;
  scorePercent: number;
  passed: boolean;
  exemptedModuleIds?: string[];
  weakConceptTags: string[];
  recommendedLessonSlugs: string[];
  questionResults: QuestionEvaluationDetail[];
  languageUsed: LessonLanguage;
  attemptedAt: string;
}

const ATTEMPTS_PATH = path.join(process.cwd(), "data", "skill-v2-assessment-attempts.json");
const ATTEMPTS_MEM = new Map<string, StudentAssessmentAttemptRecord[]>();
let attemptsLoaded = false;

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function loadAttempts(): void {
  if (attemptsLoaded) return;
  attemptsLoaded = true;
  try {
    if (fs.existsSync(ATTEMPTS_PATH)) {
      const raw = JSON.parse(fs.readFileSync(ATTEMPTS_PATH, "utf8"));
      if (raw && typeof raw === "object") {
        for (const [cid, list] of Object.entries(raw)) {
          if (Array.isArray(list)) {
            ATTEMPTS_MEM.set(cid, list as StudentAssessmentAttemptRecord[]);
          }
        }
      }
    }
  } catch {}
}

function persistAttempts(): void {
  try {
    const dir = path.dirname(ATTEMPTS_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const out: Record<string, StudentAssessmentAttemptRecord[]> = {};
    for (const [cid, list] of ATTEMPTS_MEM.entries()) {
      out[cid] = list;
    }
    fs.writeFileSync(ATTEMPTS_PATH, JSON.stringify(out, null, 2), "utf8");
  } catch {}
}

export function sanitizeAssessmentForClient(spec: SkillAssessmentSpec): SkillAssessmentSpec {
  return {
    ...spec,
    questions: spec.questions.map((q) => {
      const {
        correctIndex: _ci,
        correctIndices: _cis,
        acceptedKeywords: _kw,
        ...safeQuestion
      } = q;
      return safeQuestion;
    }),
  };
}

function evaluateSingleQuestion(
  q: QuizQuestionSpec,
  ans: SubmittedAssessmentAnswer | undefined,
  lang: LessonLanguage
): QuestionEvaluationDetail {
  let isCorrect = false;
  if (ans) {
    if (q.format === "multiple_select" && Array.isArray(q.correctIndices)) {
      const submittedSet = new Set((ans.selectedIndices || []).map(Number));
      const expectedSet = new Set(q.correctIndices);
      isCorrect =
        submittedSet.size === expectedSet.size &&
        Array.from(expectedSet).every((i) => submittedSet.has(i));
    } else if (
      (q.format === "fill_blank" ||
        q.format === "short_answer" ||
        q.format === "debugging") &&
      Array.isArray(q.acceptedKeywords) &&
      q.acceptedKeywords.length > 0 &&
      typeof q.correctIndex !== "number"
    ) {
      const normalized = String(ans.textAnswer || "").toLowerCase();
      const matched = q.acceptedKeywords.filter((kw) =>
        normalized.includes(kw.toLowerCase())
      );
      isCorrect =
        normalized.trim().length >= 3 &&
        matched.length >= Math.min(2, q.acceptedKeywords.length);
    } else if (typeof q.correctIndex === "number") {
      isCorrect = Number(ans.selectedIndex) === q.correctIndex;
    }
  }

  return {
    questionId: q.id,
    isCorrect,
    conceptTag: q.conceptTag,
    remediationLessonSlug: !isCorrect ? q.remediationLessonSlug : undefined,
    explanation: lang === "hinglish" ? q.explanationHinglish : q.explanationEn,
  };
}

export async function gradeAndRecordAssessment(params: {
  candidateId: string;
  skillSlug: string;
  assessment: SkillAssessmentSpec;
  answers: SubmittedAssessmentAnswer[];
  language?: LessonLanguage;
  diagnosticExemptionMap?: Record<string, string[]>; // questionId -> moduleIds exempted when answered right
}): Promise<{
  attempt: StudentAssessmentAttemptRecord;
  evidenceRecorded: boolean;
}> {
  loadAttempts();
  const lang: LessonLanguage = params.language === "hinglish" ? "hinglish" : "en";
  const ansById = new Map(params.answers.map((a) => [a.questionId, a]));

  const questionResults = params.assessment.questions.map((q) =>
    evaluateSingleQuestion(q, ansById.get(q.id), lang)
  );
  const correctCount = questionResults.filter((r) => r.isCorrect).length;
  const scorePercent =
    questionResults.length > 0
      ? Math.round((correctCount / questionResults.length) * 100)
      : 0;
  const passed = scorePercent >= params.assessment.passingPercent;

  const weakConceptTags = Array.from(
    new Set(questionResults.filter((r) => !r.isCorrect).map((r) => r.conceptTag))
  );
  const recommendedLessonSlugs = Array.from(
    new Set(
      questionResults
        .filter((r) => !r.isCorrect && Boolean(r.remediationLessonSlug))
        .map((r) => r.remediationLessonSlug!)
    )
  );

  // Level 0 diagnostic exemptions: grant module skip ONLY for proven competence
  const exemptedSet = new Set<string>();
  if (params.assessment.assessmentType === "diagnostic" && params.diagnosticExemptionMap) {
    for (const res of questionResults) {
      if (res.isCorrect) {
        const mods = params.diagnosticExemptionMap[res.questionId] || [];
        mods.forEach((m) => exemptedSet.add(m));
      }
    }
  }

  const attempt: StudentAssessmentAttemptRecord = {
    id: `att-${crypto.randomBytes(6).toString("hex")}`,
    candidateId: params.candidateId,
    skillSlug: params.skillSlug,
    assessmentId: params.assessment.id,
    assessmentType: params.assessment.assessmentType,
    scorePercent,
    passed,
    exemptedModuleIds: Array.from(exemptedSet),
    weakConceptTags,
    recommendedLessonSlugs,
    questionResults,
    languageUsed: lang,
    attemptedAt: new Date().toISOString(),
  };

  // Append-only persistence (never overwrite historical attempts)
  const history = ATTEMPTS_MEM.get(params.candidateId) || [];
  ATTEMPTS_MEM.set(params.candidateId, [...history, attempt]);
  persistAttempts();

  // Optional Supabase insert if UUID candidate & Supabase configured
  if ((await isSupabaseAvailable()) && UUID_REGEX.test(params.candidateId)) {
    try {
      await supabaseAdmin.from("student_assessment_attempts").insert({
        id: attempt.id,
        candidate_id: params.candidateId,
        skill_id: `skill-${params.skillSlug}`,
        assessment_id: params.assessment.id,
        assessment_type: params.assessment.assessmentType,
        score_percent: scorePercent,
        passed,
        weak_concept_tags: weakConceptTags,
        recommended_lesson_slugs: recommendedLessonSlugs,
        submitted_answers: params.answers,
        language_used: lang,
        attempted_at: attempt.attemptedAt,
      });
    } catch {}
  }

  // Record verified evidence tier strictly when server verification passed
  let evidenceRecorded = false;
  if (passed) {
    const tierByType: Record<AssessmentTierType, EvidenceTierNumber> = {
      diagnostic: 2,
      checkpoint: 2,
      module: 5,
      level: 5,
      final: 6,
      placement: 6,
    };
    await recordV2SkillEvidence({
      candidateId: params.candidateId,
      skillSlug: params.skillSlug,
      evidenceTier: tierByType[params.assessment.assessmentType],
      sourceModule: `skills_v2_${params.assessment.assessmentType}_assessment`,
      referenceId: `${params.assessment.id}:${attempt.id}`,
      score: scorePercent,
      verifiedOnServer: true,
      metadata: {
        assessmentType: params.assessment.assessmentType,
        weakConceptTags,
      },
    });
    evidenceRecorded = true;
  }

  return { attempt, evidenceRecorded };
}

export function getCandidateAssessmentHistory(
  candidateId: string,
  skillSlug?: string
): StudentAssessmentAttemptRecord[] {
  loadAttempts();
  const list = ATTEMPTS_MEM.get(candidateId) || [];
  return skillSlug ? list.filter((a) => a.skillSlug === skillSlug) : list;
}

export function computeCandidateUnlockedState(
  candidateId: string,
  skillSlug: string
): {
  passedAssessmentIds: string[];
  exemptedModuleIds: string[];
  weakConceptTags: string[];
  recommendedLessonSlugs: string[];
} {
  const history = getCandidateAssessmentHistory(candidateId, skillSlug);
  const passedIds = new Set<string>();
  const exemptedIds = new Set<string>();
  const latestWeak = new Set<string>();
  const latestRemediation = new Set<string>();

  for (const att of history) {
    if (att.passed) {
      passedIds.add(att.assessmentId);
    }
    (att.exemptedModuleIds || []).forEach((m) => exemptedIds.add(m));
  }

  // Surface unresolved remediation from most recent failed attempts whose assessment hasn't subsequently passed
  for (const att of history) {
    if (!att.passed && !passedIds.has(att.assessmentId)) {
      att.weakConceptTags.forEach((w) => latestWeak.add(w));
      att.recommendedLessonSlugs.forEach((r) => latestRemediation.add(r));
    }
  }

  return {
    passedAssessmentIds: Array.from(passedIds),
    exemptedModuleIds: Array.from(exemptedIds),
    weakConceptTags: Array.from(latestWeak),
    recommendedLessonSlugs: Array.from(latestRemediation),
  };
}

export interface CandidateRemediationQueueItem {
  skillSlug: string;
  assessmentId: string;
  assessmentType: AssessmentTierType;
  scorePercent: number;
  weakConceptTags: string[];
  recommendedLessonSlugs: string[];
  attemptedAt: string;
}

export function getCandidateUnresolvedRemediationQueue(
  candidateId: string
): CandidateRemediationQueueItem[] {
  const history = getCandidateAssessmentHistory(candidateId);
  const passedAssessmentIds = new Set(
    history.filter((a) => a.passed).map((a) => `${a.skillSlug}:${a.assessmentId}`)
  );

  // Pick the most recent unresolved failure per skillSlug:assessmentId
  const latestByKey = new Map<string, CandidateRemediationQueueItem>();
  for (const att of history) {
    const key = `${att.skillSlug}:${att.assessmentId}`;
    if (att.passed || passedAssessmentIds.has(key)) continue;
    if (att.weakConceptTags.length === 0 && att.recommendedLessonSlugs.length === 0) continue;
    latestByKey.set(key, {
      skillSlug: att.skillSlug,
      assessmentId: att.assessmentId,
      assessmentType: att.assessmentType,
      scorePercent: att.scorePercent,
      weakConceptTags: att.weakConceptTags,
      recommendedLessonSlugs: att.recommendedLessonSlugs,
      attemptedAt: att.attemptedAt,
    });
  }

  return Array.from(latestByKey.values()).sort(
    (a, b) => new Date(b.attemptedAt).getTime() - new Date(a.attemptedAt).getTime()
  );
}

export function purgeV2AssessmentAttemptsForUser(candidateId: string): number {
  loadAttempts();
  const count = (ATTEMPTS_MEM.get(candidateId) || []).length;
  ATTEMPTS_MEM.delete(candidateId);
  persistAttempts();
  return count;
}

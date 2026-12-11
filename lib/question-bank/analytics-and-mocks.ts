/**
 * lib/question-bank/analytics-and-mocks.ts
 *
 * Adaptive Recommendation Engine, Company Mock Assessment Simulator,
 * and Student Question Bank Performance Analytics.
 * Strictly isolated per studentId; never fabricates scores or official company tests.
 */

import { generateSecureId } from "@/lib/crypto-utils";
import { getUnifiedQuestionCatalog, ROLE_PREPARATION_PATHS } from "./taxonomy-engine";
import {
  getStudentSubmissions,
  listStudentBrainNotes,
  saveBrainNote,
} from "./brain-notes-service";
import { executeQuestionSubmission } from "./execution-service";

export interface MockAssessmentSession {
  id: string;
  studentId: string;
  title: string;
  companyName?: string;
  roleName?: string;
  domainFocus?: string;
  simulationDisclaimer: string;
  durationMinutes: number;
  questionIds: string[];
  questions: Array<{
    id: string;
    title: string;
    question: string;
    type: string;
    domain: string;
    topic: string;
    difficulty: string;
    starterCode?: Record<string, string>;
    testCases?: Array<{ input: string; expectedOutput: string }>;
  }>;
  status: "in_progress" | "submitted";
  score: number;
  sectionBreakdown: Record<string, { correct: number; total: number; accuracyPercent: number }>;
  weaknessReport: string[];
  startedAt: string;
  submittedAt?: string;
}

const MOCKS_BY_STUDENT = new Map<string, MockAssessmentSession[]>();

export function listStudentMockAssessments(studentId: string): MockAssessmentSession[] {
  return [...(MOCKS_BY_STUDENT.get(studentId) || [])];
}

export function createCompanyMockAssessment(
  studentId: string,
  params: {
    companyName?: string;
    roleName?: string;
    domainFocus?: string;
    questionCount?: number;
    durationMinutes?: number;
  }
): MockAssessmentSession {
  const catalog = getUnifiedQuestionCatalog();
  const count = Math.min(Math.max(params.questionCount || 5, 3), 10);

  let pool = catalog.filter((q) => {
    if (params.companyName && params.companyName !== "All Companies") {
      const comp = params.companyName.toLowerCase();
      if ((q.company || "").toLowerCase() !== comp && !(q.tags || []).some((t) => t.toLowerCase() === comp)) {
        return false;
      }
    }
    if (params.domainFocus && params.domainFocus !== "All Domains") {
      if (!q.domain.toLowerCase().includes(params.domainFocus.toLowerCase())) return false;
    }
    return true;
  });

  if (pool.length < count) {
    // Supplement transparently with role/pattern-aligned practice items
    const ids = new Set(pool.map((p) => p.id));
    for (const q of catalog) {
      if (!ids.has(q.id)) {
        pool.push(q);
        ids.add(q.id);
      }
      if (pool.length >= count * 2) break;
    }
  }

  // Deterministic balanced mix (Easy/Medium/Hard)
  const easy = pool.filter((q) => q.difficulty === "Easy").slice(0, 2);
  const medium = pool.filter((q) => q.difficulty === "Medium").slice(0, 2);
  const hard = pool.filter((q) => q.difficulty === "Hard").slice(0, 2);
  const pickedMap = new Map<string, (typeof pool)[number]>();
  for (const q of [...easy, ...medium, ...hard, ...pool]) {
    if (pickedMap.size >= count) break;
    pickedMap.set(q.id, q);
  }
  const picked = Array.from(pickedMap.values());

  const session: MockAssessmentSession = {
    id: generateSecureId(),
    studentId,
    title: params.companyName && params.companyName !== "All Companies"
      ? `${params.companyName} — ${params.roleName || "Technical"} Simulated Assessment`
      : `${params.roleName || params.domainFocus || "Full-Stack"} Technical Mock Assessment`,
    companyName: params.companyName || undefined,
    roleName: params.roleName || undefined,
    domainFocus: params.domainFocus || undefined,
    simulationDisclaimer:
      "Cognalyze Simulated Company Assessment — Practice simulation built from documented hiring patterns, not an official employer screening.",
    durationMinutes: params.durationMinutes || 45,
    questionIds: picked.map((q) => q.id),
    questions: picked.map((q) => ({
      id: q.id,
      title: q.title,
      question: q.question,
      type: q.type,
      domain: q.domain,
      topic: q.topic,
      difficulty: q.difficulty,
      starterCode: q.starterCode,
      testCases: q.testCases?.map((t) => ({ input: t.input, expectedOutput: t.expectedOutput })),
    })),
    status: "in_progress",
    score: 0,
    sectionBreakdown: {},
    weaknessReport: [],
    startedAt: new Date().toISOString(),
  };

  const list = MOCKS_BY_STUDENT.get(studentId) || [];
  list.unshift(session);
  MOCKS_BY_STUDENT.set(studentId, list);
  return session;
}

export async function submitMockAssessmentAttempt(
  studentId: string,
  mockId: string,
  answers: Array<{ questionId: string; language?: string; code?: string; writtenAnswer?: string }>
): Promise<MockAssessmentSession | null> {
  const list = MOCKS_BY_STUDENT.get(studentId) || [];
  const idx = list.findIndex((m) => m.id === mockId && m.studentId === studentId);
  if (idx === -1) return null;

  const mock = list[idx];
  const catalog = getUnifiedQuestionCatalog();
  const ansMap = new Map(answers.map((a) => [a.questionId, a]));

  const sectionBreakdown: MockAssessmentSession["sectionBreakdown"] = {};
  const weaknesses: string[] = [];
  let totalScoreSum = 0;

  for (const qId of mock.questionIds) {
    const q = catalog.find((item) => item.id === qId);
    if (!q) continue;
    const ans = ansMap.get(qId);
    const domain = q.domain || "General";
    if (!sectionBreakdown[domain]) {
      sectionBreakdown[domain] = { correct: 0, total: 0, accuracyPercent: 0 };
    }
    sectionBreakdown[domain].total++;

    let itemScore = 0;
    let passed = false;
    if (ans && ((ans.code && ans.code.trim().length > 0) || (ans.writtenAnswer && ans.writtenAnswer.trim().length > 0))) {
      const mode = q.type === "Coding" || q.type === "DSA" || q.type === "SQL" ? "submit" : "conceptual";
      const execRes = await executeQuestionSubmission({
        question: q,
        mode,
        language: ans.language || (q.type === "SQL" ? "sql" : "python"),
        code: ans.code || "",
        writtenAnswer: ans.writtenAnswer || "",
      });
      passed = execRes.verdict === "accepted" || execRes.verdict === "evaluated";
      itemScore = execRes.conceptualScore ?? (execRes.totalPublic > 0 ? Math.round((execRes.passedPublic / execRes.totalPublic) * 100) : passed ? 100 : 0);
    }

    if (passed) {
      sectionBreakdown[domain].correct++;
    } else {
      weaknesses.push(`${q.topic}: ${q.title}`);
      await saveBrainNote({
        studentId,
        questionId: q.id,
        noteType: "auto_mistake",
        title: `Mock Review: ${q.title}`,
        domain: q.domain,
        topic: q.topic,
        subtopic: q.subtopic,
        companyTag: mock.companyName,
        patternName: `Mock Assessment Gap (${q.topic})`,
        mistakeSummary: `Missed during simulated assessment '${mock.title}'.`,
        keyInsight: q.explanation,
        language: ans?.language || "python",
        markdownContent: `## Mock Assessment Review: ${q.title}\n\n**Key Concept:** ${q.explanation}\n\n**Reference Approach:** ${q.solution}`,
        tags: ["Mock Review", q.domain, q.topic],
        isPinned: false,
        needsRevision: true,
      });
    }

    totalScoreSum += itemScore;
  }

  for (const key of Object.keys(sectionBreakdown)) {
    const s = sectionBreakdown[key];
    s.accuracyPercent = s.total > 0 ? Math.round((s.correct / s.total) * 100) : 0;
  }

  const finalScore = mock.questionIds.length > 0 ? Math.round(totalScoreSum / mock.questionIds.length) : 0;
  const updated: MockAssessmentSession = {
    ...mock,
    status: "submitted",
    score: finalScore,
    sectionBreakdown,
    weaknessReport: weaknesses,
    submittedAt: new Date().toISOString(),
  };

  list[idx] = updated;
  MOCKS_BY_STUDENT.set(studentId, list);
  return updated;
}

export function computeStudentQuestionAnalytics(
  studentId: string,
  targetRole?: string
) {
  const submissions = getStudentSubmissions(studentId);
  const { notes, patterns } = listStudentBrainNotes(studentId);
  const mocks = listStudentMockAssessments(studentId).filter((m) => m.status === "submitted");
  const catalog = getUnifiedQuestionCatalog();

  const totalAttempts = submissions.length;
  const acceptedSubmissions = submissions.filter(
    (s) => s.verdict === "accepted" || s.verdict === "evaluated"
  );
  const overallAccuracy = totalAttempts > 0 ? Math.round((acceptedSubmissions.length / totalAttempts) * 100) : 0;
  const avgScore =
    totalAttempts > 0
      ? Math.round(submissions.reduce((sum, s) => sum + s.finalScore, 0) / totalAttempts)
      : 0;

  // Domain Accuracy Heatmap
  const domainMap: Record<string, { attempts: number; passed: number; avgScore: number; totalScore: number }> = {};
  for (const s of submissions) {
    if (!domainMap[s.domain]) {
      domainMap[s.domain] = { attempts: 0, passed: 0, avgScore: 0, totalScore: 0 };
    }
    domainMap[s.domain].attempts++;
    domainMap[s.domain].totalScore += s.finalScore;
    if (s.verdict === "accepted" || s.verdict === "evaluated") {
      domainMap[s.domain].passed++;
    }
  }

  const domainBreakdown = Object.entries(domainMap).map(([domain, stats]) => ({
    domain,
    attempts: stats.attempts,
    accuracyPercent: Math.round((stats.passed / stats.attempts) * 100),
    avgScore: Math.round(stats.totalScore / stats.attempts),
  }));

  // Hint Reliance Breakdown
  const hintDistribution = {
    independentZeroHints: submissions.filter((s) => s.hintStageUsed === 0).length,
    guidedLightHints: submissions.filter((s) => s.hintStageUsed >= 1 && s.hintStageUsed <= 2).length,
    heavyHints: submissions.filter((s) => s.hintStageUsed >= 3).length,
  };

  // Adaptive Recommendations grounded strictly in real student telemetry + target role
  const attemptedQuestionIds = new Set(submissions.map((s) => s.questionId));
  const weakPatternTopics = new Set(patterns.map((p) => p.domain.toLowerCase()));
  const roleObj = targetRole
    ? ROLE_PREPARATION_PATHS.find((r) => r.title.toLowerCase().includes(targetRole.toLowerCase()))
    : ROLE_PREPARATION_PATHS[0];

  const revisionDue = notes
    .filter((n) => n.needsRevision)
    .slice(0, 6)
    .map((n) => ({
      noteId: n.id,
      questionId: n.questionId,
      title: n.title,
      domain: n.domain,
      topic: n.topic,
      reason: n.mistakeSummary || "Marked for spaced repetition review",
    }));

  const highYieldNext = catalog
    .filter((q) => !attemptedQuestionIds.has(q.id))
    .sort((a, b) => {
      const aWeak = weakPatternTopics.has(a.domain.toLowerCase()) ? 2 : 0;
      const bWeak = weakPatternTopics.has(b.domain.toLowerCase()) ? 2 : 0;
      const aRole = roleObj && (a.recommendedForRoles || []).includes(roleObj.title) ? 1 : 0;
      const bRole = roleObj && (b.recommendedForRoles || []).includes(roleObj.title) ? 1 : 0;
      return bWeak + bRole - (aWeak + aRole);
    })
    .slice(0, 8)
    .map(({ hiddenTestCases: _hidden, ...q }) => ({
      ...q,
      adaptiveReason: weakPatternTopics.has(q.domain.toLowerCase())
        ? `Addresses recurring mistake area in ${q.domain}`
        : `High-yield pattern for ${roleObj?.title || "Target Role"}`,
    }));

  return {
    summary: {
      totalAttempts,
      acceptedCount: acceptedSubmissions.length,
      overallAccuracy,
      avgScore,
      totalBrainNotes: notes.length,
      needsRevisionCount: notes.filter((n) => n.needsRevision).length,
      completedMocks: mocks.length,
    },
    domainBreakdown,
    hintDistribution,
    recurringPatterns: patterns.slice(0, 6),
    recentSubmissions: submissions.slice(0, 12),
    recommendations: {
      targetRole: roleObj?.title || "Software Development Engineer",
      revisionDue,
      highYieldNext,
    },
  };
}

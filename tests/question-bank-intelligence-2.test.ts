import test from "node:test";
import assert from "node:assert/strict";

import {
  QUESTION_TAXONOMY_TREE,
  ROLE_PREPARATION_PATHS,
  getUnifiedQuestionCatalog,
  getTaxonomyCoverageSummary,
  getRolePreparationPath,
} from "../lib/question-bank/taxonomy-engine";
import {
  validateQuestionQuality,
  detectDuplicateQuestions,
} from "../lib/question-bank/quality-governance";
import { executeQuestionSubmission, inspectCodeSecurity } from "../lib/question-bank/execution-service";
import { evaluateSolutionWithTenAgents } from "../lib/question-bank/ten-agent-evaluator";
import {
  autoCaptureBrainNoteFromSubmission,
  recordQuestionSubmission,
  listStudentBrainNotes,
  updateStudentBrainNote,
  deleteStudentBrainNote,
  filterNotesForExport,
  exportBrainNotesToMarkdown,
  exportBrainNotesToText,
  exportBrainNotesToPdfBuffer,
} from "../lib/question-bank/brain-notes-service";
import {
  getProgressiveHintsForQuestion,
  getMatchingFreeResources,
} from "../lib/question-bank/smart-hints-and-resources";
import {
  createCompanyMockAssessment,
  submitMockAssessmentAttempt,
  computeStudentQuestionAnalytics,
} from "../lib/question-bank/analytics-and-mocks";

test("1. Taxonomy covers all 32 DSA subtopics, 6 core domains, 21+ role paths, and has zero duplicate IDs", () => {
  const summary = getTaxonomyCoverageSummary();
  assert.ok(summary.rolePathsCount >= 21, `Expected >= 21 role paths, got ${summary.rolePathsCount}`);
  assert.equal(QUESTION_TAXONOMY_TREE.length, 6);

  const dsaNode = QUESTION_TAXONOMY_TREE.find((n) => n.domain === "DSA");
  assert.ok(dsaNode);
  assert.equal(dsaNode.subtopics.length, 32, "DSA must cover all 32 canonical subtopics");

  const coreCs = QUESTION_TAXONOMY_TREE.find((n) => n.domain === "Core CS");
  assert.ok(coreCs && coreCs.subtopics.length >= 15);

  const langs = QUESTION_TAXONOMY_TREE.find((n) => n.domain === "Programming Languages");
  assert.ok(langs && langs.subtopics.length === 12);

  const catalog = getUnifiedQuestionCatalog();
  assert.ok(catalog.length >= 750);
  const dupAudit = detectDuplicateQuestions(catalog);
  assert.equal(dupAudit.duplicateIds.length, 0, `Duplicate IDs detected: ${dupAudit.duplicateIds.join(", ")}`);

  const aiEng = getRolePreparationPath("ai-engineer");
  assert.ok(aiEng && aiEng.requiredSkills.includes("RAG"));
});

test("2. Quality governance rejects unattributed verified company claims and validates well-formed questions", () => {
  const catalog = getUnifiedQuestionCatalog();
  const sample = catalog.find((q) => q.id === "qb-ext-dsa-two-sum")!;
  const auditPass = validateQuestionQuality(sample);
  assert.equal(auditPass.passed, true);
  assert.ok(auditPass.qualityScore >= 85);

  const fakeClaim = {
    ...sample,
    id: "fake-unattributed-test",
    attributionTier: "verified_company_question" as const,
    sourceType: "Verified Company Question" as const,
    source: undefined,
    sourceUrl: undefined,
  };
  const auditFail = validateQuestionQuality(fakeClaim);
  assert.equal(auditFail.passed, false);
  assert.ok(auditFail.issues.some((i) => i.includes("Attribution Honesty Violation")));
});

test("3. Security AST guard blocks dangerous imports and sandbox executes real Python/JS/SQL without mocking", async () => {
  const badSec = inspectCodeSecurity("import os\nos.system('ls')", "python");
  assert.equal(badSec.isSafe, false);

  const catalog = getUnifiedQuestionCatalog();
  const twoSum = catalog.find((q) => q.id === "qb-ext-dsa-two-sum")!;

  // Case A: Wrong hardcoded solution passes public test #1 only or fails wrong_answer (NEVER fake pass!)
  const wrongRun = await executeQuestionSubmission({
    question: twoSum,
    mode: "submit",
    language: "python",
    code: "def solve(nums, target):\n    return [0, 1]\n",
  });
  assert.equal(wrongRun.verdict, "wrong_answer");
  assert.equal(wrongRun.passedPublic, 1);
  assert.equal(wrongRun.totalPublic, 2);
  assert.ok(wrongRun.passedHidden < wrongRun.totalHidden, "Hardcoded return [0,1] must fail hidden cases");

  // Case B: Genuine optimal hash-map Python solution passes ALL public + hidden tests
  const validPython = `def solve(nums, target):
    seen = {}
    for i, x in enumerate(nums):
        comp = target - x
        if comp in seen:
            return [seen[comp], i]
        seen[x] = i
    return []`;

  const passRun = await executeQuestionSubmission({
    question: twoSum,
    mode: "submit",
    language: "python",
    code: validPython,
  });
  assert.equal(passRun.verdict, "accepted");
  assert.equal(passRun.passedPublic, 2);
  assert.equal(passRun.passedHidden, 2);
  assert.equal(passRun.executionSource, "local_sandbox");

  // Case C: Real SQLite SQL execution
  const sqlQ = catalog.find((q) => q.id === "qb-ext-sql-top-earners")!;
  const sqlRes = await executeQuestionSubmission({
    question: sqlQ,
    mode: "submit",
    language: "sql",
    code: sqlQ.solution,
  });
  assert.equal(sqlRes.executionSource, "sqlite_engine");
  assert.equal(sqlRes.verdict, "accepted");
});

test("4. 10-Agent Evaluation detects O(N^2) suboptimal solutions vs O(N) optimal solutions & penalizes hint dependency", async () => {
  const catalog = getUnifiedQuestionCatalog();
  const twoSum = catalog.find((q) => q.id === "qb-ext-dsa-two-sum")!;

  const bruteJs = `function solve(nums, target) {
  for (let i = 0; i < nums.length; i++) {
    for (let j = i + 1; j < nums.length; j++) {
      if (nums[i] + nums[j] === target) return [i, j];
    }
  }
  return [];
}`;
  const execBrute = await executeQuestionSubmission({
    question: twoSum,
    mode: "submit",
    language: "javascript",
    code: bruteJs,
  });
  assert.equal(execBrute.verdict, "accepted");

  const reportBrute = await evaluateSolutionWithTenAgents({
    question: twoSum,
    execution: execBrute,
    code: bruteJs,
    language: "javascript",
    hintStageUsed: 0,
  });
  assert.equal(reportBrute.agents.length, 10);
  const timeAgent = reportBrute.agents.find((a) => a.agentId === "time_complexity");
  assert.equal(timeAgent?.verdict, "Warn", "Nested loop O(N^2) should trigger Time Complexity warning on O(N) problem");
  assert.ok(reportBrute.disagreements.length > 0, "Final adjudicator should highlight disagreement between correctness and time complexity");

  const reportWithHints = await evaluateSolutionWithTenAgents({
    question: twoSum,
    execution: execBrute,
    code: bruteJs,
    language: "javascript",
    hintStageUsed: 4,
  });
  const interviewNoHint = reportBrute.agents.find((a) => a.agentId === "interview_evaluator")!.score;
  const interviewHeavyHint = reportWithHints.agents.find((a) => a.agentId === "interview_evaluator")!.score;
  assert.ok(interviewHeavyHint < interviewNoHint, "Hint Stage 4 must reduce interview independence score");
});

test("5. Persistent Brain Notes auto-capture mistakes, detect recurring patterns, isolate students, and export valid PDF/MD/TXT", async () => {
  const studentA = "student-alpha-test";
  const studentB = "student-beta-test";
  const catalog = getUnifiedQuestionCatalog();
  const sliding = catalog.find((q) => q.id === "qb-ext-dsa-sliding-window")!;

  const badCode = "def solve(s):\n    return 1\n";
  const failExec = await executeQuestionSubmission({
    question: sliding,
    mode: "submit",
    language: "python",
    code: badCode,
  });
  assert.equal(failExec.verdict, "wrong_answer");

  const evalReport = await evaluateSolutionWithTenAgents({
    question: sliding,
    execution: failExec,
    code: badCode,
    language: "python",
  });

  // Trigger auto-capture twice to test recurring mistake pattern count >= 2
  const sub1 = await recordQuestionSubmission({
    studentId: studentA,
    questionId: sliding.id,
    questionTitle: sliding.title,
    domain: sliding.domain,
    topic: sliding.topic,
    mode: "submit",
    language: "python",
    verdict: failExec.verdict,
    finalScore: evalReport.overallScore,
    hintStageUsed: 0,
    executionTimeMs: 5,
    passedPublic: failExec.passedPublic,
    totalPublic: failExec.totalPublic,
    passedHidden: failExec.passedHidden,
    totalHidden: failExec.totalHidden,
    evaluation: evalReport,
  });

  const cap1 = await autoCaptureBrainNoteFromSubmission({
    studentId: studentA,
    question: sliding,
    submissionId: sub1.id,
    execution: failExec,
    evaluation: evalReport,
    code: badCode,
    language: "python",
    hintStageUsed: 0,
  });
  assert.ok(cap1.capturedNote);
  assert.equal(cap1.detectedPattern?.occurrenceCount, 1);

  const cap2 = await autoCaptureBrainNoteFromSubmission({
    studentId: studentA,
    question: sliding,
    submissionId: sub1.id,
    execution: failExec,
    evaluation: evalReport,
    code: badCode,
    language: "python",
    hintStageUsed: 0,
  });
  assert.equal(cap2.detectedPattern?.occurrenceCount, 2, "Recurring mistake pattern should increment to 2");

  // Strict per-student isolation
  const bNotes = listStudentBrainNotes(studentB);
  assert.equal(bNotes.notes.length, 0, "Student B must never see Student A's Brain Notes");
  const crossEdit = updateStudentBrainNote(studentB, cap1.capturedNote!.id, { isPinned: true });
  assert.equal(crossEdit, null, "Student B cannot mutate Student A's Brain Note");
  const crossDelete = deleteStudentBrainNote(studentB, cap1.capturedNote!.id);
  assert.equal(crossDelete, false, "Student B cannot delete Student A's Brain Note");

  // Export validation: PDF binary, Markdown, TXT
  const exportNotes = filterNotesForExport(studentA, "all");
  assert.ok(exportNotes.length >= 2);
  const md = exportBrainNotesToMarkdown(exportNotes, "Test Export");
  assert.ok(md.includes(sliding.title));
  const txt = exportBrainNotesToText(exportNotes, "Test Export");
  assert.ok(txt.includes("[TITLE]"));

  const pdfBuf = exportBrainNotesToPdfBuffer(exportNotes, "Test Export");
  const pdfStr = pdfBuf.toString("latin1");
  assert.ok(pdfStr.startsWith("%PDF-1.4"), "Exported PDF must start with %PDF-1.4 header");
  assert.ok(pdfStr.includes("xref"), "Exported PDF must contain xref table");
  assert.ok(pdfStr.trim().endsWith("%%EOF"), "Exported PDF must end with %%EOF");
});

test("6. 5-Stage Hints, Verified Free Resources, Simulated Mock Assessments & Student Analytics", async () => {
  const studentC = "student-gamma-test";
  const catalog = getUnifiedQuestionCatalog();
  const ragQ = catalog.find((q) => q.id === "qb-ext-ai-rag-faithfulness")!;

  const hints = getProgressiveHintsForQuestion(ragQ);
  assert.equal(hints.length, 5);
  assert.equal(hints[0].label, "Direction");
  assert.equal(hints[4].label, "Partial Implementation");

  const resources = getMatchingFreeResources({ domain: ragQ.domain, topic: ragQ.topic, tags: ragQ.tags });
  assert.ok(resources.length >= 1 && resources.every((r) => r.isFree && r.url.startsWith("https://")));

  // Analytics on empty user never fabricates scores
  const emptyStats = computeStudentQuestionAnalytics(studentC);
  assert.equal(emptyStats.summary.totalAttempts, 0);
  assert.equal(emptyStats.summary.overallAccuracy, 0);

  // Create & submit mock assessment
  const mock = createCompanyMockAssessment(studentC, {
    companyName: "Google",
    roleName: "Software Development Engineer",
    questionCount: 3,
  });
  assert.ok(mock.simulationDisclaimer.includes("not an official employer screening"));
  assert.equal(mock.questionIds.length, 3);

  const submitted = await submitMockAssessmentAttempt(studentC, mock.id, [
    { questionId: mock.questionIds[0], code: "def solve(*a): return []" },
  ]);
  assert.ok(submitted && submitted.status === "submitted");
  assert.ok(submitted.weaknessReport.length >= 1, "Missed questions should populate weakness report & Brain Notes");
});

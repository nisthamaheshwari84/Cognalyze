/**
 * lib/skills/v2/scoring-engine.ts
 *
 * Weighted Competency Rubric & Confidence Scoring Engine:
 * - Grades every assessment stage deterministically on server.
 * - Enforces mandatory practical/execution gates (cannot claim VERIFIED by passing MCQs alone).
 * - Computes 8-Dimension Breakdown (`A..H`), Multi-Factor Confidence Score, and `INSUFFICIENT_EVIDENCE`
 *   checks whenever required stages or thresholds are missing.
 * - Issues strictly separated `VERIFIED_PROFICIENCY_CREDENTIAL` vs `COMPLETION_ONLY`.
 */

import crypto from "node:crypto";
import {
  AssessmentConfidenceSummary,
  CompetencyDimensionCode,
  EvidenceBackedAssessmentReport,
  IntegrityEventRecord,
  SkillAssessmentBlueprint,
  StageSubmissionAnswer,
} from "./assessment-types";
import { AdaptiveSkillLevel } from "./visual-types";
import { runVerifiedExerciseExecution } from "./server-code-runner";

export interface EvaluatedAssessmentResult {
  report: EvidenceBackedAssessmentReport;
  verifiedLevel: AdaptiveSkillLevel | null;
  outcome: "VERIFIED" | "NEEDS_IMPROVEMENT" | "INSUFFICIENT_EVIDENCE";
  dimensionScores: Array<{
    code: CompetencyDimensionCode;
    name: string;
    weightPercent: number;
    scorePercent: number;
    evidenceIds: string[];
  }>;
}

function gradeStructuredTextTask(
  text: string,
  acceptedKeywords: string[] = [],
  minWords = 18
): { passed: boolean; score: number; reason: string } {
  const trimmed = (text || "").trim();
  if (!trimmed) {
    return { passed: false, score: 0, reason: "No response submitted." };
  }
  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length < Math.min(8, minWords)) {
    return {
      passed: false,
      score: 15,
      reason: `Response too brief (${words.length} words) to establish reasoning evidence.`,
    };
  }
  const lower = trimmed.toLowerCase();
  const matched = acceptedKeywords.filter((kw) => lower.includes(kw.toLowerCase()));
  const keywordThreshold = Math.max(1, Math.min(3, Math.ceil(acceptedKeywords.length * 0.35)));
  const lengthRatio = Math.min(1, words.length / Math.max(10, minWords));
  const kwRatio =
    acceptedKeywords.length > 0 ? Math.min(1, matched.length / keywordThreshold) : 1;

  const score = Math.round(lengthRatio * 40 + kwRatio * 60);
  const passed = score >= 65 && matched.length >= Math.min(2, keywordThreshold);
  return {
    passed,
    score,
    reason: passed
      ? `Covered ${matched.length} rubric concepts cleanly across ${words.length} words.`
      : `Partial reasoning: include clearer justification around key concepts (${acceptedKeywords.slice(0, 4).join(", ")}).`,
  };
}

export async function evaluateAssessmentSubmission(params: {
  sessionId: string;
  candidateId: string;
  blueprint: SkillAssessmentBlueprint;
  answersByTaskId: Record<string, StageSubmissionAnswer>;
  integrityEvents: IntegrityEventRecord[];
}): Promise<EvaluatedAssessmentResult> {
  const { sessionId, candidateId, blueprint, answersByTaskId, integrityEvents } = params;
  const allTasks = blueprint.stages.flatMap((s) => s.tasks);

  const dimBuckets = new Map<
    CompetencyDimensionCode,
    { scores: number[]; evidenceIds: string[]; missedTargets: string[] }
  >();
  for (const d of blueprint.dimensions) {
    dimBuckets.set(d.code, { scores: [], evidenceIds: [], missedTargets: [] });
  }

  let tasksCompleted = 0;
  let codeTasksTotal = 0;
  let codeTasksPassed = 0;
  let debuggingTasksTotal = 0;
  let debuggingTasksPassed = 0;
  const executionProvenanceIds: string[] = [];
  const strengths: string[] = [];
  const weaknesses: string[] = [];
  let mandatoryLiveFailedOrUnavailable = false;

  for (const task of allTasks) {
    const ans = answersByTaskId[task.id];
    const bucket = dimBuckets.get(task.dimensionCode) || {
      scores: [],
      evidenceIds: [],
      missedTargets: [],
    };
    const isCodeTask =
      task.format === "practical_implementation" ||
      task.format === "database_query" ||
      task.format === "code_writing" ||
      task.format === "code_completion" ||
      (task.format === "debugging" && Boolean(task.testCases?.length));

    if (isCodeTask) codeTasksTotal += 1;
    if (task.format === "debugging" || task.format === "error_diagnosis") {
      debuggingTasksTotal += 1;
    }

    let taskScore = 0;
    let taskPassed = false;
    let evidenceRefId = `${sessionId}:${task.id}`;

    if (task.options && typeof task.correctIndex === "number") {
      if (ans && typeof ans.selectedIndex === "number") {
        tasksCompleted += 1;
        taskPassed = ans.selectedIndex === task.correctIndex;
        taskScore = taskPassed ? 100 : 0;
      }
    } else if (isCodeTask) {
      const submittedCode = ans?.codeAnswer || "";
      if (submittedCode.trim().length > 0) {
        tasksCompleted += 1;
        const exec = await runVerifiedExerciseExecution({
          language: task.language || "python",
          code: submittedCode,
          entryFunction: task.entryFunction || "solve",
          testCases: task.testCases || [],
          expectedDomChecks: task.expectedDomChecks,
          topicTitle: blueprint.skillTitle,
          subtopic: task.competencyTarget,
        });
        taskScore = exec.score;
        taskPassed = exec.passed;
        evidenceRefId = exec.correlationId || evidenceRefId;
        executionProvenanceIds.push(`${exec.submissionId}:${exec.codeSha256}`);

        if (!exec.runtimeAvailable) {
          mandatoryLiveFailedOrUnavailable = true;
          weaknesses.push(
            `Execution runtime for ${task.language} unavailable during verification (${exec.verdict}).`
          );
        } else if (exec.passed) {
          codeTasksPassed += 1;
          strengths.push(`Independently passed ${task.competencyTarget} (${exec.results.length} verified tests).`);
        } else {
          mandatoryLiveFailedOrUnavailable = true;
        }
      } else {
        mandatoryLiveFailedOrUnavailable = true;
      }
    } else {
      const text = ans?.textAnswer || ans?.codeAnswer || "";
      if (text.trim().length > 0) tasksCompleted += 1;
      const evalText = gradeStructuredTextTask(
        text,
        task.acceptedKeywords || [],
        task.minWordCount || 18
      );
      taskScore = evalText.score;
      taskPassed = evalText.passed;
    }

    if ((task.format === "debugging" || task.format === "error_diagnosis") && taskPassed) {
      debuggingTasksPassed += 1;
    }

    bucket.scores.push(taskScore);
    if (taskPassed) {
      bucket.evidenceIds.push(evidenceRefId);
      if (!isCodeTask) {
        strengths.push(`Demonstrated ${task.competencyTarget} (${task.format.replace(/_/g, " ")}).`);
      }
    } else {
      bucket.missedTargets.push(task.competencyTarget);
      weaknesses.push(`Gap observed in ${task.competencyTarget} (${task.format.replace(/_/g, " ")}).`);
    }
    dimBuckets.set(task.dimensionCode, bucket);

    // Also associate jointly assessed dimensions configured on this stage (e.g. C Problem Solving / E Independent Execution on practical stages)
    for (const dim of blueprint.dimensions) {
      if (dim.code !== task.dimensionCode && dim.applicableStageIds.includes(task.stageId)) {
        const linked = dimBuckets.get(dim.code);
        if (linked) {
          linked.scores.push(taskScore);
          if (taskPassed) linked.evidenceIds.push(evidenceRefId);
          else linked.missedTargets.push(task.competencyTarget);
        }
      }
    }
  }

  // Compute Weighted Competency Dimension Breakdown
  let weightedSum = 0;
  let totalWeight = 0;
  let coveredDimensions = 0;

  const dimensionBreakdown = blueprint.dimensions.map((dim) => {
    const b = dimBuckets.get(dim.code);
    const scores = b?.scores || [];
    const avgScore =
      scores.length > 0 ? Math.round(scores.reduce((a, x) => a + x, 0) / scores.length) : 0;
    const expectedStandard = 65;
    const passedDim = scores.length > 0 && avgScore >= expectedStandard;
    if (scores.length > 0) coveredDimensions += 1;
    weightedSum += avgScore * dim.weightPercent;
    totalWeight += dim.weightPercent;

    return {
      code: dim.code,
      name: dim.name,
      weightPercent: dim.weightPercent,
      scorePercent: avgScore,
      expectedStandardPercent: expectedStandard,
      passedThreshold: passedDim,
      evidenceIds: b?.evidenceIds || [],
      improvementArea: !passedDim
        ? b?.missedTargets[0] || `Strengthen ${dim.name} with practical exercises`
        : undefined,
    };
  });

  const overallScorePercent = totalWeight > 0 ? Math.round(weightedSum / totalWeight) : 0;
  const coveragePercent = Math.round(
    (coveredDimensions / Math.max(1, blueprint.dimensions.length)) * 100
  );

  // Determine whether evidence is sufficient for proficiency assignment
  const minTasksCompleted = Math.max(2, Math.ceil(allTasks.length * 0.6));
  const hasSufficientTasks = tasksCompleted >= minTasksCompleted;
  const practicalGateSatisfied = codeTasksTotal === 0 || (!mandatoryLiveFailedOrUnavailable && codeTasksPassed === codeTasksTotal);

  let outcome: "VERIFIED" | "NEEDS_IMPROVEMENT" | "INSUFFICIENT_EVIDENCE" = "NEEDS_IMPROVEMENT";
  let verifiedLevel: AdaptiveSkillLevel | null = null;

  if (!hasSufficientTasks || (codeTasksTotal > 0 && tasksCompleted < allTasks.length && mandatoryLiveFailedOrUnavailable && executionProvenanceIds.length === 0)) {
    outcome = "INSUFFICIENT_EVIDENCE";
  } else if (overallScorePercent >= blueprint.passingScorePercent && practicalGateSatisfied) {
    outcome = "VERIFIED";
    verifiedLevel =
      overallScorePercent >= 92
        ? 4
        : overallScorePercent >= 82
        ? 3
        : 2;
  } else {
    outcome = "NEEDS_IMPROVEMENT";
    verifiedLevel = null;
  }

  // Consistency across tasks (variance check)
  const allScores = Array.from(dimBuckets.values()).flatMap((b) => b.scores);
  const mean =
    allScores.length > 0 ? allScores.reduce((a, x) => a + x, 0) / allScores.length : 0;
  const variance =
    allScores.length > 1
      ? allScores.reduce((acc, s) => acc + Math.pow(s - mean, 2), 0) / allScores.length
      : 0;
  const consistencyPercent = Math.max(0, Math.min(100, Math.round(100 - Math.sqrt(variance))));

  const rawConfidence = Math.round(
    coveragePercent * 0.35 +
      consistencyPercent * 0.25 +
      Math.min(100, Math.round((tasksCompleted / Math.max(1, allTasks.length)) * 100)) * 0.25 +
      (executionProvenanceIds.length > 0 ? 15 : 8)
  );

  const reliabilityBand: AssessmentConfidenceSummary["reliabilityBand"] =
    outcome === "INSUFFICIENT_EVIDENCE"
      ? "INSUFFICIENT_EVIDENCE"
      : rawConfidence >= 80
      ? "HIGH"
      : rawConfidence >= 60
      ? "MEDIUM"
      : "LOW";

  const blockingReasons: string[] = [];
  if (outcome === "INSUFFICIENT_EVIDENCE") {
    blockingReasons.push("Incomplete mandatory assessment tasks or missing isolated runtime verification.");
  }
  if (codeTasksTotal > 0 && codeTasksPassed < codeTasksTotal) {
    blockingReasons.push("Practical execution stage did not pass 100% of deterministic tests.");
  }
  if (overallScorePercent < blueprint.passingScorePercent) {
    blockingReasons.push(`Overall rubric score (${overallScorePercent}%) below ${blueprint.passingScorePercent}% bar.`);
  }
  const failedDimensions = dimensionBreakdown.filter((d) => !d.passedThreshold).map((d) => d.name);

  const credentialEligible =
    outcome === "VERIFIED" &&
    verifiedLevel !== null &&
    verifiedLevel >= blueprint.minimumVerifiedLevel &&
    blockingReasons.length === 0;

  const credentialId = credentialEligible
    ? `cred_${crypto.randomUUID().slice(0, 12)}`
    : undefined;

  const report: EvidenceBackedAssessmentReport = {
    sessionId,
    candidateId,
    skillSlug: blueprint.skillSlug,
    skillTitle: blueprint.skillTitle,
    roleFlavor: blueprint.roleFlavor,
    blueprintVersion: blueprint.version,
    completedAt: new Date().toISOString(),
    outcome,
    overallScorePercent,
    verifiedLevel,
    confidence: {
      overallConfidenceScore: outcome === "INSUFFICIENT_EVIDENCE" ? 0 : rawConfidence,
      reliabilityBand,
      evidenceQuantity: tasksCompleted,
      evidenceRecency: "CURRENT",
      competencyCoveragePercent: coveragePercent,
      crossTaskConsistencyPercent: consistencyPercent,
      blueprintVersion: blueprint.version,
      verificationMethod:
        codeTasksTotal > 0
          ? "Deterministic isolated execution + rubric-weighted multi-stage assessment"
          : "Structured domain rubric + failure diagnosis assessment",
    },
    dimensionBreakdown,
    practicalEvaluation: {
      tasksCompleted,
      totalTasks: allTasks.length,
      codeTasksPassed,
      codeTasksTotal,
      debuggingTasksPassed,
      debuggingTasksTotal,
      executionProvenanceIds,
    },
    strengths: strengths.slice(0, 5),
    weaknesses: weaknesses.slice(0, 5),
    recommendedNextSteps:
      outcome === "VERIFIED"
        ? [
            `Verified Proficiency Credential issued for ${blueprint.skillTitle} (${blueprint.roleTitle}).`,
            "Verify adjacent required skills in your target Role Readiness map to complete full role coverage.",
          ]
        : [
            ...failedDimensions.map(
              (fn) => `Target '${fn}' in Topic Practice & Visual Run Studio before retaking.`
            ),
            ...(codeTasksPassed < codeTasksTotal
              ? ["Resolve failed edge/hidden cases inside the Practice Runner without hints."]
              : []),
          ].slice(0, 4),
    placementRelevance: {
      relevantRoles: [blueprint.roleTitle],
      demonstratedCompetencies: dimensionBreakdown
        .filter((d) => d.passedThreshold)
        .map((d) => `${d.name} (${d.scorePercent}%)`),
      unverifiedRequirements: failedDimensions,
      limitationsStatement:
        "This assessment verifies individual competency on this blueprint only and does not guarantee employment outcomes or full multi-skill role readiness.",
    },
    credentialEligibility: {
      eligible: credentialEligible,
      credentialType: credentialEligible ? "VERIFIED_PROFICIENCY_CREDENTIAL" : "NONE",
      credentialId,
      blockingReasons,
    },
    integrityContext: {
      eventsCount: integrityEvents.length,
      requiresHumanReview: integrityEvents.length >= 6,
      limitationNote:
        "Browser focus telemetry is purely contextual; it never proves dishonesty or external device absence by itself.",
    },
  };

  return {
    report,
    verifiedLevel,
    outcome,
    dimensionScores: dimensionBreakdown.map((d) => ({
      code: d.code,
      name: d.name,
      weightPercent: d.weightPercent,
      scorePercent: d.scorePercent,
      evidenceIds: d.evidenceIds,
    })),
  };
}

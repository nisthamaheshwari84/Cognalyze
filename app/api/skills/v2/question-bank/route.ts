/**
 * app/api/skills/v2/question-bank/route.ts
 *
 * Topic-Wise Structured Question Bank API (30-50 questions per substantial topic):
 * - GET: Returns strictly sanitized TopicQuestionClientItem[] + adaptive selection order
 *        + candidate-isolated TopicTelemetrySummary + subtopic mastery breakdown.
 * - POST (`submit_question`): Grades MCQ / predict_output / error_identification / scenario /
 *        conceptual / fill_blank / code_writing / debugging / code_completion / edge_case
 *        deterministically on the server with 12-category diagnostics & records telemetry.
 *        Only verified independent passes feed Student DNA Tier 2-3 evidence.
 * - POST (`record_hint`): Tracks progressive hints 1-3 revealed cleanly.
 * - POST (`report_error`): Submits student-reported question issues to Admin Governance queue.
 */

import { NextRequest, NextResponse } from "next/server";
import { requireStudentOwnership } from "@/lib/auth/server";
import { enforceApiRateLimit } from "@/lib/security/http-hardening";
import { DNA_NO_STORE_HEADERS } from "@/lib/dna/security-audit";
import { getUniversalWorkspacePackage } from "@/lib/skills/v2/packages/registry";
import { getCandidateAllSkillMasterySnapshots, recordV2SkillEvidence } from "@/lib/skills/v2/evidence-ledger";
import { publishStudentIntelligenceEvent } from "@/lib/intelligence/unified-student-os";
import { computeSkillAdaptiveProfile } from "@/lib/skills/v2/adaptive-learning";
import {
  buildTopicQuestionBankForLesson,
  sanitizeTopicQuestionsForClient,
  selectAdaptiveTopicQuestions,
} from "@/lib/skills/v2/topic-question-bank";
import {
  createStudentQuestionReport,
  getCandidateQuestionRecords,
  getCandidateTopicTelemetrySummary,
  recordHintRevealedTelemetry,
  recordQuestionAttemptTelemetry,
} from "@/lib/skills/v2/question-telemetry";
import { runVerifiedExerciseExecution } from "@/lib/skills/v2/server-code-runner";
import { analyzeExecutionDiagnostic } from "@/lib/skills/v2/code-diagnostics";
import {
  TopicQuestionDifficulty,
  TopicQuestionType,
} from "@/lib/skills/v2/question-bank-types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const limited = enforceApiRateLimit(req, "skills-v2-qb-get", 90, 60);
    if (limited) return limited;

    const { searchParams } = new URL(req.url);
    const access = await requireStudentOwnership(req, searchParams.get("candidateId"), {
      allowTestBypassWithoutCookie: true,
    });
    if (!access.ok) return access.response;

    const skillSlug = String(searchParams.get("skillSlug") || "");
    const topicSlug = String(searchParams.get("topicSlug") || "");
    const filterType = (searchParams.get("questionType") || "all") as TopicQuestionType | "all";
    const filterDiff = (searchParams.get("difficulty") || "all") as TopicQuestionDifficulty | "all";
    const filterSubtopic = searchParams.get("subtopic") || "all";

    const pkg = getUniversalWorkspacePackage(skillSlug);
    if (!pkg) {
      return NextResponse.json(
        { success: false, error: `Skill '${skillSlug}' not found.` },
        { status: 404, headers: DNA_NO_STORE_HEADERS }
      );
    }

    const lesson = pkg.lessons.find((l) => l.slug === topicSlug) || pkg.lessons[0];
    if (!lesson) {
      return NextResponse.json(
        { success: false, error: `Topic '${topicSlug}' not found.` },
        { status: 404, headers: DNA_NO_STORE_HEADERS }
      );
    }

    const rawBank = buildTopicQuestionBankForLesson({ skill: pkg.skill, lesson });
    const records = getCandidateQuestionRecords(access.studentId, pkg.skill.slug, lesson.slug);
    const telemetry = getCandidateTopicTelemetrySummary({
      candidateId: access.studentId,
      skillSlug: pkg.skill.slug,
      topicSlug: lesson.slug,
      totalTopicQuestions: rawBank.length,
    });

    const snapshots = await getCandidateAllSkillMasterySnapshots(access.studentId);
    const skillSnap = snapshots[pkg.skill.slug] || null;
    const adaptiveProfile = computeSkillAdaptiveProfile({ snapshot: skillSnap });

    const solvedIds = new Set(records.filter((r) => r.solved).map((r) => r.questionId));
    const ordered = selectAdaptiveTopicQuestions({
      questions: rawBank,
      adaptiveLevel: adaptiveProfile.level,
      weakSubtopics: telemetry.weakSubtopics,
      solvedIds,
      filterType,
      filterDifficulty: filterDiff,
      filterSubtopic,
    });

    const sanitized = sanitizeTopicQuestionsForClient(ordered);
    const subtopics = Array.from(new Set(rawBank.map((q) => q.subtopic)));
    const recordMap = Object.fromEntries(records.map((r) => [r.questionId, r]));

    return NextResponse.json(
      {
        success: true,
        skillSlug: pkg.skill.slug,
        topicSlug: lesson.slug,
        totalCount: rawBank.length,
        filteredCount: sanitized.length,
        adaptiveProfile,
        subtopics,
        questions: sanitized,
        telemetry,
        attemptByQuestionId: recordMap,
      },
      { headers: DNA_NO_STORE_HEADERS }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to load topic question bank." },
      { status: 500, headers: DNA_NO_STORE_HEADERS }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const access = await requireStudentOwnership(req, body.candidateId, {
      allowTestBypassWithoutCookie: true,
    });
    if (!access.ok) return access.response;
    const candidateId = access.studentId;

    const limited = enforceApiRateLimit(req, "skills-v2-qb-post", 45, 60, candidateId);
    if (limited) return limited;

    const action = String(body.action || "submit_question");
    const skillSlug = String(body.skillSlug || "");
    const topicSlug = String(body.topicSlug || "");
    const questionId = String(body.questionId || "");

    const pkg = getUniversalWorkspacePackage(skillSlug);
    if (!pkg) {
      return NextResponse.json(
        { success: false, error: `Skill '${skillSlug}' not found.` },
        { status: 404, headers: DNA_NO_STORE_HEADERS }
      );
    }

    const lesson = pkg.lessons.find((l) => l.slug === topicSlug) || pkg.lessons[0];
    if (!lesson) {
      return NextResponse.json(
        { success: false, error: `Topic '${topicSlug}' not found.` },
        { status: 404, headers: DNA_NO_STORE_HEADERS }
      );
    }

    const bank = buildTopicQuestionBankForLesson({ skill: pkg.skill, lesson });
    const question = bank.find((q) => q.id === questionId);
    if (!question) {
      return NextResponse.json(
        { success: false, error: "Question not found in this topic bank." },
        { status: 404, headers: DNA_NO_STORE_HEADERS }
      );
    }

    if (action === "record_hint") {
      const hintLevel = Math.max(1, Math.min(3, Number(body.hintLevel) || 1));
      recordHintRevealedTelemetry({
        candidateId,
        questionId: question.id,
        skillSlug: pkg.skill.slug,
        topicSlug: lesson.slug,
        subtopic: question.subtopic,
        questionType: question.questionType,
        difficulty: question.difficulty,
        hintLevel,
      });
      return NextResponse.json(
        { success: true, hintsRevealed: hintLevel },
        { headers: DNA_NO_STORE_HEADERS }
      );
    }

    if (action === "report_error") {
      const reason = String(body.reason || "").trim();
      if (reason.length < 6) {
        return NextResponse.json(
          { success: false, error: "Describe the issue clearly (minimum 6 characters)." },
          { status: 400, headers: DNA_NO_STORE_HEADERS }
        );
      }
      const report = createStudentQuestionReport({
        candidateId,
        skillSlug: pkg.skill.slug,
        topicSlug: lesson.slug,
        questionId: question.id,
        reason,
      });
      return NextResponse.json({ success: true, report }, { headers: DNA_NO_STORE_HEADERS });
    }

    if (action === "submit_question") {
      const timeTakenMs = Math.max(0, Number(body.timeTakenMs) || 0);
      const hintsRevealed = Math.max(0, Math.min(4, Number(body.hintsRevealed) || 0));
      const lang = body.lang === "hinglish" ? "hinglish" : "en";
      const explanation =
        lang === "hinglish" ? question.fullExplanationHinglish : question.fullExplanationEn;

      // Branch 1: Choice-based questions (mcq / predict_output / error_identification / scenario / optimization)
      if (question.options && typeof question.correctIndex === "number") {
        const selectedIdx = Number(body.selectedIndex);
        if (!Number.isInteger(selectedIdx) || selectedIdx < 0 || selectedIdx >= question.options.length) {
          return NextResponse.json(
            { success: false, error: "Please select a valid option." },
            { status: 400, headers: DNA_NO_STORE_HEADERS }
          );
        }
        const isCorrect = selectedIdx === question.correctIndex;
        const score = isCorrect ? 100 : 0;

        const telemetryRecord = recordQuestionAttemptTelemetry({
          candidateId,
          questionId: question.id,
          skillSlug: pkg.skill.slug,
          topicSlug: lesson.slug,
          subtopic: question.subtopic,
          questionType: question.questionType,
          difficulty: question.difficulty,
          passed: isCorrect,
          score,
          testPassRate: score,
          timeTakenMs,
          hintsRevealed,
        });

        let ev = null;
        if (isCorrect && hintsRevealed <= 3) {
          ev = await recordV2SkillEvidence({
            candidateId,
            skillSlug: pkg.skill.slug,
            evidenceTier: 2,
            sourceModule: "skills_v2_topic_qb_choice",
            referenceId: question.id,
            score: 100,
            verifiedOnServer: true,
          });
        }

        const diagnostic = isCorrect
          ? null
          : analyzeExecutionDiagnostic({
              language: question.language || "conceptual",
              sourceCode: question.codeSnippet || question.promptEn,
              executionStatus: "executed_incorrect",
              verdict: `Selected choice did not satisfy '${question.subtopic}' invariant.`,
              topicTitle: lesson.title,
              subtopic: question.subtopic,
              hints: question.progressiveHints,
            });

        const summary = getCandidateTopicTelemetrySummary({
          candidateId,
          skillSlug: pkg.skill.slug,
          topicSlug: lesson.slug,
          totalTopicQuestions: bank.length,
        });

        return NextResponse.json(
          {
            success: true,
            passed: isCorrect,
            score,
            explanation,
            diagnostic,
            telemetryRecord,
            topicTelemetry: summary,
            evidence: ev?.record || null,
          },
          { headers: DNA_NO_STORE_HEADERS }
        );
      }

      // Branch 2: Code-based or SQL / HTML / JSX / Conceptual Code Challenges with deterministic runtime verification
      const hasCodingMode =
        Boolean(question.testCases && question.testCases.length > 0) ||
        question.language === "html" ||
        question.language === "jsx" ||
        question.language === "sql" ||
        (question.starterCode && (question.questionType === "code_writing" || question.questionType === "debugging" || question.questionType === "code_completion" || question.questionType === "edge_case"));

      if (hasCodingMode) {
        const code = typeof body.code === "string" ? body.code : "";
        const submissionId = typeof body.submissionId === "string" ? body.submissionId : undefined;
        const exec = await runVerifiedExerciseExecution({
          language: question.language || "python",
          code,
          entryFunction: question.entryFunction || "solve",
          testCases: question.testCases || [],
          expectedDomChecks: question.acceptedKeywords,
          topicTitle: lesson.title,
          subtopic: question.subtopic,
          hints: question.progressiveHints,
          submissionId,
        });

        const telemetryRecord = recordQuestionAttemptTelemetry({
          candidateId,
          questionId: question.id,
          skillSlug: pkg.skill.slug,
          topicSlug: lesson.slug,
          subtopic: question.subtopic,
          questionType: question.questionType,
          difficulty: question.difficulty,
          passed: exec.passed,
          score: exec.score,
          testPassRate: exec.score,
          timeTakenMs,
          hintsRevealed,
          submissionId: exec.submissionId,
        });

        let ev = null;
        if (exec.passed) {
          ev = await recordV2SkillEvidence({
            candidateId,
            skillSlug: pkg.skill.slug,
            evidenceTier: 3,
            sourceModule: `skills_v2_topic_qb_code_${question.questionType}`,
            referenceId: question.id,
            score: exec.score,
            verifiedOnServer: true,
          });
          if (ev.recorded) {
            await publishStudentIntelligenceEvent({
              studentId: candidateId,
              eventType: "skill_v2_verified",
              sourceModule: `skills_v2_topic_qb_code_${question.questionType}`,
              idempotencyKey: `skillqb:${candidateId}:${question.id}`,
              payload: {
                skillSlug: pkg.skill.slug,
                evidenceTier: ev.record.evidenceTier,
                score: exec.score,
                referenceId: question.id,
                syncedToDna: ev.syncedToDna,
              },
            }).catch(() => null);
          }
        }

        const summary = getCandidateTopicTelemetrySummary({
          candidateId,
          skillSlug: pkg.skill.slug,
          topicSlug: lesson.slug,
          totalTopicQuestions: bank.length,
        });

        return NextResponse.json(
          {
            ...exec,
            explanation: exec.passed ? explanation : undefined,
            telemetryRecord,
            topicTelemetry: summary,
            evidence: ev?.record || null,
          },
          { headers: DNA_NO_STORE_HEADERS }
        );
      }

      // Branch 3: Open conceptual / interview / fill_blank / conceptual debugging response
      const textAnswer = String(body.textAnswer || body.code || "").trim();
      const keywords = question.acceptedKeywords || [];
      const lower = textAnswer.toLowerCase();
      const matchedCount = keywords.filter((kw) => lower.includes(kw.toLowerCase())).length;
      const threshold = Math.max(1, Math.min(2, keywords.length));
      const isValidLength = textAnswer.length >= (question.questionType === "fill_blank" ? 3 : 16);
      const passed = isValidLength && (keywords.length === 0 || matchedCount >= threshold);
      const score = passed ? 100 : isValidLength ? 45 : 0;

      const telemetryRecord = recordQuestionAttemptTelemetry({
        candidateId,
        questionId: question.id,
        skillSlug: pkg.skill.slug,
        topicSlug: lesson.slug,
        subtopic: question.subtopic,
        questionType: question.questionType,
        difficulty: question.difficulty,
        passed,
        score,
        testPassRate: score,
        timeTakenMs,
        hintsRevealed,
      });

      let ev = null;
      if (passed) {
        ev = await recordV2SkillEvidence({
          candidateId,
          skillSlug: pkg.skill.slug,
          evidenceTier: 2,
          sourceModule: "skills_v2_topic_qb_structured",
          referenceId: question.id,
          score,
          verifiedOnServer: true,
        });
      }

      const diagnostic = passed
        ? null
        : analyzeExecutionDiagnostic({
            language: "conceptual",
            sourceCode: textAnswer || "(empty submission)",
            executionStatus: isValidLength ? "executed_incorrect" : "invalid_input",
            verdict: isValidLength
              ? `Response missed key criteria for '${question.subtopic}' (expected concepts: ${keywords.slice(0, 3).join(", ")}).`
              : "Response too short — explain how invariants and edge cases are safeguarded.",
            topicTitle: lesson.title,
            subtopic: question.subtopic,
            hints: question.progressiveHints,
          });

      const summary = getCandidateTopicTelemetrySummary({
        candidateId,
        skillSlug: pkg.skill.slug,
        topicSlug: lesson.slug,
        totalTopicQuestions: bank.length,
      });

      return NextResponse.json(
        {
          success: true,
          passed,
          score,
          explanation,
          diagnostic,
          telemetryRecord,
          topicTelemetry: summary,
          evidence: ev?.record || null,
        },
        { headers: DNA_NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      { success: false, error: `Unsupported action '${action}'.` },
      { status: 400, headers: DNA_NO_STORE_HEADERS }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Question bank grading failed." },
      { status: 500, headers: DNA_NO_STORE_HEADERS }
    );
  }
}

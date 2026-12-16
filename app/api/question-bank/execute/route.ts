import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/server";
import { checkRateLimit } from "@/lib/auth/security";
import { getUnifiedQuestionCatalog } from "@/lib/question-bank/taxonomy-engine";
import { executeQuestionSubmission, ExecuteMode } from "@/lib/question-bank/execution-service";
import { evaluateSolutionWithTenAgents } from "@/lib/question-bank/ten-agent-evaluator";
import {
  autoCaptureBrainNoteFromSubmission,
  recordQuestionSubmission,
} from "@/lib/question-bank/brain-notes-service";
import { addStudentEvidenceRecord } from "@/lib/dna/store";
import { publishStudentIntelligenceEvent } from "@/lib/intelligence/unified-student-os";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthenticatedContext(req);
    if (!auth?.user?.id) {
      return NextResponse.json(
        { success: false, error: "UNAUTHORIZED", message: "Sign in required to execute or submit solutions." },
        { status: 401 }
      );
    }

    const studentId = auth.user.id;
    const rl = checkRateLimit(`qb-exec:${studentId}`, 25, 60);
    if (!rl.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: "RATE_LIMITED",
          message: `Execution rate limit reached. Try again in ${rl.retryAfterSeconds}s.`,
        },
        { status: 429 }
      );
    }

    const body = await req.json();
    const questionId = String(body.questionId || "");
    const mode = (body.mode || "run") as ExecuteMode;
    const language = String(body.language || "python").toLowerCase();
    const code = typeof body.code === "string" ? body.code : "";
    const writtenAnswer = typeof body.writtenAnswer === "string" ? body.writtenAnswer : "";
    const selectedOptionIndex = typeof body.selectedOptionIndex === "number" ? body.selectedOptionIndex : undefined;
    const hintStageUsed = Math.max(0, Math.min(5, Number(body.hintStageUsed || 0)));

    const catalog = getUnifiedQuestionCatalog();
    const question = catalog.find((q) => q.id === questionId);
    if (!question) {
      return NextResponse.json(
        { success: false, error: "QUESTION_NOT_FOUND", message: `Question '${questionId}' not found.` },
        { status: 404 }
      );
    }

    // 1. Execute genuinely in sandbox / SQLite / rubric evaluator
    const execution = await executeQuestionSubmission({
      question,
      mode,
      language,
      code,
      writtenAnswer,
      selectedOptionIndex,
    });

    if (execution.verdict === "security_violation") {
      return NextResponse.json(
        {
          success: false,
          error: "SECURITY_VIOLATION",
          message: execution.securityViolation || "Code blocked by sandbox security policy.",
          execution,
        },
        { status: 400 }
      );
    }

    // 2. For full submission/conceptual/debug/mcq modes, run 10-Agent Competitive Evaluator + Persistence + Auto-Brain-Notes
    let evaluation = null;
    let submissionRecord = null;
    let brainCapture = null;

    if (mode !== "run") {
      evaluation = await evaluateSolutionWithTenAgents({
        question,
        execution,
        code: writtenAnswer || code,
        language,
        hintStageUsed,
      });

      submissionRecord = await recordQuestionSubmission({
        studentId,
        questionId: question.id,
        questionTitle: question.title,
        domain: question.domain,
        topic: question.topic,
        companyTag: question.company,
        mode,
        language,
        verdict: execution.verdict,
        finalScore: evaluation.overallScore,
        hintStageUsed,
        executionTimeMs: execution.executionTimeMs,
        passedPublic: execution.passedPublic,
        totalPublic: execution.totalPublic,
        passedHidden: execution.passedHidden,
        totalHidden: execution.totalHidden,
        measuredTimeComplexity: execution.complexityReport?.overallEstimatedComplexity,
        evaluation,
      });

      brainCapture = await autoCaptureBrainNoteFromSubmission({
        studentId,
        question,
        submissionId: submissionRecord.id,
        execution,
        evaluation,
        code: writtenAnswer || code,
        language,
        hintStageUsed,
      });

      // Synchronize into Unified Student Intelligence OS (DNA + Placement Profile + Roadmap)
      try {
        await publishStudentIntelligenceEvent({
          studentId,
          eventType: "question_bank_evaluated",
          sourceModule: "question_bank",
          idempotencyKey: submissionRecord.id,
          payload: {
            questionId: question.id,
            title: question.title,
            domain: question.domain,
            topic: question.topic,
            difficulty: question.difficulty,
            score: evaluation.overallScore,
          },
        });
      } catch {
        // Non-fatal sync
      }

      // Record verified Student DNA evidence ONLY when genuinely accepted/evaluated >= 70
      if (
        (execution.verdict === "accepted" || execution.verdict === "evaluated") &&
        evaluation.overallScore >= 70
      ) {
        try {
          await addStudentEvidenceRecord(studentId, {
            sourceType: "assessment",
            sourceId: `qb:${submissionRecord.id}`,
            userId: studentId,
            skillRaw: question.topic,
            evidenceType: "question_bank_verified",
            claim: `Verified solution for '${question.title}' (${question.domain} / ${question.topic}) in ${language} with ${evaluation.overallScore}/100 score.`,
            strength: Math.min(1, evaluation.overallScore / 100),
            trustedServerVerified: true,
            metadata: {
              questionId: question.id,
              score: evaluation.overallScore,
              language,
              hintStageUsed,
              passedPublic: execution.passedPublic,
              passedHidden: execution.passedHidden,
            },
          });
        } catch {
          // Non-fatal DNA update
        }
      }
    }

    return NextResponse.json({
      success: execution.success,
      execution,
      evaluation,
      submission: submissionRecord,
      autoCapturedBrainNote: brainCapture?.capturedNote || null,
      detectedPattern: brainCapture?.detectedPattern || null,
    });
  } catch (error: any) {
    console.error("[api/question-bank/execute] POST error:", error);
    return NextResponse.json(
      { success: false, error: "EXECUTION_ERROR", message: error.message || "Failed to evaluate submission." },
      { status: 500 }
    );
  }
}

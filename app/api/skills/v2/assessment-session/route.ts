/**
 * app/api/skills/v2/assessment-session/route.ts
 *
 * Full-Screen Independent Skill Assessment Session API:
 * - GET: Hydrates sanitized blueprint, available role flavors, strict 10-state skill lifecycle,
 *        active/completed sessions, verified credentials, and Role Readiness coverage.
 * - POST (`start_session`, `save_stage`, `run_stage_code`, `record_integrity`, `submit_session`,
 *         `record_learning_complete`).
 *
 * Zero answer keys or hidden test inputs/expected outputs ever leave this route.
 */

import { NextRequest, NextResponse } from "next/server";
import { requireStudentOwnership } from "@/lib/auth/server";
import { enforceApiRateLimit } from "@/lib/security/http-hardening";
import { DNA_NO_STORE_HEADERS } from "@/lib/dna/security-audit";
import {
  buildAssessmentBlueprint,
  CORE_ROLE_COMPETENCY_MATRICES,
  getAvailableRoleFlavorsForSkill,
  sanitizeBlueprintForClient,
} from "@/lib/skills/v2/assessment-blueprint";
import {
  autosaveAssessmentStage,
  computeStudentSkillStateRecord,
  evaluateCandidateRoleReadiness,
  getAllTrackedSkillStatesForCandidate,
  getCandidateAssessmentSessions,
  getCandidateVerifiedCredentials,
  logSessionIntegrityEvent,
  recordLessonLearningProgress,
  sanitizeSessionForClient,
  startIndependentAssessmentSession,
  submitIndependentAssessmentSession,
} from "@/lib/skills/v2/assessment-session-store";
import { runVerifiedExerciseExecution } from "@/lib/skills/v2/server-code-runner";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const limited = enforceApiRateLimit(req, "skills-v2-assess-get", 90, 60);
    if (limited) return limited;

    const { searchParams } = new URL(req.url);
    const access = await requireStudentOwnership(req, searchParams.get("candidateId"), {
      allowTestBypassWithoutCookie: true,
    });
    if (!access.ok) return access.response;
    const candidateId = access.studentId;

    const skillSlug = searchParams.get("skillSlug") || "";
    const roleFlavor = searchParams.get("roleFlavor") || "general";
    const roleReadinessSlug = searchParams.get("roleSlug") || "";

    const roleReadiness = roleReadinessSlug
      ? evaluateCandidateRoleReadiness(candidateId, roleReadinessSlug)
      : null;

    if (!skillSlug) {
      return NextResponse.json(
        {
          success: true,
          skillStates: getAllTrackedSkillStatesForCandidate(candidateId),
          credentials: getCandidateVerifiedCredentials(candidateId),
          roleReadiness,
          availableRoles: Object.values(CORE_ROLE_COMPETENCY_MATRICES).map((r) => ({
            roleSlug: r.roleSlug,
            roleTitle: r.roleTitle,
          })),
        },
        { headers: DNA_NO_STORE_HEADERS }
      );
    }

    const blueprint = buildAssessmentBlueprint({ skillSlug, roleFlavor });
    if (!blueprint) {
      return NextResponse.json(
        { success: false, error: `Skill '${skillSlug}' not found.` },
        { status: 404, headers: DNA_NO_STORE_HEADERS }
      );
    }

    const skillState = computeStudentSkillStateRecord(candidateId, blueprint.skillSlug);
    const sessions = getCandidateAssessmentSessions(candidateId, blueprint.skillSlug).map(
      sanitizeSessionForClient
    );
    const activeSession = sessions.find((s) => s.status === "in_progress") || null;
    const completedReports = sessions
      .filter((s) => s.status === "submitted" && s.report)
      .map((s) => s.report!);

    return NextResponse.json(
      {
        success: true,
        skillState,
        roleFlavors: getAvailableRoleFlavorsForSkill(blueprint.skillSlug),
        blueprint: sanitizeBlueprintForClient(blueprint),
        activeSession,
        completedReports,
        credentials: getCandidateVerifiedCredentials(candidateId, blueprint.skillSlug),
        roleReadiness,
      },
      { headers: DNA_NO_STORE_HEADERS }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to load assessment environment." },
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

    const limited = enforceApiRateLimit(req, "skills-v2-assess-post", 45, 60, candidateId);
    if (limited) return limited;

    const action = String(body.action || "");

    if (action === "record_learning_complete") {
      const skillSlug = String(body.skillSlug || "");
      const lessonSlug = String(body.lessonSlug || "");
      if (!skillSlug || !lessonSlug) {
        return NextResponse.json(
          { success: false, error: "skillSlug and lessonSlug required." },
          { status: 400, headers: DNA_NO_STORE_HEADERS }
        );
      }
      recordLessonLearningProgress({ candidateId, skillSlug, lessonSlug });
      return NextResponse.json(
        { success: true, skillState: computeStudentSkillStateRecord(candidateId, skillSlug) },
        { headers: DNA_NO_STORE_HEADERS }
      );
    }

    if (action === "start_session") {
      const skillSlug = String(body.skillSlug || "");
      const roleFlavor = String(body.roleFlavor || "general");
      const res = startIndependentAssessmentSession({
        candidateId,
        skillSlug,
        roleFlavor,
        accommodations: body.accommodations,
      });
      if (!res.ok) {
        return NextResponse.json(
          { success: false, error: res.error },
          { status: 400, headers: DNA_NO_STORE_HEADERS }
        );
      }
      return NextResponse.json(
        {
          success: true,
          session: sanitizeSessionForClient(res.session),
          skillState: computeStudentSkillStateRecord(candidateId, res.session.skillSlug),
        },
        { headers: DNA_NO_STORE_HEADERS }
      );
    }

    if (action === "save_stage") {
      const sessionId = String(body.sessionId || "");
      const answers = Array.isArray(body.answers) ? body.answers : [];
      const res = autosaveAssessmentStage({ candidateId, sessionId, answers });
      if (!res.ok) {
        return NextResponse.json(
          { success: false, error: res.error },
          { status: 400, headers: DNA_NO_STORE_HEADERS }
        );
      }
      return NextResponse.json(
        { success: true, lastSavedAt: res.session.lastSavedAt },
        { headers: DNA_NO_STORE_HEADERS }
      );
    }

    if (action === "run_stage_code") {
      const sessionId = String(body.sessionId || "");
      const taskId = String(body.taskId || "");
      const code = typeof body.code === "string" ? body.code : "";
      const submissionId = typeof body.submissionId === "string" ? body.submissionId : undefined;

      const session = getCandidateAssessmentSessions(candidateId).find((s) => s.id === sessionId);
      if (!session || session.status !== "in_progress") {
        return NextResponse.json(
          { success: false, error: "Active assessment session not found." },
          { status: 404, headers: DNA_NO_STORE_HEADERS }
        );
      }
      const task = session.blueprintSnapshot.stages
        .flatMap((st) => st.tasks)
        .find((t) => t.id === taskId);
      if (!task) {
        return NextResponse.json(
          { success: false, error: "Assessment task not found." },
          { status: 404, headers: DNA_NO_STORE_HEADERS }
        );
      }

      const exec = await runVerifiedExerciseExecution({
        language: task.language || "python",
        code,
        entryFunction: task.entryFunction || "solve",
        testCases: task.testCases || [],
        expectedDomChecks: task.expectedDomChecks,
        topicTitle: session.blueprintSnapshot.skillTitle,
        subtopic: task.competencyTarget,
        submissionId,
      });

      // Persist latest code snapshot into session durably via autosave helper
      autosaveAssessmentStage({
        candidateId,
        sessionId,
        answers: [
          {
            taskId: task.id,
            codeAnswer: code,
            executionResult: {
              passed: exec.passed,
              score: exec.score,
              executionStatus: exec.executionStatus,
              verdict: exec.verdict,
              submissionId: exec.submissionId,
              correlationId: exec.correlationId,
              codeSha256: exec.codeSha256,
            },
          },
        ],
      });

      // During independent assessment, strip hints before returning execution diagnostic!
      const cleanDiagnostic = exec.diagnostic
        ? { ...exec.diagnostic, progressiveHints: ["Hints disabled during independent assessment.", "", ""] as [string, string, string] }
        : null;

      return NextResponse.json(
        {
          ...exec,
          diagnostic: cleanDiagnostic,
        },
        { headers: DNA_NO_STORE_HEADERS }
      );
    }

    if (action === "record_integrity") {
      const sessionId = String(body.sessionId || "");
      const eventType = String(body.eventType || "visibility_hidden") as any;
      const detail = typeof body.detail === "string" ? body.detail : undefined;
      const res = logSessionIntegrityEvent({ candidateId, sessionId, eventType, detail });
      if (!res.ok) {
        return NextResponse.json(
          { success: false, error: res.error },
          { status: 400, headers: DNA_NO_STORE_HEADERS }
        );
      }
      return NextResponse.json(
        { success: true, eventsCount: res.eventsCount },
        { headers: DNA_NO_STORE_HEADERS }
      );
    }

    if (action === "submit_session") {
      const sessionId = String(body.sessionId || "");
      const finalAnswers = Array.isArray(body.finalAnswers) ? body.finalAnswers : undefined;
      const res = await submitIndependentAssessmentSession({
        candidateId,
        sessionId,
        finalAnswers,
      });
      if (!res.ok) {
        return NextResponse.json(
          { success: false, error: res.error },
          { status: 400, headers: DNA_NO_STORE_HEADERS }
        );
      }
      return NextResponse.json(
        {
          success: true,
          report: res.report,
          session: sanitizeSessionForClient(res.session),
          skillState: computeStudentSkillStateRecord(candidateId, res.session.skillSlug),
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
      { success: false, error: err?.message || "Assessment operation failed." },
      { status: 500, headers: DNA_NO_STORE_HEADERS }
    );
  }
}

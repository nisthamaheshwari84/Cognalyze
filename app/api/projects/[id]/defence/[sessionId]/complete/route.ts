import { NextRequest, NextResponse } from "next/server";
import {
  buildPilHeaders,
  enforceStudentFairRateLimit,
  requireOwnedProject,
} from "@/lib/projects/auth";
import {
  completeDefenceSessionAndBuildReport,
  syncProjectToStudentDNA,
} from "@/lib/projects/defence-engine";
import {
  getDefenceSessionById,
  getLatestProjectSnapshot,
  saveDefenceSession,
  saveLearningGap,
  saveProjectWorkspace,
  withProjectEntityLock,
} from "@/lib/projects/store";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  props: { params: Promise<{ id: string; sessionId: string }> }
) {
  const { id, sessionId } = await props.params;
  const check = await requireOwnedProject(req, id);
  if (!check.ok) return check.response;

  const studentId = check.auth.user.id;
  const corr = check.correlationId;

  const limited = enforceStudentFairRateLimit(studentId, "mutation", corr);
  if (limited) return limited;

  const result = await withProjectEntityLock(`defence:${studentId}:${sessionId}`, async () => {
    const session = await getDefenceSessionById(sessionId, id, studentId);
    if (!session) {
      return {
        status: 404,
        payload: { success: false, error: "Defence session not found.", correlationId: corr },
      };
    }

    // Idempotent completion guard: prevent duplicate DNA writes or duplicate learning gaps on double-click
    if (session.status === "COMPLETED") {
      return {
        status: 200,
        payload: {
          success: true,
          alreadyCompleted: true,
          session,
          report: session.evaluationReport,
          gapsCreated: [],
          dnaSync: { synced: false, reason: "Defence evaluation already finalized cleanly." },
          correlationId: corr,
        },
      };
    }

    const snapshot = await getLatestProjectSnapshot(id, studentId);
    const { completedSession, report, gapsToCreate } = completeDefenceSessionAndBuildReport({
      session,
      workspace: check.workspace,
      snapshot,
    });

    await saveDefenceSession(completedSession);
    for (const gap of gapsToCreate) {
      await saveLearningGap(gap);
    }

    let dnaSync = null;
    if (report.overallVerdict === "STRONG_DEFENCE" || report.overallVerdict === "DEVELOPING_DEFENCE") {
      dnaSync = await syncProjectToStudentDNA({
        workspace: check.workspace,
        snapshot,
        defenceSession: completedSession,
      });
      await saveProjectWorkspace({ ...check.workspace, stage: "DEFENCE_VERIFIED" });
    }

    return {
      status: 200,
      payload: {
        success: true,
        session: completedSession,
        report,
        gapsCreated: gapsToCreate,
        dnaSync,
        correlationId: corr,
      },
    };
  });

  return NextResponse.json(result.payload, {
    status: result.status,
    headers: buildPilHeaders(corr),
  });
}

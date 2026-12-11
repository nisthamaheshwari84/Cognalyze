import { NextRequest, NextResponse } from "next/server";
import {
  buildPilHeaders,
  enforceStudentFairRateLimit,
  requireOwnedProject,
} from "@/lib/projects/auth";
import { projectIdempotencyCache } from "@/lib/projects/cache";
import { processDefenceTurn } from "@/lib/projects/defence-engine";
import { analyzeSharedScreenFrame } from "@/lib/projects/multimodal";
import {
  getDefenceSessionById,
  getLatestProjectSnapshot,
  getProjectContribution,
  listProjectDefenceSessions,
  saveDefenceSession,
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

  const idemHeader = req.headers.get("idempotency-key");
  if (idemHeader) {
    const cached = projectIdempotencyCache.get(`turn:${studentId}:${sessionId}:${idemHeader}`);
    if (cached) {
      return NextResponse.json(cached.body, {
        status: cached.status,
        headers: buildPilHeaders(corr, { "X-Idempotent-Replay": "true" }),
      });
    }
  }

  try {
    const body = await req.json().catch(() => ({}));
    const studentAnswer = String(body.answer || "").trim();
    if (!studentAnswer && !body.requestHint) {
      return NextResponse.json(
        { success: false, error: "Answer text is required.", correlationId: corr },
        { status: 400, headers: buildPilHeaders(corr) }
      );
    }

    // Optional live shared screen frame analysis (strictly opt-in per turn)
    let screenObservation: string | null = null;
    let screenInspected = false;
    if (typeof body.screenFrameDataUrl === "string" && body.screenFrameDataUrl.startsWith("data:image/")) {
      const visionRes = await analyzeSharedScreenFrame({
        imageDataUrl: body.screenFrameDataUrl,
        projectTitle: check.workspace.title,
        currentQuestion: typeof body.currentQuestion === "string" ? body.currentQuestion : undefined,
      });
      screenInspected = visionRes.inspected;
      screenObservation = visionRes.observation;
    }

    const voiceMetrics =
      body.voiceMetrics && typeof body.voiceMetrics === "object"
        ? {
            wordsPerMinute: Math.max(0, Math.min(350, Number(body.voiceMetrics.wordsPerMinute) || 0)),
            fillerWordCount: Math.max(0, Math.min(100, Number(body.voiceMetrics.fillerWordCount) || 0)),
            speakingDurationSec: Math.max(0, Math.min(600, Number(body.voiceMetrics.speakingDurationSec) || 0)),
          }
        : undefined;

    const lockResult = await withProjectEntityLock(`defence:${studentId}:${sessionId}`, async () => {
      const session = await getDefenceSessionById(sessionId, id, studentId);
      if (!session) {
        return { status: 404, payload: { success: false, error: "Defence session not found.", correlationId: corr } };
      }
      if (session.status === "COMPLETED") {
        return { status: 409, payload: { success: false, error: "Session already completed.", correlationId: corr } };
      }

      const [snapshot, priorSessions, contribution] = await Promise.all([
        getLatestProjectSnapshot(id, studentId),
        listProjectDefenceSessions(id, studentId, 15, 0),
        getProjectContribution(id, studentId),
      ]);

      const priorAskedHashes = priorSessions
        .filter((s) => s.id !== sessionId)
        .flatMap((s) => s.askedQuestionHashes || []);

      const result = await processDefenceTurn({
        session,
        workspace: check.workspace,
        snapshot,
        studentAnswer: studentAnswer || "I need a hint on this question.",
        modality: body.modality === "voice_transcript" ? "voice_transcript" : "text",
        requestHint: Boolean(body.requestHint),
        priorAskedHashes,
        contribution,
        screenObservation,
        screenInspected,
        activeSlideNumber: typeof body.activeSlideNumber === "number" ? body.activeSlideNumber : undefined,
        voiceMetrics,
      });

      const saved = await saveDefenceSession(result.updatedSession);
      return {
        status: 200,
        payload: {
          success: true,
          session: saved,
          verdict: result.verdict,
          feedback: result.feedback,
          nextQuestion: result.nextQuestion,
          nextStage: result.nextStage,
          screenInspected,
          screenObservation,
          correlationId: corr,
        },
      };
    });

    if (idemHeader && lockResult.status === 200) {
      projectIdempotencyCache.set(
        `turn:${studentId}:${sessionId}:${idemHeader}`,
        { status: 200, body: lockResult.payload },
        120_000
      );
    }

    return NextResponse.json(lockResult.payload, {
      status: lockResult.status,
      headers: buildPilHeaders(corr),
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to evaluate turn.";
    return NextResponse.json(
      { success: false, error: msg, correlationId: corr },
      { status: 500, headers: buildPilHeaders(corr) }
    );
  }
}

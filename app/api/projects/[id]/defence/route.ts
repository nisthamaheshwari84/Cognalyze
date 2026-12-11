import { NextRequest, NextResponse } from "next/server";
import {
  buildPilHeaders,
  enforceStudentFairRateLimit,
  requireOwnedProject,
} from "@/lib/projects/auth";
import { startProjectDefenceSession } from "@/lib/projects/defence-engine";
import { assertSafeGitHubOrExternalUrl } from "@/lib/projects/sanitizer";
import {
  deleteDefenceSession,
  getLatestProjectSnapshot,
  listProjectDefenceSessions,
  saveDefenceSession,
} from "@/lib/projects/store";
import { DifficultyLevel, EvaluatorPersona, ProjectDefenceSession } from "@/lib/projects/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const check = await requireOwnedProject(req, id);
  if (!check.ok) return check.response;
  const corr = check.correlationId;
  const studentId = check.auth.user.id;

  const limited = enforceStudentFairRateLimit(studentId, "read", corr);
  if (limited) return limited;

  const { searchParams } = new URL(req.url);
  const limit = Math.max(1, Math.min(30, Number(searchParams.get("limit") || 20)));
  const offset = Math.max(0, Number(searchParams.get("offset") || 0));

  const sessions = await listProjectDefenceSessions(id, studentId, limit, offset);
  return NextResponse.json({ success: true, sessions, correlationId: corr }, { headers: buildPilHeaders(corr) });
}

export async function POST(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const check = await requireOwnedProject(req, id);
  if (!check.ok) return check.response;
  const corr = check.correlationId;
  const studentId = check.auth.user.id;

  const limited = enforceStudentFairRateLimit(studentId, "mutation", corr);
  if (limited) return limited;

  try {
    const body = await req.json().catch(() => ({}));
    const snapshot = await getLatestProjectSnapshot(id, studentId);

    let safeDemoUrl: string | null = null;
    if (typeof body.demoUrl === "string" && body.demoUrl.trim()) {
      const urlCheck = assertSafeGitHubOrExternalUrl(body.demoUrl.trim());
      if (urlCheck.ok && urlCheck.sanitizedUrl) {
        safeDemoUrl = urlCheck.sanitizedUrl;
      }
    }

    const consentSnapshot =
      body.consentSnapshot && typeof body.consentSnapshot === "object"
        ? {
            voiceEnabled: Boolean(body.consentSnapshot.voiceEnabled),
            cameraEnabled: Boolean(body.consentSnapshot.cameraEnabled),
            screenShareEnabled: Boolean(body.consentSnapshot.screenShareEnabled),
            consentedAt: new Date().toISOString(),
          }
        : null;

    const session = await startProjectDefenceSession({
      workspace: check.workspace,
      snapshot,
      persona: (body.persona as EvaluatorPersona) || "technical_interviewer",
      customPersonaLabel: typeof body.customPersonaLabel === "string" ? body.customPersonaLabel.slice(0, 80) : undefined,
      adversarialMode: Boolean(body.adversarialMode),
      simulationFocus: (body.simulationFocus as ProjectDefenceSession["simulationFocus"]) || "mixed",
      difficultyLevel: (body.difficultyLevel as DifficultyLevel) || (check.workspace.domainType === "beginner_web" ? "beginner" : "intermediate"),
      durationMinutes: Number(body.durationMinutes) || 15,
      languagePreference: body.languagePreference === "hinglish" ? "hinglish" : "en",
      demoUrl: safeDemoUrl,
      consentSnapshot,
    });

    const saved = await saveDefenceSession(session);
    return NextResponse.json({ success: true, session: saved, correlationId: corr }, { status: 201, headers: buildPilHeaders(corr) });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to start project defence session.";
    return NextResponse.json(
      { success: false, error: msg, correlationId: corr },
      { status: 500, headers: buildPilHeaders(corr) }
    );
  }
}

export async function DELETE(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const check = await requireOwnedProject(req, id);
  if (!check.ok) return check.response;
  const corr = check.correlationId;
  const studentId = check.auth.user.id;

  const limited = enforceStudentFairRateLimit(studentId, "mutation", corr);
  if (limited) return limited;

  const { searchParams } = new URL(req.url);
  const sessionId = searchParams.get("sessionId");
  if (!sessionId) {
    return NextResponse.json(
      { success: false, error: "sessionId query parameter is required.", correlationId: corr },
      { status: 400, headers: buildPilHeaders(corr) }
    );
  }

  const deleted = await deleteDefenceSession(sessionId, id, studentId);
  if (!deleted) {
    return NextResponse.json(
      { success: false, error: "Defence session not found.", correlationId: corr },
      { status: 404, headers: buildPilHeaders(corr) }
    );
  }

  return NextResponse.json({ success: true, deletedSessionId: sessionId, correlationId: corr }, { headers: buildPilHeaders(corr) });
}

import { NextRequest, NextResponse } from "next/server";
import { PIL_NO_STORE_HEADERS, requireOwnedProject } from "@/lib/projects/auth";
import {
  generateComprehensionChallenges,
  syncProjectToStudentDNA,
} from "@/lib/projects/defence-engine";
import {
  getLatestProjectSnapshot,
  getProjectContribution,
  listProjectDefenceSessions,
  listProjectLearningGaps,
  saveLearningGap,
  saveProjectContribution,
} from "@/lib/projects/store";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const check = await requireOwnedProject(req, id);
  if (!check.ok) return check.response;

  const snapshot = await getLatestProjectSnapshot(id, check.auth.user.id);
  const challenges = generateComprehensionChallenges({
    workspace: check.workspace,
    snapshot,
  });
  return NextResponse.json({ success: true, challenges }, { headers: PIL_NO_STORE_HEADERS });
}

export async function POST(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const check = await requireOwnedProject(req, id);
  if (!check.ok) return check.response;

  const studentId = check.auth.user.id;
  const body = await req.json().catch(() => ({}));

  if (body.action === "sync_dna") {
    const snapshot = await getLatestProjectSnapshot(id, studentId);
    const sessions = await listProjectDefenceSessions(id, studentId);
    const latestCompleted = sessions.find((s) => s.status === "COMPLETED") || null;
    const syncRes = await syncProjectToStudentDNA({
      workspace: check.workspace,
      snapshot,
      defenceSession: latestCompleted,
    });
    return NextResponse.json({ success: true, ...syncRes }, { headers: PIL_NO_STORE_HEADERS });
  }

  if (body.action === "resolve_gap" && typeof body.gapId === "string") {
    const gaps = await listProjectLearningGaps(id, studentId);
    const target = gaps.find((g) => g.id === body.gapId);
    if (!target) {
      return NextResponse.json({ success: false, error: "Learning gap not found." }, { status: 404, headers: PIL_NO_STORE_HEADERS });
    }
    const explanationText = String(body.explanation || "").trim();
    const isSubstantive = explanationText.length >= 35;
    const updated = await saveLearningGap({
      ...target,
      status: isSubstantive ? "VERIFIED_RESOLVED" : "IN_REMEDIATION",
      resolvedAt: isSubstantive ? new Date().toISOString() : null,
    });
    return NextResponse.json(
      {
        success: true,
        gap: updated,
        message: isSubstantive
          ? "Gap explanation verified and marked resolved."
          : "Explanation too brief; explain concrete cause and fix mechanism (>= 35 chars) to resolve.",
      },
      { headers: PIL_NO_STORE_HEADERS }
    );
  }

  if (body.action === "verify_module" && typeof body.moduleName === "string") {
    const existing = await getProjectContribution(id, studentId);
    if (existing) {
      const nextVerified = Array.from(new Set([...existing.verifiedModules, body.moduleName.trim()]));
      const updated = await saveProjectContribution({ ...existing, verifiedModules: nextVerified });
      return NextResponse.json({ success: true, contribution: updated }, { headers: PIL_NO_STORE_HEADERS });
    }
  }

  return NextResponse.json({ success: false, error: "Unsupported understand action." }, { status: 400, headers: PIL_NO_STORE_HEADERS });
}

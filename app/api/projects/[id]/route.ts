import { NextRequest, NextResponse } from "next/server";
import {
  buildPilHeaders,
  enforceStudentFairRateLimit,
  requireOwnedProject,
} from "@/lib/projects/auth";
import { invalidateStudentProjectCache } from "@/lib/projects/cache";
import { evaluateProjectFeasibilityAndPlan, synthesizeProjectContextGraph } from "@/lib/projects/intelligence-engine";
import { listOwnedProjectJobs } from "@/lib/projects/queue";
import {
  deleteStudentProject,
  getLatestProjectSnapshot,
  getProjectContribution,
  listProjectAnalyses,
  listProjectDefenceSessions,
  listProjectLearningGaps,
  listProjectMilestones,
  newProjectId,
  replaceProjectMilestones,
  saveProjectContribution,
  saveProjectWorkspace,
  withProjectEntityLock,
} from "@/lib/projects/store";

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
  const analysesLimit = Math.max(1, Math.min(30, Number(searchParams.get("analysesLimit") || 15)));
  const sessionsLimit = Math.max(1, Math.min(30, Number(searchParams.get("sessionsLimit") || 15)));

  const [milestones, snapshot, analyses, defenceSessions, learningGaps, contribution, jobs] = await Promise.all([
    listProjectMilestones(id, studentId),
    getLatestProjectSnapshot(id, studentId),
    listProjectAnalyses(id, studentId, analysesLimit, 0),
    listProjectDefenceSessions(id, studentId, sessionsLimit, 0),
    listProjectLearningGaps(id, studentId),
    getProjectContribution(id, studentId),
    listOwnedProjectJobs(id, studentId, 10),
  ]);

  return NextResponse.json(
    {
      success: true,
      project: check.workspace,
      milestones,
      snapshot,
      analyses,
      defenceSessions,
      learningGaps,
      contribution,
      jobs,
      correlationId: corr,
    },
    { headers: buildPilHeaders(corr) }
  );
}

export async function PATCH(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const check = await requireOwnedProject(req, id);
  if (!check.ok) return check.response;
  const corr = check.correlationId;
  const studentId = check.auth.user.id;

  const limited = enforceStudentFairRateLimit(studentId, "mutation", corr);
  if (limited) return limited;

  try {
    const body = await req.json().catch(() => ({}));

    const updated = await withProjectEntityLock(`proj:${studentId}:${id}`, async () => {
      const workspace = { ...check.workspace };

      if (typeof body.title === "string" && body.title.trim()) workspace.title = body.title.trim().slice(0, 140);
      if (typeof body.problemStatement === "string") workspace.problemStatement = body.problemStatement.trim().slice(0, 2000);
      if (typeof body.targetUsers === "string") workspace.targetUsers = body.targetUsers.trim().slice(0, 500);
      if (typeof body.aiUsageDeclared === "boolean") workspace.aiUsageDeclared = body.aiUsageDeclared;
      if (typeof body.teamSize === "number") workspace.teamSize = Math.max(1, Math.min(10, body.teamSize));
      if (typeof body.availableHoursPerWeek === "number") workspace.availableHoursPerWeek = Math.max(1, Math.min(80, body.availableHoursPerWeek));

      if (typeof body.toggleMilestoneId === "string" && body.milestoneStatus) {
        const existing = await listProjectMilestones(id, studentId);
        const mapped = existing.map((m) =>
          m.id === body.toggleMilestoneId
            ? {
                ...m,
                status: body.milestoneStatus,
                completedAt: body.milestoneStatus === "COMPLETED" ? new Date().toISOString() : null,
              }
            : m
        );
        await replaceProjectMilestones(id, studentId, mapped);
      }

      if (typeof body.declaredRole === "string" || Array.isArray(body.ownedModules)) {
        const prev = await getProjectContribution(id, studentId);
        await saveProjectContribution({
          id: prev?.id || newProjectId("contrib"),
          projectId: id,
          studentId,
          declaredRole: typeof body.declaredRole === "string" ? body.declaredRole.slice(0, 80) : prev?.declaredRole || "Developer",
          ownedModules: Array.isArray(body.ownedModules)
            ? body.ownedModules.map(String).slice(0, 12)
            : prev?.ownedModules || [],
          commitSignals: prev?.commitSignals || {},
          verifiedModules: prev?.verifiedModules || [],
          notes: typeof body.contributionNotes === "string" ? body.contributionNotes.slice(0, 500) : prev?.notes || "",
          updatedAt: new Date().toISOString(),
        });
      }

      if (body.recalculateFeasibility) {
        const snapshot = await getLatestProjectSnapshot(id, studentId);
        workspace.contextGraph = synthesizeProjectContextGraph({ workspace, snapshot });
        workspace.domainType = workspace.contextGraph.domainType;
        const evalRes = await evaluateProjectFeasibilityAndPlan({ workspace, studentId });
        workspace.feasibilityReport = evalRes.feasibility;
        workspace.scopePlan = evalRes.scopePlan;
      }

      const saved = await saveProjectWorkspace(workspace);
      invalidateStudentProjectCache(studentId, id);
      const [milestones, contribution] = await Promise.all([
        listProjectMilestones(id, studentId),
        getProjectContribution(id, studentId),
      ]);
      return { saved, milestones, contribution };
    });

    return NextResponse.json(
      {
        success: true,
        project: updated.saved,
        milestones: updated.milestones,
        contribution: updated.contribution,
        correlationId: corr,
      },
      { headers: buildPilHeaders(corr) }
    );
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to update project workspace.";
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

  const limited = enforceStudentFairRateLimit(check.auth.user.id, "mutation", corr);
  if (limited) return limited;

  await deleteStudentProject(id, check.auth.user.id);
  invalidateStudentProjectCache(check.auth.user.id, id);
  return NextResponse.json({ success: true, deletedId: id, correlationId: corr }, { headers: buildPilHeaders(corr) });
}

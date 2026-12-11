import { NextRequest, NextResponse } from "next/server";
import {
  buildPilHeaders,
  enforceStudentFairRateLimit,
  requireProjectUser,
} from "@/lib/projects/auth";
import { projectIdempotencyCache } from "@/lib/projects/cache";
import { collectProjectEvidence } from "@/lib/projects/repo-collector";
import {
  discoverProblemsForStudent,
  evaluateProjectFeasibilityAndPlan,
  synthesizeProjectContextGraph,
} from "@/lib/projects/intelligence-engine";
import {
  listStudentProjectsPaginated,
  newProjectId,
  replaceProjectMilestones,
  saveProjectContribution,
  saveProjectSnapshot,
  saveProjectWorkspace,
} from "@/lib/projects/store";
import { ProjectWorkspace } from "@/lib/projects/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const userCheck = await requireProjectUser(req);
  if (!userCheck.ok) return userCheck.response;
  const studentId = userCheck.auth.user.id;
  const corr = userCheck.correlationId;

  const { searchParams } = new URL(req.url);
  if (searchParams.get("action") === "discover") {
    const limited = enforceStudentFairRateLimit(studentId, "expensive_ai", corr);
    if (limited) return limited;

    const discovery = await discoverProblemsForStudent({
      studentId,
      interestDomain: searchParams.get("domain") || undefined,
      academicYear: searchParams.get("year") || undefined,
      customIdea: searchParams.get("idea") || undefined,
    });
    return NextResponse.json(
      { success: true, correlationId: corr, ...discovery },
      { headers: buildPilHeaders(corr) }
    );
  }

  const limited = enforceStudentFairRateLimit(studentId, "read", corr);
  if (limited) return limited;

  const limit = Math.max(1, Math.min(50, Number(searchParams.get("limit") || 20)));
  const offset = Math.max(0, Number(searchParams.get("offset") || 0));
  const { projects, total } = await listStudentProjectsPaginated(studentId, { limit, offset });

  return NextResponse.json(
    { success: true, projects, total, limit, offset, correlationId: corr },
    { headers: buildPilHeaders(corr) }
  );
}

export async function POST(req: NextRequest) {
  const userCheck = await requireProjectUser(req);
  if (!userCheck.ok) return userCheck.response;
  const studentId = userCheck.auth.user.id;
  const corr = userCheck.correlationId;

  try {
    const body = await req.json().catch(() => ({}));
    if (body.action === "discover") {
      const limited = enforceStudentFairRateLimit(studentId, "expensive_ai", corr);
      if (limited) return limited;

      const discovery = await discoverProblemsForStudent({
        studentId,
        interestDomain: body.interestDomain,
        academicYear: body.academicYear,
        customIdea: body.customIdea,
      });
      return NextResponse.json(
        { success: true, correlationId: corr, ...discovery },
        { headers: buildPilHeaders(corr) }
      );
    }

    const limited = enforceStudentFairRateLimit(studentId, "mutation", corr);
    if (limited) return limited;

    // Duplicate creation prevention via Idempotency-Key header
    const idemHeader = req.headers.get("idempotency-key");
    if (idemHeader) {
      const cached = projectIdempotencyCache.get(`create:${studentId}:${idemHeader}`);
      if (cached) {
        return NextResponse.json(cached.body, {
          status: cached.status,
          headers: buildPilHeaders(corr, { "X-Idempotent-Replay": "true" }),
        });
      }
    }

    const title = String(body.title || "").trim().slice(0, 140);
    if (!title) {
      return NextResponse.json(
        { success: false, error: "Project title is required.", correlationId: corr },
        { status: 400, headers: buildPilHeaders(corr) }
      );
    }

    const projectId = newProjectId("proj");
    const now = new Date().toISOString();

    const sourceType: ProjectWorkspace["sourceType"] = body.repoUrl
      ? "github"
      : Array.isArray(body.providedFiles) && body.providedFiles.length > 0
        ? "archive"
        : "idea";

    let snapshot = null;
    let syncWarning: string | null = null;
    if (sourceType !== "idea") {
      const collected = await collectProjectEvidence({
        projectId,
        studentId,
        repoUrl: typeof body.repoUrl === "string" ? body.repoUrl.trim() : undefined,
        providedFiles: Array.isArray(body.providedFiles) ? body.providedFiles : undefined,
      });
      if (!collected.ok && body.repoUrl) {
        syncWarning = collected.error || "Repository sync deferred.";
      } else if (collected.snapshot) {
        snapshot = await saveProjectSnapshot(collected.snapshot);
      }
    }

    const baseWorkspace: ProjectWorkspace = {
      id: projectId,
      studentId,
      title,
      stage: snapshot ? "BUILDING" : "FEASIBILITY",
      domainType: "general_software",
      sourceType,
      problemStatement: String(body.problemStatement || "").trim().slice(0, 2000),
      targetUsers: String(body.targetUsers || "").trim().slice(0, 500),
      repoUrl: typeof body.repoUrl === "string" && body.repoUrl.trim() ? body.repoUrl.trim() : null,
      lastCommitSha: snapshot?.commitSha || null,
      aiUsageDeclared: Boolean(body.aiUsageDeclared),
      teamSize: Math.max(1, Math.min(10, Number(body.teamSize) || 1)),
      academicYear: typeof body.academicYear === "string" ? body.academicYear.slice(0, 40) : null,
      availableHoursPerWeek: Number(body.availableHoursPerWeek) || 10,
      contextGraph: synthesizeProjectContextGraph({
        workspace: {
          title,
          problemStatement: String(body.problemStatement || ""),
          targetUsers: String(body.targetUsers || ""),
          teamSize: Number(body.teamSize) || 1,
        },
        snapshot,
      }),
      createdAt: now,
      updatedAt: now,
    };
    baseWorkspace.domainType = baseWorkspace.contextGraph.domainType;

    const { feasibility, scopePlan, milestones } = await evaluateProjectFeasibilityAndPlan({
      workspace: baseWorkspace,
      studentId,
    });
    baseWorkspace.feasibilityReport = feasibility;
    baseWorkspace.scopePlan = scopePlan;

    const saved = await saveProjectWorkspace(baseWorkspace);
    const savedMilestones = await replaceProjectMilestones(projectId, studentId, milestones);

    if (baseWorkspace.teamSize > 1 || body.declaredRole || Array.isArray(body.ownedModules)) {
      await saveProjectContribution({
        id: newProjectId("contrib"),
        projectId,
        studentId,
        declaredRole: typeof body.declaredRole === "string" ? body.declaredRole.slice(0, 80) : "Developer",
        ownedModules: Array.isArray(body.ownedModules) ? body.ownedModules.map(String).slice(0, 12) : [],
        commitSignals: {
          totalRecentCommits: snapshot?.deterministicSignals.commitCountRecent,
          note: "Declared individual ownership; verified via project defence & file checks.",
        },
        verifiedModules: [],
        notes: "",
        updatedAt: now,
      });
    }

    const payload = {
      success: true,
      project: saved,
      milestones: savedMilestones,
      snapshot,
      syncWarning,
      correlationId: corr,
    };
    if (idemHeader) {
      projectIdempotencyCache.set(`create:${studentId}:${idemHeader}`, { status: 201, body: payload }, 120_000);
    }

    return NextResponse.json(payload, { status: 201, headers: buildPilHeaders(corr) });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to create project workspace.";
    return NextResponse.json(
      { success: false, error: msg, correlationId: corr },
      { status: 500, headers: buildPilHeaders(corr) }
    );
  }
}

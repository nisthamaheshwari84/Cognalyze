import { NextRequest, NextResponse } from "next/server";
import {
  buildPilHeaders,
  enforceStudentFairRateLimit,
  requireOwnedProject,
} from "@/lib/projects/auth";
import { invalidateStudentProjectCache } from "@/lib/projects/cache";
import { ensureProjectJobHandlersRegistered } from "@/lib/projects/job-handlers";
import { enqueueProjectJob } from "@/lib/projects/queue";
import { collectProjectEvidence } from "@/lib/projects/repo-collector";
import { synthesizeProjectContextGraph } from "@/lib/projects/intelligence-engine";
import {
  getLatestProjectSnapshot,
  saveProjectSnapshot,
  saveProjectWorkspace,
  withProjectEntityLock,
} from "@/lib/projects/store";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const check = await requireOwnedProject(req, id);
  if (!check.ok) return check.response;

  const studentId = check.auth.user.id;
  const corr = check.correlationId;
  const limited = enforceStudentFairRateLimit(studentId, "repo_sync", corr);
  if (limited) return limited;

  try {
    const body = await req.json().catch(() => ({}));
    const { searchParams } = new URL(req.url);
    const asyncMode = Boolean(body.async) || searchParams.get("async") === "true";

    const repoUrl = typeof body.repoUrl === "string" ? body.repoUrl.trim() : check.workspace.repoUrl || undefined;
    const providedFiles = Array.isArray(body.providedFiles) ? body.providedFiles : undefined;
    const forceRefresh = Boolean(body.forceRefresh);

    // Non-blocking background queue mode (`202 Accepted`) for heavy GitHub inspection
    if (asyncMode) {
      ensureProjectJobHandlersRegistered();
      const enqueued = await enqueueProjectJob({
        projectId: id,
        studentId,
        jobType: "repo_sync",
        priority: "LOW",
        correlationId: corr,
        idempotencyKey: `repo_sync:${studentId}:${id}:${repoUrl || "files"}:${forceRefresh ? Date.now() : check.workspace.lastCommitSha || "init"}`,
        payload: { repoUrl, providedFiles, forceRefresh },
      });

      if (!enqueued.ok) {
        return NextResponse.json(
          { success: false, error: enqueued.error, correlationId: corr },
          { status: enqueued.status, headers: buildPilHeaders(corr) }
        );
      }

      return NextResponse.json(
        {
          success: true,
          queued: true,
          deduplicated: enqueued.deduplicated,
          job: enqueued.job,
          pollUrl: `/api/projects/${id}/jobs?jobId=${enqueued.job.id}`,
          correlationId: corr,
        },
        { status: 202, headers: buildPilHeaders(corr) }
      );
    }

    // Synchronous bounded execution locked cleanly per project
    const result = await withProjectEntityLock(`sync:${studentId}:${id}`, async () => {
      const collected = await collectProjectEvidence({
        projectId: id,
        studentId,
        repoUrl,
        providedFiles,
        existingSha: forceRefresh ? null : check.workspace.lastCommitSha,
      });

      if (!collected.ok) {
        return { error: collected.error || "Repository sync failed." };
      }

      if (collected.cachedUnchanged) {
        const existingSnap = await getLatestProjectSnapshot(id, studentId);
        return {
          cachedUnchanged: true,
          project: check.workspace,
          snapshot: existingSnap,
        };
      }

      const snapshot = await saveProjectSnapshot(collected.snapshot!);
      const updatedContext = synthesizeProjectContextGraph({
        workspace: { ...check.workspace, repoUrl: repoUrl || check.workspace.repoUrl },
        snapshot,
      });

      const saved = await saveProjectWorkspace({
        ...check.workspace,
        sourceType: snapshot.sourceKind === "github" ? "github" : "archive",
        repoUrl: repoUrl || check.workspace.repoUrl,
        lastCommitSha: snapshot.commitSha,
        domainType: updatedContext.domainType,
        contextGraph: updatedContext,
        stage: check.workspace.stage === "DISCOVERY" || check.workspace.stage === "FEASIBILITY" ? "BUILDING" : check.workspace.stage,
      });

      invalidateStudentProjectCache(studentId, id);
      return { cachedUnchanged: false, project: saved, snapshot };
    });

    if ("error" in result) {
      return NextResponse.json(
        { success: false, error: result.error, correlationId: corr },
        { status: 400, headers: buildPilHeaders(corr) }
      );
    }

    return NextResponse.json(
      { success: true, correlationId: corr, ...result },
      { headers: buildPilHeaders(corr) }
    );
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to sync project repository.";
    return NextResponse.json(
      { success: false, error: msg, correlationId: corr },
      { status: 500, headers: buildPilHeaders(corr) }
    );
  }
}

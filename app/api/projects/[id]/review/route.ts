import { NextRequest, NextResponse } from "next/server";
import {
  buildPilHeaders,
  enforceStudentFairRateLimit,
  requireOwnedProject,
} from "@/lib/projects/auth";
import { ensureProjectJobHandlersRegistered } from "@/lib/projects/job-handlers";
import { enqueueProjectJob } from "@/lib/projects/queue";
import { runTargetedTechnicalReview } from "@/lib/projects/intelligence-engine";
import {
  getLatestProjectSnapshot,
  listProjectAnalyses,
  saveProjectAnalysisRun,
  saveProjectWorkspace,
} from "@/lib/projects/store";
import { ReviewScope } from "@/lib/projects/types";

export const dynamic = "force-dynamic";

const ALLOWED_SCOPES: ReviewScope[] = ["full", "database", "security", "architecture", "api", "ml", "testing"];

export async function POST(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const check = await requireOwnedProject(req, id);
  if (!check.ok) return check.response;

  const studentId = check.auth.user.id;
  const corr = check.correlationId;

  try {
    const body = await req.json().catch(() => ({}));
    const { searchParams } = new URL(req.url);

    // Optional finding fix verification toggle
    if (body.action === "mark_fixed" && typeof body.analysisId === "string" && typeof body.findingId === "string") {
      const limited = enforceStudentFairRateLimit(studentId, "mutation", corr);
      if (limited) return limited;

      const analyses = await listProjectAnalyses(id, studentId);
      const targetRun = analyses.find((a) => a.id === body.analysisId);
      if (!targetRun) {
        return NextResponse.json(
          { success: false, error: "Analysis run not found.", correlationId: corr },
          { status: 404, headers: buildPilHeaders(corr) }
        );
      }
      targetRun.findings = targetRun.findings.map((f) =>
        f.id === body.findingId ? { ...f, status: "verified_fixed" } : f
      );
      await saveProjectAnalysisRun(targetRun);
      return NextResponse.json(
        { success: true, analysis: targetRun, correlationId: corr },
        { headers: buildPilHeaders(corr) }
      );
    }

    const limited = enforceStudentFairRateLimit(studentId, "expensive_ai", corr);
    if (limited) return limited;

    const scopeRaw = String(body.scope || "full").toLowerCase() as ReviewScope;
    const scope: ReviewScope = ALLOWED_SCOPES.includes(scopeRaw) ? scopeRaw : "full";
    const asyncMode = Boolean(body.async) || searchParams.get("async") === "true";

    if (asyncMode) {
      ensureProjectJobHandlersRegistered();
      const enqueued = await enqueueProjectJob({
        projectId: id,
        studentId,
        jobType: "technical_review",
        priority: scope === "full" || scope === "architecture" ? "LOW" : "NORMAL",
        correlationId: corr,
        idempotencyKey: `review:${studentId}:${id}:${scope}:${check.workspace.lastCommitSha || "nosha"}`,
        payload: { scope },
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

    const snapshot = await getLatestProjectSnapshot(id, studentId);
    const run = await runTargetedTechnicalReview({
      workspace: check.workspace,
      snapshot,
      scope,
    });

    await saveProjectAnalysisRun(run);
    if (check.workspace.stage === "BUILDING" || check.workspace.stage === "PLANNING") {
      await saveProjectWorkspace({ ...check.workspace, stage: "REVIEWED" });
    }

    return NextResponse.json(
      { success: true, analysis: run, correlationId: corr },
      { headers: buildPilHeaders(corr) }
    );
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to execute targeted project review.";
    return NextResponse.json(
      { success: false, error: msg, correlationId: corr },
      { status: 500, headers: buildPilHeaders(corr) }
    );
  }
}

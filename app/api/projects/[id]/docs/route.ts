import { NextRequest, NextResponse } from "next/server";
import {
  buildPilHeaders,
  enforceStudentFairRateLimit,
  requireOwnedProject,
} from "@/lib/projects/auth";
import { generateGroundedDocumentation } from "@/lib/projects/defence-engine";
import { ensureProjectJobHandlersRegistered } from "@/lib/projects/job-handlers";
import { enqueueProjectJob } from "@/lib/projects/queue";
import { getLatestProjectSnapshot } from "@/lib/projects/store";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const check = await requireOwnedProject(req, id);
  if (!check.ok) return check.response;

  const studentId = check.auth.user.id;
  const corr = check.correlationId;
  const limited = enforceStudentFairRateLimit(studentId, "mutation", corr);
  if (limited) return limited;

  const body = await req.json().catch(() => ({}));
  const format = (["readme", "academic_report", "presentation_outline", "demo_script"].includes(body.format)
    ? body.format
    : "readme") as "readme" | "academic_report" | "presentation_outline" | "demo_script";

  if (body.async) {
    ensureProjectJobHandlersRegistered();
    const enqueued = await enqueueProjectJob({
      projectId: id,
      studentId,
      jobType: "docs_export",
      priority: "NORMAL",
      correlationId: corr,
      payload: { format },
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
  const doc = generateGroundedDocumentation({
    workspace: check.workspace,
    snapshot,
    format,
  });

  return NextResponse.json({ success: true, document: doc, correlationId: corr }, { headers: buildPilHeaders(corr) });
}

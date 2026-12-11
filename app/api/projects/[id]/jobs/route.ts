import { NextRequest, NextResponse } from "next/server";
import {
  buildPilHeaders,
  enforceStudentFairRateLimit,
  requireOwnedProject,
} from "@/lib/projects/auth";
import { ensureProjectJobHandlersRegistered } from "@/lib/projects/job-handlers";
import {
  cancelOwnedProjectJob,
  getOwnedProjectJob,
  listOwnedProjectJobs,
  retryDeadLetterProjectJob,
} from "@/lib/projects/queue";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const check = await requireOwnedProject(req, id);
  if (!check.ok) return check.response;

  const studentId = check.auth.user.id;
  const corr = check.correlationId;
  const limited = enforceStudentFairRateLimit(studentId, "read", corr);
  if (limited) return limited;

  ensureProjectJobHandlersRegistered();

  const { searchParams } = new URL(req.url);
  const jobId = searchParams.get("jobId");
  if (jobId) {
    const job = await getOwnedProjectJob(jobId, id, studentId);
    if (!job) {
      return NextResponse.json(
        { success: false, error: "Background job not found.", correlationId: corr },
        { status: 404, headers: buildPilHeaders(corr) }
      );
    }
    return NextResponse.json(
      { success: true, job, correlationId: corr },
      { headers: buildPilHeaders(corr) }
    );
  }

  const jobs = await listOwnedProjectJobs(id, studentId, 20);
  return NextResponse.json(
    { success: true, jobs, correlationId: corr },
    { headers: buildPilHeaders(corr) }
  );
}

export async function POST(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const check = await requireOwnedProject(req, id);
  if (!check.ok) return check.response;

  const studentId = check.auth.user.id;
  const corr = check.correlationId;
  const limited = enforceStudentFairRateLimit(studentId, "mutation", corr);
  if (limited) return limited;

  ensureProjectJobHandlersRegistered();
  const body = await req.json().catch(() => ({}));
  const action = String(body.action || "");
  const jobId = String(body.jobId || "");

  if (!jobId) {
    return NextResponse.json(
      { success: false, error: "jobId is required.", correlationId: corr },
      { status: 400, headers: buildPilHeaders(corr) }
    );
  }

  if (action === "cancel") {
    const job = await cancelOwnedProjectJob(jobId, id, studentId);
    if (!job) {
      return NextResponse.json(
        { success: false, error: "Job not found.", correlationId: corr },
        { status: 404, headers: buildPilHeaders(corr) }
      );
    }
    return NextResponse.json({ success: true, job, correlationId: corr }, { headers: buildPilHeaders(corr) });
  }

  if (action === "retry_dlq") {
    const job = await retryDeadLetterProjectJob(jobId, id, studentId);
    if (!job) {
      return NextResponse.json(
        { success: false, error: "Dead-letter or failed job not found.", correlationId: corr },
        { status: 404, headers: buildPilHeaders(corr) }
      );
    }
    return NextResponse.json({ success: true, job, correlationId: corr }, { headers: buildPilHeaders(corr) });
  }

  return NextResponse.json(
    { success: false, error: "Unsupported job action.", correlationId: corr },
    { status: 400, headers: buildPilHeaders(corr) }
  );
}

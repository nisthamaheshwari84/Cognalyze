import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/server";
import {
  getAnalysisHistoryForCandidate,
  getImprovementTasksForCandidate,
  getResumeVersionsForCandidate,
  updateImprovementTaskStatus,
} from "@/lib/resume/intelligence/store";

export async function GET(req: NextRequest) {
  const auth = await getAuthenticatedContext(req).catch(() => null);
  if (!auth?.user?.id) {
    return NextResponse.json(
      { success: false, error: "Unauthorized. Sign in to access persisted resume analysis history." },
      { status: 401 }
    );
  }

  const candidateId = auth.user.id;
  const analyses = getAnalysisHistoryForCandidate(candidateId);
  const versions = getResumeVersionsForCandidate(candidateId);
  const improvementTasks = getImprovementTasksForCandidate(candidateId);

  return NextResponse.json({
    success: true,
    candidateId,
    versions,
    analyses: analyses.map((a) => ({
      analysis_id: a.analysis_id,
      resume_version_id: a.resume_version_id,
      target_role: a.target_role,
      audience_mode: a.audience_mode,
      report_status: a.report_status,
      overall_score: a.scores.overall_score,
      overall_coverage_pct: a.scores.overall_coverage_pct,
      dimensions: Object.fromEntries(
        Object.entries(a.scores.dimensions).map(([k, d]) => [k, { score: d.score, coverage_pct: d.coverage_pct }])
      ),
      disagreements_count: a.disagreements.length,
      models_used: Array.from(new Set(a.agent_runs.map((r) => `${r.provider}:${r.model}`))),
      created_at: a.created_at,
      full_report: a,
    })),
    improvementTasks,
  });
}

export async function PATCH(req: NextRequest) {
  const auth = await getAuthenticatedContext(req).catch(() => null);
  if (!auth?.user?.id) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const taskId = String(body.taskId || "");
  const status = body.status as "pending" | "in_progress" | "completed";
  if (!taskId || !["pending", "in_progress", "completed"].includes(status)) {
    return NextResponse.json({ success: false, error: "Valid taskId and status required." }, { status: 400 });
  }

  const updated = updateImprovementTaskStatus({
    candidateId: auth.user.id,
    taskId,
    status,
  });

  if (!updated) {
    return NextResponse.json({ success: false, error: "Improvement task not found for user." }, { status: 404 });
  }

  return NextResponse.json({ success: true, taskId, status });
}

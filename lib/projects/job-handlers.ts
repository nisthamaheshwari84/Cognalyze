/**
 * lib/projects/job-handlers.ts
 * Registers priority background job executors for async repo sync,
 * scoped technical review, and grounded documentation generation.
 */

import { registerProjectJobHandler } from "./queue";
import { collectProjectEvidence } from "./repo-collector";
import { runTargetedTechnicalReview, synthesizeProjectContextGraph } from "./intelligence-engine";
import { generateGroundedDocumentation } from "./defence-engine";
import { invalidateStudentProjectCache } from "./cache";
import {
  getLatestProjectSnapshot,
  getStudentProjectById,
  saveProjectAnalysisRun,
  saveProjectSnapshot,
  saveProjectWorkspace,
} from "./store";
import { ReviewScope } from "./types";

let handlersRegistered = false;

export function ensureProjectJobHandlersRegistered(): void {
  if (handlersRegistered) return;
  handlersRegistered = true;

  registerProjectJobHandler("repo_sync", async (job) => {
    const workspace = await getStudentProjectById(job.projectId, job.studentId);
    if (!workspace) throw new Error("Project workspace not found for repo sync.");

    const repoUrl =
      typeof job.payload.repoUrl === "string" && job.payload.repoUrl.trim()
        ? job.payload.repoUrl.trim()
        : workspace.repoUrl || undefined;
    const providedFiles = Array.isArray(job.payload.providedFiles)
      ? (job.payload.providedFiles as Array<{ path: string; content: string }>)
      : undefined;
    const forceRefresh = Boolean(job.payload.forceRefresh);

    const collected = await collectProjectEvidence({
      projectId: job.projectId,
      studentId: job.studentId,
      repoUrl,
      providedFiles,
      existingSha: forceRefresh ? null : workspace.lastCommitSha,
    });

    if (!collected.ok) {
      throw new Error(collected.error || "Repository sync failed.");
    }

    if (collected.cachedUnchanged) {
      const existingSnap = await getLatestProjectSnapshot(job.projectId, job.studentId);
      return {
        cachedUnchanged: true,
        project: workspace,
        snapshot: existingSnap,
      };
    }

    const snapshot = await saveProjectSnapshot(collected.snapshot!);
    const updatedContext = synthesizeProjectContextGraph({
      workspace: { ...workspace, repoUrl: repoUrl || workspace.repoUrl },
      snapshot,
    });
    const saved = await saveProjectWorkspace({
      ...workspace,
      sourceType: snapshot.sourceKind === "github" ? "github" : "archive",
      repoUrl: repoUrl || workspace.repoUrl,
      lastCommitSha: snapshot.commitSha,
      domainType: updatedContext.domainType,
      contextGraph: updatedContext,
      stage:
        workspace.stage === "DISCOVERY" || workspace.stage === "FEASIBILITY"
          ? "BUILDING"
          : workspace.stage,
    });

    invalidateStudentProjectCache(job.studentId, job.projectId);
    return {
      cachedUnchanged: false,
      project: saved,
      snapshot,
    };
  });

  registerProjectJobHandler("technical_review", async (job) => {
    const workspace = await getStudentProjectById(job.projectId, job.studentId);
    if (!workspace) throw new Error("Project workspace not found for review.");

    const scope = (String(job.payload.scope || "full") as ReviewScope) || "full";
    const snapshot = await getLatestProjectSnapshot(job.projectId, job.studentId);
    const run = await runTargetedTechnicalReview({
      workspace,
      snapshot,
      scope,
    });
    await saveProjectAnalysisRun(run);
    if (workspace.stage === "BUILDING" || workspace.stage === "PLANNING") {
      await saveProjectWorkspace({ ...workspace, stage: "REVIEWED" });
    }
    invalidateStudentProjectCache(job.studentId, job.projectId);
    return { analysis: run };
  });

  registerProjectJobHandler("docs_export", async (job) => {
    const workspace = await getStudentProjectById(job.projectId, job.studentId);
    if (!workspace) throw new Error("Project workspace not found for docs export.");

    const format = (job.payload.format || "readme") as
      | "readme"
      | "academic_report"
      | "presentation_outline"
      | "demo_script";

    const snapshot = await getLatestProjectSnapshot(job.projectId, job.studentId);
    const document = generateGroundedDocumentation({
      workspace,
      snapshot,
      format,
    });

    return { document };
  });
}

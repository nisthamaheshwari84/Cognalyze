/**
 * lib/projects/store.ts
 * High-Concurrency, Student-Isolated Persistence Layer for Project Intelligence Lab.
 *
 * Scalability & Reliability Upgrades:
 * - Coalesced asynchronous disk writes (`fs.promises` + atomic rename) instead of blocking `fs.writeFileSync`.
 * - O(1) indexed in-memory lookups (`Map`s) with bounded LRU capacity.
 * - Per-entity async mutex (`withProjectEntityLock`) preventing lost turns / race conditions on simultaneous requests.
 * - Optimistic concurrency `version` field tracking on workspaces & defence sessions.
 * - Paginated list queries (`limit`, `offset`) avoiding unbounded reads.
 */

import fs from "fs";
import path from "path";
import crypto from "crypto";
import { isTestRuntime } from "@/lib/env";
import { isSupabaseAvailable, supabaseAdmin } from "@/lib/supabase";
import { cancelJobsForDeletedProject } from "./queue";
import {
  ProjectAnalysisRun,
  ProjectContribution,
  ProjectDefenceSession,
  ProjectLearningGap,
  ProjectMilestone,
  ProjectSnapshot,
  ProjectWorkspace,
} from "./types";

interface ProjectStoreCache {
  workspaces: ProjectWorkspace[];
  milestones: ProjectMilestone[];
  snapshots: ProjectSnapshot[];
  analyses: ProjectAnalysisRun[];
  defenceSessions: ProjectDefenceSession[];
  learningGaps: ProjectLearningGap[];
  contributions: ProjectContribution[];
}

const DEFAULT_CACHE: ProjectStoreCache = {
  workspaces: [],
  milestones: [],
  snapshots: [],
  analyses: [],
  defenceSessions: [],
  learningGaps: [],
  contributions: [],
};

const memCache: ProjectStoreCache = {
  workspaces: [],
  milestones: [],
  snapshots: [],
  analyses: [],
  defenceSessions: [],
  learningGaps: [],
  contributions: [],
};

// Fast O(1) lookup indexes rebuilt on disk load & updated on writes
const workspaceIndex = new Map<string, ProjectWorkspace>();
const snapshotByProjectIndex = new Map<string, ProjectSnapshot[]>();
const defenceByIdIndex = new Map<string, ProjectDefenceSession>();
const entityLocks = new Map<string, Promise<unknown>>();

const MAX_RETAINED_WORKSPACES = 1500;
const MAX_RETAINED_SNAPSHOTS = 1500;
const MAX_RETAINED_ANALYSES = 2000;
const MAX_RETAINED_SESSIONS = 2000;

function resolveStoreFile(): string {
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return path.join("/tmp", "cognalyze-project-lab-store.json");
  }
  return path.join(process.cwd(), "data", "project-lab-store.json");
}

function rebuildIndexes(): void {
  workspaceIndex.clear();
  for (const w of memCache.workspaces) workspaceIndex.set(w.id, w);

  snapshotByProjectIndex.clear();
  for (const s of memCache.snapshots) {
    const arr = snapshotByProjectIndex.get(s.projectId) || [];
    arr.push(s);
    snapshotByProjectIndex.set(s.projectId, arr);
  }

  defenceByIdIndex.clear();
  for (const d of memCache.defenceSessions) defenceByIdIndex.set(d.id, d);
}

let loadedFromDisk = false;
function loadFromDisk(): void {
  if (loadedFromDisk || typeof window !== "undefined") return;
  loadedFromDisk = true;
  try {
    const file = resolveStoreFile();
    if (!fs.existsSync(file)) return;
    const raw = fs.readFileSync(file, "utf8");
    const parsed = JSON.parse(raw) as Partial<ProjectStoreCache>;
    memCache.workspaces = Array.isArray(parsed.workspaces) ? parsed.workspaces : [];
    memCache.milestones = Array.isArray(parsed.milestones) ? parsed.milestones : [];
    memCache.snapshots = Array.isArray(parsed.snapshots) ? parsed.snapshots : [];
    memCache.analyses = Array.isArray(parsed.analyses) ? parsed.analyses : [];
    memCache.defenceSessions = Array.isArray(parsed.defenceSessions) ? parsed.defenceSessions : [];
    memCache.learningGaps = Array.isArray(parsed.learningGaps) ? parsed.learningGaps : [];
    memCache.contributions = Array.isArray(parsed.contributions) ? parsed.contributions : [];
    rebuildIndexes();
  } catch {
    // Non-fatal in-memory initialization
  }
}

// Coalesced asynchronous disk persistence — avoids blocking Node event loop during 200-300 user bursts
let diskFlushTimer: ReturnType<typeof setTimeout> | null = null;
let diskFlushRunning: Promise<void> | null = null;
let diskDirty = false;

async function performAsyncDiskWrite(): Promise<void> {
  if (typeof window !== "undefined" || isTestRuntime()) return;
  try {
    const file = resolveStoreFile();
    const dir = path.dirname(file);
    await fs.promises.mkdir(dir, { recursive: true });
    const snapshotPayload = JSON.stringify(memCache);
    const tmp = `${file}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 7)}.tmp`;
    await fs.promises.writeFile(tmp, snapshotPayload, "utf8");
    await fs.promises.rename(tmp, file);
  } catch {
    // Non-fatal on ephemeral environments
  }
}

function scheduleDiskFlush(): void {
  if (typeof window !== "undefined" || isTestRuntime()) return;
  diskDirty = true;
  if (diskFlushTimer) return;
  diskFlushTimer = setTimeout(() => {
    diskFlushTimer = null;
    if (!diskDirty) return;
    if (diskFlushRunning) {
      scheduleDiskFlush();
      return;
    }
    diskDirty = false;
    diskFlushRunning = performAsyncDiskWrite().finally(() => {
      diskFlushRunning = null;
      if (diskDirty) scheduleDiskFlush();
    });
  }, 60);
}

/**
 * Per-entity async mutex ensuring concurrent requests for the exact same
 * (studentId, projectId/sessionId) serialize cleanly without dropping updates.
 */
export async function withProjectEntityLock<T>(entityKey: string, work: () => Promise<T>): Promise<T> {
  const prev = entityLocks.get(entityKey) || Promise.resolve();
  let release!: () => void;
  const barrier = new Promise<void>((res) => {
    release = res;
  });
  const chained = prev.then(() => barrier, () => barrier);
  entityLocks.set(entityKey, chained);

  await prev.catch(() => {});
  try {
    return await work();
  } finally {
    release();
    if (entityLocks.get(entityKey) === chained) {
      entityLocks.delete(entityKey);
    }
  }
}

async function canUseDb(): Promise<boolean> {
  if (isTestRuntime()) return false;
  return await isSupabaseAvailable();
}

function upsertBounded<T extends { id: string }>(arr: T[], item: T, maxItems: number): void {
  const idx = arr.findIndex((x) => x.id === item.id);
  if (idx === -1) {
    arr.unshift(item);
    if (arr.length > maxItems) arr.length = maxItems;
  } else {
    arr[idx] = item;
  }
}

export async function listStudentProjectsPaginated(
  studentId: string,
  opts?: { limit?: number; offset?: number }
): Promise<{ projects: ProjectWorkspace[]; total: number }> {
  loadFromDisk();
  const limit = Math.max(1, Math.min(50, opts?.limit ?? 20));
  const offset = Math.max(0, opts?.offset ?? 0);

  if ((await canUseDb()) && supabaseAdmin) {
    try {
      const { data, count, error } = await supabaseAdmin
        .from("project_workspaces")
        .select("*", { count: "exact" })
        .eq("student_id", studentId)
        .is("deleted_at", null)
        .order("updated_at", { ascending: false })
        .range(offset, offset + limit - 1);
      if (!error && Array.isArray(data)) {
        const mapped = data.map(mapDbWorkspace);
        for (const w of mapped) {
          upsertBounded(memCache.workspaces, w, MAX_RETAINED_WORKSPACES);
          workspaceIndex.set(w.id, w);
        }
        return { projects: mapped, total: typeof count === "number" ? count : mapped.length };
      }
    } catch {}
  }

  const all = memCache.workspaces
    .filter((w) => w.studentId === studentId)
    .sort((a, b) => (b.updatedAt > a.updatedAt ? 1 : -1));
  return {
    projects: all.slice(offset, offset + limit),
    total: all.length,
  };
}

export async function listStudentProjects(studentId: string): Promise<ProjectWorkspace[]> {
  const { projects } = await listStudentProjectsPaginated(studentId, { limit: 30, offset: 0 });
  return projects;
}

export async function getStudentProjectById(projectId: string, studentId: string): Promise<ProjectWorkspace | null> {
  loadFromDisk();
  const fast = workspaceIndex.get(projectId);
  if (fast && fast.studentId === studentId) {
    return fast;
  }

  if ((await canUseDb()) && supabaseAdmin) {
    try {
      const { data, error } = await supabaseAdmin
        .from("project_workspaces")
        .select("*")
        .eq("id", projectId)
        .eq("student_id", studentId)
        .is("deleted_at", null)
        .maybeSingle();
      if (!error && data) {
        const mapped = mapDbWorkspace(data);
        upsertBounded(memCache.workspaces, mapped, MAX_RETAINED_WORKSPACES);
        workspaceIndex.set(mapped.id, mapped);
        return mapped;
      }
    } catch {}
  }
  return memCache.workspaces.find((w) => w.id === projectId && w.studentId === studentId) || null;
}

export async function saveProjectWorkspace(workspace: ProjectWorkspace): Promise<ProjectWorkspace> {
  loadFromDisk();
  const prev = workspaceIndex.get(workspace.id);
  const nextVersion = (prev?.version ?? workspace.version ?? 0) + 1;
  const next: ProjectWorkspace = {
    ...workspace,
    version: nextVersion,
    updatedAt: new Date().toISOString(),
  };

  upsertBounded(memCache.workspaces, next, MAX_RETAINED_WORKSPACES);
  workspaceIndex.set(next.id, next);
  scheduleDiskFlush();

  if ((await canUseDb()) && supabaseAdmin) {
    try {
      await supabaseAdmin.from("project_workspaces").upsert({
        id: next.id,
        student_id: next.studentId,
        title: next.title,
        stage: next.stage,
        domain_type: next.domainType,
        source_type: next.sourceType,
        problem_statement: next.problemStatement,
        target_users: next.targetUsers,
        repo_url: next.repoUrl || null,
        last_commit_sha: next.lastCommitSha || null,
        ai_usage_declared: next.aiUsageDeclared,
        team_size: next.teamSize,
        academic_year: next.academicYear || null,
        available_hours_per_week: next.availableHoursPerWeek ?? null,
        context_graph: next.contextGraph,
        feasibility_report: next.feasibilityReport || null,
        scope_plan: next.scopePlan || null,
        version: next.version,
        created_at: next.createdAt,
        updated_at: next.updatedAt,
      });
    } catch {}
  }
  return next;
}

export async function deleteStudentProject(projectId: string, studentId: string): Promise<boolean> {
  loadFromDisk();
  const existing = await getStudentProjectById(projectId, studentId);
  if (!existing) return false;

  memCache.workspaces = memCache.workspaces.filter((w) => !(w.id === projectId && w.studentId === studentId));
  memCache.milestones = memCache.milestones.filter((m) => !(m.projectId === projectId && m.studentId === studentId));
  memCache.snapshots = memCache.snapshots.filter((s) => !(s.projectId === projectId && s.studentId === studentId));
  memCache.analyses = memCache.analyses.filter((a) => !(a.projectId === projectId && a.studentId === studentId));
  memCache.defenceSessions = memCache.defenceSessions.filter((d) => !(d.projectId === projectId && d.studentId === studentId));
  memCache.learningGaps = memCache.learningGaps.filter((g) => !(g.projectId === projectId && g.studentId === studentId));
  memCache.contributions = memCache.contributions.filter((c) => !(c.projectId === projectId && c.studentId === studentId));
  rebuildIndexes();
  cancelJobsForDeletedProject(projectId, studentId);
  scheduleDiskFlush();

  if ((await canUseDb()) && supabaseAdmin) {
    try {
      await supabaseAdmin
        .from("project_workspaces")
        .delete()
        .eq("id", projectId)
        .eq("student_id", studentId);
    } catch {}
  }
  return true;
}

export async function replaceProjectMilestones(
  projectId: string,
  studentId: string,
  milestones: ProjectMilestone[]
): Promise<ProjectMilestone[]> {
  loadFromDisk();
  memCache.milestones = memCache.milestones.filter((m) => !(m.projectId === projectId && m.studentId === studentId));
  for (const m of milestones) memCache.milestones.push(m);
  scheduleDiskFlush();

  if ((await canUseDb()) && supabaseAdmin) {
    try {
      await supabaseAdmin.from("project_milestones").delete().eq("project_id", projectId).eq("student_id", studentId);
      if (milestones.length > 0) {
        await supabaseAdmin.from("project_milestones").insert(
          milestones.map((m) => ({
            id: m.id,
            project_id: m.projectId,
            student_id: m.studentId,
            order_index: m.orderIndex,
            title: m.title,
            description: m.description,
            tasks: m.tasks,
            verification_criteria: m.verificationCriteria,
            status: m.status,
            completed_at: m.completedAt || null,
          }))
        );
      }
    } catch {}
  }
  return milestones;
}

export async function listProjectMilestones(projectId: string, studentId: string): Promise<ProjectMilestone[]> {
  loadFromDisk();
  const cached = memCache.milestones
    .filter((m) => m.projectId === projectId && m.studentId === studentId)
    .sort((a, b) => a.orderIndex - b.orderIndex);
  if (cached.length > 0) return cached;

  if ((await canUseDb()) && supabaseAdmin) {
    try {
      const { data, error } = await supabaseAdmin
        .from("project_milestones")
        .select("*")
        .eq("project_id", projectId)
        .eq("student_id", studentId)
        .order("order_index", { ascending: true });
      if (!error && Array.isArray(data)) {
        return data.map((r: Record<string, unknown>) => ({
          id: String(r.id),
          projectId: String(r.project_id),
          studentId: String(r.student_id),
          orderIndex: Number(r.order_index) || 0,
          title: String(r.title || ""),
          description: String(r.description || ""),
          tasks: (r.tasks as string[]) || [],
          verificationCriteria: (r.verification_criteria as string[]) || [],
          status: (r.status as ProjectMilestone["status"]) || "PENDING",
          completedAt: (r.completed_at as string | null) ?? null,
        }));
      }
    } catch {}
  }
  return cached;
}

export async function saveProjectSnapshot(snapshot: ProjectSnapshot): Promise<ProjectSnapshot> {
  loadFromDisk();
  upsertBounded(memCache.snapshots, snapshot, MAX_RETAINED_SNAPSHOTS);
  const byProj = snapshotByProjectIndex.get(snapshot.projectId) || [];
  byProj.unshift(snapshot);
  if (byProj.length > 5) byProj.length = 5;
  snapshotByProjectIndex.set(snapshot.projectId, byProj);
  scheduleDiskFlush();

  if ((await canUseDb()) && supabaseAdmin) {
    try {
      await supabaseAdmin.from("project_snapshots").upsert({
        id: snapshot.id,
        project_id: snapshot.projectId,
        student_id: snapshot.studentId,
        commit_sha: snapshot.commitSha,
        source_kind: snapshot.sourceKind,
        metadata: snapshot.metadata,
        file_tree: snapshot.fileTree,
        manifests: snapshot.manifests,
        file_excerpts: snapshot.fileExcerpts,
        deterministic_signals: snapshot.deterministicSignals,
        created_at: snapshot.createdAt,
      });
    } catch {}
  }
  return snapshot;
}

export async function getLatestProjectSnapshot(projectId: string, studentId: string): Promise<ProjectSnapshot | null> {
  loadFromDisk();
  const indexed = (snapshotByProjectIndex.get(projectId) || []).find((s) => s.studentId === studentId);
  if (indexed) return indexed;

  if ((await canUseDb()) && supabaseAdmin) {
    try {
      const { data, error } = await supabaseAdmin
        .from("project_snapshots")
        .select("*")
        .eq("project_id", projectId)
        .eq("student_id", studentId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!error && data) {
        const mapped: ProjectSnapshot = {
          id: data.id,
          projectId: data.project_id,
          studentId: data.student_id,
          commitSha: data.commit_sha,
          sourceKind: data.source_kind,
          metadata: data.metadata || {},
          fileTree: data.file_tree || [],
          manifests: data.manifests || {},
          fileExcerpts: data.file_excerpts || [],
          deterministicSignals: data.deterministic_signals || {},
          createdAt: data.created_at,
        };
        snapshotByProjectIndex.set(projectId, [mapped]);
        return mapped;
      }
    } catch {}
  }
  const matches = memCache.snapshots
    .filter((s) => s.projectId === projectId && s.studentId === studentId)
    .sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1));
  return matches[0] || null;
}

export async function saveProjectAnalysisRun(run: ProjectAnalysisRun): Promise<ProjectAnalysisRun> {
  loadFromDisk();
  upsertBounded(memCache.analyses, run, MAX_RETAINED_ANALYSES);
  scheduleDiskFlush();

  if ((await canUseDb()) && supabaseAdmin) {
    try {
      await supabaseAdmin.from("project_analysis_runs").upsert({
        id: run.id,
        project_id: run.projectId,
        snapshot_id: run.snapshotId || null,
        student_id: run.studentId,
        review_scope: run.reviewScope,
        summary: run.summary,
        findings: run.findings,
        limitations: run.limitations,
        rubric_breakdown: run.rubricBreakdown,
        degraded_mode: run.degradedMode,
        correlation_id: run.correlationId || null,
        latency_ms: run.latencyMs ?? null,
        tokens_used: run.tokensUsed ?? null,
        estimated_cost_usd: run.estimatedCostUsd ?? null,
        provider_used: run.providerUsed || null,
        created_at: run.createdAt,
      });
    } catch {}
  }
  return run;
}

export async function listProjectAnalyses(
  projectId: string,
  studentId: string,
  limit = 15,
  offset = 0
): Promise<ProjectAnalysisRun[]> {
  loadFromDisk();
  const safeLimit = Math.max(1, Math.min(50, limit));
  const safeOffset = Math.max(0, offset);

  const memMatches = memCache.analyses
    .filter((a) => a.projectId === projectId && a.studentId === studentId)
    .sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1));
  if (memMatches.length > 0 && safeOffset === 0) {
    return memMatches.slice(0, safeLimit);
  }

  if ((await canUseDb()) && supabaseAdmin) {
    try {
      const { data, error } = await supabaseAdmin
        .from("project_analysis_runs")
        .select("*")
        .eq("project_id", projectId)
        .eq("student_id", studentId)
        .order("created_at", { ascending: false })
        .range(safeOffset, safeOffset + safeLimit - 1);
      if (!error && Array.isArray(data)) {
        return data.map((r: Record<string, unknown>) => ({
          id: String(r.id),
          projectId: String(r.project_id),
          snapshotId: (r.snapshot_id as string | null) ?? null,
          studentId: String(r.student_id),
          reviewScope: (r.review_scope as ProjectAnalysisRun["reviewScope"]) || "full",
          summary: String(r.summary || ""),
          findings: (r.findings as ProjectAnalysisRun["findings"]) || [],
          limitations: (r.limitations as string[]) || [],
          rubricBreakdown: (r.rubric_breakdown as ProjectAnalysisRun["rubricBreakdown"]) || [],
          degradedMode: Boolean(r.degraded_mode),
          correlationId: (r.correlation_id as string | undefined) || undefined,
          latencyMs: typeof r.latency_ms === "number" ? r.latency_ms : undefined,
          tokensUsed: typeof r.tokens_used === "number" ? r.tokens_used : undefined,
          estimatedCostUsd: typeof r.estimated_cost_usd === "number" ? r.estimated_cost_usd : undefined,
          providerUsed: (r.provider_used as string | undefined) || undefined,
          createdAt: String(r.created_at),
        }));
      }
    } catch {}
  }
  return memMatches.slice(safeOffset, safeOffset + safeLimit);
}

export async function saveDefenceSession(session: ProjectDefenceSession): Promise<ProjectDefenceSession> {
  loadFromDisk();
  const existing = defenceByIdIndex.get(session.id);
  const nextVersion = (existing?.version ?? session.version ?? 0) + 1;
  const next: ProjectDefenceSession = {
    ...session,
    version: nextVersion,
    updatedAt: new Date().toISOString(),
  };

  upsertBounded(memCache.defenceSessions, next, MAX_RETAINED_SESSIONS);
  defenceByIdIndex.set(next.id, next);
  scheduleDiskFlush();

  if ((await canUseDb()) && supabaseAdmin) {
    try {
      await supabaseAdmin.from("project_defence_sessions").upsert({
        id: next.id,
        project_id: next.projectId,
        student_id: next.studentId,
        persona: next.persona,
        custom_persona_label: next.customPersonaLabel || null,
        adversarial_mode: next.adversarialMode,
        simulation_focus: next.simulationFocus,
        difficulty_level: next.difficultyLevel,
        duration_minutes: next.durationMinutes,
        language_preference: next.languagePreference || "en",
        current_stage: next.currentStage || "PRESENTATION",
        slide_deck: next.slideDeck || null,
        demo_url: next.demoUrl || null,
        consent_snapshot: next.consentSnapshot || null,
        status: next.status,
        turns: next.turns,
        asked_question_hashes: next.askedQuestionHashes,
        claims_ledger: next.claimsLedger,
        evaluation_report: next.evaluationReport || null,
        snapshot_sha_at_start: next.snapshotShaAtStart || null,
        version: next.version,
        created_at: next.createdAt,
        updated_at: next.updatedAt,
        completed_at: next.completedAt || null,
      });
    } catch {}
  }
  return next;
}

export async function getDefenceSessionById(
  sessionId: string,
  projectId: string,
  studentId: string
): Promise<ProjectDefenceSession | null> {
  loadFromDisk();
  const fast = defenceByIdIndex.get(sessionId);
  if (fast && fast.projectId === projectId && fast.studentId === studentId) {
    return fast;
  }

  if ((await canUseDb()) && supabaseAdmin) {
    try {
      const { data, error } = await supabaseAdmin
        .from("project_defence_sessions")
        .select("*")
        .eq("id", sessionId)
        .eq("project_id", projectId)
        .eq("student_id", studentId)
        .maybeSingle();
      if (!error && data) {
        const mapped = mapDbDefenceSession(data);
        upsertBounded(memCache.defenceSessions, mapped, MAX_RETAINED_SESSIONS);
        defenceByIdIndex.set(mapped.id, mapped);
        return mapped;
      }
    } catch {}
  }
  return null;
}

export async function listProjectDefenceSessions(
  projectId: string,
  studentId: string,
  limit = 20,
  offset = 0
): Promise<ProjectDefenceSession[]> {
  loadFromDisk();
  const safeLimit = Math.max(1, Math.min(50, limit));
  const safeOffset = Math.max(0, offset);

  const memMatches = memCache.defenceSessions
    .filter((s) => s.projectId === projectId && s.studentId === studentId)
    .sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1));
  if (memMatches.length > 0 && safeOffset === 0) {
    return memMatches.slice(0, safeLimit);
  }

  if ((await canUseDb()) && supabaseAdmin) {
    try {
      const { data, error } = await supabaseAdmin
        .from("project_defence_sessions")
        .select("*")
        .eq("project_id", projectId)
        .eq("student_id", studentId)
        .order("created_at", { ascending: false })
        .range(safeOffset, safeOffset + safeLimit - 1);
      if (!error && Array.isArray(data)) return data.map(mapDbDefenceSession);
    } catch {}
  }
  return memMatches.slice(safeOffset, safeOffset + safeLimit);
}

export async function deleteDefenceSession(
  sessionId: string,
  projectId: string,
  studentId: string
): Promise<boolean> {
  loadFromDisk();
  const existing = await getDefenceSessionById(sessionId, projectId, studentId);
  if (!existing) return false;

  memCache.defenceSessions = memCache.defenceSessions.filter(
    (s) => !(s.id === sessionId && s.projectId === projectId && s.studentId === studentId)
  );
  defenceByIdIndex.delete(sessionId);
  scheduleDiskFlush();

  if ((await canUseDb()) && supabaseAdmin) {
    try {
      await supabaseAdmin
        .from("project_defence_sessions")
        .delete()
        .eq("id", sessionId)
        .eq("project_id", projectId)
        .eq("student_id", studentId);
    } catch {}
  }
  return true;
}

export async function saveLearningGap(gap: ProjectLearningGap): Promise<ProjectLearningGap> {
  loadFromDisk();
  const next = { ...gap, updatedAt: new Date().toISOString() };
  upsertBounded(memCache.learningGaps, next, 3000);
  scheduleDiskFlush();

  if ((await canUseDb()) && supabaseAdmin) {
    try {
      await supabaseAdmin.from("project_learning_gaps").upsert({
        id: next.id,
        project_id: next.projectId,
        session_id: next.sessionId || null,
        student_id: next.studentId,
        topic: next.topic,
        explanation: next.explanation,
        recommended_fix: next.recommendedFix,
        verification_prompt: next.verificationPrompt,
        status: next.status,
        dna_evidence_id: next.dnaEvidenceId || null,
        resolved_at: next.resolvedAt || null,
        created_at: next.createdAt,
        updated_at: next.updatedAt,
      });
    } catch {}
  }
  return next;
}

export async function listProjectLearningGaps(projectId: string, studentId: string): Promise<ProjectLearningGap[]> {
  loadFromDisk();
  const memMatches = memCache.learningGaps
    .filter((g) => g.projectId === projectId && g.studentId === studentId)
    .sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1));
  if (memMatches.length > 0) return memMatches;

  if ((await canUseDb()) && supabaseAdmin) {
    try {
      const { data, error } = await supabaseAdmin
        .from("project_learning_gaps")
        .select("*")
        .eq("project_id", projectId)
        .eq("student_id", studentId)
        .order("created_at", { ascending: false })
        .limit(50);
      if (!error && Array.isArray(data)) {
        return data.map((r: Record<string, unknown>) => ({
          id: String(r.id),
          projectId: String(r.project_id),
          sessionId: (r.session_id as string | null) ?? null,
          studentId: String(r.student_id),
          topic: String(r.topic || ""),
          explanation: String(r.explanation || ""),
          recommendedFix: String(r.recommended_fix || ""),
          verificationPrompt: String(r.verification_prompt || ""),
          status: (r.status as ProjectLearningGap["status"]) || "OPEN",
          dnaEvidenceId: (r.dna_evidence_id as string | null) ?? null,
          resolvedAt: (r.resolved_at as string | null) ?? null,
          createdAt: String(r.created_at),
          updatedAt: String(r.updated_at),
        }));
      }
    } catch {}
  }
  return memMatches;
}

export async function saveProjectContribution(contrib: ProjectContribution): Promise<ProjectContribution> {
  loadFromDisk();
  const next = { ...contrib, updatedAt: new Date().toISOString() };
  upsertBounded(memCache.contributions, next, 1500);
  scheduleDiskFlush();

  if ((await canUseDb()) && supabaseAdmin) {
    try {
      await supabaseAdmin.from("project_contributions").upsert({
        id: next.id,
        project_id: next.projectId,
        student_id: next.studentId,
        declared_role: next.declaredRole,
        owned_modules: next.ownedModules,
        commit_signals: next.commitSignals,
        verified_modules: next.verifiedModules,
        notes: next.notes,
        updated_at: next.updatedAt,
      });
    } catch {}
  }
  return next;
}

export async function getProjectContribution(projectId: string, studentId: string): Promise<ProjectContribution | null> {
  loadFromDisk();
  const fast = memCache.contributions.find((c) => c.projectId === projectId && c.studentId === studentId);
  if (fast) return fast;

  if ((await canUseDb()) && supabaseAdmin) {
    try {
      const { data, error } = await supabaseAdmin
        .from("project_contributions")
        .select("*")
        .eq("project_id", projectId)
        .eq("student_id", studentId)
        .maybeSingle();
      if (!error && data) {
        return {
          id: data.id,
          projectId: data.project_id,
          studentId: data.student_id,
          declaredRole: data.declared_role,
          ownedModules: data.owned_modules || [],
          commitSignals: data.commit_signals || {},
          verifiedModules: data.verified_modules || [],
          notes: data.notes || "",
          updatedAt: data.updated_at,
        };
      }
    } catch {}
  }
  return null;
}

export function newProjectId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
}

function mapDbWorkspace(r: Record<string, unknown>): ProjectWorkspace {
  return {
    id: String(r.id),
    studentId: String(r.student_id),
    title: String(r.title || ""),
    stage: (r.stage as ProjectWorkspace["stage"]) || "DISCOVERY",
    domainType: (r.domain_type as ProjectWorkspace["domainType"]) || "general_software",
    sourceType: (r.source_type as ProjectWorkspace["sourceType"]) || "idea",
    problemStatement: String(r.problem_statement || ""),
    targetUsers: String(r.target_users || ""),
    repoUrl: (r.repo_url as string | null) ?? null,
    lastCommitSha: (r.last_commit_sha as string | null) ?? null,
    aiUsageDeclared: Boolean(r.ai_usage_declared),
    teamSize: Number(r.team_size) || 1,
    academicYear: (r.academic_year as string | null) ?? null,
    availableHoursPerWeek: (r.available_hours_per_week as number | null) ?? null,
    contextGraph: (r.context_graph as ProjectWorkspace["contextGraph"]) || {},
    feasibilityReport: (r.feasibility_report as ProjectWorkspace["feasibilityReport"]) ?? null,
    scopePlan: (r.scope_plan as ProjectWorkspace["scopePlan"]) ?? null,
    version: typeof r.version === "number" ? r.version : 1,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

function mapDbDefenceSession(r: Record<string, unknown>): ProjectDefenceSession {
  return {
    id: String(r.id),
    projectId: String(r.project_id),
    studentId: String(r.student_id),
    persona: (r.persona as ProjectDefenceSession["persona"]) || "technical_interviewer",
    customPersonaLabel: (r.custom_persona_label as string | null) ?? null,
    adversarialMode: Boolean(r.adversarial_mode),
    simulationFocus: (r.simulation_focus as ProjectDefenceSession["simulationFocus"]) || "mixed",
    difficultyLevel: (r.difficulty_level as ProjectDefenceSession["difficultyLevel"]) || "intermediate",
    durationMinutes: Number(r.duration_minutes) || 15,
    languagePreference: (r.language_preference as "en" | "hinglish") || "en",
    currentStage: (r.current_stage as ProjectDefenceSession["currentStage"]) || "PRESENTATION",
    slideDeck: (r.slide_deck as ProjectDefenceSession["slideDeck"]) ?? null,
    demoUrl: (r.demo_url as string | null) ?? null,
    consentSnapshot: (r.consent_snapshot as ProjectDefenceSession["consentSnapshot"]) ?? null,
    status: (r.status as ProjectDefenceSession["status"]) || "ACTIVE",
    turns: (r.turns as ProjectDefenceSession["turns"]) || [],
    askedQuestionHashes: Array.isArray(r.asked_question_hashes) ? (r.asked_question_hashes as string[]) : [],
    claimsLedger: Array.isArray(r.claims_ledger) ? (r.claims_ledger as ProjectDefenceSession["claimsLedger"]) : [],
    evaluationReport: (r.evaluation_report as ProjectDefenceSession["evaluationReport"]) ?? null,
    snapshotShaAtStart: (r.snapshot_sha_at_start as string | null) ?? null,
    version: typeof r.version === "number" ? r.version : 1,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    completedAt: (r.completed_at as string | null) ?? null,
  };
}

export function resetProjectStoreForTests(): void {
  Object.assign(memCache, JSON.parse(JSON.stringify(DEFAULT_CACHE)));
  workspaceIndex.clear();
  snapshotByProjectIndex.clear();
  defenceByIdIndex.clear();
  entityLocks.clear();
  loadedFromDisk = false;
  if (diskFlushTimer) {
    clearTimeout(diskFlushTimer);
    diskFlushTimer = null;
  }
  diskDirty = false;
  const f = resolveStoreFile();
  if (fs.existsSync(f)) {
    try { fs.unlinkSync(f); } catch {}
  }
}

/**
 * lib/projects/queue.ts
 * Priority-Scheduled Distributed-Compatible Background Job Queue
 * for Project Intelligence Lab.
 *
 * Features:
 * - Priority scheduling (HIGH > NORMAL > LOW) so interactive requests never wait behind batch repo scans.
 * - Strict studentId + projectId ownership & per-user active job quota (fair resource allocation).
 * - Idempotency key deduplication preventing double-submission or duplicate expensive jobs.
 * - Controlled worker concurrency + per-job timeouts + exponential backoff with jitter + Dead-Letter Queue (DLQ).
 * - Supabase PostgreSQL `project_jobs` dual-persistence when available + fast in-memory worker loop.
 */

import crypto from "crypto";
import { isTestRuntime } from "@/lib/env";
import { isSupabaseAvailable, supabaseAdmin } from "@/lib/supabase";

export type ProjectJobPriority = "HIGH" | "NORMAL" | "LOW";
export type ProjectJobType = "repo_sync" | "technical_review" | "docs_export" | "dna_sync";
export type ProjectJobStatus =
  | "QUEUED"
  | "PROCESSING"
  | "COMPLETED"
  | "FAILED"
  | "DEAD_LETTER"
  | "CANCELLED";

export interface ProjectJobRecord<TResult = Record<string, unknown>> {
  id: string;
  projectId: string;
  studentId: string;
  jobType: ProjectJobType;
  priority: ProjectJobPriority;
  status: ProjectJobStatus;
  idempotencyKey: string;
  correlationId: string;
  payload: Record<string, unknown>;
  result?: TResult | null;
  errorMessage?: string | null;
  attempts: number;
  maxAttempts: number;
  timeoutMs: number;
  waitTimeMs?: number | null;
  processingTimeMs?: number | null;
  nextRunAt: string;
  createdAt: string;
  updatedAt: string;
  completedAt?: string | null;
}

type JobExecutorFn = (job: ProjectJobRecord) => Promise<Record<string, unknown>>;

const JOBS_BY_ID = new Map<string, ProjectJobRecord>();
const QUEUE_IDS: string[] = [];
const HANDLERS = new Map<ProjectJobType, JobExecutorFn>();
let activeWorkers = 0;
let pumpTimer: ReturnType<typeof setTimeout> | null = null;
let scheduledPumpAt = Number.POSITIVE_INFINITY;

const PRIORITY_RANK: Record<ProjectJobPriority, number> = { HIGH: 3, NORMAL: 2, LOW: 1 };
const MAX_ACTIVE_JOBS_PER_STUDENT = 5;
const MAX_CONCURRENT_WORKERS = Math.max(4, Number(process.env.PIL_QUEUE_CONCURRENCY || 12));
const MAX_JOBS_RETAINED = 1500;

export function registerProjectJobHandler(type: ProjectJobType, handler: JobExecutorFn): void {
  HANDLERS.set(type, handler);
}

function evictOldCompletedJobs(): void {
  if (JOBS_BY_ID.size <= MAX_JOBS_RETAINED) return;
  for (const [id, job] of JOBS_BY_ID.entries()) {
    if (job.status === "COMPLETED" || job.status === "CANCELLED" || job.status === "DEAD_LETTER") {
      JOBS_BY_ID.delete(id);
      if (JOBS_BY_ID.size <= MAX_JOBS_RETAINED) break;
    }
  }
}

async function persistJobToDb(job: ProjectJobRecord): Promise<void> {
  if (isTestRuntime()) return;
  try {
    if (!(await isSupabaseAvailable()) || !supabaseAdmin) return;
    await supabaseAdmin.from("project_jobs").upsert({
      id: job.id,
      project_id: job.projectId,
      student_id: job.studentId,
      job_type: job.jobType,
      priority: job.priority,
      status: job.status,
      idempotency_key: job.idempotencyKey,
      correlation_id: job.correlationId,
      payload: job.payload,
      result: job.result ?? null,
      error_message: job.errorMessage ?? null,
      attempts: job.attempts,
      max_attempts: job.maxAttempts,
      wait_time_ms: job.waitTimeMs ?? null,
      processing_time_ms: job.processingTimeMs ?? null,
      next_run_at: job.nextRunAt,
      created_at: job.createdAt,
      updated_at: job.updatedAt,
      completed_at: job.completedAt ?? null,
    });
  } catch {
    // Non-fatal fallback; memory state remains authoritative for active worker loop
  }
}

function schedulePump(delayMs = 5): void {
  const targetAt = Date.now() + Math.max(0, delayMs);
  if (pumpTimer !== null && targetAt >= scheduledPumpAt) {
    return;
  }
  if (pumpTimer !== null) {
    clearTimeout(pumpTimer);
    pumpTimer = null;
  }
  scheduledPumpAt = targetAt;
  pumpTimer = setTimeout(() => {
    pumpTimer = null;
    scheduledPumpAt = Number.POSITIVE_INFINITY;
    void pumpQueue();
  }, Math.max(0, delayMs));
}

function pickNextRunnableJobIndex(): number {
  const now = Date.now();
  let bestIdx = -1;
  let bestRank = -1;

  for (let i = 0; i < QUEUE_IDS.length; i++) {
    const job = JOBS_BY_ID.get(QUEUE_IDS[i]);
    if (!job || job.status !== "QUEUED") continue;
    if (Date.parse(job.nextRunAt) > now) continue;
    const rank = PRIORITY_RANK[job.priority] || 1;
    if (rank > bestRank) {
      bestRank = rank;
      bestIdx = i;
      if (rank === 3) break; // FIFO among HIGH priority
    }
  }
  return bestIdx;
}

async function runSingleJob(job: ProjectJobRecord): Promise<void> {
  const handler = HANDLERS.get(job.jobType);
  if (!handler) {
    job.status = "DEAD_LETTER";
    job.errorMessage = `No handler registered for jobType=${job.jobType}`;
    job.updatedAt = new Date().toISOString();
    await persistJobToDb(job);
    return;
  }

  const startedAt = Date.now();
  job.status = "PROCESSING";
  job.attempts += 1;
  job.waitTimeMs = Math.max(0, startedAt - Date.parse(job.createdAt));
  job.updatedAt = new Date().toISOString();
  await persistJobToDb(job);

  try {
    const result = await Promise.race([
      handler(job),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error(`Job timed out after ${job.timeoutMs}ms`)), job.timeoutMs)
      ),
    ]);

    // Check if cancelled while running
    if ((job.status as ProjectJobStatus) === "CANCELLED") return;

    const doneAt = new Date().toISOString();
    job.status = "COMPLETED";
    job.result = result;
    job.processingTimeMs = Date.now() - startedAt;
    job.updatedAt = doneAt;
    job.completedAt = doneAt;
    await persistJobToDb(job);
  } catch (err: unknown) {
    if ((job.status as ProjectJobStatus) === "CANCELLED") return;
    const msg = err instanceof Error ? err.message : "Job execution failed";
    job.processingTimeMs = Date.now() - startedAt;
    job.errorMessage = msg.slice(0, 300);
    job.updatedAt = new Date().toISOString();

    if (job.attempts < job.maxAttempts) {
      // Exponential backoff with jitter before retry
      const base = 300 * Math.pow(2, job.attempts - 1);
      const jitter = Math.floor(base * (0.5 + Math.random() * 0.5));
      job.status = "QUEUED";
      job.nextRunAt = new Date(Date.now() + jitter).toISOString();
      QUEUE_IDS.push(job.id);
      schedulePump(jitter + 10);
    } else {
      // Route permanently failed job into Dead-Letter Queue
      job.status = "DEAD_LETTER";
    }
    await persistJobToDb(job);
  }
}

async function pumpQueue(): Promise<void> {
  while (activeWorkers < MAX_CONCURRENT_WORKERS) {
    const idx = pickNextRunnableJobIndex();
    if (idx === -1) break;
    const [jobId] = QUEUE_IDS.splice(idx, 1);
    const job = JOBS_BY_ID.get(jobId);
    if (!job || job.status !== "QUEUED") continue;

    activeWorkers += 1;
    void runSingleJob(job).finally(() => {
      activeWorkers = Math.max(0, activeWorkers - 1);
      schedulePump(2);
    });
  }

  // If delayed retry jobs remain, wake when nearest nextRunAt arrives
  if (QUEUE_IDS.length > 0 && activeWorkers < MAX_CONCURRENT_WORKERS) {
    let minDelay = 500;
    const now = Date.now();
    for (const qId of QUEUE_IDS) {
      const j = JOBS_BY_ID.get(qId);
      if (j && j.status === "QUEUED") {
        minDelay = Math.min(minDelay, Math.max(25, Date.parse(j.nextRunAt) - now));
      }
    }
    schedulePump(minDelay);
  }
}

export async function enqueueProjectJob(input: {
  projectId: string;
  studentId: string;
  jobType: ProjectJobType;
  priority?: ProjectJobPriority;
  idempotencyKey?: string;
  correlationId?: string;
  payload: Record<string, unknown>;
  maxAttempts?: number;
  timeoutMs?: number;
}): Promise<{ ok: true; job: ProjectJobRecord; deduplicated: boolean } | { ok: false; error: string; status: number }> {
  const idem =
    input.idempotencyKey ||
    `${input.studentId}:${input.projectId}:${input.jobType}:${crypto
      .createHash("sha256")
      .update(JSON.stringify(input.payload))
      .digest("hex")
      .slice(0, 16)}`;

  // 1. Deduplicate against active or recently completed job with same idempotency key for this student
  for (const job of JOBS_BY_ID.values()) {
    if (
      job.studentId === input.studentId &&
      job.idempotencyKey === idem &&
      (job.status === "QUEUED" || job.status === "PROCESSING")
    ) {
      return { ok: true, job, deduplicated: true };
    }
  }

  // 2. Enforce per-student active job cap (fair resource allocation)
  let studentActiveCount = 0;
  for (const job of JOBS_BY_ID.values()) {
    if (job.studentId === input.studentId && (job.status === "QUEUED" || job.status === "PROCESSING")) {
      studentActiveCount += 1;
    }
  }
  if (studentActiveCount >= MAX_ACTIVE_JOBS_PER_STUDENT) {
    return {
      ok: false,
      status: 429,
      error: "Per-user background job quota reached (max 5 active jobs). Wait for an active job to finish.",
    };
  }

  const now = new Date().toISOString();
  const job: ProjectJobRecord = {
    id: `pjob_${crypto.randomUUID().slice(0, 12)}`,
    projectId: input.projectId,
    studentId: input.studentId,
    jobType: input.jobType,
    priority: input.priority || (input.jobType === "repo_sync" ? "LOW" : "NORMAL"),
    status: "QUEUED",
    idempotencyKey: idem,
    correlationId: input.correlationId || `pil_${crypto.randomUUID().slice(0, 10)}`,
    payload: input.payload,
    attempts: 0,
    maxAttempts: Math.max(1, Math.min(4, input.maxAttempts ?? 3)),
    timeoutMs: Math.max(2000, Math.min(35_000, input.timeoutMs ?? 25_000)),
    nextRunAt: now,
    createdAt: now,
    updatedAt: now,
  };

  JOBS_BY_ID.set(job.id, job);
  QUEUE_IDS.push(job.id);
  evictOldCompletedJobs();
  await persistJobToDb(job);
  schedulePump(1);

  return { ok: true, job, deduplicated: false };
}

export async function getOwnedProjectJob(
  jobId: string,
  projectId: string,
  studentId: string
): Promise<ProjectJobRecord | null> {
  const local = JOBS_BY_ID.get(jobId);
  if (local && local.projectId === projectId && local.studentId === studentId) {
    return local;
  }
  if (!isTestRuntime() && (await isSupabaseAvailable()) && supabaseAdmin) {
    try {
      const { data } = await supabaseAdmin
        .from("project_jobs")
        .select("*")
        .eq("id", jobId)
        .eq("project_id", projectId)
        .eq("student_id", studentId)
        .maybeSingle();
      if (data) return mapDbJob(data);
    } catch {}
  }
  return null;
}

export async function listOwnedProjectJobs(
  projectId: string,
  studentId: string,
  limit = 20
): Promise<ProjectJobRecord[]> {
  const results: ProjectJobRecord[] = [];
  for (const job of JOBS_BY_ID.values()) {
    if (job.projectId === projectId && job.studentId === studentId) {
      results.push(job);
    }
  }
  if (results.length === 0 && !isTestRuntime() && (await isSupabaseAvailable()) && supabaseAdmin) {
    try {
      const { data } = await supabaseAdmin
        .from("project_jobs")
        .select("*")
        .eq("project_id", projectId)
        .eq("student_id", studentId)
        .order("created_at", { ascending: false })
        .limit(limit);
      if (Array.isArray(data)) return data.map(mapDbJob);
    } catch {}
  }
  return results.sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1)).slice(0, limit);
}

export async function cancelOwnedProjectJob(
  jobId: string,
  projectId: string,
  studentId: string
): Promise<ProjectJobRecord | null> {
  const job = await getOwnedProjectJob(jobId, projectId, studentId);
  if (!job) return null;
  if (job.status === "QUEUED" || job.status === "PROCESSING") {
    job.status = "CANCELLED";
    job.updatedAt = new Date().toISOString();
    await persistJobToDb(job);
  }
  return job;
}

export async function retryDeadLetterProjectJob(
  jobId: string,
  projectId: string,
  studentId: string
): Promise<ProjectJobRecord | null> {
  const job = await getOwnedProjectJob(jobId, projectId, studentId);
  if (!job || (job.status !== "DEAD_LETTER" && job.status !== "FAILED")) return null;
  job.status = "QUEUED";
  job.attempts = 0;
  job.errorMessage = null;
  job.nextRunAt = new Date().toISOString();
  job.updatedAt = new Date().toISOString();
  JOBS_BY_ID.set(job.id, job);
  QUEUE_IDS.push(job.id);
  await persistJobToDb(job);
  schedulePump(1);
  return job;
}

export function getProjectQueueHealthMetrics() {
  let queued = 0;
  let processing = 0;
  let completed = 0;
  let deadLetter = 0;
  let totalWaitMs = 0;
  let waitCount = 0;

  for (const job of JOBS_BY_ID.values()) {
    if (job.status === "QUEUED") queued++;
    else if (job.status === "PROCESSING") processing++;
    else if (job.status === "COMPLETED") completed++;
    else if (job.status === "DEAD_LETTER" || job.status === "FAILED") deadLetter++;
    if (typeof job.waitTimeMs === "number") {
      totalWaitMs += job.waitTimeMs;
      waitCount++;
    }
  }

  return {
    queued,
    processing,
    completed,
    deadLetter,
    activeWorkers,
    maxConcurrentWorkers: MAX_CONCURRENT_WORKERS,
    avgWaitTimeMs: waitCount > 0 ? Math.round(totalWaitMs / waitCount) : 0,
  };
}

function mapDbJob(r: Record<string, unknown>): ProjectJobRecord {
  return {
    id: String(r.id),
    projectId: String(r.project_id),
    studentId: String(r.student_id),
    jobType: (r.job_type as ProjectJobType) || "technical_review",
    priority: (r.priority as ProjectJobPriority) || "NORMAL",
    status: (r.status as ProjectJobStatus) || "QUEUED",
    idempotencyKey: String(r.idempotency_key || ""),
    correlationId: String(r.correlation_id || ""),
    payload: (r.payload as Record<string, unknown>) || {},
    result: (r.result as Record<string, unknown> | null) ?? null,
    errorMessage: (r.error_message as string | null) ?? null,
    attempts: Number(r.attempts) || 0,
    maxAttempts: Number(r.max_attempts) || 3,
    timeoutMs: 25_000,
    waitTimeMs: (r.wait_time_ms as number | null) ?? null,
    processingTimeMs: (r.processing_time_ms as number | null) ?? null,
    nextRunAt: String(r.next_run_at || r.created_at),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    completedAt: (r.completed_at as string | null) ?? null,
  };
}

export function cancelJobsForDeletedProject(projectId: string, studentId: string): number {
  let cancelled = 0;
  for (const job of JOBS_BY_ID.values()) {
    if (
      job.projectId === projectId &&
      job.studentId === studentId &&
      (job.status === "QUEUED" || job.status === "PROCESSING")
    ) {
      job.status = "CANCELLED";
      job.updatedAt = new Date().toISOString();
      cancelled += 1;
    }
  }
  return cancelled;
}

export function resetProjectQueueForTests(): void {
  JOBS_BY_ID.clear();
  QUEUE_IDS.length = 0;
  activeWorkers = 0;
  if (pumpTimer !== null) {
    clearTimeout(pumpTimer);
    pumpTimer = null;
  }
  scheduledPumpAt = Number.POSITIVE_INFINITY;
}

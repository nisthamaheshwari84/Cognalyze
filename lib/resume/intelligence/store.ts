/**
 * lib/resume/intelligence/store.ts
 * COGNALYZE — PERSISTENT RESUME VERSIONS, ANALYSES, IMPROVEMENT PLANS & AUDIT STORE
 *
 * Dual-persists to:
 * 1. Atomic ACID JSON store (`data/resume-intelligence-store.json`, isolated in /tmp for tests/serverless)
 * 2. Supabase PostgreSQL (`resume_versions`, `resume_analyses`, `agent_runs`, `agent_disagreements`,
 *    `improvement_plans`, `recruiter_candidate_intelligence_logs`) when configured.
 */

import fs from "fs";
import path from "path";
import crypto from "crypto";
import { supabaseAdmin, isSupabaseAvailable } from "@/lib/supabase";
import { isTestRuntime } from "@/lib/env";
import {
  CompetitiveResumeIntelligenceReport,
  ImprovementTask,
  PersistedResumeVersion,
} from "./types";

export interface RecruiterIntelligenceAuditRecord {
  id: string;
  recruiter_id: string;
  organization_id?: string | null;
  candidate_id: string;
  action: "view_dossier" | "ask_evidence_qa" | "view_jd_alignment" | "denied_no_consent";
  query_text?: string;
  consent_verified: boolean;
  evidence_ids_returned: string[];
  created_at: string;
}

interface IntelligenceVaultData {
  versions: PersistedResumeVersion[];
  analyses: CompetitiveResumeIntelligenceReport[];
  improvementTasks: Array<ImprovementTask & { candidate_id: string; analysis_id: string; updated_at: string }>;
  recruiterLogs: RecruiterIntelligenceAuditRecord[];
}

function getVaultPath(): string {
  if (isTestRuntime()) {
    return path.join("/tmp", "cognalyze-test-resume-intelligence-store.json");
  }
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return path.join("/tmp", "cognalyze-resume-intelligence-store.json");
  }
  return path.join(process.cwd(), "data", "resume-intelligence-store.json");
}

let memoryVault: IntelligenceVaultData = {
  versions: [],
  analyses: [],
  improvementTasks: [],
  recruiterLogs: [],
};
let vaultLoaded = false;

function loadVault(force = false): void {
  if (vaultLoaded && !force) return;
  try {
    const filePath = getVaultPath();
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
      memoryVault = {
        versions: Array.isArray(parsed.versions) ? parsed.versions : [],
        analyses: Array.isArray(parsed.analyses) ? parsed.analyses : [],
        improvementTasks: Array.isArray(parsed.improvementTasks) ? parsed.improvementTasks : [],
        recruiterLogs: Array.isArray(parsed.recruiterLogs) ? parsed.recruiterLogs : [],
      };
    }
  } catch {
    // preserve in-memory state on corrupt file
  }
  vaultLoaded = true;
}

function persistVault(): void {
  try {
    const filePath = getVaultPath();
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const tmp = `${filePath}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(memoryVault), "utf8");
    fs.renameSync(tmp, filePath);
  } catch (err) {
    console.warn("[resume-intelligence-store] Disk write skipped:", err);
  }
}

export function hashText(text: string): string {
  return crypto.createHash("sha256").update(text).digest("hex");
}

/**
 * Ensures an immutable resume version exists for the candidate & text hash.
 * Originals are NEVER mutated when creating optimized or role-specific variants.
 */
export async function saveImmutableResumeVersion(params: {
  candidate_id: string;
  parsed_text: string;
  label?: string;
  target_role?: string;
  is_original?: boolean;
  source_origin?: PersistedResumeVersion["source_origin"];
  structured_json?: Record<string, unknown>;
}): Promise<PersistedResumeVersion> {
  loadVault();
  const cleanText = params.parsed_text.trim();
  const contentHash = hashText(cleanText);

  const existingSame = memoryVault.versions.find(
    (v) =>
      v.candidate_id === params.candidate_id &&
      v.content_hash === contentHash &&
      v.label === (params.label || v.label)
  );
  if (existingSame) return existingSame;

  const candidateVersions = memoryVault.versions.filter((v) => v.candidate_id === params.candidate_id);
  const nextVersionNumber =
    candidateVersions.length > 0
      ? Math.max(...candidateVersions.map((v) => v.version_number)) + 1
      : 1;

  const record: PersistedResumeVersion = {
    id: `rv_${crypto.randomUUID()}`,
    candidate_id: params.candidate_id,
    version_number: nextVersionNumber,
    label: params.label || (nextVersionNumber === 1 ? "Original Resume" : `Version ${nextVersionNumber}`),
    target_role: params.target_role,
    is_original: params.is_original ?? nextVersionNumber === 1,
    source_origin: params.source_origin || "upload",
    parsed_text: cleanText,
    structured_json: params.structured_json,
    content_hash: contentHash,
    created_at: new Date().toISOString(),
  };

  memoryVault.versions.unshift(record);
  memoryVault.versions = memoryVault.versions.slice(0, 500);
  persistVault();

  if (!isTestRuntime()) {
    try {
      const ok = await Promise.race([
        isSupabaseAvailable(),
        new Promise<boolean>((r) => setTimeout(() => r(false), 1200)),
      ]);
      if (ok && supabaseAdmin) {
        await supabaseAdmin.from("resume_versions").upsert({
          id: record.id,
          candidate_id: record.candidate_id,
          version_number: record.version_number,
          label: record.label,
          target_role: record.target_role || null,
          is_original: record.is_original,
          source_origin: record.source_origin,
          parsed_text: record.parsed_text,
          structured_json: record.structured_json || {},
          content_hash: record.content_hash,
          created_at: record.created_at,
        });
      }
    } catch {
      // non-fatal
    }
  }

  return record;
}

export function getResumeVersionsForCandidate(candidateId: string): PersistedResumeVersion[] {
  loadVault();
  return memoryVault.versions
    .filter((v) => v.candidate_id === candidateId)
    .sort((a, b) => b.version_number - a.version_number);
}

export async function saveAnalysisReport(report: CompetitiveResumeIntelligenceReport): Promise<void> {
  loadVault();
  memoryVault.analyses.unshift(report);
  memoryVault.analyses = memoryVault.analyses.slice(0, 300);

  // Save/replace improvement plan items for this analysis
  const now = new Date().toISOString();
  for (const task of report.improvement_roadmap) {
    const idx = memoryVault.improvementTasks.findIndex(
      (t) => t.candidate_id === report.candidate_id && t.id === task.id && t.analysis_id === report.analysis_id
    );
    const enriched = { ...task, candidate_id: report.candidate_id, analysis_id: report.analysis_id, updated_at: now };
    if (idx >= 0) memoryVault.improvementTasks[idx] = enriched;
    else memoryVault.improvementTasks.unshift(enriched);
  }
  memoryVault.improvementTasks = memoryVault.improvementTasks.slice(0, 1000);
  persistVault();

  if (!isTestRuntime()) {
    try {
      const ok = await Promise.race([
        isSupabaseAvailable(),
        new Promise<boolean>((r) => setTimeout(() => r(false), 1200)),
      ]);
      if (ok && supabaseAdmin) {
        await supabaseAdmin.from("resume_analyses").upsert({
          id: report.analysis_id,
          candidate_id: report.candidate_id,
          resume_version_id: report.resume_version_id,
          audience_mode: report.audience_mode,
          target_role: report.target_role,
          jd_hash: report.role_alignment.job_description?.jd_hash || null,
          jd_source: report.role_alignment.job_description?.source_type || "general_framework",
          jd_opportunity_id: report.role_alignment.job_description?.opportunity_id || null,
          status: report.report_status,
          overall_weighted_score: report.scores.overall_score,
          assessment_coverage_pct: report.scores.overall_coverage_pct,
          scores_json: report.scores,
          evidence_ledger_json: report.evidence_ledger,
          report_json: report,
          model_manifest: report.agent_runs.map((r) => ({
            agent_id: r.agent_id,
            provider: r.provider,
            model: r.model,
            status: r.status,
          })),
          freshness_json: report.freshness,
          created_at: report.created_at,
        });
      }
    } catch {
      // non-fatal
    }
  }
}

export function getAnalysisHistoryForCandidate(candidateId: string): CompetitiveResumeIntelligenceReport[] {
  loadVault();
  return memoryVault.analyses
    .filter((a) => a.candidate_id === candidateId)
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
}

export function getLatestAnalysisForCandidate(candidateId: string): CompetitiveResumeIntelligenceReport | null {
  const list = getAnalysisHistoryForCandidate(candidateId);
  return list[0] || null;
}

export function getImprovementTasksForCandidate(candidateId: string) {
  loadVault();
  return memoryVault.improvementTasks.filter((t) => t.candidate_id === candidateId);
}

export function updateImprovementTaskStatus(params: {
  candidateId: string;
  taskId: string;
  status: ImprovementTask["status"];
}): boolean {
  loadVault();
  let updated = false;
  for (const t of memoryVault.improvementTasks) {
    if (t.candidate_id === params.candidateId && t.id === params.taskId) {
      t.status = params.status;
      t.updated_at = new Date().toISOString();
      updated = true;
    }
  }
  for (const a of memoryVault.analyses) {
    if (a.candidate_id !== params.candidateId) continue;
    const item = a.improvement_roadmap.find((t) => t.id === params.taskId);
    if (item) {
      item.status = params.status;
      updated = true;
    }
  }
  if (updated) persistVault();
  return updated;
}

export async function logRecruiterIntelligenceAccess(entry: Omit<RecruiterIntelligenceAuditRecord, "id" | "created_at">) {
  loadVault();
  const record: RecruiterIntelligenceAuditRecord = {
    ...entry,
    id: `ril_${crypto.randomUUID()}`,
    created_at: new Date().toISOString(),
  };
  memoryVault.recruiterLogs.unshift(record);
  memoryVault.recruiterLogs = memoryVault.recruiterLogs.slice(0, 1000);
  persistVault();

  if (!isTestRuntime()) {
    try {
      const ok = await Promise.race([
        isSupabaseAvailable(),
        new Promise<boolean>((r) => setTimeout(() => r(false), 1000)),
      ]);
      if (ok && supabaseAdmin) {
        await supabaseAdmin.from("recruiter_candidate_intelligence_logs").insert(record);
      }
    } catch {
      // non-fatal
    }
  }
  return record;
}

export function getRecruiterLogsForCandidate(candidateId: string): RecruiterIntelligenceAuditRecord[] {
  loadVault();
  return memoryVault.recruiterLogs.filter((l) => l.candidate_id === candidateId);
}

export function resetTestResumeIntelligenceVault(): void {
  if (!isTestRuntime()) return;
  memoryVault = { versions: [], analyses: [], improvementTasks: [], recruiterLogs: [] };
  vaultLoaded = true;
  persistVault();
}

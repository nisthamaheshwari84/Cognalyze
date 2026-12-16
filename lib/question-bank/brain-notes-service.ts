/**
 * lib/question-bank/brain-notes-service.ts
 *
 * Persistent "My Technical Brain Notes" & Mistake Pattern Detection Engine.
 * - Automatically captures learning notes from wrong answers, runtime/compile errors,
 *   suboptimal time complexity, missed hidden edge cases, and high hint usage.
 * - Detects recurring mistake patterns across attempts.
 * - Enforces strict per-student isolation (RLS + Supabase + user-scoped store).
 * - Exports valid PDF-1.4 binary, Markdown (.md), and Plain Text (.txt) bundles.
 */

import { generateSecureId } from "@/lib/crypto-utils";
import { createClient } from "@supabase/supabase-js";
import { QuestionItem } from "@/lib/question-bank-types";
import { ExecutionEvaluationResult } from "./execution-service";
import { TenAgentEvaluationReport } from "./ten-agent-evaluator";

export type BrainNoteType =
  | "auto_mistake"
  | "suboptimal_complexity"
  | "concept_gap"
  | "edge_case_miss"
  | "manual_takeaway"
  | "solution_pattern";

export interface BrainNoteRecord {
  id: string;
  studentId: string;
  questionId?: string;
  submissionId?: string;
  noteType: BrainNoteType;
  title: string;
  domain: string;
  topic: string;
  subtopic?: string;
  companyTag?: string;
  patternName?: string;
  mistakeSummary?: string;
  keyInsight: string;
  codeSnippet?: string;
  language?: string;
  markdownContent: string;
  tags: string[];
  isPinned: boolean;
  needsRevision: boolean;
  reviewCount: number;
  lastReviewedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MistakePatternRecord {
  id: string;
  studentId: string;
  patternKey: string;
  patternLabel: string;
  domain: string;
  occurrenceCount: number;
  lastQuestionId?: string;
  remediationTip: string;
  status: "active" | "improving" | "resolved";
  lastDetectedAt: string;
}

export interface StoredSubmissionRecord {
  id: string;
  studentId: string;
  questionId: string;
  questionTitle: string;
  domain: string;
  topic: string;
  companyTag?: string;
  mode: string;
  language: string;
  verdict: ExecutionEvaluationResult["verdict"];
  finalScore: number;
  hintStageUsed: number;
  executionTimeMs: number;
  passedPublic: number;
  totalPublic: number;
  passedHidden: number;
  totalHidden: number;
  measuredTimeComplexity?: string;
  evaluation?: TenAgentEvaluationReport;
  createdAt: string;
}

// Isolated in-memory fallback per studentId + write-through to Supabase if configured
const NOTES_BY_STUDENT = new Map<string, BrainNoteRecord[]>();
const PATTERNS_BY_STUDENT = new Map<string, MistakePatternRecord[]>();
const SUBMISSIONS_BY_STUDENT = new Map<string, StoredSubmissionRecord[]>();

function getOptionalSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key || process.env.NODE_ENV === "test") return null;
  try {
    return createClient(url, key, { auth: { persistSession: false } });
  } catch {
    return null;
  }
}

export async function recordQuestionSubmission(
  record: Omit<StoredSubmissionRecord, "id" | "createdAt">
): Promise<StoredSubmissionRecord> {
  const saved: StoredSubmissionRecord = {
    ...record,
    id: generateSecureId(),
    createdAt: new Date().toISOString(),
  };

  const list = SUBMISSIONS_BY_STUDENT.get(record.studentId) || [];
  list.unshift(saved);
  if (list.length > 500) list.length = 500;
  SUBMISSIONS_BY_STUDENT.set(record.studentId, list);

  const sb = getOptionalSupabaseAdmin();
  if (sb) {
    try {
      await sb.from("question_submissions").insert({
        id: saved.id,
        student_id: saved.studentId,
        question_id: saved.questionId,
        mode: saved.mode === "run" ? "run" : saved.mode === "mcq" ? "mcq" : saved.mode === "conceptual" ? "conceptual" : "submit",
        language: saved.language,
        verdict: saved.verdict === "security_violation" ? "runtime_error" : saved.verdict,
        passed_public: saved.passedPublic,
        total_public: saved.totalPublic,
        passed_hidden: saved.passedHidden,
        total_hidden: saved.totalHidden,
        execution_time_ms: saved.executionTimeMs,
        measured_time_complexity: saved.measuredTimeComplexity,
        hint_stage_used: saved.hintStageUsed,
        agent_evaluation: saved.evaluation || {},
        final_score: saved.finalScore,
      });
    } catch {
      // Non-fatal fallback
    }
  }

  return saved;
}

export function getStudentSubmissions(studentId: string): StoredSubmissionRecord[] {
  return [...(SUBMISSIONS_BY_STUDENT.get(studentId) || [])];
}

async function upsertMistakePattern(params: {
  studentId: string;
  patternKey: string;
  patternLabel: string;
  domain: string;
  questionId: string;
  remediationTip: string;
}): Promise<MistakePatternRecord> {
  const existingList = PATTERNS_BY_STUDENT.get(params.studentId) || [];
  const idx = existingList.findIndex((p) => p.patternKey === params.patternKey);
  const now = new Date().toISOString();

  let updated: MistakePatternRecord;
  if (idx >= 0) {
    updated = {
      ...existingList[idx],
      occurrenceCount: existingList[idx].occurrenceCount + 1,
      lastQuestionId: params.questionId,
      remediationTip: params.remediationTip,
      status: "active",
      lastDetectedAt: now,
    };
    existingList[idx] = updated;
  } else {
    updated = {
      id: generateSecureId(),
      studentId: params.studentId,
      patternKey: params.patternKey,
      patternLabel: params.patternLabel,
      domain: params.domain,
      occurrenceCount: 1,
      lastQuestionId: params.questionId,
      remediationTip: params.remediationTip,
      status: "active",
      lastDetectedAt: now,
    };
    existingList.unshift(updated);
  }
  PATTERNS_BY_STUDENT.set(params.studentId, existingList);

  const sb = getOptionalSupabaseAdmin();
  if (sb) {
    try {
      await sb.from("brain_note_patterns").upsert(
        {
          student_id: updated.studentId,
          pattern_key: updated.patternKey,
          pattern_label: updated.patternLabel,
          domain: updated.domain,
          occurrence_count: updated.occurrenceCount,
          last_question_id: updated.lastQuestionId,
          remediation_tip: updated.remediationTip,
          status: updated.status,
          last_detected_at: updated.lastDetectedAt,
        },
        { onConflict: "student_id,pattern_key" }
      );
    } catch {
      // Non-fatal
    }
  }

  return updated;
}

/**
 * Automatically creates a Brain Note and updates recurring mistake patterns when
 * a submission reveals a failure, suboptimal complexity, hidden edge-case failure, or high hint reliance.
 */
export async function autoCaptureBrainNoteFromSubmission(params: {
  studentId: string;
  question: QuestionItem;
  submissionId: string;
  execution: ExecutionEvaluationResult;
  evaluation: TenAgentEvaluationReport;
  code: string;
  language: string;
  hintStageUsed: number;
}): Promise<{ capturedNote: BrainNoteRecord | null; detectedPattern: MistakePatternRecord | null }> {
  const { studentId, question, submissionId, execution, evaluation, code, language, hintStageUsed } = params;

  const hiddenMiss = execution.totalHidden > 0 && execution.passedHidden < execution.totalHidden;
  const timeAgent = evaluation.agents.find((a) => a.agentId === "time_complexity");
  const isSuboptimal = timeAgent?.verdict === "Warn";
  const failed = execution.verdict !== "accepted" && execution.verdict !== "evaluated";

  if (!failed && !hiddenMiss && !isSuboptimal && hintStageUsed < 3) {
    return { capturedNote: null, detectedPattern: null };
  }

  let noteType: BrainNoteType = "auto_mistake";
  let patternKey = `${question.domain.toLowerCase()}::${question.topic.toLowerCase()}::general`;
  let patternLabel = `${question.topic} Concept Mastery`;
  let mistakeSummary = "";

  if (execution.verdict === "compile_error") {
    noteType = "auto_mistake";
    patternKey = `lang::${language.toLowerCase()}::syntax_contract`;
    patternLabel = `${language.toUpperCase()} Syntax & Function Signature Mistakes`;
    mistakeSummary = `Compilation/Syntax failure: ${execution.stderr.slice(0, 180)}`;
  } else if (hiddenMiss) {
    noteType = "edge_case_miss";
    patternKey = `edge::${question.topic.toLowerCase()}::boundary`;
    patternLabel = `Missing Hidden Edge Cases in ${question.topic}`;
    mistakeSummary = `Passed ${execution.passedPublic}/${execution.totalPublic} public samples, failed ${execution.totalHidden - execution.passedHidden} hidden edge test(s).`;
  } else if (isSuboptimal) {
    noteType = "suboptimal_complexity";
    patternKey = `complexity::${question.topic.toLowerCase()}::suboptimal`;
    patternLabel = `Suboptimal Complexity in ${question.topic}`;
    mistakeSummary = timeAgent?.finding || `Complexity exceeded optimal target ${question.timeComplexity}.`;
  } else if (hintStageUsed >= 3) {
    noteType = "concept_gap";
    patternKey = `hints::${question.topic.toLowerCase()}::recall`;
    patternLabel = `Heavy Hint Dependency in ${question.topic}`;
    mistakeSummary = `Required Hint Stage ${hintStageUsed} before solving.`;
  } else {
    noteType = "auto_mistake";
    patternKey = `logic::${question.topic.toLowerCase()}::wa`;
    patternLabel = `${question.topic} Implementation Logic Errors`;
    mistakeSummary = execution.stderr || execution.conceptualFeedback || `Verdict: ${execution.verdict} (${execution.passedPublic}/${execution.totalPublic} passed).`;
  }

  const keyInsight = evaluation.recommendedOptimization || question.explanation;
  const markdownContent = [
    `## ${question.title}`,
    `- **Topic:** ${question.domain} → ${question.topic}${question.subtopic ? ` → ${question.subtopic}` : ""}`,
    question.company ? `- **Company Context:** ${question.company}` : null,
    `- **Trigger:** ${mistakeSummary}`,
    `- **Core Invariant / Fix:** ${keyInsight}`,
    question.timeComplexity ? `- **Target Complexity:** Time ${question.timeComplexity}, Space ${question.spaceComplexity || "Optimal"}` : null,
    `- **Follow-Up Probe:** ${evaluation.interviewFollowUpQuestion}`,
  ]
    .filter(Boolean)
    .join("\n");

  const capturedNote = await saveBrainNote({
    studentId,
    questionId: question.id,
    submissionId,
    noteType,
    title: `${question.title} — ${patternLabel}`,
    domain: question.domain,
    topic: question.topic,
    subtopic: question.subtopic,
    companyTag: question.company,
    patternName: patternLabel,
    mistakeSummary,
    keyInsight,
    codeSnippet: code.slice(0, 1200),
    language,
    markdownContent,
    tags: Array.from(new Set([question.domain, question.topic, ...(question.tags || []).slice(0, 3)])),
    isPinned: false,
    needsRevision: true,
  });

  const detectedPattern = await upsertMistakePattern({
    studentId,
    patternKey,
    patternLabel,
    domain: question.domain,
    questionId: question.id,
    remediationTip: keyInsight,
  });

  return { capturedNote, detectedPattern };
}

export async function saveBrainNote(
  input: Omit<BrainNoteRecord, "id" | "reviewCount" | "createdAt" | "updatedAt">
): Promise<BrainNoteRecord> {
  const now = new Date().toISOString();
  const note: BrainNoteRecord = {
    ...input,
    id: generateSecureId(),
    reviewCount: 0,
    createdAt: now,
    updatedAt: now,
  };

  const list = NOTES_BY_STUDENT.get(input.studentId) || [];
  list.unshift(note);
  NOTES_BY_STUDENT.set(input.studentId, list);

  const sb = getOptionalSupabaseAdmin();
  if (sb) {
    try {
      await sb.from("brain_notes").insert({
        id: note.id,
        student_id: note.studentId,
        question_id: note.questionId || null,
        submission_id: note.submissionId || null,
        note_type: note.noteType,
        title: note.title,
        domain: note.domain,
        topic: note.topic,
        subtopic: note.subtopic || null,
        company_tag: note.companyTag || null,
        pattern_name: note.patternName || null,
        mistake_summary: note.mistakeSummary || null,
        key_insight: note.keyInsight,
        code_snippet: note.codeSnippet || null,
        language: note.language || null,
        markdown_content: note.markdownContent,
        tags: note.tags,
        is_pinned: note.isPinned,
        needs_revision: note.needsRevision,
      });
    } catch {
      // Non-fatal fallback
    }
  }

  return note;
}

export function listStudentBrainNotes(
  studentId: string,
  filters?: {
    domain?: string;
    topic?: string;
    companyTag?: string;
    needsRevision?: boolean;
    pinnedOnly?: boolean;
    search?: string;
    noteId?: string;
  }
): { notes: BrainNoteRecord[]; patterns: MistakePatternRecord[] } {
  let notes = [...(NOTES_BY_STUDENT.get(studentId) || [])];
  if (filters) {
    if (filters.noteId) notes = notes.filter((n) => n.id === filters.noteId);
    if (filters.domain && filters.domain !== "All") {
      notes = notes.filter((n) => n.domain.toLowerCase().includes(filters.domain!.toLowerCase()));
    }
    if (filters.topic && filters.topic !== "All") {
      notes = notes.filter((n) => n.topic.toLowerCase().includes(filters.topic!.toLowerCase()));
    }
    if (filters.companyTag && filters.companyTag !== "All") {
      notes = notes.filter((n) => (n.companyTag || "").toLowerCase() === filters.companyTag!.toLowerCase());
    }
    if (filters.needsRevision) {
      notes = notes.filter((n) => n.needsRevision);
    }
    if (filters.pinnedOnly) {
      notes = notes.filter((n) => n.isPinned);
    }
    if (filters.search) {
      const q = filters.search.toLowerCase();
      notes = notes.filter((n) =>
        `${n.title} ${n.keyInsight} ${n.mistakeSummary || ""} ${n.topic} ${n.companyTag || ""} ${n.tags.join(" ")}`
          .toLowerCase()
          .includes(q)
      );
    }
  }

  // Sort pinned first, then most recently updated
  notes.sort((a, b) => Number(b.isPinned) - Number(a.isPinned) || b.updatedAt.localeCompare(a.updatedAt));
  const patterns = [...(PATTERNS_BY_STUDENT.get(studentId) || [])].sort(
    (a, b) => b.occurrenceCount - a.occurrenceCount
  );
  return { notes, patterns };
}

export function updateStudentBrainNote(
  studentId: string,
  noteId: string,
  patch: Partial<Pick<BrainNoteRecord, "title" | "keyInsight" | "markdownContent" | "isPinned" | "needsRevision" | "tags">> & {
    incrementReview?: boolean;
  }
): BrainNoteRecord | null {
  const list = NOTES_BY_STUDENT.get(studentId) || [];
  const idx = list.findIndex((n) => n.id === noteId && n.studentId === studentId);
  if (idx === -1) return null;

  const existing = list[idx];
  const updated: BrainNoteRecord = {
    ...existing,
    ...patch,
    reviewCount: patch.incrementReview ? existing.reviewCount + 1 : existing.reviewCount,
    lastReviewedAt: patch.incrementReview ? new Date().toISOString() : existing.lastReviewedAt,
    updatedAt: new Date().toISOString(),
  };
  list[idx] = updated;
  NOTES_BY_STUDENT.set(studentId, list);
  return updated;
}

export function deleteStudentBrainNote(studentId: string, noteId: string): boolean {
  const list = NOTES_BY_STUDENT.get(studentId) || [];
  const next = list.filter((n) => !(n.id === noteId && n.studentId === studentId));
  if (next.length === list.length) return false;
  NOTES_BY_STUDENT.set(studentId, next);
  return true;
}

export function purgeBrainNotesForUser(studentId: string): { notesCleared: number; patternsCleared: number } {
  const notesCount = (NOTES_BY_STUDENT.get(studentId) || []).length;
  const patternsCount = (PATTERNS_BY_STUDENT.get(studentId) || []).length;
  NOTES_BY_STUDENT.delete(studentId);
  PATTERNS_BY_STUDENT.delete(studentId);
  SUBMISSIONS_BY_STUDENT.delete(studentId);
  return { notesCleared: notesCount, patternsCleared: patternsCount };
}

// ── REAL EXPORT ENGINE (MARKDOWN, PLAIN TEXT, VALID PDF 1.4 BINARY) ──────────

export function filterNotesForExport(
  studentId: string,
  scope: "single" | "topic" | "company" | "weak_areas" | "all",
  params?: { noteId?: string; topic?: string; company?: string }
): BrainNoteRecord[] {
  switch (scope) {
    case "single":
      return listStudentBrainNotes(studentId, { noteId: params?.noteId }).notes;
    case "topic":
      return listStudentBrainNotes(studentId, { topic: params?.topic }).notes;
    case "company":
      return listStudentBrainNotes(studentId, { companyTag: params?.company }).notes;
    case "weak_areas":
      return listStudentBrainNotes(studentId, { needsRevision: true }).notes;
    case "all":
    default:
      return listStudentBrainNotes(studentId).notes;
  }
}

export function exportBrainNotesToMarkdown(notes: BrainNoteRecord[], headerTitle: string): string {
  const lines: string[] = [
    `# ${headerTitle}`,
    `Exported: ${new Date().toISOString()} | Total Notes: ${notes.length}`,
    "",
  ];
  for (const n of notes) {
    lines.push(`---`);
    lines.push(`## ${n.title}`);
    lines.push(`- **Type:** \`${n.noteType}\` | **Domain:** ${n.domain} | **Topic:** ${n.topic}`);
    if (n.companyTag) lines.push(`- **Company:** ${n.companyTag}`);
    if (n.mistakeSummary) lines.push(`- **Mistake / Trigger:** ${n.mistakeSummary}`);
    lines.push(`- **Key Takeaway:** ${n.keyInsight}`);
    if (n.codeSnippet) {
      lines.push("", `\`\`\`${n.language || ""}`, n.codeSnippet, `\`\`\``);
    }
    lines.push("");
  }
  return lines.join("\n");
}

export function exportBrainNotesToText(notes: BrainNoteRecord[], headerTitle: string): string {
  const divider = "=".repeat(72);
  const blocks = [headerTitle, `Generated: ${new Date().toISOString()} | Notes: ${notes.length}`, divider, ""];
  for (const n of notes) {
    blocks.push(
      `[TITLE] ${n.title}`,
      `Topic: ${n.domain} / ${n.topic}${n.companyTag ? ` | Company: ${n.companyTag}` : ""}`,
      n.mistakeSummary ? `Mistake: ${n.mistakeSummary}` : "",
      `Takeaway: ${n.keyInsight}`,
      n.codeSnippet ? `Code (${n.language || "text"}):\n${n.codeSnippet}` : "",
      "-".repeat(48)
    );
  }
  return blocks.filter(Boolean).join("\n");
}

function escapePdfText(input: string): string {
  return input
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function wrapLine(text: string, maxCols = 86): string[] {
  const words = text.split(/\s+/);
  const out: string[] = [];
  let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length > maxCols) {
      if (cur) out.push(cur);
      cur = w.slice(0, maxCols);
    } else {
      cur = (cur + " " + w).trim();
    }
  }
  if (cur) out.push(cur);
  return out.length > 0 ? out : [""];
}

/**
 * Pure TypeScript PDF-1.4 Binary Generator (no native/browser dependencies).
 * Produces valid multi-page Adobe PDF readable by Preview, Chrome, Adobe Acrobat.
 */
export function exportBrainNotesToPdfBuffer(notes: BrainNoteRecord[], headerTitle: string): Buffer {
  const allLines: string[] = [
    headerTitle,
    `Cognalyze Technical Brain Notes | Exported: ${new Date().toISOString().slice(0, 10)} | Notes: ${notes.length}`,
    "--------------------------------------------------------------------------------",
    "",
  ];

  for (const n of notes) {
    allLines.push(...wrapLine(`[${n.domain} | ${n.topic}] ${n.title}`));
    if (n.companyTag) allLines.push(...wrapLine(`Company: ${n.companyTag}`));
    if (n.mistakeSummary) allLines.push(...wrapLine(`Mistake: ${n.mistakeSummary}`));
    allLines.push(...wrapLine(`Insight: ${n.keyInsight}`));
    allLines.push("");
  }

  const linesPerPage = 48;
  const pages: string[][] = [];
  for (let i = 0; i < allLines.length; i += linesPerPage) {
    pages.push(allLines.slice(i, i + linesPerPage));
  }
  if (pages.length === 0) pages.push([headerTitle, "No notes recorded yet."]);

  // Objects: 1=Catalog, 2=Pages, 3=Font, then pairs (PageObj, ContentObj) per page
  const objects: string[] = [];
  const pageObjNums: number[] = [];

  for (let p = 0; p < pages.length; p++) {
    const pageObjId = 4 + p * 2;
    const contentObjId = 5 + p * 2;
    pageObjNums.push(pageObjId);

    const streamLines = ["BT", "/F1 10 Tf", "45 750 Td", "14 TL"];
    for (let li = 0; li < pages[p].length; li++) {
      const escaped = escapePdfText(pages[p][li]);
      streamLines.push(li === 0 ? `(${escaped}) Tj` : `T* (${escaped}) Tj`);
    }
    streamLines.push("ET");
    const streamStr = streamLines.join("\n");

    objects[pageObjId] =
      `${pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentObjId} 0 R >>\nendobj\n`;
    objects[contentObjId] =
      `${contentObjId} 0 obj\n<< /Length ${Buffer.byteLength(streamStr, "utf8")} >>\nstream\n${streamStr}\nendstream\nendobj\n`;
  }

  objects[1] = `1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`;
  objects[2] = `2 0 obj\n<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(" ")}] /Count ${pageObjNums.length} >>\nendobj\n`;
  objects[3] = `3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`;

  const chunks: Buffer[] = [Buffer.from("%PDF-1.4\n", "utf8")];
  const offsets: number[] = [0];
  let cursor = chunks[0].length;

  const totalObjs = 3 + pages.length * 2;
  for (let id = 1; id <= totalObjs; id++) {
    offsets[id] = cursor;
    const buf = Buffer.from(objects[id], "utf8");
    chunks.push(buf);
    cursor += buf.length;
  }

  const xrefOffset = cursor;
  const xrefRows = [`xref\n0 ${totalObjs + 1}\n0000000000 65535 f \n`];
  for (let id = 1; id <= totalObjs; id++) {
    xrefRows.push(`${String(offsets[id]).padStart(10, "0")} 00000 n \n`);
  }
  const trailer = `${xrefRows.join("")}trailer\n<< /Size ${totalObjs + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  chunks.push(Buffer.from(trailer, "utf8"));

  return Buffer.concat(chunks);
}

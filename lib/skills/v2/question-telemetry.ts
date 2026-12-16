/**
 * lib/skills/v2/question-telemetry.ts
 *
 * Candidate-Isolated Topic Question Telemetry & Student Error Report Store:
 * - Tracks attempts, solved status, first-attempt success, retries, test-case pass rate,
 *   debugging success, time taken, progressive hint usage, and subtopic weakness/mastery.
 * - Strictly keeps practice activity separate from verified Student DNA mastery.
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import {
  QuestionAttemptTelemetryRecord,
  StudentQuestionErrorReport,
  TopicQuestionDifficulty,
  TopicQuestionType,
  TopicTelemetrySummary,
} from "./question-bank-types";

const TELEMETRY_PATH = path.join(process.cwd(), "data", "skill-v2-question-telemetry.json");
const REPORTS_PATH = path.join(process.cwd(), "data", "skill-v2-question-reports.json");

type TelemetryStoreMap = Map<string, Record<string, QuestionAttemptTelemetryRecord>>;
const TELEMETRY_MEM: TelemetryStoreMap = new Map();
let telemetryLoaded = false;

const REPORTS_MEM: StudentQuestionErrorReport[] = [];
let reportsLoaded = false;

function loadTelemetry(): void {
  if (telemetryLoaded) return;
  telemetryLoaded = true;
  try {
    if (fs.existsSync(TELEMETRY_PATH)) {
      const raw = JSON.parse(fs.readFileSync(TELEMETRY_PATH, "utf8"));
      if (raw && typeof raw === "object") {
        for (const [cid, recMap] of Object.entries(raw)) {
          if (recMap && typeof recMap === "object") {
            TELEMETRY_MEM.set(cid, recMap as Record<string, QuestionAttemptTelemetryRecord>);
          }
        }
      }
    }
  } catch {}
}

function persistTelemetry(): void {
  try {
    const dir = path.dirname(TELEMETRY_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const out: Record<string, Record<string, QuestionAttemptTelemetryRecord>> = {};
    for (const [cid, recMap] of TELEMETRY_MEM.entries()) {
      out[cid] = recMap;
    }
    fs.writeFileSync(TELEMETRY_PATH, JSON.stringify(out, null, 2), "utf8");
  } catch {}
}

function loadReports(): void {
  if (reportsLoaded) return;
  reportsLoaded = true;
  try {
    if (fs.existsSync(REPORTS_PATH)) {
      const raw = JSON.parse(fs.readFileSync(REPORTS_PATH, "utf8"));
      if (Array.isArray(raw)) {
        REPORTS_MEM.splice(0, REPORTS_MEM.length, ...(raw as StudentQuestionErrorReport[]));
      }
    }
  } catch {}
}

function persistReports(): void {
  try {
    const dir = path.dirname(REPORTS_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(REPORTS_PATH, JSON.stringify(REPORTS_MEM, null, 2), "utf8");
  } catch {}
}

export function recordQuestionAttemptTelemetry(params: {
  candidateId: string;
  questionId: string;
  skillSlug: string;
  topicSlug: string;
  subtopic: string;
  questionType: TopicQuestionType;
  difficulty: TopicQuestionDifficulty;
  passed: boolean;
  score: number;
  testPassRate: number;
  timeTakenMs?: number;
  hintsRevealed?: number;
  submissionId?: string;
}): QuestionAttemptTelemetryRecord {
  loadTelemetry();
  const candidateMap = TELEMETRY_MEM.get(params.candidateId) || {};
  const existing = candidateMap[params.questionId];

  const isFirstAttempt = !existing;
  const attempts = (existing?.attempts || 0) + 1;
  const solved = Boolean(existing?.solved || params.passed);
  const firstAttemptSuccess = existing
    ? existing.firstAttemptSuccess
    : Boolean(params.passed && (params.hintsRevealed || 0) === 0);
  const retries = existing ? existing.retries + 1 : 0;

  const updated: QuestionAttemptTelemetryRecord = {
    questionId: params.questionId,
    skillSlug: params.skillSlug,
    topicSlug: params.topicSlug,
    subtopic: params.subtopic,
    questionType: params.questionType,
    difficulty: params.difficulty,
    attempts,
    solved,
    firstAttemptSuccess,
    retries,
    bestScore: Math.max(existing?.bestScore || 0, Math.round(params.score)),
    lastTestPassRate: Math.round(params.testPassRate),
    debuggingSolved: Boolean(
      existing?.debuggingSolved ||
        ((params.questionType === "debugging" || params.questionType === "error_identification") &&
          params.passed)
    ),
    totalTimeTakenMs: (existing?.totalTimeTakenMs || 0) + Math.max(0, Math.min(3600_000, params.timeTakenMs || 0)),
    hintsRevealed: Math.max(existing?.hintsRevealed || 0, params.hintsRevealed || 0),
    lastAttemptAt: new Date().toISOString(),
    lastSubmissionId: params.submissionId,
  };

  candidateMap[params.questionId] = updated;
  TELEMETRY_MEM.set(params.candidateId, candidateMap);
  persistTelemetry();
  return updated;
}

export function recordHintRevealedTelemetry(params: {
  candidateId: string;
  questionId: string;
  skillSlug: string;
  topicSlug: string;
  subtopic: string;
  questionType: TopicQuestionType;
  difficulty: TopicQuestionDifficulty;
  hintLevel: number;
}): void {
  loadTelemetry();
  const candidateMap = TELEMETRY_MEM.get(params.candidateId) || {};
  const existing = candidateMap[params.questionId];
  const updated: QuestionAttemptTelemetryRecord = existing
    ? {
        ...existing,
        hintsRevealed: Math.max(existing.hintsRevealed, params.hintLevel),
      }
    : {
        questionId: params.questionId,
        skillSlug: params.skillSlug,
        topicSlug: params.topicSlug,
        subtopic: params.subtopic,
        questionType: params.questionType,
        difficulty: params.difficulty,
        attempts: 0,
        solved: false,
        firstAttemptSuccess: false,
        retries: 0,
        bestScore: 0,
        lastTestPassRate: 0,
        debuggingSolved: false,
        totalTimeTakenMs: 0,
        hintsRevealed: params.hintLevel,
        lastAttemptAt: new Date().toISOString(),
      };
  candidateMap[params.questionId] = updated;
  TELEMETRY_MEM.set(params.candidateId, candidateMap);
  persistTelemetry();
}

export function getCandidateQuestionRecords(
  candidateId: string,
  skillSlug?: string,
  topicSlug?: string
): QuestionAttemptTelemetryRecord[] {
  loadTelemetry();
  const candidateMap = TELEMETRY_MEM.get(candidateId) || {};
  return Object.values(candidateMap).filter((r) => {
    if (skillSlug && r.skillSlug !== skillSlug) return false;
    if (topicSlug && r.topicSlug !== topicSlug) return false;
    return true;
  });
}

export function getCandidateTopicTelemetrySummary(params: {
  candidateId: string;
  skillSlug: string;
  topicSlug: string;
  totalTopicQuestions: number;
}): TopicTelemetrySummary {
  const recs = getCandidateQuestionRecords(params.candidateId, params.skillSlug, params.topicSlug);
  const attempted = recs.filter((r) => r.attempts > 0);
  const solved = attempted.filter((r) => r.solved);

  const subMap = new Map<string, { attempted: number; solved: number }>();
  for (const r of attempted) {
    const cur = subMap.get(r.subtopic) || { attempted: 0, solved: 0 };
    cur.attempted += 1;
    if (r.solved) cur.solved += 1;
    subMap.set(r.subtopic, cur);
  }

  const subtopicBreakdown = Array.from(subMap.entries()).map(([subtopic, st]) => ({
    subtopic,
    attempted: st.attempted,
    solved: st.solved,
    accuracyPercent: st.attempted > 0 ? Math.round((st.solved / st.attempted) * 100) : 0,
  }));

  const weakSubtopics = subtopicBreakdown
    .filter((s) => s.attempted >= 1 && s.accuracyPercent < 60)
    .map((s) => s.subtopic);

  const avgPass =
    attempted.length > 0
      ? Math.round(attempted.reduce((acc, r) => acc + r.lastTestPassRate, 0) / attempted.length)
      : 0;

  const denom = Math.max(1, Math.min(12, params.totalTopicQuestions));
  const masteryPct = Math.min(100, Math.round((solved.length / denom) * 100));

  return {
    skillSlug: params.skillSlug,
    topicSlug: params.topicSlug,
    questionsAttempted: attempted.length,
    questionsSolved: solved.length,
    firstAttemptSuccessCount: attempted.filter((r) => r.firstAttemptSuccess).length,
    totalRetries: attempted.reduce((acc, r) => acc + r.retries, 0),
    averageTestPassRate: avgPass,
    debuggingSuccessCount: attempted.filter((r) => r.debuggingSolved).length,
    totalTimeTakenMs: attempted.reduce((acc, r) => acc + r.totalTimeTakenMs, 0),
    totalHintsUsed: recs.reduce((acc, r) => acc + r.hintsRevealed, 0),
    topicMasteryPercent: masteryPct,
    checkpointReady: solved.length >= Math.min(5, Math.max(2, Math.floor(params.totalTopicQuestions * 0.15))) && weakSubtopics.length === 0,
    weakSubtopics,
    subtopicBreakdown,
  };
}

export function createStudentQuestionReport(params: {
  candidateId: string;
  skillSlug: string;
  topicSlug: string;
  questionId: string;
  reason: string;
}): StudentQuestionErrorReport {
  loadReports();
  const report: StudentQuestionErrorReport = {
    id: `qrep_${crypto.randomUUID().slice(0, 12)}`,
    candidateId: params.candidateId,
    skillSlug: params.skillSlug,
    topicSlug: params.topicSlug,
    questionId: params.questionId,
    reason: params.reason.trim().slice(0, 500),
    reportedAt: new Date().toISOString(),
    status: "open",
  };
  REPORTS_MEM.push(report);
  persistReports();
  return report;
}

export function listAllQuestionReports(statusFilter?: StudentQuestionErrorReport["status"]): StudentQuestionErrorReport[] {
  loadReports();
  return statusFilter ? REPORTS_MEM.filter((r) => r.status === statusFilter) : REPORTS_MEM.slice();
}

export function resolveQuestionReport(
  reportId: string,
  status: "resolved" | "withdrawn_question"
): StudentQuestionErrorReport | null {
  loadReports();
  const item = REPORTS_MEM.find((r) => r.id === reportId);
  if (!item) return null;
  item.status = status;
  persistReports();
  return item;
}

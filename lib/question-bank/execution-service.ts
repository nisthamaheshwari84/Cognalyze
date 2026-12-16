/**
 * lib/question-bank/execution-service.ts
 *
 * Unified Secure Question Bank Execution Engine.
 * NEVER fabricates simulated passes!
 * - Static security AST filter before executing any student code.
 * - Routes Python/JS/TS/C++/Java to isolated Judge0 when JUDGE0_URL is configured.
 * - Executes Python (python3 -I) and JS (vm sandbox) locally in dev/test with strict timeouts.
 * - Executes SQL queries against isolated in-memory SQLite datasets (sql-lab-engine).
 * - Strictly separates Run (public tests) vs Submit (public + hidden tests, redacting hidden payloads).
 */

import vm from "node:vm";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { QuestionItem, TestCase } from "@/lib/question-bank-types";
import { executeSandboxTestSuite, SupportedLanguage } from "@/lib/interview/sandbox-client";
import { synthesizeHybridComplexity, HybridComplexityReport } from "@/lib/interview/complexity-analyzer";
import { executeSqlInSandbox } from "@/lib/skills/ai-data/sql-lab-engine";
import {
  getProductionSandboxUnavailableMessage,
  SANDBOX_MINIMAL_ENV,
  shouldRequireRemoteSandbox,
} from "@/lib/security/code-sandbox-guard";

export type ExecuteMode = "run" | "submit" | "conceptual" | "debug" | "mcq";

export interface PublicTestOutcome {
  index: number;
  passed: boolean;
  input: string;
  expected: string;
  actual: string;
  error?: string;
}

export interface ExecutionEvaluationResult {
  success: boolean;
  mode: ExecuteMode;
  language: string;
  verdict:
    | "accepted"
    | "wrong_answer"
    | "compile_error"
    | "runtime_error"
    | "tle"
    | "security_violation"
    | "evaluated"
    | "needs_improvement";
  executionSource: "judge0" | "local_sandbox" | "sqlite_engine" | "rubric_evaluator";
  passedPublic: number;
  totalPublic: number;
  passedHidden: number;
  totalHidden: number;
  publicResults: PublicTestOutcome[];
  hiddenSummary: {
    executed: boolean;
    passedCount: number;
    totalCount: number;
  };
  stdout: string;
  stderr: string;
  executionTimeMs: number;
  complexityReport: HybridComplexityReport | null;
  conceptualScore?: number;
  conceptualFeedback?: string;
  securityViolation?: string;
}

const MAX_CODE_BYTES = 64 * 1024;

/**
 * Static AST / Regex sandbox guard blocking file-system, OS, network, and subshell access.
 */
export function inspectCodeSecurity(code: string, language: string): { isSafe: boolean; reason?: string } {
  if (!code || code.trim().length === 0) {
    return { isSafe: false, reason: "Submitted code is empty." };
  }
  if (Buffer.byteLength(code, "utf8") > MAX_CODE_BYTES) {
    return { isSafe: false, reason: "Code payload exceeds the 64 KB limit." };
  }

  const normalizedLang = language.toLowerCase();
  const forbiddenPatterns: Array<{ pattern: RegExp; reason: string }> = [
    { pattern: /\bimport\s+(os|subprocess|socket|shutil|ctypes|pty|http\.client|urllib|requests)\b/i, reason: "Restricted system/network Python module import is not allowed in sandbox." },
    { pattern: /\bfrom\s+(os|subprocess|socket|shutil|ctypes)\s+import\b/i, reason: "Restricted system/network module import is not allowed in sandbox." },
    { pattern: /__import__\s*\(|eval\s*\(|exec\s*\(|open\s*\(/i, reason: "Dynamic code evaluation or direct filesystem I/O (open/eval/exec) is restricted in sandbox." },
    { pattern: /\brequire\s*\(\s*["'](?:fs|child_process|net|http|https|os|dgram|cluster)["']\s*\)/i, reason: "Restricted Node.js system module require() is not allowed in sandbox." },
    { pattern: /\bprocess\.(?:exit|env|binding|dlopen)\b/i, reason: "Direct process manipulation is blocked in sandbox." },
    { pattern: /\bsystem\s*\(|\bpopen\s*\(|\bfork\s*\(/i, reason: "Subshell spawning / fork syscalls are blocked in sandbox." },
  ];

  if (normalizedLang !== "sql") {
    for (const rule of forbiddenPatterns) {
      if (rule.pattern.test(code)) {
        return { isSafe: false, reason: rule.reason };
      }
    }
  }

  return { isSafe: true };
}

function stableSerialize(val: unknown): string {
  if (val === undefined) return "undefined";
  if (val === null) return "null";
  if (typeof val === "string") return val;
  if (typeof val === "number" || typeof val === "boolean") return String(val);
  try {
    return JSON.stringify(val);
  } catch {
    return String(val);
  }
}

function normalizeComparable(raw: string): string {
  return raw
    .trim()
    .replace(/^['"]|['"]$/g, "")
    .replace(/\s+/g, "")
    .toLowerCase();
}

function detectFunctionName(question: QuestionItem, code: string, language: string): string {
  if (question.functionName) return question.functionName;
  if (language === "python") {
    const m = code.match(/def\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/);
    if (m) return m[1];
  } else if (language === "javascript" || language === "typescript") {
    const m = code.match(/function\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/);
    if (m) return m[1];
  }
  return "solve";
}

function deriveTestArgs(tc: TestCase): any[] {
  if (Array.isArray(tc.args)) return tc.args;
  const raw = (tc.input || "").trim();
  if (!raw) return [];
  // Try parsing simple key=val comma lists e.g. "nums = [2, 7], target = 9" or JSON array
  if (raw.startsWith("[") && raw.endsWith("]")) {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [parsed];
    } catch {
      return [raw];
    }
  }
  // Extract RHS values in `k = v` format using JSON-safe cleanup
  const args: any[] = [];
  const assignments = raw.match(/(?:^|,\s*)[a-zA-Z_][a-zA-Z0-9_]*\s*=\s*(\[[^\]]*\]|'[^']*'|"[^"]*"|-?\d+(?:\.\d+)?|true|false)/g);
  if (assignments && assignments.length > 0) {
    for (const part of assignments) {
      const eqIdx = part.indexOf("=");
      const valStr = part.slice(eqIdx + 1).trim().replace(/'/g, '"');
      try {
        args.push(JSON.parse(valStr));
      } catch {
        args.push(valStr);
      }
    }
    return args;
  }
  return [raw];
}

function executeJavascriptInVm(
  code: string,
  fnName: string,
  tests: TestCase[]
): {
  verdict: ExecutionEvaluationResult["verdict"];
  outcomes: Array<PublicTestOutcome & { isHidden: boolean }>;
  stdout: string;
  stderr: string;
} {
  const logs: string[] = [];
  const sandbox = {
    console: {
      log: (...a: any[]) => logs.push(a.map(stableSerialize).join(" ")),
      error: (...a: any[]) => logs.push(a.map(stableSerialize).join(" ")),
    },
    __result__: undefined as any,
  };
  const ctx = vm.createContext(sandbox);

  try {
    vm.runInContext(code, ctx, { timeout: 1500 });
  } catch (err: any) {
    const isTle = String(err?.message || "").includes("timed out");
    return {
      verdict: isTle ? "tle" : "compile_error",
      outcomes: tests.map((tc, i) => ({
        index: i + 1,
        passed: false,
        input: tc.input,
        expected: tc.expectedOutput,
        actual: "",
        error: err?.message || "Syntax or compile error",
        isHidden: Boolean(tc.isHidden),
      })),
      stdout: logs.join("\n"),
      stderr: err?.message || "Execution failed",
    };
  }

  let verdict: ExecutionEvaluationResult["verdict"] = "accepted";
  const outcomes: Array<PublicTestOutcome & { isHidden: boolean }> = [];

  for (let i = 0; i < tests.length; i++) {
    const tc = tests[i];
    const args = deriveTestArgs(tc);
    try {
      const callExpr = `typeof ${fnName} === "function" ? ${fnName}(...${JSON.stringify(args)}) : undefined;`;
      const actualVal = vm.runInContext(callExpr, ctx, { timeout: 1500 });
      const actualStr = stableSerialize(actualVal);
      const passed = normalizeComparable(actualStr) === normalizeComparable(tc.expectedOutput);
      if (!passed && verdict === "accepted") verdict = "wrong_answer";
      outcomes.push({
        index: i + 1,
        passed,
        input: tc.input,
        expected: tc.expectedOutput,
        actual: actualStr,
        isHidden: Boolean(tc.isHidden),
      });
    } catch (err: any) {
      const isTle = String(err?.message || "").includes("timed out");
      verdict = isTle ? "tle" : "runtime_error";
      outcomes.push({
        index: i + 1,
        passed: false,
        input: tc.input,
        expected: tc.expectedOutput,
        actual: "",
        error: err?.message || "Runtime exception",
        isHidden: Boolean(tc.isHidden),
      });
    }
  }

  return { verdict, outcomes, stdout: logs.join("\n"), stderr: "" };
}

function executePythonLocal(
  code: string,
  fnName: string,
  tests: TestCase[]
): {
  verdict: ExecutionEvaluationResult["verdict"];
  outcomes: Array<PublicTestOutcome & { isHidden: boolean }>;
  stdout: string;
  stderr: string;
} {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "cg-qb-py-"));
  try {
    const serializedCases = tests.map((tc) => ({
      args: deriveTestArgs(tc),
      expected: tc.expectedOutput,
    }));
    const harness = [
      "import json, sys, io",
      code,
      "",
      "__cases__ = json.loads(sys.stdin.read())",
      "__results__ = []",
      "for __c__ in __cases__:",
      "    try:",
      `        __fn__ = globals().get(${JSON.stringify(fnName)})`,
      "        if __fn__ is None:",
      `            raise NameError('Function ${fnName} is not defined')`,
      "        __out__ = __fn__(*__c__['args'])",
      "        __results__.append({'ok': True, 'actual': json.dumps(__out__) if not isinstance(__out__, str) else __out__})",
      "    except Exception as __e__:",
      "        __results__.append({'ok': False, 'error': type(__e__).__name__ + ': ' + str(__e__)})",
      "print('__CG_OUT__' + json.dumps(__results__))",
    ].join("\n");

    const scriptPath = path.join(tempDir, "runner.py");
    fs.writeFileSync(scriptPath, harness, "utf8");

    const raw = execFileSync("python3", ["-I", scriptPath], {
      input: JSON.stringify(serializedCases),
      timeout: 2500,
      maxBuffer: 1024 * 1024,
      encoding: "utf8",
      env: SANDBOX_MINIMAL_ENV,
      stdio: ["pipe", "pipe", "pipe"],
    });

    const markerIdx = raw.lastIndexOf("__CG_OUT__");
    const stdout = markerIdx >= 0 ? raw.slice(0, markerIdx).trim() : raw.trim();
    const jsonText = markerIdx >= 0 ? raw.slice(markerIdx + "__CG_OUT__".length).trim() : "[]";
    const parsed: Array<{ ok: boolean; actual?: string; error?: string }> = JSON.parse(jsonText);

    let verdict: ExecutionEvaluationResult["verdict"] = "accepted";
    const outcomes: Array<PublicTestOutcome & { isHidden: boolean }> = tests.map((tc, i) => {
      const item = parsed[i] || { ok: false, error: "No output produced" };
      if (!item.ok) {
        if (verdict === "accepted") verdict = "runtime_error";
        return {
          index: i + 1,
          passed: false,
          input: tc.input,
          expected: tc.expectedOutput,
          actual: "",
          error: item.error,
          isHidden: Boolean(tc.isHidden),
        };
      }
      const actualStr = item.actual ?? "";
      const passed = normalizeComparable(actualStr) === normalizeComparable(tc.expectedOutput);
      if (!passed && verdict === "accepted") verdict = "wrong_answer";
      return {
        index: i + 1,
        passed,
        input: tc.input,
        expected: tc.expectedOutput,
        actual: actualStr,
        isHidden: Boolean(tc.isHidden),
      };
    });

    return { verdict, outcomes, stdout, stderr: "" };
  } catch (err: any) {
    const errText = String(err?.stderr || err?.message || "Python execution error");
    const isTle = Boolean(err?.killed) || errText.includes("ETIMEDOUT");
    const isSyntax = errText.includes("SyntaxError") || errText.includes("IndentationError");
    return {
      verdict: isTle ? "tle" : isSyntax ? "compile_error" : "runtime_error",
      outcomes: tests.map((tc, i) => ({
        index: i + 1,
        passed: false,
        input: tc.input,
        expected: tc.expectedOutput,
        actual: "",
        error: errText.slice(0, 400),
        isHidden: Boolean(tc.isHidden),
      })),
      stdout: String(err?.stdout || ""),
      stderr: errText.slice(0, 600),
    };
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

/**
 * Evaluates a candidate's submission in the appropriate sandbox or conceptual evaluator.
 */
export async function executeQuestionSubmission(params: {
  question: QuestionItem;
  mode: ExecuteMode;
  language: string;
  code?: string;
  writtenAnswer?: string;
  selectedOptionIndex?: number;
}): Promise<ExecutionEvaluationResult> {
  const { question, mode, language, code = "", writtenAnswer = "", selectedOptionIndex } = params;
  const startedAt = Date.now();
  const normLang = (language || "python").toLowerCase();

  // ── A. CONCEPTUAL / DEBUGGING / MCQ / SYSTEM DESIGN EVALUATION ───────────────
  if (mode === "mcq" && Array.isArray(question.answerOptions) && typeof question.correctOptionIndex === "number") {
    const isCorrect = selectedOptionIndex === question.correctOptionIndex;
    return {
      success: true,
      mode,
      language: normLang,
      verdict: isCorrect ? "accepted" : "wrong_answer",
      executionSource: "rubric_evaluator",
      passedPublic: isCorrect ? 1 : 0,
      totalPublic: 1,
      passedHidden: 0,
      totalHidden: 0,
      publicResults: [
        {
          index: 1,
          passed: isCorrect,
          input: "Selected Option",
          expected: question.answerOptions[question.correctOptionIndex] || "",
          actual: typeof selectedOptionIndex === "number" ? question.answerOptions[selectedOptionIndex] || "None" : "None",
        },
      ],
      hiddenSummary: { executed: false, passedCount: 0, totalCount: 0 },
      stdout: "",
      stderr: isCorrect ? "" : "Incorrect MCQ selection.",
      executionTimeMs: Date.now() - startedAt,
      complexityReport: null,
      conceptualScore: isCorrect ? 100 : 0,
      conceptualFeedback: isCorrect ? question.explanation : `Review core concept: ${question.explanation}`,
    };
  }

  if (mode === "conceptual" || mode === "debug" || question.type === "Conceptual" || question.type === "System Design" || question.type === "Debugging" || question.type === "HR / Behavioral") {
    const answerText = (writtenAnswer || code).trim();
    if (answerText.length < 15) {
      return {
        success: true,
        mode,
        language: normLang,
        verdict: "needs_improvement",
        executionSource: "rubric_evaluator",
        passedPublic: 0,
        totalPublic: 1,
        passedHidden: 0,
        totalHidden: 0,
        publicResults: [],
        hiddenSummary: { executed: false, passedCount: 0, totalCount: 0 },
        stdout: "",
        stderr: "Response is too brief (< 15 chars) for rigorous technical evaluation.",
        executionTimeMs: Date.now() - startedAt,
        complexityReport: null,
        conceptualScore: 15,
        conceptualFeedback: "Provide concrete mechanism details, edge cases, and trade-offs.",
      };
    }

    // Score concept overlap honestly against solution + explanation keywords
    const keySource = `${question.solution} ${question.explanation} ${(question.tags || []).join(" ")}`.toLowerCase();
    const candidateTokens = new Set(answerText.toLowerCase().split(/[^a-z0-9_+#]+/).filter((t) => t.length >= 4));
    const expectedKeywords = Array.from(
      new Set(keySource.split(/[^a-z0-9_+#]+/).filter((w) => w.length >= 5))
    ).slice(0, 18);

    const matched = expectedKeywords.filter((kw) => candidateTokens.has(kw) || answerText.toLowerCase().includes(kw));
    const coverage = expectedKeywords.length > 0 ? matched.length / Math.min(8, expectedKeywords.length) : 0.6;
    const depthBonus = answerText.length >= 160 ? 0.2 : answerText.length >= 80 ? 0.1 : 0;
    const conceptualScore = Math.min(96, Math.max(25, Math.round((coverage * 0.8 + depthBonus) * 100)));
    const passed = conceptualScore >= 65;

    return {
      success: true,
      mode,
      language: normLang,
      verdict: passed ? "evaluated" : "needs_improvement",
      executionSource: "rubric_evaluator",
      passedPublic: passed ? 1 : 0,
      totalPublic: 1,
      passedHidden: 0,
      totalHidden: 0,
      publicResults: [],
      hiddenSummary: { executed: false, passedCount: 0, totalCount: 0 },
      stdout: answerText,
      stderr: "",
      executionTimeMs: Date.now() - startedAt,
      complexityReport: null,
      conceptualScore,
      conceptualFeedback: passed
        ? `Strong technical coverage (${matched.length} core concepts verified). Compare edge-case depth against the reference approach.`
        : `Covered ${matched.length} expected technical concepts. Missing depth around: ${expectedKeywords.filter((k) => !matched.includes(k)).slice(0, 4).join(", ")}.`,
    };
  }

  // ── B. CODE / SQL SECURITY INSPECTION ────────────────────────────────────────
  const sec = inspectCodeSecurity(code, normLang);
  if (!sec.isSafe) {
    return {
      success: false,
      mode,
      language: normLang,
      verdict: "security_violation",
      executionSource: "local_sandbox",
      passedPublic: 0,
      totalPublic: question.testCases?.length || 0,
      passedHidden: 0,
      totalHidden: mode === "submit" ? question.hiddenTestCases?.length || 0 : 0,
      publicResults: [],
      hiddenSummary: { executed: false, passedCount: 0, totalCount: 0 },
      stdout: "",
      stderr: sec.reason || "Security policy violation",
      executionTimeMs: Date.now() - startedAt,
      complexityReport: null,
      securityViolation: sec.reason,
    };
  }

  // ── C. SQL SANDBOX EXECUTION (SQLite In-Memory) ──────────────────────────────
  if (normLang === "sql" || question.type === "SQL") {
    const datasetId = code.toLowerCase().includes("experiment_variants")
      ? "ab_experiment_stream"
      : "ecommerce_analytics";
    const challengeSlug = question.id === "qb-ext-sql-top-earners"
      ? "sql-running-revenue-window"
      : undefined;
    const sqlRes = await executeSqlInSandbox(datasetId, code, challengeSlug);
    const passed = sqlRes.success && (sqlRes.testPassed !== false) && sqlRes.rowCount > 0;
    return {
      success: sqlRes.success,
      mode,
      language: "sql",
      verdict: sqlRes.status === "security_violation"
        ? "security_violation"
        : sqlRes.status === "syntax_error"
        ? "compile_error"
        : passed
        ? "accepted"
        : "wrong_answer",
      executionSource: "sqlite_engine",
      passedPublic: passed ? 1 : 0,
      totalPublic: 1,
      passedHidden: 0,
      totalHidden: 0,
      publicResults: [
        {
          index: 1,
          passed,
          input: `Dataset: ${datasetId}`,
          expected: sqlRes.feedback || "Valid SQL result rows matching challenge schema",
          actual: JSON.stringify(sqlRes.rows.slice(0, 5)),
          error: sqlRes.errorMessage,
        },
      ],
      hiddenSummary: { executed: false, passedCount: 0, totalCount: 0 },
      stdout: `Returned ${sqlRes.rowCount} rows`,
      stderr: sqlRes.errorMessage || "",
      executionTimeMs: Date.now() - startedAt,
      complexityReport: null,
    };
  }

  // ── D. CODING EXECUTION (Judge0 when configured, else Isolated Local Sandbox) ─
  const publicTests: TestCase[] = (question.testCases && question.testCases.length > 0)
    ? question.testCases.map((tc) => ({ ...tc, isHidden: false }))
    : [{ input: "default", expectedOutput: "true", args: [] }];

  const hiddenTests: TestCase[] = mode === "submit" && question.hiddenTestCases
    ? question.hiddenTestCases.map((tc) => ({ ...tc, isHidden: true }))
    : [];

  const allTests = [...publicTests, ...hiddenTests];
  const fnName = detectFunctionName(question, code, normLang);
  const complexityReport = synthesizeHybridComplexity(code, normLang);

  if (process.env.JUDGE0_URL && ["javascript", "typescript", "python", "cpp", "java"].includes(normLang)) {
    const suite = await executeSandboxTestSuite({
      code,
      language: normLang as SupportedLanguage,
      functionName: fnName,
      testCases: allTests.map((tc, idx) => ({
        id: `tc-${idx + 1}`,
        input: tc.input || "",
        argsJson: JSON.stringify(deriveTestArgs(tc)),
        expected: tc.expectedOutput,
        isHidden: tc.isHidden,
      })),
      isFormalSubmit: mode === "submit",
    });

    const pubOutcomes: PublicTestOutcome[] = suite.results
      .filter((r) => !r.isHidden)
      .map((r, i) => ({
        index: i + 1,
        passed: r.passed,
        input: publicTests[i]?.input || "",
        expected: r.isHidden ? "[REDACTED]" : r.expectedOutput || "",
        actual: r.isHidden ? "[REDACTED]" : r.actualOutput || "",
        error: r.errorMessage,
      }));
    const hiddenRes = suite.results.filter((r) => r.isHidden);

    return {
      success: suite.verdict === "ACCEPTED",
      mode,
      language: normLang,
      verdict:
        suite.verdict === "ACCEPTED"
          ? "accepted"
          : suite.verdict === "COMPILATION_ERROR"
          ? "compile_error"
          : suite.verdict === "TIME_LIMIT_EXCEEDED"
          ? "tle"
          : suite.verdict === "RUNTIME_ERROR"
          ? "runtime_error"
          : "wrong_answer",
      executionSource: "judge0",
      passedPublic: pubOutcomes.filter((p) => p.passed).length,
      totalPublic: pubOutcomes.length,
      passedHidden: hiddenRes.filter((h) => h.passed).length,
      totalHidden: hiddenRes.length,
      publicResults: pubOutcomes,
      hiddenSummary: {
        executed: hiddenRes.length > 0,
        passedCount: hiddenRes.filter((h) => h.passed).length,
        totalCount: hiddenRes.length,
      },
      stdout: "",
      stderr: suite.compilationError || "",
      executionTimeMs: Date.now() - startedAt,
      complexityReport,
    };
  }

  if (shouldRequireRemoteSandbox()) {
    return {
      success: false,
      mode,
      language: normLang,
      verdict: "runtime_error",
      executionSource: "local_sandbox",
      passedPublic: 0,
      totalPublic: allTests.filter((t) => !t.isHidden).length,
      passedHidden: 0,
      totalHidden: allTests.filter((t) => t.isHidden).length,
      publicResults: [],
      hiddenSummary: { executed: false, passedCount: 0, totalCount: 0 },
      stdout: "",
      stderr: getProductionSandboxUnavailableMessage(normLang),
      executionTimeMs: Date.now() - startedAt,
      complexityReport,
    };
  }

  // Local isolated VM / Python -I execution (never mocks passing results!)
  let execRes: ReturnType<typeof executeJavascriptInVm>;
  if (normLang === "python") {
    execRes = executePythonLocal(code, fnName, allTests);
  } else {
    execRes = executeJavascriptInVm(code, fnName, allTests);
  }

  const publicOutcomes: PublicTestOutcome[] = execRes.outcomes
    .filter((o) => !o.isHidden)
    .map(({ isHidden: _h, ...rest }) => rest);

  const hiddenOutcomes = execRes.outcomes.filter((o) => o.isHidden);

  return {
    success: execRes.verdict === "accepted",
    mode,
    language: normLang,
    verdict: execRes.verdict,
    executionSource: "local_sandbox",
    passedPublic: publicOutcomes.filter((o) => o.passed).length,
    totalPublic: publicOutcomes.length,
    passedHidden: hiddenOutcomes.filter((o) => o.passed).length,
    totalHidden: hiddenOutcomes.length,
    publicResults: publicOutcomes,
    hiddenSummary: {
      executed: hiddenOutcomes.length > 0,
      passedCount: hiddenOutcomes.filter((o) => o.passed).length,
      totalCount: hiddenOutcomes.length,
    },
    stdout: execRes.stdout,
    stderr: execRes.stderr,
    executionTimeMs: Date.now() - startedAt,
    complexityReport,
  };
}

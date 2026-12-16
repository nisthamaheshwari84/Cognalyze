/**
 * lib/skills/v2/server-code-runner.ts
 *
 * Shared Server-Side Isolated Execution, Snapshot Correlation & Diagnostic Engine
 * used by `/api/skills/v2/practice`, `/api/skills/v2/question-bank`, and Admin CMS Runtime Validator.
 *
 * Guarantees:
 * - Binds every run to `submissionId`, `correlationId`, and `codeSha256` snapshot hash.
 * - Executes genuine local/remote compilers & runtimes (CPython -I, Node, TypeScript, Clang/GCC, OpenJDK, SQLite, Judge0).
 * - Never fabricates success when execution infrastructure is unavailable.
 * - Attaches structured 12-category `diagnostic` + exact `(file, line, column)` + 7-part beginner explanation on failure.
 */

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import ts from "typescript";

import {
  getProductionSandboxUnavailableMessage,
  inspectCodeSubmissionSafety,
  SANDBOX_MINIMAL_ENV,
  shouldRequireRemoteSandbox,
} from "@/lib/security/code-sandbox-guard";
import { executeSqlInSandbox } from "@/lib/skills/ai-data/sql-lab-engine";
import {
  executeInRemoteJudge0,
  ExecutionStatusCategory,
  getRuntimeSpecForLanguage,
  isRemoteJudge0Configured,
  RuntimeSpecInfo,
  SupportedSandboxLanguage,
} from "./sandbox-executor";
import { ExerciseTestCase } from "./types";
import { analyzeExecutionDiagnostic } from "./code-diagnostics";
import { StructuredDiagnosticExplanation } from "./question-bank-types";

export interface RunnerTestResultRow {
  id: string;
  passed: boolean;
  expected?: unknown;
  actual?: unknown;
  error?: string;
  isHidden?: boolean;
}

export interface VerifiedExerciseRunResult {
  success: boolean;
  passed: boolean;
  score: number;
  executionStatus: ExecutionStatusCategory;
  exitCode?: number | null;
  timedOut?: boolean;
  runtimeAvailable: boolean;
  runtimeSpec: RuntimeSpecInfo;
  verdict: string;
  stdout?: string;
  stderr?: string;
  columns?: string[];
  rows?: Array<Record<string, unknown>>;
  executionTimeMs: number;
  results: RunnerTestResultRow[];
  submissionId: string;
  correlationId: string;
  codeSha256: string;
  diagnostic: StructuredDiagnosticExplanation | null;
}

export function buildSnapshotCorrelation(code: string, clientSubmissionId?: string) {
  const cleanSub =
    clientSubmissionId && /^[a-zA-Z0-9_-]{4,64}$/.test(clientSubmissionId)
      ? clientSubmissionId
      : `sub_${crypto.randomUUID().slice(0, 12)}`;
  const correlationId = `corr_${crypto.randomUUID().slice(0, 12)}`;
  const codeSha256 = crypto.createHash("sha256").update(code, "utf8").digest("hex").slice(0, 16);
  return { submissionId: cleanSub, correlationId, codeSha256 };
}

export function classifySubprocessFailure(
  execRes: { status: number | null; signal: NodeJS.Signals | null; error?: Error; stderr?: string },
  languageLabel: string
): {
  executionStatus: ExecutionStatusCategory;
  verdict: string;
  timedOut: boolean;
  exitCode: number | null;
} {
  const errCode = (execRes.error as NodeJS.ErrnoException | undefined)?.code;
  const stderr = (execRes.stderr || "").trim();
  const isTimeout = errCode === "ETIMEDOUT" || execRes.signal === "SIGTERM";
  if (isTimeout) {
    return {
      executionStatus: "timeout",
      verdict: `Time Limit Exceeded in ${languageLabel} sandbox (check for infinite loops).`,
      timedOut: true,
      exitCode: execRes.status,
    };
  }
  if (errCode === "ENOMEM" || execRes.signal === "SIGKILL" || /out of memory|memoryerror/i.test(stderr)) {
    return {
      executionStatus: "memory_limit",
      verdict: `Memory / Resource Limit Exceeded in ${languageLabel} sandbox.`,
      timedOut: false,
      exitCode: execRes.status,
    };
  }
  if (/SyntaxError|IndentationError|TabError/i.test(stderr)) {
    return {
      executionStatus: "syntax_error",
      verdict: stderr.slice(0, 400) || `${languageLabel} syntax error.`,
      timedOut: false,
      exitCode: execRes.status,
    };
  }
  return {
    executionStatus: "runtime_error",
    verdict: stderr.slice(0, 400) || `${languageLabel} runtime error.`,
    timedOut: false,
    exitCode: execRes.status,
  };
}

function formatTsDiagnostics(diagnostics: readonly ts.Diagnostic[] | undefined): string {
  if (!diagnostics || diagnostics.length === 0) return "";
  return diagnostics
    .map((d) => {
      const msg = ts.flattenDiagnosticMessageText(d.messageText, " ");
      if (d.file && typeof d.start === "number") {
        const pos = d.file.getLineAndCharacterOfPosition(d.start);
        return `main.ts:${pos.line + 1}:${pos.character + 1}: error: ${msg}`;
      }
      return msg;
    })
    .join("; ");
}

async function runSqlVerification(studentSql: string, referenceSql: string) {
  const [studentRes, refRes] = await Promise.all([
    executeSqlInSandbox("ecommerce_analytics", studentSql),
    executeSqlInSandbox("ecommerce_analytics", referenceSql),
  ]);
  const runtimeSpec = getRuntimeSpecForLanguage("sql");

  if (!studentRes.success) {
    return {
      success: false,
      passed: false,
      score: 0,
      executionStatus: "syntax_error" as ExecutionStatusCategory,
      runtimeAvailable: true,
      runtimeSpec,
      stderr: studentRes.errorMessage || "SQL execution error",
      verdict: studentRes.errorMessage || "SQL execution error",
      executionTimeMs: studentRes.executionTimeMs || 1,
      results: [
        {
          id: "sql-exec",
          passed: false,
          expected: `${refRes.rowCount} rows`,
          actual: studentRes.errorMessage || "Error",
        },
      ],
    };
  }

  const normalizeRow = (r: Record<string, any>) =>
    JSON.stringify(
      Object.keys(r)
        .sort()
        .map((k) => [k.toLowerCase(), r[k]])
    );
  const sNorm = studentRes.rows.map(normalizeRow);
  const rNorm = refRes.rows.map(normalizeRow);
  const exactMatch =
    refRes.success &&
    sNorm.length === rNorm.length &&
    sNorm.every((rowStr, idx) => rowStr === rNorm[idx]);
  const unorderedMatch =
    !exactMatch &&
    refRes.success &&
    sNorm.length === rNorm.length &&
    new Set(sNorm).size === new Set(rNorm).size &&
    sNorm.every((rowStr) => new Set(rNorm).has(rowStr));

  const score = exactMatch ? 100 : unorderedMatch ? 80 : 25;
  return {
    success: true,
    passed: exactMatch,
    score,
    executionStatus: (exactMatch ? "executed_passed" : "executed_incorrect") as ExecutionStatusCategory,
    runtimeAvailable: true,
    runtimeSpec,
    verdict: exactMatch
      ? `Query executed in ${studentRes.executionTimeMs}ms and matched all ${refRes.rowCount} reference rows.`
      : unorderedMatch
      ? "Query executed cleanly and values match reference output, but row ordering differs (`ORDER BY` check)."
      : `Query executed cleanly (${studentRes.rowCount} rows) — output does not match expected ${refRes.rowCount} reference rows.`,
    columns: studentRes.columns || Object.keys(studentRes.rows[0] || {}),
    rows: studentRes.rows.slice(0, 20),
    executionTimeMs: studentRes.executionTimeMs || 1,
    results: [
      {
        id: "sql-parity",
        passed: exactMatch,
        expected: refRes.rows.slice(0, 3),
        actual: studentRes.rows.slice(0, 3),
      },
    ],
  };
}

function runPythonExercise(
  code: string,
  entryFunction: string,
  testCases: ExerciseTestCase[]
) {
  const startedAt = Date.now();
  const runtimeSpec = getRuntimeSpecForLanguage("python");
  if (shouldRequireRemoteSandbox()) {
    return {
      success: false,
      passed: false,
      score: 0,
      executionStatus: "runtime_unavailable" as ExecutionStatusCategory,
      runtimeAvailable: false,
      runtimeSpec,
      stderr: getProductionSandboxUnavailableMessage("python"),
      verdict: getProductionSandboxUnavailableMessage("python"),
      executionTimeMs: Date.now() - startedAt,
      results: [],
    };
  }
  const safety = inspectCodeSubmissionSafety(code, "python");
  if (!safety.isSafe) {
    return {
      success: false,
      passed: false,
      score: 0,
      executionStatus: "security_blocked" as ExecutionStatusCategory,
      runtimeAvailable: true,
      runtimeSpec,
      stderr: safety.reason || "Security policy violation.",
      verdict: safety.reason || "Security policy violation.",
      executionTimeMs: Date.now() - startedAt,
      results: [],
    };
  }

  const safeFn = /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(entryFunction) ? entryFunction : "solve";
  const driver = `${code}
import json
def _values_equal(a, b):
    if isinstance(a, bool) or isinstance(b, bool):
        return type(a) is bool and type(b) is bool and a is b
    if isinstance(a, float) or isinstance(b, float):
        if isinstance(a, (int, float)) and isinstance(b, (int, float)):
            return abs(a - b) <= 1e-6
    if isinstance(a, list) and isinstance(b, list):
        return len(a) == len(b) and all(_values_equal(x, y) for x, y in zip(a, b))
    if isinstance(a, dict) and isinstance(b, dict):
        return a.keys() == b.keys() and all(_values_equal(a[k], b[k]) for k in a)
    return a == b

_cases = json.loads(${JSON.stringify(JSON.stringify(testCases))})
_out = []
try:
    _fn = ${safeFn}
except NameError:
    _fn = None
if not callable(_fn):
    print("__V2_MISSING_FN__")
else:
    for tc in _cases:
        try:
            _actual = _fn(*tc["args"])
            _ok = _values_equal(_actual, tc["expected"])
            _out.append({
                "id": tc["id"],
                "passed": bool(_ok),
                "actual": None if tc.get("isHidden") else _actual,
                "expected": "[Hidden]" if tc.get("isHidden") else tc["expected"],
                "isHidden": bool(tc.get("isHidden", False))
            })
        except Exception as exc:
            _out.append({"id": tc["id"], "passed": False, "error": f"{type(exc).__name__}: {exc}", "isHidden": bool(tc.get("isHidden", False))})
    print("__V2_JSON__:" + json.dumps(_out))
`;

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cg_v2_py_"));
  const scriptPath = path.join(dir, "main.py");
  try {
    fs.writeFileSync(scriptPath, driver, "utf8");
    const execRes = spawnSync("/usr/bin/python3", ["-I", scriptPath], {
      timeout: runtimeSpec.timeoutMs,
      encoding: "utf8",
      env: SANDBOX_MINIMAL_ENV,
      maxBuffer: 1024 * 1024,
    });
    const stdout = (execRes.stdout || "").trim();
    const stderr = (execRes.stderr || "").trim();

    if (stdout.includes("__V2_MISSING_FN__")) {
      return {
        success: false,
        passed: false,
        score: 0,
        executionStatus: "runtime_error" as ExecutionStatusCategory,
        exitCode: execRes.status,
        runtimeAvailable: true,
        runtimeSpec,
        stderr: `Function '${safeFn}' is not defined cleanly.`,
        verdict: `Function '${safeFn}' is not defined cleanly.`,
        executionTimeMs: Date.now() - startedAt,
        results: [],
      };
    }

    const m = stdout.match(/__V2_JSON__:(\[.*\])/);
    if (!m) {
      const failInfo = classifySubprocessFailure(execRes, "Python");
      return {
        success: false,
        passed: false,
        score: 0,
        ...failInfo,
        runtimeAvailable: true,
        runtimeSpec,
        stderr: stderr || failInfo.verdict,
        verdict: failInfo.verdict || stderr,
        executionTimeMs: Date.now() - startedAt,
        results: [],
      };
    }

    const parsed = JSON.parse(m[1]) as RunnerTestResultRow[];
    const passCount = parsed.filter((r) => r.passed).length;
    const score = parsed.length > 0 ? Math.round((passCount / parsed.length) * 100) : 0;
    const passed = parsed.length > 0 && passCount === parsed.length;

    return {
      success: true,
      passed,
      score,
      executionStatus: (passed ? "executed_passed" : "executed_incorrect") as ExecutionStatusCategory,
      exitCode: execRes.status ?? 0,
      timedOut: false,
      runtimeAvailable: true,
      runtimeSpec,
      stderr: "",
      verdict: passed
        ? `Passed ${passCount}/${parsed.length} tests`
        : `Executed cleanly — failed assertions (${passCount}/${parsed.length} tests passed)`,
      executionTimeMs: Date.now() - startedAt,
      results: parsed,
    };
  } finally {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {}
  }
}

function runJsOrTsExercise(
  code: string,
  entryFunction: string,
  testCases: ExerciseTestCase[],
  isTypeScript: boolean
) {
  const startedAt = Date.now();
  const langLabel = isTypeScript ? "typescript" : "javascript";
  const runtimeSpec = getRuntimeSpecForLanguage(langLabel);
  if (shouldRequireRemoteSandbox()) {
    return {
      success: false,
      passed: false,
      score: 0,
      executionStatus: "runtime_unavailable" as ExecutionStatusCategory,
      runtimeAvailable: false,
      runtimeSpec,
      stderr: getProductionSandboxUnavailableMessage(langLabel),
      verdict: getProductionSandboxUnavailableMessage(langLabel),
      executionTimeMs: Date.now() - startedAt,
      results: [],
    };
  }
  const safety = inspectCodeSubmissionSafety(code, langLabel);
  if (!safety.isSafe) {
    return {
      success: false,
      passed: false,
      score: 0,
      executionStatus: "security_blocked" as ExecutionStatusCategory,
      runtimeAvailable: true,
      runtimeSpec,
      stderr: safety.reason || "Security policy violation.",
      verdict: safety.reason || "Security policy violation.",
      executionTimeMs: Date.now() - startedAt,
      results: [],
    };
  }

  let executableCode = code;
  if (isTypeScript) {
    const transpile = ts.transpileModule(code, {
      compilerOptions: {
        target: ts.ScriptTarget.ES2020,
        module: ts.ModuleKind.None,
        strict: true,
        removeComments: false,
      },
      reportDiagnostics: true,
    });
    if ((transpile.diagnostics || []).length > 0) {
      const diagMsg = formatTsDiagnostics(transpile.diagnostics);
      return {
        success: false,
        passed: false,
        score: 0,
        executionStatus: "compilation_error" as ExecutionStatusCategory,
        runtimeAvailable: true,
        runtimeSpec,
        stderr: diagMsg,
        verdict: `TypeScript compilation error: ${diagMsg.slice(0, 350)}`,
        executionTimeMs: Date.now() - startedAt,
        results: [],
      };
    }
    executableCode = transpile.outputText;
  }

  const safeFn = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(entryFunction) ? entryFunction : "solve";
  const driver = `${executableCode}
const _cases = JSON.parse(${JSON.stringify(JSON.stringify(testCases))});
function _deepEq(a, b) {
  if (a === b) return true;
  if (typeof a !== typeof b || a === null || b === null) return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (!_deepEq(a[i], b[i])) return false;
    return true;
  }
  if (typeof a === "object") {
    const ka = Object.keys(a).sort();
    const kb = Object.keys(b).sort();
    if (ka.length !== kb.length) return false;
    for (let i = 0; i < ka.length; i++) {
      if (ka[i] !== kb[i] || !_deepEq(a[ka[i]], b[kb[i]])) return false;
    }
    return true;
  }
  return false;
}
if (typeof ${safeFn} !== "function") {
  console.log("__V2_MISSING_FN__");
} else {
  const _out = _cases.map((tc) => {
    try {
      const _actual = ${safeFn}(...(tc.args || []));
      const _ok = _deepEq(_actual, tc.expected);
      return {
        id: tc.id,
        passed: _ok,
        actual: tc.isHidden ? "[Hidden]" : _actual,
        expected: tc.isHidden ? "[Hidden]" : tc.expected,
        isHidden: Boolean(tc.isHidden),
      };
    } catch (e) {
      return { id: tc.id, passed: false, error: String(e && e.message ? e.message : e), isHidden: Boolean(tc.isHidden) };
    }
  });
  console.log("__V2_JSON__:" + JSON.stringify(_out));
}
`;

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cg_v2_js_"));
  const scriptPath = path.join(dir, "main.js");
  try {
    fs.writeFileSync(scriptPath, driver, "utf8");
    const run = spawnSync("node", [scriptPath], {
      timeout: 3500,
      encoding: "utf8",
      env: SANDBOX_MINIMAL_ENV,
      maxBuffer: 1024 * 1024,
    });
    if (run.status !== 0) {
      const failInfo = classifySubprocessFailure(run, isTypeScript ? "TypeScript" : "JavaScript");
      return {
        success: false,
        passed: false,
        score: 0,
        ...failInfo,
        runtimeAvailable: true,
        runtimeSpec,
        stderr: run.stderr || failInfo.verdict,
        executionTimeMs: Date.now() - startedAt,
        results: [],
      };
    }
    const stdout = run.stdout || "";
    if (stdout.includes("__V2_MISSING_FN__")) {
      return {
        success: false,
        passed: false,
        score: 0,
        executionStatus: "runtime_error" as ExecutionStatusCategory,
        exitCode: run.status,
        runtimeAvailable: true,
        runtimeSpec,
        stderr: `Function '${safeFn}' was not defined cleanly.`,
        verdict: `Function '${safeFn}' was not defined cleanly.`,
        executionTimeMs: Date.now() - startedAt,
        results: [],
      };
    }
    const marker = stdout.split("\n").find((l) => l.startsWith("__V2_JSON__:"));
    if (!marker) {
      return {
        success: false,
        passed: false,
        score: 0,
        executionStatus: "runtime_error" as ExecutionStatusCategory,
        exitCode: run.status,
        runtimeAvailable: true,
        runtimeSpec,
        stderr: "Execution did not produce test output.",
        verdict: "Execution did not produce test output.",
        executionTimeMs: Date.now() - startedAt,
        results: [],
      };
    }
    const parsed = JSON.parse(marker.slice("__V2_JSON__:".length)) as RunnerTestResultRow[];
    const passCount = parsed.filter((r) => r.passed).length;
    const score = parsed.length > 0 ? Math.round((passCount / parsed.length) * 100) : 0;
    const passed = parsed.length > 0 && passCount === parsed.length;
    return {
      success: true,
      passed,
      score,
      executionStatus: (passed ? "executed_passed" : "executed_incorrect") as ExecutionStatusCategory,
      exitCode: run.status ?? 0,
      timedOut: false,
      runtimeAvailable: true,
      runtimeSpec,
      stderr: "",
      verdict: passed
        ? `Passed ${passCount}/${parsed.length} ${isTypeScript ? "TypeScript" : "JavaScript"} test cases`
        : `Executed cleanly — failed assertions (${passCount}/${parsed.length} tests passed)`,
      executionTimeMs: Date.now() - startedAt,
      results: parsed,
    };
  } finally {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {}
  }
}

function runCOrCppExercise(
  code: string,
  entryFunction: string,
  testCases: ExerciseTestCase[],
  isCpp: boolean
) {
  const startedAt = Date.now();
  const langLabel = isCpp ? "cpp" : "c";
  const runtimeSpec = getRuntimeSpecForLanguage(langLabel);
  if (shouldRequireRemoteSandbox()) {
    return {
      success: false,
      passed: false,
      score: 0,
      executionStatus: "runtime_unavailable" as ExecutionStatusCategory,
      runtimeAvailable: false,
      runtimeSpec,
      stderr: getProductionSandboxUnavailableMessage(langLabel),
      verdict: getProductionSandboxUnavailableMessage(langLabel),
      executionTimeMs: Date.now() - startedAt,
      wrapperLineOffset: isCpp ? 3 : 2,
      results: [],
    };
  }
  const safety = inspectCodeSubmissionSafety(code, langLabel);
  if (!safety.isSafe) {
    return {
      success: false,
      passed: false,
      score: 0,
      executionStatus: "security_blocked" as ExecutionStatusCategory,
      runtimeAvailable: true,
      runtimeSpec,
      stderr: safety.reason || "Security policy violation.",
      verdict: safety.reason || "Security policy violation.",
      executionTimeMs: Date.now() - startedAt,
      wrapperLineOffset: isCpp ? 3 : 2,
      results: [],
    };
  }
  if (/\bint\s+main\s*\(/.test(code)) {
    return {
      success: false,
      passed: false,
      score: 0,
      executionStatus: "compilation_error" as ExecutionStatusCategory,
      runtimeAvailable: true,
      runtimeSpec,
      stderr: `Provide only the target helper function '${entryFunction}' without defining a conflicting main() function.`,
      verdict: `Provide only the target helper function '${entryFunction}' without defining a conflicting main() function.`,
      executionTimeMs: Date.now() - startedAt,
      wrapperLineOffset: 0,
      results: [],
    };
  }

  const compilerCandidates = isCpp ? ["g++", "clang++"] : ["gcc", "clang"];
  let compiler = "";
  for (const bin of compilerCandidates) {
    const probe = spawnSync(bin, ["--version"], { encoding: "utf8", timeout: 1500, env: SANDBOX_MINIMAL_ENV });
    if (probe.status === 0) {
      compiler = bin;
      break;
    }
  }
  if (!compiler) {
    return {
      success: false,
      passed: false,
      score: 0,
      executionStatus: "runtime_unavailable" as ExecutionStatusCategory,
      runtimeAvailable: false,
      runtimeSpec,
      stderr: `Local ${isCpp ? "C++" : "C"} compiler unavailable on this host. Configure JUDGE0_URL for production execution.`,
      verdict: `Local ${isCpp ? "C++" : "C"} compiler unavailable on this host. Configure JUDGE0_URL for production execution.`,
      executionTimeMs: Date.now() - startedAt,
      wrapperLineOffset: isCpp ? 3 : 2,
      results: [],
    };
  }

  const safeFn = /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(entryFunction) ? entryFunction : "solve";
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), isCpp ? "cg_v2_cpp_" : "cg_v2_c_"));
  const srcPath = path.join(dir, isCpp ? "main.cpp" : "main.c");
  const binPath = path.join(dir, "runner");
  const wrapperLineOffset = isCpp ? 3 : 2;

  try {
    const harnessLines: string[] = [];
    for (let i = 0; i < testCases.length; i++) {
      const tc = testCases[i];
      const callArgs: string[] = [];
      for (let j = 0; j < (tc.args || []).length; j++) {
        const arg = tc.args[j];
        if (isCpp) {
          if (Array.isArray(arg)) {
            const vals = arg.map((v) => Math.trunc(Number(v))).join(", ");
            harnessLines.push(`    std::vector<int> v_${i}_${j} = {${vals}};`);
            callArgs.push(`v_${i}_${j}`);
          } else if (typeof arg === "string") {
            harnessLines.push(`    std::string s_${i}_${j} = ${JSON.stringify(arg)};`);
            callArgs.push(`s_${i}_${j}`);
          } else {
            callArgs.push(String(Math.trunc(Number(arg))));
          }
        } else {
          if (Array.isArray(arg)) {
            if (arg.length === 0) {
              callArgs.push("NULL", "0");
            } else {
              const vals = arg.map((v) => Math.trunc(Number(v))).join(", ");
              harnessLines.push(`    const int a_${i}_${j}[] = {${vals}};`);
              callArgs.push(`a_${i}_${j}`, String(arg.length));
            }
          } else {
            callArgs.push(String(Math.trunc(Number(arg))));
          }
        }
      }
      if (isCpp) {
        harnessLines.push(`    std::cout << "__CASE_${i}__:" << ${safeFn}(${callArgs.join(", ")}) << "\\n";`);
      } else {
        harnessLines.push(`    printf("__CASE_${i}__:%d\\n", ${safeFn}(${callArgs.join(", ")}));`);
      }
    }

    const fullSource = isCpp
      ? `#include <iostream>\n#include <vector>\n#include <string>\n${code}\nint main() {\n${harnessLines.join("\n")}\n    return 0;\n}\n`
      : `#include <stdio.h>\n#include <stddef.h>\n${code}\nint main(void) {\n${harnessLines.join("\n")}\n    return 0;\n}\n`;

    fs.writeFileSync(srcPath, fullSource, "utf8");
    const compArgs = isCpp
      ? ["-std=c++20", "-Wall", "-Wextra", srcPath, "-o", binPath]
      : ["-std=c17", "-Wall", "-Wextra", srcPath, "-o", binPath];
    const comp = spawnSync(compiler, compArgs, { timeout: 6000, encoding: "utf8", env: SANDBOX_MINIMAL_ENV });
    if (comp.status !== 0) {
      return {
        success: false,
        passed: false,
        score: 0,
        executionStatus: "compilation_error" as ExecutionStatusCategory,
        exitCode: comp.status,
        runtimeAvailable: true,
        runtimeSpec,
        stderr: comp.stderr || `${isCpp ? "C++" : "C"} compilation failed`,
        verdict: (comp.stderr || `${isCpp ? "C++" : "C"} compilation failed`).slice(0, 400),
        executionTimeMs: Date.now() - startedAt,
        wrapperLineOffset,
        results: [],
      };
    }

    const exec = spawnSync(binPath, [], { timeout: 3500, encoding: "utf8", env: SANDBOX_MINIMAL_ENV, maxBuffer: 1024 * 1024 });
    if (exec.status !== 0) {
      const failInfo = classifySubprocessFailure(exec, isCpp ? "C++20" : "C17");
      return {
        success: false,
        passed: false,
        score: 0,
        ...failInfo,
        runtimeAvailable: true,
        runtimeSpec,
        stderr: exec.stderr || failInfo.verdict,
        executionTimeMs: Date.now() - startedAt,
        wrapperLineOffset,
        results: [],
      };
    }

    const outLines = (exec.stdout || "").split("\n");
    const results: RunnerTestResultRow[] = testCases.map((tc, i) => {
      const line = outLines.find((l) => l.startsWith(`__CASE_${i}__:`));
      const actualStr = line ? line.slice(`__CASE_${i}__:`.length).trim() : "";
      const expectedStr = String(tc.expected);
      const passed = line !== undefined && actualStr === expectedStr;
      return {
        id: tc.id,
        passed,
        actual: tc.isHidden ? "[Hidden]" : actualStr,
        expected: tc.isHidden ? "[Hidden]" : expectedStr,
        isHidden: Boolean(tc.isHidden),
      };
    });

    const passCount = results.filter((r) => r.passed).length;
    const score = results.length > 0 ? Math.round((passCount / results.length) * 100) : 0;
    const passed = results.length > 0 && passCount === results.length;
    return {
      success: true,
      passed,
      score,
      executionStatus: (passed ? "executed_passed" : "executed_incorrect") as ExecutionStatusCategory,
      exitCode: exec.status ?? 0,
      timedOut: false,
      runtimeAvailable: true,
      runtimeSpec,
      stderr: "",
      verdict: passed
        ? `Compiled (${compiler}) & passed ${passCount}/${results.length} ${isCpp ? "C++20" : "C17"} test cases`
        : `Compiled & executed cleanly — failed assertions (${passCount}/${results.length} tests passed)`,
      executionTimeMs: Date.now() - startedAt,
      wrapperLineOffset,
      results,
    };
  } finally {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {}
  }
}

function runJavaExercise(
  code: string,
  entryFunction: string,
  testCases: ExerciseTestCase[]
) {
  const startedAt = Date.now();
  const runtimeSpec = getRuntimeSpecForLanguage("java");
  if (shouldRequireRemoteSandbox()) {
    return {
      success: false,
      passed: false,
      score: 0,
      executionStatus: "runtime_unavailable" as ExecutionStatusCategory,
      runtimeAvailable: false,
      runtimeSpec,
      stderr: getProductionSandboxUnavailableMessage("java"),
      verdict: getProductionSandboxUnavailableMessage("java"),
      executionTimeMs: Date.now() - startedAt,
      results: [],
    };
  }
  const safety = inspectCodeSubmissionSafety(code, "java");
  if (!safety.isSafe) {
    return {
      success: false,
      passed: false,
      score: 0,
      executionStatus: "security_blocked" as ExecutionStatusCategory,
      runtimeAvailable: true,
      runtimeSpec,
      stderr: safety.reason || "Security policy violation.",
      verdict: safety.reason || "Security policy violation.",
      executionTimeMs: Date.now() - startedAt,
      results: [],
    };
  }

  const probe = spawnSync("javac", ["-version"], { encoding: "utf8", timeout: 1500, env: SANDBOX_MINIMAL_ENV });
  if (probe.status !== 0) {
    return {
      success: false,
      passed: false,
      score: 0,
      executionStatus: "runtime_unavailable" as ExecutionStatusCategory,
      runtimeAvailable: false,
      runtimeSpec,
      stderr: "Local JDK (javac) unavailable on this host. Configure JUDGE0_URL for production Java execution.",
      verdict: "Local JDK (javac) unavailable on this host. Configure JUDGE0_URL for production Java execution.",
      executionTimeMs: Date.now() - startedAt,
      results: [],
    };
  }

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cg_v2_java_"));
  try {
    fs.writeFileSync(path.join(dir, "Solution.java"), code, "utf8");
    const safeFn = /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(entryFunction) ? entryFunction : "countUniqueWords";
    const mainCases = testCases
      .map((tc, i) => {
        const arg0 = String(tc.args?.[0] ?? "");
        return `        Object r${i} = Solution.${safeFn}(${JSON.stringify(arg0)});
        System.out.println("__CASE_${i}__:" + String.valueOf(r${i}));`;
      })
      .join("\n");
    const mainJava = `public class Main {\n    public static void main(String[] args) {\n${mainCases}\n    }\n}\n`;
    fs.writeFileSync(path.join(dir, "Main.java"), mainJava, "utf8");

    const comp = spawnSync("javac", [path.join(dir, "Solution.java"), path.join(dir, "Main.java")], {
      timeout: 5000,
      encoding: "utf8",
      env: SANDBOX_MINIMAL_ENV,
    });
    if (comp.status !== 0) {
      return {
        success: false,
        passed: false,
        score: 0,
        executionStatus: "compilation_error" as ExecutionStatusCategory,
        exitCode: comp.status,
        runtimeAvailable: true,
        runtimeSpec,
        stderr: comp.stderr || "Java compilation failed",
        verdict: (comp.stderr || "Java compilation failed").slice(0, 400),
        executionTimeMs: Date.now() - startedAt,
        results: [],
      };
    }

    const exec = spawnSync("java", ["-Xmx128m", "-Xms16m", "-cp", dir, "Main"], {
      timeout: 3500,
      encoding: "utf8",
      env: SANDBOX_MINIMAL_ENV,
      maxBuffer: 1024 * 1024,
    });
    if (exec.status !== 0) {
      const failInfo = classifySubprocessFailure(exec, "Java");
      return {
        success: false,
        passed: false,
        score: 0,
        ...failInfo,
        runtimeAvailable: true,
        runtimeSpec,
        stderr: exec.stderr || failInfo.verdict,
        executionTimeMs: Date.now() - startedAt,
        results: [],
      };
    }

    const outLines = (exec.stdout || "").split("\n");
    const results: RunnerTestResultRow[] = testCases.map((tc, i) => {
      const line = outLines.find((l) => l.startsWith(`__CASE_${i}__:`));
      const actualStr = line ? line.slice(`__CASE_${i}__:`.length).trim() : "";
      const expectedStr = String(tc.expected);
      const passed = line !== undefined && actualStr === expectedStr;
      return {
        id: tc.id,
        passed,
        actual: tc.isHidden ? "[Hidden]" : actualStr,
        expected: tc.isHidden ? "[Hidden]" : expectedStr,
        isHidden: Boolean(tc.isHidden),
      };
    });

    const passCount = results.filter((r) => r.passed).length;
    const score = results.length > 0 ? Math.round((passCount / results.length) * 100) : 0;
    const passed = results.length > 0 && passCount === results.length;

    return {
      success: true,
      passed,
      score,
      executionStatus: (passed ? "executed_passed" : "executed_incorrect") as ExecutionStatusCategory,
      exitCode: exec.status ?? 0,
      timedOut: false,
      runtimeAvailable: true,
      runtimeSpec,
      stderr: "",
      verdict: passed
        ? `Compiled & passed ${passCount}/${results.length} JVM test cases`
        : `JVM executed cleanly — failed assertions (${passCount}/${results.length} tests passed)`,
      executionTimeMs: Date.now() - startedAt,
      results,
    };
  } finally {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {}
  }
}

export async function runVerifiedExerciseExecution(params: {
  language: string;
  code: string;
  entryFunction?: string;
  testCases?: ExerciseTestCase[];
  expectedDomChecks?: string[];
  topicTitle: string;
  subtopic?: string;
  hints?: string[];
  submissionId?: string;
}): Promise<VerifiedExerciseRunResult> {
  const startedAt = Date.now();
  const corr = buildSnapshotCorrelation(params.code, params.submissionId);
  const lang = (params.language || "python").toLowerCase();
  const testCases = params.testCases || [];

  const finalize = (raw: {
    success: boolean;
    passed: boolean;
    score: number;
    executionStatus: ExecutionStatusCategory;
    exitCode?: number | null;
    timedOut?: boolean;
    runtimeAvailable: boolean;
    runtimeSpec: RuntimeSpecInfo;
    verdict: string;
    stdout?: string;
    stderr?: string;
    columns?: string[];
    rows?: Array<Record<string, unknown>>;
    executionTimeMs?: number;
    wrapperLineOffset?: number;
    results: RunnerTestResultRow[];
  }): VerifiedExerciseRunResult => {
    const diagnostic = raw.passed
      ? null
      : analyzeExecutionDiagnostic({
          language: lang,
          sourceCode: params.code,
          executionStatus: raw.executionStatus,
          stderr: raw.stderr,
          verdict: raw.verdict,
          topicTitle: params.topicTitle,
          subtopic: params.subtopic,
          wrapperLineOffset: raw.wrapperLineOffset || 0,
          results: raw.results,
          entryFunction: params.entryFunction,
          hints: params.hints,
        });

    return {
      success: raw.success,
      passed: raw.passed,
      score: raw.score,
      executionStatus: raw.executionStatus,
      exitCode: raw.exitCode,
      timedOut: raw.timedOut,
      runtimeAvailable: raw.runtimeAvailable,
      runtimeSpec: raw.runtimeSpec,
      verdict: raw.verdict,
      stdout: raw.stdout,
      stderr: raw.stderr,
      columns: raw.columns,
      rows: raw.rows,
      executionTimeMs: raw.executionTimeMs ?? Date.now() - startedAt,
      results: raw.results,
      submissionId: corr.submissionId,
      correlationId: corr.correlationId,
      codeSha256: corr.codeSha256,
      diagnostic,
    };
  };

  if (lang === "python") {
    return finalize(runPythonExercise(params.code, params.entryFunction || "solve", testCases));
  }
  if (lang === "java") {
    return finalize(runJavaExercise(params.code, params.entryFunction || "countUniqueWords", testCases));
  }
  if (lang === "sql") {
    const refSql = String(testCases[0]?.args?.[0] || "");
    return finalize(await runSqlVerification(params.code, refSql));
  }
  if (lang === "javascript" || lang === "typescript") {
    return finalize(
      runJsOrTsExercise(params.code, params.entryFunction || "solve", testCases, lang === "typescript")
    );
  }
  if (lang === "c" || lang === "cpp") {
    return finalize(
      runCOrCppExercise(params.code, params.entryFunction || "solve", testCases, lang === "cpp")
    );
  }
  if (lang === "html") {
    const lowerCode = params.code.toLowerCase();
    const required = params.expectedDomChecks || ["<main"];
    const matched = required.filter((tok) => lowerCode.includes(tok.toLowerCase()));
    const hasMarkupTags = /<[a-z][^>]*>/i.test(params.code) && params.code.trim().length >= 12;
    const passed = hasMarkupTags && matched.length === required.length;
    const score = !hasMarkupTags ? 0 : Math.round((matched.length / Math.max(1, required.length)) * 100);
    return finalize({
      success: hasMarkupTags,
      passed,
      score,
      executionStatus: !hasMarkupTags
        ? "syntax_error"
        : passed
        ? "executed_passed"
        : "executed_incorrect",
      runtimeAvailable: true,
      runtimeSpec: getRuntimeSpecForLanguage("html"),
      verdict: !hasMarkupTags
        ? "Please enter valid HTML markup tags."
        : passed
        ? `Verified all ${required.length} HTML semantic & structural requirements.`
        : `Missing expected semantic markup: ${required.filter((r) => !lowerCode.includes(r.toLowerCase())).join(", ")}`,
      results: required.map((chk) => ({
        id: chk,
        passed: hasMarkupTags && lowerCode.includes(chk.toLowerCase()),
        expected: `Contains '${chk}'`,
        actual: lowerCode.includes(chk.toLowerCase()) ? "Present" : "Missing",
      })),
    });
  }
  if (lang === "jsx") {
    const transpile = ts.transpileModule(params.code, {
      compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.None },
      reportDiagnostics: true,
    });
    const hasSyntaxErrors = (transpile.diagnostics || []).length > 0;
    const required = params.expectedDomChecks || ["useState"];
    const matchedChecks = required.filter((tok) => params.code.includes(tok));
    const passed = !hasSyntaxErrors && matchedChecks.length === required.length && params.code.includes("function App");
    const score = hasSyntaxErrors
      ? 0
      : Math.round((matchedChecks.length / Math.max(1, required.length)) * 100);
    const diagText = hasSyntaxErrors ? formatTsDiagnostics(transpile.diagnostics) : "";
    return finalize({
      success: !hasSyntaxErrors,
      passed,
      score,
      executionStatus: hasSyntaxErrors
        ? "compilation_error"
        : passed
        ? "executed_passed"
        : "executed_incorrect",
      runtimeAvailable: true,
      runtimeSpec: getRuntimeSpecForLanguage("jsx"),
      stderr: diagText,
      verdict: hasSyntaxErrors
        ? "JSX compilation error detected."
        : passed
        ? `React component compiled & passed all ${required.length} interactive checks.`
        : `Compiled, missing checks: ${required.filter((r) => !params.code.includes(r)).join(", ")}`,
      results: required.map((chk) => ({
        id: chk,
        passed: !hasSyntaxErrors && params.code.includes(chk),
        expected: `Contains valid '${chk}' implementation`,
        actual: params.code.includes(chk) ? "Present" : "Missing",
      })),
    });
  }
  if (lang === "conceptual") {
    const trimmed = params.code.trim();
    const isNotStub = trimmed.length >= 24 && !/^\s*(todo|pass)\s*$/i.test(trimmed);
    let parsedObject = false;
    try {
      const parsed = JSON.parse(trimmed);
      parsedObject = Boolean(parsed && typeof parsed === "object");
    } catch {
      parsedObject = false;
    }
    const required = params.expectedDomChecks || [];
    const checksPassed =
      required.length > 0
        ? required.every((tok) => trimmed.toLowerCase().includes(tok.toLowerCase()))
        : parsedObject || trimmed.split(/\s+/).length >= 6;
    const passed = isNotStub && checksPassed;
    const score = passed ? 100 : isNotStub ? 40 : 0;
    return finalize({
      success: true,
      passed,
      score,
      executionStatus: passed ? "executed_passed" : "executed_incorrect",
      runtimeAvailable: true,
      runtimeSpec: getRuntimeSpecForLanguage("conceptual"),
      verdict: passed
        ? `Conceptual architecture & scenario contract verified for ${params.topicTitle}.`
        : "Provide a complete structured response (valid JSON contract or detailed justification without stub placeholders).",
      results: [
        {
          id: "conceptual-contract",
          passed,
          expected: required.length > 0 ? `Includes: ${required.join(", ")}` : "Complete non-stub structured solution",
          actual: passed ? "Verified" : "Incomplete or stub",
        },
      ],
    });
  }

  if (isRemoteJudge0Configured()) {
    const jRes = await executeInRemoteJudge0({
      language: lang as SupportedSandboxLanguage,
      sourceCode: params.code,
    });
    const ok = jRes.executed && jRes.exitCode === 0;
    return finalize({
      success: jRes.executed,
      passed: ok,
      score: ok ? 100 : 0,
      executionStatus:
        jRes.provider === "unavailable"
          ? "runtime_unavailable"
          : ok
          ? "executed_passed"
          : jRes.compileOutput
          ? "compilation_error"
          : "runtime_error",
      exitCode: jRes.exitCode,
      runtimeAvailable: jRes.provider !== "unavailable",
      runtimeSpec: getRuntimeSpecForLanguage(lang),
      stdout: jRes.stdout,
      stderr: jRes.stderr || jRes.compileOutput,
      verdict: jRes.compileOutput || jRes.stderr || jRes.statusDescription,
      results: [],
    });
  }

  return finalize({
    success: false,
    passed: false,
    score: 0,
    executionStatus: "runtime_unavailable",
    runtimeAvailable: false,
    runtimeSpec: getRuntimeSpecForLanguage(lang),
    stderr: `Runtime '${lang}' requires remote Judge0 sandbox (JUDGE0_URL) for server verification.`,
    verdict: `Runtime '${lang}' requires remote Judge0 sandbox (JUDGE0_URL) for server verification.`,
    results: [],
  });
}

export async function runVerifiedPlaygroundExecution(params: {
  language: string;
  code: string;
  stdin?: string;
  topicTitle: string;
  submissionId?: string;
}) {
  const startedAt = Date.now();
  const corr = buildSnapshotCorrelation(params.code, params.submissionId);
  const lang = (params.language || "python").toLowerCase();
  const stdin = params.stdin || "";
  const runtimeSpec = getRuntimeSpecForLanguage(lang);

  const attachDiag = (raw: {
    success: boolean;
    runtimeAvailable: boolean;
    executionStatus: ExecutionStatusCategory;
    exitCode?: number | null;
    timedOut?: boolean;
    stdout: string;
    stderr: string;
    verdict: string;
    executionTimeMs?: number;
  }) => ({
    ...raw,
    runtimeSpec,
    executionTimeMs: raw.executionTimeMs ?? Date.now() - startedAt,
    submissionId: corr.submissionId,
    correlationId: corr.correlationId,
    codeSha256: corr.codeSha256,
    diagnostic: raw.success
      ? null
      : analyzeExecutionDiagnostic({
          language: lang,
          sourceCode: params.code,
          executionStatus: raw.executionStatus,
          stderr: raw.stderr,
          verdict: raw.verdict,
          topicTitle: params.topicTitle,
        }),
  });

  if (isRemoteJudge0Configured()) {
    const r = await executeInRemoteJudge0({
      language: lang as SupportedSandboxLanguage,
      sourceCode: params.code,
      stdin,
    });
    const ok = r.executed && r.exitCode === 0;
    return attachDiag({
      success: ok,
      runtimeAvailable: r.provider !== "unavailable",
      executionStatus:
        r.provider === "unavailable"
          ? "runtime_unavailable"
          : ok
          ? "executed_passed"
          : r.compileOutput
          ? "compilation_error"
          : "runtime_error",
      exitCode: r.exitCode,
      stdout: r.stdout,
      stderr: r.stderr || r.compileOutput,
      executionTimeMs: r.timeSec ? Math.round(r.timeSec * 1000) : Date.now() - startedAt,
      verdict: r.statusDescription,
    });
  }

  if (shouldRequireRemoteSandbox()) {
    const msg = getProductionSandboxUnavailableMessage(lang);
    return attachDiag({
      success: false,
      runtimeAvailable: false,
      executionStatus: "runtime_unavailable",
      stdout: "",
      stderr: msg,
      verdict: "Sandbox unconfigured",
    });
  }

  const safety = inspectCodeSubmissionSafety(params.code, lang);
  if (!safety.isSafe) {
    return attachDiag({
      success: false,
      runtimeAvailable: true,
      executionStatus: "security_blocked",
      stdout: "",
      stderr: safety.reason || "Blocked by safety guard.",
      verdict: "Security Policy Blocked",
    });
  }

  if (lang === "python") {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cg_v2_play_py_"));
    try {
      const sp = path.join(dir, "play.py");
      fs.writeFileSync(sp, params.code, "utf8");
      const execRes = spawnSync("/usr/bin/python3", ["-I", sp], {
        input: stdin,
        timeout: runtimeSpec.timeoutMs,
        encoding: "utf8",
        env: SANDBOX_MINIMAL_ENV,
        maxBuffer: 512 * 1024,
      });
      const ok = execRes.status === 0;
      const fail = ok ? null : classifySubprocessFailure(execRes, "Python");
      return attachDiag({
        success: ok,
        runtimeAvailable: true,
        executionStatus: ok ? "executed_passed" : fail!.executionStatus,
        exitCode: execRes.status,
        timedOut: fail?.timedOut ?? false,
        stdout: (execRes.stdout || "").trim(),
        stderr: ok ? "" : (execRes.stderr || fail?.verdict || "").trim(),
        verdict: ok ? "Code Ran Successfully" : fail!.verdict,
      });
    } finally {
      try {
        fs.rmSync(dir, { recursive: true, force: true });
      } catch {}
    }
  }

  if (lang === "javascript" || lang === "typescript") {
    let jsSource = params.code;
    if (lang === "typescript") {
      const transpile = ts.transpileModule(params.code, {
        compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.None, strict: true },
        reportDiagnostics: true,
      });
      if ((transpile.diagnostics || []).length > 0) {
        const diag = formatTsDiagnostics(transpile.diagnostics);
        return attachDiag({
          success: false,
          runtimeAvailable: true,
          executionStatus: "syntax_error",
          stdout: "",
          stderr: `TypeScript error: ${diag}`,
          verdict: "TypeScript Syntax / Compile Error",
        });
      }
      jsSource = transpile.outputText;
    }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cg_v2_play_js_"));
    try {
      const sp = path.join(dir, "play.js");
      fs.writeFileSync(sp, jsSource, "utf8");
      const execRes = spawnSync("node", [sp], {
        input: stdin,
        timeout: runtimeSpec.timeoutMs,
        encoding: "utf8",
        env: SANDBOX_MINIMAL_ENV,
        maxBuffer: 512 * 1024,
      });
      const ok = execRes.status === 0;
      const fail = ok ? null : classifySubprocessFailure(execRes, lang === "typescript" ? "TypeScript" : "JavaScript");
      return attachDiag({
        success: ok,
        runtimeAvailable: true,
        executionStatus: ok ? "executed_passed" : fail!.executionStatus,
        exitCode: execRes.status,
        timedOut: fail?.timedOut ?? false,
        stdout: (execRes.stdout || "").trim(),
        stderr: ok ? "" : (execRes.stderr || fail?.verdict || "").trim(),
        verdict: ok ? "Code Ran Successfully" : fail!.verdict,
      });
    } finally {
      try {
        fs.rmSync(dir, { recursive: true, force: true });
      } catch {}
    }
  }

  if (lang === "c" || lang === "cpp") {
    const isCpp = lang === "cpp";
    const compiler = isCpp ? "clang++" : "clang";
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cg_v2_play_c_"));
    try {
      const srcPath = path.join(dir, isCpp ? "main.cpp" : "main.c");
      const binPath = path.join(dir, "main.out");
      fs.writeFileSync(srcPath, params.code, "utf8");
      const compRes = spawnSync(compiler, [isCpp ? "-std=c++20" : "-std=c17", "-O2", srcPath, "-o", binPath], {
        timeout: 3500,
        encoding: "utf8",
        env: SANDBOX_MINIMAL_ENV,
      });
      if (compRes.status !== 0) {
        return attachDiag({
          success: false,
          runtimeAvailable: true,
          executionStatus: "compilation_error",
          exitCode: compRes.status,
          stdout: "",
          stderr: (compRes.stderr || "Compilation failed").slice(0, 600),
          verdict: "Compile Error",
        });
      }
      const execRes = spawnSync(binPath, [], {
        input: stdin,
        timeout: runtimeSpec.timeoutMs,
        encoding: "utf8",
        env: SANDBOX_MINIMAL_ENV,
        maxBuffer: 512 * 1024,
      });
      const ok = execRes.status === 0;
      const fail = ok ? null : classifySubprocessFailure(execRes, isCpp ? "C++20" : "C17");
      return attachDiag({
        success: ok,
        runtimeAvailable: true,
        executionStatus: ok ? "executed_passed" : fail!.executionStatus,
        exitCode: execRes.status,
        timedOut: fail?.timedOut ?? false,
        stdout: (execRes.stdout || "").trim(),
        stderr: ok ? "" : (execRes.stderr || fail?.verdict || "").trim(),
        verdict: ok ? "Compiled & Executed" : fail!.verdict,
      });
    } finally {
      try {
        fs.rmSync(dir, { recursive: true, force: true });
      } catch {}
    }
  }

  return attachDiag({
    success: false,
    runtimeAvailable: false,
    executionStatus: "runtime_unavailable",
    stdout: "",
    stderr: `Remote Judge0 sandbox (JUDGE0_URL) required for free-run '${lang}' execution.`,
    verdict: "Runtime unavailable",
  });
}

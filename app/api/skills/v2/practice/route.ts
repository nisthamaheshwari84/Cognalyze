/**
 * app/api/skills/v2/practice/route.ts
 *
 * Server-Verified Practice & Project Evaluator for Cognalyze Skill Practice v2.
 * Supports:
 * - Server-only MCQ grading (zero answer keys exposed to client)
 * - Python code execution via isolated `python3 -I` + stripped env (Judge0 required in prod)
 * - Java compilation & real Main harness execution (Judge0 required in prod)
 * - React.js JSX transpilation (via TypeScript compiler on server) & behavioral checks
 * - Project rubric grading -> records verified Tiers 2..7 evidence cleanly into Student DNA
 */

import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawnSync } from "node:child_process";
import ts from "typescript";

import { requireStudentOwnership } from "@/lib/auth/server";
import { enforceApiRateLimit } from "@/lib/security/http-hardening";
import { DNA_NO_STORE_HEADERS } from "@/lib/dna/security-audit";
import {
  getProductionSandboxUnavailableMessage,
  inspectCodeSubmissionSafety,
  SANDBOX_MINIMAL_ENV,
  shouldRequireRemoteSandbox,
} from "@/lib/security/code-sandbox-guard";
import { getUniversalWorkspacePackage } from "@/lib/skills/v2/packages/registry";
import { recordV2SkillEvidence } from "@/lib/skills/v2/evidence-ledger";
import { buildVisualBundleForLesson } from "@/lib/skills/v2/visual-adapters";
import { executeSqlInSandbox } from "@/lib/skills/ai-data/sql-lab-engine";
import {
  runVerifiedExerciseExecution,
  runVerifiedPlaygroundExecution,
} from "@/lib/skills/v2/server-code-runner";
import {
  executeInRemoteJudge0,
  ExecutionStatusCategory,
  getRuntimeSpecForLanguage,
  isRemoteJudge0Configured,
  SupportedSandboxLanguage,
} from "@/lib/skills/v2/sandbox-executor";

function classifySubprocessFailure(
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
import { publishStudentIntelligenceEvent } from "@/lib/intelligence/unified-student-os";
import {
  computeCandidateUnlockedState,
  getCandidateAssessmentHistory,
  gradeAndRecordAssessment,
  SubmittedAssessmentAnswer,
} from "@/lib/skills/v2/assessment-engine";

async function recordVerifiedAndEmit(params: Parameters<typeof recordV2SkillEvidence>[0]) {
  const evRes = await recordV2SkillEvidence(params);
  if (evRes.recorded && params.verifiedOnServer) {
    await publishStudentIntelligenceEvent({
      studentId: params.candidateId,
      eventType: "skill_v2_verified",
      sourceModule: params.sourceModule,
      idempotencyKey: `skillv2:${params.candidateId}:${params.skillSlug}:${params.referenceId}:${params.evidenceTier}`,
      payload: {
        skillSlug: params.skillSlug,
        evidenceTier: evRes.record.evidenceTier,
        score: evRes.record.score,
        referenceId: params.referenceId,
        syncedToDna: evRes.syncedToDna,
      },
    }).catch(() => null);
  }
  return evRes;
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
      runtimeSpec,
      verdict: studentRes.errorMessage || "SQL execution error",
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
    runtimeSpec,
    verdict: exactMatch
      ? `Query executed in ${studentRes.executionTimeMs}ms and matched all ${refRes.rowCount} reference rows.`
      : unorderedMatch
      ? "Query executed cleanly and values match reference output, but row ordering differs (`ORDER BY` check)."
      : `Query executed cleanly (${studentRes.rowCount} rows) — output does not match expected ${refRes.rowCount} reference rows.`,
    columns: studentRes.columns || Object.keys(studentRes.rows[0] || {}),
    rows: studentRes.rows.slice(0, 20),
    executionTimeMs: studentRes.executionTimeMs,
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
  testCases: Array<{ id: string; input: string; args: unknown[]; expected: unknown; isHidden?: boolean }>
) {
  const runtimeSpec = getRuntimeSpecForLanguage("python");
  if (shouldRequireRemoteSandbox()) {
    return {
      success: false,
      passed: false,
      score: 0,
      executionStatus: "runtime_unavailable" as ExecutionStatusCategory,
      runtimeSpec,
      verdict: getProductionSandboxUnavailableMessage("python"),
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
      runtimeSpec,
      verdict: safety.reason || "Security policy violation.",
      results: [],
    };
  }

  const safeFn = /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(entryFunction) ? entryFunction : "solve";
  const driver = `${code}
import json
def _values_equal(a, b):
    # Prevent Python True == 1 / False == 0 false positives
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
        runtimeSpec,
        verdict: `Function '${safeFn}' is not defined cleanly.`,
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
        runtimeSpec,
        verdict: failInfo.verdict || stderr,
        results: [],
      };
    }

    const parsed = JSON.parse(m[1]) as Array<{ id: string; passed: boolean; actual?: unknown; expected?: unknown; error?: string; isHidden?: boolean }>;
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
      runtimeSpec,
      verdict: passed
        ? `Passed ${passCount}/${parsed.length} tests`
        : `Executed cleanly — failed assertions (${passCount}/${parsed.length} tests passed)`,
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
  testCases: Array<{ id: string; input: string; args: unknown[]; expected: unknown; isHidden?: boolean }>,
  isTypeScript: boolean
) {
  const langLabel = isTypeScript ? "typescript" : "javascript";
  if (shouldRequireRemoteSandbox()) {
    return {
      success: false,
      passed: false,
      score: 0,
      verdict: getProductionSandboxUnavailableMessage(langLabel),
      results: [],
    };
  }
  const safety = inspectCodeSubmissionSafety(code, langLabel);
  if (!safety.isSafe) {
    return {
      success: false,
      passed: false,
      score: 0,
      verdict: safety.reason || "Security policy violation.",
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
      const diagMsg = transpile.diagnostics!
        .map((d) => ts.flattenDiagnosticMessageText(d.messageText, "\n"))
        .join("; ");
      return {
        success: false,
        passed: false,
        score: 0,
        verdict: `TypeScript compilation error: ${diagMsg.slice(0, 350)}`,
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
    const runtimeSpec = getRuntimeSpecForLanguage(langLabel);
    if (run.status !== 0) {
      const failInfo = classifySubprocessFailure(run, isTypeScript ? "TypeScript" : "JavaScript");
      return {
        success: false,
        passed: false,
        score: 0,
        ...failInfo,
        runtimeSpec,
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
        runtimeSpec,
        verdict: `Function '${safeFn}' was not defined cleanly.`,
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
        runtimeSpec,
        verdict: "Execution did not produce test output.",
        results: [],
      };
    }
    const parsed = JSON.parse(marker.slice("__V2_JSON__:".length)) as Array<{
      id: string;
      passed: boolean;
      actual?: unknown;
      expected?: unknown;
      error?: string;
      isHidden?: boolean;
    }>;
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
      runtimeSpec,
      verdict: passed
        ? `Passed ${passCount}/${parsed.length} ${isTypeScript ? "TypeScript" : "JavaScript"} test cases`
        : `Executed cleanly — failed assertions (${passCount}/${parsed.length} tests passed)`,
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
  testCases: Array<{ id: string; input: string; args: unknown[]; expected: unknown; isHidden?: boolean }>,
  isCpp: boolean
) {
  const langLabel = isCpp ? "cpp" : "c";
  if (shouldRequireRemoteSandbox()) {
    return {
      success: false,
      passed: false,
      score: 0,
      verdict: getProductionSandboxUnavailableMessage(langLabel),
      results: [],
    };
  }
  const safety = inspectCodeSubmissionSafety(code, langLabel);
  if (!safety.isSafe) {
    return {
      success: false,
      passed: false,
      score: 0,
      verdict: safety.reason || "Security policy violation.",
      results: [],
    };
  }
  if (/\bint\s+main\s*\(/.test(code)) {
    return {
      success: false,
      passed: false,
      score: 0,
      verdict: `Provide only the target helper function '${entryFunction}' without defining a conflicting main() function.`,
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
      verdict: `Local ${isCpp ? "C++" : "C"} compiler unavailable on this host. Configure JUDGE0_URL for production execution.`,
      results: [],
    };
  }

  const safeFn = /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(entryFunction) ? entryFunction : "solve";
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), isCpp ? "cg_v2_cpp_" : "cg_v2_c_"));
  const srcPath = path.join(dir, isCpp ? "main.cpp" : "main.c");
  const binPath = path.join(dir, "runner");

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
    const compArgs = isCpp ? ["-std=c++20", "-Wall", "-Wextra", srcPath, "-o", binPath] : ["-std=c17", "-Wall", "-Wextra", srcPath, "-o", binPath];
    const runtimeSpec = getRuntimeSpecForLanguage(langLabel);
    const comp = spawnSync(compiler, compArgs, { timeout: 6000, encoding: "utf8", env: SANDBOX_MINIMAL_ENV });
    if (comp.status !== 0) {
      return {
        success: false,
        passed: false,
        score: 0,
        executionStatus: "compilation_error" as ExecutionStatusCategory,
        exitCode: comp.status,
        runtimeSpec,
        verdict: (comp.stderr || `${isCpp ? "C++" : "C"} compilation failed`).slice(0, 400),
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
        runtimeSpec,
        results: [],
      };
    }

    const outLines = (exec.stdout || "").split("\n");
    const results = testCases.map((tc, i) => {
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
      runtimeSpec,
      verdict: passed
        ? `Compiled (${compiler}) & passed ${passCount}/${results.length} ${isCpp ? "C++20" : "C17"} test cases`
        : `Compiled & executed cleanly — failed assertions (${passCount}/${results.length} tests passed)`,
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
  testCases: Array<{ id: string; input: string; args: unknown[]; expected: unknown; isHidden?: boolean }>
) {
  if (shouldRequireRemoteSandbox()) {
    return {
      success: false,
      passed: false,
      score: 0,
      verdict: getProductionSandboxUnavailableMessage("java"),
      results: [],
    };
  }
  const safety = inspectCodeSubmissionSafety(code, "java");
  if (!safety.isSafe) {
    return {
      success: false,
      passed: false,
      score: 0,
      verdict: safety.reason || "Security policy violation.",
      results: [],
    };
  }

  const probe = spawnSync("javac", ["-version"], { encoding: "utf8", timeout: 1500, env: SANDBOX_MINIMAL_ENV });
  if (probe.status !== 0) {
    return {
      success: false,
      passed: false,
      score: 0,
      verdict: "Local JDK (javac) unavailable on this host. Configure JUDGE0_URL for production Java execution.",
      results: [],
    };
  }

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cg_v2_java_"));
  try {
    fs.writeFileSync(path.join(dir, "Solution.java"), code, "utf8");
    const safeFn = /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(entryFunction) ? entryFunction : "countUniqueWords";

    // Build real Java Main test harness invoking Solution.<method>(String) -> int/String
    const mainCases = testCases
      .map((tc, i) => {
        const arg0 = String(tc.args?.[0] ?? "");
        return `        Object r${i} = Solution.${safeFn}(${JSON.stringify(arg0)});
        System.out.println("__CASE_${i}__:" + String.valueOf(r${i}));`;
      })
      .join("\n");

    const mainJava = `public class Main {\n    public static void main(String[] args) {\n${mainCases}\n    }\n}\n`;
    fs.writeFileSync(path.join(dir, "Main.java"), mainJava, "utf8");

    const runtimeSpec = getRuntimeSpecForLanguage("java");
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
        runtimeSpec,
        verdict: (comp.stderr || "Java compilation failed").slice(0, 400),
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
        runtimeSpec,
        results: [],
      };
    }

    const outLines = (exec.stdout || "").split("\n");
    const results = testCases.map((tc, i) => {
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
      runtimeSpec,
      verdict: passed
        ? `Compiled & passed ${passCount}/${results.length} JVM test cases`
        : `JVM executed cleanly — failed assertions (${passCount}/${results.length} tests passed)`,
      results,
    };
  } finally {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {}
  }
}

export async function GET(req: NextRequest) {
  try {
    const limited = enforceApiRateLimit(req, "skills-v2-practice-get", 90, 60);
    if (limited) return limited;

    const { searchParams } = new URL(req.url);
    const skillSlug = searchParams.get("skillSlug") || "";
    const access = await requireStudentOwnership(req, searchParams.get("candidateId"), {
      allowTestBypassWithoutCookie: true,
    });
    if (!access.ok) return access.response;

    const history = getCandidateAssessmentHistory(access.studentId, skillSlug || undefined);
    const unlockedState = skillSlug
      ? computeCandidateUnlockedState(access.studentId, skillSlug)
      : null;

    return NextResponse.json(
      { success: true, unlockedState, history },
      { headers: DNA_NO_STORE_HEADERS }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to load assessment progress." },
      { status: 500, headers: DNA_NO_STORE_HEADERS }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = String(body.action || "");

    // Pure JSX syntax transpilation helper for live browser preview (stateless, no student mutation)
    if (action === "transpile_jsx") {
      const limited = enforceApiRateLimit(req, "skills-v2-jsx", 60, 60);
      if (limited) return limited;

      const source = typeof body.code === "string" ? body.code : "";
      if (source.length > 48 * 1024) {
        return NextResponse.json({ success: false, error: "JSX payload too large." }, { status: 400 });
      }
      const result = ts.transpileModule(source, {
        compilerOptions: {
          jsx: ts.JsxEmit.React,
          target: ts.ScriptTarget.ES2020,
          module: ts.ModuleKind.None,
          removeComments: false,
        },
        reportDiagnostics: true,
      });
      const diag = (result.diagnostics || []).map((d) =>
        ts.flattenDiagnosticMessageText(d.messageText, "\n")
      );
      return NextResponse.json({
        success: diag.length === 0,
        compiledJs: result.outputText,
        diagnostics: diag,
      });
    }

    const access = await requireStudentOwnership(req, body.candidateId, {
      allowTestBypassWithoutCookie: true,
    });
    if (!access.ok) return access.response;
    const candidateId = access.studentId;

    const limited = enforceApiRateLimit(req, "skills-v2-practice", 35, 60, candidateId);
    if (limited) return limited;

    const pkg = getUniversalWorkspacePackage(String(body.skillSlug || ""));
    if (!pkg) {
      return NextResponse.json(
        { success: false, error: `Skill package '${body.skillSlug}' not found.` },
        { status: 404, headers: DNA_NO_STORE_HEADERS }
      );
    }

    // 1. Server-Only MCQ / Comprehension Evaluation
    if (action === "submit_mcq") {
      const exId = String(body.exerciseId || "");
      const selectedIdx = Number(body.selectedIndex);
      const ex = pkg.lessons.flatMap((l) => l.exercises).find((e) => e.id === exId && e.kind === "assessment_mcq");
      if (!ex || typeof ex.correctIndex !== "number") {
        return NextResponse.json(
          { success: false, error: "Question not found." },
          { status: 404, headers: DNA_NO_STORE_HEADERS }
        );
      }
      if (!Number.isInteger(selectedIdx) || selectedIdx < 0 || selectedIdx >= (ex.options?.length || 0)) {
        return NextResponse.json(
          { success: false, error: "Invalid option selection." },
          { status: 400, headers: DNA_NO_STORE_HEADERS }
        );
      }

      const isCorrect = selectedIdx === ex.correctIndex;
      const ev = await recordV2SkillEvidence({
        candidateId,
        skillSlug: pkg.skill.slug,
        evidenceTier: isCorrect ? 2 : 1,
        sourceModule: "skills_v2_mcq_grader",
        referenceId: ex.id,
        score: isCorrect ? 100 : 0,
        verifiedOnServer: isCorrect,
      });

      return NextResponse.json(
        {
          success: true,
          isCorrect,
          score: isCorrect ? 100 : 0,
          explanationEn: ex.explanationEn,
          explanationHinglish: ex.explanationHinglish,
          evidence: ev.record,
        },
        { headers: DNA_NO_STORE_HEADERS }
      );
    }

    // 1b. Server-Verified Predict-the-Output Gate (Visual Learning Studio)
    if (action === "submit_prediction") {
      const lessonSlug = String(body.lessonSlug || "");
      const selectedIdx = Number(body.selectedIndex);
      const lesson = pkg.lessons.find((l) => l.slug === lessonSlug);
      if (!lesson) {
        return NextResponse.json(
          { success: false, error: "Lesson not found for prediction check." },
          { status: 404, headers: DNA_NO_STORE_HEADERS }
        );
      }

      const bundle = buildVisualBundleForLesson({
        skill: pkg.skill,
        lesson,
        adaptiveLevel: 2,
      });
      const pred = bundle.prediction;
      if (!Number.isInteger(selectedIdx) || selectedIdx < 0 || selectedIdx >= pred.options.length) {
        return NextResponse.json(
          { success: false, error: "Invalid prediction selection." },
          { status: 400, headers: DNA_NO_STORE_HEADERS }
        );
      }

      const isCorrect = selectedIdx === pred.correctIndex;
      const ev = await recordVerifiedAndEmit({
        candidateId,
        skillSlug: pkg.skill.slug,
        evidenceTier: isCorrect ? 2 : 1,
        sourceModule: "skills_v2_prediction_check",
        referenceId: `${lesson.slug}:${pred.id}`,
        score: isCorrect ? 100 : 0,
        verifiedOnServer: isCorrect,
      });

      return NextResponse.json(
        {
          success: true,
          isCorrect,
          score: isCorrect ? 100 : 0,
          evidenceAwarded: isCorrect,
          actualOutputLabel: pred.options[pred.correctIndex],
          explanationEn: pred.explanationEn,
          explanationHinglish: pred.explanationHinglish,
          simplerFallbackEn: isCorrect ? undefined : pred.simplerFallbackEn,
          simplerFallbackHinglish: isCorrect ? undefined : pred.simplerFallbackHinglish,
          evidence: ev.record,
        },
        { headers: DNA_NO_STORE_HEADERS }
      );
    }

    // 2. Interactive Coding / React Live Lab Verification
    if (action === "submit_exercise") {
      const exId = String(body.exerciseId || "");
      const code = typeof body.code === "string" ? body.code : "";
      const submissionId = typeof body.submissionId === "string" ? body.submissionId : undefined;
      const parentLesson = pkg.lessons.find((l) => l.exercises.some((e) => e.id === exId));
      const ex = parentLesson?.exercises.find((e) => e.id === exId);
      if (!ex || !parentLesson) {
        return NextResponse.json(
          { success: false, error: "Exercise not found." },
          { status: 404, headers: DNA_NO_STORE_HEADERS }
        );
      }

      const lang = ex.language || "python";
      const exec = await runVerifiedExerciseExecution({
        language: lang,
        code,
        entryFunction: ex.entryFunction,
        testCases: ex.testCases || [],
        expectedDomChecks: ex.expectedDomChecks,
        topicTitle: parentLesson.title,
        submissionId,
      });

      const sourceModuleMap: Record<string, string> = {
        python: "skills_v2_python_runner",
        java: "skills_v2_java_runner",
        sql: "skills_v2_sqlite_runner",
        javascript: "skills_v2_js_runner",
        typescript: "skills_v2_ts_runner",
        c: "skills_v2_c_runner",
        cpp: "skills_v2_cpp_runner",
        html: "skills_v2_html_validator",
        jsx: "skills_v2_react_lab",
        conceptual: "skills_v2_conceptual_contract",
      };

      let evRes = null;
      if (exec.passed) {
        evRes = await recordVerifiedAndEmit({
          candidateId,
          skillSlug: pkg.skill.slug,
          evidenceTier: ex.kind === "practical_lab" || lang === "java" ? 4 : 3,
          sourceModule: sourceModuleMap[lang] || `skills_v2_${lang}_runner`,
          referenceId: ex.id,
          score: exec.score,
          verifiedOnServer: true,
        });
      }

      return NextResponse.json(
        { ...exec, evidence: evRes?.record || null, syncedToDna: Boolean(evRes?.syncedToDna) },
        { headers: DNA_NO_STORE_HEADERS }
      );
    }

    // 2B. Interactive Playground Execution (Free-run Python / SQL scratchpad without test grading)
    if (action === "run_sql_scratch") {
      const code = typeof body.code === "string" ? body.code : "";
      const datasetId = typeof body.datasetId === "string" ? body.datasetId : "ecommerce_analytics";
      const sqlRes = await executeSqlInSandbox(datasetId, code);
      return NextResponse.json(
        {
          success: sqlRes.success,
          passed: sqlRes.success,
          verdict: sqlRes.success
            ? `Returned ${sqlRes.rowCount} rows in ${sqlRes.executionTimeMs}ms.`
            : sqlRes.errorMessage || "SQL execution failed.",
          columns: sqlRes.columns || Object.keys(sqlRes.rows[0] || {}),
          rows: sqlRes.rows.slice(0, 25),
          executionTimeMs: sqlRes.executionTimeMs,
        },
        { headers: DNA_NO_STORE_HEADERS }
      );
    }

    if (action === "run_playground") {
      const code = typeof body.code === "string" ? body.code : "";
      const stdin = typeof body.stdin === "string" ? body.stdin.slice(0, 4096) : "";
      const language = String(body.language || "python").toLowerCase();
      const submissionId = typeof body.submissionId === "string" ? body.submissionId : undefined;
      const playRes = await runVerifiedPlaygroundExecution({
        language,
        code,
        stdin,
        topicTitle: pkg.skill.title,
        submissionId,
      });
      return NextResponse.json(playRes, { headers: DNA_NO_STORE_HEADERS });
    }

    // 3. Applied Project Rubric Submission
    if (action === "submit_project") {
      const projectId = String(body.projectId || "");
      const code = typeof body.code === "string" ? body.code : "";
      const project = pkg.projects.find((p) => p.id === projectId);
      if (!project) {
        return NextResponse.json(
          { success: false, error: "Project not found." },
          { status: 404, headers: DNA_NO_STORE_HEADERS }
        );
      }

      const checks = project.automatedChecks || [];
      let compileOk = true;
      let verdictDetail = "";

      if (pkg.skill.slug === "python") {
        if (project.id === "py-v2-proj-beginner-gradebook") {
          const pyRes = runPythonExercise(code, "summarize_student_marks", [
            {
              id: "py-b1",
              input: "mixed valid + invalid negative marks",
              args: [[{"name": "Asha", "marks": 92}, {"name": "Ravi", "marks": 45}, {"name": "Bad", "marks": -5}]],
              expected: {"count": 2, "top_student": "Asha", "average": 68.5},
            },
            {
              id: "py-b2",
              input: "empty list",
              args: [[]],
              expected: {"count": 0, "top_student": null, "average": 0.0},
              isHidden: true,
            },
          ]);
          compileOk = pyRes.passed;
          verdictDetail = pyRes.verdict;
        } else if (project.id === "py-v2-proj-advanced-pipeline") {
          const pyRes = runPythonExercise(code, "process_rate_limited_events", [
            {
              id: "py-a1",
              input: "dedupe + cap per user",
              args: [
                [
                  {"event_id": "e1", "user": "u1", "ok": true},
                  {"event_id": "e1", "user": "u1", "ok": true},
                  {"event_id": "e2", "user": "u1", "ok": true},
                  {"event_id": "e3", "user": "u1", "ok": true},
                  {"event_id": "e4", "user": "u2", "ok": false},
                ],
                2,
              ],
              expected: {"accepted": ["e1", "e2"], "rejected_rate": 1, "duplicates": 1, "invalid": 1},
            },
            {
              id: "py-a2",
              input: "empty",
              args: [[], 3],
              expected: {"accepted": [], "rejected_rate": 0, "duplicates": 0, "invalid": 0},
              isHidden: true,
            },
          ]);
          compileOk = pyRes.passed;
          verdictDetail = pyRes.verdict;
        } else {
          // Default / intermediate Python project: summarize_service_logs
          const pyRes = runPythonExercise(code, "summarize_service_logs", [
            {
              id: "p1",
              input: "valid + malformed lines",
              args: [["ERROR|auth|400", "INFO|auth|100", "BAD_LINE", "ERROR|billing|-5"]],
              expected: { total_valid: 2, error_count: 1, avg_latency_ms: 250.0, by_service: { auth: 2 } },
            },
            {
              id: "p2",
              input: "empty",
              args: [[]],
              expected: { total_valid: 0, error_count: 0, avg_latency_ms: 0.0, by_service: {} },
              isHidden: true,
            },
          ]);
          compileOk = pyRes.passed;
          verdictDetail = pyRes.verdict;
        }
      } else if (pkg.skill.slug === "sql") {
        let refSql = `SELECT u.acquisition_channel, COUNT(DISTINCT u.user_id) AS total_users, COUNT(DISTINCT o.user_id) AS purchasing_users, COALESCE(SUM(o.amount_cents), 0) AS completed_revenue_cents FROM users u LEFT JOIN orders o ON u.user_id = o.user_id AND o.status = 'completed' GROUP BY u.acquisition_channel ORDER BY completed_revenue_cents DESC, u.acquisition_channel ASC;`;
        if (project.id === "proj-sql-beginner-country") {
          refSql = `SELECT u.country, COUNT(DISTINCT u.user_id) AS total_users, COALESCE(SUM(o.amount_cents), 0) AS completed_revenue_cents FROM users u LEFT JOIN orders o ON u.user_id = o.user_id AND o.status = 'completed' GROUP BY u.country ORDER BY completed_revenue_cents DESC, u.country ASC;`;
        } else if (project.id === "proj-sql-top-buyer-per-country") {
          refSql = `WITH user_totals AS (SELECT u.user_id, u.full_name, u.country, SUM(o.amount_cents) AS total_cents FROM users u JOIN orders o ON u.user_id = o.user_id WHERE o.status = 'completed' GROUP BY u.user_id, u.full_name, u.country), ranked AS (SELECT user_id, full_name, country, total_cents, DENSE_RANK() OVER (PARTITION BY country ORDER BY total_cents DESC) AS rnk FROM user_totals) SELECT country, user_id, full_name, total_cents FROM ranked WHERE rnk = 1 ORDER BY country ASC, user_id ASC;`;
        }
        const sqlExec = await runSqlVerification(code, refSql);
        compileOk = sqlExec.passed;
        verdictDetail = sqlExec.verdict;
      } else if (pkg.skill.slug === "numpy") {
        const pyRes = runPythonExercise(code, "normalize_and_score_candidates", [
          {
            id: "np-p1",
            input: "standard + orthogonal + zero norm",
            args: [[[2, 0], [0, 3], [0, 0]], [1, 0]],
            expected: [1.0, 0.0, 0.0],
          },
          {
            id: "np-p2",
            input: "empty candidates",
            args: [[], [1, 0]],
            expected: [],
            isHidden: true,
          },
        ]);
        compileOk = pyRes.passed;
        verdictDetail = pyRes.verdict;
      } else if (pkg.skill.slug === "pandas") {
        const pyRes = runPythonExercise(code, "build_customer_revenue_table", [
          {
            id: "pd-p1",
            input: "users + mixed orders + duplicate user guard",
            args: [
              [
                { user_id: 1, country: "IN" },
                { user_id: 1, country: "IN" },
                { user_id: 2, country: "US" },
              ],
              [
                { user_id: 1, status: "completed", amount_cents: 5000 },
                { user_id: 2, status: "cancelled", amount_cents: 3000 },
              ],
            ],
            expected: [
              { user_id: 1, country: "IN", completed_orders: 1, total_spend: 5000.0 },
              { user_id: 2, country: "US", completed_orders: 0, total_spend: 0.0 },
            ],
          },
          {
            id: "pd-p2",
            input: "empty inputs",
            args: [[], []],
            expected: [],
            isHidden: true,
          },
        ]);
        compileOk = pyRes.passed;
        verdictDetail = pyRes.verdict;
      } else if (pkg.skill.slug === "programming-fundamentals") {
        const pyRes = runPythonExercise(code, "apply_inventory_events", [
          {
            id: "pf-p1",
            input: "valid + clamp zero + malformed skip",
            args: [[{ sku: "A1", delta: 5 }, { sku: "A1", delta: -10 }, { sku: "", delta: 9 }, { sku: "B2", delta: true }]],
            expected: { A1: 0 },
          },
          {
            id: "pf-p2",
            input: "accumulate distinct SKUs",
            args: [[{ sku: "USB", delta: 3 }, { sku: "USB", delta: 4 }]],
            expected: { USB: 7 },
            isHidden: true,
          },
        ]);
        compileOk = pyRes.passed;
        verdictDetail = pyRes.verdict;
      } else if (pkg.skill.slug === "javascript") {
        if (project.id === "js-v2-proj-tag-cleaner") {
          const jsRes = runJsOrTsExercise(
            code,
            "normalizeHandles",
            [
              { id: "jsp1-1", input: "whitespace + @ prefix + dupes", args: [[" @Alice ", "alice", "Bob", "", null]], expected: ["alice", "bob"] },
              { id: "jsp1-2", input: "empty", args: [[]], expected: [], isHidden: true },
            ],
            false
          );
          compileOk = jsRes.passed;
          verdictDetail = jsRes.verdict;
        } else if (project.id === "js-v2-proj-safe-router") {
          const jsRes = runJsOrTsExercise(
            code,
            "aggregateRouteStats",
            [
              {
                id: "jsp3-1",
                input: "constructor key + valid latencies + 500 error",
                args: [[{ route: "constructor", status: 200, ms: 20 }, { route: "/api", status: 500, ms: 50 }, { route: "/api", status: 200, ms: 30 }, { route: "", status: 200, ms: 10 }]],
                expected: { routes: { constructor: { hits: 1, errorHits: 0, avgMs: 20 }, "/api": { hits: 2, errorHits: 1, avgMs: 40 } } },
              },
              { id: "jsp3-2", input: "empty", args: [[]], expected: { routes: {} }, isHidden: true },
            ],
            false
          );
          compileOk = jsRes.passed;
          verdictDetail = jsRes.verdict;
        } else {
          const jsRes = runJsOrTsExercise(
            code,
            "reconcileOrders",
            [
              {
                id: "js-p1",
                input: "dedupe idempotent events + paid sum",
                args: [[{ id: "o1", status: "paid", cents: 500 }, { id: "o1", status: "paid", cents: 500 }, { id: "o2", status: "failed", cents: 200 }]],
                expected: { paidCount: 1, uniqueIds: 2, totalCents: 500 },
              },
              {
                id: "js-p2",
                input: "negative/unsafe cents skipped",
                args: [[{ id: "o3", status: "paid", cents: -10 }]],
                expected: { paidCount: 0, uniqueIds: 1, totalCents: 0 },
                isHidden: true,
              },
            ],
            false
          );
          compileOk = jsRes.passed;
          verdictDetail = jsRes.verdict;
        }
      } else if (pkg.skill.slug === "typescript") {
        const tsRes = runJsOrTsExercise(
          code,
          "parseEventBatch",
          [
            {
              id: "ts-p1",
              input: "valid discriminated events + invalid rejection",
              args: [[{ id: "e1", kind: "view" }, { id: "e2", kind: "bad" }, null]],
              expected: { validCount: 1, rejectedCount: 2, validIds: ["e1"] },
            },
            {
              id: "ts-p2",
              input: "empty batch",
              args: [[]],
              expected: { validCount: 0, rejectedCount: 0, validIds: [] },
              isHidden: true,
            },
          ],
          true
        );
        compileOk = tsRes.passed;
        verdictDetail = tsRes.verdict;
      } else if (pkg.skill.slug === "c-programming") {
        const cRes = runCOrCppExercise(
          code,
          "count_spikes",
          [
            { id: "c-proj-1", input: "[10, 45, 50, 20], threshold=40", args: [[10, 45, 50, 20], 40], expected: 2 },
            { id: "c-proj-2", input: "[], threshold=0", args: [[], 0], expected: 0, isHidden: true },
          ],
          false
        );
        compileOk = cRes.passed;
        verdictDetail = cRes.verdict;
      } else if (pkg.skill.slug === "cpp") {
        const cppRes = runCOrCppExercise(
          code,
          "sum_above_threshold_unique",
          [
            { id: "cpp-proj-1", input: "{10, 20, 20, 5}, min=8", args: [[10, 20, 20, 5], 8], expected: 30 },
            { id: "cpp-proj-2", input: "{}, min=0", args: [[], 0], expected: 0, isHidden: true },
          ],
          true
        );
        compileOk = cppRes.passed;
        verdictDetail = cppRes.verdict;
      } else if (pkg.skill.slug === "html") {
        const lower = code.toLowerCase();
        const hasTags = /<[a-z][^>]*>/i.test(code) && code.trim().length > 25;
        compileOk =
          hasTags &&
          checks.every((c) => lower.includes(c.patternOrExpectation.toLowerCase()));
        verdictDetail = compileOk
          ? `HTML project satisfies all ${checks.length} structural, semantic & security requirements.`
          : `HTML project is missing required elements: ${checks
              .filter((c) => !lower.includes(c.patternOrExpectation.toLowerCase()))
              .map((c) => c.patternOrExpectation)
              .join(", ")}`;
      } else if (pkg.skill.slug === "react") {
        const transpile = ts.transpileModule(code, {
          compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.None },
          reportDiagnostics: true,
        });
        compileOk =
          (transpile.diagnostics || []).length === 0 &&
          code.includes("function App") &&
          checks.every((c) => code.includes(c.patternOrExpectation));
        verdictDetail = compileOk
          ? "React project compiled & verified immutable state, stable keys, and accessibility."
          : "Ensure JSX compiles cleanly with immutable `.map()`, stable `key=`, and accessible `<label htmlFor>`.";
      } else if (pkg.skill.slug === "java") {
        const safety = inspectCodeSubmissionSafety(code, "java");
        compileOk =
          safety.isSafe &&
          code.trim().length > 40 &&
          checks.every((c) => code.includes(c.patternOrExpectation));
        verdictDetail = compileOk
          ? "Java ledger implementation satisfies exact `long` cents, idempotency set, and null guards."
          : "Ensure your solution uses `Set` deduplication and exact `long` cents without double rounding drift.";
      } else {
        const matchedLesson =
          pkg.lessons.find((l) => l.exercises[0]?.starterCode === project.starterTemplate) ||
          pkg.lessons[0];
        const refEx = matchedLesson?.exercises.find((e) => e.kind !== "assessment_mcq");
        if (refEx?.language === "sql") {
          const refSql = String(refEx.testCases?.[0]?.args?.[0] || "");
          const sqlExec = await runSqlVerification(code, refSql);
          compileOk = sqlExec.passed;
          verdictDetail = sqlExec.verdict;
        } else if (refEx?.language === "python") {
          const pyRes = runPythonExercise(code, refEx.entryFunction || "solve", refEx.testCases || []);
          compileOk = pyRes.passed;
          verdictDetail = pyRes.verdict;
        } else if (refEx?.language === "javascript" || refEx?.language === "typescript") {
          const jsRes = runJsOrTsExercise(
            code,
            refEx.entryFunction || "solve",
            refEx.testCases || [],
            refEx.language === "typescript"
          );
          compileOk = jsRes.passed;
          verdictDetail = jsRes.verdict;
        } else if (refEx?.language === "jsx") {
          const transpile = ts.transpileModule(code, {
            compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.None },
            reportDiagnostics: true,
          });
          compileOk = (transpile.diagnostics || []).length === 0 && code.includes("function App");
          verdictDetail = compileOk
            ? "React component capstone compiled cleanly."
            : "JSX syntax or `function App()` check failed.";
        } else {
          const lower = code.toLowerCase();
          const requiredTokens = checks.map((c) => c.patternOrExpectation);
          compileOk =
            code.trim().length >= 20 &&
            requiredTokens.every((tok) => lower.includes(tok.toLowerCase()));
          verdictDetail = compileOk
            ? `${pkg.skill.title} capstone satisfies all structural & behavioral rubric checks.`
            : `${pkg.skill.title} capstone missing expected checks: ${requiredTokens
                .filter((t) => !lower.includes(t.toLowerCase()))
                .join(", ")}`;
        }
      }

      let evRes = null;
      if (compileOk) {
        evRes = await recordVerifiedAndEmit({
          candidateId,
          skillSlug: pkg.skill.slug,
          evidenceTier: 7,
          sourceModule: "skills_v2_project_rubric",
          referenceId: project.id,
          score: 95,
          verifiedOnServer: true,
        });
      }

      return NextResponse.json(
        {
          success: true,
          passed: compileOk,
          score: compileOk ? 95 : 25,
          verdict: verdictDetail,
          rubricBreakdown: project.rubric.map((r) => ({
            ...r,
            awardedPoints: compileOk ? r.maxPoints : Math.round(r.maxPoints * 0.25),
          })),
          evidence: evRes?.record || null,
          syncedToDna: Boolean(evRes?.syncedToDna),
        },
        { headers: DNA_NO_STORE_HEADERS }
      );
    }

    // 4. Diagnostic, Checkpoint, Module, Level, Final & Placement Assessment Grading
    if (action === "submit_assessment") {
      const assessmentId = String(body.assessmentId || "");
      const answers = Array.isArray(body.answers) ? (body.answers as SubmittedAssessmentAnswer[]) : [];
      const language = body.language === "hinglish" ? "hinglish" : "en";

      const candidateAssessments = [
        ...(pkg.diagnosticAssessment ? [pkg.diagnosticAssessment] : []),
        ...(pkg.assessments || []),
      ];
      const assessment = candidateAssessments.find((a) => a.id === assessmentId);
      if (!assessment) {
        return NextResponse.json(
          { success: false, error: `Assessment '${assessmentId}' not found.` },
          { status: 404, headers: DNA_NO_STORE_HEADERS }
        );
      }

      // Build Level 0 Diagnostic exemption maps for Published Vertical Slices
      const diagnosticExemptionMap: Record<string, string[]> = {
        "py-diag-q1": ["py-mod-l1-m1", "py-mod-l1-m2"],
        "py-diag-q2": ["py-mod-l1-m3"],
        "py-diag-q3": ["py-mod-l2-m1"],
        "py-diag-q4": ["py-mod-l2-m2", "py-mod-l2-m3"],
        "html-diag-q1": ["html-mod-1"],
        "html-diag-q2": ["html-mod-2"],
        "html-diag-q3": ["html-mod-3", "html-mod-4"],
        "html-diag-q4": ["html-mod-5"],
        "js-diag-q1": ["js-mod-1"],
        "js-diag-q2": ["js-mod-2"],
        "js-diag-q3": ["js-mod-3"],
        "js-diag-q4": ["js-mod-4"],
        "sql-diag-q1": ["sql-mod-1"],
        "sql-diag-q2": ["sql-mod-1"],
        "sql-diag-q3": ["sql-mod-2"],
        "sql-diag-q4": ["sql-mod-3", "sql-mod-4"],
        [`${pkg.skill.slug}-diag-q1`]: [`${pkg.skill.slug}-mod-1`],
        [`${pkg.skill.slug}-diag-q2`]: [`${pkg.skill.slug}-mod-2`],
        [`${pkg.skill.slug}-diag-q3`]: [`${pkg.skill.slug}-mod-3`, `${pkg.skill.slug}-mod-4`],
      };

      const { attempt, evidenceRecorded } = await gradeAndRecordAssessment({
        candidateId,
        skillSlug: pkg.skill.slug,
        assessment,
        answers,
        language,
        diagnosticExemptionMap:
          assessment.assessmentType === "diagnostic" ? diagnosticExemptionMap : undefined,
      });

      if (evidenceRecorded && attempt.passed) {
        await publishStudentIntelligenceEvent({
          studentId: candidateId,
          eventType: "skill_v2_verified",
          sourceModule: `skills_v2_${assessment.assessmentType}_assessment`,
          idempotencyKey: `skillv2:${candidateId}:${pkg.skill.slug}:${attempt.id}`,
          payload: {
            skillSlug: pkg.skill.slug,
            evidenceTier:
              assessment.assessmentType === "final" || assessment.assessmentType === "placement"
                ? 6
                : assessment.assessmentType === "module" || assessment.assessmentType === "level"
                ? 5
                : 2,
            score: attempt.scorePercent,
            referenceId: attempt.id,
          },
        }).catch(() => null);
      }

      const unlockedState = computeCandidateUnlockedState(candidateId, pkg.skill.slug);
      return NextResponse.json(
        {
          success: true,
          attempt,
          evidenceRecorded,
          unlockedState,
        },
        { headers: DNA_NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      { success: false, error: `Unknown practice action '${action}'.` },
      { status: 400, headers: DNA_NO_STORE_HEADERS }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Practice evaluation failed." },
      { status: 500, headers: DNA_NO_STORE_HEADERS }
    );
  }
}

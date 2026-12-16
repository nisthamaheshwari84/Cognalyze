/**
 * lib/skills/v2/code-diagnostics.ts
 *
 * Intelligent 12-Category Error Detection & Inline Diagnostic Engine:
 * - Extracts genuine compiler/runtime (file, line, column) coordinates across Python, JS, TS, JSX, C, C++, Java, Go, Rust, SQL.
 * - Adjusts wrapper header line offsets (e.g. C/C++) so line numbers map cleanly to the student's editor lines.
 * - Never invents line or column numbers when runtime location is unavailable.
 * - Never exposes hidden test inputs or hidden expected answers when diagnosing logical failures.
 * - Generates beginner-friendly 7-part structured explanation + inline markers + Progressive Hints 1-3.
 */

import {
  DiagnosticErrorCategory,
  InlineCodeMarker,
  StructuredDiagnosticExplanation,
} from "./question-bank-types";

export interface DiagnosticInput {
  language: string;
  sourceCode: string;
  executionStatus?: string;
  stderr?: string;
  verdict?: string;
  topicTitle: string;
  subtopic?: string;
  /** Number of prepended wrapper header lines before student code (e.g. C=2, C++=3) */
  wrapperLineOffset?: number;
  results?: Array<{
    id: string;
    passed: boolean;
    expected?: unknown;
    actual?: unknown;
    error?: string;
    isHidden?: boolean;
  }>;
  entryFunction?: string;
  hints?: string[];
}

interface ParsedLocation {
  file: string;
  line?: number;
  column?: number;
  precision: "exact_line_col" | "exact_line" | "function_region" | "unavailable";
  note?: string;
}

function defaultFileForLang(lang: string): string {
  const k = lang.toLowerCase();
  if (k === "python") return "main.py";
  if (k === "javascript") return "main.js";
  if (k === "typescript") return "main.ts";
  if (k === "jsx") return "App.jsx";
  if (k === "c" || k === "c-programming") return "main.c";
  if (k === "cpp") return "main.cpp";
  if (k === "java") return "Main.java";
  if (k === "go") return "main.go";
  if (k === "rust") return "main.rs";
  if (k === "sql") return "query.sql";
  if (k === "html") return "index.html";
  if (k === "css") return "styles.css";
  return `solution.${k}`;
}

function clampUserLine(rawLine: number, sourceCode: string, offset = 0): number | undefined {
  if (!Number.isFinite(rawLine) || rawLine <= 0) return undefined;
  const maxLines = Math.max(1, sourceCode.split("\n").length);
  const adjusted = rawLine - offset;
  if (adjusted < 1) return 1;
  return Math.min(maxLines, adjusted);
}

/**
 * Extracts reliable line & column coordinates directly from compiler/interpreter output.
 * Never invents coordinates if absent; falls back explicitly to function region or unavailable.
 */
export function parseCompilerLocation(params: {
  language: string;
  stderr: string;
  sourceCode: string;
  wrapperLineOffset?: number;
  entryFunction?: string;
}): ParsedLocation {
  const { language, stderr, sourceCode, wrapperLineOffset = 0, entryFunction } = params;
  const file = defaultFileForLang(language);
  const text = stderr || "";
  const lang = language.toLowerCase();

  // 1. C / C++ / Go / TS formatted `file:line:col:`
  const fileLineCol = text.match(/(?:main\.(?:c|cpp)|prog\.go|solution\.\w+|App\.tsx?|[\w-]+\.\w+):(\d+):(\d+)/);
  if (fileLineCol) {
    const line = clampUserLine(Number(fileLineCol[1]), sourceCode, wrapperLineOffset);
    const col = Number(fileLineCol[2]);
    if (line) {
      return { file, line, column: col > 0 ? col : undefined, precision: col > 0 ? "exact_line_col" : "exact_line" };
    }
  }

  // 2. Python traceback: `File "...", line N` (+ optional caret column on preceding/following lines)
  if (lang === "python") {
    const pyMatches = Array.from(text.matchAll(/File\s+"[^"]+",\s+line\s+(\d+)/g));
    const last = pyMatches[pyMatches.length - 1];
    if (last) {
      const line = clampUserLine(Number(last[1]), sourceCode, 0);
      const caretLine = text.split("\n").find((l) => /^\s*\^+\s*$/.test(l));
      const column = caretLine ? caretLine.indexOf("^") + 1 : undefined;
      if (line) {
        return {
          file,
          line,
          column,
          precision: column ? "exact_line_col" : "exact_line",
        };
      }
    }
  }

  // 3. JavaScript / Node stack trace: `:line:col` or `at ... (file:line:col)`
  if (lang === "javascript" || lang === "typescript" || lang === "jsx") {
    const tsCol = text.match(/\((\d+),(\d+)\)/) || text.match(/line\s+(\d+),?\s*col(?:umn)?\s+(\d+)/i);
    if (tsCol) {
      const line = clampUserLine(Number(tsCol[1]), sourceCode, 0);
      const col = Number(tsCol[2]);
      if (line) return { file, line, column: col, precision: "exact_line_col" };
    }
    const jsStack = text.match(/(?:main\.(?:js|ts|cjs|mjs)|anonymous|<anonymous>):(\d+):(\d+)/);
    if (jsStack) {
      const line = clampUserLine(Number(jsStack[1]), sourceCode, 0);
      const col = Number(jsStack[2]);
      if (line) return { file, line, column: col, precision: "exact_line_col" };
    }
  }

  // 4. Java / Rust / Generic `line N`
  const rustArrow = text.match(/-->\s+[\w./-]+:(\d+):(\d+)/);
  if (rustArrow) {
    const line = clampUserLine(Number(rustArrow[1]), sourceCode, wrapperLineOffset);
    const col = Number(rustArrow[2]);
    if (line) return { file, line, column: col, precision: "exact_line_col" };
  }

  const javaMatch = text.match(/Main\.java:(\d+):/);
  if (javaMatch) {
    const line = clampUserLine(Number(javaMatch[1]), sourceCode, 0);
    if (line) return { file, line, precision: "exact_line" };
  }

  const genericLine = text.match(/\bline\s+(\d+)\b/i);
  if (genericLine) {
    const line = clampUserLine(Number(genericLine[1]), sourceCode, wrapperLineOffset);
    if (line) return { file, line, precision: "exact_line" };
  }

  // 5. Fallback cleanly to function region if entryFunction exists in user code (never invent a fake exact error line)
  if (entryFunction) {
    const lines = sourceCode.split("\n");
    const fnIdx = lines.findIndex((l) => l.includes(entryFunction));
    if (fnIdx >= 0) {
      return {
        file,
        line: fnIdx + 1,
        precision: "function_region",
        note: `Runtime did not emit an exact failing column; highlighting definition region of '${entryFunction}' cleanly.`,
      };
    }
  }

  return {
    file,
    precision: "unavailable",
    note: "Compiler/runtime did not report an exact source line or column.",
  };
}

export function classifyErrorCategory(input: DiagnosticInput): DiagnosticErrorCategory {
  const status = (input.executionStatus || "").toLowerCase();
  const msg = `${input.stderr || ""} ${input.verdict || ""}`.toLowerCase();

  if (status === "security_blocked" || /security policy|forbidden|prohibited|sandbox escape/.test(msg)) {
    return "security_violation";
  }
  if (status === "timeout" || /timed out|time limit exceeded|etimedout/.test(msg)) {
    return "timeout";
  }
  if (status === "memory_limit" || /memoryerror|out of memory|memory limit/.test(msg)) {
    return "memory_limit";
  }
  if (status === "syntax_error" || /syntaxerror|indentationerror|taberror|unexpected token/.test(msg)) {
    return "syntax_error";
  }
  if (/typeerror|incompatible types|cannot read properties|is not a function|argument of type/.test(msg)) {
    return "type_error";
  }
  if (
    status === "runtime_error" ||
    /traceback \(most recent call last\)|zerodivisionerror|indexerror|keyerror|nameerror|valueerror|recursionerror|referenceerror|rangeerror|nullpointerexception/.test(msg)
  ) {
    return "runtime_error";
  }
  if (
    status === "compilation_error" ||
    /compilation|\berror:\s|ts\d{4}|cannot find symbol|undeclared/.test(msg)
  ) {
    return "compilation_error";
  }

  const failedTests = (input.results || []).filter((r) => !r.passed);
  if (failedTests.length > 0) {
    const publicFails = failedTests.filter((r) => !r.isHidden);
    const hiddenFails = failedTests.filter((r) => r.isHidden);

    if (publicFails.length === 0 && hiddenFails.length > 0) {
      return "hidden_test_failure";
    }
    const mentionsBoundary = failedTests.some((r) =>
      /empty|null|zero|boundary|edge|negative|dup|large/i.test(`${r.id} ${r.error || ""}`)
    );
    if (mentionsBoundary) return "boundary_failure";

    const hasTypeMismatch = failedTests.some(
      (r) => r.expected !== undefined && r.actual !== undefined && typeof r.expected !== typeof r.actual
    );
    if (hasTypeMismatch) return "type_error";

    // Distinguish wrong output vs explicit logical inconsistency
    return failedTests.some((r) => r.actual !== undefined) ? "logical_error" : "incorrect_output";
  }

  if (/invalid input|malformed|parse error|syntax/.test(msg)) return "invalid_input";
  return "incorrect_output";
}

function buildHumanCauseDetail(
  category: DiagnosticErrorCategory,
  rawMsg: string,
  lang: string
): { whatWentWrong: string; whyItHappened: string; inspectNext: string } {
  switch (category) {
    case "syntax_error":
      return {
        whatWentWrong: `Syntax Error in ${lang} code before execution could start.`,
        whyItHappened:
          rawMsg || "The parser encountered unexpected punctuation, missing colon/parenthesis, or broken indentation.",
        inspectNext: "Inspect the highlighted line and the line immediately above it for unclosed brackets, colons, or indentation.",
      };
    case "compilation_error":
      return {
        whatWentWrong: `Compilation failed — the ${lang} compiler rejected the code.`,
        whyItHappened: rawMsg || "Type mismatch, missing declaration/import, or signature mismatch prevented building the binary.",
        inspectNext: "Verify function signatures, return types, semicolons, and declared identifiers on the marked line.",
      };
    case "type_error":
      return {
        whatWentWrong: "Type mismatch or invalid operation applied to an incompatible value type.",
        whyItHappened: rawMsg || "An operation expected a different data type (e.g., adding number + string, indexing null/None, or boolean treated as int).",
        inspectNext: "Check variable types right before the failing expression and verify edge values like None/null/bool.",
      };
    case "runtime_error":
      return {
        whatWentWrong: "Code started running cleanly, then threw a runtime exception.",
        whyItHappened: rawMsg || "Common causes include out-of-bounds array indexing, missing dictionary key, division by zero, or missing function name.",
        inspectNext: "Add explicit guards for empty/missing inputs before indexing or dereferencing.",
      };
    case "timeout":
      return {
        whatWentWrong: "Execution exceeded the allowed CPU time limit (Time Limit Exceeded).",
        whyItHappened: "Typically caused by an infinite while loop or an O(n^2)/exponential loop on larger inputs.",
        inspectNext: "Check loop termination conditions and whether pointers/indices always move toward the base case.",
      };
    case "memory_limit":
      return {
        whatWentWrong: "Program exceeded isolated sandbox memory budget.",
        whyItHappened: "Infinite recursion or unbounded list/string allocations consumed all available memory.",
        inspectNext: "Ensure recursive calls hit a base case and avoid copying huge structures inside loops.",
      };
    case "hidden_test_failure":
      return {
        whatWentWrong: "Sample public checks passed, but hidden edge-case checks failed.",
        whyItHappened:
          "The current logic handles straightforward sample inputs cleanly, yet breaks on hidden conditions (such as empty arrays, duplicates, negative/zero values, or non-mutating input contracts).",
        inspectNext: "Re-test locally using empty inputs, duplicate values, single-element arrays, and verify you do not mutate inputs in place.",
      };
    case "boundary_failure":
      return {
        whatWentWrong: "Boundary or edge-case test failed.",
        whyItHappened: "Your implementation fails at edge boundaries (empty collection, single item, 0/negative values, or strict upper/lower limits).",
        inspectNext: "Inspect loop bounds (e.g. `<` vs `<=`) and initial checks for empty/null inputs.",
      };
    case "logical_error":
    case "incorrect_output":
      return {
        whatWentWrong: "Code compiled and ran without crashing, but the actual output differs from the expected output.",
        whyItHappened:
          "Because the runtime succeeded without throwing an error, this points to a logical flaw in conditions, order of operations, or return values.",
        inspectNext: "Walk step-by-step through the first failing public test case in the Visual Step Debugger.",
      };
    case "invalid_input":
      return {
        whatWentWrong: "Invalid input handling detected.",
        whyItHappened: rawMsg || "Input parsing or validation did not accept standard/malformed input formats safely.",
        inspectNext: "Validate empty strings, unexpected types, or missing fields before running core logic.",
      };
    case "security_violation":
      return {
        whatWentWrong: "Blocked by sandbox security policy.",
        whyItHappened: rawMsg || "Restricted system, filesystem, network, or subprocess APIs are disabled inside the isolated runner.",
        inspectNext: "Use standard pure computation and language data structures without OS/network calls.",
      };
  }
}

export function analyzeExecutionDiagnostic(input: DiagnosticInput): StructuredDiagnosticExplanation {
  const category = classifyErrorCategory(input);
  const rawErr = (input.stderr || input.verdict || "").trim();
  const loc = parseCompilerLocation({
    language: input.language,
    stderr: rawErr,
    sourceCode: input.sourceCode,
    wrapperLineOffset: input.wrapperLineOffset || 0,
    entryFunction: input.entryFunction,
  });

  const detail = buildHumanCauseDetail(category, rawErr.slice(0, 260), input.language);

  const failedPublic = (input.results || []).find((r) => !r.passed && !r.isHidden);
  const failedHiddenCount = (input.results || []).filter((r) => !r.passed && r.isHidden).length;

  let whatWasExpected = `Deterministic output satisfying ${input.topicTitle} invariants with zero runtime errors.`;
  let whatActuallyHappened = rawErr.slice(0, 220) || "Execution failed.";

  if (failedPublic) {
    whatWasExpected =
      failedPublic.expected !== undefined
        ? `Test '${failedPublic.id}' expected: ${JSON.stringify(failedPublic.expected)}`
        : `Test '${failedPublic.id}' to pass cleanly.`;
    whatActuallyHappened = failedPublic.error
      ? `Test '${failedPublic.id}' threw: ${failedPublic.error}`
      : `Test '${failedPublic.id}' returned: ${JSON.stringify(failedPublic.actual)}`;
  } else if (failedHiddenCount > 0) {
    whatWasExpected = `All ${failedHiddenCount} hidden edge-case assertion(s) to match contract invariants cleanly.`;
    whatActuallyHappened = `${failedHiddenCount} hidden test case(s) returned a mismatched output or exception (inputs/answers kept private).`;
  }

  const markers: InlineCodeMarker[] = [];
  if (loc.line) {
    markers.push({
      line: loc.line,
      column: loc.column,
      severity: "error",
      message: detail.whatWentWrong,
    });
  }

  const h0 = input.hints?.[0] || `Re-check the core rule for ${input.subtopic || input.topicTitle}.`;
  const h1 =
    input.hints?.[1] ||
    (loc.line
      ? `Inspect operations around Line ${loc.line} for missing guards, off-by-one bounds, or type mismatches.`
      : detail.inspectNext);
  const h2 =
    input.hints?.[2] ||
    `Fix strategy: Ensure empty/edge cases return cleanly first, then verify your return type matches '${whatWasExpected.slice(0, 60)}'.`;

  return {
    errorCategory: category,
    whatWentWrong: detail.whatWentWrong,
    whereItHappened: {
      file: loc.file,
      line: loc.line,
      column: loc.column,
      locationPrecision: loc.precision,
      limitationNote: loc.note,
    },
    whyItHappened: detail.whyItHappened,
    whatWasExpected,
    whatActuallyHappened,
    relatedConcept: input.subtopic ? `${input.topicTitle} -> ${input.subtopic}` : input.topicTitle,
    whatToInspectNext: detail.inspectNext,
    progressiveHints: [h0, h1, h2],
    inlineMarkers: markers,
  };
}

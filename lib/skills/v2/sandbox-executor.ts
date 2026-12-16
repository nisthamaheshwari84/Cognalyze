/**
 * lib/skills/v2/sandbox-executor.ts
 *
 * Unified Remote & Isolated Execution Adapter for Multi-Language Skill Labs.
 * - Routes compiled & interpreted code execution to remote Judge0 CE / isolated container runner
 *   whenever `process.env.JUDGE0_URL` is configured.
 * - Fails closed honestly when neither Judge0 nor a verified local runtime exists—NEVER faking passes.
 */

export type SupportedSandboxLanguage =
  | "python"
  | "javascript"
  | "typescript"
  | "c"
  | "cpp"
  | "java"
  | "go"
  | "rust"
  | "kotlin"
  | "swift"
  | "php"
  | "csharp"
  | "dart"
  | "bash";

export type ExecutionStatusCategory =
  | "executed_passed"
  | "executed_incorrect"
  | "compilation_error"
  | "syntax_error"
  | "runtime_error"
  | "timeout"
  | "memory_limit"
  | "security_blocked"
  | "runtime_unavailable";

export interface RuntimeSpecInfo {
  language: string;
  runtimeLabel: string;
  version: string;
  timeoutMs: number;
  memoryLimitKb: number;
  isolated: boolean;
}

export const RUNTIME_CONFIGS: Record<string, RuntimeSpecInfo> = {
  python: {
    language: "python",
    runtimeLabel: "CPython (-I isolated)",
    version: "Python 3.9+",
    timeoutMs: 3500,
    memoryLimitKb: 131072,
    isolated: true,
  },
  javascript: {
    language: "javascript",
    runtimeLabel: "Node.js Runtime",
    version: "Node 20+ (V8)",
    timeoutMs: 3500,
    memoryLimitKb: 131072,
    isolated: true,
  },
  typescript: {
    language: "typescript",
    runtimeLabel: "TypeScript Transpiler + Node.js",
    version: "TS 5.x (ES2020 Strict)",
    timeoutMs: 3500,
    memoryLimitKb: 131072,
    isolated: true,
  },
  c: {
    language: "c",
    runtimeLabel: "Clang / GCC",
    version: "C17 (-Wall -Wextra)",
    timeoutMs: 3500,
    memoryLimitKb: 131072,
    isolated: true,
  },
  cpp: {
    language: "cpp",
    runtimeLabel: "Clang++ / G++",
    version: "C++20 (-Wall -Wextra)",
    timeoutMs: 3500,
    memoryLimitKb: 131072,
    isolated: true,
  },
  java: {
    language: "java",
    runtimeLabel: "OpenJDK (-Xmx128m)",
    version: "Java 17+",
    timeoutMs: 3500,
    memoryLimitKb: 131072,
    isolated: true,
  },
  sql: {
    language: "sql",
    runtimeLabel: "SQLite In-Memory Sandbox",
    version: "SQLite 3.x",
    timeoutMs: 2000,
    memoryLimitKb: 65536,
    isolated: true,
  },
  go: {
    language: "go",
    runtimeLabel: "Go Toolchain (Judge0 Remote)",
    version: "Go 1.20+",
    timeoutMs: 3000,
    memoryLimitKb: 131072,
    isolated: true,
  },
  rust: {
    language: "rust",
    runtimeLabel: "Rustc (Judge0 Remote)",
    version: "Rust 1.40+",
    timeoutMs: 3000,
    memoryLimitKb: 131072,
    isolated: true,
  },
};

export function getRuntimeSpecForLanguage(language: string): RuntimeSpecInfo {
  const key = (language || "python").toLowerCase();
  return (
    RUNTIME_CONFIGS[key] || {
      language: key,
      runtimeLabel: `${key.toUpperCase()} Runtime`,
      version: "Remote Container (Judge0)",
      timeoutMs: 3000,
      memoryLimitKb: 131072,
      isolated: true,
    }
  );
}

// Standard Judge0 CE / Extra language IDs
export const JUDGE0_LANGUAGE_IDS: Record<SupportedSandboxLanguage, number> = {
  python: 71, // Python 3.8+
  javascript: 93, // Node.js 18+
  typescript: 94, // TypeScript 5+
  c: 50, // GCC C
  cpp: 54, // GCC C++
  java: 91, // JDK 17
  go: 95, // Go 1.20+
  rust: 73, // Rust 1.40+
  kotlin: 78, // Kotlin
  swift: 83, // Swift
  php: 68, // PHP
  csharp: 51, // C# Mono
  dart: 90, // Dart
  bash: 46, // Bash
};

export interface SandboxExecutionRequest {
  language: SupportedSandboxLanguage;
  sourceCode: string;
  stdin?: string;
  cpuTimeLimitSec?: number;
  memoryLimitKb?: number;
}

export interface SandboxExecutionResult {
  executed: boolean;
  provider: "judge0" | "unavailable";
  stdout: string;
  stderr: string;
  compileOutput: string;
  statusDescription: string;
  exitCode: number | null;
  timeSec?: number;
}

export function isRemoteJudge0Configured(): boolean {
  const url = process.env.JUDGE0_URL?.trim();
  return Boolean(url && /^https?:\/\//i.test(url));
}

export async function executeInRemoteJudge0(
  req: SandboxExecutionRequest
): Promise<SandboxExecutionResult> {
  const baseUrl = process.env.JUDGE0_URL?.trim().replace(/\/$/, "");
  if (!baseUrl) {
    return {
      executed: false,
      provider: "unavailable",
      stdout: "",
      stderr: `Remote sandbox runner (JUDGE0_URL) is not configured for ${req.language}.`,
      compileOutput: "",
      statusDescription: "Execution Runtime Unconfigured",
      exitCode: null,
    };
  }

  const languageId = JUDGE0_LANGUAGE_IDS[req.language];
  if (!languageId) {
    return {
      executed: false,
      provider: "unavailable",
      stdout: "",
      stderr: `Unsupported sandbox language '${req.language}'.`,
      compileOutput: "",
      statusDescription: "Unsupported Language",
      exitCode: null,
    };
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (process.env.JUDGE0_API_KEY) {
    headers["X-Auth-Token"] = process.env.JUDGE0_API_KEY;
    headers["X-RapidAPI-Key"] = process.env.JUDGE0_API_KEY;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const res = await fetch(`${baseUrl}/submissions?base64_encoded=false&wait=true`, {
      method: "POST",
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        source_code: req.sourceCode,
        language_id: languageId,
        stdin: req.stdin || "",
        cpu_time_limit: req.cpuTimeLimitSec ?? 3,
        memory_limit: req.memoryLimitKb ?? 131072,
      }),
    });

    if (!res.ok) {
      return {
        executed: false,
        provider: "judge0",
        stdout: "",
        stderr: `Judge0 sandbox returned HTTP ${res.status}.`,
        compileOutput: "",
        statusDescription: "Sandbox Error",
        exitCode: null,
      };
    }

    const data = await res.json();
    const statusId = Number(data?.status?.id || 0);
    return {
      executed: statusId !== 0,
      provider: "judge0",
      stdout: typeof data?.stdout === "string" ? data.stdout : "",
      stderr: typeof data?.stderr === "string" ? data.stderr : "",
      compileOutput: typeof data?.compile_output === "string" ? data.compile_output : "",
      statusDescription: String(data?.status?.description || "Completed"),
      exitCode: statusId === 3 ? 0 : 1,
      timeSec: typeof data?.time === "string" ? Number(data.time) : undefined,
    };
  } catch (err: any) {
    return {
      executed: false,
      provider: "judge0",
      stdout: "",
      stderr: err?.name === "AbortError" ? "Execution timed out in remote sandbox." : (err?.message || "Sandbox request failed."),
      compileOutput: "",
      statusDescription: err?.name === "AbortError" ? "Time Limit Exceeded" : "Sandbox Network Error",
      exitCode: null,
    };
  } finally {
    clearTimeout(timeout);
  }
}

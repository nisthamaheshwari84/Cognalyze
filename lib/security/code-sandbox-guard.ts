/**
 * lib/security/code-sandbox-guard.ts
 *
 * Shared static AST/regex security inspection and stripped subprocess environment
 * for untrusted student code execution in development/test and fail-closed
 * production enforcement.
 */

import { isProductionRuntime } from "@/lib/security/http-hardening";

export const SANDBOX_MINIMAL_ENV: NodeJS.ProcessEnv = {
  NODE_ENV: process.env.NODE_ENV || "test",
  PATH: "/usr/bin:/bin:/usr/local/bin",
  LANG: "C.UTF-8",
  LC_ALL: "C.UTF-8",
  PYTHONDONTWRITEBYTECODE: "1",
  PYTHONNOUSERSITE: "1",
};

const MAX_SANDBOX_CODE_BYTES = 64 * 1024;

export interface SandboxSafetyCheck {
  isSafe: boolean;
  reason?: string;
}

const PYTHON_FORBIDDEN_RULES: Array<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /\b(?:import|from)\s+(?:os|subprocess|socket|shutil|ctypes|pty|fcntl|resource|signal|syslog|http|urllib|requests|httpx|aiohttp|ftplib|smtplib|telnetlib|importlib|inspect|traceback|linecache|pathlib|tempfile|glob|pickle|marshal|shelve|builtins)\b/i,
    reason: "Restricted system, filesystem, reflection, or network Python module is blocked in sandbox.",
  },
  {
    pattern: /__import__\s*\(|__subclasses__|__globals__|__builtins__|__code__|__closure__|mro\s*\(/i,
    reason: "Dynamic import or Python frame/object introspection escape is blocked in sandbox.",
  },
  {
    pattern: /\b(?:open|eval|exec|compile|getattr|setattr|delattr|globals|locals|vars|breakpoint)\s*\(/i,
    reason: "Dynamic evaluation, introspection, or filesystem I/O builtins are blocked in sandbox.",
  },
];

const JS_FORBIDDEN_RULES: Array<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /\brequire\s*\(\s*["'](?:fs|child_process|net|http|https|os|dgram|cluster|vm|worker_threads|process|module)["']\s*\)/i,
    reason: "Restricted Node.js module require() is blocked in sandbox.",
  },
  {
    pattern: /\bprocess\b|\bglobalThis\b|\bFunction\s*\(|\beval\s*\(|constructor\s*\.\s*constructor/i,
    reason: "Process access, dynamic Function/eval, or prototype chain constructor escape is blocked.",
  },
];

const NATIVE_FORBIDDEN_RULES: Array<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /\bsystem\s*\(|\bpopen\s*\(|\bfork\s*\(|\bexec(?:l|le|lp|v|ve|vp)?\s*\(/i,
    reason: "Subshell / process spawning syscalls are blocked in sandbox.",
  },
  {
    pattern: /\b(?:ProcessBuilder|Runtime\.getRuntime|java\.nio\.file|java\.io\.File|java\.net\.|Socket\s*\()\b/i,
    reason: "Filesystem, process, or network APIs are blocked in Java sandbox.",
  },
  {
    pattern: /<\s*(?:sys\/socket\.h|netinet\/in\.h|arpa\/inet\.h|unistd\.h|filesystem)\s*>/i,
    reason: "Restricted OS/network/filesystem C++ header is blocked in sandbox.",
  },
];

export function inspectCodeSubmissionSafety(code: string, language: string): SandboxSafetyCheck {
  if (!code || code.trim().length === 0) {
    return { isSafe: false, reason: "Submitted code is empty." };
  }
  if (Buffer.byteLength(code, "utf8") > MAX_SANDBOX_CODE_BYTES) {
    return { isSafe: false, reason: "Code payload exceeds the 64 KB sandbox limit." };
  }

  const lang = language.toLowerCase();
  if (lang === "sql") {
    return { isSafe: true };
  }

  const rules =
    lang === "python"
      ? PYTHON_FORBIDDEN_RULES
      : lang === "javascript" || lang === "typescript"
      ? JS_FORBIDDEN_RULES
      : NATIVE_FORBIDDEN_RULES;

  for (const rule of rules) {
    if (rule.pattern.test(code)) {
      return { isSafe: false, reason: rule.reason };
    }
  }
  return { isSafe: true };
}

export function shouldRequireRemoteSandbox(): boolean {
  return isProductionRuntime() && !process.env.JUDGE0_URL;
}

export function getProductionSandboxUnavailableMessage(language: string): string {
  return `Isolated ${language} execution sandbox (JUDGE0_URL) is required in production. Host execution is disabled for security.`;
}

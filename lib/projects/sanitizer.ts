/**
 * lib/projects/sanitizer.ts
 * Prompt-injection delimiters, path grounding, secret pattern scanning, and safe JSON parsing.
 */

import crypto from "crypto";
import { validateExternalUrl } from "@/lib/evidence/source-verifier";
import { isVendorOrGeneratedPath } from "@/lib/connectors/manifest-parser";

const MAX_EXCERPT_BYTES = 16 * 1024;
const MAX_TOTAL_PROMPT_CHARS = 18_000;

export function assertSafeGitHubOrExternalUrl(rawUrl: string): {
  ok: boolean;
  sanitizedUrl?: string;
  reason?: string;
} {
  const check = validateExternalUrl(rawUrl);
  if (!check.isValid || !check.sanitizedUrl) {
    return { ok: false, reason: check.reason || "Invalid or blocked URL." };
  }
  return { ok: true, sanitizedUrl: check.sanitizedUrl };
}

/**
 * Strips known prompt-injection control tokens and wraps untrusted repo content.
 */
export function sanitizeUntrustedCodeText(raw: string, maxChars = MAX_EXCERPT_BYTES): string {
  if (!raw || typeof raw !== "string") return "";
  const neutralized = raw
    .replace(/<\/?UNTRUSTED_REPO_CONTENT>/gi, "[redacted_tag]")
    .replace(/\u0000/g, "");
  return neutralized.length > maxChars
    ? `${neutralized.slice(0, maxChars)}\n/* ... [truncated for safety] ... */`
    : neutralized;
}

export function buildUntrustedRepoContextBlock(
  files: Array<{ path: string; content: string }>,
  totalBudget = MAX_TOTAL_PROMPT_CHARS
): string {
  const chunks: string[] = [];
  let used = 0;
  for (const f of files) {
    if (!f.path || isVendorOrGeneratedPath(f.path)) continue;
    const header = `--- FILE: ${f.path} ---\n`;
    const remaining = totalBudget - used - header.length - 40;
    if (remaining <= 200) break;
    const body = sanitizeUntrustedCodeText(f.content, Math.min(MAX_EXCERPT_BYTES, remaining));
    chunks.push(`${header}${body}`);
    used += header.length + body.length + 2;
  }
  return `<UNTRUSTED_REPO_CONTENT>\n${chunks.join("\n\n")}\n</UNTRUSTED_REPO_CONTENT>`;
}

const SECRET_REGEX_CHECKS: Array<{ pattern: RegExp; reason: string }> = [
  { pattern: /AIza[0-9A-Za-z\-_]{35}/, reason: "Possible hardcoded Google/Gemini API key literal" },
  { pattern: /ghp_[0-9A-Za-z]{36}|github_pat_[0-9A-Za-z_]{30,}/, reason: "Possible hardcoded GitHub token literal" },
  { pattern: /gsk_[0-9A-Za-z]{30,}/, reason: "Possible hardcoded Groq API key literal" },
  { pattern: /sk-(?:proj-)?[0-9A-Za-z]{32,}/, reason: "Possible hardcoded OpenAI-style secret key literal" },
  { pattern: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/, reason: "Hardcoded private key block committed in source" },
  { pattern: /(?:JWT_SECRET|DB_PASSWORD|API_SECRET)\s*[:=]\s*["'][^"']{8,}["']/i, reason: "Hardcoded credential assignment literal" },
];

export function detectPotentialCommittedSecrets(
  files: Array<{ path: string; content: string }>
): Array<{ file: string; reason: string }> {
  const warnings: Array<{ file: string; reason: string }> = [];
  for (const f of files) {
    if (!f.content || isVendorOrGeneratedPath(f.path)) continue;
    if (f.path.endsWith(".md") || f.path.includes("example") || f.path.includes(".test.")) continue;
    for (const check of SECRET_REGEX_CHECKS) {
      if (check.pattern.test(f.content)) {
        warnings.push({ file: f.path, reason: check.reason });
        break;
      }
    }
  }
  return warnings;
}

export function hashQuestionText(text: string): string {
  const normalized = (text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return crypto.createHash("sha256").update(normalized).digest("hex").slice(0, 16);
}

/**
 * Validates that an LLM-cited file reference exists in the actual repository file tree.
 */
export function groundFileReference(ref: string | undefined, fileTree: string[]): string {
  if (!ref || typeof ref !== "string") return "Project context";
  const cleaned = ref.trim();
  if (fileTree.length === 0) return cleaned || "Project declaration";
  const exact = fileTree.find((p) => p === cleaned || p.endsWith(`/${cleaned}`) || cleaned.includes(p));
  return exact || "Project structure / context";
}

export function safeParseJsonObject<T = Record<string, unknown>>(raw: string): T | null {
  if (!raw || typeof raw !== "string") return null;
  let cleaned = raw.trim();
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

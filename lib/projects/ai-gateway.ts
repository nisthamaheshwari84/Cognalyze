/**
 * lib/projects/ai-gateway.ts
 * Centralized AI API Management, Reliability & Observability Gateway for Project Intelligence Lab.
 *
 * Capabilities:
 * - Provider & model routing preserving exact JSON schema across fallbacks (Groq / Gemini / OpenAI).
 * - Per-provider circuit breaker (CLOSED -> OPEN -> HALF_OPEN) preventing retry storms under outage/429s.
 * - Global priority bulkhead + fair per-user concurrency limiting so heavy background jobs never starve live pitch/defence turns.
 * - Exponential backoff with full jitter on transient 429/5xx/timeouts; never retries 400/401/schema violations.
 * - Safe student+project-isolated caching & in-flight request coalescing.
 * - Correlation ID tracing, latency percentile metrics (P50/P95/P99), token usage & estimated USD cost tracking.
 */

import crypto from "crypto";
import { safeParseJsonObject } from "./sanitizer";
import { buildIsolatedProjectCacheKey, runWithCoalescing } from "./cache";

export type AIProviderId = "groq" | "gemini" | "openai";
export type AIPriority = "high" | "normal" | "low";
export type AIOperationName =
  | "problem_discovery"
  | "feasibility_plan"
  | "technical_review"
  | "defence_turn"
  | "defence_complete"
  | "docs_export"
  | "understand_eval";

export interface AIGatewayRequest {
  correlationId?: string;
  studentId: string;
  projectId?: string;
  operation: AIOperationName;
  priority: AIPriority;
  prompt: string;
  systemPrompt?: string;
  preferredModel?: string;
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
  cacheKeySuffix?: string;
  cacheTtlMs?: number;
  bypassCache?: boolean;
  expectJson?: boolean;
}

export interface AIGatewayResponse<T = Record<string, unknown>> {
  ok: boolean;
  data?: T;
  rawText?: string;
  correlationId: string;
  providerUsed: AIProviderId | "deterministic_fallback";
  modelUsed: string;
  cached: boolean;
  coalesced: boolean;
  attempts: number;
  latencyMs: number;
  promptTokens: number;
  completionTokens: number;
  estimatedCostUsd: number;
  errorCode?: "RATE_LIMITED" | "TIMEOUT" | "CIRCUIT_OPEN" | "BACKPRESSURE" | "PROVIDER_ERROR" | "INVALID_JSON" | "NO_CREDENTIALS";
  errorMessage?: string;
}

interface ProviderCircuitState {
  state: "CLOSED" | "OPEN" | "HALF_OPEN";
  consecutiveFailures: number;
  openedAt: number;
  cooldownMs: number;
  lastError: string | null;
  totalCalls: number;
  totalFailures: number;
  total429s: number;
  totalTimeouts: number;
}

interface KeyHealth {
  cooldownUntil: number;
  lastStatus: number | null;
}

const CIRCUITS: Record<AIProviderId, ProviderCircuitState> = {
  groq: { state: "CLOSED", consecutiveFailures: 0, openedAt: 0, cooldownMs: 15_000, lastError: null, totalCalls: 0, totalFailures: 0, total429s: 0, totalTimeouts: 0 },
  gemini: { state: "CLOSED", consecutiveFailures: 0, openedAt: 0, cooldownMs: 15_000, lastError: null, totalCalls: 0, totalFailures: 0, total429s: 0, totalTimeouts: 0 },
  openai: { state: "CLOSED", consecutiveFailures: 0, openedAt: 0, cooldownMs: 15_000, lastError: null, totalCalls: 0, totalFailures: 0, total429s: 0, totalTimeouts: 0 },
};

const KEY_HEALTH = new Map<string, KeyHealth>();
const DISABLED_MODELS = new Map<string, number>();

const GROQ_MODEL_CATALOG = [
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
  "qwen/qwen3.8-27b",
  "llama-3.1-8b-instant",
  "llama-3.3-70b-versatile",
];

function getProviderModelCandidates(provider: AIProviderId, preferred?: string): string[] {
  const now = Date.now();
  const base =
    provider === "groq"
      ? [
          ...(preferred && GROQ_MODEL_CATALOG.includes(preferred) ? [preferred] : []),
          ...GROQ_MODEL_CATALOG.filter((m) => m !== preferred),
        ]
      : provider === "gemini"
        ? ["gemini-2.0-flash", "gemini-1.5-flash"]
        : ["gpt-4o-mini"];

  const enabled = base.filter((m) => {
    const until = DISABLED_MODELS.get(`${provider}:${m}`);
    return !until || now > until;
  });
  return enabled.length > 0 ? enabled.slice(0, 3) : base.slice(0, 1);
}

// Latency ring buffer + operation telemetry
const LATENCY_SAMPLES_MS: number[] = [];
const MAX_LATENCY_SAMPLES = 500;
const OP_METRICS = new Map<
  string,
  { calls: number; errors: number; cacheHits: number; tokens: number; costUsd: number }
>();

// Global priority bulkhead & per-user concurrency guard
let activeGlobalNormalLow = 0;
let activeGlobalHigh = 0;
const ACTIVE_BY_STUDENT = new Map<string, number>();

// Allow env configuration while safeguarding defaults for 200-300 user shared instance pools
function getConcurrencyCaps() {
  return {
    maxHighGlobal: Math.max(8, Number(process.env.PIL_AI_MAX_HIGH_CONCURRENCY || 24)),
    maxNormalLowGlobal: Math.max(4, Number(process.env.PIL_AI_MAX_BG_CONCURRENCY || 14)),
    maxPerStudent: Math.max(2, Number(process.env.PIL_AI_MAX_PER_STUDENT || 4)),
  };
}

// Per-1M token approximate pricing in USD (documented public rates as baseline estimator; 0 if free tier)
const ESTIMATED_USD_PER_1K_TOKENS: Record<AIProviderId, { inPer1k: number; outPer1k: number }> = {
  groq: { inPer1k: 0.00059, outPer1k: 0.00079 }, // Llama 3.3 70B ballpark
  gemini: { inPer1k: 0.000075, outPer1k: 0.0003 }, // Gemini Flash ballpark
  openai: { inPer1k: 0.00015, outPer1k: 0.0006 }, // gpt-4o-mini ballpark
};

function computeEstimatedCost(provider: AIProviderId, promptTokens: number, completionTokens: number): number {
  const rates = ESTIMATED_USD_PER_1K_TOKENS[provider];
  const cost = (promptTokens / 1000) * rates.inPer1k + (completionTokens / 1000) * rates.outPer1k;
  return Number(cost.toFixed(6));
}

function recordLatencyAndOp(
  operation: AIOperationName,
  latencyMs: number,
  failed: boolean,
  cached: boolean,
  tokens: number,
  costUsd: number
): void {
  if (!cached) {
    if (LATENCY_SAMPLES_MS.length >= MAX_LATENCY_SAMPLES) LATENCY_SAMPLES_MS.shift();
    LATENCY_SAMPLES_MS.push(latencyMs);
  }
  const cur = OP_METRICS.get(operation) || { calls: 0, errors: 0, cacheHits: 0, tokens: 0, costUsd: 0 };
  cur.calls += 1;
  if (failed) cur.errors += 1;
  if (cached) cur.cacheHits += 1;
  cur.tokens += tokens;
  cur.costUsd = Number((cur.costUsd + costUsd).toFixed(6));
  OP_METRICS.set(operation, cur);
}

function computePercentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

function getProviderKeys(provider: AIProviderId): string[] {
  const prefixes =
    provider === "groq"
      ? ["GROQ_API_KEY"]
      : provider === "gemini"
        ? ["GEMINI_API_KEY"]
        : ["OPENAI_API_KEY"];
  const keys: string[] = [];
  const envKeys = Object.keys(process.env)
    .filter((k) => prefixes.some((p) => k.startsWith(p)))
    .sort((a, b) => (a.length !== b.length ? a.length - b.length : a.localeCompare(b)));
  for (const k of envKeys) {
    const raw = process.env[k];
    if (!raw) continue;
    for (const part of raw.split(",")) {
      const trimmed = part.trim();
      if (trimmed) keys.push(trimmed);
    }
  }
  return Array.from(new Set(keys));
}

function isProviderCircuitAllowable(provider: AIProviderId): boolean {
  const c = CIRCUITS[provider];
  if (c.state === "CLOSED") return true;
  if (c.state === "OPEN") {
    if (Date.now() - c.openedAt >= c.cooldownMs) {
      c.state = "HALF_OPEN";
      return true;
    }
    return false;
  }
  return true; // HALF_OPEN probes allowed carefully
}

function markProviderSuccess(provider: AIProviderId): void {
  const c = CIRCUITS[provider];
  c.state = "CLOSED";
  c.consecutiveFailures = 0;
  c.lastError = null;
}

function markProviderFailure(provider: AIProviderId, reason: string, status?: number): void {
  const c = CIRCUITS[provider];
  c.consecutiveFailures += 1;
  c.totalFailures += 1;
  c.lastError = reason.slice(0, 120);
  if (status === 429) c.total429s += 1;
  if (reason.toLowerCase().includes("timeout") || reason.toLowerCase().includes("abort")) {
    c.totalTimeouts += 1;
  }
  // Open circuit after 4 consecutive upstream failures so concurrent users don't pile onto dead endpoints
  if (c.consecutiveFailures >= 4 || c.state === "HALF_OPEN") {
    c.state = "OPEN";
    c.openedAt = Date.now();
  }
}

async function sleepJitter(attempt: number, baseMs = 150, maxMs = 1200): Promise<void> {
  const exp = Math.min(maxMs, baseMs * Math.pow(2, attempt));
  const jitter = Math.floor(exp * (0.45 + Math.random() * 0.55));
  await new Promise((r) => setTimeout(r, jitter));
}

function redactErrorText(raw: string): string {
  return raw
    .replace(/Bearer\s+[A-Za-z0-9._\-]+/gi, "Bearer [REDACTED]")
    .replace(/\b(gsk_[A-Za-z0-9]+|AIza[0-9A-Za-z\-_]+|sk-[A-Za-z0-9\-_]+)\b/g, "[REDACTED_KEY]")
    .slice(0, 160);
}

// Optional test hook for load tests & deterministic fault injection without calling external APIs
export type ProjectAIExecutorHook = (req: {
  provider: AIProviderId;
  model: string;
  prompt: string;
  systemPrompt?: string;
  temperature: number;
  maxTokens: number;
  correlationId: string;
  priority: AIPriority;
}) => Promise<{
  ok: boolean;
  status?: number;
  text?: string;
  promptTokens?: number;
  completionTokens?: number;
  errorMessage?: string;
}>;

let testExecutorHook: ProjectAIExecutorHook | null = null;
export function setProjectAIGatewayTestHook(hook: ProjectAIExecutorHook | null): void {
  testExecutorHook = hook;
}

async function invokeSingleUpstreamCall(params: {
  provider: AIProviderId;
  key: string;
  model: string;
  req: AIGatewayRequest;
  correlationId: string;
}): Promise<{
  ok: boolean;
  retryable: boolean;
  status: number;
  text: string;
  promptTokens: number;
  completionTokens: number;
  errorCode?: AIGatewayResponse["errorCode"];
  errorMessage?: string;
}> {
  const { provider, key, model, req, correlationId } = params;
  const temperature = req.temperature ?? 0.3;
  const maxTokens = req.maxTokens ?? 1200;
  const timeoutMs = req.timeoutMs ?? (req.priority === "high" ? 7500 : 12_000);

  if (testExecutorHook) {
    const hooked = await testExecutorHook({
      provider,
      model,
      prompt: req.prompt,
      systemPrompt: req.systemPrompt,
      temperature,
      maxTokens,
      correlationId,
      priority: req.priority,
    });
    const status = hooked.status ?? (hooked.ok ? 200 : 500);
    if (hooked.ok) {
      return {
        ok: true,
        retryable: false,
        status,
        text: hooked.text || "{}",
        promptTokens: hooked.promptTokens ?? Math.ceil(req.prompt.length / 4),
        completionTokens: hooked.completionTokens ?? Math.ceil((hooked.text?.length || 20) / 4),
      };
    }
    return {
      ok: false,
      retryable: status === 429 || status >= 500 || status === 408,
      status,
      text: "",
      promptTokens: 0,
      completionTokens: 0,
      errorCode: status === 429 ? "RATE_LIMITED" : status === 408 ? "TIMEOUT" : "PROVIDER_ERROR",
      errorMessage: hooked.errorMessage || `Upstream HTTP ${status}`,
    };
  }

  const endpoint =
    provider === "groq"
      ? "https://api.groq.com/openai/v1/chat/completions"
      : provider === "gemini"
        ? "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions"
        : "https://api.openai.com/v1/chat/completions";

  const messages: Array<{ role: "system" | "user"; content: string }> = [];
  if (req.systemPrompt) messages.push({ role: "system", content: req.systemPrompt });
  messages.push({ role: "user", content: req.prompt });

  const body: Record<string, unknown> = {
    model,
    messages,
    temperature,
    max_tokens: maxTokens,
  };
  if (req.expectJson !== false && (provider === "groq" || provider === "openai" || provider === "gemini")) {
    body.response_format = { type: "json_object" };
  }

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
        "X-Correlation-Id": correlationId,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (res.ok) {
      const json = await res.json();
      const msg = json?.choices?.[0]?.message;
      const text = String(msg?.content || msg?.reasoning || "").trim();
      const promptTokens = Number(json?.usage?.prompt_tokens) || Math.ceil(req.prompt.length / 4);
      const completionTokens = Number(json?.usage?.completion_tokens) || Math.ceil(text.length / 4);
      return {
        ok: true,
        retryable: false,
        status: res.status,
        text,
        promptTokens,
        completionTokens,
      };
    }

    const errSnippet = redactErrorText(await res.text().catch(() => ""));
    const retryable = res.status === 429 || res.status === 408 || res.status >= 500;
    return {
      ok: false,
      retryable,
      status: res.status,
      text: "",
      promptTokens: 0,
      completionTokens: 0,
      errorCode: res.status === 429 ? "RATE_LIMITED" : "PROVIDER_ERROR",
      errorMessage: `${provider} HTTP ${res.status}${errSnippet ? `: ${errSnippet}` : ""}`,
    };
  } catch (err: unknown) {
    const isTimeout = err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
    const msg = redactErrorText(err instanceof Error ? err.message : "network_error");
    return {
      ok: false,
      retryable: true,
      status: isTimeout ? 408 : 503,
      text: "",
      promptTokens: 0,
      completionTokens: 0,
      errorCode: isTimeout ? "TIMEOUT" : "PROVIDER_ERROR",
      errorMessage: msg,
    };
  }
}

export async function callProjectAIGateway<T = Record<string, unknown>>(
  req: AIGatewayRequest
): Promise<AIGatewayResponse<T>> {
  const correlationId = req.correlationId || `pil_${crypto.randomUUID().slice(0, 12)}`;
  const startedAt = Date.now();
  const caps = getConcurrencyCaps();

  // Check per-student fair concurrency cap BEFORE acquiring global slot
  const curStudentInFlight = ACTIVE_BY_STUDENT.get(req.studentId) || 0;
  if (curStudentInFlight >= caps.maxPerStudent) {
    recordLatencyAndOp(req.operation, Date.now() - startedAt, true, false, 0, 0);
    return {
      ok: false,
      correlationId,
      providerUsed: "deterministic_fallback",
      modelUsed: "none",
      cached: false,
      coalesced: false,
      attempts: 0,
      latencyMs: Date.now() - startedAt,
      promptTokens: 0,
      completionTokens: 0,
      estimatedCostUsd: 0,
      errorCode: "BACKPRESSURE",
      errorMessage: "Too many concurrent AI evaluations running for your session. Using deterministic fallback or retry shortly.",
    };
  }

  // Global bulkhead separated by priority lane so low-priority background work never starves high-priority pitch turns
  if (req.priority === "high") {
    if (activeGlobalHigh >= caps.maxHighGlobal) {
      recordLatencyAndOp(req.operation, Date.now() - startedAt, true, false, 0, 0);
      return {
        ok: false,
        correlationId,
        providerUsed: "deterministic_fallback",
        modelUsed: "none",
        cached: false,
        coalesced: false,
        attempts: 0,
        latencyMs: Date.now() - startedAt,
        promptTokens: 0,
        completionTokens: 0,
        estimatedCostUsd: 0,
        errorCode: "BACKPRESSURE",
        errorMessage: "Interactive AI capacity momentarily saturated; returning deterministic response cleanly.",
      };
    }
  } else if (activeGlobalNormalLow >= caps.maxNormalLowGlobal) {
    recordLatencyAndOp(req.operation, Date.now() - startedAt, true, false, 0, 0);
    return {
      ok: false,
      correlationId,
      providerUsed: "deterministic_fallback",
      modelUsed: "none",
      cached: false,
      coalesced: false,
      attempts: 0,
      latencyMs: Date.now() - startedAt,
      promptTokens: 0,
      completionTokens: 0,
      estimatedCostUsd: 0,
      errorCode: "BACKPRESSURE",
      errorMessage: "Background AI pool busy; queue this analysis or retry shortly.",
    };
  }

  // Compute safe student + project isolated cache key
  const promptDigest = crypto
    .createHash("sha256")
    .update(`${req.systemPrompt || ""}||${req.prompt}`)
    .digest("hex")
    .slice(0, 20);
  const cacheKey = buildIsolatedProjectCacheKey({
    studentId: req.studentId,
    projectId: req.projectId || "_global_",
    operation: `ai_${req.operation}`,
    discriminator: req.cacheKeySuffix || promptDigest,
  });

  const executeUncached = async (): Promise<AIGatewayResponse<T>> => {
    ACTIVE_BY_STUDENT.set(req.studentId, curStudentInFlight + 1);
    if (req.priority === "high") activeGlobalHigh += 1;
    else activeGlobalNormalLow += 1;

    try {
      const primary = ((process.env.PRIMARY_PROVIDER || "groq").toLowerCase() as AIProviderId);
      const providerOrder: AIProviderId[] = [
        primary === "gemini" || primary === "openai" || primary === "groq" ? primary : "groq",
        ...(["groq", "gemini", "openai"] as AIProviderId[]).filter((p) => p !== primary),
      ];

      let attempts = 0;
      let lastErrorCode: AIGatewayResponse["errorCode"] = "NO_CREDENTIALS";
      let lastErrorMsg = "No healthy AI provider key available.";

      for (const provider of providerOrder) {
        if (!isProviderCircuitAllowable(provider)) {
          lastErrorCode = "CIRCUIT_OPEN";
          lastErrorMsg = `${provider} circuit breaker is open during cooldown.`;
          continue;
        }

        const keys = testExecutorHook ? ["test-hook-key"] : getProviderKeys(provider);
        if (keys.length === 0) continue;

        const modelCandidates = testExecutorHook
          ? [provider === "groq" ? req.preferredModel || "openai/gpt-oss-120b" : provider === "gemini" ? "gemini-1.5-flash" : "gpt-4o-mini"]
          : getProviderModelCandidates(provider, req.preferredModel);

        // Try up to 2 keys & up to 2 enabled models to handle model 404 deprecations without retry storms
        const boundedKeys = keys.slice(0, 2);
        let providerHandled = false;
        for (const model of modelCandidates) {
          if (providerHandled) break;
          for (let kIdx = 0; kIdx < boundedKeys.length; kIdx++) {
            const key = boundedKeys[kIdx];
            const keyId = `${provider}:${crypto.createHash("sha256").update(key).digest("hex").slice(0, 8)}`;
            const kh = KEY_HEALTH.get(keyId);
            if (kh && Date.now() < kh.cooldownUntil) {
              lastErrorCode = "RATE_LIMITED";
              continue;
            }

            attempts += 1;
            CIRCUITS[provider].totalCalls += 1;
            const res = await invokeSingleUpstreamCall({
              provider,
              key,
              model,
              req,
              correlationId,
            });

            if (res.ok) {
              if (req.expectJson !== false) {
                const parsed = safeParseJsonObject<T>(res.text);
                if (!parsed) {
                  lastErrorCode = "INVALID_JSON";
                  lastErrorMsg = `${provider} returned malformed JSON output.`;
                  providerHandled = true;
                  break;
                }
                markProviderSuccess(provider);
                const costUsd = computeEstimatedCost(provider, res.promptTokens, res.completionTokens);
                const latencyMs = Date.now() - startedAt;
                recordLatencyAndOp(req.operation, latencyMs, false, false, res.promptTokens + res.completionTokens, costUsd);
                return {
                  ok: true,
                  data: parsed,
                  rawText: res.text,
                  correlationId,
                  providerUsed: provider,
                  modelUsed: model,
                  cached: false,
                  coalesced: false,
                  attempts,
                  latencyMs,
                  promptTokens: res.promptTokens,
                  completionTokens: res.completionTokens,
                  estimatedCostUsd: costUsd,
                };
              }

              markProviderSuccess(provider);
              const costUsd = computeEstimatedCost(provider, res.promptTokens, res.completionTokens);
              const latencyMs = Date.now() - startedAt;
              recordLatencyAndOp(req.operation, latencyMs, false, false, res.promptTokens + res.completionTokens, costUsd);
              return {
                ok: true,
                rawText: res.text,
                correlationId,
                providerUsed: provider,
                modelUsed: model,
                cached: false,
                coalesced: false,
                attempts,
                latencyMs,
                promptTokens: res.promptTokens,
                completionTokens: res.completionTokens,
                estimatedCostUsd: costUsd,
              };
            }

            lastErrorCode = res.errorCode || "PROVIDER_ERROR";
            lastErrorMsg = res.errorMessage || "Provider failure.";

            // Model 404 -> disable only that model for 10m and switch immediately to next catalog model without tripping provider breaker
            if (res.status === 404) {
              DISABLED_MODELS.set(`${provider}:${model}`, Date.now() + 10 * 60_000);
              break;
            }

            if (res.status === 429) {
              KEY_HEALTH.set(keyId, { cooldownUntil: Date.now() + 12_000, lastStatus: 429 });
            }

            markProviderFailure(provider, lastErrorMsg, res.status);

            // Non-retryable client/auth format error -> skip remaining keys/models on this provider cleanly
            if (!res.retryable) {
              providerHandled = true;
              break;
            }

            // Short jittered backoff before rotating to next key/provider
            if (attempts < 3) {
              await sleepJitter(attempts - 1, req.priority === "high" ? 80 : 180, 900);
            }
          }
        }
      }

      const latencyMs = Date.now() - startedAt;
      recordLatencyAndOp(req.operation, latencyMs, true, false, 0, 0);
      return {
        ok: false,
        correlationId,
        providerUsed: "deterministic_fallback",
        modelUsed: "none",
        cached: false,
        coalesced: false,
        attempts,
        latencyMs,
        promptTokens: 0,
        completionTokens: 0,
        estimatedCostUsd: 0,
        errorCode: lastErrorCode,
        errorMessage: lastErrorMsg,
      };
    } finally {
      const latest = ACTIVE_BY_STUDENT.get(req.studentId) || 1;
      if (latest <= 1) ACTIVE_BY_STUDENT.delete(req.studentId);
      else ACTIVE_BY_STUDENT.set(req.studentId, latest - 1);
      if (req.priority === "high") activeGlobalHigh = Math.max(0, activeGlobalHigh - 1);
      else activeGlobalNormalLow = Math.max(0, activeGlobalNormalLow - 1);
    }
  };

  // Safe caching + in-flight request coalescing for identical requests
  const useCache = (req.cacheTtlMs ?? 0) > 0 && !req.bypassCache;
  if (useCache || !req.bypassCache) {
    const coalescedResult = await runWithCoalescing(
      cacheKey,
      req.cacheTtlMs ?? 0,
      async () => {
        const res = await executeUncached();
        // Do NOT cache failed/fallback executions so transient errors can recover immediately on retry
        if (!res.ok) return { __uncacheableError: res } as unknown as AIGatewayResponse<T>;
        return res;
      },
      { bypassCache: !useCache }
    );

    const unwrapped = coalescedResult.value as AIGatewayResponse<T> & {
      __uncacheableError?: AIGatewayResponse<T>;
    };
    if (unwrapped.__uncacheableError) {
      return unwrapped.__uncacheableError;
    }

    if (coalescedResult.cached || coalescedResult.coalesced) {
      const latencyMs = Date.now() - startedAt;
      recordLatencyAndOp(req.operation, latencyMs, false, true, 0, 0);
      return {
        ...unwrapped,
        correlationId,
        cached: coalescedResult.cached,
        coalesced: coalescedResult.coalesced,
        latencyMs,
      };
    }
    return unwrapped;
  }

  return executeUncached();
}

export function getAIGatewayMetricsSnapshot() {
  const sortedLatencies = [...LATENCY_SAMPLES_MS].sort((a, b) => a - b);
  const operations: Record<string, { calls: number; errors: number; cacheHits: number; tokens: number; costUsd: number }> = {};
  for (const [k, v] of OP_METRICS.entries()) operations[k] = { ...v };

  return {
    concurrency: {
      activeHighPriority: activeGlobalHigh,
      activeBackgroundPriority: activeGlobalNormalLow,
      activeDistinctStudents: ACTIVE_BY_STUDENT.size,
      caps: getConcurrencyCaps(),
    },
    latencyMs: {
      sampleCount: sortedLatencies.length,
      p50: computePercentile(sortedLatencies, 50),
      p95: computePercentile(sortedLatencies, 95),
      p99: computePercentile(sortedLatencies, 99),
    },
    circuits: {
      groq: { ...CIRCUITS.groq },
      gemini: { ...CIRCUITS.gemini },
      openai: { ...CIRCUITS.openai },
    },
    operations,
  };
}

export function resetAIGatewayForTests(): void {
  for (const p of ["groq", "gemini", "openai"] as AIProviderId[]) {
    CIRCUITS[p] = {
      state: "CLOSED",
      consecutiveFailures: 0,
      openedAt: 0,
      cooldownMs: 15_000,
      lastError: null,
      totalCalls: 0,
      totalFailures: 0,
      total429s: 0,
      totalTimeouts: 0,
    };
  }
  KEY_HEALTH.clear();
  DISABLED_MODELS.clear();
  LATENCY_SAMPLES_MS.length = 0;
  OP_METRICS.clear();
  ACTIVE_BY_STUDENT.clear();
  activeGlobalHigh = 0;
  activeGlobalNormalLow = 0;
  testExecutorHook = null;
}

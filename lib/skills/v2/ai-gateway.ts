/**
 * lib/skills/v2/ai-gateway.ts
 *
 * Centralized, quota-guarded, logged, and cacheable AI gateway for Skill Practice v2.
 * Uses Groq server-side when configured, records every run in `ai_runs`,
 * and falls back gracefully without fabricating ungrounded claims.
 */

import { groqFetch } from "@/lib/groq";
import { recordAiRun, computeSha256 } from "@/lib/infra/ai-run";
import { stripThinkTags, extractJSON } from "@/lib/ai/placement-intelligence";

interface CachedAiEntry {
  content: string;
  createdAt: number;
}

const AI_RESPONSE_CACHE = new Map<string, CachedAiEntry>();
const AI_QUOTA_WINDOW = new Map<string, { count: number; resetAt: number }>();

const DEFAULT_CACHE_TTL_MS = 1000 * 60 * 30; // 30 mins
const DEFAULT_USER_HOURLY_QUOTA = 45;

export interface SkillAiRequest {
  candidateId: string;
  feature: string;
  systemPrompt: string;
  userPrompt: string;
  model?: string;
  temperature?: number;
  maxTokens?: number;
  cacheable?: boolean;
  cacheKeySalt?: string;
}

export interface SkillAiResponse<T = string> {
  ok: boolean;
  cached: boolean;
  quotaExceeded?: boolean;
  providerUsed: "groq" | "deterministic_fallback";
  data: T;
  latencyMs: number;
}

function checkHourlyQuota(candidateId: string): boolean {
  const now = Date.now();
  const rec = AI_QUOTA_WINDOW.get(candidateId);
  if (!rec || now >= rec.resetAt) {
    AI_QUOTA_WINDOW.set(candidateId, { count: 1, resetAt: now + 3600 * 1000 });
    return true;
  }
  if (rec.count >= DEFAULT_USER_HOURLY_QUOTA) {
    return false;
  }
  rec.count += 1;
  return true;
}

export async function runSkillAiCompletion(
  req: SkillAiRequest,
  fallbackText: string
): Promise<SkillAiResponse<string>> {
  const startedAt = Date.now();
  const model = req.model || "openai/gpt-oss-120b";
  const cacheKey = computeSha256(
    `${model}|${req.feature}|${req.cacheKeySalt || ""}|${req.systemPrompt}|${req.userPrompt}`
  );

  if (req.cacheable) {
    const cached = AI_RESPONSE_CACHE.get(cacheKey);
    if (cached && Date.now() - cached.createdAt < DEFAULT_CACHE_TTL_MS) {
      return {
        ok: true,
        cached: true,
        providerUsed: "groq",
        data: cached.content,
        latencyMs: Date.now() - startedAt,
      };
    }
  }

  if (!checkHourlyQuota(req.candidateId)) {
    return {
      ok: false,
      cached: false,
      quotaExceeded: true,
      providerUsed: "deterministic_fallback",
      data: fallbackText,
      latencyMs: Date.now() - startedAt,
    };
  }

  try {
    const res = await groqFetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: req.systemPrompt },
          { role: "user", content: req.userPrompt },
        ],
        temperature: req.temperature ?? 0.3,
        max_tokens: req.maxTokens ?? 900,
      }),
    });

    if (!res.ok) {
      throw new Error(`Groq HTTP ${res.status}`);
    }

    const payload = await res.json();
    const rawContent = payload?.choices?.[0]?.message?.content;
    if (!rawContent || typeof rawContent !== "string") {
      throw new Error("Empty model response");
    }

    const cleaned = stripThinkTags(rawContent).trim();
    const latencyMs = Date.now() - startedAt;

    if (req.cacheable) {
      if (AI_RESPONSE_CACHE.size > 400) {
        const oldestKey = AI_RESPONSE_CACHE.keys().next().value;
        if (oldestKey) AI_RESPONSE_CACHE.delete(oldestKey);
      }
      AI_RESPONSE_CACHE.set(cacheKey, { content: cleaned, createdAt: Date.now() });
    }

    void recordAiRun({
      model,
      promptVersion: `skill-v2:${req.feature}:v1`,
      inputText: `${req.systemPrompt}\n---\n${req.userPrompt}`,
      outputText: cleaned,
      latencyMs,
    });

    return {
      ok: true,
      cached: false,
      providerUsed: "groq",
      data: cleaned,
      latencyMs,
    };
  } catch {
    return {
      ok: true,
      cached: false,
      providerUsed: "deterministic_fallback",
      data: fallbackText,
      latencyMs: Date.now() - startedAt,
    };
  }
}

export async function runSkillAiStructured<T>(
  req: SkillAiRequest,
  fallbackValue: T
): Promise<SkillAiResponse<T>> {
  const res = await runSkillAiCompletion(req, JSON.stringify(fallbackValue));
  if (res.providerUsed === "deterministic_fallback") {
    return { ...res, data: fallbackValue };
  }
  try {
    const parsed = extractJSON(res.data);
    if (!parsed || typeof parsed !== "object") {
      return { ...res, providerUsed: "deterministic_fallback", data: fallbackValue };
    }
    return { ...res, data: parsed as T };
  } catch {
    return { ...res, providerUsed: "deterministic_fallback", data: fallbackValue };
  }
}

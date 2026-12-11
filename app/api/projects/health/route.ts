import { NextRequest, NextResponse } from "next/server";
import { buildPilHeaders, getCorrelationId, requireProjectUser } from "@/lib/projects/auth";
import { getAIGatewayMetricsSnapshot } from "@/lib/projects/ai-gateway";
import { projectResponseCache } from "@/lib/projects/cache";
import { getProjectQueueHealthMetrics } from "@/lib/projects/queue";
import { isSupabaseAvailable } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const corr = getCorrelationId(req);
  const authCheck = await requireProjectUser(req);
  if (!authCheck.ok) return authCheck.response;

  const ai = getAIGatewayMetricsSnapshot();
  const queue = getProjectQueueHealthMetrics();
  const dbHealthy = await isSupabaseAvailable().catch(() => false);

  const alerts: Array<{ severity: "warning" | "critical"; code: string; message: string }> = [];
  if (queue.queued > 50) {
    alerts.push({
      severity: queue.queued > 150 ? "critical" : "warning",
      code: "QUEUE_BACKLOG",
      message: `Background queue backlog has ${queue.queued} waiting jobs.`,
    });
  }
  if (queue.deadLetter > 10) {
    alerts.push({
      severity: "warning",
      code: "DEAD_LETTER_GROWTH",
      message: `${queue.deadLetter} background jobs exhausted retries into Dead-Letter state.`,
    });
  }
  for (const [provider, circuit] of Object.entries(ai.circuits)) {
    if (circuit.state === "OPEN") {
      alerts.push({
        severity: "critical",
        code: `CIRCUIT_OPEN_${provider.toUpperCase()}`,
        message: `${provider} upstream circuit breaker is currently OPEN during cooldown.`,
      });
    }
  }
  if (ai.latencyMs.p95 > 8000) {
    alerts.push({
      severity: "warning",
      code: "HIGH_P95_LATENCY",
      message: `AI Gateway P95 latency is ${ai.latencyMs.p95}ms (> 8000ms threshold).`,
    });
  }

  return NextResponse.json(
    {
      success: true,
      correlationId: corr,
      status: alerts.some((a) => a.severity === "critical")
        ? "DEGRADED"
        : alerts.length > 0
          ? "WARNING"
          : "HEALTHY",
      database: {
        supabaseReachable: dbHealthy,
        fallbackActive: !dbHealthy,
      },
      aiGateway: ai,
      queue,
      cache: {
        entriesCached: projectResponseCache.size(),
      },
      alerts,
      timestamp: new Date().toISOString(),
    },
    { headers: buildPilHeaders(corr) }
  );
}

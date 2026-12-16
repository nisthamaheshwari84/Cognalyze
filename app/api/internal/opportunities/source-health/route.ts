import { NextRequest, NextResponse } from "next/server";
import { opportunityService } from "@/lib/opportunities/opportunity-service";
import { requireAdminOrCronAccess, safeErrorResponse } from "@/lib/security/http-hardening";
import { DNA_NO_STORE_HEADERS } from "@/lib/dna/security-audit";

/**
 * GET /api/internal/opportunities/source-health
 * 
 * Protected source observability metrics endpoint.
 */
export async function GET(request: NextRequest) {
  try {
    const guard = await requireAdminOrCronAccess(request, { allowCronBearer: true });
    if (!guard.authorized) return guard.response;

    const health = opportunityService.getSourceHealth();
    const metrics = opportunityService.getObservabilityMetrics();

    return NextResponse.json(
      {
        success: true,
        metrics,
        sources: health,
        evaluatedAt: new Date().toISOString()
      },
      { headers: DNA_NO_STORE_HEADERS }
    );
  } catch (error: any) {
    return safeErrorResponse("Failed to retrieve source health metrics.", error, 500, "SOURCE_HEALTH_ERROR");
  }
}

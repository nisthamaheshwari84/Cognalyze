import { NextRequest, NextResponse } from "next/server";
import { opportunityService } from "@/lib/opportunities/opportunity-service";
import { requireAdminOrCronAccess, safeErrorResponse } from "@/lib/security/http-hardening";
import { DNA_NO_STORE_HEADERS } from "@/lib/dna/security-audit";

/**
 * POST /api/internal/opportunities/sync
 * 
 * Protected background sync endpoint requiring Cron Bearer or Admin authorization.
 */
export async function POST(request: NextRequest) {
  try {
    const guard = await requireAdminOrCronAccess(request, { allowCronBearer: true });
    if (!guard.authorized) return guard.response;

    let forceRefresh = false;

    const { searchParams } = new URL(request.url);
    if (searchParams.get("forceRefresh") === "true") {
      forceRefresh = true;
    } else {
      try {
        const body = await request.json();
        if (body.forceRefresh) forceRefresh = true;
      } catch {
        // Body optional
      }
    }

    const syncResult = await opportunityService.syncAllSources(forceRefresh);

    return NextResponse.json(
      {
        success: true,
        message: "Multi-source opportunity synchronization completed",
        syncResult,
        timestamp: new Date().toISOString()
      },
      { headers: DNA_NO_STORE_HEADERS }
    );
  } catch (error: any) {
    return safeErrorResponse("Failed to synchronize opportunity sources.", error, 500, "INTERNAL_SYNC_ERROR");
  }
}

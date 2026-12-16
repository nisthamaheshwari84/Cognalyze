import { NextRequest, NextResponse } from "next/server";
import {
  syncAggregatedHackathons,
  getLastHackathonSyncTimestamp,
  getAllOpportunities
} from "@/lib/placement-store";
import { requireAdminOrCronAccess, safeErrorResponse } from "@/lib/security/http-hardening";
import { DNA_NO_STORE_HEADERS } from "@/lib/dna/security-audit";

export async function GET(req: NextRequest) {
  try {
    const guard = await requireAdminOrCronAccess(req, { allowCronBearer: true });
    if (!guard.authorized) return guard.response;

    const all = await getAllOpportunities();
    const lastSyncedAt = getLastHackathonSyncTimestamp();

    const counts = {
      total: all.length,
      unstop: all.filter(o => o.extracted_context?.platform === "Unstop" || o.source_url?.includes("unstop")).length,
      hack2skill: all.filter(o => o.extracted_context?.platform === "Hack2Skill" || o.source_url?.includes("hack2skill")).length,
      devnovate: all.filter(o => o.extracted_context?.platform === "Devnovate" || o.source_url?.includes("devnovate")).length,
      devpost: all.filter(o => o.extracted_context?.platform === "Devpost" || o.source_url?.includes("devpost")).length,
      past: all.filter(o => o.extracted_context?.is_past === true || o.extracted_context?.status === "ended" || !o.is_active).length,
      active: all.filter(o => (o.extracted_context?.is_past !== true && o.extracted_context?.status !== "ended") && o.is_active !== false).length
    };

    return NextResponse.json(
      {
        success: true,
        last_synced_at: lastSyncedAt,
        counts
      },
      { headers: DNA_NO_STORE_HEADERS }
    );
  } catch (err: any) {
    return safeErrorResponse("Failed to check sync status.", err, 500, "SYNC_STATUS_ERROR");
  }
}

export async function POST(req: NextRequest) {
  try {
    const guard = await requireAdminOrCronAccess(req, { allowCronBearer: true });
    if (!guard.authorized) return guard.response;

    const res = await syncAggregatedHackathons();
    return NextResponse.json(
      {
        success: true,
        message: `Successfully synchronized ${res.count} hackathons across Unstop, Hack2Skill, Devnovate, and Devpost.`,
        count: res.count,
        last_synced_at: res.synced_at
      },
      { headers: DNA_NO_STORE_HEADERS }
    );
  } catch (err: any) {
    return safeErrorResponse("Failed to synchronize hackathons.", err, 500, "SYNC_EXEC_ERROR");
  }
}

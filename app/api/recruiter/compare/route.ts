import { NextResponse } from "next/server";
import { requireRecruiterAuth } from "@/lib/auth/server";
import { DNA_NO_STORE_HEADERS } from "@/lib/dna/security-audit";
import { safeErrorResponse } from "@/lib/security/http-hardening";
import { compareCandidates, parseJDIntelligence, CandidateEvaluationSnapshot } from "@/lib/recruiter/decision-room-engine";

export async function POST(req: Request) {
  try {
    const authCheck = await requireRecruiterAuth(req);
    if (!authCheck.success) return authCheck.response;

    const body = await req.json();
    const { roleId, roleTitle = "Software Engineer", trackId = "general_swe", jdText = "", candidates = [] } = body;

    if (!Array.isArray(candidates) || candidates.length === 0) {
      return NextResponse.json(
        { success: false, error: "An array of candidates is required for comparison.", code: "INVALID_CANDIDATES" },
        { status: 400, headers: DNA_NO_STORE_HEADERS }
      );
    }

    const roleProfile = parseJDIntelligence(roleTitle, jdText, { trackId: trackId as any });
    if (roleId) roleProfile.roleId = roleId;

    const matrix = compareCandidates(candidates as CandidateEvaluationSnapshot[], roleProfile);

    return NextResponse.json({
      success: true,
      comparisonMatrix: matrix,
    }, { headers: DNA_NO_STORE_HEADERS });
  } catch (err: any) {
    return safeErrorResponse("Comparison failed.", err, 500, "COMPARE_ERROR");
  }
}


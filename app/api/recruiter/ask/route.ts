import { NextResponse } from "next/server";
import { requireRecruiterAuth, filterEntitiesByRecruiterOrg } from "@/lib/auth/server";
import { DNA_NO_STORE_HEADERS } from "@/lib/dna/security-audit";
import { safeErrorResponse } from "@/lib/security/http-hardening";
import { getAllRoles, getAllCandidates } from "@/lib/recruiter-store";
import { askRecruiterIntelligence } from "@/lib/recruiter/recruiter-intelligence";

export async function POST(req: Request) {
  try {
    const authCheck = await requireRecruiterAuth(req);
    if (!authCheck.success) return authCheck.response;

    const { question } = await req.json();

    if (!question || typeof question !== "string" || question.trim().length === 0) {
      return NextResponse.json({ error: "Question is required" }, { status: 400, headers: DNA_NO_STORE_HEADERS });
    }

    const [allRoles, allCandidates] = await Promise.all([
      getAllRoles(),
      getAllCandidates()
    ]);
    const roles = filterEntitiesByRecruiterOrg(allRoles as any[], authCheck.auth);
    const candidates = filterEntitiesByRecruiterOrg(allCandidates, authCheck.auth);

    const answer = askRecruiterIntelligence(question.trim(), candidates, roles as any);

    return NextResponse.json({
      success: true,
      answer,
    }, { headers: DNA_NO_STORE_HEADERS });
  } catch (err: any) {
    return safeErrorResponse("Failed to query recruiter intelligence.", err, 500, "RECRUITER_ASK_ERROR");
  }
}

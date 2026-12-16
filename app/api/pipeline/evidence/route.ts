import { NextResponse } from "next/server";
import { getEvidenceForCandidate, getCandidateDecisions } from "@/lib/evidence/storage";
import { requireStudentOwnership } from "@/lib/auth/server";
import { DNA_NO_STORE_HEADERS } from "@/lib/dna/security-audit";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const access = await requireStudentOwnership(req, searchParams.get("candidateId"));
    if (!access.ok) return access.response;
    const candidateId = access.studentId;

    const [evidence, decisions] = await Promise.all([
      getEvidenceForCandidate(candidateId),
      getCandidateDecisions(candidateId),
    ]);

    return NextResponse.json({
      success: true,
      candidateId,
      evidence,
      decisions,
    });
  } catch (err: any) {
    console.error("[pipeline/evidence] Error:", err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

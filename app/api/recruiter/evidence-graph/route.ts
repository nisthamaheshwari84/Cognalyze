import { NextResponse } from "next/server";
import { requireRecruiterAuth, isEntityOwnedByRecruiterOrg } from "@/lib/auth/server";
import { DNA_NO_STORE_HEADERS } from "@/lib/dna/security-audit";
import { getCandidateById, getRoleById } from "@/lib/recruiter-store";
import { buildEvidenceGraph } from "@/lib/ai/evidence-graph";

export async function POST(req: Request) {
  try {
    const authCheck = await requireRecruiterAuth(req);
    if (!authCheck.success) return authCheck.response;

    const { candidateId, roleId } = await req.json();
    if (!candidateId || !roleId) {
      return NextResponse.json({ success: false, error: "candidateId and roleId are required" }, { status: 400, headers: DNA_NO_STORE_HEADERS });
    }

    const [candidate, role] = await Promise.all([
      getCandidateById(candidateId),
      getRoleById(roleId)
    ]);

    if (!candidate || !isEntityOwnedByRecruiterOrg(candidate, authCheck.auth)) {
      return NextResponse.json({ success: false, error: "Candidate not found" }, { status: 404, headers: DNA_NO_STORE_HEADERS });
    }
    if (!role || !isEntityOwnedByRecruiterOrg(role as any, authCheck.auth)) {
      return NextResponse.json({ success: false, error: "Role not found" }, { status: 404, headers: DNA_NO_STORE_HEADERS });
    }

    const evidenceResult = buildEvidenceGraph(
      {
        id: candidate.id,
        name: candidate.name,
        resumeText: candidate.resumeText,
        githubData: candidate.githubData,
        studentProjects: candidate.studentProjects,
        hackathons: candidate.hackathonRecords,
        workSampleResults: candidate.workSampleResults,
        interviewNotes: candidate.interviewHistory?.questionHistory.reduce((acc, q) => {
          acc[q.requirementId] = {
            verified: q.competencyConfirmed ?? true,
            rating: q.rating ?? 7,
            transcriptQuote: q.verbatimQuote || q.candidateResponseSummary || ""
          };
          return acc;
        }, {} as Record<string, any>)
      },
      role
    );

    return NextResponse.json({
      success: true,
      candidateDNA: evidenceResult.candidateDNA,
      evidenceNodes: evidenceResult.nodes
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

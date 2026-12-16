import { NextResponse } from "next/server";
import { getDueForReviewProblems } from "@/lib/dsa-store";
import { requireStudentOwnership } from "@/lib/auth/server";
import { DNA_NO_STORE_HEADERS } from "@/lib/dna/security-audit";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const access = await requireStudentOwnership(req, searchParams.get("studentId"), {
      allowTestBypassWithoutCookie: true,
    });
    if (!access.ok) return access.response;
    const studentId = access.studentId;

    const dueProblems = await getDueForReviewProblems(studentId);
    return NextResponse.json(
      {
        student_id: studentId,
        due_count: dueProblems.length,
        problems: dueProblems
      },
      { headers: DNA_NO_STORE_HEADERS }
    );
  } catch (error: any) {
    console.error("GET /api/dsa/due-for-review error:", error);
    return NextResponse.json({ error: error.message || "Failed to fetch review problems" }, { status: 500 });
  }
}

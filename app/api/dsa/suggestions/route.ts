import { NextResponse } from "next/server";
import { getDifficultyAdaptiveSuggestions } from "@/lib/dsa-store";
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

    const suggestions = await getDifficultyAdaptiveSuggestions(studentId);
    return NextResponse.json(
      {
        student_id: studentId,
        suggestions_count: suggestions.length,
        suggestions
      },
      { headers: DNA_NO_STORE_HEADERS }
    );
  } catch (error: any) {
    console.error("GET /api/dsa/suggestions error:", error);
    return NextResponse.json({ error: error.message || "Failed to fetch suggestions" }, { status: 500 });
  }
}

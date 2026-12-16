import { NextResponse } from "next/server";
import { getStudentMentorContext } from "@/lib/mentor/ai-mentor-service";
import { requireStudentOwnership } from "@/lib/auth/server";
import { DNA_NO_STORE_HEADERS } from "@/lib/dna/security-audit";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const access = await requireStudentOwnership(req, searchParams.get("studentId"));
    if (!access.ok) return access.response;

    const context = getStudentMentorContext(access.studentId);

    return NextResponse.json({
      success: true,
      context
    }, { headers: DNA_NO_STORE_HEADERS });
  } catch (error: any) {
    console.error("[GET /api/student/ai-mentor/context] Error:", error?.message || error);
    return NextResponse.json(
      { error: "Failed to retrieve student mentor context." },
      { status: 500, headers: DNA_NO_STORE_HEADERS }
    );
  }
}

import { NextResponse } from "next/server";
import { getWeakTopics } from "@/lib/dsa-store";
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

    const weakTopics = await getWeakTopics(studentId);
    return NextResponse.json(
      {
        student_id: studentId,
        weak_topics_count: weakTopics.length,
        weak_topics: weakTopics.map(w => ({
          id: w.topic.id,
          name: w.topic.name,
          slug: w.topic.slug,
          solved_ratio_pct: w.solved_ratio,
          attempted_count: w.attempted_count
        }))
      },
      { headers: DNA_NO_STORE_HEADERS }
    );
  } catch (error: any) {
    console.error("GET /api/dsa/weak-topics error:", error);
    return NextResponse.json({ error: error.message || "Failed to fetch weak topics" }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { getDsaLearningAnalytics } from "@/lib/dsa-store";
import { getAuthenticatedContext } from "@/lib/auth/server";
import { DNA_NO_STORE_HEADERS } from "@/lib/dna/security-audit";

export async function GET(req: Request) {
  try {
    const auth = await getAuthenticatedContext(req as any);
    const { searchParams } = new URL(req.url);
    const reqId = searchParams.get("studentId");
    if (auth?.user?.id && reqId && reqId !== auth.user.id) {
      return NextResponse.json({ error: "FORBIDDEN" }, { status: 403, headers: DNA_NO_STORE_HEADERS });
    }
    const allowDemo = process.env.NODE_ENV !== "production" && reqId === "student-demo";
    const studentId = auth?.user?.id || (allowDemo ? "student-demo" : null);

    if (!studentId) {
      return NextResponse.json({
        student_id: "",
        total_problems_solved: 0,
        total_time_spent_minutes: 0,
        current_streak_days: 0,
        retention_health_score: 0,
        problems_due_for_review: 0,
        topic_mastery: []
      }, { headers: DNA_NO_STORE_HEADERS });
    }

    const analytics = await getDsaLearningAnalytics(studentId);
    return NextResponse.json({
      student_id: studentId,
      ...analytics
    }, { headers: DNA_NO_STORE_HEADERS });
  } catch (error: any) {
    console.error("GET /api/dsa/analytics error:", error?.message || error);
    return NextResponse.json({ error: "Failed to fetch analytics" }, { status: 500, headers: DNA_NO_STORE_HEADERS });
  }
}

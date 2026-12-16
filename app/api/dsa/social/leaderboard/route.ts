import { NextResponse } from "next/server";
import { getCollegeLeaderboard, getLeaderboardPreferences } from "@/lib/dsa-store";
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

    const [leaderboard, myPref] = await Promise.all([
      getCollegeLeaderboard(),
      getLeaderboardPreferences(studentId)
    ]);

    return NextResponse.json(
      {
        student_id: studentId,
        my_preference: myPref,
        is_opted_in: myPref.is_opted_in,
        leaderboard
      },
      { headers: DNA_NO_STORE_HEADERS }
    );
  } catch (error: any) {
    console.error("GET /api/dsa/social/leaderboard error:", error);
    return NextResponse.json({ error: error.message || "Failed to fetch leaderboard" }, { status: 500 });
  }
}

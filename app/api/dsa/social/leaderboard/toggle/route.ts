import { NextResponse } from "next/server";
import { updateLeaderboardPreference } from "@/lib/dsa-store";
import { requireStudentOwnership } from "@/lib/auth/server";
import { DNA_NO_STORE_HEADERS } from "@/lib/dna/security-audit";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const access = await requireStudentOwnership(req, body.studentId, {
      allowTestBypassWithoutCookie: true,
    });
    if (!access.ok) return access.response;
    const studentId = access.studentId;
    const { isOptedIn, displayHandle } = body;

    if (typeof isOptedIn !== "boolean") {
      return NextResponse.json({ error: "Missing boolean isOptedIn flag" }, { status: 400 });
    }

    const updated = await updateLeaderboardPreference(studentId, isOptedIn, displayHandle);
    return NextResponse.json({
      success: true,
      preference: updated
    });
  } catch (error: any) {
    console.error("POST /api/dsa/social/leaderboard/toggle error:", error);
    return NextResponse.json({ error: error.message || "Failed to update leaderboard preference" }, { status: 500 });
  }
}

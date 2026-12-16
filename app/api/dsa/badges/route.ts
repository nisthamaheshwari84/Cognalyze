import { NextResponse } from "next/server";
import { getStudentBadges, evaluateMilestoneBadges, BADGE_DEFINITIONS } from "@/lib/dsa-store";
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

    const earned = await evaluateMilestoneBadges(studentId);
    const earnedTypes = new Set(earned.map(b => b.badge_type));

    const catalog = BADGE_DEFINITIONS.map(badgeDef => ({
      ...badgeDef,
      is_earned: earnedTypes.has(badgeDef.type),
      earned_at: earned.find(b => b.badge_type === badgeDef.type)?.earned_at || null
    }));

    return NextResponse.json(
      {
        student_id: studentId,
        earned_count: earned.length,
        badges: catalog
      },
      { headers: DNA_NO_STORE_HEADERS }
    );
  } catch (error: any) {
    console.error("GET /api/dsa/badges error:", error);
    return NextResponse.json({ error: error.message || "Failed to fetch badges" }, { status: 500 });
  }
}

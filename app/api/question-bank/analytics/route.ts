import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/server";
import { getStudentIntelligenceProfile } from "@/lib/intelligence/student-intelligence";
import { computeStudentQuestionAnalytics } from "@/lib/question-bank/analytics-and-mocks";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const auth = await getAuthenticatedContext(req);
    if (!auth?.user?.id) {
      return NextResponse.json(
        { success: false, error: "UNAUTHORIZED", message: "Sign in required for Student Question Analytics." },
        { status: 401 }
      );
    }

    let targetRole: string | undefined;
    try {
      const dna = getStudentIntelligenceProfile(auth.user.id);
      if (dna?.intent?.primaryGoal) targetRole = dna.intent.primaryGoal;
    } catch {
      // Optional
    }

    const analytics = computeStudentQuestionAnalytics(auth.user.id, targetRole);
    return NextResponse.json({ success: true, analytics });
  } catch (error: any) {
    console.error("[api/question-bank/analytics] GET error:", error);
    return NextResponse.json({ success: false, error: "INTERNAL_ERROR", message: error.message }, { status: 500 });
  }
}

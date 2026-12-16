import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/server";
import { DNA_NO_STORE_HEADERS, recordDnaSecurityAudit } from "@/lib/dna/security-audit";
import { getUnifiedStudentIntelligence } from "@/lib/intelligence/unified-student-os";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const auth = await getAuthenticatedContext(req);
    if (!auth?.user?.id) {
      return NextResponse.json(
        { success: false, error: "UNAUTHORIZED", message: "Authentication required for Student Intelligence OS." },
        { status: 401, headers: DNA_NO_STORE_HEADERS }
      );
    }

    if (auth.user.accountType === "recruiter") {
      return NextResponse.json(
        { success: false, error: "FORBIDDEN", message: "Recruiter accounts cannot access private student intelligence directly." },
        { status: 403, headers: DNA_NO_STORE_HEADERS }
      );
    }

    const { searchParams } = new URL(req.url);
    const requestedId = searchParams.get("candidateId") || searchParams.get("studentId");
    if (requestedId && requestedId !== auth.user.id) {
      recordDnaSecurityAudit({
        userId: auth.user.id,
        actorId: auth.user.id,
        actorRole: "student",
        action: "CROSS_USER_ACCESS_DENIED",
        targetResource: `/api/student/intelligence-os?candidateId=${requestedId}`,
        outcome: "DENIED",
        details: "Blocked cross-student intelligence read attempt.",
      });
      return NextResponse.json(
        { success: false, error: "FORBIDDEN", message: "Cannot access another student's private Career Intelligence OS." },
        { status: 403, headers: DNA_NO_STORE_HEADERS }
      );
    }

    const intelligence = await getUnifiedStudentIntelligence(auth.user.id);
    return NextResponse.json(
      { success: true, intelligence },
      { headers: DNA_NO_STORE_HEADERS }
    );
  } catch (error: any) {
    console.error("[api/student/intelligence-os] GET error:", error);
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to load Student Intelligence OS." },
      { status: 500, headers: DNA_NO_STORE_HEADERS }
    );
  }
}

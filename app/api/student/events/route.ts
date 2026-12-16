import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/server";
import { DNA_NO_STORE_HEADERS, recordDnaSecurityAudit } from "@/lib/dna/security-audit";
import {
  publishStudentIntelligenceEvent,
  getUnifiedStudentIntelligence,
  StudentOSEventType,
} from "@/lib/intelligence/unified-student-os";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthenticatedContext(req);
    if (!auth?.user?.id) {
      return NextResponse.json(
        { success: false, error: "UNAUTHORIZED", message: "Sign in required to publish student events." },
        { status: 401, headers: DNA_NO_STORE_HEADERS }
      );
    }

    if (auth.user.accountType === "recruiter") {
      return NextResponse.json(
        { success: false, error: "FORBIDDEN", message: "Recruiters cannot mutate student events." },
        { status: 403, headers: DNA_NO_STORE_HEADERS }
      );
    }

    const body = await req.json();
    const requestedStudentId = body.studentId || body.candidateId || body.userId;
    if (requestedStudentId && requestedStudentId !== auth.user.id) {
      recordDnaSecurityAudit({
        userId: auth.user.id,
        actorId: auth.user.id,
        actorRole: "student",
        action: "CROSS_USER_ACCESS_DENIED",
        targetResource: "/api/student/events",
        outcome: "DENIED",
        details: `Blocked attempt to inject event for '${requestedStudentId}'.`,
      });
      return NextResponse.json(
        { success: false, error: "FORBIDDEN", message: "Cannot publish events for another student." },
        { status: 403, headers: DNA_NO_STORE_HEADERS }
      );
    }

    const eventType = body.eventType as StudentOSEventType | undefined;
    if (!eventType) {
      return NextResponse.json({ success: false, error: "Missing eventType" }, { status: 400, headers: DNA_NO_STORE_HEADERS });
    }

    const eventEntry = await publishStudentIntelligenceEvent({
      studentId: auth.user.id,
      eventType,
      sourceModule: String(body.sourceModule || "student_api"),
      idempotencyKey: typeof body.idempotencyKey === "string" ? body.idempotencyKey : undefined,
      payload: body.payload || {},
    });

    const intelligence = await getUnifiedStudentIntelligence(auth.user.id);

    return NextResponse.json(
      {
        success: true,
        message: eventEntry.summary,
        event: eventEntry,
        affectedModules: eventEntry.affectedModules,
        intelligence,
      },
      { headers: DNA_NO_STORE_HEADERS }
    );
  } catch (error: any) {
    console.error("POST /api/student/events error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to record student event" },
      { status: 500, headers: DNA_NO_STORE_HEADERS }
    );
  }
}

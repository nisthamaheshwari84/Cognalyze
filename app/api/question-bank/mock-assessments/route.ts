import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/server";
import {
  createCompanyMockAssessment,
  listStudentMockAssessments,
  submitMockAssessmentAttempt,
} from "@/lib/question-bank/analytics-and-mocks";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const auth = await getAuthenticatedContext(req);
    if (!auth?.user?.id) {
      return NextResponse.json(
        { success: false, error: "UNAUTHORIZED", message: "Sign in required for Mock Assessments." },
        { status: 401 }
      );
    }

    const mocks = listStudentMockAssessments(auth.user.id);
    return NextResponse.json({ success: true, mocks });
  } catch (error: any) {
    console.error("[api/question-bank/mock-assessments] GET error:", error);
    return NextResponse.json({ success: false, error: "INTERNAL_ERROR", message: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthenticatedContext(req);
    if (!auth?.user?.id) {
      return NextResponse.json(
        { success: false, error: "UNAUTHORIZED", message: "Sign in required." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const action = String(body.action || "create");

    if (action === "submit") {
      const mockId = String(body.mockId || "");
      const answers = Array.isArray(body.answers) ? body.answers : [];
      const submitted = await submitMockAssessmentAttempt(auth.user.id, mockId, answers);
      if (!submitted) {
        return NextResponse.json(
          { success: false, error: "NOT_FOUND_OR_FORBIDDEN", message: "Mock assessment not found or belongs to another student." },
          { status: 404 }
        );
      }
      return NextResponse.json({ success: true, mock: submitted });
    }

    const mock = createCompanyMockAssessment(auth.user.id, {
      companyName: body.companyName || undefined,
      roleName: body.roleName || undefined,
      domainFocus: body.domainFocus || undefined,
      questionCount: Number(body.questionCount || 5),
      durationMinutes: Number(body.durationMinutes || 45),
    });

    return NextResponse.json({ success: true, mock }, { status: 201 });
  } catch (error: any) {
    console.error("[api/question-bank/mock-assessments] POST error:", error);
    return NextResponse.json({ success: false, error: "INTERNAL_ERROR", message: error.message }, { status: 500 });
  }
}

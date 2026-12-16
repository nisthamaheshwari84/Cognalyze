import { NextRequest, NextResponse } from "next/server";
import { createSession } from "@/lib/auth/store";
import { isTestRuntime } from "@/lib/env";
import {
  enforceApiRateLimit,
  getAuthCookieOptions,
  isProductionRuntime,
  safeErrorResponse,
} from "@/lib/security/http-hardening";

const DEMO_STUDENT_USER_ID = "u-student-sample-001";
const DEMO_NISTHA_USER_ID = "u-student-sample-002";
const DEMO_RECRUITER_USER_ID = "u-recruiter-demo-001";

export async function POST(req: NextRequest) {
  try {
    const limited = enforceApiRateLimit(req, "demo-login", 20, 60);
    if (limited) return limited;

    const body = await req.json();
    const { role } = body;

    if (role !== "student" && role !== "recruiter" && role !== "nistha") {
      return NextResponse.json({ error: "Invalid demo role." }, { status: 400 });
    }

    if (role === "nistha" && isProductionRuntime() && !isTestRuntime()) {
      return NextResponse.json(
        { error: "Founder preview account is disabled in live production. Use Sample Student demo." },
        { status: 403 }
      );
    }

    const effectiveRole: "student" | "recruiter" = role === "recruiter" ? "recruiter" : "student";
    const userId = role === "recruiter"
      ? DEMO_RECRUITER_USER_ID
      : (role === "nistha" ? DEMO_NISTHA_USER_ID : DEMO_STUDENT_USER_ID);

    const session = createSession(userId, effectiveRole);

    const nextUrl = effectiveRole === "student" ? "/student/dashboard" : "/recruiter/dashboard";

    const res = NextResponse.json({
      success: true,
      demo: true,
      role: effectiveRole,
      userId,
      nextUrl
    });

    res.cookies.set("cognalyze_session", session.token, getAuthCookieOptions(60 * 60 * 24, true));
    res.cookies.set("cognalyze_role", effectiveRole, getAuthCookieOptions(60 * 60 * 24, false));

    return res;
  } catch (err: any) {
    return safeErrorResponse("Failed to initialize demo session.", err, 500, "DEMO_LOGIN_ERROR");
  }
}

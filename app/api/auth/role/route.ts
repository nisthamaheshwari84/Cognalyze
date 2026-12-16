import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/server";
import { getAuthCookieOptions, safeErrorResponse } from "@/lib/security/http-hardening";

export async function GET(req: NextRequest) {
  const auth = await getAuthenticatedContext(req);
  if (auth) {
    return NextResponse.json({ authenticated: true, role: auth.user.accountType });
  }
  return NextResponse.json({ authenticated: false, role: "student" });
}

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthenticatedContext(req);
    if (!auth?.user) {
      return NextResponse.json(
        { success: false, error: "Authentication required to set active role preference." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const requestedRole = body.role;

    if (!["student", "recruiter"].includes(requestedRole)) {
      return NextResponse.json({ error: "Invalid role specified" }, { status: 400 });
    }

    if (auth.user.accountType !== requestedRole) {
      return NextResponse.json({
        success: false,
        error: "Role preference must match your authenticated account type.",
        requiresAuth: true
      }, { status: 403 });
    }

    const res = NextResponse.json({
      success: true,
      role: auth.user.accountType,
      authenticated: true
    });

    res.cookies.set("cognalyze_role", auth.user.accountType, getAuthCookieOptions(60 * 60 * 24 * 30, false));
    return res;
  } catch (err: any) {
    return safeErrorResponse("Failed to set role.", err, 500, "ROLE_SET_ERROR");
  }
}

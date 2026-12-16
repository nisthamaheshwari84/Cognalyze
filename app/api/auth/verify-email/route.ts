import { NextRequest, NextResponse } from "next/server";
import { verifyCode } from "@/lib/auth/security";
import {
  getPendingVerificationByUserId,
  incrementVerificationAttempt,
  markEmailVerified,
  getUserById,
  getSessionByToken,
  createSession,
  syncStoreWithCloud,
  saveStoreToCloud
} from "@/lib/auth/store";
import { isTestRuntime } from "@/lib/env";
import {
  enforceApiRateLimit,
  getAuthCookieOptions,
  safeErrorResponse,
  verifyPendingVerificationToken,
} from "@/lib/security/http-hardening";

export async function POST(req: NextRequest) {
  try {
    const rateLimited = enforceApiRateLimit(req, "verify-email", 15, 15 * 60);
    if (rateLimited) return rateLimited;

    const body = await req.json();
    const { code, userId: explicitUserId } = body;

    // Sync cloud store first
    await syncStoreWithCloud();

    // 1. Resolve User ID strictly from session or signed pending-verification cookie
    // (explicit body.userId allowed only in test runtime or when matching cookie identity)
    let userId: string | undefined;
    const sessionToken = req.cookies.get("cognalyze_session")?.value;
    if (sessionToken) {
      const session = getSessionByToken(sessionToken);
      if (session) userId = session.userId;
    }
    if (!userId) {
      const pendingToken = req.cookies.get("cognalyze_verify_pending")?.value;
      const pendingClaims = verifyPendingVerificationToken(pendingToken);
      if (pendingClaims) userId = pendingClaims.userId;
    }
    if (!userId && isTestRuntime() && typeof explicitUserId === "string" && explicitUserId) {
      userId = explicitUserId;
    }
    if (explicitUserId && userId && explicitUserId !== userId) {
      return NextResponse.json({ error: "Forbidden user verification target." }, { status: 403 });
    }

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized session. Please sign in." }, { status: 401 });
    }

    const user = getUserById(userId);
    if (!user) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    // 2. Fetch pending verification
    const pending = getPendingVerificationByUserId(userId);
    if (!pending) {
      return NextResponse.json(
        { error: "No active verification code found or code has expired. Please request a new one." },
        { status: 400 }
      );
    }

    // Check expiration
    if (new Date(pending.expiresAt).getTime() < Date.now()) {
      return NextResponse.json(
        { error: "This code has expired. Request a new one." },
        { status: 400 }
      );
    }

    // 3. Rate limit attempt check
    const { attemptsExceeded, attemptsLeft } = incrementVerificationAttempt(pending.id);
    if (attemptsExceeded) {
      return NextResponse.json(
        { error: "Too many failed attempts. That code is no longer valid. Request a new one." },
        { status: 429 }
      );
    }

    // 4. Validate Code
    const cleanCode = (code || "").trim();
    const isValid = verifyCode(cleanCode, pending.codeHash);
    if (!isValid) {
      return NextResponse.json(
        {
          error: attemptsLeft > 0
            ? `Incorrect verification code. ${attemptsLeft} attempt${attemptsLeft === 1 ? "" : "s"} remaining.`
            : "Incorrect verification code.",
          attemptsLeft
        },
        { status: 400 }
      );
    }

    // 5. Success: Promote status
    markEmailVerified(pending.id);
    await saveStoreToCloud();

    // Compute next URL based on account type
    const nextUrl = user.accountType === "student"
      ? "/student/dashboard"
      : "/recruiter/organization/setup";

    const session = createSession(user.id, user.accountType);

    const res = NextResponse.json({
      success: true,
      email: user.email,
      accountType: user.accountType,
      user: {
        id: user.id,
        email: user.email,
        accountType: user.accountType,
      },
      status: user.accountType === "student" ? "ACTIVE" : "ORGANIZATION_PENDING",
      nextUrl
    });

    res.cookies.set("cognalyze_session", session.token, getAuthCookieOptions(30 * 24 * 60 * 60, true));

    res.cookies.set("cognalyze_role", user.accountType, getAuthCookieOptions(30 * 24 * 60 * 60, false));
    res.cookies.delete("cognalyze_verify_pending");

    return res;
  } catch (err: any) {
    return safeErrorResponse("Failed to verify email.", err, 500, "VERIFY_EMAIL_ERROR");
  }
}

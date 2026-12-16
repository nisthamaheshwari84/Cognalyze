import { NextRequest, NextResponse } from "next/server";
import {
  findUserByConnectedAccount,
  getUserByEmail,
  createUser,
  addConnectedAccount,
  createSession,
  getStudentProfileByUserId,
  createAccountLinkingProof,
  updateConnectedAccountToken
} from "@/lib/auth/store";
import { isTestRuntime } from "@/lib/env";
import {
  enforceApiRateLimit,
  getAuthCookieOptions,
  isProductionRuntime,
  safeErrorResponse,
} from "@/lib/security/http-hardening";

async function verifyGitHubTokenIdentity(accessToken: string): Promise<{ id: string; email: string } | null> {
  try {
    const userRes = await fetch("https://api.github.com/user", {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/vnd.github+json",
      },
      signal: AbortSignal.timeout(4000),
    });
    if (!userRes.ok) return null;
    const ghUser = await userRes.json();
    let verifiedEmail = typeof ghUser?.email === "string" ? ghUser.email : "";
    if (!verifiedEmail) {
      const emailRes = await fetch("https://api.github.com/user/emails", {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/vnd.github+json",
        },
        signal: AbortSignal.timeout(4000),
      });
      if (emailRes.ok) {
        const emails = await emailRes.json();
        const primary = Array.isArray(emails)
          ? emails.find((e: any) => e.verified && e.primary) || emails.find((e: any) => e.verified)
          : null;
        verifiedEmail = primary?.email || "";
      }
    }
    if (!ghUser?.id || !verifiedEmail) return null;
    return { id: String(ghUser.id), email: verifiedEmail.toLowerCase().trim() };
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  try {
    const limited = enforceApiRateLimit(req, "oauth", 15, 15 * 60);
    if (limited) return limited;

    const body = await req.json();
    let { provider, providerUserId, providerEmail, accessToken, tokenScope } = body;

    if (!provider || (provider !== "github" && provider !== "linkedin")) {
      return NextResponse.json({ error: "Invalid OAuth provider." }, { status: 400 });
    }

    // Production Fail-Closed Guard: NEVER trust self-asserted client OAuth claims in production without provider token verification
    if (isProductionRuntime() && !isTestRuntime()) {
      if (provider === "github" && typeof accessToken === "string" && accessToken.trim().length > 10) {
        const verifiedGh = await verifyGitHubTokenIdentity(accessToken.trim());
        if (!verifiedGh) {
          return NextResponse.json(
            { error: "Unable to verify GitHub OAuth token.", code: "OAUTH_VERIFICATION_FAILED" },
            { status: 401 }
          );
        }
        providerUserId = verifiedGh.id;
        providerEmail = verifiedGh.email;
      } else {
        return NextResponse.json(
          {
            error: "Verified OAuth callback token is required in production. Please use email sign-in or verified OAuth flow.",
            code: "OAUTH_VERIFICATION_REQUIRED",
          },
          { status: 403 }
        );
      }
    }

    if (!providerUserId || !providerEmail) {
      return NextResponse.json({ error: "Missing OAuth credentials payload." }, { status: 400 });
    }

    const normalizedEmail = providerEmail.toLowerCase().trim();

    // 1. Check if this exact provider account is already connected to an existing user
    const existingLinkedUser = findUserByConnectedAccount(provider, providerUserId);
    if (existingLinkedUser) {
      if (accessToken) {
        updateConnectedAccountToken(existingLinkedUser.id, provider, accessToken, tokenScope);
      }
      const studentProfile = getStudentProfileByUserId(existingLinkedUser.id);
      const session = createSession(existingLinkedUser.id, existingLinkedUser.accountType);

      const nextUrl = "/student/dashboard";

      const res = NextResponse.json({
        status: "AUTHENTICATED",
        user: {
          id: existingLinkedUser.id,
          email: existingLinkedUser.email,
          accountType: existingLinkedUser.accountType
        },
        profile: studentProfile,
        nextUrl
      });

      res.cookies.set("cognalyze_session", session.token, getAuthCookieOptions(30 * 24 * 60 * 60, true));
      res.cookies.set("cognalyze_role", existingLinkedUser.accountType, getAuthCookieOptions(30 * 24 * 60 * 60, false));

      return res;
    }

    // 2. Check if an account exists with the same email (Account Linking Detection)
    const existingEmailUser = getUserByEmail(normalizedEmail);
    if (existingEmailUser) {
      const studentProfile = getStudentProfileByUserId(existingEmailUser.id);
      const linkingProof = createAccountLinkingProof({
        userId: existingEmailUser.id,
        provider,
        providerUserId,
        providerEmail: normalizedEmail
      });

      return NextResponse.json({
        status: "LINK_CONFIRMATION_REQUIRED",
        message: "We found an existing Cognalyze account associated with this email.",
        existingUser: {
          id: existingEmailUser.id,
          email: existingEmailUser.email,
          accountType: existingEmailUser.accountType,
          username: studentProfile?.username || null,
          fullName: studentProfile?.fullName || null
        },
        provider,
        providerUserId,
        providerEmail: normalizedEmail,
        linkingProof
      });
    }

    // 3. New User Registration via OAuth (Pre-verified email from provider)
    const newUser = createUser({
      email: normalizedEmail,
      passwordHash: null,
      passwordSalt: null,
      accountType: "student",
      status: "ACTIVE" // OAuth emails are verified by provider
    });

    // Connect the OAuth account
    addConnectedAccount({
      userId: newUser.id,
      provider,
      providerUserId,
      providerEmail: normalizedEmail,
      accessToken,
      tokenScope
    });

    const session = createSession(newUser.id, "student");

    const res = NextResponse.json({
      status: "AUTHENTICATED",
      user: {
        id: newUser.id,
        email: newUser.email,
        accountType: newUser.accountType
      },
      profile: null,
      nextUrl: "/student/dashboard"
    });

    res.cookies.set("cognalyze_session", session.token, getAuthCookieOptions(30 * 24 * 60 * 60, true));
    res.cookies.set("cognalyze_role", "student", getAuthCookieOptions(30 * 24 * 60 * 60, false));

    return res;
  } catch (err: any) {
    return safeErrorResponse("OAuth processing failed.", err, 500, "OAUTH_ERROR");
  }
}

import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/server";
import {
  COOKIE_CONSENT_COOKIE_NAME,
  defaultCookiePreferences,
  getCookiePreferences,
  getEmailPreferences,
  setMarketingEmailOptIn,
  updateCookiePreferences,
} from "@/lib/privacy/preferences-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await getAuthenticatedContext(req);
  const subjectId = auth?.user?.id || "anon";

  let cookiePrefs = auth?.user?.id ? getCookiePreferences(subjectId) : defaultCookiePreferences();
  const rawCookie = req.cookies.get(COOKIE_CONSENT_COOKIE_NAME)?.value;
  if (rawCookie) {
    try {
      const parsed = JSON.parse(rawCookie);
      if (parsed && typeof parsed.decisionMade === "boolean") {
        cookiePrefs = {
          essential: true,
          functional: Boolean(parsed.functional),
          analytics: Boolean(parsed.analytics),
          policyVersion: String(parsed.policyVersion || cookiePrefs.policyVersion),
          decisionMade: parsed.decisionMade,
          decisionAction: parsed.decisionAction || "customized",
          updatedAt: parsed.updatedAt || cookiePrefs.updatedAt,
        };
      }
    } catch {
      // Malformed cookie falls back to non-consented default
    }
  }

  const emailPrefs = auth?.user?.email ? getEmailPreferences(auth.user.email) : null;

  return NextResponse.json({
    success: true,
    authenticated: Boolean(auth?.user?.id),
    cookiePreferences: cookiePrefs,
    emailPreferences: emailPrefs,
  });
}

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthenticatedContext(req);
    const body = await req.json().catch(() => ({}));
    const subjectId = auth?.user?.id || "anon";

    let cookiePreferences = getCookiePreferences(subjectId);
    if (body.cookieAction) {
      cookiePreferences = updateCookiePreferences(subjectId, {
        action: body.cookieAction,
        functional: body.functional,
        analytics: body.analytics,
      });
    }

    let emailPreferences = auth?.user?.email ? getEmailPreferences(auth.user.email) : null;
    if (typeof body.marketingEmailsOptIn === "boolean") {
      if (!auth?.user?.email) {
        return NextResponse.json(
          { success: false, error: "Sign in required to change account email preferences." },
          { status: 401 }
        );
      }
      emailPreferences = setMarketingEmailOptIn(auth.user.email, body.marketingEmailsOptIn);
    }

    const res = NextResponse.json({
      success: true,
      cookiePreferences,
      emailPreferences,
    });

    if (body.cookieAction) {
      res.cookies.set(COOKIE_CONSENT_COOKIE_NAME, JSON.stringify(cookiePreferences), {
        path: "/",
        maxAge: 60 * 60 * 24 * 180, // 180 days
        sameSite: "lax",
        httpOnly: false, // Read by client banner only to hide banner after valid explicit decision
        secure: process.env.NODE_ENV === "production",
      });
    }

    return res;
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message || "Failed to update preferences" }, { status: 500 });
  }
}

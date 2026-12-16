import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/server";
import {
  setMarketingEmailOptIn,
  verifyUnsubscribeToken,
} from "@/lib/privacy/preferences-service";
import { escapeHtml } from "@/lib/security/http-hardening";

export const dynamic = "force-dynamic";

/**
 * One-click signed GET unsubscribe link included inside optional marketing emails.
 * Never suppresses essential transactional security/OTP emails.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const token = searchParams.get("token") || "";
  const verifiedEmail = verifyUnsubscribeToken(token);

  if (!verifiedEmail) {
    return new NextResponse(
      "<!doctype html><html><body style='font-family:sans-serif;padding:40px;max-width:560px;margin:auto'><h2>Invalid or Expired Unsubscribe Link</h2><p>Please sign in and update your communication settings in your Privacy & Trust dashboard.</p></body></html>",
      { status: 400, headers: { "Content-Type": "text/html; charset=utf-8" } }
    );
  }

  const prefs = setMarketingEmailOptIn(verifiedEmail, false);

  return new NextResponse(
    `<!doctype html><html><body style="font-family:sans-serif;padding:40px;max-width:560px;margin:auto;color:#111827"><h2>Unsubscribed Successfully</h2><p><strong>${escapeHtml(prefs.email)}</strong> has been immediately opted out of optional Cognalyze promotional and product update emails.</p><p style="color:#6B7280;font-size:14px">Essential transactional emails (6-digit login verification codes, password resets, and security alerts) remain enabled for account protection.</p></body></html>`,
    { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }
  );
}

/**
 * Authenticated programmatic unsubscribe endpoint or List-Unsubscribe-Post handler.
 */
export async function POST(req: NextRequest) {
  const auth = await getAuthenticatedContext(req);
  const body = await req.json().catch(() => ({}));
  const tokenEmail = typeof body.token === "string" ? verifyUnsubscribeToken(body.token) : null;

  const targetEmail = tokenEmail || auth?.user?.email;
  if (!targetEmail) {
    return NextResponse.json(
      { success: false, error: "UNAUTHORIZED", message: "Valid unsubscribe token or authenticated session required." },
      { status: 401 }
    );
  }

  const prefs = setMarketingEmailOptIn(targetEmail, false);
  return NextResponse.json({
    success: true,
    message: "Unsubscribed from promotional/marketing emails. Security & transactional OTP emails remain active.",
    emailPreferences: prefs,
  });
}

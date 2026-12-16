import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { getUserByEmail, createPasswordResetToken, syncStoreWithCloud, saveStoreToCloud } from "@/lib/auth/store";
import { sendPasswordResetEmail } from "@/lib/email/email-service";
import { supabase } from "@/lib/supabase";
import { enforceApiRateLimit, getTrustedPublicOrigin, safeErrorResponse } from "@/lib/security/http-hardening";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email } = body;

    if (!email || typeof email !== "string" || !email.includes("@")) {
      return NextResponse.json({ error: "Please provide a valid email address." }, { status: 400 });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const ipLimit = enforceApiRateLimit(req, "forgot-pw-ip", 15, 15 * 60);
    if (ipLimit) return ipLimit;
    const emailLimit = enforceApiRateLimit(req, "forgot-pw-email", 5, 15 * 60, normalizedEmail);
    if (emailLimit) return emailLimit;

    // Sync cloud store first
    await syncStoreWithCloud();

    // Prevent Host / X-Forwarded-Host header poisoning by strictly using verified server origin
    const baseUrl = getTrustedPublicOrigin();

    // 1. Supabase Auth native password reset
    try {
      await supabase.auth.resetPasswordForEmail(normalizedEmail, {
        redirectTo: `${baseUrl}/reset-password`
      });
    } catch (sbErr) {
      console.warn("Supabase resetPasswordForEmail note:", sbErr);
    }

    // 2. Cognalyze secure reset token flow
    const user = getUserByEmail(normalizedEmail);
    if (user) {
      // Generate cryptographically secure reset token
      const rawToken = crypto.randomBytes(32).toString("hex");
      const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");

      createPasswordResetToken(user.id, user.email, tokenHash);
      await saveStoreToCloud();

      const resetUrl = `${baseUrl}/reset-password?token=${rawToken}`;

      try {
        await sendPasswordResetEmail(user.email, resetUrl, user.fullName);
      } catch (err: any) {
        console.error("Failed to send password reset email:", err?.message || err);
      }
    }

    return NextResponse.json({
      success: true,
      message: "If an account exists with this email, a password reset link has been sent. Please check your inbox and spam folder."
    });
  } catch (err: any) {
    return safeErrorResponse("Something went wrong. Please try again.", err, 500, "FORGOT_PASSWORD_ERROR");
  }
}

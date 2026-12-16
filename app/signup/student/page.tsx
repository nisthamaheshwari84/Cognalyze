"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { generateSecureId } from "@/lib/crypto-utils";

export default function StudentSignupPage() {
  const router = useRouter();
  const [method, setMethod] = useState<"choice" | "email">("choice");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [confirmMinimumAge, setConfirmMinimumAge] = useState(false);
  const [acceptLegalTerms, setAcceptLegalTerms] = useState(false);
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [existingState, setExistingState] = useState<"EXISTS" | "UNVERIFIED" | null>(null);
  const [unverifiedUserId, setUnverifiedUserId] = useState<string | null>(null);

  // Account Linking Modal State
  const [linkingData, setLinkingData] = useState<{
    existingUser: any;
    provider: string;
    providerUserId: string;
    providerEmail: string;
    linkingProof?: string;
  } | null>(null);
  const [linkingLoading, setLinkingLoading] = useState(false);

  const handleEmailSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setExistingState(null);

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    if (!confirmMinimumAge) {
      setError("Please confirm you are at least 18 years old to register.");
      return;
    }

    if (!acceptLegalTerms) {
      setError("Please accept the Terms of Service and Privacy Policy to continue.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          password,
          confirmPassword,
          accountType: "student",
          confirmMinimumAge,
          acceptLegalTerms,
          marketingOptIn
        })
      });

      const data = await res.json();
      if (!res.ok) {
        if (data.code === "ACCOUNT_EXISTS") {
          setExistingState("EXISTS");
          throw new Error("An account already exists with this email.");
        }
        if (data.code === "ACCOUNT_EXISTS_UNVERIFIED") {
          setExistingState("UNVERIFIED");
          setUnverifiedUserId(data.userId || null);
          throw new Error("Your account exists but your email hasn't been verified yet.");
        }
        throw new Error(data.error || "Failed to create student account.");
      }

      router.push(data.nextUrl || "/verify-email?role=student");
    } catch (err: any) {
      setError(err.message || "An error occurred during registration.");
    } finally {
      setLoading(false);
    }
  };

  const handleResendForUnverified = async () => {
    setResending(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/resend-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: unverifiedUserId })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to resend verification code.");
      router.push("/verify-email?role=student");
    } catch (err: any) {
      setError(err.message || "Failed to resend verification code.");
    } finally {
      setResending(false);
    }
  };

  const handleOAuth = async (provider: "github" | "linkedin") => {
    setError(null);
    setExistingState(null);
    setOauthLoading(provider);

    try {
      const providerUserId = generateSecureId(`${provider}_std`, 9);
      const providerEmail = email.trim() || `candidate_${generateSecureId("", 6)}@gmail.com`;

      const res = await fetch("/api/auth/oauth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          providerUserId,
          providerEmail,
          providerName: fullName.trim() || "Student Builder"
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "OAuth sign up failed.");

      if (data.status === "LINK_CONFIRMATION_REQUIRED") {
        setLinkingData({
          existingUser: data.existingUser,
          provider: data.provider,
          providerUserId: data.providerUserId,
          providerEmail: data.providerEmail,
          linkingProof: data.linkingProof
        });
      } else {
        router.push(data.nextUrl || "/student/onboarding");
      }
    } catch (err: any) {
      setError(err.message || "Failed to authenticate with third-party provider.");
    } finally {
      setOauthLoading(null);
    }
  };

  const handleConfirmLink = async () => {
    if (!linkingData) return;
    setLinkingLoading(true);

    try {
      const res = await fetch("/api/auth/link-account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: linkingData.existingUser.id,
          provider: linkingData.provider,
          providerUserId: linkingData.providerUserId,
          providerEmail: linkingData.providerEmail,
          linkingProof: (linkingData as any).linkingProof
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to link account.");

      router.push(data.nextUrl || "/student/dashboard");
    } catch (err: any) {
      setError(err.message || "Failed to link account.");
    } finally {
      setLinkingLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundColor: "#F6F5F1",
        color: "#17191C",
        fontFamily: "var(--font-inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif)",
      }}
      className="flex flex-col justify-center items-center px-4 sm:px-6 py-12 relative overflow-hidden"
    >
      <div className="w-full max-w-md relative z-10 space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <Link
            href="/signup"
            style={{ color: "#356AE6" }}
            className="inline-block text-xs font-mono font-semibold hover:underline transition-colors mb-1"
          >
            ← Back to choices
          </Link>
          <h1
            style={{ color: "#162A43" }}
            className="text-2xl sm:text-3xl font-bold tracking-tight"
          >
            Create your student profile
          </h1>
          <p style={{ color: "#667085" }} className="text-xs sm:text-sm">
            Build proof. Connect repositories. Discover matched opportunities.
          </p>
        </div>

        {/* Card */}
        <div
          style={{
            backgroundColor: "#FFFFFF",
            borderColor: "#E4E1DA",
            boxShadow: "0 4px 20px rgba(22, 42, 67, 0.06)",
          }}
          className="rounded-xl border p-6 sm:p-8 space-y-6"
        >
          {error && !existingState && (
            <div
              style={{
                backgroundColor: "#FDF2F2",
                borderColor: "#F8C8C8",
                color: "#C24141",
              }}
              className="p-3.5 rounded-lg border text-xs leading-relaxed"
            >
              {error}
            </div>
          )}

          {/* Section 5: Specific Existing Email State Cards */}
          {existingState === "EXISTS" && (
            <div
              style={{
                backgroundColor: "#EFF4FE",
                borderColor: "#D2E0FB",
                color: "#162A43",
              }}
              className="p-4 rounded-xl border space-y-3 text-xs"
            >
              <div className="font-bold flex items-center gap-1.5 text-sm text-[#1E40AF]">
                <span>ℹ️</span> An account already exists with this email.
              </div>
              <p className="text-slate-600 leading-relaxed">
                You already have a Cognalyze account registered with <strong>{email}</strong>. Please sign in to access your profile or reset your password if you forgot it.
              </p>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => router.push("/login")}
                  style={{
                    backgroundColor: "#356AE6",
                    color: "#FFFFFF",
                  }}
                  className="flex-1 py-2 px-3 rounded-lg hover:bg-[#2858C7] text-xs font-semibold shadow-sm transition-colors cursor-pointer"
                >
                  Sign in instead
                </button>
                <button
                  type="button"
                  onClick={() => router.push("/forgot-password")}
                  style={{
                    backgroundColor: "#FFFFFF",
                    borderColor: "#D2E0FB",
                    color: "#1E40AF",
                  }}
                  className="py-2 px-3 rounded-lg border hover:bg-slate-50 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
            </div>
          )}

          {existingState === "UNVERIFIED" && (
            <div
              style={{
                backgroundColor: "#FFFBEB",
                borderColor: "#FDE68A",
                color: "#92400E",
              }}
              className="p-4 rounded-xl border space-y-3 text-xs"
            >
              <div className="font-bold flex items-center gap-1.5 text-sm text-[#B45309]">
                <span>⚠️</span> Email verification pending
              </div>
              <p className="text-amber-800 leading-relaxed">
                Your account exists with <strong>{email}</strong>, but your email address hasn&apos;t been verified yet.
              </p>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => router.push("/verify-email?role=student")}
                  style={{
                    backgroundColor: "#D97706",
                    color: "#FFFFFF",
                  }}
                  className="flex-1 py-2 px-3 rounded-lg hover:bg-[#B45309] text-xs font-semibold shadow-sm transition-colors cursor-pointer"
                >
                  Continue verification
                </button>
                <button
                  type="button"
                  onClick={handleResendForUnverified}
                  disabled={resending}
                  style={{
                    backgroundColor: "#FFFFFF",
                    borderColor: "#FDE68A",
                    color: "#92400E",
                  }}
                  className="py-2 px-3 rounded-lg border hover:bg-amber-50 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                >
                  {resending ? "Sending..." : "Resend code"}
                </button>
              </div>
            </div>
          )}

          {method === "choice" ? (
            <div className="space-y-3">
              <button
                id="student-oauth-github"
                type="button"
                onClick={() => handleOAuth("github")}
                disabled={oauthLoading !== null}
                style={{
                  backgroundColor: "#FFFFFF",
                  borderColor: "#E4E1DA",
                  color: "#17191C",
                }}
                className="w-full py-2.5 px-4 rounded-lg hover:bg-[#F6F5F1] border text-xs font-semibold flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
                </svg>
                <span>{oauthLoading === "github" ? "Connecting GitHub..." : "Continue with GitHub"}</span>
              </button>

              <button
                id="student-oauth-linkedin"
                type="button"
                onClick={() => handleOAuth("linkedin")}
                disabled={oauthLoading !== null}
                style={{
                  backgroundColor: "#FFFFFF",
                  borderColor: "#E4E1DA",
                  color: "#17191C",
                }}
                className="w-full py-2.5 px-4 rounded-lg hover:bg-[#F6F5F1] border text-xs font-semibold flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
              >
                <svg className="w-4 h-4 text-[#0a66c2]" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z"/>
                </svg>
                <span>{oauthLoading === "linkedin" ? "Continue with LinkedIn..." : "Continue with LinkedIn"}</span>
              </button>

              <div className="relative my-4">
                <div className="absolute inset-0 flex items-center">
                  <div style={{ borderColor: "#E4E1DA" }} className="w-full border-t" />
                </div>
                <div className="relative flex justify-center text-xs uppercase font-mono">
                  <span style={{ backgroundColor: "#FFFFFF", color: "#667085" }} className="px-3">
                    Or
                  </span>
                </div>
              </div>

              <button
                id="student-email-choice-btn"
                type="button"
                onClick={() => setMethod("email")}
                style={{
                  backgroundColor: "#356AE6",
                  color: "#FFFFFF",
                }}
                className="w-full py-2.5 px-4 rounded-lg hover:bg-[#2858C7] text-xs font-semibold shadow-sm transition-colors cursor-pointer"
              >
                Continue with Email
              </button>
            </div>
          ) : (
            <form onSubmit={handleEmailSignup} className="space-y-4">
              <div>
                <label
                  style={{ color: "#162A43" }}
                  className="block text-xs font-semibold mb-1.5"
                >
                  Full name
                </label>
                <input
                  id="student-fullname"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Rahul Sharma"
                  required
                  style={{
                    backgroundColor: "#FAFAF8",
                    borderColor: "#E4E1DA",
                    color: "#17191C",
                  }}
                  className="w-full px-3.5 py-2.5 rounded-lg border placeholder-slate-400 text-sm focus:outline-none focus:border-[#356AE6] transition-colors"
                />
              </div>

              <div>
                <label
                  style={{ color: "#162A43" }}
                  className="block text-xs font-semibold mb-1.5"
                >
                  Email address
                </label>
                <input
                  id="student-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. rahul@example.com"
                  required
                  style={{
                    backgroundColor: "#FAFAF8",
                    borderColor: "#E4E1DA",
                    color: "#17191C",
                  }}
                  className="w-full px-3.5 py-2.5 rounded-lg border placeholder-slate-400 text-sm focus:outline-none focus:border-[#356AE6] transition-colors"
                />
              </div>

              <div>
                <label
                  style={{ color: "#162A43" }}
                  className="block text-xs font-semibold mb-1.5"
                >
                  Password (min 8 characters)
                </label>
                <input
                  id="student-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  minLength={8}
                  required
                  style={{
                    backgroundColor: "#FAFAF8",
                    borderColor: "#E4E1DA",
                    color: "#17191C",
                  }}
                  className="w-full px-3.5 py-2.5 rounded-lg border placeholder-slate-400 text-sm focus:outline-none focus:border-[#356AE6] transition-colors"
                />
              </div>

              <div>
                <label
                  style={{ color: "#162A43" }}
                  className="block text-xs font-semibold mb-1.5"
                >
                  Confirm password
                </label>
                <input
                  id="student-confirm-password"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  minLength={8}
                  required
                  style={{
                    backgroundColor: "#FAFAF8",
                    borderColor: "#E4E1DA",
                    color: "#17191C",
                  }}
                  className="w-full px-3.5 py-2.5 rounded-lg border placeholder-slate-400 text-sm focus:outline-none focus:border-[#356AE6] transition-colors"
                />
              </div>

              {/* Required Age Eligibility & Separate Privacy/Terms Acknowledgement */}
              <div className="space-y-2.5 pt-2 text-xs text-slate-700">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    id="student-confirm-age"
                    type="checkbox"
                    checked={confirmMinimumAge}
                    onChange={(e) => setConfirmMinimumAge(e.target.checked)}
                    required
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#6D28D9] focus:ring-[#6D28D9]"
                  />
                  <span>
                    I confirm that I am <strong>18 years of age or older</strong> and eligible to create a personal account under applicable data protection rules.
                  </span>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    id="student-accept-terms"
                    type="checkbox"
                    checked={acceptLegalTerms}
                    onChange={(e) => setAcceptLegalTerms(e.target.checked)}
                    required
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#6D28D9] focus:ring-[#6D28D9]"
                  />
                  <span>
                    I have read and agree to the{" "}
                    <Link href="/terms" className="text-[#6D28D9] underline font-semibold">Terms of Service</Link>{" "}
                    and{" "}
                    <Link href="/privacy" className="text-[#6D28D9] underline font-semibold">Privacy Policy</Link>.
                  </span>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer text-slate-600">
                  <input
                    id="student-marketing-optin"
                    type="checkbox"
                    checked={marketingOptIn}
                    onChange={(e) => setMarketingOptIn(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#6D28D9] focus:ring-[#6D28D9]"
                  />
                  <span>
                    (Optional) Send me product updates and curated opportunity digests. Essential account verification & security emails are sent regardless.
                  </span>
                </label>
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setMethod("choice")}
                  style={{
                    backgroundColor: "#F6F5F1",
                    borderColor: "#E4E1DA",
                    color: "#667085",
                  }}
                  className="py-2.5 px-4 rounded-lg border hover:bg-[#E4E1DA] text-xs font-semibold transition-colors cursor-pointer"
                >
                  Back
                </button>
                <button
                  id="student-signup-submit"
                  type="submit"
                  disabled={loading}
                  style={{
                    backgroundColor: "#356AE6",
                    color: "#FFFFFF",
                  }}
                  className="flex-1 py-2.5 px-4 rounded-lg hover:bg-[#2858C7] text-xs font-semibold shadow-sm transition-colors cursor-pointer disabled:opacity-50"
                >
                  {loading ? "Creating account..." : "Continue"}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Existing account prompt */}
        <p style={{ color: "#667085" }} className="text-center text-xs">
          Already have an account?{" "}
          <Link
            href="/login"
            style={{ color: "#356AE6" }}
            className="hover:underline font-semibold"
          >
            Sign in
          </Link>
        </p>
      </div>

      {/* Account Linking Confirmation Modal */}
      {linkingData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div
            style={{
              backgroundColor: "#FFFFFF",
              borderColor: "#E4E1DA",
              boxShadow: "0 20px 40px rgba(22, 42, 67, 0.16)",
            }}
            className="w-full max-w-md rounded-xl border p-6 space-y-5"
          >
            <div className="space-y-2">
              <span
                style={{
                  backgroundColor: "#EFF4FE",
                  color: "#356AE6",
                  borderColor: "#D2E0FB",
                }}
                className="text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded border inline-block"
              >
                Account Linking
              </span>
              <h3 style={{ color: "#162A43" }} className="text-lg font-bold">
                Existing Cognalyze Account Found
              </h3>
              <p style={{ color: "#667085" }} className="text-xs leading-relaxed">
                We found an existing Cognalyze account associated with <strong>{linkingData.providerEmail}</strong>
                {linkingData.existingUser.username ? ` (@${linkingData.existingUser.username})` : ""}.
              </p>
            </div>

            <div
              style={{
                backgroundColor: "#FAFAF8",
                borderColor: "#E4E1DA",
              }}
              className="p-3.5 rounded-lg border space-y-1.5 text-xs"
            >
              <div className="flex justify-between text-[#667085]">
                <span>Account Type:</span>
                <span style={{ color: "#17191C" }} className="capitalize font-semibold">{linkingData.existingUser.accountType}</span>
              </div>
              <div className="flex justify-between text-[#667085]">
                <span>Connecting Provider:</span>
                <span style={{ color: "#17191C" }} className="capitalize font-semibold">{linkingData.provider}</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <button
                onClick={handleConfirmLink}
                disabled={linkingLoading}
                style={{
                  backgroundColor: "#356AE6",
                  color: "#FFFFFF",
                }}
                className="flex-1 py-2.5 px-4 rounded-lg hover:bg-[#2858C7] text-xs font-semibold transition-colors cursor-pointer"
              >
                {linkingLoading ? "Connecting..." : "Connect to Existing Profile"}
              </button>
              <button
                onClick={() => setLinkingData(null)}
                style={{
                  backgroundColor: "#F6F5F1",
                  borderColor: "#E4E1DA",
                  color: "#667085",
                }}
                className="py-2.5 px-4 rounded-lg border hover:bg-[#E4E1DA] text-xs font-semibold transition-colors cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

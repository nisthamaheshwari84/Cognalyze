import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/auth/security";
import { DNA_NO_STORE_HEADERS } from "@/lib/dna/security-audit";
import { resolveDomainSecret } from "@/lib/crypto/server-secret";

export function isProductionRuntime(): boolean {
  return process.env.NODE_ENV === "production";
}

export function getAuthCookieOptions(maxAgeSeconds: number, httpOnly: boolean = true) {
  return {
    path: "/",
    httpOnly,
    sameSite: "lax" as const,
    secure: isProductionRuntime(),
    maxAge: maxAgeSeconds,
  };
}

export function extractClientIp(req: NextRequest | Request): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);
  return "unknown_ip";
}

/**
 * Composite sliding-window rate limiter returning a 429 NextResponse when exceeded, or null when allowed.
 */
export function enforceApiRateLimit(
  req: NextRequest | Request,
  bucketPrefix: string,
  maxRequests: number,
  windowSeconds: number,
  subjectKey?: string
): NextResponse | null {
  const ip = extractClientIp(req);
  const compositeKey = subjectKey
    ? `${bucketPrefix}:${ip}:${subjectKey.toLowerCase().slice(0, 80)}`
    : `${bucketPrefix}:${ip}`;
  const res = checkRateLimit(compositeKey, maxRequests, windowSeconds);
  if (!res.allowed) {
    return NextResponse.json(
      {
        success: false,
        error: "RATE_LIMITED",
        message: "Too many requests. Please slow down and try again shortly.",
        retryAfterSeconds: res.retryAfterSeconds,
      },
      {
        status: 429,
        headers: {
          ...DNA_NO_STORE_HEADERS,
          "Retry-After": String(res.retryAfterSeconds),
        },
      }
    );
  }
  return null;
}

export function safeErrorResponse(
  publicMessage: string,
  err?: unknown,
  status: number = 500,
  code: string = "INTERNAL_ERROR"
): NextResponse {
  if (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[API_ERROR:${code}] ${publicMessage}: ${msg}`);
  }
  return NextResponse.json(
    { success: false, error: code, message: publicMessage },
    { status, headers: DNA_NO_STORE_HEADERS }
  );
}

export function escapeHtml(input: string): string {
  return String(input || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Returns trusted public origin from environment config rather than trusting spoofable Host / X-Forwarded-Host headers.
 */
export function getTrustedPublicOrigin(): string {
  const configured = (process.env.NEXT_PUBLIC_APP_URL || "").trim();
  if (/^https?:\/\/[a-zA-Z0-9.-]+(:\d+)?(\/.*)?$/.test(configured)) {
    return configured.replace(/\/+$/, "");
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim().replace(/\/+$/, "")}`;
  }
  return process.env.NODE_ENV === "production"
    ? "https://cognalyze-gules.vercel.app"
    : "http://localhost:3000";
}

const PENDING_VERIFY_OPTS = {
  domain: "email-verify-pending",
  envKeys: ["SESSION_SECRET", "APP_SECRET"],
};

export function createPendingVerificationToken(
  userId: string,
  accountType: "student" | "recruiter"
): string {
  const payload = Buffer.from(
    JSON.stringify({
      userId,
      accountType,
      exp: Date.now() + 30 * 60 * 1000,
    }),
    "utf8"
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", resolveDomainSecret(PENDING_VERIFY_OPTS))
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyPendingVerificationToken(
  token: string | undefined | null
): { userId: string; accountType: "student" | "recruiter" } | null {
  if (!token || typeof token !== "string" || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expectedSig = crypto
    .createHmac("sha256", resolveDomainSecret(PENDING_VERIFY_OPTS))
    .update(payload)
    .digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (
      typeof parsed.userId === "string" &&
      (parsed.accountType === "student" || parsed.accountType === "recruiter") &&
      typeof parsed.exp === "number" &&
      parsed.exp > Date.now()
    ) {
      return { userId: parsed.userId, accountType: parsed.accountType };
    }
    return null;
  } catch {
    return null;
  }
}

function timingSafeEquals(aStr: string, bStr: string): boolean {
  const a = Buffer.from(aStr, "utf8");
  const b = Buffer.from(bStr, "utf8");
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Authorizes administrative/internal endpoints via timing-safe x-admin-key,
 * optional Cron Bearer token (for scheduled internal sync jobs), or verified admin session.
 */
export async function requireAdminOrCronAccess(
  req: NextRequest,
  options: { allowCronBearer?: boolean } = {}
): Promise<{ authorized: true; actorId: string } | { authorized: false; response: NextResponse }> {
  const adminKeyHeader = (req.headers.get("x-admin-key") || "").trim();
  const configuredAdminKeys = [
    process.env.ADMIN_SECRET_KEY,
    process.env.ADMIN_API_KEY,
  ].filter((k): k is string => Boolean(k && k.trim().length > 0));

  for (const configured of configuredAdminKeys) {
    if (adminKeyHeader && timingSafeEquals(adminKeyHeader, configured.trim())) {
      return { authorized: true, actorId: "admin_key" };
    }
  }

  if (options.allowCronBearer) {
    const authHeader = (req.headers.get("authorization") || "").trim();
    const bearer = authHeader.toLowerCase().startsWith("bearer ") ? authHeader.slice(7).trim() : "";
    const cronSecrets = [
      process.env.OPPORTUNITY_CRON_SECRET,
      process.env.CRON_SECRET,
    ].filter((k): k is string => Boolean(k && k.trim().length > 0));
    for (const secret of cronSecrets) {
      if (bearer && timingSafeEquals(bearer, secret.trim())) {
        return { authorized: true, actorId: "cron_bearer" };
      }
    }
  }

  const { getAuthenticatedContext } = await import("@/lib/auth/server");
  const auth = await getAuthenticatedContext(req);
  if (!auth?.user) {
    return {
      authorized: false,
      response: NextResponse.json(
        { success: false, error: "UNAUTHORIZED", message: "Administrative authorization required." },
        { status: 401, headers: DNA_NO_STORE_HEADERS }
      ),
    };
  }

  const adminEmailAllowlist = (process.env.ADMIN_EMAILS || "nisthamaheshwari85@gmail.com")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  const isExplicitAdmin =
    (auth.user as any).role === "admin" ||
    (auth.user as any).accountType === "admin" ||
    (auth.user.status === "ACTIVE" && adminEmailAllowlist.includes(auth.user.email.toLowerCase()));

  if (!isExplicitAdmin) {
    return {
      authorized: false,
      response: NextResponse.json(
        { success: false, error: "FORBIDDEN", message: "Forbidden. Administrative privileges required." },
        { status: 403, headers: DNA_NO_STORE_HEADERS }
      ),
    };
  }

  return { authorized: true, actorId: auth.user.id };
}

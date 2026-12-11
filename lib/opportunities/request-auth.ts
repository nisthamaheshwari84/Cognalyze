import { NextRequest } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/server";
import { isTestRuntime } from "@/lib/env";

/**
 * Canonical identity resolver for Opportunity Radar APIs.
 *
 * Security Rules:
 * 1. Authenticated Cognalyze server session ALWAYS takes precedence and cannot be overridden by query/body params.
 * 2. Unauthenticated requests return null unless explicitly operating inside local non-production demo mode with `x-cognalyze-demo: true`.
 * 3. Production environments strictly enforce valid server session authentication for protected endpoints.
 */
export async function resolveOpportunityStudentId(
  request: NextRequest
): Promise<{ userId: string | null; isAuthenticated: boolean; role?: string }> {
  const auth = await getAuthenticatedContext(request);
  if (auth?.user?.id) {
    return {
      userId: auth.user.id,
      isAuthenticated: true,
      role: auth.user.accountType,
    };
  }

  const allowExplicitDemo =
    (process.env.NODE_ENV !== "production" || isTestRuntime()) &&
    request.headers.get("x-cognalyze-demo") === "true";

  if (allowExplicitDemo) {
    return {
      userId: "student-demo",
      isAuthenticated: false,
      role: "student",
    };
  }

  return {
    userId: null,
    isAuthenticated: false,
  };
}

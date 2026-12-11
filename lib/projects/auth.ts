/**
 * lib/projects/auth.ts
 * Strict server-side authentication, project ownership guard, correlation tracing,
 * and fair per-student rate limiting for Project Intelligence Lab.
 */

import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { AuthenticatedContext, requireAuth } from "@/lib/auth/server";
import { getStudentProjectById } from "./store";
import { checkStudentRateLimit, RateLimitBucket } from "./cache";
import { ProjectWorkspace } from "./types";

export const PIL_NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  Pragma: "no-cache",
  Vary: "Cookie, Authorization",
};

export function getCorrelationId(req: NextRequest): string {
  const incoming = req.headers.get("x-correlation-id");
  if (incoming && /^[a-zA-Z0-9._-]{6,64}$/.test(incoming)) {
    return incoming;
  }
  return `pil_${crypto.randomUUID().slice(0, 12)}`;
}

export function buildPilHeaders(correlationId: string, extra?: Record<string, string>): Record<string, string> {
  return {
    ...PIL_NO_STORE_HEADERS,
    "X-Correlation-Id": correlationId,
    ...(extra || {}),
  };
}

export function enforceStudentFairRateLimit(
  studentId: string,
  bucket: RateLimitBucket,
  correlationId: string
): NextResponse | null {
  const verdict = checkStudentRateLimit(studentId, bucket);
  if (!verdict.allowed) {
    return NextResponse.json(
      {
        success: false,
        error: "Too many requests in a short window for your session. Retry after cooldown.",
        retryAfterSeconds: verdict.retryAfterSeconds,
        correlationId,
      },
      {
        status: 429,
        headers: buildPilHeaders(correlationId, {
          "Retry-After": String(verdict.retryAfterSeconds),
          "X-RateLimit-Limit": String(verdict.limit),
          "X-RateLimit-Remaining": "0",
        }),
      }
    );
  }
  return null;
}

export async function requireProjectUser(
  req: NextRequest
): Promise<
  | { ok: true; auth: AuthenticatedContext; correlationId: string }
  | { ok: false; response: NextResponse }
> {
  const correlationId = getCorrelationId(req);
  const res = await requireAuth(req);
  if (res instanceof NextResponse) {
    return { ok: false, response: res };
  }
  return { ok: true, auth: res, correlationId };
}

export async function requireOwnedProject(
  req: NextRequest,
  projectId: string
): Promise<
  | { ok: true; auth: AuthenticatedContext; workspace: ProjectWorkspace; correlationId: string }
  | { ok: false; response: NextResponse }
> {
  const userCheck = await requireProjectUser(req);
  if (!userCheck.ok) return userCheck;

  const workspace = await getStudentProjectById(projectId, userCheck.auth.user.id);
  if (!workspace) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          success: false,
          error: "Project workspace not found or access denied.",
          correlationId: userCheck.correlationId,
        },
        { status: 404, headers: buildPilHeaders(userCheck.correlationId) }
      ),
    };
  }
  return {
    ok: true,
    auth: userCheck.auth,
    workspace,
    correlationId: userCheck.correlationId,
  };
}

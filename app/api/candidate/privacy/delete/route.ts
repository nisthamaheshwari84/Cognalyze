import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/server";
import { executeDeletionCascade } from "@/lib/privacy/deletion";
import { DNA_NO_STORE_HEADERS, recordDnaSecurityAudit } from "@/lib/dna/security-audit";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthenticatedContext(req);
    if (!auth?.user?.id) {
      return NextResponse.json(
        {
          success: false,
          error: "UNAUTHORIZED",
          message: "Authentication required to request or execute account deletion.",
        },
        { status: 401, headers: DNA_NO_STORE_HEADERS }
      );
    }

    const body = await req.json().catch(() => ({}));
    const requestedId = body.candidateId || body.userId;
    const confirmation = body.confirmation;

    // Strict ownership enforcement: users may ONLY delete their own authenticated account
    if (requestedId && requestedId !== auth.user.id) {
      recordDnaSecurityAudit({
        userId: auth.user.id,
        actorId: auth.user.id,
        actorRole: auth.user.accountType,
        action: "CROSS_USER_ACCESS_DENIED",
        targetResource: "/api/candidate/privacy/delete",
        outcome: "DENIED",
        details: `Blocked attempt to delete account '${requestedId}'.`,
      });
      return NextResponse.json(
        {
          success: false,
          error: "FORBIDDEN",
          message: "Forbidden. You may only delete your own authenticated account.",
        },
        { status: 403, headers: DNA_NO_STORE_HEADERS }
      );
    }

    if (confirmation !== "IRREVOCABLE_DELETE") {
      return NextResponse.json(
        {
          success: false,
          error: "CONFIRMATION_REQUIRED",
          message: "Explicit confirmation ('IRREVOCABLE_DELETE') is required to execute account erasure.",
        },
        { status: 400, headers: DNA_NO_STORE_HEADERS }
      );
    }

    const receipt = await executeDeletionCascade(auth.user.id, `self:${auth.user.id}`);

    const response = NextResponse.json(
      {
        success: true,
        message:
          "Eligible account records, Student DNA, Placement Profile, projects, resume data, Brain Notes, and active sessions have been permanently deleted.",
        receipt,
      },
      { headers: DNA_NO_STORE_HEADERS }
    );

    // Clear all session and role cookies immediately on account deletion
    response.cookies.set("cognalyze_session", "", { path: "/", maxAge: 0 });
    response.cookies.set("cognalyze_role", "", { path: "/", maxAge: 0 });
    response.cookies.set("cognalyze_verify_pending", "", { path: "/", maxAge: 0 });
    response.cookies.set("sb-access-token", "", { path: "/", maxAge: 0 });
    response.cookies.set("sb-refresh-token", "", { path: "/", maxAge: 0 });
    return response;
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Deletion failed." },
      { status: 500, headers: DNA_NO_STORE_HEADERS }
    );
  }
}

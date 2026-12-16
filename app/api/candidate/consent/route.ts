import { NextRequest, NextResponse } from "next/server";
import {
  createConsentGrant,
  revokeConsentGrant,
  listActiveConsentGrants,
  generatePassportShareableLink,
} from "@/lib/privacy/consent";
import { getAuthenticatedContext } from "@/lib/auth/server";
import { DNA_NO_STORE_HEADERS, recordDnaSecurityAudit } from "@/lib/dna/security-audit";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const auth = await getAuthenticatedContext(req);
    if (!auth?.user?.id) {
      return NextResponse.json(
        { success: false, error: "UNAUTHORIZED", message: "Authentication required." },
        { status: 401, headers: DNA_NO_STORE_HEADERS }
      );
    }

    const { searchParams } = new URL(req.url);
    const requestedId = searchParams.get("candidateId");
    if (requestedId && requestedId !== auth.user.id) {
      return NextResponse.json(
        { success: false, error: "FORBIDDEN", message: "Cannot access another student's consent grants." },
        { status: 403, headers: DNA_NO_STORE_HEADERS }
      );
    }

    const candidateId = auth.user.id;
    const grants = await listActiveConsentGrants(candidateId);
    const shareableLink = generatePassportShareableLink(candidateId, false);
    const anonymousLink = generatePassportShareableLink(candidateId, true);

    return NextResponse.json(
      {
        success: true,
        candidateId,
        grants,
        shareableLink,
        anonymousLink,
      },
      { headers: DNA_NO_STORE_HEADERS }
    );
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500, headers: DNA_NO_STORE_HEADERS });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthenticatedContext(req);
    if (!auth?.user?.id) {
      return NextResponse.json(
        { success: false, error: "UNAUTHORIZED", message: "Authentication required." },
        { status: 401, headers: DNA_NO_STORE_HEADERS }
      );
    }

    const body = await req.json().catch(() => ({}));
    if (body.candidateId && body.candidateId !== auth.user.id) {
      return NextResponse.json(
        { success: false, error: "FORBIDDEN", message: "Cannot grant consent for another student." },
        { status: 403, headers: DNA_NO_STORE_HEADERS }
      );
    }

    const { granteeOrgId, granteeOrgName, scopes, isAnonymous, durationDays } = body;
    if (!granteeOrgId) {
      return NextResponse.json(
        { success: false, error: "granteeOrgId is required" },
        { status: 400, headers: DNA_NO_STORE_HEADERS }
      );
    }

    const grant = await createConsentGrant({
      personId: auth.user.id,
      granteeOrgId,
      granteeOrgName: granteeOrgName || "Employer Organization",
      scopes: scopes || ["verified_claims"],
      isAnonymous: Boolean(isAnonymous),
      durationDays: durationDays || 30,
    });

    recordDnaSecurityAudit({
      userId: auth.user.id,
      actorId: auth.user.id,
      actorRole: auth.user.accountType,
      action: "CONSENT_UPDATED",
      targetResource: granteeOrgId,
      outcome: "COMPLETED",
      details: `Granted scoped consent (${grant.id})`,
    });

    return NextResponse.json({ success: true, grant }, { headers: DNA_NO_STORE_HEADERS });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500, headers: DNA_NO_STORE_HEADERS });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = await getAuthenticatedContext(req);
    if (!auth?.user?.id) {
      return NextResponse.json(
        { success: false, error: "UNAUTHORIZED", message: "Authentication required to revoke consent." },
        { status: 401, headers: DNA_NO_STORE_HEADERS }
      );
    }

    const { searchParams } = new URL(req.url);
    const grantId = searchParams.get("grantId");
    const requestedCandidateId = searchParams.get("candidateId");

    if (requestedCandidateId && requestedCandidateId !== auth.user.id) {
      return NextResponse.json(
        { success: false, error: "FORBIDDEN", message: "Cannot revoke another student's consent grant." },
        { status: 403, headers: DNA_NO_STORE_HEADERS }
      );
    }

    if (!grantId) {
      return NextResponse.json(
        { success: false, error: "grantId is required" },
        { status: 400, headers: DNA_NO_STORE_HEADERS }
      );
    }

    await revokeConsentGrant(grantId, auth.user.id);
    recordDnaSecurityAudit({
      userId: auth.user.id,
      actorId: auth.user.id,
      actorRole: auth.user.accountType,
      action: "CONSENT_UPDATED",
      targetResource: grantId,
      outcome: "COMPLETED",
      details: `Revoked consent grant ${grantId}`,
    });

    return NextResponse.json(
      { success: true, message: "Consent grant revoked immediately." },
      { headers: DNA_NO_STORE_HEADERS }
    );
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500, headers: DNA_NO_STORE_HEADERS });
  }
}

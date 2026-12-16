import { NextRequest, NextResponse } from "next/server";
import { requireRecruiterAuth, isEntityOwnedByRecruiterOrg } from "@/lib/auth/server";
import { DNA_NO_STORE_HEADERS } from "@/lib/dna/security-audit";
import { safeErrorResponse } from "@/lib/security/http-hardening";
import { getCandidateById, getRoleById } from "@/lib/recruiter-store";
import {
  getRoleDNASnapshot,
  generateRoleDNASnapshot,
  refreshRoleDNASnapshotWithAudit
} from "@/lib/dna/recruiter-snapshot";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authCheck = await requireRecruiterAuth(req);
    if (!authCheck.success) return authCheck.response;

    const { id: candidateId } = await params;
    const candidate = await getCandidateById(candidateId);
    if (!candidate || !isEntityOwnedByRecruiterOrg(candidate, authCheck.auth)) {
      return NextResponse.json({ success: false, error: "Candidate not found." }, { status: 404, headers: DNA_NO_STORE_HEADERS });
    }

    const roleId = candidate.appliedRoleId || "role-sde-platform";
    const role = await getRoleById(roleId);
    if (!role) {
      return NextResponse.json({ success: false, error: "Associated role not found." }, { status: 404 });
    }

    // 1. Check if snapshot already exists (historical preservation)
    let snapshot = getRoleDNASnapshot(candidateId, roleId);

    // 2. If missing, generate point-of-application snapshot strictly from candidate-submitted materials
    // Student DNA is intentionally decoupled: Recruiter evaluations evaluate only submitted candidate materials
    if (!snapshot) {
      snapshot = generateRoleDNASnapshot({
        studentId: candidateId,
        candidateName: candidate.name,
        candidateEmail: candidate.email,
        role,
        resumeText: candidate.resumeText,
        candidate
      });
    }

    return NextResponse.json(
      {
        success: true,
        candidateId,
        roleId,
        snapshot
      },
      { headers: DNA_NO_STORE_HEADERS }
    );
  } catch (error: any) {
    return safeErrorResponse("Failed to fetch candidate DNA snapshot.", error, 500, "SNAPSHOT_GET_ERROR");
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authCheck = await requireRecruiterAuth(req);
    if (!authCheck.success) return authCheck.response;
    const auth = authCheck.auth;

    const { id: candidateId } = await params;
    const candidate = await getCandidateById(candidateId);
    if (!candidate || !isEntityOwnedByRecruiterOrg(candidate, auth)) {
      return NextResponse.json({ success: false, error: "Candidate not found." }, { status: 404, headers: DNA_NO_STORE_HEADERS });
    }

    const roleId = candidate.appliedRoleId || "role-sde-platform";
    const role = await getRoleById(roleId);
    if (!role) {
      return NextResponse.json({ success: false, error: "Associated role not found." }, { status: 404 });
    }

    const body = await req.json().catch(() => ({}));
    const reason = body.reason || "Manual recruiter refresh request";

    const existing = getRoleDNASnapshot(candidateId, roleId);

    let updatedSnapshot;
    if (existing) {
      updatedSnapshot = refreshRoleDNASnapshotWithAudit(
        existing,
        candidate,
        reason,
        auth.user?.email || "recruiter"
      );
    } else {
      updatedSnapshot = generateRoleDNASnapshot({
        studentId: candidateId,
        candidateName: candidate.name,
        candidateEmail: candidate.email,
        role,
        resumeText: candidate.resumeText,
        candidate
      });
    }

    return NextResponse.json(
      {
        success: true,
        candidateId,
        roleId,
        snapshot: updatedSnapshot,
        message: "Snapshot refreshed with historical audit revision log."
      },
      { headers: DNA_NO_STORE_HEADERS }
    );
  } catch (error: any) {
    return safeErrorResponse("Failed to refresh candidate DNA snapshot.", error, 500, "SNAPSHOT_POST_ERROR");
  }
}

import { NextResponse } from "next/server";
import { requireRecruiterAuth, getRecruiterOrgId } from "@/lib/auth/server";
import {
  getCandidateById,
  getRoleById,
  saveCandidateDossier,
  addCandidateCorrection
} from "@/lib/recruiter-store";
import { screenCandidateAgainstRole, RecruiterCorrection } from "@/lib/screening/candidate-screening-engine";
import { listActiveConsentGrants } from "@/lib/privacy/consent";
import { getRecruiterDisclosedSkillVerificationSummary } from "@/lib/skills/v2/dna-lifecycle-bridge";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authCheck = await requireRecruiterAuth(req);
    if (!authCheck.success) return authCheck.response;

    const { id } = await params;
    let candidate = await getCandidateById(id);
    if (!candidate) {
      return NextResponse.json({ success: false, error: "Candidate not found" }, { status: 404 });
    }

    const recruiterOrgId = getRecruiterOrgId(authCheck.auth);
    const candidateOrgId = (candidate as { organizationId?: string }).organizationId;
    if (candidateOrgId && recruiterOrgId && candidateOrgId !== recruiterOrgId) {
      return NextResponse.json({ success: false, error: "Forbidden. Candidate belongs to another organization." }, { status: 403 });
    }

    // Auto-generate dossier if missing and role exists
    if (!candidate.screeningDossier && candidate.appliedRoleId) {
      const role = await getRoleById(candidate.appliedRoleId);
      if (role && (candidate.resumeText || "").trim()) {
        const dossier = screenCandidateAgainstRole(
          {
            id: candidate.id,
            name: candidate.name,
            email: candidate.email,
            phone: candidate.phone,
            resumeText: candidate.resumeText
          },
          role
        );
        candidate = await saveCandidateDossier(candidate.id, dossier);
      }
    }

    const candId = candidate?.id || id;
    const grants = await listActiveConsentGrants(candId).catch(() => []);
    const consentedByStudent = grants.some(
      (g) =>
        (g.granteeOrgId === recruiterOrgId || g.granteeOrgId === "*") &&
        (g.scopes.includes("verified_claims") || g.scopes.includes("full_dossier"))
    );
    const skillVerificationSummary = getRecruiterDisclosedSkillVerificationSummary(candId, {
      consentedByStudent,
    });

    return NextResponse.json({
      success: true,
      candidate,
      dossier: candidate?.screeningDossier || null,
      skillVerificationSummary,
    });
  } catch (err: unknown) {
    return NextResponse.json({ success: false, error: err instanceof Error ? err.message : "Error" }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authCheck = await requireRecruiterAuth(req);
    if (!authCheck.success) return authCheck.response;

    const { id } = await params;
    const existingCandidate = await getCandidateById(id);
    if (!existingCandidate) {
      return NextResponse.json({ success: false, error: "Candidate not found" }, { status: 404 });
    }
    const recruiterOrgId = getRecruiterOrgId(authCheck.auth);
    const candidateOrgId = (existingCandidate as { organizationId?: string }).organizationId;
    if (candidateOrgId && recruiterOrgId && candidateOrgId !== recruiterOrgId) {
      return NextResponse.json({ success: false, error: "Forbidden. Candidate belongs to another organization." }, { status: 403 });
    }
    const body = await req.json();

    if (body.action === "recruiter_correction") {
      const { requirementId, originalState, correctedState, reason } = body.correction || {};
      if (!requirementId || !correctedState || !reason) {
        return NextResponse.json(
          { success: false, error: "requirementId, correctedState, and reason are required" },
          { status: 400 }
        );
      }

      const correction: RecruiterCorrection = {
        requirementId,
        originalState,
        correctedState,
        reason,
        correctedAt: new Date().toISOString()
      };

      const updated = await addCandidateCorrection(id, correction);
      if (!updated) {
        return NextResponse.json({ success: false, error: "Candidate not found" }, { status: 404 });
      }

      return NextResponse.json({
        success: true,
        candidate: updated,
        correction
      });
    }

    return NextResponse.json({ success: false, error: "Invalid action" }, { status: 400 });
  } catch (err: unknown) {
    return NextResponse.json({ success: false, error: err instanceof Error ? err.message : "Error" }, { status: 500 });
  }
}

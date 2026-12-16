/**
 * app/api/skills/v2/evidence/route.ts
 *
 * Strict candidate-scoped 8-Tier Skill Evidence Ledger API.
 * - GET returns verified evidence & per-skill mastery snapshots for authenticated owner only.
 * - POST only records Tier 1 Exposure from client views; Tier 2..8 verified mastery
 *   must come exclusively from server-side execution/assessment graders.
 */

import { NextRequest, NextResponse } from "next/server";
import { requireStudentOwnership } from "@/lib/auth/server";
import { enforceApiRateLimit } from "@/lib/security/http-hardening";
import { DNA_NO_STORE_HEADERS } from "@/lib/dna/security-audit";
import {
  getCandidateAllSkillMasterySnapshots,
  getCandidateSkillEvidenceRecords,
  recordV2SkillEvidence,
} from "@/lib/skills/v2/evidence-ledger";
import { getCandidateUnresolvedRemediationQueue } from "@/lib/skills/v2/assessment-engine";
import { getSkillBySlug } from "@/lib/skills/v2/catalog";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const access = await requireStudentOwnership(req, searchParams.get("candidateId"), {
      allowTestBypassWithoutCookie: true,
    });
    if (!access.ok) return access.response;

    const skillSlug = searchParams.get("skill") || searchParams.get("skillSlug") || undefined;
    const records = getCandidateSkillEvidenceRecords(access.studentId, skillSlug);
    const snapshots = await getCandidateAllSkillMasterySnapshots(access.studentId);
    const allRemediation = getCandidateUnresolvedRemediationQueue(access.studentId);
    const remediationItems = skillSlug
      ? allRemediation.filter((r) => r.skillSlug === skillSlug)
      : allRemediation;
    const verifiedRecordsCount = records.filter((r) => r.verifiedOnServer).length;
    const exposureOnlyCount = records.filter((r) => !r.verifiedOnServer || r.evidenceTier === 1).length;

    return NextResponse.json(
      {
        success: true,
        candidateId: access.studentId,
        records,
        snapshots,
        remediationItems,
        dnaSyncSummary: {
          verifiedRecordsCount,
          exposureOnlyCount,
          syncedToDnaCount: records.filter((r) => r.verifiedOnServer && r.evidenceTier >= 3 && r.score >= 60).length,
        },
      },
      { headers: DNA_NO_STORE_HEADERS }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to load evidence ledger." },
      { status: 500, headers: DNA_NO_STORE_HEADERS }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const access = await requireStudentOwnership(req, body.candidateId, {
      allowTestBypassWithoutCookie: true,
    });
    if (!access.ok) return access.response;

    const limited = enforceApiRateLimit(req, "skills-v2-evidence-post", 30, 60, access.studentId);
    if (limited) return limited;

    const skill = getSkillBySlug(body.skillSlug || "");
    if (!skill) {
      return NextResponse.json(
        { success: false, error: "Invalid or unknown skillSlug." },
        { status: 400, headers: DNA_NO_STORE_HEADERS }
      );
    }

    // Security invariant: Clients may only record Tier 1 Exposure directly.
    // Higher mastery tiers require server-side execution/assessment verification.
    if (body.action !== "record_exposure") {
      return NextResponse.json(
        {
          success: false,
          error: "FORBIDDEN_DIRECT_EVIDENCE",
          message: "Mastery evidence Tiers 2-8 can only be awarded by server-verified execution or assessment endpoints.",
        },
        { status: 403, headers: DNA_NO_STORE_HEADERS }
      );
    }

    const res = await recordV2SkillEvidence({
      candidateId: access.studentId,
      skillSlug: skill.slug,
      evidenceTier: 1,
      sourceModule: body.sourceModule || "skill_hub_lesson_view",
      referenceId: body.referenceId || `view:${skill.slug}`,
      score: 0,
      verifiedOnServer: false,
      metadata: {
        lessonSlug: typeof body.lessonSlug === "string" ? body.lessonSlug : undefined,
      },
    });

    return NextResponse.json(
      {
        success: true,
        ...res,
      },
      { headers: DNA_NO_STORE_HEADERS }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to record skill exposure." },
      { status: 500, headers: DNA_NO_STORE_HEADERS }
    );
  }
}

/**
 * app/api/skills/v2/preferences/route.ts
 *
 * Student-scoped preferences for Skill Practice Home:
 * - Target Career Roadmap selection
 * - Saved Learning (skill bookmarks)
 */

import { NextRequest, NextResponse } from "next/server";
import {
  getCandidateSkillPreferences,
  updateCandidateSkillPreferences,
} from "@/lib/skills/v2/student-preferences";
import { getAuthenticatedContext, requireStudentOwnership } from "@/lib/auth/server";
import { enforceApiRateLimit } from "@/lib/security/http-hardening";
import { DNA_NO_STORE_HEADERS } from "@/lib/dna/security-audit";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const limited = enforceApiRateLimit(req, "skills-v2-prefs-get", 90, 60);
    if (limited) return limited;

    const { searchParams } = new URL(req.url);
    const requestedCandidateId = searchParams.get("candidateId");

    const access = await requireStudentOwnership(req, requestedCandidateId, {
      allowTestBypassWithoutCookie: true,
    });
    if (!access.ok) return access.response;

    const preferences = await getCandidateSkillPreferences(access.studentId);
    return NextResponse.json(
      { success: true, preferences },
      { headers: DNA_NO_STORE_HEADERS }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to fetch preferences." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const limited = enforceApiRateLimit(req, "skills-v2-prefs-post", 60, 60);
    if (limited) return limited;

    const body = (await req.json().catch(() => ({}))) as {
      candidateId?: string;
      selectedPathwaySlug?: string | null;
      toggleSaveSkillSlug?: string;
      save?: boolean;
    };

    const auth = await getAuthenticatedContext(req);
    const candidateId = body.candidateId || auth?.user?.id || null;
    const access = await requireStudentOwnership(req, candidateId, {
      allowTestBypassWithoutCookie: true,
    });
    if (!access.ok) return access.response;

    const preferences = await updateCandidateSkillPreferences({
      candidateId: access.studentId,
      selectedPathwaySlug: body.selectedPathwaySlug,
      toggleSaveSkillSlug: body.toggleSaveSkillSlug,
      save: body.save,
    });

    return NextResponse.json(
      { success: true, preferences },
      { headers: DNA_NO_STORE_HEADERS }
    );
  } catch (err: any) {
    const isClientError = /Unknown (career pathway|skill)/i.test(String(err?.message || ""));
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to update preferences." },
      { status: isClientError ? 400 : 500 }
    );
  }
}

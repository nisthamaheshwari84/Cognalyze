import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/server";
import { analyzeResumeIntelligence } from "@/lib/ai/resume-intelligence-engine";
import { runCompetitiveResumeIntelligence } from "@/lib/resume/intelligence/competition-pipeline";

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthenticatedContext(req).catch(() => null);
    const body = await req.json();

    const resumeText = String(body.resumeText || body.resume || "");
    const jdText = typeof body.jdText === "string" ? body.jdText : typeof body.jobDescription === "string" ? body.jobDescription : typeof body.jd === "string" ? body.jd : "";
    const jdPdfText = typeof body.jdPdfText === "string" ? body.jdPdfText : undefined;
    const jdUrl = typeof body.jdUrl === "string" ? body.jdUrl : undefined;
    const opportunityId = typeof body.opportunityId === "string" ? body.opportunityId : undefined;
    const targetRole = typeof body.targetRole === "string" ? body.targetRole : body.candidateProfile?.targetRole;
    const audienceMode = body.audienceMode === "experienced_pro" || body.audienceMode === "student_fresher" ? body.audienceMode : "auto";
    const resumeVersionId = typeof body.resumeVersionId === "string" ? body.resumeVersionId : undefined;
    const candidateProfile = body.candidateProfile || {};

    if (!resumeText.trim()) {
      return NextResponse.json(
        { success: false, error: "Resume text is required for evidence-grounded intelligence audit." },
        { status: 400 }
      );
    }

    const isAuthenticated = Boolean(auth?.user?.id);
    const candidateId = auth?.user?.id || "guest-ephemeral";

    const [legacyReport, competitiveReport] = await Promise.all([
      analyzeResumeIntelligence(resumeText, jdText, candidateProfile),
      runCompetitiveResumeIntelligence({
        candidateId,
        isAuthenticated,
        resumeText,
        resumeVersionId,
        targetRole,
        audienceMode,
        jdText,
        jdPdfText,
        jdUrl,
        opportunityId,
        explicitGithub: typeof candidateProfile.githubUsername === "string" ? candidateProfile.githubUsername : undefined,
        persistResults: isAuthenticated,
      }),
    ]);

    return NextResponse.json({
      success: true,
      isAuthenticated,
      report: legacyReport,
      competitiveReport,
    });
  } catch (error: unknown) {
    console.error("[API /api/resume-intelligence] Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Failed to process resume intelligence audit.",
      },
      { status: 500 }
    );
  }
}

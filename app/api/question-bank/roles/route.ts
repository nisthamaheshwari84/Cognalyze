import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/server";
import { getStudentIntelligenceProfile } from "@/lib/intelligence/student-intelligence";
import {
  ROLE_PREPARATION_PATHS,
  getRolePreparationPath,
  getUnifiedQuestionCatalog,
} from "@/lib/question-bank/taxonomy-engine";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const auth = await getAuthenticatedContext(req);
    const { searchParams } = new URL(req.url);
    const roleSlug = searchParams.get("role");

    let studentSkills: string[] = [];
    let studentTargetRole = "";
    if (auth?.user?.id) {
      try {
        const dna = getStudentIntelligenceProfile(auth.user.id);
        if (dna) {
          studentTargetRole = dna.intent?.primaryGoal || "";
          studentSkills = Object.keys(dna.capabilities || {}).map((s) => s.toLowerCase());
        }
      } catch {
        // Optional personalization; continue gracefully
      }
    }

    const catalog = getUnifiedQuestionCatalog();

    const enrichRole = (pathItem: (typeof ROLE_PREPARATION_PATHS)[number]) => {
      const matchedSkills = pathItem.requiredSkills.filter((reqSkill) =>
        studentSkills.some(
          (sk) => sk.includes(reqSkill.toLowerCase()) || reqSkill.toLowerCase().includes(sk)
        )
      );
      const missingSkills = pathItem.requiredSkills.filter((reqSkill) => !matchedSkills.includes(reqSkill));
      const relatedQuestions = catalog
        .filter(
          (q) =>
            (q.role || "").toLowerCase().includes(pathItem.title.toLowerCase()) ||
            (q.recommendedForRoles || []).some((r) => r.toLowerCase().includes(pathItem.title.toLowerCase())) ||
            pathItem.recommendedDsaTopics.some((t) => q.topic.toLowerCase().includes(t.toLowerCase()))
        )
        .slice(0, 6)
        .map(({ hiddenTestCases: _hidden, ...rest }) => rest);

      return {
        ...pathItem,
        isStudentTarget:
          !!studentTargetRole &&
          pathItem.title.toLowerCase().includes(studentTargetRole.toLowerCase()),
        dnaAlignment: {
          authenticated: !!auth?.user?.id,
          matchedSkills,
          missingSkills,
          readinessEstimatePercent:
            studentSkills.length > 0
              ? Math.round((matchedSkills.length / Math.max(1, pathItem.requiredSkills.length)) * 100)
              : null,
        },
        recommendedQuestionCount: relatedQuestions.length,
        sampleQuestions: relatedQuestions,
      };
    };

    if (roleSlug) {
      const found = getRolePreparationPath(roleSlug);
      if (!found) {
        return NextResponse.json(
          { success: false, error: "ROLE_NOT_FOUND", message: `Role path '${roleSlug}' not found.` },
          { status: 404 }
        );
      }
      return NextResponse.json({
        success: true,
        rolePath: enrichRole(found),
      });
    }

    return NextResponse.json({
      success: true,
      totalRoles: ROLE_PREPARATION_PATHS.length,
      rolePaths: ROLE_PREPARATION_PATHS.map(enrichRole),
    });
  } catch (error: any) {
    console.error("[api/question-bank/roles] GET error:", error);
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to load role paths." },
      { status: 500 }
    );
  }
}

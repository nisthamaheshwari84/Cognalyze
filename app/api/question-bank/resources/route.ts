import { NextRequest, NextResponse } from "next/server";
import { getUnifiedQuestionCatalog } from "@/lib/question-bank/taxonomy-engine";
import {
  getMatchingFreeResources,
  getProgressiveHintsForQuestion,
} from "@/lib/question-bank/smart-hints-and-resources";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const questionId = searchParams.get("questionId");
    const domain = searchParams.get("domain") || undefined;
    const topic = searchParams.get("topic") || undefined;

    if (questionId) {
      const q = getUnifiedQuestionCatalog().find((item) => item.id === questionId);
      if (!q) {
        return NextResponse.json(
          { success: false, error: "QUESTION_NOT_FOUND" },
          { status: 404 }
        );
      }
      return NextResponse.json({
        success: true,
        questionId: q.id,
        hintStages: getProgressiveHintsForQuestion(q),
        resources: getMatchingFreeResources({
          domain: q.domain,
          topic: q.topic,
          subtopic: q.subtopic,
          tags: q.tags,
        }),
      });
    }

    return NextResponse.json({
      success: true,
      resources: getMatchingFreeResources({ domain, topic }),
    });
  } catch (error: any) {
    console.error("[api/question-bank/resources] GET error:", error);
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message },
      { status: 500 }
    );
  }
}

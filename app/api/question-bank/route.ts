import { NextRequest, NextResponse } from "next/server";
import {
  resolveCanonicalCompany,
  resolveCanonicalRole,
  getCanonicalRole,
  validateCompanyIdentity,
  assertCompanyIsolation
} from "@/lib/question-bank/canonical-identity";
import {
  queryCompanyQuestionBank
} from "@/lib/question-bank/company-question-store";
import { getCompanyIntelligenceGuide } from "@/lib/question-bank/company-intelligence-registry";
import {
  EXTENDED_TAXONOMY_QUESTIONS,
  QUESTION_TAXONOMY_TREE,
  getTaxonomyCoverageSummary,
  getUnifiedQuestionCatalog,
} from "@/lib/question-bank/taxonomy-engine";
import { QuestionDifficulty, QuestionType, CompanyRound, QuestionItem } from "@/lib/question-bank-types";

export const dynamic = "force-dynamic";

function redactHiddenTests(item: QuestionItem): Omit<QuestionItem, "hiddenTestCases"> & { hiddenTestCount: number } {
  const { hiddenTestCases, ...safeRest } = item;
  return {
    ...safeRest,
    hiddenTestCount: hiddenTestCases?.length || 0,
  };
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const companyParam = searchParams.get("company") || "All Companies";
    const roleParam = searchParams.get("role") || "All Roles";
    const roundParam = searchParams.get("round") || undefined;
    const domainParam = searchParams.get("domain") || undefined;
    const categoryParam = searchParams.get("category") || undefined;
    const subtopicParam = searchParams.get("subtopic") || undefined;
    const difficultyParam = searchParams.get("difficulty") as QuestionDifficulty | undefined;
    const typeParam = searchParams.get("type") as QuestionType | undefined;
    const attributionParam = searchParams.get("attributionTier") || undefined;
    const searchQuery = searchParams.get("searchQuery") || undefined;
    const includeTaxonomy = searchParams.get("includeTaxonomy") === "1";
    const includeSummary = searchParams.get("includeSummary") === "1";
    const limit = Math.min(Math.max(parseInt(searchParams.get("limit") || "50", 10), 1), 200);
    const offset = Math.max(parseInt(searchParams.get("offset") || "0", 10), 0);

    // Validate Company Identity if specific company requested
    let canonicalCompany = undefined;
    if (companyParam !== "All Companies") {
      const validation = validateCompanyIdentity(companyParam);
      if (!validation.isValid || !validation.canonical) {
        return NextResponse.json(
          {
            success: false,
            error: "INVALID_COMPANY_IDENTITY",
            message: `Company '${companyParam}' could not be identified or resolved to a canonical company.`
          },
          { status: 400 }
        );
      }
      canonicalCompany = validation.canonical;
    }

    // Validate Role Identity if specific role requested
    let canonicalRole = undefined;
    if (roleParam !== "All Roles") {
      canonicalRole = getCanonicalRole(roleParam);
    }

    // Query Unified Catalog when domain/attribution filters are present, else compose with strict company isolation store
    const baseQueryResult = queryCompanyQuestionBank({
      company: canonicalCompany?.displayName || companyParam,
      role: canonicalRole?.displayName || roleParam,
      round: roundParam as CompanyRound,
      category: categoryParam,
      subtopic: subtopicParam,
      difficulty: difficultyParam,
      type: typeParam,
      searchQuery,
      limit: domainParam || attributionParam ? 2000 : limit,
      offset: domainParam || attributionParam ? 0 : offset,
    });

    // Enforce Company Isolation Check
    if (canonicalCompany) {
      assertCompanyIsolation(
        canonicalCompany.displayName,
        canonicalCompany.displayName
      );
    }

    let finalQuestions = baseQueryResult.questions;
    let totalMatching = baseQueryResult.totalMatching;

    if (domainParam || attributionParam) {
      const unified = getUnifiedQuestionCatalog();
      const companyNorm = canonicalCompany?.displayName.toLowerCase();
      const filteredUnified = unified.filter((q) => {
        if (companyNorm && (q.company || "").toLowerCase() !== companyNorm) return false;
        if (domainParam && domainParam !== "All Domains") {
          const d = domainParam.toLowerCase();
          if (
            !q.domain.toLowerCase().includes(d) &&
            !q.topic.toLowerCase().includes(d)
          ) {
            return false;
          }
        }
        if (attributionParam && attributionParam !== "all" && q.attributionTier !== attributionParam) {
          return false;
        }
        if (difficultyParam && q.difficulty !== difficultyParam) return false;
        if (typeParam && q.type !== typeParam) return false;
        if (subtopicParam && !(q.subtopic || "").toLowerCase().includes(subtopicParam.toLowerCase())) {
          return false;
        }
        if (searchQuery) {
          const s = searchQuery.toLowerCase();
          const hay = `${q.title} ${q.question} ${q.topic} ${q.subtopic || ""} ${(q.tags || []).join(" ")}`.toLowerCase();
          if (!hay.includes(s)) return false;
        }
        return true;
      });
      totalMatching = filteredUnified.length;
      finalQuestions = filteredUnified.slice(offset, offset + limit);
    } else if (offset === 0) {
      // Prepend matching EXTENDED_TAXONOMY_QUESTIONS not already in base pool
      const seenIds = new Set(finalQuestions.map((q) => q.id));
      const extMatches = EXTENDED_TAXONOMY_QUESTIONS.filter((q) => {
        if (seenIds.has(q.id)) return false;
        if (canonicalCompany && (q.company || "").toLowerCase() !== canonicalCompany.displayName.toLowerCase()) return false;
        if (difficultyParam && q.difficulty !== difficultyParam) return false;
        if (typeParam && q.type !== typeParam) return false;
        return true;
      });
      if (extMatches.length > 0 && !searchQuery && !categoryParam && !subtopicParam) {
        finalQuestions = [...extMatches, ...finalQuestions].slice(0, limit);
        totalMatching += extMatches.length;
      }
    }

    // Retrieve Company Prep & Intelligence Metadata if company specified
    let intelligenceGuide = null;
    if (canonicalCompany) {
      intelligenceGuide = getCompanyIntelligenceGuide(canonicalCompany.displayName);
    }

    return NextResponse.json({
      success: true,
      company: canonicalCompany ? {
        id: canonicalCompany.id,
        displayName: canonicalCompany.displayName,
        sector: canonicalCompany.sector,
        sectorLabel: canonicalCompany.sectorLabel,
        headquarters: canonicalCompany.headquarters,
        careersUrl: canonicalCompany.careersUrl,
        techStack: canonicalCompany.primaryTechStack
      } : null,
      role: canonicalRole ? {
        id: canonicalRole.id,
        displayName: canonicalRole.displayName
      } : null,
      intelligenceGuide,
      taxonomy: includeTaxonomy ? QUESTION_TAXONOMY_TREE : undefined,
      summary: includeSummary ? getTaxonomyCoverageSummary() : undefined,
      pagination: {
        total: totalMatching,
        limit,
        offset,
        hasMore: offset + limit < totalMatching
      },
      cached: baseQueryResult.isCached,
      questions: finalQuestions.map(redactHiddenTests)
    });
  } catch (error: any) {
    console.error("[api/question-bank] Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "INTERNAL_ERROR",
        message: error.message || "An unexpected error occurred while querying the question bank."
      },
      { status: 500 }
    );
  }
}

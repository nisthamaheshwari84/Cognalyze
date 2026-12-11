/**
 * lib/question-bank/quality-governance.ts
 *
 * Automated Question Quality Governance, Duplicate Detection & Attribution Honesty Validator.
 * Prevents low-quality, vague, duplicate, or dishonestly attributed company questions
 * from corrupting Cognalyze's Question Bank.
 */

import { QuestionItem, QuestionQualityStatus } from "@/lib/question-bank-types";

export interface QualityAuditReport {
  questionId: string;
  title: string;
  status: QuestionQualityStatus;
  qualityScore: number; // 0-100
  passed: boolean;
  issues: string[];
  warnings: string[];
}

export interface DuplicateGroup {
  normalizedSignature: string;
  questionIds: string[];
  titles: string[];
}

/**
 * Normalizes question wording for structural duplicate checks.
 */
export function normalizeQuestionSignature(text: string): string {
  return (text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Validates a single question against engineering clarity, test-case availability,
 * solution completeness, and strict attribution honesty rules.
 */
export function validateQuestionQuality(item: QuestionItem): QualityAuditReport {
  const issues: string[] = [];
  const warnings: string[] = [];
  let score = 100;

  if (!item.title || item.title.trim().length < 5) {
    issues.push("Title is missing or too short.");
    score -= 25;
  }

  if (!item.question || item.question.trim().length < 20) {
    issues.push("Problem prompt is incomplete (< 20 characters).");
    score -= 30;
  }

  if (!item.explanation || item.explanation.trim().length < 15) {
    warnings.push("Explanation lacks detailed conceptual breakdown.");
    score -= 10;
  }

  if (!item.solution || item.solution.trim().length < 10) {
    warnings.push("Reference approach / solution outline is thin.");
    score -= 10;
  }

  // Coding / DSA questions require test cases or clear input-output examples
  if (item.type === "Coding" || item.type === "DSA") {
    const publicCases = item.testCases?.length || 0;
    if (publicCases === 0) {
      warnings.push("Coding/DSA question lacks structured public test cases.");
      score -= 15;
    }
    if (!item.timeComplexity) {
      warnings.push("Missing expected time complexity specification.");
      score -= 5;
    }
  }

  // Attribution Honesty Guardrail:
  // Never permit verified_company_question without a credible source description or URL.
  if (
    (item.attributionTier === "verified_company_question" || item.sourceType === "Verified Company Question") &&
    !item.source &&
    !item.sourceUrl
  ) {
    issues.push(
      "Attribution Honesty Violation: 'verified_company_question' requires explicit source citation or sourceUrl."
    );
    score -= 25;
  }

  score = Math.max(0, Math.min(100, score));
  const status: QuestionQualityStatus =
    issues.length > 0 ? "needs_revision" : score >= 80 ? "verified" : "reviewed";

  return {
    questionId: item.id,
    title: item.title,
    status,
    qualityScore: score,
    passed: issues.length === 0,
    issues,
    warnings,
  };
}

/**
 * Scans a catalog for duplicate IDs or identical normalized titles within the same domain.
 */
export function detectDuplicateQuestions(items: QuestionItem[]): {
  duplicateIds: string[];
  nearDuplicateTitles: DuplicateGroup[];
} {
  const idSet = new Set<string>();
  const duplicateIds: string[] = [];
  const titleMap = new Map<string, { ids: string[]; titles: string[] }>();

  for (const item of items) {
    if (idSet.has(item.id)) {
      duplicateIds.push(item.id);
    }
    idSet.add(item.id);

    const sig = `${item.domain.toLowerCase()}::${normalizeQuestionSignature(item.title)}`;
    const entry = titleMap.get(sig) || { ids: [], titles: [] };
    entry.ids.push(item.id);
    entry.titles.push(item.title);
    titleMap.set(sig, entry);
  }

  const nearDuplicateTitles: DuplicateGroup[] = [];
  for (const [sig, val] of titleMap.entries()) {
    if (val.ids.length > 1) {
      nearDuplicateTitles.push({
        normalizedSignature: sig,
        questionIds: val.ids,
        titles: val.titles,
      });
    }
  }

  return { duplicateIds, nearDuplicateTitles };
}

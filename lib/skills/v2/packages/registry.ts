/**
 * lib/skills/v2/packages/registry.ts
 *
 * Central registry for Batch 1 (and future) Skill Practice v2 curriculum packages.
 * Sanitizes answer keys before sending exercises to clients.
 */

import { FullSkillPackage, InteractiveExerciseSpec, SkillLessonPackage } from "../types";
import { getSkillBySlug, resolveSkillSlug, V2_SKILLS } from "../catalog";
import {
  filterPublishedLessonsForStudent,
  getPublishedSkillOverride,
  getSkillDraftPackage,
  isSkillArchivedInCms,
  validateSkillPackageQuality,
} from "../publishing-service";
import { compileUniversalSkillPackage, enrichPackageVisualPedagogy } from "../universal-package-compiler";
import { PYTHON_SKILL_PACKAGE } from "./python-package";
import { JAVA_SKILL_PACKAGE } from "./java-package";
import { REACT_SKILL_PACKAGE } from "./react-package";
import { SQL_SKILL_PACKAGE } from "./sql-package";
import { NUMPY_SKILL_PACKAGE } from "./numpy-package";
import { PANDAS_SKILL_PACKAGE } from "./pandas-package";
import { PROGRAMMING_FUNDAMENTALS_SKILL_PACKAGE } from "./programming-fundamentals-package";
import { JAVASCRIPT_SKILL_PACKAGE } from "./javascript-package";
import { TYPESCRIPT_SKILL_PACKAGE } from "./typescript-package";
import { C_PROGRAMMING_SKILL_PACKAGE } from "./c-programming-package";
import { CPP_SKILL_PACKAGE } from "./cpp-package";
import { HTML_SKILL_PACKAGE } from "./html-package";

export const V2_SKILL_PACKAGES: Record<string, FullSkillPackage> = {
  python: PYTHON_SKILL_PACKAGE,
  java: JAVA_SKILL_PACKAGE,
  react: REACT_SKILL_PACKAGE,
  sql: SQL_SKILL_PACKAGE,
  numpy: NUMPY_SKILL_PACKAGE,
  pandas: PANDAS_SKILL_PACKAGE,
  "programming-fundamentals": PROGRAMMING_FUNDAMENTALS_SKILL_PACKAGE,
  javascript: JAVASCRIPT_SKILL_PACKAGE,
  typescript: TYPESCRIPT_SKILL_PACKAGE,
  "c-programming": C_PROGRAMMING_SKILL_PACKAGE,
  cpp: CPP_SKILL_PACKAGE,
  html: HTML_SKILL_PACKAGE,
};

export function getSkillPackageBySlug(slugOrAlias: string): FullSkillPackage | null {
  const canonical = resolveSkillSlug(slugOrAlias);
  const pkg = V2_SKILL_PACKAGES[canonical];
  return pkg ? enrichPackageVisualPedagogy(pkg) : null;
}

const UNIVERSAL_PACKAGE_CACHE = new Map<string, FullSkillPackage>();

/**
 * Resolves either the CMS-published override, enriched hand-authored vertical slice,
 * or deterministically compiled 20-domain Universal Skill Package.
 *
 * SECURITY / DRAFT ISOLATION CONTRACT:
 * - Default (`includeDraft = false`): NEVER returns unpublished drafts or archived skills to students;
 *   filters out any lesson whose individual `publicationStatus !== "published"`.
 * - Admin Preview (`includeDraft = true`): Loads current CMS working draft for admin verification.
 */
export function getUniversalWorkspacePackage(
  slugOrAlias: string,
  options?: { includeDraft?: boolean }
): FullSkillPackage | null {
  const canonicalSlug = resolveSkillSlug(slugOrAlias);

  if (options?.includeDraft) {
    const draft = getSkillDraftPackage(canonicalSlug);
    if (draft?.packageData) {
      return enrichPackageVisualPedagogy(draft.packageData);
    }
  } else {
    if (isSkillArchivedInCms(canonicalSlug)) {
      return null;
    }
    const publishedOverride = getPublishedSkillOverride(canonicalSlug);
    if (publishedOverride?.snapshotPackage) {
      return filterPublishedLessonsForStudent(
        enrichPackageVisualPedagogy(publishedOverride.snapshotPackage)
      );
    }
  }

  const authored = getSkillPackageBySlug(slugOrAlias);
  if (authored) {
    return options?.includeDraft ? authored : filterPublishedLessonsForStudent(authored);
  }

  const skill = getSkillBySlug(slugOrAlias);
  if (!skill) return null;

  const cached = UNIVERSAL_PACKAGE_CACHE.get(skill.slug);
  if (cached) {
    return options?.includeDraft ? cached : filterPublishedLessonsForStudent(cached);
  }

  const compiled = compileUniversalSkillPackage(skill);
  UNIVERSAL_PACKAGE_CACHE.set(skill.slug, compiled);
  return options?.includeDraft ? compiled : filterPublishedLessonsForStudent(compiled);
}

export function auditAllUniversal348Packages() {
  return V2_SKILLS.map((s) => {
    const pkg = getUniversalWorkspacePackage(s.slug)!;
    return {
      slug: s.slug,
      report: validateSkillPackageQuality(pkg),
    };
  });
}

import { sanitizeAssessmentForClient } from "../assessment-engine";

/**
 * Strips correctIndex, correctIndices, acceptedKeywords, and hidden test cases
 * from client payloads so answers cannot be inspected in browser network tools.
 */
export function sanitizePackageForClient(pkg: FullSkillPackage): FullSkillPackage {
  const sanitizeExercise = (ex: InteractiveExerciseSpec): InteractiveExerciseSpec => {
    const { correctIndex: _hiddenIdx, ...rest } = ex;
    return {
      ...rest,
      testCases: ex.testCases
        ? ex.testCases.filter((tc) => !tc.isHidden)
        : undefined,
    };
  };

  const sanitizeLesson = (l: SkillLessonPackage): SkillLessonPackage => ({
    ...l,
    exercises: l.exercises.map(sanitizeExercise),
  });

  return {
    ...pkg,
    lessons: pkg.lessons.map(sanitizeLesson),
    diagnosticAssessment: pkg.diagnosticAssessment
      ? sanitizeAssessmentForClient(pkg.diagnosticAssessment)
      : undefined,
    assessments: pkg.assessments
      ? pkg.assessments.map(sanitizeAssessmentForClient)
      : undefined,
  };
}

export function auditAllV2SkillPackages() {
  return Object.entries(V2_SKILL_PACKAGES).map(([slug, pkg]) => ({
    slug,
    report: validateSkillPackageQuality(pkg),
  }));
}

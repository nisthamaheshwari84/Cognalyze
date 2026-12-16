/**
 * lib/skills/v2/publishing-service.ts
 *
 * Automated Content Validation Engine & RBAC Publishing State Machine for Cognalyze Skill Practice CMS.
 * Validates:
 * - Zero empty fields or placeholder strings (TODO / lorem / coming soon)
 * - English + Hinglish bilingual parity on lessons
 * - At least one verified official/permitted source citation per skill package
 * - Randomized MCQ answer keys (rejects hardcoded answer-key bias like all index === 0)
 * - Prerequisite DAG cycle freedom
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { SANDBOX_MINIMAL_ENV } from "@/lib/security/code-sandbox-guard";
import {
  AuthoringDraftPackage,
  FullSkillPackage,
  PublicationStatus,
  PublicationVersionSnapshot,
  SkillSourceRecord,
} from "./types";
import { validateSkillDagNoCycles } from "./catalog";
import { validateSourceUrl, validateVideoResourceUrl } from "./source-registry";
import { isSupabaseAvailable, supabaseAdmin } from "@/lib/supabase";

const CMS_STORE_PATH = path.join(process.cwd(), "data", "skill-v2-cms.json");

export interface ContentValidationIssue {
  severity: "error" | "warning";
  code: string;
  target: string;
  message: string;
}

export interface ContentValidationLayerChecks {
  sourcesValid: boolean;
  technicalValid: boolean;
  executionVerified: boolean;
  educationalValid: boolean;
  quizVerified: boolean;
  bilingualParity: boolean;
}

export interface ContentValidationReport {
  passed: boolean;
  checkedAt: string;
  errorsCount: number;
  warningsCount: number;
  issues: ContentValidationIssue[];
  checks?: ContentValidationLayerChecks;
}

export interface ContentReviewRecord {
  id: string;
  entityType: "skill" | "lesson" | "translation" | "project" | "assessment";
  entityId: string;
  reviewerId: string;
  reviewerRole: string;
  decision: "approved" | "changes_requested" | "rejected";
  validationReport: ContentValidationReport;
  notes: string;
  createdAt: string;
}

export interface ContentPublicationRecord {
  id: string;
  entityType: "skill" | "lesson" | "translation" | "project" | "assessment";
  entityId: string;
  version: number;
  status: PublicationStatus;
  publishedBy: string;
  publishedAt: string;
  rollbackOfId?: string;
}

interface CmsState {
  statusByEntity: Record<string, PublicationStatus>;
  reviews: ContentReviewRecord[];
  publications: ContentPublicationRecord[];
  draftPackages: Record<string, AuthoringDraftPackage>;
  publishedPackages: Record<string, PublicationVersionSnapshot>;
  versionSnapshots: PublicationVersionSnapshot[];
  customSources: SkillSourceRecord[];
}

let cmsLoaded = false;
let cmsState: CmsState = {
  statusByEntity: {},
  reviews: [],
  publications: [],
  draftPackages: {},
  publishedPackages: {},
  versionSnapshots: [],
  customSources: [],
};

function loadCmsState(): void {
  if (cmsLoaded) return;
  cmsLoaded = true;
  try {
    if (fs.existsSync(CMS_STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(CMS_STORE_PATH, "utf8"));
      if (parsed && typeof parsed === "object") {
        cmsState = {
          statusByEntity: parsed.statusByEntity || {},
          reviews: Array.isArray(parsed.reviews) ? parsed.reviews : [],
          publications: Array.isArray(parsed.publications) ? parsed.publications : [],
          draftPackages: parsed.draftPackages && typeof parsed.draftPackages === "object" ? parsed.draftPackages : {},
          publishedPackages:
            parsed.publishedPackages && typeof parsed.publishedPackages === "object" ? parsed.publishedPackages : {},
          versionSnapshots: Array.isArray(parsed.versionSnapshots) ? parsed.versionSnapshots : [],
          customSources: Array.isArray(parsed.customSources) ? parsed.customSources : [],
        };
      }
    }
  } catch {
    // Clean default
  }
}

function saveCmsState(): void {
  try {
    const dir = path.dirname(CMS_STORE_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(CMS_STORE_PATH, JSON.stringify(cmsState, null, 2), "utf8");
  } catch {
    // Non-fatal
  }
}

const FORBIDDEN_PLACEHOLDERS = [/\bTODO\b/i, /\bTBD\b/i, /lorem\s+ipsum/i, /coming\s+soon/i, /placeholder\s+content/i];

function hasPlaceholderText(text: string | undefined): boolean {
  if (!text) return true;
  return FORBIDDEN_PLACEHOLDERS.some((rx) => rx.test(text));
}

export function validateSkillPackageQuality(
  pkg: FullSkillPackage,
  opts?: { verifyRunnableExamples?: boolean }
): ContentValidationReport {
  const issues: ContentValidationIssue[] = [];
  let executionVerified = true;

  // 1. Prerequisite DAG cycle check
  const dag = validateSkillDagNoCycles();
  if (!dag.valid) {
    issues.push({
      severity: "error",
      code: "PREREQ_DAG_CYCLE",
      target: pkg.skill.slug,
      message: `Circular prerequisite detected: ${(dag.cycle || []).join(" -> ")}`,
    });
  }

  // 2. Source citations verification
  if (!pkg.sources || pkg.sources.length === 0) {
    issues.push({
      severity: "error",
      code: "NO_VERIFIED_SOURCES",
      target: pkg.skill.slug,
      message: "Skill package must reference at least one verified official or permitted source.",
    });
  } else {
    for (const src of pkg.sources) {
      const check = validateSourceUrl(src.url, src.publisher);
      if (!check.valid) {
        issues.push({
          severity: "error",
          code: "INVALID_SOURCE_CITATION",
          target: src.id,
          message: check.reason || "Source URL failed domain/publisher policy.",
        });
      }
    }
  }

  // 3. Lessons bilingual parity + exercise integrity
  const mcqAnswerIndices: number[] = [];
  if (!pkg.lessons || pkg.lessons.length === 0) {
    issues.push({
      severity: "error",
      code: "NO_LESSONS",
      target: pkg.skill.slug,
      message: "Published skill packages must include progressive structured lessons.",
    });
  } else {
    for (const lesson of pkg.lessons) {
      if (hasPlaceholderText(lesson.en.whatIsIt) || lesson.en.detailedExplanation.length < 120) {
        issues.push({
          severity: "error",
          code: "SHALLOW_OR_PLACEHOLDER_EN",
          target: lesson.slug,
          message: "English lesson must contain substantial instructor-grade conceptual teaching without placeholders.",
        });
      }
      if (hasPlaceholderText(lesson.hinglish.whatIsIt) || lesson.hinglish.detailedExplanation.length < 100) {
        issues.push({
          severity: "error",
          code: "MISSING_OR_PLACEHOLDER_HINGLISH",
          target: lesson.slug,
          message: "Hinglish explanation must be natural, non-placeholder instruction.",
        });
      }
      if (!lesson.sourceIds || lesson.sourceIds.length === 0) {
        issues.push({
          severity: "error",
          code: "LESSON_UNATTRIBUTED",
          target: lesson.slug,
          message: "Lesson must bind at least one registered sourceId.",
        });
      }
      if (!lesson.exercises || lesson.exercises.length < 2) {
        issues.push({
          severity: "error",
          code: "INSUFFICIENT_EXERCISES",
          target: lesson.slug,
          message: "Each lesson requires at least 2 active exercises (coding/comprehension/lab/assessment).",
        });
      }

      const isVerticalSlice = Boolean(pkg.curriculumHierarchy && pkg.curriculumHierarchy.length >= 5);
      if (!lesson.en.revisionNotes || !lesson.hinglish.revisionNotes) {
        issues.push({
          severity: isVerticalSlice ? "error" : "warning",
          code: "MISSING_REVISION_NOTES",
          target: lesson.slug,
          message: "Full vertical-slice lessons must include structured bilingual revisionNotes.",
        });
      }
      if (lesson.videos) {
        for (const vid of lesson.videos) {
          const vCheck = validateVideoResourceUrl(vid.url);
          if (!vCheck.valid || vid.verificationStatus !== "verified" || !vid.title?.trim()) {
            issues.push({
              severity: "error",
              code: "UNVERIFIED_VIDEO_LINK",
              target: vid.id,
              message: vCheck.reason || "Attached lesson videos must be verified HTTPS links from permitted educational hosts.",
            });
          }
          if (!vid.durationMinutes || vid.durationMinutes <= 0) {
            issues.push({
              severity: "warning",
              code: "VIDEO_MISSING_DURATION",
              target: vid.id,
              message: "Specify realistic durationMinutes cleanly for student pacing.",
            });
          }
        }
      }
      for (const ex of lesson.exercises) {
        if (ex.kind === "assessment_mcq") {
          const optsList = ex.options || [];
          const normalizedOpts = new Set(optsList.map((o) => o.trim().toLowerCase()));
          if (typeof ex.correctIndex !== "number" || optsList.length < 3) {
            issues.push({
              severity: "error",
              code: "INVALID_MCQ",
              target: ex.id,
              message: "MCQ exercise must have >= 3 options and a numeric correctIndex.",
            });
          } else {
            if (ex.correctIndex < 0 || ex.correctIndex >= optsList.length) {
              issues.push({
                severity: "error",
                code: "MCQ_INDEX_OUT_OF_BOUNDS",
                target: ex.id,
                message: `correctIndex (${ex.correctIndex}) is outside options range [0..${optsList.length - 1}].`,
              });
            }
            if (normalizedOpts.size !== optsList.length) {
              issues.push({
                severity: "error",
                code: "MCQ_DUPLICATE_OPTIONS",
                target: ex.id,
                message: "MCQ contains duplicate distractor/option strings.",
              });
            }
            if (!ex.explanationEn?.trim() || !ex.explanationHinglish?.trim()) {
              issues.push({
                severity: "error",
                code: "MCQ_MISSING_EXPLANATION",
                target: ex.id,
                message: "MCQ requires both English and Hinglish answer explanations.",
              });
            }
            mcqAnswerIndices.push(ex.correctIndex);
          }
        }
        if (ex.kind === "guided_coding" || ex.kind === "practical_lab") {
          const minCases = ex.language === "sql" ? 1 : 2;
          if (ex.language !== "jsx" && (!ex.testCases || ex.testCases.length < minCases)) {
            issues.push({
              severity: "error",
              code: "INSUFFICIENT_TEST_CASES",
              target: ex.id,
              message: `Coding exercise must define >= ${minCases} deterministic verification test cases.`,
            });
          }
          // Reject Python starter syntax leaking into explicitly non-Python programming skills
          const strictNonPythonSlugs = new Set([
            "go", "rust", "kotlin", "swift", "php", "csharp", "dart",
            "c-programming", "cpp", "java", "javascript", "typescript",
            "html", "css", "sql", "react", "nextjs", "gatsby",
          ]);
          if (
            strictNonPythonSlugs.has(pkg.skill.slug) &&
            (ex.language === "python" || /^\s*def\s+[a-zA-Z_]/m.test(ex.starterCode || ""))
          ) {
            issues.push({
              severity: "error",
              code: "LANGUAGE_PARITY_MISMATCH",
              target: `${pkg.skill.slug}:${ex.id}`,
              message: `Cross-language mismatch: Python syntax/runtime ('${ex.language}') detected inside non-Python skill '${pkg.skill.slug}'.`,
            });
          }
        }
      }

      // Bilingual worked-example code consistency & optional live execution parity check
      const enExamples = lesson.en.stepByStepExamples || [];
      const hiExamples = lesson.hinglish.stepByStepExamples || [];
      if (enExamples.length === 0 || hiExamples.length === 0) {
        issues.push({
          severity: "warning",
          code: "MISSING_WORKED_EXAMPLE",
          target: lesson.slug,
          message: "Lesson should include worked examples in both English and Hinglish.",
        });
      }
      if (opts?.verifyRunnableExamples) {
        for (const example of enExamples) {
          const codeStr = (example.code || "").trim();
          const expOut = (example.expectedOutput || "").trim();
          if (pkg.skill.slug === "python" && /print\(/.test(codeStr)) {
            const run = spawnSync("/usr/bin/python3", ["-I", "-c", codeStr], {
              encoding: "utf8",
              timeout: 2000,
              env: SANDBOX_MINIMAL_ENV,
            });
            const actualOut = (run.stdout || "").trim();
            if (run.status !== 0 || (expOut && actualOut !== expOut && !actualOut.includes(expOut))) {
              executionVerified = false;
              issues.push({
                severity: "error",
                code: "EXAMPLE_EXECUTION_MISMATCH",
                target: `${lesson.slug}:${example.title}`,
                message: `Python example output mismatch: expected '${expOut}', got '${actualOut || run.stderr}'`,
              });
            }
          } else if (pkg.skill.slug === "javascript" && /console\.log\(/.test(codeStr)) {
            const run = spawnSync("node", ["-e", codeStr], {
              encoding: "utf8",
              timeout: 2000,
              env: SANDBOX_MINIMAL_ENV,
            });
            const actualOut = (run.stdout || "").trim();
            if (run.status !== 0 || (expOut && actualOut !== expOut && !actualOut.includes(expOut))) {
              executionVerified = false;
              issues.push({
                severity: "error",
                code: "EXAMPLE_EXECUTION_MISMATCH",
                target: `${lesson.slug}:${example.title}`,
                message: `JavaScript example output mismatch: expected '${expOut}', got '${actualOut || run.stderr}'`,
              });
            }
          }
        }
      }
    }
  }

  // Validate all assessment questions (duplicate options, out-of-bounds answer indices, explanations)
  const allPackageAssessments = [
    ...(pkg.diagnosticAssessment ? [pkg.diagnosticAssessment] : []),
    ...(pkg.assessments || []),
  ];
  for (const assess of allPackageAssessments) {
    for (const q of assess.questions || []) {
      const qOpts = q.options || [];
      if (qOpts.length > 0 && new Set(qOpts.map((o) => o.trim().toLowerCase())).size !== qOpts.length) {
        issues.push({
          severity: "error",
          code: "ASSESSMENT_DUPLICATE_OPTIONS",
          target: `${assess.id}:${q.id}`,
          message: "Assessment question contains duplicate options.",
        });
      }
      if (typeof q.correctIndex === "number" && (q.correctIndex < 0 || q.correctIndex >= qOpts.length)) {
        issues.push({
          severity: "error",
          code: "ASSESSMENT_INVALID_CORRECT_INDEX",
          target: `${assess.id}:${q.id}`,
          message: `Assessment question correctIndex (${q.correctIndex}) is out of bounds.`,
        });
      }
      if (!q.explanationEn?.trim() || !q.explanationHinglish?.trim()) {
        issues.push({
          severity: "error",
          code: "ASSESSMENT_MISSING_EXPLANATION",
          target: `${assess.id}:${q.id}`,
          message: "Assessment question requires both English and Hinglish explanations.",
        });
      }
    }
  }

  // Validate distinct tier assessments when vertical-slice hierarchy is present
  if (pkg.curriculumHierarchy && pkg.curriculumHierarchy.length >= 5) {
    if (!pkg.diagnosticAssessment || pkg.diagnosticAssessment.questions.length < 3) {
      issues.push({
        severity: "error",
        code: "MISSING_ENTRY_DIAGNOSTIC",
        target: pkg.skill.slug,
        message: "Full vertical-slice curriculum requires a Level 0 Entry Diagnostic assessment.",
      });
    }
    const allAssessments = pkg.assessments || [];
    const hasCheckpoint = allAssessments.some((a) => a.assessmentType === "checkpoint");
    const hasModule = allAssessments.some((a) => a.assessmentType === "module");
    const hasFinal = allAssessments.some((a) => a.assessmentType === "final");
    const hasPlacement = allAssessments.some((a) => a.assessmentType === "placement");
    if (!hasCheckpoint || !hasModule || !hasFinal || !hasPlacement) {
      issues.push({
        severity: "error",
        code: "INCOMPLETE_ASSESSMENT_TIERS",
        target: pkg.skill.slug,
        message: "Full vertical slice must provide distinct checkpoint, module, final, and placement assessments.",
      });
    }
  }

  // 4. Answer-key randomization anti-bias check
  if (mcqAnswerIndices.length >= 3) {
    const distinct = new Set(mcqAnswerIndices);
    if (distinct.size === 1) {
      issues.push({
        severity: "error",
        code: "MCQ_ANSWER_KEY_BIAS",
        target: pkg.skill.slug,
        message: `All ${mcqAnswerIndices.length} MCQ answers share index ${mcqAnswerIndices[0]}. Randomize option positions cleanly.`,
      });
    }
  }

  // 5. Projects + rubrics
  if (!pkg.projects || pkg.projects.length === 0) {
    issues.push({
      severity: "error",
      code: "NO_PROJECTS",
      target: pkg.skill.slug,
      message: "Published skill packages require at least 1 capstone/applied project with rubric criteria.",
    });
  } else {
    for (const proj of pkg.projects) {
      if (!proj.rubric || proj.rubric.length < 2 || !proj.acceptanceCriteria || proj.acceptanceCriteria.length < 2) {
        issues.push({
          severity: "error",
          code: "INCOMPLETE_PROJECT_RUBRIC",
          target: proj.id,
          message: "Project requires acceptance criteria and >= 2 rubric scoring criteria.",
        });
      }
    }
  }

  const errorsCount = issues.filter((i) => i.severity === "error").length;
  const hasCode = (c: string) => issues.some((i) => i.severity === "error" && i.code.includes(c));
  return {
    passed: errorsCount === 0,
    checkedAt: new Date().toISOString(),
    errorsCount,
    warningsCount: issues.filter((i) => i.severity === "warning").length,
    issues,
    checks: {
      sourcesValid: !hasCode("SOURCE") && !hasCode("UNATTRIBUTED"),
      technicalValid: !hasCode("PREREQ") && !hasCode("UNVERIFIED_VIDEO") && !hasCode("INSUFFICIENT_TEST_CASES"),
      executionVerified,
      educationalValid: !hasCode("NO_LESSONS") && !hasCode("SHALLOW") && !hasCode("PROJECT"),
      quizVerified: !hasCode("MCQ") && !hasCode("ASSESSMENT") && !hasCode("DIAGNOSTIC"),
      bilingualParity: !hasCode("HINGLISH") && !hasCode("SHALLOW"),
    },
  };
}

export function getCmsSnapshot() {
  loadCmsState();
  return {
    statusByEntity: { ...cmsState.statusByEntity },
    reviews: cmsState.reviews.slice(0, 50),
    publications: cmsState.publications.slice(0, 50),
    draftSlugs: Object.keys(cmsState.draftPackages),
    publishedOverrideSlugs: Object.keys(cmsState.publishedPackages),
    customSources: cmsState.customSources.slice(),
  };
}

export function getSkillDraftPackage(skillSlug: string): AuthoringDraftPackage | null {
  loadCmsState();
  const draft = cmsState.draftPackages[skillSlug];
  return draft ? structuredClone(draft) : null;
}

export function getPublishedSkillOverride(skillSlug: string): PublicationVersionSnapshot | null {
  loadCmsState();
  const status = cmsState.statusByEntity[`skill:${skillSlug}`];
  if (status === "archived") {
    return null;
  }
  const snap = cmsState.publishedPackages[skillSlug];
  return snap ? structuredClone(snap) : null;
}

export function isSkillArchivedInCms(skillSlug: string): boolean {
  loadCmsState();
  return cmsState.statusByEntity[`skill:${skillSlug}`] === "archived";
}

export function getVersionSnapshotsForSkill(skillSlug: string): PublicationVersionSnapshot[] {
  loadCmsState();
  return cmsState.versionSnapshots
    .filter((v) => v.skillSlug === skillSlug)
    .map((v) => structuredClone(v));
}

export function getCmsSourcesForSkill(skillSlug: string): SkillSourceRecord[] {
  loadCmsState();
  return cmsState.customSources.filter((s) => s.skillSlug === skillSlug);
}

export function saveCmsSourceRecord(source: SkillSourceRecord): {
  ok: boolean;
  error?: string;
  source?: SkillSourceRecord;
} {
  loadCmsState();
  const urlCheck = validateSourceUrl(source.url, source.publisher);
  if (!urlCheck.valid) {
    return { ok: false, error: urlCheck.reason || "Source validation failed." };
  }
  const clean: SkillSourceRecord = {
    ...source,
    id: source.id || `src-cms-${crypto.randomBytes(4).toString("hex")}`,
    lastVerifiedAt: source.lastVerifiedAt || new Date().toISOString().slice(0, 10),
  };
  const idx = cmsState.customSources.findIndex((s) => s.id === clean.id);
  if (idx >= 0) {
    cmsState.customSources[idx] = clean;
  } else {
    cmsState.customSources.unshift(clean);
  }
  saveCmsState();
  return { ok: true, source: clean };
}

export function saveSkillDraftPackage(params: {
  skillSlug: string;
  packageData: FullSkillPackage;
  actorId: string;
  notes?: string;
}): {
  ok: boolean;
  error?: string;
  draft?: AuthoringDraftPackage;
  validationReport?: ContentValidationReport;
} {
  loadCmsState();
  if (!params.packageData || params.packageData.skill?.slug !== params.skillSlug) {
    return { ok: false, error: "Package skill slug mismatch." };
  }
  const cloned = structuredClone(params.packageData);
  const draft: AuthoringDraftPackage = {
    skillSlug: params.skillSlug,
    packageData: cloned,
    updatedBy: params.actorId,
    updatedAt: new Date().toISOString(),
    notes: params.notes,
  };
  cmsState.draftPackages[params.skillSlug] = draft;
  const key = `skill:${params.skillSlug}`;
  if (!cmsState.statusByEntity[key] || cmsState.statusByEntity[key] === "archived") {
    cmsState.statusByEntity[key] = "draft";
  }
  saveCmsState();
  return {
    ok: true,
    draft: structuredClone(draft),
    validationReport: validateSkillPackageQuality(cloned),
  };
}

export function filterPublishedLessonsForStudent(pkg: FullSkillPackage): FullSkillPackage {
  const publishedLessons = (pkg.lessons || []).filter(
    (l) => l.publicationStatus === "published"
  );
  if (publishedLessons.length === pkg.lessons.length) {
    return pkg;
  }
  const publishedSlugs = new Set(publishedLessons.map((l) => l.slug));
  const filteredHierarchy = (pkg.curriculumHierarchy || [])
    .map((m) => ({
      ...m,
      topics: m.topics.filter(
        (t) => !t.lessonSlug || publishedSlugs.has(t.lessonSlug)
      ),
    }))
    .filter((m) => m.levelNumber === 0 || m.topics.length > 0);

  return {
    ...pkg,
    lessons: publishedLessons,
    curriculumHierarchy: filteredHierarchy,
  };
}

export function transitionContentStatus(params: {
  entityType: ContentReviewRecord["entityType"];
  entityId: string;
  targetStatus: PublicationStatus;
  actorId: string;
  actorRole: string;
  notes?: string;
  validationReport?: ContentValidationReport;
  packageToPublish?: FullSkillPackage;
}): { ok: boolean; error?: string; status?: PublicationStatus; publication?: ContentPublicationRecord } {
  loadCmsState();
  if (!["admin", "curriculum_reviewer", "founder"].includes(params.actorRole)) {
    return { ok: false, error: "Forbidden: RBAC role cannot publish or review Skill Practice content." };
  }

  const key = `${params.entityType}:${params.entityId}`;
  const candidatePackage =
    params.entityType === "skill"
      ? params.packageToPublish || cmsState.draftPackages[params.entityId]?.packageData
      : undefined;
  const effectiveReport =
    params.validationReport ||
    (candidatePackage ? validateSkillPackageQuality(candidatePackage) : undefined);

  if (params.targetStatus === "published" && effectiveReport && !effectiveReport.passed) {
    return {
      ok: false,
      error: `Cannot publish while ${effectiveReport.errorsCount} automated quality errors remain.`,
    };
  }

  if (effectiveReport) {
    cmsState.reviews.unshift({
      id: `rev-${crypto.randomBytes(5).toString("hex")}`,
      entityType: params.entityType,
      entityId: params.entityId,
      reviewerId: params.actorId,
      reviewerRole: params.actorRole,
      decision: params.targetStatus === "published" || params.targetStatus === "approved" ? "approved" : "changes_requested",
      validationReport: effectiveReport,
      notes: params.notes || "",
      createdAt: new Date().toISOString(),
    });
  }

  const prevCount = cmsState.publications.filter((p) => p.entityId === params.entityId).length;
  const pub: ContentPublicationRecord = {
    id: `pub-${crypto.randomBytes(5).toString("hex")}`,
    entityType: params.entityType,
    entityId: params.entityId,
    version: prevCount + 1,
    status: params.targetStatus,
    publishedBy: params.actorId,
    publishedAt: new Date().toISOString(),
  };
  cmsState.statusByEntity[key] = params.targetStatus;
  cmsState.publications.unshift(pub);

  if (params.entityType === "skill" && params.targetStatus === "published" && candidatePackage) {
    const snapPkg = structuredClone(candidatePackage);
    snapPkg.skill.publicationStatus = "published";
    const snapshot: PublicationVersionSnapshot = {
      id: pub.id,
      skillSlug: params.entityId,
      version: pub.version,
      status: "published",
      publishedBy: params.actorId,
      publishedAt: pub.publishedAt,
      snapshotPackage: snapPkg,
    };
    cmsState.publishedPackages[params.entityId] = snapshot;
    cmsState.versionSnapshots.unshift(snapshot);
  }

  saveCmsState();

  void (async () => {
    try {
      if (!(await isSupabaseAvailable())) return;
      if (effectiveReport && cmsState.reviews[0]) {
        const rev = cmsState.reviews[0];
        await supabaseAdmin.from("content_reviews").insert({
          id: rev.id,
          entity_type: rev.entityType,
          entity_id: rev.entityId,
          reviewer_id: rev.reviewerId,
          reviewer_role: rev.reviewerRole,
          decision: rev.decision,
          validation_report: rev.validationReport,
          notes: rev.notes,
          created_at: rev.createdAt,
        });
      }
      await supabaseAdmin.from("content_publications").insert({
        id: pub.id,
        entity_type: pub.entityType,
        entity_id: pub.entityId,
        version: pub.version,
        published_by: pub.publishedBy,
        published_at: pub.publishedAt,
        rollback_of_id: pub.rollbackOfId || null,
        snapshot_payload: candidatePackage || {},
      });
    } catch {
      // Non-blocking sync when Supabase env unavailable
    }
  })();

  return { ok: true, status: params.targetStatus, publication: pub };
}

export function rollbackPublishedVersion(params: {
  skillSlug: string;
  versionId: string;
  actorId: string;
  actorRole: string;
  notes?: string;
}): { ok: boolean; error?: string; publication?: ContentPublicationRecord } {
  loadCmsState();
  if (!["admin", "curriculum_reviewer", "founder"].includes(params.actorRole)) {
    return { ok: false, error: "Forbidden: RBAC role cannot roll back Skill Practice content." };
  }
  const targetSnap = cmsState.versionSnapshots.find(
    (v) => v.skillSlug === params.skillSlug && v.id === params.versionId
  );
  if (!targetSnap) {
    return { ok: false, error: `Version snapshot '${params.versionId}' not found for '${params.skillSlug}'.` };
  }
  const validation = validateSkillPackageQuality(targetSnap.snapshotPackage);
  if (!validation.passed) {
    return { ok: false, error: `Cannot roll back: target snapshot has ${validation.errorsCount} quality errors.` };
  }

  const prevCount = cmsState.publications.filter((p) => p.entityId === params.skillSlug).length;
  const pub: ContentPublicationRecord = {
    id: `pub-${crypto.randomBytes(5).toString("hex")}`,
    entityType: "skill",
    entityId: params.skillSlug,
    version: prevCount + 1,
    status: "published",
    publishedBy: params.actorId,
    publishedAt: new Date().toISOString(),
    rollbackOfId: targetSnap.id,
  };
  const restoredPkg = structuredClone(targetSnap.snapshotPackage);
  const newSnap: PublicationVersionSnapshot = {
    id: pub.id,
    skillSlug: params.skillSlug,
    version: pub.version,
    status: "published",
    publishedBy: params.actorId,
    publishedAt: pub.publishedAt,
    rollbackOfId: targetSnap.id,
    snapshotPackage: restoredPkg,
  };
  cmsState.statusByEntity[`skill:${params.skillSlug}`] = "published";
  cmsState.publishedPackages[params.skillSlug] = newSnap;
  cmsState.draftPackages[params.skillSlug] = {
    skillSlug: params.skillSlug,
    packageData: structuredClone(restoredPkg),
    updatedBy: params.actorId,
    updatedAt: pub.publishedAt,
    notes: params.notes || `Rolled back to v${targetSnap.version} (${targetSnap.id})`,
  };
  cmsState.publications.unshift(pub);
  cmsState.versionSnapshots.unshift(newSnap);
  saveCmsState();

  return { ok: true, publication: pub };
}

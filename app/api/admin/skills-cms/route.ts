/**
 * app/api/admin/skills-cms/route.ts
 *
 * RBAC-protected Internal Content Ops & Authoring API for Skill Practice v2.
 * Supports:
 * - Full Curriculum, Module, Topic, Subtopic & Bilingual Lesson Authoring (`save_draft`)
 * - Source Citation Verification & Registration (`save_source`)
 * - Automated Quality Validation checks (`validate`)
 * - Structured AI curriculum scaffold drafts strictly isolated to `needs_review` (`generate_draft`)
 * - RBAC Review / Publish transitions with immutable version snapshots (`transition`)
 * - One-click rollback to prior published snapshot (`rollback`)
 * - Sanitized Student Preview payload hydration (`GET ?skillSlug=...`)
 */

import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireAdminOrCronAccess } from "@/lib/security/http-hardening";
import { DNA_NO_STORE_HEADERS } from "@/lib/dna/security-audit";
import {
  V2_DOMAINS,
  V2_SKILLS,
  getSkillBySlug,
  validateSkillDagNoCycles,
} from "@/lib/skills/v2/catalog";
import {
  TRUSTED_SOURCE_PUBLISHERS,
  V2_VERIFIED_SOURCES,
  getVerifiedSourcesForSkill,
} from "@/lib/skills/v2/source-registry";
import {
  auditAllV2SkillPackages,
  getUniversalWorkspacePackage,
  sanitizePackageForClient,
} from "@/lib/skills/v2/packages/registry";
import {
  getCmsSnapshot,
  getCmsSourcesForSkill,
  getSkillDraftPackage,
  getVersionSnapshotsForSkill,
  rollbackPublishedVersion,
  saveCmsSourceRecord,
  saveSkillDraftPackage,
  transitionContentStatus,
  validateSkillPackageQuality,
} from "@/lib/skills/v2/publishing-service";
import { runSkillAiCompletion } from "@/lib/skills/v2/ai-gateway";
import { isSupabaseAvailable, supabaseAdmin } from "@/lib/supabase";
import { FullSkillPackage } from "@/lib/skills/v2/types";
import { TopicQuestionItem } from "@/lib/skills/v2/question-bank-types";
import {
  buildTopicQuestionBankForLesson,
  detectDuplicateTopicQuestions,
  loadCmsTopicQuestionStore,
  normalizeQuestionFingerprint,
  saveCmsTopicQuestionStore,
} from "@/lib/skills/v2/topic-question-bank";
import { listAllQuestionReports, resolveQuestionReport } from "@/lib/skills/v2/question-telemetry";
import { runVerifiedExerciseExecution } from "@/lib/skills/v2/server-code-runner";
import {
  createCompetencyChangeProposal,
  listCompetencyChangeProposals,
  transitionAssessmentBlueprintGovernance,
  transitionCompetencyProposalStatus,
} from "@/lib/skills/v2/dna-lifecycle-bridge";
import { AssessmentGovernanceStatus, SkillAssessmentBlueprint } from "@/lib/skills/v2/assessment-types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const guard = await requireAdminOrCronAccess(req);
  if (!guard.authorized) return guard.response;

  const { searchParams } = new URL(req.url);
  const detailSlug = searchParams.get("skillSlug")?.trim();

  if (detailSlug) {
    const skill = getSkillBySlug(detailSlug);
    if (!skill) {
      return NextResponse.json(
        { success: false, error: `Unknown skill '${detailSlug}'.` },
        { status: 404, headers: DNA_NO_STORE_HEADERS }
      );
    }

    const cms = getCmsSnapshot();
    const draftPkg = getUniversalWorkspacePackage(skill.slug, { includeDraft: true });
    const draftMeta = getSkillDraftPackage(skill.slug);
    const studentLivePkg = getUniversalWorkspacePackage(skill.slug, { includeDraft: false });
    const validationReport = draftPkg ? validateSkillPackageQuality(draftPkg) : null;
    const versions = getVersionSnapshotsForSkill(skill.slug).map((v) => ({
      id: v.id,
      version: v.version,
      status: v.status,
      publishedBy: v.publishedBy,
      publishedAt: v.publishedAt,
      rollbackOfId: v.rollbackOfId,
      lessonsCount: v.snapshotPackage.lessons.length,
    }));
    const skillSources = [
      ...getCmsSourcesForSkill(skill.slug),
      ...getVerifiedSourcesForSkill(skill.slug),
    ];

    return NextResponse.json(
      {
        success: true,
        skill,
        cmsStatus: cms.statusByEntity[`skill:${skill.slug}`] || skill.publicationStatus,
        hasDraftOverride: Boolean(draftMeta),
        draftUpdatedAt: draftMeta?.updatedAt || null,
        draftPackage: draftPkg,
        previewStudentPackage: draftPkg ? sanitizePackageForClient(draftPkg) : null,
        publishedStudentLessonsCount: studentLivePkg?.lessons.length ?? 0,
        validationReport,
        versions,
        sources: skillSources,
        trustedPublishers: Object.keys(TRUSTED_SOURCE_PUBLISHERS),
      },
      { headers: DNA_NO_STORE_HEADERS }
    );
  }

  const dag = validateSkillDagNoCycles();
  const cms = getCmsSnapshot();
  const packageAudits = auditAllV2SkillPackages().map((a) => ({
    slug: a.slug,
    passed: a.report.passed,
    errorsCount: a.report.errorsCount,
    warningsCount: a.report.warningsCount,
    issues: a.report.issues,
  }));

  return NextResponse.json(
    {
      success: true,
      dagValid: dag.valid,
      dagCycle: dag.cycle || null,
      totalDomains: V2_DOMAINS.length,
      totalSkills: V2_SKILLS.length,
      publishedSkillsCount: V2_SKILLS.filter((s) => s.readinessState === "Published").length,
      sourcesCount: V2_VERIFIED_SOURCES.length + cms.customSources.length,
      packageAudits,
      domains: V2_DOMAINS.map((d) => ({ id: d.id, slug: d.slug, title: d.title })),
      skills: V2_SKILLS.map((s) => ({
        ...s,
        cmsOverrideStatus: cms.statusByEntity[`skill:${s.slug}`] || null,
        hasDraftOverride: cms.draftSlugs.includes(s.slug),
        sourcesCount:
          V2_VERIFIED_SOURCES.filter((src) => src.skillSlug === s.slug).length +
          cms.customSources.filter((src) => src.skillSlug === s.slug).length,
      })),
      sources: [...cms.customSources, ...V2_VERIFIED_SOURCES],
      trustedPublishers: Object.keys(TRUSTED_SOURCE_PUBLISHERS),
      reviews: cms.reviews,
      publications: cms.publications,
    },
    { headers: DNA_NO_STORE_HEADERS }
  );
}

export async function POST(req: NextRequest) {
  const guard = await requireAdminOrCronAccess(req);
  if (!guard.authorized) return guard.response;

  try {
    const body = await req.json();
    const {
      action = "transition",
      entityType = "skill",
      entityId,
      targetStatus,
      notes,
      packageData,
      sourceData,
      versionId,
    } = body;

    if (action === "save_draft") {
      const slug = String(entityId || packageData?.skill?.slug || "");
      const skill = getSkillBySlug(slug);
      if (!skill || !packageData) {
        return NextResponse.json(
          { success: false, error: "Valid skill slug and packageData are required." },
          { status: 400, headers: DNA_NO_STORE_HEADERS }
        );
      }

      const saved = saveSkillDraftPackage({
        skillSlug: skill.slug,
        packageData: packageData as FullSkillPackage,
        actorId: "admin_operator",
        notes,
      });
      if (!saved.ok) {
        return NextResponse.json(
          { success: false, error: saved.error },
          { status: 400, headers: DNA_NO_STORE_HEADERS }
        );
      }
      return NextResponse.json(
        {
          success: true,
          draft: saved.draft,
          validationReport: saved.validationReport,
        },
        { headers: DNA_NO_STORE_HEADERS }
      );
    }

    if (action === "validate") {
      const slug = String(entityId || packageData?.skill?.slug || "");
      const pkg =
        (packageData as FullSkillPackage | undefined) ||
        getUniversalWorkspacePackage(slug, { includeDraft: true });
      if (!pkg) {
        return NextResponse.json(
          { success: false, error: `Unknown skill '${slug}'.` },
          { status: 404, headers: DNA_NO_STORE_HEADERS }
        );
      }
      return NextResponse.json(
        {
          success: true,
          validationReport: validateSkillPackageQuality(pkg),
        },
        { headers: DNA_NO_STORE_HEADERS }
      );
    }

    if (action === "save_source") {
      if (!sourceData || !sourceData.skillSlug || !sourceData.url || !sourceData.publisher) {
        return NextResponse.json(
          { success: false, error: "sourceData with skillSlug, publisher, and HTTPS url is required." },
          { status: 400, headers: DNA_NO_STORE_HEADERS }
        );
      }
      const res = saveCmsSourceRecord({
        id: sourceData.id || `src-cms-${crypto.randomBytes(4).toString("hex")}`,
        skillSlug: String(sourceData.skillSlug),
        title: String(sourceData.title || "Official Reference"),
        publisher: String(sourceData.publisher),
        url: String(sourceData.url),
        sourceType: sourceData.sourceType || "official_docs",
        licenseOrPermission: String(sourceData.licenseOrPermission || "Official Reference Link"),
        verificationStatus: "verified",
        lastVerifiedAt: new Date().toISOString().slice(0, 10),
        summary: String(sourceData.summary || ""),
      });
      if (!res.ok) {
        return NextResponse.json(
          { success: false, error: res.error },
          { status: 400, headers: DNA_NO_STORE_HEADERS }
        );
      }
      return NextResponse.json(
        { success: true, source: res.source },
        { headers: DNA_NO_STORE_HEADERS }
      );
    }

    if (action === "list_topic_questions") {
      const slug = String(body.skillSlug || "");
      const topicSlug = String(body.topicSlug || "");
      const pkg = getUniversalWorkspacePackage(slug, { includeDraft: true });
      if (!pkg) {
        return NextResponse.json(
          { success: false, error: `Unknown skill '${slug}'.` },
          { status: 404, headers: DNA_NO_STORE_HEADERS }
        );
      }
      const lesson = pkg.lessons.find((l) => l.slug === topicSlug) || pkg.lessons[0];
      const questions = lesson
        ? buildTopicQuestionBankForLesson({ skill: pkg.skill, lesson, includeDrafts: true })
        : [];
      const duplicates = detectDuplicateTopicQuestions(questions);
      return NextResponse.json(
        { success: true, skillSlug: pkg.skill.slug, topicSlug: lesson?.slug, questions, duplicates },
        { headers: DNA_NO_STORE_HEADERS }
      );
    }

    if (action === "upsert_topic_question") {
      const q = body.question as TopicQuestionItem | undefined;
      if (!q || !q.skillSlug || !q.topicSlug || !q.promptEn) {
        return NextResponse.json(
          { success: false, error: "question with skillSlug, topicSlug, and promptEn required." },
          { status: 400, headers: DNA_NO_STORE_HEADERS }
        );
      }
      const pkg = getUniversalWorkspacePackage(q.skillSlug, { includeDraft: true });
      const lesson = pkg?.lessons.find((l) => l.slug === q.topicSlug);
      if (!pkg || !lesson) {
        return NextResponse.json(
          { success: false, error: "Invalid skillSlug or topicSlug." },
          { status: 404, headers: DNA_NO_STORE_HEADERS }
        );
      }

      const existingBank = buildTopicQuestionBankForLesson({
        skill: pkg.skill,
        lesson,
        includeDrafts: true,
      });
      const fp = normalizeQuestionFingerprint(q);
      const duplicate = existingBank.find(
        (other) => other.id !== q.id && normalizeQuestionFingerprint(other) === fp
      );
      if (duplicate) {
        return NextResponse.json(
          {
            success: false,
            error: `Duplicate question detected matching existing ID '${duplicate.id}'.`,
          },
          { status: 409, headers: DNA_NO_STORE_HEADERS }
        );
      }

      const store = loadCmsTopicQuestionStore();
      const key = `${pkg.skill.slug}::${lesson.slug}`;
      const arr = store.bySkillTopic[key] || [];
      const idx = arr.findIndex((item) => item.id === q.id);
      const nextVersion = idx >= 0 ? arr[idx].version + 1 : (q.version || 1);
      const saved: TopicQuestionItem = {
        ...q,
        version: nextVersion,
        publicationStatus: "draft", // Unverified edits NEVER publish silently!
        verifiedByRuntime: false,
      };
      if (idx >= 0) arr[idx] = saved;
      else arr.push(saved);
      store.bySkillTopic[key] = arr;
      saveCmsTopicQuestionStore(store);
      return NextResponse.json({ success: true, question: saved }, { headers: DNA_NO_STORE_HEADERS });
    }

    if (action === "validate_topic_question_runtime") {
      const q = body.question as TopicQuestionItem | undefined;
      if (!q || !q.referenceSolution || !q.language) {
        return NextResponse.json(
          { success: false, error: "question with language and referenceSolution required for runtime check." },
          { status: 400, headers: DNA_NO_STORE_HEADERS }
        );
      }
      const run = await runVerifiedExerciseExecution({
        language: q.language,
        code: q.referenceSolution,
        entryFunction: q.entryFunction || "solve",
        testCases: q.testCases || [],
        expectedDomChecks: q.acceptedKeywords,
        topicTitle: q.topicTitle || q.topicSlug,
      });
      return NextResponse.json({ success: true, runtimeResult: run }, { headers: DNA_NO_STORE_HEADERS });
    }

    if (action === "transition_topic_question") {
      const skillSlug = String(body.skillSlug || "");
      const topicSlug = String(body.topicSlug || "");
      const questionId = String(body.questionId || "");
      const qStatus = body.targetStatus as TopicQuestionItem["publicationStatus"];
      if (!questionId || !["verified_published", "draft", "withdrawn"].includes(qStatus)) {
        return NextResponse.json(
          { success: false, error: "Valid questionId and targetStatus (verified_published | draft | withdrawn) required." },
          { status: 400, headers: DNA_NO_STORE_HEADERS }
        );
      }
      const store = loadCmsTopicQuestionStore();
      if (qStatus === "withdrawn") {
        if (!store.withdrawnIds.includes(questionId)) {
          store.withdrawnIds.push(questionId);
        }
      } else {
        store.withdrawnIds = store.withdrawnIds.filter((id) => id !== questionId);
      }
      const key = `${skillSlug}::${topicSlug}`;
      const arr = store.bySkillTopic[key] || [];
      const item = arr.find((x) => x.id === questionId);
      if (item) {
        if (qStatus === "verified_published" && item.testCases && item.testCases.length > 0 && !item.referenceSolution) {
          return NextResponse.json(
            { success: false, error: "Coding questions require a referenceSolution validated against tests before publishing." },
            { status: 400, headers: DNA_NO_STORE_HEADERS }
          );
        }
        item.publicationStatus = qStatus;
      }
      saveCmsTopicQuestionStore(store);
      return NextResponse.json({ success: true, questionId, status: qStatus }, { headers: DNA_NO_STORE_HEADERS });
    }

    if (action === "list_reported_errors") {
      return NextResponse.json(
        { success: true, reports: listAllQuestionReports() },
        { headers: DNA_NO_STORE_HEADERS }
      );
    }

    if (action === "resolve_reported_error") {
      const reportId = String(body.reportId || "");
      const status = body.status === "withdrawn_question" ? "withdrawn_question" : "resolved";
      const updated = resolveQuestionReport(reportId, status);
      if (!updated) {
        return NextResponse.json(
          { success: false, error: "Report not found." },
          { status: 404, headers: DNA_NO_STORE_HEADERS }
        );
      }
      if (status === "withdrawn_question") {
        const store = loadCmsTopicQuestionStore();
        if (!store.withdrawnIds.includes(updated.questionId)) {
          store.withdrawnIds.push(updated.questionId);
          saveCmsTopicQuestionStore(store);
        }
      }
      return NextResponse.json({ success: true, report: updated }, { headers: DNA_NO_STORE_HEADERS });
    }

    if (action === "transition_assessment_blueprint") {
      const skillSlug = String(body.skillSlug || "");
      const roleFlavor = String(body.roleFlavor || "general");
      const targetGov = body.targetStatus as AssessmentGovernanceStatus;
      const customBlueprint = body.blueprint as SkillAssessmentBlueprint | undefined;
      const gov = transitionAssessmentBlueprintGovernance({
        skillSlug,
        roleFlavor,
        targetStatus: targetGov,
        reviewerId: "admin_operator",
        customBlueprint,
      });
      if (!gov.ok) {
        return NextResponse.json(
          { success: false, error: gov.error },
          { status: 400, headers: DNA_NO_STORE_HEADERS }
        );
      }
      return NextResponse.json(
        { success: true, blueprint: gov.blueprint },
        { headers: DNA_NO_STORE_HEADERS }
      );
    }

    if (action === "propose_competency_update") {
      const proposal = createCompetencyChangeProposal({
        skillSlug: String(body.skillSlug || ""),
        affectedRoles: Array.isArray(body.affectedRoles) ? body.affectedRoles : [],
        sourceCitation: String(body.sourceCitation || ""),
        changeSummary: String(body.changeSummary || ""),
        proposedBy: "admin_operator",
      });
      return NextResponse.json({ success: true, proposal }, { headers: DNA_NO_STORE_HEADERS });
    }

    if (action === "list_competency_proposals") {
      return NextResponse.json(
        { success: true, proposals: listCompetencyChangeProposals() },
        { headers: DNA_NO_STORE_HEADERS }
      );
    }

    if (action === "review_competency_proposal") {
      const updated = transitionCompetencyProposalStatus({
        proposalId: String(body.proposalId || ""),
        targetStatus: body.targetStatus as AssessmentGovernanceStatus,
        reviewerId: "admin_operator",
      });
      if (!updated) {
        return NextResponse.json(
          { success: false, error: "Proposal not found." },
          { status: 404, headers: DNA_NO_STORE_HEADERS }
        );
      }
      return NextResponse.json({ success: true, proposal: updated }, { headers: DNA_NO_STORE_HEADERS });
    }

    if (action === "rollback") {
      const slug = String(entityId || "");
      if (!slug || !versionId) {
        return NextResponse.json(
          { success: false, error: "entityId and versionId are required for rollback." },
          { status: 400, headers: DNA_NO_STORE_HEADERS }
        );
      }
      const res = rollbackPublishedVersion({
        skillSlug: slug,
        versionId: String(versionId),
        actorId: "admin_operator",
        actorRole: "admin",
        notes,
      });
      if (!res.ok) {
        return NextResponse.json(
          { success: false, error: res.error },
          { status: 400, headers: DNA_NO_STORE_HEADERS }
        );
      }
      return NextResponse.json(
        { success: true, publication: res.publication },
        { headers: DNA_NO_STORE_HEADERS }
      );
    }

    if (action === "generate_draft") {
      const skill = getSkillBySlug(String(entityId || ""));
      if (!skill) {
        return NextResponse.json(
          { success: false, error: `Unknown skill '${entityId}'.` },
          { status: 404, headers: DNA_NO_STORE_HEADERS }
        );
      }
      const srcs = [...getCmsSourcesForSkill(skill.slug), ...getVerifiedSourcesForSkill(skill.slug)];
      const jobId = `job-${crypto.randomBytes(5).toString("hex")}`;
      const draftRes = await runSkillAiCompletion(
        {
          candidateId: "admin_operator",
          feature: "admin_cms_curriculum_draft",
          systemPrompt:
            "Generate a structured Level 0-5 curriculum outline JSON (modules, topics, subtopics, checkpoint quiz ideas, and capstone ideas) strictly grounded in official docs. Never mark as published.",
          userPrompt: `Skill: ${skill.title} (${skill.slug})\nTagline: ${skill.tagline}\nLearning Outcomes: ${skill.learningOutcomes.join("; ")}\nSources: ${srcs.map((s) => `${s.publisher}: ${s.url}`).join(", ") || "Official reference docs required"}`,
          temperature: 0.2,
          maxTokens: 900,
        },
        JSON.stringify({
          skillSlug: skill.slug,
          status: "needs_review",
          recommendedModules: [
            "Level 0: Diagnostic",
            "Level 1: Foundations",
            "Level 2: Core Patterns",
            "Level 3: Internals & Debugging",
            "Level 4: Applied Project",
            "Level 5: Placement",
          ],
        })
      );

      if (await isSupabaseAvailable()) {
        try {
          await supabaseAdmin.from("content_generation_jobs").insert({
            id: jobId,
            skill_slug: skill.slug,
            target_scope: "full_curriculum_draft",
            requested_by: "admin_operator",
            status: "needs_review",
            output_summary: { providerUsed: draftRes.providerUsed, preview: draftRes.data.slice(0, 1200) },
          });
        } catch {}
      }

      return NextResponse.json(
        {
          success: true,
          jobId,
          status: "needs_review",
          providerUsed: draftRes.providerUsed,
          draftPreview: draftRes.data,
        },
        { headers: DNA_NO_STORE_HEADERS }
      );
    }

    if (!entityId || !targetStatus) {
      return NextResponse.json(
        { success: false, error: "entityId and targetStatus are required." },
        { status: 400, headers: DNA_NO_STORE_HEADERS }
      );
    }

    if (entityType === "skill" && !getSkillBySlug(entityId)) {
      return NextResponse.json(
        { success: false, error: `Unknown skill '${entityId}'.` },
        { status: 404, headers: DNA_NO_STORE_HEADERS }
      );
    }

    const pkg =
      entityType === "skill"
        ? (packageData as FullSkillPackage | undefined) ||
          getUniversalWorkspacePackage(entityId, { includeDraft: true })
        : null;
    const validationReport = pkg ? validateSkillPackageQuality(pkg) : undefined;

    const res = transitionContentStatus({
      entityType,
      entityId,
      targetStatus,
      actorId: "admin_operator",
      actorRole: "admin",
      notes,
      validationReport,
      packageToPublish: pkg || undefined,
    });

    if (!res.ok) {
      return NextResponse.json(
        { success: false, error: res.error, validationReport },
        { status: 403, headers: DNA_NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        success: true,
        status: res.status,
        publication: res.publication,
        validationReport,
      },
      { headers: DNA_NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed CMS transition.";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500, headers: DNA_NO_STORE_HEADERS }
    );
  }
}

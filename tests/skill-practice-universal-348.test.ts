import fs from "node:fs";
import path from "node:path";
import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";

import { V2_DOMAINS, V2_SKILLS } from "../lib/skills/v2/catalog";
import { findWebSourcedProfileForSkill } from "../lib/skills/v2/domain-curricula-web-sourced";
import { validateVideoResourceUrl } from "../lib/skills/v2/source-registry";
import {
  auditAllUniversal348Packages,
  getUniversalWorkspacePackage,
  sanitizePackageForClient,
} from "../lib/skills/v2/packages/registry";
import { getCandidateAllSkillMasterySnapshots } from "../lib/skills/v2/evidence-ledger";
import { POST as practicePost } from "../app/api/skills/v2/practice/route";
import { POST as tutorPost } from "../app/api/skills/v2/tutor/route";

describe("Universal 348-Skill Curriculum & Visual Pedagogy Coverage Suite", () => {
  const testCandidate = `test-univ-348-${Date.now()}`;

  after(() => {
    for (const rel of [
      "skill-v2-evidence.json",
      "skill-v2-assessment-attempts.json",
      "skill-v2-learning-memory.json",
    ]) {
      const p = path.join(process.cwd(), "data", rel);
      if (fs.existsSync(p)) {
        try {
          const raw = JSON.parse(fs.readFileSync(p, "utf8"));
          if (raw && typeof raw === "object" && testCandidate in raw) {
            delete raw[testCandidate];
            fs.writeFileSync(p, JSON.stringify(raw, null, 2), "utf8");
          }
        } catch {}
      }
    }
  });

  it("1. ALL 348 catalog skills resolve full Level 0-4 packages passing Quality Gate (0 errors, 0 warnings) with rich visual cards", () => {
    assert.equal(V2_SKILLS.length, 348);
    const audits = auditAllUniversal348Packages();
    assert.equal(audits.length, 348);

    for (const a of audits) {
      assert.equal(
        a.report.passed,
        true,
        `Universal package ${a.slug} failed: ${JSON.stringify(a.report.issues)}`
      );
      assert.equal(a.report.errorsCount, 0, `${a.slug} errors`);
      assert.equal(a.report.warningsCount, 0, `${a.slug} warnings`);

      const pkg = getUniversalWorkspacePackage(a.slug)!;
      assert.ok(pkg, `Missing universal package for ${a.slug}`);
      assert.ok((pkg.curriculumHierarchy?.length || 0) >= 4, `${a.slug} hierarchy < 4`);
      assert.ok(pkg.diagnosticAssessment, `${a.slug} missing diagnostic`);
      assert.ok((pkg.assessments?.length || 0) >= 3, `${a.slug} missing tier assessments`);
      assert.ok(pkg.projects.length >= 1, `${a.slug} missing projects`);

      // Verify Phase 2 domain-tailored coverage + verified curated video resource on lesson 1
      assert.ok(
        findWebSourcedProfileForSkill(pkg.skill.slug, pkg.skill.domainId) !== null,
        `${a.slug} missing domain web-sourced curriculum profile`
      );
      const primaryVideos = pkg.lessons[0]?.videos || [];
      assert.ok(primaryVideos.length >= 1, `${a.slug} missing verified video on foundational lesson`);
      for (const v of primaryVideos) {
        assert.equal(v.verificationStatus, "verified");
        assert.equal(validateVideoResourceUrl(v.url).valid, true, `${a.slug} invalid video URL: ${v.url}`);
      }

      for (const l of pkg.lessons) {
        assert.ok((l.en.analogySteps?.length || 0) >= 3, `${a.slug}:${l.slug} missing analogySteps`);
        assert.ok((l.en.syntaxCallouts?.length || 0) >= 2, `${a.slug}:${l.slug} missing syntaxCallouts`);
        assert.ok((l.en.flowchartSteps?.length || 0) >= 3, `${a.slug}:${l.slug} missing flowchartSteps`);
        assert.ok((l.en.dryRunTrace?.length || 0) >= 2, `${a.slug}:${l.slug} missing dryRunTrace`);
        assert.ok(l.en.revisionNotes && l.hinglish.revisionNotes, `${a.slug}:${l.slug} missing revisionNotes`);
      }

      const safe = sanitizePackageForClient(pkg);
      for (const q of safe.diagnosticAssessment?.questions || []) {
        assert.equal((q as unknown as Record<string, unknown>).correctIndex, undefined);
      }
    }
    assert.equal(V2_DOMAINS.length, 20);
  });

  it("2. Cross-domain synthesized skills (CSS, Next.js, PostgreSQL, ML) verify real execution, tutor & Tier 7 projects", async () => {
    // A. CSS live preview validation
    const cssRes = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_exercise",
          candidateId: testCandidate,
          skillSlug: "css",
          exerciseId: "css-ex-1",
          code: `<main><section class="card-grid"><h2>CSS Grid</h2></section></main>`,
        }),
      })
    );
    assert.equal((await cssRes.json()).passed, true);

    // B. Next.js live JSX compilation
    const nextPkg = getUniversalWorkspacePackage("nextjs")!;
    const nextRes = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_exercise",
          candidateId: testCandidate,
          skillSlug: "nextjs",
          exerciseId: nextPkg.lessons[0].exercises[0].id,
          code: nextPkg.lessons[0].exercises[0].starterCode,
        }),
      })
    );
    assert.equal((await nextRes.json()).passed, true);

    // C. Machine Learning executes in python3 -I sandbox (rejects empty/broken code)
    const mlFailRes = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_exercise",
          candidateId: testCandidate,
          skillSlug: "machine-learning",
          exerciseId: "machine-learning-ex-1",
          code: `def machine_learning_step_1(items):\n    return -999\n`,
        }),
      })
    );
    assert.equal((await mlFailRes.json()).passed, false);

    const mlPkg = getUniversalWorkspacePackage("machine-learning")!;
    const mlPassRes = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_exercise",
          candidateId: testCandidate,
          skillSlug: "machine-learning",
          exerciseId: mlPkg.lessons[0].exercises[0].id,
          code: mlPkg.lessons[0].exercises[0].starterCode,
        }),
      })
    );
    assert.equal((await mlPassRes.json()).passed, true);

    // D. PostgreSQL SQLite execution & Tier 7 project submission
    const pgPkg = getUniversalWorkspacePackage("postgresql")!;
    const pgProjRes = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_project",
          candidateId: testCandidate,
          skillSlug: "postgresql",
          projectId: pgPkg.projects[0].id,
          code: pgPkg.projects[0].starterTemplate,
        }),
      })
    );
    assert.equal((await pgProjRes.json()).passed, true);

    // E. Diagnostic exemption & Contextual AI Tutor on synthesized skill ("gatsby")
    const gatsbyTutor = await tutorPost(
      new NextRequest("http://localhost:3000/api/skills/v2/tutor", {
        method: "POST",
        body: JSON.stringify({
          candidateId: testCandidate,
          skillSlug: "gatsby",
          lessonSlug: "gatsby-foundations",
          language: "hinglish",
          mode: "explain",
        }),
      })
    );
    const gatsbyTutorJson = await gatsbyTutor.json();
    assert.equal(gatsbyTutorJson.success, true);
    assert.ok(gatsbyTutorJson.reply.includes("Gatsby") || gatsbyTutorJson.reply.includes("Foundations"));

    const snaps = await getCandidateAllSkillMasterySnapshots(testCandidate);
    assert.equal(snaps["postgresql"]?.highestTier, 7);
    assert.equal(snaps["machine-learning"]?.highestTier, 3);
  });
});

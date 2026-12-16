import fs from "node:fs";
import path from "node:path";
import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";

import { getSkillBySlug } from "../lib/skills/v2/catalog";
import { JAVASCRIPT_SKILL_PACKAGE } from "../lib/skills/v2/packages/javascript-package";
import { SQL_SKILL_PACKAGE } from "../lib/skills/v2/packages/sql-package";
import { auditAllV2SkillPackages, sanitizePackageForClient } from "../lib/skills/v2/packages/registry";
import { validateSkillPackageQuality } from "../lib/skills/v2/publishing-service";
import { getCandidateAllSkillMasterySnapshots } from "../lib/skills/v2/evidence-ledger";
import { executeInRemoteJudge0 } from "../lib/skills/v2/sandbox-executor";
import { POST as practicePost } from "../app/api/skills/v2/practice/route";
import { GET as memoryGet, POST as memoryPost } from "../app/api/skills/v2/memory/route";
import { POST as tutorPost } from "../app/api/skills/v2/tutor/route";
import { GET as adminCmsGet } from "../app/api/admin/skills-cms/route";

describe("Cognalyze Skill Practice Ultimate Ecosystem — Phases 1–4 Verification", () => {
  const testCandidate = `test-ult-${Date.now()}`;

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

  it("1. All 4 Published vertical slices pass Automated Quality Gate with 0 errors and 0 warnings", () => {
    for (const slug of ["python", "html", "javascript", "sql"]) {
      const s = getSkillBySlug(slug);
      assert.equal(s?.readinessState, "Published", `${slug} must be Published`);
      assert.equal(s?.availabilityStatus, "Available", `${slug} must be Available`);
    }

    for (const pkg of [JAVASCRIPT_SKILL_PACKAGE, SQL_SKILL_PACKAGE]) {
      const report = validateSkillPackageQuality(pkg);
      assert.equal(report.passed, true, JSON.stringify(report.issues));
      assert.equal(report.errorsCount, 0);
      assert.equal(report.warningsCount, 0);
      assert.ok((pkg.curriculumHierarchy?.length || 0) >= 5);
      assert.ok(pkg.lessons.length >= 4);
      assert.equal(pkg.projects.length, 3);
      assert.ok(pkg.diagnosticAssessment);
      assert.equal(pkg.assessments?.length, 4);

      const safe = sanitizePackageForClient(pkg);
      for (const a of safe.assessments || []) {
        for (const q of a.questions) {
          assert.equal((q as unknown as Record<string, unknown>).correctIndex, undefined);
          assert.equal((q as unknown as Record<string, unknown>).correctIndices, undefined);
        }
      }
    }

    const audits = auditAllV2SkillPackages();
    assert.equal(audits.length, 12);
    for (const a of audits) {
      assert.equal(a.report.errorsCount, 0, `${a.slug} failed: ${JSON.stringify(a.report.issues)}`);
    }
  });

  it("2. JavaScript Vertical Slice executes Level 0–5 assessments, coding labs & 3 progressive projects cleanly", async () => {
    const diagRes = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_assessment",
          candidateId: testCandidate,
          skillSlug: "javascript",
          assessmentId: "js-assess-diagnostic-l0",
          answers: [
            { questionId: "js-diag-q1", selectedIndex: 1 },
            { questionId: "js-diag-q2", selectedIndex: 1 },
            { questionId: "js-diag-q3", selectedIndex: 0 }, // wrong
            { questionId: "js-diag-q4", selectedIndices: [0] }, // wrong
          ],
        }),
      })
    );
    const diagJson = await diagRes.json();
    assert.equal(diagJson.attempt.scorePercent, 50);
    assert.ok(diagJson.unlockedState.exemptedModuleIds.includes("js-mod-1"));
    assert.ok(!diagJson.unlockedState.exemptedModuleIds.includes("js-mod-3"));

    const exRes = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_exercise",
          candidateId: testCandidate,
          skillSlug: "javascript",
          exerciseId: "js-v2-ex-safe-freq",
          code: `function safeWordTally(tokens) { const c = Object.create(null); for (const t of tokens) if (typeof t === "string" && t) c[t] = (c[t] || 0) + 1; return { ...c }; }`,
        }),
      })
    );
    const exJson = await exRes.json();
    assert.equal(exJson.passed, true);

    const finalRes = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_assessment",
          candidateId: testCandidate,
          skillSlug: "javascript",
          assessmentId: "js-assess-final",
          answers: [
            { questionId: "js-fin-q1", selectedIndex: 1 },
            { questionId: "js-fin-q2", selectedIndex: 0 },
            { questionId: "js-fin-q3", selectedIndices: [0, 2, 3] },
            { questionId: "js-fin-q4", selectedIndex: 1 },
          ],
        }),
      })
    );
    assert.equal((await finalRes.json()).attempt.passed, true);

    for (const p of JAVASCRIPT_SKILL_PACKAGE.projects) {
      const pRes = await practicePost(
        new NextRequest("http://localhost:3000/api/skills/v2/practice", {
          method: "POST",
          body: JSON.stringify({
            action: "submit_project",
            candidateId: testCandidate,
            skillSlug: "javascript",
            projectId: p.id,
            code: p.starterTemplate,
          }),
        })
      );
      assert.equal((await pRes.json()).passed, true, `JS project ${p.id} failed`);
    }

    const snaps = await getCandidateAllSkillMasterySnapshots(testCandidate);
    assert.equal(snaps["javascript"]?.highestTier, 7);
    assert.equal(snaps["javascript"]?.readinessLabel, "Verified Mastery");
  });

  it("3. SQL Vertical Slice executes live scratchpad result tables, exercises, assessments & 3 projects", async () => {
    const scratchRes = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "run_sql_scratch",
          candidateId: testCandidate,
          skillSlug: "sql",
          code: "SELECT user_id, country FROM users ORDER BY user_id ASC LIMIT 3;",
        }),
      })
    );
    const scratchJson = await scratchRes.json();
    assert.equal(scratchJson.success, true);
    assert.ok(Array.isArray(scratchJson.columns) && scratchJson.columns.includes("country"));
    assert.equal(scratchJson.rows.length, 3);

    for (const p of SQL_SKILL_PACKAGE.projects) {
      const pRes = await practicePost(
        new NextRequest("http://localhost:3000/api/skills/v2/practice", {
          method: "POST",
          body: JSON.stringify({
            action: "submit_project",
            candidateId: testCandidate,
            skillSlug: "sql",
            projectId: p.id,
            code: p.starterTemplate,
          }),
        })
      );
      assert.equal((await pRes.json()).passed, true, `SQL project ${p.id} failed`);
    }

    const finalRes = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_assessment",
          candidateId: testCandidate,
          skillSlug: "sql",
          assessmentId: "sql-assess-final",
          answers: [
            { questionId: "sql-fin-q1", selectedIndex: 1 },
            { questionId: "sql-fin-q2", selectedIndex: 1 },
            { questionId: "sql-fin-q3", selectedIndices: [0, 1, 3] },
            { questionId: "sql-fin-q4", selectedIndex: 1 },
          ],
        }),
      })
    );
    assert.equal((await finalRes.json()).attempt.passed, true);

    const snaps = await getCandidateAllSkillMasterySnapshots(testCandidate);
    assert.equal(snaps["sql"]?.highestTier, 7);
  });

  it("4. Spaced-Recall Flashcards, Personal Notes, AI Tutor, Playground & Remote Judge0 Guard work end-to-end", async () => {
    const noteRes = await memoryPost(
      new NextRequest("http://localhost:3000/api/skills/v2/memory", {
        method: "POST",
        body: JSON.stringify({
          action: "save_note",
          candidateId: testCandidate,
          skillSlug: "python",
          lessonSlug: "object-references-and-mutability",
          noteText: "Never use mutable default args like arr=[]",
        }),
      })
    );
    assert.equal((await noteRes.json()).success, true);

    const cardRes = await memoryPost(
      new NextRequest("http://localhost:3000/api/skills/v2/memory", {
        method: "POST",
        body: JSON.stringify({
          action: "rate_flashcard",
          candidateId: testCandidate,
          skillSlug: "python",
          lessonSlug: "object-references-and-mutability",
          cardId: "object-references-and-mutability:def:0",
          status: "difficult",
        }),
      })
    );
    const cardJson = await cardRes.json();
    assert.equal(cardJson.success, true);
    assert.equal(cardJson.revisionQueue.length, 1);

    const memGetRes = await memoryGet(
      new NextRequest(
        `http://localhost:3000/api/skills/v2/memory?candidateId=${encodeURIComponent(testCandidate)}&skillSlug=python`
      )
    );
    const memGetJson = await memGetRes.json();
    assert.equal(memGetJson.notes.length, 1);
    assert.ok(memGetJson.notes[0].noteText.includes("mutable default"));

    const tutorRes = await tutorPost(
      new NextRequest("http://localhost:3000/api/skills/v2/tutor", {
        method: "POST",
        body: JSON.stringify({
          candidateId: testCandidate,
          skillSlug: "python",
          lessonSlug: "object-references-and-mutability",
          language: "hinglish",
          mode: "hint",
          question: "Why does b = a modify a?",
        }),
      })
    );
    const tutorJson = await tutorRes.json();
    assert.equal(tutorRes.status, 200);
    assert.equal(tutorJson.success, true);
    assert.ok(typeof tutorJson.reply === "string" && tutorJson.reply.length > 20);

    const playRes = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "run_playground",
          candidateId: testCandidate,
          skillSlug: "python",
          language: "python",
          code: "print(sum([1, 2, 3, 4]))",
        }),
      })
    );
    const playJson = await playRes.json();
    assert.equal(playJson.success, true);
    assert.equal(playJson.stdout, "10");

    // Verify Judge0 adapter fails closed cleanly when JUDGE0_URL is unconfigured
    const j0 = await executeInRemoteJudge0({ language: "go", sourceCode: "package main" });
    if (!process.env.JUDGE0_URL) {
      assert.equal(j0.executed, false);
      assert.equal(j0.provider, "unavailable");
    }

    // Verify unauthenticated request to admin CMS is strictly rejected
    const unauthCms = await adminCmsGet(new NextRequest("http://localhost:3000/api/admin/skills-cms"));
    assert.ok(unauthCms.status === 401 || unauthCms.status === 403);
  });
});

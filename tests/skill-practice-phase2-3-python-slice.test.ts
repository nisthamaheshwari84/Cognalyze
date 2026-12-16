import fs from "node:fs";
import path from "node:path";
import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";

import { V2_SKILLS, getSkillBySlug } from "../lib/skills/v2/catalog";
import { PYTHON_SKILL_PACKAGE } from "../lib/skills/v2/packages/python-package";
import { getSkillPackageBySlug, sanitizePackageForClient } from "../lib/skills/v2/packages/registry";
import { validateSkillPackageQuality } from "../lib/skills/v2/publishing-service";
import { getCandidateAllSkillMasterySnapshots } from "../lib/skills/v2/evidence-ledger";
import { GET as practiceGet, POST as practicePost } from "../app/api/skills/v2/practice/route";

describe("Phase 2 & 3 — Deep Teaching Architecture, Honest Readiness & Python Vertical Slice", () => {
  const testCandidate = `test-py-slice-${Date.now()}`;

  after(() => {
    for (const rel of ["skill-v2-evidence.json", "skill-v2-assessment-attempts.json"]) {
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

  it("1. Enforces honest readinessState without falsely marking legacy/stub skills Available", () => {
    const published = V2_SKILLS.filter((s) => s.readinessState === "Published");
    assert.deepEqual(published.map((s) => s.slug).sort(), ["html", "javascript", "python", "sql"]);
    assert.equal(getSkillBySlug("python")?.availabilityStatus, "Available");
    assert.equal(getSkillBySlug("html")?.availabilityStatus, "Available");
    assert.equal(getSkillBySlug("javascript")?.availabilityStatus, "Available");
    assert.equal(getSkillBySlug("sql")?.availabilityStatus, "Available");

    const go = getSkillBySlug("go");
    const gatsby = getSkillBySlug("gatsby");
    const dsa = getSkillBySlug("dsa");
    assert.equal(go?.readinessState, "Execution Support Pending");
    assert.equal(gatsby?.readinessState, "Not Authored");
    assert.equal(dsa?.readinessState, "Curriculum Draft");
    assert.notEqual(dsa?.availabilityStatus, "Available");
  });

  it("2. Python Vertical Slice passes full Deep Teaching & Assessment Quality Gates (0 errors, 0 warnings)", () => {
    const report = validateSkillPackageQuality(PYTHON_SKILL_PACKAGE);
    assert.equal(report.passed, true, JSON.stringify(report.issues));
    assert.equal(report.errorsCount, 0);
    assert.equal(report.warningsCount, 0);

    assert.equal(PYTHON_SKILL_PACKAGE.curriculumHierarchy?.length, 10);
    assert.equal(PYTHON_SKILL_PACKAGE.lessons.length, 8);
    assert.equal(PYTHON_SKILL_PACKAGE.projects.length, 3);
    assert.ok(PYTHON_SKILL_PACKAGE.diagnosticAssessment);
    assert.equal(PYTHON_SKILL_PACKAGE.assessments?.length, 5);

    for (const lesson of PYTHON_SKILL_PACKAGE.lessons) {
      assert.ok(lesson.en.revisionNotes, `Missing EN revisionNotes on ${lesson.slug}`);
      assert.ok(lesson.hinglish.revisionNotes, `Missing Hinglish revisionNotes on ${lesson.slug}`);
    }
  });

  it("3. Client sanitization strips answer keys across diagnostic & all assessment tiers", () => {
    const safe = sanitizePackageForClient(PYTHON_SKILL_PACKAGE);
    for (const q of safe.diagnosticAssessment?.questions || []) {
      assert.equal((q as any).correctIndex, undefined);
      assert.equal((q as any).correctIndices, undefined);
      assert.equal((q as any).acceptedKeywords, undefined);
    }
    for (const a of safe.assessments || []) {
      for (const q of a.questions) {
        assert.equal((q as any).correctIndex, undefined);
        assert.equal((q as any).correctIndices, undefined);
        assert.equal((q as any).acceptedKeywords, undefined);
      }
    }
  });

  it("4. Level 0 Diagnostic grants targeted module exemptions only for proven competence", async () => {
    const res = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_assessment",
          candidateId: testCandidate,
          skillSlug: "python",
          assessmentId: "py-assess-diagnostic-l0",
          language: "hinglish",
          answers: [
            { questionId: "py-diag-q1", selectedIndex: 1 }, // correct
            { questionId: "py-diag-q2", selectedIndex: 0 }, // correct
            { questionId: "py-diag-q3", selectedIndex: 2 }, // wrong
            { questionId: "py-diag-q4", selectedIndices: [0, 1] }, // wrong (missed 3)
          ],
        }),
      })
    );
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.attempt.scorePercent, 50);
    assert.equal(json.attempt.passed, true);
    assert.ok(json.unlockedState.exemptedModuleIds.includes("py-mod-l1-m1"));
    assert.ok(!json.unlockedState.exemptedModuleIds.includes("py-mod-l2-m1"));
  });

  it("5. Failed Checkpoint returns remediation tags & preserves append-only history across retries", async () => {
    // First attempt: fail checkpoint py-chk-m1 deliberately
    const failRes = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_assessment",
          candidateId: testCandidate,
          skillSlug: "python",
          assessmentId: "py-chk-m1",
          answers: [
            { questionId: "py-chk1-q1", selectedIndex: 0 }, // wrong
            { questionId: "py-chk1-q2", selectedIndex: 1 }, // wrong
            { questionId: "py-chk1-q3", textAnswer: "idk" }, // wrong
          ],
        }),
      })
    );
    assert.equal(failRes.status, 200);
    const failJson = await failRes.json();
    assert.equal(failJson.attempt.passed, false);
    assert.equal(failJson.evidenceRecorded, false);
    assert.ok(failJson.attempt.weakConceptTags.includes("aliasing_and_is_vs_eq"));
    assert.ok(failJson.attempt.recommendedLessonSlugs.includes("object-references-and-mutability"));

    // Retry & pass cleanly
    const passRes = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_assessment",
          candidateId: testCandidate,
          skillSlug: "python",
          assessmentId: "py-chk-m1",
          answers: [
            { questionId: "py-chk1-q1", selectedIndex: 2 },
            { questionId: "py-chk1-q2", selectedIndex: 0 },
            { questionId: "py-chk1-q3", textAnswer: "bool is a subclass of int in Python" },
          ],
        }),
      })
    );
    assert.equal(passRes.status, 200);
    const passJson = await passRes.json();
    assert.equal(passJson.attempt.passed, true);
    assert.equal(passJson.attempt.scorePercent, 100);
    assert.equal(passJson.evidenceRecorded, true);

    // Confirm history preserved ALL 3 attempts (diagnostic + fail + pass)
    const histRes = await practiceGet(
      new NextRequest(
        `http://localhost:3000/api/skills/v2/practice?candidateId=${testCandidate}&skillSlug=python`
      )
    );
    assert.equal(histRes.status, 200);
    const histJson = await histRes.json();
    assert.equal(histJson.history.length, 3);
    assert.deepEqual(histJson.unlockedState.weakConceptTags, []);
  });

  it("6. Executes Final Assessment & Beginner/Advanced Python projects -> updates Student Evidence Tiers 6 & 7", async () => {
    const finalRes = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_assessment",
          candidateId: testCandidate,
          skillSlug: "python",
          assessmentId: "py-assess-final",
          answers: [
            { questionId: "py-fin-q1", selectedIndex: 1 },
            { questionId: "py-fin-q2", selectedIndex: 1 },
            { questionId: "py-fin-q3", selectedIndex: 2 },
            { questionId: "py-fin-q4", selectedIndices: [0, 1, 2] },
          ],
        }),
      })
    );
    assert.equal(finalRes.status, 200);
    const finalJson = await finalRes.json();
    assert.equal(finalJson.attempt.passed, true);
    assert.equal(finalJson.attempt.scorePercent, 100);

    const begProj = getSkillPackageBySlug("python")!.projects[0];
    const advProj = getSkillPackageBySlug("python")!.projects[2];

    const pBegRes = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_project",
          candidateId: testCandidate,
          skillSlug: "python",
          projectId: begProj.id,
          code: begProj.starterTemplate,
        }),
      })
    );
    assert.equal((await pBegRes.json()).passed, true);

    const pAdvRes = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_project",
          candidateId: testCandidate,
          skillSlug: "python",
          projectId: advProj.id,
          code: advProj.starterTemplate,
        }),
      })
    );
    assert.equal((await pAdvRes.json()).passed, true);

    const snaps = await getCandidateAllSkillMasterySnapshots(testCandidate);
    assert.equal(snaps["python"]?.highestTier, 7);
    assert.equal(snaps["python"]?.readinessLabel, "Verified Mastery");
  });
});

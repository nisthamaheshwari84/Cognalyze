import fs from "node:fs";
import path from "node:path";
import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";

import { getSkillBySlug } from "../lib/skills/v2/catalog";
import { HTML_SKILL_PACKAGE } from "../lib/skills/v2/packages/html-package";
import { getSkillPackageBySlug, sanitizePackageForClient } from "../lib/skills/v2/packages/registry";
import { validateSkillPackageQuality } from "../lib/skills/v2/publishing-service";
import { getCandidateAllSkillMasterySnapshots } from "../lib/skills/v2/evidence-ledger";
import { GET as practiceGet, POST as practicePost } from "../app/api/skills/v2/practice/route";

describe("Universal Workspace & HTML Complete Vertical Slice (Phase 1-3)", () => {
  const testCandidate = `test-html-slice-${Date.now()}`;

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

  it("1. HTML package satisfies strict automated quality gate, WHATWG/MDN sources & bilingual depth", () => {
    const htmlSkill = getSkillBySlug("html");
    assert.equal(htmlSkill?.readinessState, "Published");
    assert.equal(htmlSkill?.availabilityStatus, "Available");
    assert.equal(getSkillPackageBySlug("html")?.skill.slug, "html");

    const report = validateSkillPackageQuality(HTML_SKILL_PACKAGE);
    assert.equal(report.passed, true);
    assert.equal(report.errorsCount, 0);
    assert.equal(report.warningsCount, 0);

    assert.equal(HTML_SKILL_PACKAGE.curriculumHierarchy?.length, 7);
    assert.equal(HTML_SKILL_PACKAGE.lessons.length, 6);
    assert.equal(HTML_SKILL_PACKAGE.projects.length, 3);
    assert.ok(HTML_SKILL_PACKAGE.diagnosticAssessment);
    assert.equal(HTML_SKILL_PACKAGE.assessments?.length, 4);

    assert.ok(HTML_SKILL_PACKAGE.sources.some((s) => s.url.includes("html.spec.whatwg.org")));
    assert.ok(HTML_SKILL_PACKAGE.sources.some((s) => s.url.includes("developer.mozilla.org")));

    for (const lesson of HTML_SKILL_PACKAGE.lessons) {
      assert.ok(lesson.en.revisionNotes, `Missing EN revisionNotes on ${lesson.slug}`);
      assert.ok(lesson.hinglish.revisionNotes, `Missing Hinglish revisionNotes on ${lesson.slug}`);
      assert.equal(lesson.practiceMode, "frontend_live_preview");
    }

    assert.ok((HTML_SKILL_PACKAGE.lessons[0]?.en.attributeOrRuleTable?.length || 0) >= 3);
    assert.ok((HTML_SKILL_PACKAGE.lessons[1]?.en.attributeOrRuleTable?.length || 0) >= 3);
  });

  it("2. Client sanitization strips answer keys across diagnostic, assessments & inline MCQs", () => {
    const safe = sanitizePackageForClient(HTML_SKILL_PACKAGE);
    for (const q of safe.diagnosticAssessment?.questions || []) {
      assert.equal((q as unknown as Record<string, unknown>).correctIndex, undefined);
      assert.equal((q as unknown as Record<string, unknown>).correctIndices, undefined);
      assert.equal((q as unknown as Record<string, unknown>).acceptedKeywords, undefined);
    }
    for (const a of safe.assessments || []) {
      for (const q of a.questions) {
        assert.equal((q as unknown as Record<string, unknown>).correctIndex, undefined);
        assert.equal((q as unknown as Record<string, unknown>).correctIndices, undefined);
        assert.equal((q as unknown as Record<string, unknown>).acceptedKeywords, undefined);
      }
    }
    for (const l of safe.lessons) {
      for (const ex of l.exercises) {
        assert.equal((ex as unknown as Record<string, unknown>).correctIndex, undefined);
      }
    }
  });

  it("3. Level 0 Diagnostic grants targeted exemptions without unlocking unverified modules", async () => {
    const res = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_assessment",
          candidateId: testCandidate,
          skillSlug: "html",
          assessmentId: "html-assess-diagnostic-l0",
          language: "hinglish",
          answers: [
            { questionId: "html-diag-q1", selectedIndex: 1 }, // correct
            { questionId: "html-diag-q2", selectedIndex: 2 }, // correct
            { questionId: "html-diag-q3", selectedIndex: 0 }, // wrong
            { questionId: "html-diag-q4", selectedIndices: [0] }, // incomplete/wrong
          ],
        }),
      })
    );
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.attempt.scorePercent, 50);
    assert.equal(json.attempt.passed, true);
    assert.ok(json.unlockedState.exemptedModuleIds.includes("html-mod-1"));
    assert.ok(json.unlockedState.exemptedModuleIds.includes("html-mod-2"));
    assert.ok(!json.unlockedState.exemptedModuleIds.includes("html-mod-4"));
    assert.ok(!json.unlockedState.exemptedModuleIds.includes("html-mod-5"));
  });

  it("4. Server-side HTML exercise validator rejects incomplete markup and verifies complete solutions", async () => {
    const failRes = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_exercise",
          candidateId: testCandidate,
          skillSlug: "html",
          exerciseId: "html-ex-m2-anchor",
          code: "<div><p>Incomplete draft without nav or noopener</p></div>",
        }),
      })
    );
    assert.equal(failRes.status, 200);
    const failJson = await failRes.json();
    assert.equal(failJson.passed, false);
    assert.ok(failJson.verdict.includes("Missing expected semantic markup"));

    const passAnchorRes = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_exercise",
          candidateId: testCandidate,
          skillSlug: "html",
          exerciseId: "html-ex-m2-anchor",
          code: `<nav aria-label="Main"><a href="https://developer.mozilla.org" target="_blank" rel="noopener noreferrer">MDN</a><a href="#contact">Contact</a></nav><section id="contact"><h2>Contact</h2></section>`,
        }),
      })
    );
    assert.equal(passAnchorRes.status, 200);
    const passAnchorJson = await passAnchorRes.json();
    assert.equal(passAnchorJson.passed, true);

    const passFormRes = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_exercise",
          candidateId: testCandidate,
          skillSlug: "html",
          exerciseId: "html-ex-m4-form",
          code: `<form><fieldset><legend>Signup</legend><label for="full-name">Full Name</label><input id="full-name" name="fullName" required /><label for="em">Email</label><input id="em" name="email" type="email" required /><button type="submit">Join</button></fieldset></form>`,
        }),
      })
    );
    assert.equal(passFormRes.status, 200);
    const passFormJson = await passFormRes.json();
    assert.equal(passFormJson.passed, true);
  });

  it("5. Inline Quick Check MCQ, Final Assessment (Tier 6) & HTML Capstone Projects (Tier 7) persist evidence cleanly", async () => {
    const mcqRes = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_mcq",
          candidateId: testCandidate,
          skillSlug: "html",
          exerciseId: "html-mcq-m2",
          selectedIndex: 1,
        }),
      })
    );
    assert.equal(mcqRes.status, 200);
    const mcqJson = await mcqRes.json();
    assert.equal(mcqJson.isCorrect, true);

    const finalRes = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_assessment",
          candidateId: testCandidate,
          skillSlug: "html",
          assessmentId: "html-assess-final",
          answers: [
            { questionId: "html-fin-q1", selectedIndex: 1 },
            { questionId: "html-fin-q2", selectedIndices: [0, 1, 2] },
            { questionId: "html-fin-q3", selectedIndex: 1 },
            { questionId: "html-fin-q4", selectedIndex: 1 },
          ],
        }),
      })
    );
    assert.equal(finalRes.status, 200);
    const finalJson = await finalRes.json();
    assert.equal(finalJson.attempt.passed, true);
    assert.equal(finalJson.attempt.scorePercent, 100);

    const p1Res = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_project",
          candidateId: testCandidate,
          skillSlug: "html",
          projectId: "html-v2-proj-portfolio",
          code: `<header><nav aria-label="Primary"><a href="#about">About</a><a href="https://github.com" target="_blank" rel="noopener noreferrer">GitHub</a></nav></header><main id="about"><h1>Aarav Mehta</h1></main><footer><p>Cognalyze</p></footer>`,
        }),
      })
    );
    assert.equal(p1Res.status, 200);
    const p1Json = await p1Res.json();
    assert.equal(p1Json.passed, true);

    const p2Res = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_project",
          candidateId: testCandidate,
          skillSlug: "html",
          projectId: "html-v2-proj-accessible-form",
          code: `<main><table><caption>Plans</caption><thead><tr><th scope="col">Tier</th></tr></thead><tbody><tr><td>Pro</td></tr></tbody></table><form><fieldset><legend>Register</legend><label for="reg-email">Email</label><input id="reg-email" name="email" type="email" required /><button type="submit">Go</button></fieldset></form></main>`,
        }),
      })
    );
    assert.equal(p2Res.status, 200);
    assert.equal((await p2Res.json()).passed, true);

    const p3Res = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_project",
          candidateId: testCandidate,
          skillSlug: "html",
          projectId: "html-v2-proj-event-portal",
          code: `<head><title>Summit</title><meta name="description" content="Tech Summit" /><link rel="canonical" href="https://cognalyze.example/summit" /></head><main><article><h1>Summit</h1><details><summary>Details</summary><p>Schedule info</p></details></article></main><footer><p>© Cognalyze</p></footer>`,
        }),
      })
    );
    assert.equal(p3Res.status, 200);
    assert.equal((await p3Res.json()).passed, true);

    const getRes = await practiceGet(
      new NextRequest(
        `http://localhost:3000/api/skills/v2/practice?skillSlug=html&candidateId=${encodeURIComponent(testCandidate)}`
      )
    );
    assert.equal(getRes.status, 200);
    const getJson = await getRes.json();
    assert.ok(getJson.unlockedState);
    assert.ok(Array.isArray(getJson.history));
    assert.equal(getJson.history.length, 2);

    const snapshots = await getCandidateAllSkillMasterySnapshots(testCandidate);
    assert.equal(snapshots["html"]?.highestTier, 7);
    assert.equal(snapshots["html"]?.readinessLabel, "Verified Mastery");
    assert.ok((snapshots["html"]?.evidenceCount || 0) >= 6);
  });
});

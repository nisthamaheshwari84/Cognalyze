import fs from "node:fs";
import path from "node:path";
import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";

import { V2_SKILLS } from "../lib/skills/v2/catalog";
import { getUniversalWorkspacePackage, auditAllUniversal348Packages } from "../lib/skills/v2/packages/registry";
import { computeSkillAdaptiveProfile } from "../lib/skills/v2/adaptive-learning";
import { buildVisualBundleForLesson } from "../lib/skills/v2/visual-adapters";
import { getCandidateAllSkillMasterySnapshots, recordV2SkillEvidence } from "../lib/skills/v2/evidence-ledger";
import { POST as practicePost } from "../app/api/skills/v2/practice/route";

describe("Visual Learning & Run Studio (Phases 2–9 QA)", () => {
  const studentA = `test-vls-a-${Date.now()}`;
  const studentB = `test-vls-b-${Date.now()}`;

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
          let changed = false;
          for (const cid of [studentA, studentB]) {
            if (raw && typeof raw === "object" && cid in raw) {
              delete raw[cid];
              changed = true;
            }
          }
          if (changed) {
            fs.writeFileSync(p, JSON.stringify(raw, null, 2), "utf8");
          }
        } catch {}
      }
    }
  });

  it("1. All 10+ cross-domain pilots & non-code tracks produce authentic animations, step-debugger frames, Try-It-Visually adapters, 3–5 memory cards, and prediction gates", () => {
    const pilotChecks: Array<[string, string]> = [
      ["python", "python_references"],
      ["html", "html_dom_builder"],
      ["css", "css_box_flexbox"],
      ["javascript", "js_event_loop"],
      ["react", "react_state_tree"],
      ["binary-search", "binary_search_array"],
      ["sql", "sql_join_filter"],
      ["operating-systems", "os_scheduler"],
      ["machine-learning", "ml_train_regularization"],
      ["system-design", "system_design_lifecycle"],
      ["spoken-english", "spoken_rhythm"],
      ["behavioral-hr", "behavioral_decision"],
      ["rust", "generic_contract_flow"],
    ];

    for (const [slug, expectedAdapter] of pilotChecks) {
      const pkg = getUniversalWorkspacePackage(slug);
      assert.ok(pkg, `Missing package for pilot '${slug}'`);
      const lesson = pkg.lessons[0];
      assert.ok(lesson, `Missing lesson for pilot '${slug}'`);

      const bundle = buildVisualBundleForLesson({
        skill: pkg.skill,
        lesson,
        adaptiveLevel: 1,
      });

      assert.equal(bundle.adapterKind, expectedAdapter, `Unexpected adapter for ${slug}`);
      assert.ok(bundle.animationFrames.length >= 3, `${slug} needs >= 3 animation frames`);
      assert.ok(bundle.debuggerFrames.length >= 2, `${slug} needs >= 2 debugger frames`);
      assert.ok(bundle.comparison, `${slug} should include before/after comparison`);
      assert.ok(
        bundle.memoryCards.length >= 3 && bundle.memoryCards.length <= 5,
        `${slug} memory cards count=${bundle.memoryCards.length}`
      );
      assert.ok(bundle.prediction.options.length >= 2, `${slug} needs prediction options`);
      assert.ok(
        bundle.prediction.correctIndex >= 0 &&
          bundle.prediction.correctIndex < bundle.prediction.options.length,
        `${slug} prediction correctIndex invalid`
      );
    }
  });

  it("2. Cross-language parity: Go, Rust, Kotlin, Swift, PHP, C#, Dart, OOP & architecture/OS packages pass Quality Gate with zero Python fallback leaks", () => {
    const audits = auditAllUniversal348Packages();
    assert.equal(audits.length, 348);
    for (const a of audits) {
      assert.equal(a.report.errorsCount, 0, `${a.slug}: ${JSON.stringify(a.report.issues)}`);
    }

    const expectedLangs: Array<[string, string]> = [
      ["go", "go"],
      ["rust", "rust"],
      ["kotlin", "kotlin"],
      ["swift", "swift"],
      ["php", "php"],
      ["csharp", "csharp"],
      ["dart", "dart"],
      ["oop", "java"],
      ["system-design", "conceptual"],
      ["operating-systems", "conceptual"],
    ];
    for (const [slug, lang] of expectedLangs) {
      const pkg = getUniversalWorkspacePackage(slug)!;
      assert.ok(pkg);
      const ex = pkg.lessons[0].exercises.find((e) => e.kind === "guided_coding");
      assert.ok(ex, `Missing guided_coding in ${slug}`);
      assert.equal(ex.language, lang, `${slug} expected ${lang}, got ${ex.language}`);
      assert.ok(!ex.starterCode.includes("def "), `${slug} starter leaked Python syntax`);
    }
  });

  it("3. 5-Level Adaptive Learning Engine computes levels 0..4 independently per skill and steps down scaffolding on wrong predictions", async () => {
    // Student A achieves high tier ONLY on python
    await recordV2SkillEvidence({
      candidateId: studentA,
      skillSlug: "python",
      evidenceTier: 6,
      sourceModule: "skills_v2_capstone",
      referenceId: "py-capstone-vls",
      score: 95,
      verifiedOnServer: true,
    });
    const snapshots = await getCandidateAllSkillMasterySnapshots(studentA);
    const pySnap = snapshots["python"] || null;
    const sqlSnap = snapshots["sql"] || null;

    const pyLevel = computeSkillAdaptiveProfile({ snapshot: pySnap, passedAssessmentCount: 2 });
    const sqlLevel = computeSkillAdaptiveProfile({ snapshot: sqlSnap, passedAssessmentCount: 0 });

    assert.equal(pyLevel.level, 4);
    assert.equal(sqlLevel.level, 0, "Python mastery must NOT inflate SQL level");

    // Repeated wrong predictions dynamically step down scaffolding on an intermediate snapshot
    const steppedDown = computeSkillAdaptiveProfile({
      snapshot: { ...pySnap!, highestTier: 4, verifiedEvidenceCount: 2 },
      passedAssessmentCount: 0,
      failedRecentPredictionsCount: 2,
    });
    assert.ok(steppedDown.level < 3, `Expected adaptive step-down, got ${steppedDown.level}`);
  });

  it("4. Server-verified submit_prediction awards Tier 2 DNA evidence ONLY on correct answer, reveals explanation + simpler fallback on error, and isolates candidates", async () => {
    const pkg = getUniversalWorkspacePackage("python")!;
    const lesson = pkg.lessons[0];
    const bundle = buildVisualBundleForLesson({ skill: pkg.skill, lesson, adaptiveLevel: 2 });
    const wrongIdx = (bundle.prediction.correctIndex + 1) % bundle.prediction.options.length;

    // Wrong prediction for studentB -> verifiedOnServer false, simpler fallback returned, zero Tier 2 credit
    const wrongReq = new NextRequest("http://localhost:3000/api/skills/v2/practice", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        action: "submit_prediction",
        candidateId: studentB,
        skillSlug: "python",
        lessonSlug: lesson.slug,
        selectedIndex: wrongIdx,
      }),
    });
    const wrongRes = await practicePost(wrongReq);
    assert.equal(wrongRes.status, 200);
    const wrongJson = await wrongRes.json();
    assert.equal(wrongJson.isCorrect, false);
    assert.equal(wrongJson.evidenceAwarded, false);
    assert.ok(wrongJson.simplerFallbackEn && wrongJson.simplerFallbackEn.length > 10);

    // Correct prediction for studentB -> awards Tier 2 verified evidence
    const rightReq = new NextRequest("http://localhost:3000/api/skills/v2/practice", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        action: "submit_prediction",
        candidateId: studentB,
        skillSlug: "python",
        lessonSlug: lesson.slug,
        selectedIndex: bundle.prediction.correctIndex,
      }),
    });
    const rightRes = await practicePost(rightReq);
    assert.equal(rightRes.status, 200);
    const rightJson = await rightRes.json();
    assert.equal(rightJson.isCorrect, true);
    assert.equal(rightJson.evidenceAwarded, true);
    assert.equal(rightJson.evidence?.evidenceTier, 2);

    // Conceptual contract submission on system-design works cleanly without Judge0 stub errors
    const sdPkg = getUniversalWorkspacePackage("system-design")!;
    const sdEx = sdPkg.lessons[0].exercises.find((e) => e.kind === "guided_coding")!;
    const sdReq = new NextRequest("http://localhost:3000/api/skills/v2/practice", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        action: "submit_exercise",
        candidateId: studentB,
        skillSlug: "system-design",
        exerciseId: sdEx.id,
        code: JSON.stringify({
          skill: "system-design",
          rule: "Consistent hashing + cache-aside read replica failover",
          checks: ["idempotent_write", "circuit_breaker", "bounded_timeout"],
        }),
      }),
    });
    const sdRes = await practicePost(sdReq);
    assert.equal(sdRes.status, 200);
    const sdJson = await sdRes.json();
    assert.equal(sdJson.passed, true);
    assert.equal(sdJson.evidence?.evidenceTier, 3);
  });

  it("5. Every single skill in the 348 catalog builds a valid visual bundle cleanly", () => {
    for (const s of V2_SKILLS) {
      const pkg = getUniversalWorkspacePackage(s.slug)!;
      const b = buildVisualBundleForLesson({
        skill: pkg.skill,
        lesson: pkg.lessons[0],
        adaptiveLevel: 0,
      });
      assert.ok(b.animationFrames.length >= 3, `${s.slug} missing animationFrames`);
      assert.ok(b.debuggerFrames.length >= 2, `${s.slug} missing debuggerFrames`);
      assert.ok(b.memoryCards.length >= 3, `${s.slug} missing memoryCards`);
      assert.ok(b.prediction.options.length >= 2, `${s.slug} missing prediction`);
    }
  });
});

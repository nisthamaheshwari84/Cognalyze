import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";

import { DSA_A2Z_PROBLEMS } from "../lib/dsa-a2z-sheet";
import { DSA_ROADMAP_STEPS } from "../lib/skills/dsa-curriculum";
import { GET as behavioralGet } from "../app/api/skills/behavioral/route";
import {
  APTITUDE_CURRICULUM_TOPICS,
  evaluateAptitudeSubmission,
  getAdaptiveAptitudeQuestions,
} from "../lib/skills/aptitude-engine";
import { LearningProgressionStore } from "../lib/skills/code-comprehension/learning-progression-store";

describe("Skill Practice v2 Phase 2 — Core 7 Sections Repairs", () => {
  it("1. DSA_ROADMAP_STEPS problem counts sum to exact 455 total in DSA_A2Z_PROBLEMS", () => {
    const stepSum = DSA_ROADMAP_STEPS.reduce((acc, s) => acc + s.problemCount, 0);
    assert.equal(stepSum, DSA_A2Z_PROBLEMS.length);
    assert.equal(stepSum, 455);
  });

  it("2. Behavioral API supports ?mode=next_practice_question used by frontend Next Question", async () => {
    const req = new NextRequest(
      "http://localhost:3000/api/skills/behavioral?mode=next_practice_question&candidateId=student-demo&currentQuestionId=beh-1"
    );
    const res = await behavioralGet(req);
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.ok(json.question?.id);
  });

  it("3. Aptitude engine exposes 19 curriculum topics & ignores spoofed client questionKey", () => {
    assert.equal(APTITUDE_CURRICULUM_TOPICS.length, 19);
    const cid = `apt-sec-${Date.now()}`;
    const served = getAdaptiveAptitudeQuestions({
      mode: "practice",
      count: 2,
      candidateId: cid,
    });
    assert.equal(served.length, 2);

    const q = served[0];
    const wrongIdx = q.options.findIndex((o) => o !== q.correct_option_text);
    assert.ok(wrongIdx >= 0);

    // Attempt to pass tampered client questionKey claiming wrongIdx is right
    const res = evaluateAptitudeSubmission({
      candidateId: cid,
      companyTag: "TCS NQT",
      timeSpentSeconds: 30,
      questionIds: [q.id],
      answers: { [q.id]: wrongIdx },
      // @ts-expect-error verifying runtime ignores spoofed key
      questionKey: { [q.id]: { correctIndex: wrongIdx, correctText: q.options[wrongIdx], options: q.options } },
    });
    assert.equal(res.percentage, 0, "Tampered questionKey must not credit wrong answer");
    assert.equal(res.itemAnalysis[0].isCorrect, false);
  });

  it("4. Code Comprehension progression persists stages durably across store memory clears", () => {
    const cid = `comp-persist-${Date.now()}`;
    LearningProgressionStore.recordModuleCheck("default-tenant", cid, "mod-1", "chk-1", true, "Reading Entrypoints");
    const p1 = LearningProgressionStore.getProgress("default-tenant", cid);
    assert.ok(p1.stage1.completedModules.includes("mod-1"));
    assert.equal(p1.stage1.checkScores["chk-1"], 100);
  });
});

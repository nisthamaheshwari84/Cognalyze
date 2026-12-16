import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";

import { V2_SKILLS } from "../lib/skills/v2/catalog";
import { normalizeSkill } from "../lib/dna/taxonomy";
import { getStudentEvidenceList, purgeUserStudentDNA } from "../lib/dna/store";
import {
  recordV2SkillEvidence,
  purgeV2SkillEvidenceForUser,
} from "../lib/skills/v2/evidence-ledger";
import {
  gradeAndRecordAssessment,
  purgeV2AssessmentAttemptsForUser,
} from "../lib/skills/v2/assessment-engine";
import { purgeV2LearningMemoryForUser } from "../lib/skills/v2/learning-memory";
import { getUnifiedStudentIntelligence } from "../lib/intelligence/unified-student-os";
import { upsertPlacementProfile, purgePlacementProfileForUser } from "../lib/skills/placement-profile-engine";
import { getUniversalWorkspacePackage } from "../lib/skills/v2/packages/registry";
import { GET as v2EvidenceGet, POST as v2EvidencePost } from "../app/api/skills/v2/evidence/route";

const TEST_CANDIDATE_A = "test-phase4-student-a";
const TEST_CANDIDATE_B = "test-phase4-student-b";

describe("Phase 4 — Student Experience, Evaluation & Student DNA Integration", () => {
  after(async () => {
    purgeV2SkillEvidenceForUser(TEST_CANDIDATE_A);
    purgeV2SkillEvidenceForUser(TEST_CANDIDATE_B);
    purgeV2AssessmentAttemptsForUser(TEST_CANDIDATE_A);
    purgeV2AssessmentAttemptsForUser(TEST_CANDIDATE_B);
    purgeV2LearningMemoryForUser(TEST_CANDIDATE_A);
    purgeV2LearningMemoryForUser(TEST_CANDIDATE_B);
    purgePlacementProfileForUser(TEST_CANDIDATE_A);
    purgePlacementProfileForUser(TEST_CANDIDATE_B);
    await purgeUserStudentDNA(TEST_CANDIDATE_A);
    await purgeUserStudentDNA(TEST_CANDIDATE_B);
  });

  it("1. Normalizes all 348 Skill Practice v2 slugs into canonical DNA taxonomy with zero silent drops", () => {
    const misses = V2_SKILLS.filter((s) => !normalizeSkill(s.slug));
    assert.equal(
      misses.length,
      0,
      `Expected 0 normalization misses across ${V2_SKILLS.length} skills, got: ${misses
        .slice(0, 10)
        .map((m) => m.slug)
        .join(", ")}`
    );
    assert.equal(normalizeSkill("system-design")?.skillId, "system_design");
    assert.equal(normalizeSkill("machine-learning")?.skillId, "machine_learning");
    assert.ok(normalizeSkill("c-programming"));
  });

  it("2. Tier 1 exposure views never unlock mastery, sync to DNA, or fabricate readiness scores", async () => {
    const req = new NextRequest("http://localhost:3000/api/skills/v2/evidence", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        candidateId: TEST_CANDIDATE_A,
        skillSlug: "system-design",
        action: "record_exposure",
        lessonSlug: "sd-lesson-1",
      }),
    });
    const res = await v2EvidencePost(req);
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.record.evidenceTier, 1);
    assert.equal(json.syncedToDna, false);

    const intel = await getUnifiedStudentIntelligence(TEST_CANDIDATE_A);
    assert.equal(intel.readiness.overallReadinessScore, null);
    assert.equal(intel.readiness.readinessTier, "Unassessed");
    assert.equal(intel.moduleSignals.skillPracticeHub.exploringCount, 1);
    assert.equal(intel.moduleSignals.skillPracticeHub.masteredCount, 0);
  });

  it("3. Verified Tier 5-7 evidence propagates across Student DNA, Placement Profile, and Unified OS", async () => {
    upsertPlacementProfile(TEST_CANDIDATE_B, {
      fullName: "Phase 4 Student B",
      targetRoles: ["Backend Engineer"],
    });

    const evRes = await recordV2SkillEvidence({
      candidateId: TEST_CANDIDATE_B,
      skillSlug: "system-design",
      evidenceTier: 7,
      sourceModule: "skills_v2_project_rubric",
      referenceId: "proj-sd-rate-limiter",
      score: 95,
      verifiedOnServer: true,
    });
    assert.equal(evRes.recorded, true);
    assert.equal(evRes.syncedToDna, true);

    const dnaList = await getStudentEvidenceList(TEST_CANDIDATE_B);
    assert.ok(
      dnaList.some(
        (e) => e.skillId === "system_design" && e.verificationStatus === "VERIFIED"
      ),
      "Expected verified system_design record in Student DNA"
    );

    const intelB = await getUnifiedStudentIntelligence(TEST_CANDIDATE_B);
    assert.ok(
      intelB.readiness.overallReadinessScore !== null && intelB.readiness.overallReadinessScore > 0,
      "Expected real readiness score after verified project evidence"
    );
    assert.equal(intelB.moduleSignals.skillPracticeHub.masteredCount, 1);
    assert.ok(
      intelB.skillMatrix.verified.some((v) => v.skill.toLowerCase().includes("system")),
      "Expected System Design in Unified OS verified skill matrix"
    );

    // Ensure Candidate A remains strictly isolated and unaffected
    const dnaA = await getStudentEvidenceList(TEST_CANDIDATE_A);
    assert.equal(dnaA.length, 0);
  });

  it("4. Failed assessment populates remediationItems cleanly with candidate scoping", async () => {
    const pkg = getUniversalWorkspacePackage("python");
    assert.ok(pkg && pkg.assessments && pkg.assessments.length > 0);
    const assessment = pkg.assessments[0];

    await gradeAndRecordAssessment({
      candidateId: TEST_CANDIDATE_A,
      skillSlug: "python",
      assessment,
      answers: assessment.questions.map((q) => ({
        questionId: q.id,
        selectedIndex: typeof q.correctIndex === "number" ? (q.correctIndex + 1) % 4 : 0,
      })),
      language: "en",
    });

    const getReq = new NextRequest(
      `http://localhost:3000/api/skills/v2/evidence?candidateId=${encodeURIComponent(TEST_CANDIDATE_A)}`
    );
    const res = await v2EvidenceGet(getReq);
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.ok(Array.isArray(json.remediationItems) && json.remediationItems.length >= 1);
    assert.equal(json.remediationItems[0].skillSlug, "python");

    // Candidate B must not see Candidate A's remediation queue
    const getReqB = new NextRequest(
      `http://localhost:3000/api/skills/v2/evidence?candidateId=${encodeURIComponent(TEST_CANDIDATE_B)}`
    );
    const resB = await v2EvidenceGet(getReqB);
    const jsonB = await resB.json();
    assert.equal(jsonB.remediationItems.length, 0);
  });
});

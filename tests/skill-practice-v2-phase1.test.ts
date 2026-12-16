import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";

import {
  V2_DOMAINS,
  V2_SKILLS,
  resolveSkillSlug,
  searchSkillsAndDomains,
  validateSkillDagNoCycles,
} from "../lib/skills/v2/catalog";
import { V2_CAREER_PATHWAYS } from "../lib/skills/v2/pathways";
import { recordV2SkillEvidence, getCandidateAllSkillMasterySnapshots } from "../lib/skills/v2/evidence-ledger";
import { inspectCodeSubmissionSafety } from "../lib/security/code-sandbox-guard";
import { executeProblemTestSuite } from "../lib/skills/dsa-code-runner";
import { getCanonicalProblem } from "../lib/skills/dsa-canonical-problems";
import { getStudentConceptMastery } from "../lib/skills/learn/mastery-store";
import { LearningProgressionStore } from "../lib/skills/code-comprehension/learning-progression-store";
import { getDomainReadiness, getDomainStatus } from "../lib/skills/adaptive-engine";
import { addStudentEvidenceRecord } from "../lib/dna/store";
import { GET as v2CatalogGet } from "../app/api/skills/v2/catalog/route";
import { GET as v2EvidenceGet, POST as v2EvidencePost } from "../app/api/skills/v2/evidence/route";
import { GET as cmsGet, POST as cmsPost } from "../app/api/admin/skills-cms/route";
import { POST as learnEvalPost } from "../app/api/learn/evaluate-answer/route";
import { POST as behGenPost } from "../app/api/skills/behavioral/generate/route";

describe("Skill Practice v2 Phase 1 — Foundation, Security & Truth Integrity", () => {
  it("1. Exposes 20 canonical domains, 54 career pathways, alias resolution & cycle-free DAG", () => {
    assert.equal(V2_DOMAINS.length, 20);
    assert.equal(V2_CAREER_PATHWAYS.length, 54);
    assert.equal(resolveSkillSlug("reactjs"), "react");
    assert.equal(resolveSkillSlug("py"), "python");
    assert.equal(resolveSkillSlug("postgres"), "postgresql");

    const searchRes = searchSkillsAndDomains("React.js");
    assert.ok(searchRes.skills.some((s) => s.slug === "react"));

    const dag = validateSkillDagNoCycles();
    assert.equal(dag.valid, true, `Cycle found: ${dag.cycle?.join(" -> ")}`);
  });

  it("2. Enforces sandbox security & removes Java fake 100% pass stub", () => {
    const pyAttack = inspectCodeSubmissionSafety("__import__('os').system('ls')", "python");
    assert.equal(pyAttack.isSafe, false);

    const pySocket = inspectCodeSubmissionSafety("import socket\nsocket.socket()", "python");
    assert.equal(pySocket.isSafe, false);

    const prob = getCanonicalProblem("two-sum");
    assert.ok(prob, "Canonical problem two-sum must exist");
    const javaRes = executeProblemTestSuite(
      prob,
      "public class Solution { public int[] twoSum(int[] a, int t) { return new int[]{}; } }",
      "java",
      false
    );
    assert.equal(javaRes.passed, false);
    assert.equal(javaRes.score, 0);
  });

  it("3. Eliminates pre-seeded fake mastery & auto-trust DNA bypasses", async () => {
    const freshCid = `fresh_v2_${Date.now()}`;
    const conceptMastery = getStudentConceptMastery(freshCid, 10);
    assert.equal(conceptMastery.totalUnderstoodCount, 0);
    assert.equal(conceptMastery.overallMasteryPercentage, 0);

    const compProgress = LearningProgressionStore.getProgress("default-tenant", freshCid);
    assert.equal(compProgress.stage2.predictionAccuracy, 0);
    assert.equal(compProgress.stage3.averageScore, 0);
    assert.equal(compProgress.stage4.exploredCodebases.length, 0);

    const behReady = getDomainReadiness(freshCid, "behavioral_hr");
    assert.equal(behReady.status, "NOT_YET_DEMONSTRATED");
    const behStatus = getDomainStatus(freshCid, "behavioral_hr", "product_mid");
    assert.equal(behStatus.status, "Developing");

    const aptStatus = getDomainStatus(freshCid, "aptitude_reasoning", "product_mid");
    assert.equal(aptStatus.status, "Developing");

    const unverifiedDna = await addStudentEvidenceRecord(freshCid, {
      userId: freshCid,
      sourceType: "assessment",
      sourceId: "self_claim_1",
      skillRaw: "python",
      evidenceType: "self_claimed",
      claim: "Claims 95% score",
      strength: 0.95,
      metadata: { score: 95 },
    });
    assert.equal(unverifiedDna.success, true);
    assert.notEqual(unverifiedDna.evidence?.verificationStatus, "VERIFIED");
  });

  it("4. Clamps client exposure writes to Tier 1 and tracks server-verified tiers separately", async () => {
    const cid = `student-v2-test-${Date.now()}`;
    const blockedRes = await v2EvidencePost(
      new NextRequest("http://localhost:3000/api/skills/v2/evidence", {
        method: "POST",
        body: JSON.stringify({
          action: "award_tier_6",
          candidateId: cid,
          skillSlug: "python",
        }),
      })
    );
    assert.equal(blockedRes.status, 403);

    const expRes = await v2EvidencePost(
      new NextRequest("http://localhost:3000/api/skills/v2/evidence", {
        method: "POST",
        body: JSON.stringify({
          action: "record_exposure",
          candidateId: cid,
          skillSlug: "python",
        }),
      })
    );
    assert.equal(expRes.status, 200);
    const expJson = await expRes.json();
    assert.equal(expJson.record.evidenceTier, 1);
    assert.equal(expJson.record.verifiedOnServer, false);

    // Server-side verified Tier 4 execution record
    const serverRes = await recordV2SkillEvidence({
      candidateId: cid,
      skillSlug: "python",
      evidenceTier: 4,
      sourceModule: "python_execution_grader",
      referenceId: "py-lab-1",
      score: 92,
      verifiedOnServer: true,
    });
    assert.equal(serverRes.record.evidenceTier, 4);
    assert.equal(serverRes.syncedToDna, true);

    const snaps = await getCandidateAllSkillMasterySnapshots(cid);
    assert.equal(snaps.python.highestTier, 4);
    assert.equal(snaps.python.readinessLabel, "Proficient");
    assert.equal(snaps.java.highestTier, 0);
    assert.equal(snaps.java.readinessLabel, "Not Started");
  });

  it("5. Gates Admin CMS, AI generate routes & catalog IDOR strictly", async () => {
    const cmsUnauth = await cmsGet(new NextRequest("http://localhost:3000/api/admin/skills-cms"));
    assert.ok([401, 403].includes(cmsUnauth.status));

    const cmsPostUnauth = await cmsPost(
      new NextRequest("http://localhost:3000/api/admin/skills-cms", {
        method: "POST",
        body: JSON.stringify({ entityId: "python", targetStatus: "published" }),
      })
    );
    assert.ok([401, 403].includes(cmsPostUnauth.status));

    const evalUnauth = await learnEvalPost(
      new NextRequest("http://localhost:3000/api/learn/evaluate-answer", {
        method: "POST",
        body: JSON.stringify({ microConceptId: "mc-1", userExplanation: "test" }),
      })
    );
    assert.equal(evalUnauth.status, 401);

    const behUnauth = await behGenPost(
      new NextRequest("http://localhost:3000/api/skills/behavioral/generate", {
        method: "POST",
        body: JSON.stringify({ trackType: "faang_star" }),
      })
    );
    assert.equal(behUnauth.status, 401);

    const evUnauth = await v2EvidenceGet(new NextRequest("http://localhost:3000/api/skills/v2/evidence"));
    assert.equal(evUnauth.status, 401);

    const catPublic = await v2CatalogGet(new NextRequest("http://localhost:3000/api/skills/v2/catalog?skill=react"));
    assert.equal(catPublic.status, 200);
    const catJson = await catPublic.json();
    assert.equal(catJson.skill.slug, "react");
    assert.equal(catJson.mastery, null);
  });
});

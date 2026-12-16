import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { SAMPLE_SCREENING_WORKFLOW } from "../lib/landing/screening-workflow-data";

describe("Cognalyze Public Landing — Interactive Five-Stage Screening Workflow QA", () => {
  it("1. Preserves consistent sample candidate identity & project claims across all 5 analytical stages", () => {
    assert.equal(SAMPLE_SCREENING_WORKFLOW.isIllustrativeDemo, true);
    assert.equal(SAMPLE_SCREENING_WORKFLOW.candidate.name, "Aarav Sharma");
    assert.equal(SAMPLE_SCREENING_WORKFLOW.candidate.targetRole, "Senior Backend Intern");
    assert.equal(SAMPLE_SCREENING_WORKFLOW.stagesMeta.length, 5);
    assert.deepEqual(
      SAMPLE_SCREENING_WORKFLOW.stagesMeta.map((s) => s.label),
      [
        "Candidate Claim",
        "Evidence Corroboration",
        "Role DNA Matching",
        "Evidence Match (Why?)",
        "Informed Decision",
      ]
    );
  });

  it("2. Keeps Stage 1 claims explicitly unverified and awaiting verification", () => {
    const skills = SAMPLE_SCREENING_WORKFLOW.stage1Claims.map((c) => c.skill);
    assert.ok(skills.includes("Python / FastAPI"));
    assert.ok(skills.includes("Distributed Systems"));
    assert.ok(skills.includes("AWS Deployment"));

    for (const c of SAMPLE_SCREENING_WORKFLOW.stage1Claims) {
      assert.ok(c.claimLabels.includes("Awaiting Verification"), `${c.skill} must not look verified at Stage 1`);
      assert.equal(c.claimLabels.includes("Verified" as any), false);
    }
  });

  it("3. Accurately represents Stage 2 evidence statuses without inventing cloud/AWS access", () => {
    const aws = SAMPLE_SCREENING_WORKFLOW.stage2Corroboration.items.find((i) => i.skill === "AWS Deployment")!;
    assert.ok(aws);
    assert.equal(aws.status, "Unverified");
    assert.ok(aws.limitations.toLowerCase().includes("unavailable") || aws.evidenceSource.toLowerCase().includes("no accessible"));

    const dist = SAMPLE_SCREENING_WORKFLOW.stage2Corroboration.items.find((i) => i.skill === "Distributed Systems")!;
    assert.equal(dist.status, "Partially Verified");
  });

  it("4. Computes Stage 3 Role DNA weighted match deterministically without inflating scores", () => {
    const reqs = SAMPLE_SCREENING_WORKFLOW.stage3RoleMatching.requirements;
    assert.equal(reqs.reduce((sum, r) => sum + r.weightPercent, 0), 100);

    const awsReq = reqs.find((r) => r.requirement.includes("AWS"))!;
    assert.equal(awsReq.matchStatus, "Gap Identified");
    assert.equal(awsReq.priority, "Good to Have");

    // Verify exact weighted match calculation: Python (30) + PG (20) + Dist (25*0.6=15) + Test (15*0.6=9) + AWS (0) = 74
    assert.equal(SAMPLE_SCREENING_WORKFLOW.stage3RoleMatching.computedMatchPercent, 74);
  });

  it("5. Connects Stage 4 explainability & Stage 5 final decision directly to preceding evidence without automated hiring claims", () => {
    const whyAws = SAMPLE_SCREENING_WORKFLOW.stage4Explainability.find((w) => w.requirement.includes("AWS"))!;
    assert.equal(whyAws.statusLabel, "Unverified");
    assert.ok(whyAws.missingOrLimitation.length > 10);

    const dec = SAMPLE_SCREENING_WORKFLOW.stage5Decision;
    assert.ok(dec.verifiedStrengths.some((s) => s.includes("Python")));
    assert.ok(dec.identifiedGaps.some((g) => g.includes("AWS")));
    assert.ok(dec.recommendedAction.includes("Technical Interview"));
    assert.ok(dec.disclaimer.toLowerCase().includes("sample demonstration only"));
  });

  it("6. Interactive component implements ARIA tablist/panels, Prev/Next steppers, responsive grid, and mounts in app/page.tsx", () => {
    const compSrc = fs.readFileSync(
      path.join(process.cwd(), "components", "landing", "InteractiveScreeningWorkflow.tsx"),
      "utf8"
    );
    const pageSrc = fs.readFileSync(path.join(process.cwd(), "app", "page.tsx"), "utf8");

    assert.ok(pageSrc.includes("<InteractiveScreeningWorkflow />"));
    assert.ok(compSrc.includes('role="tablist"'));
    assert.ok(compSrc.includes('role="tabpanel"'));
    assert.ok(compSrc.includes("Previous Stage"));
    assert.ok(compSrc.includes("Next Stage:"));
    assert.ok(compSrc.includes('data-stage-view="1"'));
    assert.ok(compSrc.includes('data-stage-view="2"'));
    assert.ok(compSrc.includes('data-stage-view="3"'));
    assert.ok(compSrc.includes('data-stage-view="4"'));
    assert.ok(compSrc.includes('data-stage-view="5"'));
    assert.ok(compSrc.includes("grid-cols-2 sm:grid-cols-3 lg:grid-cols-5"));
  });
});

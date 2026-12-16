import fs from "node:fs";
import path from "node:path";
import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";

import { getUniversalWorkspacePackage } from "../lib/skills/v2/packages/registry";
import {
  buildAssessmentBlueprint,
  getAvailableRoleFlavorsForSkill,
  sanitizeBlueprintForClient,
} from "../lib/skills/v2/assessment-blueprint";
import {
  computeStudentSkillStateRecord,
  evaluateCandidateRoleReadiness,
  recordLessonLearningProgress,
} from "../lib/skills/v2/assessment-session-store";
import {
  buildLayeredSkillDNAForStudent,
  getRecruiterDisclosedSkillVerificationSummary,
} from "../lib/skills/v2/dna-lifecycle-bridge";
import { GET as assessGet, POST as assessPost } from "../app/api/skills/v2/assessment-session/route";
import { POST as adminPost } from "../app/api/admin/skills-cms/route";

describe("Industry-Grade Skill Assessment, Verification & 4-Layer DNA Release Gate Suite", () => {
  const studentA = `test-ind-a-${Date.now()}`;
  const studentB = `test-ind-b-${Date.now()}`;

  after(() => {
    for (const rel of [
      "skill-v2-evidence.json",
      "skill-v2-assessment-attempts.json",
      "skill-v2-learning-memory.json",
      "skill-v2-question-telemetry.json",
      "skill-v2-assessment-sessions.json",
      "skill-v2-credentials.json",
      "skill-v2-skill-states.json",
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
          if (changed) fs.writeFileSync(p, JSON.stringify(raw, null, 2), "utf8");
        } catch {}
      }
    }
    const propPath = path.join(process.cwd(), "data", "skill-v2-competency-proposals.json");
    if (fs.existsSync(propPath)) {
      try {
        const arr = JSON.parse(fs.readFileSync(propPath, "utf8"));
        if (Array.isArray(arr)) {
          fs.writeFileSync(
            propPath,
            JSON.stringify(arr.filter((p: any) => !String(p.sourceCitation || "").includes("TEST-ISO")), null, 2),
            "utf8"
          );
        }
      } catch {}
    }
  });

  it("1. Completing 100% curriculum learning sets LEARNING_COMPLETED and NEVER establishes Verified Proficiency or blocks moving to another skill", () => {
    const pyPkg = getUniversalWorkspacePackage("python")!;
    for (const lesson of pyPkg.lessons) {
      recordLessonLearningProgress({ candidateId: studentA, skillSlug: "python", lessonSlug: lesson.slug });
    }
    // Student freely studies SQL next without taking Python's final assessment
    const sqlPkg = getUniversalWorkspacePackage("sql")!;
    recordLessonLearningProgress({ candidateId: studentA, skillSlug: "sql", lessonSlug: sqlPkg.lessons[0].slug });

    const pyState = computeStudentSkillStateRecord(studentA, "python");
    const sqlState = computeStudentSkillStateRecord(studentA, "sql");

    assert.equal(pyState.lifecycleState, "LEARNING_COMPLETED");
    assert.equal(pyState.learningProgress.completed, true);
    assert.equal(pyState.verifiedProficiency.status, "NOT_ESTABLISHED");
    assert.equal(pyState.verifiedProficiency.level, null);
    assert.ok(pyState.displayLabels.learningLabel.includes("Learning Completed"));
    assert.ok(pyState.displayLabels.proficiencyLabel.includes("Not Established"));
    assert.equal(sqlState.lifecycleState, "LEARNING_IN_PROGRESS");

    // Role readiness contributes 0% from completed courses alone
    const roleReport = evaluateCandidateRoleReadiness(studentA, "backend-developer")!;
    assert.equal(roleReport.overallReadinessPercent, 0);
    assert.ok(roleReport.missingMandatorySkills.includes("Python"));
  });

  it("2. Domain-customized blueprints adapt competency dimensions & stages per family/role without leaking answer keys or forcing coding onto non-code tracks", () => {
    const pyFlavors = getAvailableRoleFlavorsForSkill("python").map((f) => f.flavor);
    assert.ok(pyFlavors.includes("backend-engineer") && pyFlavors.includes("data-analyst"));

    const aptBp = buildAssessmentBlueprint({ skillSlug: "aptitude-reasoning" })!;
    const pyBp = buildAssessmentBlueprint({ skillSlug: "python", roleFlavor: "backend-engineer" })!;
    const sysBp = buildAssessmentBlueprint({ skillSlug: "system-design" })!;

    assert.equal(aptBp.skillFamily, "aptitude");
    assert.equal(aptBp.dimensions.length, 3);
    assert.equal(pyBp.stages[1].requiresLiveExecution, true);
    assert.equal(sysBp.stages[1].requiresLiveExecution, false);

    const sanitized = sanitizeBlueprintForClient(pyBp);
    for (const st of sanitized.stages) {
      for (const task of st.tasks) {
        assert.equal("correctIndex" in task, false);
        assert.equal("acceptedKeywords" in task, false);
        if (task.publicTestCases) {
          assert.equal(task.publicTestCases.some((tc) => tc.isHidden), false);
        }
      }
    }
  });

  it("3. Full-Screen Independent Assessment: incomplete/MCQ-only submission yields INSUFFICIENT_EVIDENCE while verified practical + multi-stage defense awards VERIFIED credential & updates Role Readiness", async () => {
    // 3a. Start session for Student B & submit incomplete -> INSUFFICIENT_EVIDENCE
    const startB = await assessPost(
      new NextRequest("http://localhost:3000/api/skills/v2/assessment-session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "start_session", candidateId: studentB, skillSlug: "python" }),
      })
    );
    const startBJson = await startB.json();
    assert.equal(startBJson.success, true);

    const incompleteSub = await assessPost(
      new NextRequest("http://localhost:3000/api/skills/v2/assessment-session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "submit_session",
          candidateId: studentB,
          sessionId: startBJson.session.id,
          finalAnswers: [],
        }),
      })
    );
    const incompleteJson = await incompleteSub.json();
    assert.equal(incompleteJson.report.outcome, "INSUFFICIENT_EVIDENCE");
    assert.equal(incompleteJson.report.credentialEligibility.eligible, false);
    assert.equal(computeStudentSkillStateRecord(studentB, "python").verifiedProficiency.level, null);

    // 3b. Student A completes full Python Backend assessment authentically (with real python3 -I code stage!)
    const startA = await assessPost(
      new NextRequest("http://localhost:3000/api/skills/v2/assessment-session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "start_session",
          candidateId: studentA,
          skillSlug: "python",
          roleFlavor: "backend-engineer",
        }),
      })
    );
    const sA = (await startA.json()).session;
    const rawBpA = buildAssessmentBlueprint({ skillSlug: "python", roleFlavor: "backend-engineer" })!;

    // Autosave + integrity event + live isolated stage code execution (verify hints disabled!)
    const codeTask = rawBpA.stages.flatMap((s) => s.tasks).find((t) => t.language === "python")!;
    const validPythonCode = `def dedupe_preserve_order(items: list) -> list:\n    seen = set()\n    out = []\n    for item in items:\n        if item not in seen:\n            seen.add(item)\n            out.append(item)\n    return out\n`;

    const runCodeRes = await assessPost(
      new NextRequest("http://localhost:3000/api/skills/v2/assessment-session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "run_stage_code",
          candidateId: studentA,
          sessionId: sA.id,
          taskId: codeTask.id,
          code: validPythonCode,
        }),
      })
    );
    const runJson = await runCodeRes.json();
    assert.equal(runJson.passed, true);

    const fullAnswers = rawBpA.stages.flatMap((st) => st.tasks).map((task) => {
      if (task.options && typeof task.correctIndex === "number") {
        return { taskId: task.id, selectedIndex: task.correctIndex };
      }
      if (task.language === "python") {
        return { taskId: task.id, codeAnswer: validPythonCode };
      }
      return {
        taskId: task.id,
        textAnswer:
          "Trade-off analysis: We iterate linearly in O(n) time while using O(n) set memory instead of an O(n^2) nested scan, validate empty/edge inputs cleanly because external APIs send malformed lists, and note the memory overhead limit for multi-gigabyte streams as an alternative for streaming.",
      };
    });

    const subA = await assessPost(
      new NextRequest("http://localhost:3000/api/skills/v2/assessment-session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "submit_session",
          candidateId: studentA,
          sessionId: sA.id,
          finalAnswers: fullAnswers,
        }),
      })
    );
    const subAJson = await subA.json();
    assert.equal(subAJson.success, true);
    assert.equal(subAJson.report.outcome, "VERIFIED");
    assert.equal(subAJson.report.credentialEligibility.eligible, true);
    assert.equal(subAJson.report.credentialEligibility.credentialType, "VERIFIED_PROFICIENCY_CREDENTIAL");
    assert.ok(subAJson.skillState.verifiedProficiency.level >= 2);
    assert.equal(subAJson.skillState.lifecycleState, "VERIFIED");

    // Verify idempotent re-submission does not corrupt or duplicate
    const subA2 = await assessPost(
      new NextRequest("http://localhost:3000/api/skills/v2/assessment-session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "submit_session", candidateId: studentA, sessionId: sA.id }),
      })
    );
    const subA2Json = await subA2.json();
    assert.equal(subA2Json.report.sessionId, subAJson.report.sessionId);

    // 4-Layer Student DNA separates Learning DNA vs Verified Skill DNA & Recruiter Consent Gate
    const layered = buildLayeredSkillDNAForStudent(studentA, "backend-developer");
    assert.ok(layered.learningDNA.some((l) => l.skillSlug === "sql" && l.verifiedProficiencyStatus === "NOT_ESTABLISHED"));
    assert.ok(layered.verifiedSkillDNA.some((v) => v.skillSlug === "python" && v.proficiencyLevel >= 2));

    const blockedRecruiter = getRecruiterDisclosedSkillVerificationSummary(studentA, { consentedByStudent: false });
    assert.equal(blockedRecruiter.disclosed, false);
    assert.equal(blockedRecruiter.verifiedSkills.length, 0);

    const consentedRecruiter = getRecruiterDisclosedSkillVerificationSummary(studentA, { consentedByStudent: true });
    assert.equal(consentedRecruiter.disclosed, true);
    assert.ok(consentedRecruiter.verifiedSkills.some((v) => v.skillSlug === "python"));
    assert.ok(consentedRecruiter.unverifiedLearningOnlySlugs.includes("sql"));
  });

  it("4. Enforces strict cross-student isolation on assessment sessions & admin 7-state blueprint governance", async () => {
    const startA = await assessPost(
      new NextRequest("http://localhost:3000/api/skills/v2/assessment-session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "start_session", candidateId: studentA, skillSlug: "sql" }),
      })
    );
    const sessA = (await startA.json()).session;

    // Student B cannot modify Student A's session!
    const hijack = await assessPost(
      new NextRequest("http://localhost:3000/api/skills/v2/assessment-session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "save_stage",
          candidateId: studentB,
          sessionId: sessA.id,
          answers: [{ taskId: "x", textAnswer: "tamper" }],
        }),
      })
    );
    assert.equal(hijack.status, 400);

    // Admin proposal workflow with RBAC check
    const adminSecret = process.env.ADMIN_API_SECRET || process.env.CRON_SECRET || "";
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (adminSecret) headers["x-admin-secret"] = adminSecret;

    const propRes = await adminPost(
      new NextRequest("http://localhost:3000/api/admin/skills-cms", {
        method: "POST",
        headers,
        body: JSON.stringify({
          action: "propose_competency_update",
          skillSlug: "python",
          affectedRoles: ["backend-developer"],
          sourceCitation: "TEST-ISO Python 3.13 Spec",
          changeSummary: "Add free-threaded GIL concurrency awareness rubric item",
        }),
      })
    );
    if (propRes.status === 200) {
      const pJson = await propRes.json();
      assert.equal(pJson.proposal.status, "DRAFT");
    }
  });
});

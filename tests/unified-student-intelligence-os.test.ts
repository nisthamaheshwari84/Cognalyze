import test from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";

import {
  getUnifiedStudentIntelligence,
  publishStudentIntelligenceEvent,
} from "../lib/intelligence/unified-student-os";
import { upsertPlacementProfile, getPlacementProfile } from "../lib/skills/placement-profile-engine";
import { getUnifiedStudentOpportunityContext } from "../lib/opportunities/student-dna-bridge";
import { GET as getIntelligenceOsRoute } from "../app/api/student/intelligence-os/route";
import { POST as postStudentEventsRoute } from "../app/api/student/events/route";
import { createUser, createSession } from "../lib/auth/store";

function makeAuthCookie(email: string, fullName: string): { userId: string; cookie: string } {
  const user = createUser({
    email,
    fullName,
    accountType: "student",
  });
  const token = createSession(user.id, "student").token;
  return { userId: user.id, cookie: `cognalyze_session=${token}` };
}

test("1. Strict Authentication & Cross-Student Isolation on /api/student/events and /api/student/intelligence-os", async () => {
  // Unauthenticated calls MUST return 401
  const unauthGet = await getIntelligenceOsRoute(
    new NextRequest("http://localhost:3000/api/student/intelligence-os")
  );
  assert.equal(unauthGet.status, 401);
  assert.match(unauthGet.headers.get("cache-control") || "", /no-store/);

  const unauthPost = await postStudentEventsRoute(
    new NextRequest("http://localhost:3000/api/student/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ studentId: "victim-student", eventType: "dsa_solved", payload: {} }),
    })
  );
  assert.equal(unauthPost.status, 401);

  // Student A attempting to access or mutate Student B MUST return 403 Forbidden
  const suffix = Date.now();
  const a = makeAuthCookie(`os-alpha-${suffix}@test.cognalyze.dev`, "Alpha Student");
  const b = makeAuthCookie(`os-beta-${suffix}@test.cognalyze.dev`, "Beta Student");
  const cookieA = a.cookie;

  const crossRead = await getIntelligenceOsRoute(
    new NextRequest(`http://localhost:3000/api/student/intelligence-os?candidateId=${b.userId}`, {
      headers: { cookie: cookieA },
    })
  );
  assert.equal(crossRead.status, 403);

  const crossEvent = await postStudentEventsRoute(
    new NextRequest("http://localhost:3000/api/student/events", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: cookieA },
      body: JSON.stringify({
        studentId: b.userId,
        eventType: "dsa_solved",
        payload: { problemTitle: "Spoofed" },
      }),
    })
  );
  assert.equal(crossEvent.status, 403);
});

test("2. Unassessed student receives null readinessScore cleanly without fabricated metrics", async () => {
  const freshId = `student-empty-os-${Date.now()}`;
  const intel = await getUnifiedStudentIntelligence(freshId);
  assert.equal(intel.readiness.overallReadinessScore, null, "Zero evidence must produce null readiness, never fake score");
  assert.equal(intel.readiness.readinessTier, "Unassessed");
  assert.equal(intel.skillMatrix.verified.length, 0);
});

test("3. Bidirectional Placement Profile <-> Student DNA <-> Opportunity Radar Bridge & Declared vs Verified Separation", async () => {
  const sid = `student-bridge-${Date.now()}`;

  upsertPlacementProfile(sid, {
    userId: sid,
    fullName: "Rohan Sharma",
    email: "rohan@test.edu",
    college: "IIIT Hyderabad",
    degree: "B.Tech",
    branch: "Computer Science",
    graduationYear: "2027",
    targetRoles: ["AI Engineer", "Backend Developer"],
    targetCompanies: ["Google", "Razorpay"],
    programmingLanguages: ["Rust", "Python", "TypeScript"],
    profileCompleted: true,
  });

  await publishStudentIntelligenceEvent({
    studentId: sid,
    eventType: "placement_profile_updated",
    sourceModule: "placement_profile",
    payload: { targetRoles: ["AI Engineer", "Backend Developer"] },
  });

  // 1) Unified OS reflects Placement Profile immediately & separates declared-only skills
  const osBeforeProof = await getUnifiedStudentIntelligence(sid);
  assert.equal(osBeforeProof.careerTargets.primaryRole, "AI Engineer");
  assert.ok(osBeforeProof.skillMatrix.declaredOnly.includes("Rust"));
  assert.equal(osBeforeProof.skillMatrix.verified.length, 0, "Self-declared languages must NOT appear as verified skills");
  assert.ok(osBeforeProof.skillMatrix.contradictions.length >= 1, "Declared-only profile with zero proof flags contradiction");

  // 2) Opportunity Radar Bridge receives live Placement Profile metadata + targets
  const oppCtx = await getUnifiedStudentOpportunityContext(sid);
  assert.equal(oppCtx.primaryGoal, "AI Engineer");
  assert.equal(oppCtx.eligibilityContext.graduationYear, 2027);
  assert.equal(oppCtx.eligibilityContext.degree, "B.Tech");
  assert.ok(oppCtx.targetCompanies.includes("Razorpay"));

  // 3) Solving Question Bank + Evaluating Project + GD Arena elevates real evidence across stores
  await publishStudentIntelligenceEvent({
    studentId: sid,
    eventType: "question_bank_evaluated",
    sourceModule: "question_bank",
    idempotencyKey: "qb-ev-1",
    payload: {
      questionId: "qb-ext-dsa-two-sum",
      title: "Two Sum",
      domain: "DSA",
      topic: "Hashing",
      difficulty: "Easy",
      score: 94,
    },
  });

  await publishStudentIntelligenceEvent({
    studentId: sid,
    eventType: "project_evaluated",
    sourceModule: "project_intelligence_lab",
    idempotencyKey: "proj-ev-1",
    payload: {
      projectId: "proj-rag-01",
      title: "Hybrid Citation RAG Engine",
      techStack: ["Python", "RAG"],
      score: 88,
    },
  });

  await publishStudentIntelligenceEvent({
    studentId: sid,
    eventType: "gd_completed",
    sourceModule: "gd_arena",
    idempotencyKey: "gd-ev-1",
    payload: { score: 82, feedback: "Clear structured argument." },
  });

  const ppUpdated = getPlacementProfile(sid)!;
  assert.equal(ppUpdated.competencies.dsa?.tier, "code_demonstrated", "Question Bank pass must elevate Placement DSA competency");
  assert.equal(ppUpdated.competencies.behavioral?.tier, "code_demonstrated", "GD evaluation must elevate Placement behavioral competency");

  const osAfterProof = await getUnifiedStudentIntelligence(sid);
  assert.ok(osAfterProof.readiness.overallReadinessScore !== null && osAfterProof.readiness.overallReadinessScore > 0);
  assert.ok(osAfterProof.skillMatrix.verified.some((v) => v.skill.toLowerCase().includes("python")));
  assert.equal(osAfterProof.skillMatrix.declaredOnly.includes("Python"), false, "Python moved out of declared-only once verified");
  assert.equal(osAfterProof.skillMatrix.declaredOnly.includes("Rust"), true, "Unproven Rust still remains declared-only");

  // 4) Duplicate event with same idempotencyKey is safely skipped
  const dup = await publishStudentIntelligenceEvent({
    studentId: sid,
    eventType: "project_evaluated",
    sourceModule: "project_intelligence_lab",
    idempotencyKey: "proj-ev-1",
    payload: {
      projectId: "proj-rag-01",
      title: "Hybrid Citation RAG Engine",
      techStack: ["Python", "RAG"],
      score: 88,
    },
  });
  assert.equal(dup.status, "skipped_duplicate");
});

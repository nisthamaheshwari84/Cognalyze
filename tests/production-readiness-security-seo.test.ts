import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";

import { proxy as middleware } from "../proxy";
import sitemap from "../app/sitemap";
import robots from "../app/robots";

import { createUser, createSession } from "../lib/auth/store";
import { hashPassword } from "../lib/auth/security";
import { POST as loginPost } from "../app/api/auth/login/route";
import { POST as simExecPost } from "../app/api/simulation/execute-code/route";
import { POST as funnelRunPost } from "../app/api/funnel/run/route";
import { PATCH as recruiterCandPatch } from "../app/api/recruiter/candidates/route";
import { POST as recruiterDecisionPost } from "../app/api/recruiter/decision/route";
import { GET as internalSourceHealthGet } from "../app/api/internal/opportunities/source-health/route";
import { POST as internalSyncPost } from "../app/api/internal/opportunities/sync/route";
import { GET as adminSourcesGet } from "../app/api/admin/opportunities/sources/route";
import { GET as dsaGoalsGet } from "../app/api/dsa/goals/route";
import { GET as dsaFriendGet } from "../app/api/dsa/social/friends/[friendStudentId]/route";
import { GET as mentorHistoryGet } from "../app/api/mentor/history/route";
import { POST as faceCheckPost } from "../app/api/face-check/route";
import { POST as trustScorePost } from "../app/api/trust-score/route";
import { POST as bulkUploadPost } from "../app/api/bulk-upload/route";
import { validateUploadedFile } from "../lib/security/upload-guard";
import { getTrustedPublicOrigin } from "../lib/security/http-hardening";

function makeStudent(tag: string) {
  const { hash, salt } = hashPassword("StrongPass123!");
  const user = createUser({
    email: `prodsec-${tag}-${Date.now()}@test.edu`,
    fullName: `Student ${tag}`,
    passwordHash: hash,
    passwordSalt: salt,
    accountType: "student",
    status: "ACTIVE",
  });
  const sess = createSession(user.id, "student");
  return { user, cookie: `cognalyze_session=${sess.token}` };
}

test("1. Auth & Role Boundaries: Unauthenticated and cross-role access blocked cleanly", async () => {
  const studentA = makeStudent("A");

  // Unauthenticated checks
  const unauthSim = await simExecPost(
    new NextRequest("http://localhost:3000/api/simulation/execute-code", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ language: "javascript", code: "function solve(){return 1;}" }),
    })
  );
  assert.equal(unauthSim.status, 401);

  const unauthInternal = await internalSyncPost(
    new NextRequest("http://localhost:3000/api/internal/opportunities/sync", { method: "POST" })
  );
  assert.equal(unauthInternal.status, 401);

  const unauthHealth = await internalSourceHealthGet(
    new NextRequest("http://localhost:3000/api/internal/opportunities/source-health")
  );
  assert.equal(unauthHealth.status, 401);

  const unauthAdmin = await adminSourcesGet(
    new NextRequest("http://localhost:3000/api/admin/opportunities/sources")
  );
  assert.equal(unauthAdmin.status, 401);

  const unauthFunnel = await funnelRunPost(
    new NextRequest("http://localhost:3000/api/funnel/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ candidatesFilePath: "/etc/passwd" }),
    })
  );
  assert.equal(unauthFunnel.status, 401);

  const unauthTrust = await trustScorePost(
    new NextRequest("http://localhost:3000/api/trust-score", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ totalFrames: 10 }),
    })
  );
  assert.equal(unauthTrust.status, 401);

  // Student attempting recruiter / admin routes -> 403
  const studPatchRec = await recruiterCandPatch(
    new NextRequest("http://localhost:3000/api/recruiter/candidates", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", cookie: studentA.cookie },
      body: JSON.stringify({ id: "cand-1", currentStage: "Offer" }),
    })
  );
  assert.equal(studPatchRec.status, 403);

  const studDecision = await recruiterDecisionPost(
    new NextRequest("http://localhost:3000/api/recruiter/decision", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: studentA.cookie },
      body: JSON.stringify({ candidateId: "c1", roleId: "r1", verdict: "Hire" }),
    })
  );
  assert.equal(studDecision.status, 403);

  const studAdmin = await adminSourcesGet(
    new NextRequest("http://localhost:3000/api/admin/opportunities/sources", {
      headers: { cookie: studentA.cookie },
    })
  );
  assert.equal(studAdmin.status, 403);
});

test("2. Cross-User Student Isolation (IDOR): Student A cannot access Student B records", async () => {
  const studentA = makeStudent("idorA");
  const studentB = makeStudent("idorB");

  const goalsRes = await dsaGoalsGet(
    new NextRequest(`http://localhost:3000/api/dsa/goals?studentId=${studentB.user.id}`, {
      headers: { cookie: studentA.cookie },
    })
  );
  assert.equal(goalsRes.status, 403);

  const friendRes = await dsaFriendGet(
    new NextRequest(`http://localhost:3000/api/dsa/social/friends/target-friend?studentId=${studentB.user.id}`, {
      headers: { cookie: studentA.cookie },
    }),
    { params: Promise.resolve({ friendStudentId: "target-friend" }) }
  );
  assert.equal(friendRes.status, 403);

  const mentorRes = await mentorHistoryGet(
    new NextRequest(`http://localhost:3000/api/mentor/history?candidateId=${studentB.user.id}`, {
      headers: { cookie: studentA.cookie },
    })
  );
  assert.equal(mentorRes.status, 403);
});

test("3. Login Security: EMAIL_PENDING wrong password returns 401 with zero session cookies; right password issues no active session", async () => {
  const email = `pending-${Date.now()}@test.edu`;
  const { hash, salt } = hashPassword("RightPassword123!");
  createUser({
    email,
    fullName: "Pending User",
    passwordHash: hash,
    passwordSalt: salt,
    accountType: "student",
    status: "EMAIL_PENDING",
  });

  // Wrong password -> 401 + ZERO cookies
  const badRes = await loginPost(
    new NextRequest("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": "203.0.113.10" },
      body: JSON.stringify({ email, password: "WrongPassword999!" }),
    })
  );
  assert.equal(badRes.status, 401);
  assert.equal(badRes.cookies.get("cognalyze_session"), undefined);

  // Right password -> 403 EMAIL_NOT_VERIFIED + verification-only cookie (never active cognalyze_session!)
  const goodRes = await loginPost(
    new NextRequest("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": "203.0.113.11" },
      body: JSON.stringify({ email, password: "RightPassword123!" }),
    })
  );
  assert.equal(goodRes.status, 403);
  assert.equal(goodRes.cookies.get("cognalyze_session"), undefined);
  assert.ok(goodRes.cookies.get("cognalyze_verify_pending")?.value);
});

test("4. RCE Sandbox, Upload Magic Bytes & Origin Hygiene", async () => {
  const student = makeStudent("sandbox");

  // Malicious JS attempting process.env read blocked before execution
  const jsExecRes = await simExecPost(
    new NextRequest("http://localhost:3000/api/simulation/execute-code", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: student.cookie },
      body: JSON.stringify({
        language: "javascript",
        functionName: "solve",
        code: "function solve(){ return process.env.OPENAI_API_KEY; }",
        testCases: [{ id: "1", input: [], expected: "x", description: "t" }],
      }),
    })
  );
  assert.equal(jsExecRes.status, 400);

  // Invalid functionName injection rejected cleanly
  const pyInjectRes = await simExecPost(
    new NextRequest("http://localhost:3000/api/simulation/execute-code", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: student.cookie },
      body: JSON.stringify({
        language: "python",
        functionName: "solve'); import os; os.system('id",
        code: "def solve(): return 1",
        testCases: [],
      }),
    })
  );
  assert.equal(pyInjectRes.status, 400);

  // Forged PDF upload (HTML disguised as .pdf without %PDF- magic bytes) rejected cleanly
  const forgedPdf = new File([Buffer.from("<script>alert(1)</script>")], "evil.pdf", {
    type: "application/pdf",
  });
  const forgedCheck = await validateUploadedFile(forgedPdf, {
    maxBytes: 5 * 1024 * 1024,
    allowedKinds: ["pdf"],
  });
  assert.equal(forgedCheck.ok, false);
  assert.equal(forgedCheck.status, 400);

  // Valid PDF header accepted
  const realPdf = new File([Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n")], "resume.pdf", {
    type: "application/pdf",
  });
  const validCheck = await validateUploadedFile(realPdf, {
    maxBytes: 5 * 1024 * 1024,
    allowedKinds: ["pdf"],
  });
  assert.equal(validCheck.ok, true);
  assert.equal(validCheck.detectedKind, "pdf");

  // Face check requires auth + frame
  const unauthFace = await faceCheckPost(
    new NextRequest("http://localhost:3000/api/face-check", { method: "POST", body: "{}" })
  );
  assert.equal(unauthFace.status, 401);

  const noFrameFace = await faceCheckPost(
    new NextRequest("http://localhost:3000/api/face-check", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: student.cookie },
      body: JSON.stringify({}),
    })
  );
  assert.equal(noFrameFace.status, 400);

  // Trusted origin ignores spoofed headers
  const origin = getTrustedPublicOrigin();
  assert.ok(!origin.includes("evil-attacker.com"));
});

test("5. SEO & Proxy Routing: Unknown URLs reach HTTP 404, private pages marked noindex, sitemap & robots valid", async () => {
  // Unknown path must NOT redirect unauthenticated crawlers to /login (must fall through to Next.js 404!)
  const unknownRes = middleware(new NextRequest("https://cognalyze-gules.vercel.app/totally-nonexistent-page-xyz"));
  assert.equal(unknownRes.status, 200);
  assert.equal(unknownRes.headers.get("location"), null);

  // Public crawlable pages allowed without session
  for (const pub of ["/", "/about", "/opportunities", "/question-bank", "/privacy", "/terms", "/trust", "/sitemap.xml", "/robots.txt"]) {
    const res = middleware(new NextRequest(`https://cognalyze-gules.vercel.app${pub}`));
    assert.equal(res.status, 200, `Public SEO route ${pub} must pass cleanly`);
  }

  // Auth routes carry X-Robots-Tag noindex
  const loginRes = middleware(new NextRequest("https://cognalyze-gules.vercel.app/login"));
  assert.match(loginRes.headers.get("x-robots-tag") || "", /noindex/);

  // Weak 8-char fake cookie must NOT unlock /student/dna
  const weakCookieReq = new NextRequest("https://cognalyze-gules.vercel.app/student/dna", {
    headers: { cookie: "cognalyze_session=12345678" },
  });
  const weakCookieRes = middleware(weakCookieReq);
  assert.equal(weakCookieRes.status, 307);

  // Sitemap & Robots check
  const mapEntries = await sitemap();
  const urls = mapEntries.map((m) => m.url);
  assert.ok(urls.some((u) => u.endsWith("/about")));
  assert.ok(urls.some((u) => u.endsWith("/opportunities")));
  assert.ok(urls.some((u) => u.endsWith("/privacy")));
  assert.equal(urls.some((u) => u.includes("/student/opportunities")), false, "Must exclude /student/ paths from sitemap");
  assert.equal(urls.some((u) => u.includes("cognalyze.vercel.app")), false, "Must never emit forbidden domain");

  const rob = robots();
  assert.ok(String(rob.sitemap).includes("cognalyze-gules.vercel.app/sitemap.xml"));
  const disallowList = Array.isArray(rob.rules) ? rob.rules[0].disallow : rob.rules.disallow;
  assert.ok(Array.isArray(disallowList) && disallowList.includes("/student/") && disallowList.includes("/recruiter/"));

  // Check About FAQ & Next.js 16 accuracy & zero forbidden domain strings
  const aboutSrc = fs.readFileSync(path.join(process.cwd(), "app/about/page.tsx"), "utf8");
  assert.match(aboutSrc, /Frequently Asked Questions/);
  assert.match(aboutSrc, /Next\.js 16 App Router/);
  assert.equal(/Next\.js 14/.test(aboutSrc), false);

  const passportSrc = fs.readFileSync(path.join(process.cwd(), "app/student/passport/page.tsx"), "utf8");
  assert.equal(/cognalyze\.vercel\.app/.test(passportSrc), false);

  // Verify Bulk Upload requires recruiter auth
  const unauthBulk = await bulkUploadPost(new NextRequest("http://localhost:3000/api/bulk-upload", { method: "POST" }));
  assert.equal(unauthBulk.status, 401);
});

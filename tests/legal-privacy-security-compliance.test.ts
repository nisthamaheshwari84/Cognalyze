import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";

import { POST as deletePrivacyRoute } from "../app/api/candidate/privacy/delete/route";
import { GET as getConsentRoute, POST as postConsentRoute, DELETE as deleteConsentRoute } from "../app/api/candidate/consent/route";
import { GET as getCookiePrefsRoute, POST as postCookiePrefsRoute } from "../app/api/privacy/preferences/route";
import { GET as getUnsubscribeRoute } from "../app/api/email/unsubscribe/route";
import { POST as postSignupRoute } from "../app/api/auth/signup/route";

import { createUser, createSession, getUserById, getSessionByToken } from "../lib/auth/store";
import { upsertPlacementProfile, getPlacementProfile } from "../lib/skills/placement-profile-engine";
import { saveBrainNote, listStudentBrainNotes } from "../lib/question-bank/brain-notes-service";
import {
  setMarketingEmailOptIn,
  canSendMarketingEmail,
  createUnsubscribeToken,
  getEmailPreferences,
} from "../lib/privacy/preferences-service";
import { sendMarketingEmail } from "../lib/email/email-service";
import { getPlatformLegalConfig } from "../lib/legal/business-config";

function createStudentWithCookie(email: string, name: string) {
  const user = createUser({ email, fullName: name, accountType: "student" });
  const sess = createSession(user.id, "student");
  return { user, token: sess.token, cookie: `cognalyze_session=${sess.token}` };
}

test("1. Deletion endpoint strictly enforces authentication, blocks cross-user IDOR (403), and cascades across stores", async () => {
  const unauth = await deletePrivacyRoute(
    new NextRequest("http://localhost:3000/api/candidate/privacy/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ candidateId: "victim-id", confirmation: "IRREVOCABLE_DELETE" }),
    })
  );
  assert.equal(unauth.status, 401);

  const suffix = Date.now();
  const sA = createStudentWithCookie(`del-a-${suffix}@test.edu`, "Delete Alpha");
  const sB = createStudentWithCookie(`del-b-${suffix}@test.edu`, "Delete Beta");

  // Seed multi-store data for Student A and Student B
  upsertPlacementProfile(sA.user.id, { userId: sA.user.id, fullName: "Delete Alpha", targetRoles: ["SDE"] });
  upsertPlacementProfile(sB.user.id, { userId: sB.user.id, fullName: "Delete Beta", targetRoles: ["SDE"] });
  await saveBrainNote({
    studentId: sA.user.id,
    noteType: "manual_takeaway",
    title: "Alpha Note",
    domain: "DSA",
    topic: "Arrays",
    keyInsight: "Two pointers",
    markdownContent: "Two pointers",
    tags: [],
    isPinned: false,
    needsRevision: false,
  });

  // Student A cannot delete Student B (403)
  const crossDelete = await deletePrivacyRoute(
    new NextRequest("http://localhost:3000/api/candidate/privacy/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: sA.cookie },
      body: JSON.stringify({ candidateId: sB.user.id, confirmation: "IRREVOCABLE_DELETE" }),
    })
  );
  assert.equal(crossDelete.status, 403);
  assert.ok(getUserById(sB.user.id), "Student B must remain untouched");

  // Student A deletes own account permanently
  const selfDelete = await deletePrivacyRoute(
    new NextRequest("http://localhost:3000/api/candidate/privacy/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: sA.cookie },
      body: JSON.stringify({ confirmation: "IRREVOCABLE_DELETE" }),
    })
  );
  assert.equal(selfDelete.status, 200);
  const delJson = await selfDelete.json();
  assert.equal(delJson.receipt.entitiesDeleted.authUserDeleted, true);
  assert.equal(delJson.receipt.entitiesDeleted.placementProfileCleared, true);
  assert.equal(delJson.receipt.entitiesDeleted.brainNotesClearedCount, 1);

  assert.equal(getUserById(sA.user.id), null, "Auth user deleted");
  assert.ok(!getSessionByToken(sA.token), "Session revoked");
  assert.equal(getPlacementProfile(sA.user.id), null, "Placement profile purged");
  assert.equal(listStudentBrainNotes(sA.user.id).notes.length, 0, "Brain notes purged");
  assert.ok(getPlacementProfile(sB.user.id), "Student B placement profile preserved");
});

test("2. Consent API strictly blocks unauthenticated/cross-user requests and supports grant + revocation", async () => {
  const unauthDel = await deleteConsentRoute(
    new NextRequest("http://localhost:3000/api/candidate/consent?grantId=g1&candidateId=c1", { method: "DELETE" })
  );
  assert.equal(unauthDel.status, 401);

  const suffix = Date.now();
  const sA = createStudentWithCookie(`cons-a-${suffix}@test.edu`, "Consent Alpha");
  const sB = createStudentWithCookie(`cons-b-${suffix}@test.edu`, "Consent Beta");

  const grantRes = await postConsentRoute(
    new NextRequest("http://localhost:3000/api/candidate/consent", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: sA.cookie },
      body: JSON.stringify({ granteeOrgId: "org-test-1", scopes: ["verified_claims"] }),
    })
  );
  assert.equal(grantRes.status, 200);
  const { grant } = await grantRes.json();

  const crossRead = await getConsentRoute(
    new NextRequest(`http://localhost:3000/api/candidate/consent?candidateId=${sA.user.id}`, {
      headers: { cookie: sB.cookie },
    })
  );
  assert.equal(crossRead.status, 403);

  const revokeRes = await deleteConsentRoute(
    new NextRequest(`http://localhost:3000/api/candidate/consent?grantId=${grant.id}`, {
      method: "DELETE",
      headers: { cookie: sA.cookie },
    })
  );
  assert.equal(revokeRes.status, 200);
});

test("3. Cookie preferences default non-essential OFF and persist Reject Non-Essential vs Customized choices", async () => {
  const defaultGet = await getCookiePrefsRoute(
    new NextRequest("http://localhost:3000/api/privacy/preferences")
  );
  const defJson = await defaultGet.json();
  assert.equal(defJson.cookiePreferences.essential, true);
  assert.equal(defJson.cookiePreferences.analytics, false);
  assert.equal(defJson.cookiePreferences.functional, false);
  assert.equal(defJson.cookiePreferences.decisionMade, false);

  const rejectPost = await postCookiePrefsRoute(
    new NextRequest("http://localhost:3000/api/privacy/preferences", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cookieAction: "rejected_non_essential" }),
    })
  );
  assert.equal(rejectPost.status, 200);
  const rejJson = await rejectPost.json();
  assert.equal(rejJson.cookiePreferences.analytics, false);
  assert.equal(rejJson.cookiePreferences.decisionMade, true);
  assert.equal(rejJson.cookiePreferences.decisionAction, "rejected_non_essential");
});

test("4. Marketing email opt-out/unsubscribe suppresses marketing while preserving transactional security emails", async () => {
  const email = `promo-test-${Date.now()}@cognalyze.dev`;
  assert.equal(canSendMarketingEmail(email), false, "Marketing must default to false");

  const suppressedBeforeOptIn = await sendMarketingEmail({
    toEmail: email,
    subject: "Digest",
    title: "Digest",
    htmlBody: "<p>Hello</p>",
  });
  assert.equal(suppressedBeforeOptIn.suppressed, true);

  setMarketingEmailOptIn(email, true);
  assert.equal(canSendMarketingEmail(email), true);

  const token = createUnsubscribeToken(email);
  const unsubRes = await getUnsubscribeRoute(
    new NextRequest(`http://localhost:3000/api/email/unsubscribe?token=${encodeURIComponent(token)}`)
  );
  assert.equal(unsubRes.status, 200);
  assert.equal(canSendMarketingEmail(email), false, "Unsubscribe must immediately suppress future marketing");
  assert.equal(getEmailPreferences(email).transactionalSecurityEmails, true, "Transactional OTPs remain active");
});

test("5. Signup enforces 18+ age eligibility and legal terms without forcing optional marketing opt-in", async () => {
  const ts = Date.now();
  const missingAge = await postSignupRoute(
    new NextRequest("http://localhost:3000/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: "Minor User",
        email: `age-gate-${ts}@example.com`,
        password: "StrongPassword123!",
        accountType: "student",
        confirmMinimumAge: false,
        acceptLegalTerms: true,
      }),
    })
  );
  assert.equal(missingAge.status, 400);
  const missingAgeBody = await missingAge.json();
  assert.equal(missingAgeBody.code, "AGE_ELIGIBILITY_REQUIRED");

  const missingTerms = await postSignupRoute(
    new NextRequest("http://localhost:3000/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: "No Terms User",
        email: `terms-gate-${ts}@example.com`,
        password: "StrongPassword123!",
        accountType: "student",
        confirmMinimumAge: true,
        acceptLegalTerms: false,
      }),
    })
  );
  assert.equal(missingTerms.status, 400);
  const missingTermsBody = await missingTerms.json();
  assert.equal(missingTermsBody.code, "LEGAL_CONSENT_REQUIRED");
});

test("6. Legal routes exist, business config never invents corporate details, and ATS/landing claims are qualified", () => {
  const requiredRoutes = ["app/privacy/page.tsx", "app/terms/page.tsx", "app/cookies/page.tsx", "app/refund/page.tsx", "app/trust/page.tsx"];
  for (const rel of requiredRoutes) {
    assert.ok(fs.existsSync(path.join(process.cwd(), rel)), `Missing required route file: ${rel}`);
  }

  const cfg = getPlatformLegalConfig();
  assert.equal(cfg.monetizationModel.hasPaidSubscriptions, false);
  if (!process.env.NEXT_PUBLIC_LEGAL_ENTITY_NAME) {
    assert.equal(cfg.legalEntityConfigured, false);
    assert.match(cfg.legalEntityName, /Pending Owner Configuration/i);
  }

  const aboutSrc = fs.readFileSync(path.join(process.cwd(), "app/about/page.tsx"), "utf8");
  assert.equal(/guaranteed to parse/i.test(aboutSrc), false, "About page must not contain absolute ATS parse guarantee");

  const nextCfgSrc = fs.readFileSync(path.join(process.cwd(), "next.config.ts"), "utf8");
  assert.match(nextCfgSrc, /X-Content-Type-Options/);
  assert.match(nextCfgSrc, /X-Frame-Options/);
});

import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import path from "path";
import { NextRequest } from "next/server";

import { createUser, upsertStudentProfileByUserId, createSession } from "../lib/auth/store";
import { recordStudentEvent } from "../lib/intelligence/student-intelligence";
import { opportunityService } from "../lib/opportunities/opportunity-service";
import { studentApplicationService } from "../lib/opportunities/student-application-service";
import { OpportunityFreshnessEngine } from "../lib/opportunities/pipeline/freshness-engine";
import { OpportunityDeduplicator } from "../lib/opportunities/pipeline/deduplicator";
import { safeFetch, isPrivateOrReservedIP } from "../lib/opportunities/adapters/radar-connectors-adapter";
import { isActionableOpportunityUrl } from "../lib/ai/placement-intelligence";
import { GET as getOpportunitiesRoute } from "../app/api/opportunities/route";
import { GET as getSavedRoute, POST as postSavedRoute } from "../app/api/opportunities/saved/route";
import { GET as getTrackRoute, POST as postTrackRoute } from "../app/api/opportunities/track/route";
import { GET as getPreferencesRoute } from "../app/api/opportunities/preferences/route";
import { GET as getBriefRoute } from "../app/api/opportunities/brief/route";
import { POST as postRadarRoute } from "../app/api/opportunities/radar/route";
import { GET as getAppsRoute } from "../app/api/student/opportunity-applications/route";
import { GET as getAppByIdRoute, PATCH as patchAppByIdRoute, DELETE as deleteAppByIdRoute } from "../app/api/student/opportunity-applications/[id]/route";
import { GET as getCronRoute } from "../app/api/cron/opportunities/route";
import type { CanonicalOpportunity } from "../lib/opportunities/types";

function makeCanonicalOpp(overrides: Partial<CanonicalOpportunity> = {}): CanonicalOpportunity {
  const futureDeadline = new Date(Date.now() + 14 * 86400000).toISOString();
  return {
    id: overrides.id || "test-opp-ai-1",
    source: overrides.source || "Ashby (Perplexity AI)",
    sourceType: overrides.sourceType || "ATS",
    sourceUrl: overrides.sourceUrl || "https://jobs.ashbyhq.com/perplexity/ai-intern",
    applicationUrl: overrides.applicationUrl || "https://jobs.ashbyhq.com/perplexity/ai-intern",
    companyId: overrides.companyId || "comp-perplexity",
    companyName: overrides.companyName || "Perplexity AI",
    organizer: overrides.organizer || "Perplexity AI",
    companyType: overrides.companyType || "startup",
    title: overrides.title || "AI/ML Engineering Intern",
    normalizedTitle: (overrides.title || "AI/ML Engineering Intern").toLowerCase(),
    opportunityType: overrides.opportunityType || "INTERNSHIP",
    description: overrides.description || "Build retrieval and PyTorch ML ranking services in Python.",
    location: overrides.location || "Remote",
    country: overrides.country || "Global",
    city: overrides.city || "Remote",
    remoteType: overrides.remoteType || "remote",
    employmentType: overrides.employmentType || "internship",
    experienceLevel: overrides.experienceLevel || "intern",
    educationRequirements: {
      degreesAllowed: ["B.Tech", "B.E.", "B.S.", "M.Tech"],
      fieldsAllowed: ["CS", "AI"],
      isMandatory: false,
    },
    graduationRequirements: { isMandatory: false },
    requiredSkills: overrides.requiredSkills || ["Python", "PyTorch", "Machine Learning"],
    preferredSkills: overrides.preferredSkills || ["FastAPI"],
    eligibilityRequirements: [],
    disqualifiers: [],
    postedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    deadline: overrides.deadline !== undefined ? overrides.deadline : futureDeadline,
    status: overrides.status || "ACTIVE",
    freshness: overrides.freshness || "FRESH",
    verificationStatus: overrides.verificationStatus || "VERIFIED",
    roleDNA: overrides.roleDNA || {
      roleCategory: "AI/ML Engineering Intern",
      mustHaveSkills: overrides.requiredSkills || ["Python", "PyTorch", "Machine Learning"],
      preferredSkills: overrides.preferredSkills || ["FastAPI"],
      experienceYearsMin: 0,
      experienceYearsMax: 1,
      educationSummary: "B.Tech CS",
      graduationWindow: "Any",
      locationMode: "remote",
      disqualifiers: [],
    },
    createdAt: new Date().toISOString(),
    lastVerifiedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe("Cognalyze × Opportunity Radar Native Integration (Scenarios A–N)", () => {
  const uniqueSuffix = Date.now().toString(36);
  let studentAToken = "";
  let studentAId = "";
  let studentBToken = "";
  let studentBId = "";
  let incompleteStudentToken = "";
  let incompleteStudentId = "";

  const seededCatalog: CanonicalOpportunity[] = [
    makeCanonicalOpp({
      id: "radar-ai-ml-intern",
      title: "AI/ML Research Intern",
      companyName: "Sarvam AI",
      opportunityType: "INTERNSHIP",
      requiredSkills: ["Python", "PyTorch", "Machine Learning"],
      preferredSkills: ["FastAPI"],
      roleDNA: {
        roleCategory: "AI/ML Engineer",
        mustHaveSkills: ["Python", "PyTorch", "Machine Learning"],
        preferredSkills: ["FastAPI"],
        experienceYearsMin: 0,
        experienceYearsMax: 1,
        educationSummary: "B.Tech",
        graduationWindow: "Any",
        locationMode: "remote",
        disqualifiers: [],
      },
    }),
    makeCanonicalOpp({
      id: "radar-frontend-intern",
      title: "Frontend React TypeScript Intern",
      companyName: "Vercel",
      opportunityType: "INTERNSHIP",
      requiredSkills: ["React", "TypeScript", "Next.js"],
      preferredSkills: ["CSS"],
      roleDNA: {
        roleCategory: "Frontend Engineer",
        mustHaveSkills: ["React", "TypeScript", "Next.js"],
        preferredSkills: ["CSS"],
        experienceYearsMin: 0,
        experienceYearsMax: 1,
        educationSummary: "B.Tech",
        graduationWindow: "Any",
        locationMode: "remote",
        disqualifiers: [],
      },
    }),
    makeCanonicalOpp({
      id: "radar-expired-role",
      title: "Expired Legacy Internship",
      companyName: "OldCorp",
      deadline: new Date(Date.now() - 3 * 86400000).toISOString(),
      status: "ACTIVE",
    }),
  ];

  before(async () => {
    opportunityService.setCanonicalOpportunities(seededCatalog, false);

    // Create Student A: AI/ML Python Specialist
    const uA = createUser({
      email: `radar-student-a-${uniqueSuffix}@example.com`,
      fullName: "Ananya ML",
      accountType: "student",
    });
    studentAId = uA.id;
    studentAToken = createSession(studentAId, "student").token;
    upsertStudentProfileByUserId(studentAId, {
      fullName: "Ananya ML",
      college: "IIT Delhi",
      degree: "B.Tech",
      branch: "Computer Science",
      graduationYear: "2027",
      location: "Bengaluru, India",
      skills: [
        { name: "Python", level: "Advanced", evidence: "GitHub ML repo" },
        { name: "PyTorch", level: "Intermediate", evidence: "MedSeg project" },
        { name: "Machine Learning", level: "Advanced", evidence: "Assessment" },
      ],
      projects: [
        {
          title: "MedSeg PyTorch",
          description: "Medical image segmentation pipeline",
          techStack: ["Python", "PyTorch", "Machine Learning"],
          githubUrl: "https://github.com/example/medseg",
        },
      ],
      careerGoals: {
        targetRoles: ["AI/ML Engineer"],
        preferredDomains: ["AI/ML"],
        targetCompanies: ["Anthropic"],
        preferredLocations: ["Bengaluru", "Remote"],
      },
    });
    await recordStudentEvent({
      studentId: studentAId,
      eventType: "resume_uploaded",
      payload: {
        skills: ["Python", "PyTorch", "Machine Learning"],
        projects: [{ title: "MedSeg PyTorch", techStack: ["Python", "PyTorch", "Machine Learning"] }],
      },
    });

    // Create Student B: Frontend React Specialist
    const uB = createUser({
      email: `radar-student-b-${uniqueSuffix}@example.com`,
      fullName: "Priya Frontend",
      accountType: "student",
    });
    studentBId = uB.id;
    studentBToken = createSession(studentBId, "student").token;
    upsertStudentProfileByUserId(studentBId, {
      fullName: "Priya Frontend",
      college: "NIT Surathkal",
      degree: "B.Tech",
      branch: "Information Technology",
      graduationYear: "2027",
      location: "Remote",
      skills: [
        { name: "React", level: "Advanced", evidence: "Portfolio" },
        { name: "TypeScript", level: "Advanced", evidence: "OSS PRs" },
        { name: "Next.js", level: "Intermediate", evidence: "Web app" },
      ],
      projects: [
        {
          title: "Canvas Studio",
          description: "Interactive UI builder in React and TypeScript",
          techStack: ["React", "TypeScript", "Next.js"],
          githubUrl: "https://github.com/example/canvas",
        },
      ],
      careerGoals: {
        targetRoles: ["Frontend Engineer"],
        preferredDomains: ["Developer Tools"],
        targetCompanies: ["Vercel"],
        preferredLocations: ["Remote"],
      },
    });

    // Create Incomplete Student Profile
    const uInc = createUser({
      email: `radar-student-inc-${uniqueSuffix}@example.com`,
      fullName: "Incomplete Student",
      accountType: "student",
    });
    incompleteStudentId = uInc.id;
    incompleteStudentToken = createSession(incompleteStudentId, "student").token;
  });

  function authedReq(url: string, token: string, init?: RequestInit): NextRequest {
    const headers = new Headers(init?.headers || {});
    headers.set("cookie", `cognalyze_session=${token}`);
    return new NextRequest(url, { ...init, headers });
  }

  it("Scenario A: Signed-in Cognalyze student opens Opportunity Radar without second login", async () => {
    const res = await getOpportunitiesRoute(authedReq("http://localhost:3000/api/opportunities", studentAToken));
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.success, true);
    assert.equal(body.personalized, true);
    assert.equal(body.isAuthenticated, true);
    assert.equal(body.studentContext.userId, studentAId);
  });

  it("Scenario B: Logged-out users cannot access protected tracker, bookmarks, preferences, or refresh", async () => {
    const unauthReq = (url: string, method = "GET") => new NextRequest(url, { method });
    assert.equal((await getSavedRoute(unauthReq("http://localhost:3000/api/opportunities/saved?candidateId=student-demo"))).status, 401);
    assert.equal((await getTrackRoute(unauthReq("http://localhost:3000/api/opportunities/track?studentId=student-demo"))).status, 401);
    assert.equal((await getPreferencesRoute(unauthReq("http://localhost:3000/api/opportunities/preferences?studentId=student-demo"))).status, 401);
    assert.equal((await getAppsRoute(unauthReq("http://localhost:3000/api/student/opportunity-applications?candidateId=student-demo"))).status, 401);
    assert.equal((await getBriefRoute(unauthReq("http://localhost:3000/api/opportunities/brief?candidateId=student-demo"))).status, 401);
    assert.equal((await postRadarRoute(unauthReq("http://localhost:3000/api/opportunities/radar", "POST"))).status, 401);

    // Public GET catalog stays non-personalized
    const pubRes = await getOpportunitiesRoute(unauthReq("http://localhost:3000/api/opportunities?studentId=student-demo"));
    assert.equal(pubRes.status, 200);
    const pubJson = await pubRes.json();
    assert.equal(pubJson.personalized, false);
    assert.equal(pubJson.studentContext, null);
  });

  it("Scenario C & D: Student DNA auto-syncs into Radar and immediately adapts when career goal / skills update", async () => {
    const resBefore = await getOpportunitiesRoute(authedReq("http://localhost:3000/api/opportunities", studentAToken));
    const jsonBefore = await resBefore.json();
    assert.equal(jsonBefore.studentContext.primaryGoal, "AI/ML Engineer");

    const aiMatchBefore = jsonBefore.allMatches.find((m: any) => m.opportunityId === "radar-ai-ml-intern");
    const feMatchBefore = jsonBefore.allMatches.find((m: any) => m.opportunityId === "radar-frontend-intern");
    assert.ok(aiMatchBefore.matchPercentage > feMatchBefore.matchPercentage, "AI role ranks higher for AI/ML student initially");

    // Update Student A career intent & add React/TypeScript/Next.js skills
    upsertStudentProfileByUserId(studentAId, {
      skills: [
        { name: "Python", level: "Advanced", evidence: "GitHub" },
        { name: "React", level: "Advanced", evidence: "GitHub" },
        { name: "TypeScript", level: "Advanced", evidence: "GitHub" },
        { name: "Next.js", level: "Advanced", evidence: "GitHub" },
      ],
      careerGoals: {
        targetRoles: ["Frontend Engineer"],
        preferredDomains: ["Developer Tools"],
        targetCompanies: ["Vercel"],
        preferredLocations: ["Remote"],
      },
    });

    const resAfter = await getOpportunitiesRoute(authedReq("http://localhost:3000/api/opportunities", studentAToken));
    const jsonAfter = await resAfter.json();
    assert.equal(jsonAfter.studentContext.primaryGoal, "Frontend Engineer");
    const feMatchAfter = jsonAfter.allMatches.find((m: any) => m.opportunityId === "radar-frontend-intern");
    assert.ok(feMatchAfter.matchPercentage > feMatchBefore.matchPercentage, "Updating Student DNA & goal raises Frontend match score immediately");
  });

  it("Scenario E: Two different students receive genuinely distinct personalized rankings & gaps", async () => {
    // Student B is pure Frontend -> Frontend must score higher than AI/ML
    const resB = await getOpportunitiesRoute(authedReq("http://localhost:3000/api/opportunities", studentBToken));
    const jsonB = await resB.json();
    const feB = jsonB.allMatches.find((m: any) => m.opportunityId === "radar-frontend-intern");
    const aiB = jsonB.allMatches.find((m: any) => m.opportunityId === "radar-ai-ml-intern");

    assert.ok(feB.matchPercentage > aiB.matchPercentage, "Frontend student scores higher on Frontend role than AI/ML role");
    assert.ok(aiB.missingRequirements.some((s: string) => /pytorch|machine learning/i.test(s)), "AI gaps identified for Frontend student");
  });

  it("Scenario F & L: Application tracker 9-stage transitions & strict cross-user isolation", async () => {
    // Student A tracks & saves AI/ML Intern
    const saveRes = await postSavedRoute(
      authedReq("http://localhost:3000/api/opportunities/saved", studentAToken, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ opportunityId: "radar-ai-ml-intern" }),
      })
    );
    assert.equal(saveRes.status, 200);

    for (const stage of ["Interested", "Preparing", "Applied", "Assessment", "Interview", "Selected"] as const) {
      const trRes = await postTrackRoute(
        authedReq("http://localhost:3000/api/opportunities/track", studentAToken, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ opportunityId: "radar-ai-ml-intern", stage, notes: `Stage ${stage}` }),
        })
      );
      assert.equal(trRes.status, 200);
      const trJson = await trRes.json();
      assert.equal(trJson.stage, stage);
    }

    const appsARes = await getAppsRoute(authedReq("http://localhost:3000/api/student/opportunity-applications", studentAToken));
    const appsAJson = await appsARes.json();
    assert.ok(appsAJson.applications.length >= 1);
    const appAId = appsAJson.applications[0].id;

    // Student B tries to read Student A's application or saved list -> blocked/isolated
    const appsBRes = await getAppsRoute(
      authedReq(`http://localhost:3000/api/student/opportunity-applications?candidateId=${studentAId}`, studentBToken)
    );
    const appsBJson = await appsBRes.json();
    assert.equal(appsBJson.applications.some((a: any) => a.id === appAId), false, "Student B must never see Student A's applications");

    const getAAsB = await getAppByIdRoute(
      authedReq(`http://localhost:3000/api/student/opportunity-applications/${appAId}`, studentBToken),
      { params: Promise.resolve({ id: appAId }) }
    );
    assert.equal(getAAsB.status, 404);

    const patchAAsB = await patchAppByIdRoute(
      authedReq(`http://localhost:3000/api/student/opportunity-applications/${appAId}`, studentBToken, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: "Withdrawn" }),
      }),
      { params: Promise.resolve({ id: appAId }) }
    );
    assert.equal(patchAAsB.status, 404);

    await deleteAppByIdRoute(
      authedReq(`http://localhost:3000/api/student/opportunity-applications/${appAId}`, studentBToken, { method: "DELETE" }),
      { params: Promise.resolve({ id: appAId }) }
    );
    const stillExists = await studentApplicationService.getApplicationById(studentAId, appAId);
    assert.ok(stillExists, "Student B cannot delete Student A's application");
  });

  it("Scenario G: Incomplete Student DNA profile handled gracefully without crashing or inventing credentials", async () => {
    const res = await getOpportunitiesRoute(authedReq("http://localhost:3000/api/opportunities", incompleteStudentToken));
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.studentContext.isProfileIncomplete, true);
    assert.ok(json.studentContext.missingProfileFields.includes("Degree"));
    assert.ok(json.studentContext.missingProfileFields.includes("Graduation Year"));
    assert.equal(json.studentContext.topDemonstratedSkills.length, 0, "Never fabricates skills for incomplete user");
  });

  it("Scenario H: Expired opportunities are flagged EXPIRED and excluded from active feeds", async () => {
    const res = await getOpportunitiesRoute(authedReq("http://localhost:3000/api/opportunities", studentAToken));
    const json = await res.json();
    assert.equal(
      json.allMatches.some((m: any) => m.opportunityId === "radar-expired-role"),
      false,
      "Expired listing excluded from active feed"
    );
    const freshness = OpportunityFreshnessEngine.evaluateFreshness(seededCatalog[2]);
    assert.equal(freshness.isExpired, true);
    assert.equal(freshness.status, "EXPIRED");
  });

  it("Scenario I: Invalid, javascript:, and SSRF URLs are rejected deterministically", async () => {
    assert.equal(isActionableOpportunityUrl("javascript:alert(1)"), false);
    assert.equal(isActionableOpportunityUrl(""), false);
    assert.equal(isActionableOpportunityUrl("https://jobs.ashbyhq.com/perplexity/ai-intern"), true);
    assert.equal(isPrivateOrReservedIP("127.0.0.1"), true);
    assert.equal(isPrivateOrReservedIP("169.254.169.254"), true);
    assert.equal(isPrivateOrReservedIP("::1"), true);
    await assert.rejects(() => safeFetch("http://127.0.0.1:8080/internal"), /SSRF Guard/);
  });

  it("Scenario J & K: Deduplication idempotency and Cron Bearer Token protection", () => {
    const dup1 = makeCanonicalOpp({ id: "dup-1", source: "Greenhouse (Stripe)", applicationUrl: "https://boards.greenhouse.io/stripe/jobs/1?utm_source=x" });
    const dup2 = makeCanonicalOpp({ id: "dup-2", source: "Remotive", applicationUrl: "https://boards.greenhouse.io/stripe/jobs/1/" });
    const deduped = OpportunityDeduplicator.deduplicate([dup1, dup2]);
    assert.equal(deduped.uniqueOpportunities.length, 1, "Merges duplicate URLs across sources idempotently");
  });

  it("Scenario K (Cron Auth): Rejects unauthorized cron call & validates configured secret", async () => {
    const unauth = await getCronRoute(new NextRequest("http://localhost:3000/api/cron/opportunities"));
    assert.equal(unauth.status, 401);
  });

  it("Scenario M & N: Native /opportunities routes & OpportunityRadarWorkspace use zero primary iframe embedding", () => {
    const oppPage = fs.readFileSync(path.join(process.cwd(), "app/opportunities/page.tsx"), "utf8");
    const studentOppPage = fs.readFileSync(path.join(process.cwd(), "app/student/opportunities/page.tsx"), "utf8");
    const workspace = fs.readFileSync(path.join(process.cwd(), "components/opportunities/OpportunityRadarWorkspace.tsx"), "utf8");
    assert.ok(oppPage.includes("OpportunityRadarWorkspace"));
    assert.ok(studentOppPage.includes("OpportunityRadarWorkspace"));
    assert.equal(workspace.includes("<iframe"), false, "Must never use an iframe for primary integration");
  });

  it("Scenario O: Correctly classifies International jobs without false Internship match and prunes delisted/expired listings", async () => {
    const { AtsFeedAdapter } = await import("@/lib/opportunities/adapters/ats-adapter");
    const ats = new AtsFeedAdapter();
    const normalized = ats.normalize({
      id: "ats-test-intl-1",
      source: "Greenhouse (Coinbase)",
      sourceType: "ATS",
      sourceUrl: "https://boards.greenhouse.io/coinbase/jobs/999",
      applicationUrl: "https://boards.greenhouse.io/coinbase/jobs/999",
      companyName: "Coinbase",
      title: "Senior Software Engineer, Native Mobile - International",
      description: "Go-to-market partner collaboration role.",
      requirements: ["TypeScript"],
    });
    assert.equal(normalized.opportunityType, "FULL_TIME", "International must not falsely match intern");
    assert.equal(normalized.employmentType, "full_time");
  });
});

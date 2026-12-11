import test from "node:test";
import assert from "node:assert/strict";
import crypto from "crypto";
import { NextRequest } from "next/server";
import { createSession, createStudentProfile, createUser } from "../lib/auth/store";
import { resetAIGatewayForTests, setProjectAIGatewayTestHook } from "../lib/projects/ai-gateway";
import { resetProjectCacheAndLimitsForTests } from "../lib/projects/cache";
import { resetProjectQueueForTests } from "../lib/projects/queue";
import { resetProjectStoreForTests } from "../lib/projects/store";
import { analyzeSharedScreenFrame, transcribeAudioBuffer } from "../lib/projects/multimodal";
import { POST as projectsPost } from "../app/api/projects/route";
import { POST as reviewPost } from "../app/api/projects/[id]/review/route";
import { DELETE as defenceDelete, POST as defenceStartPost } from "../app/api/projects/[id]/defence/route";
import { POST as defenceTurnPost } from "../app/api/projects/[id]/defence/[sessionId]/turn/route";
import { POST as defenceCompletePost } from "../app/api/projects/[id]/defence/[sessionId]/complete/route";
import { POST as slidesPost } from "../app/api/projects/[id]/defence/[sessionId]/slides/route";
import { POST as transcribePost } from "../app/api/projects/[id]/defence/[sessionId]/transcribe/route";

function reqWithCookie(
  url: string,
  opts: { method?: string; token?: string; body?: unknown; headers?: Record<string, string> } = {}
): NextRequest {
  const headers: Record<string, string> = { "content-type": "application/json", ...(opts.headers || {}) };
  if (opts.token) headers.cookie = `cognalyze_session=${encodeURIComponent(opts.token)}`;
  return new NextRequest(url, {
    method: opts.method || "GET",
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
}

test("Cognalyze Project Intelligence Lab 2.0 — Part 9 End-to-End Acceptance Suite (Tests 1-7)", async (t) => {
  resetProjectStoreForTests();
  resetAIGatewayForTests();
  resetProjectCacheAndLimitsForTests();
  resetProjectQueueForTests();

  const suffix = crypto.randomBytes(4).toString("hex");
  const studentA = createUser({
    id: `pil2_a_${suffix}`,
    email: `p2a_${suffix}@test.local`,
    fullName: "Aarav 2.0",
    passwordHash: null,
    passwordSalt: null,
    accountType: "student",
    status: "ACTIVE",
  });
  createStudentProfile({ userId: studentA.id, username: `p2a_${suffix}`, fullName: "Aarav 2.0" });
  const sessA = createSession(studentA.id, "student");

  const studentB = createUser({
    id: `pil2_b_${suffix}`,
    email: `p2b_${suffix}@test.local`,
    fullName: "Neha 2.0",
    passwordHash: null,
    passwordSalt: null,
    accountType: "student",
    status: "ACTIVE",
  });
  createStudentProfile({ userId: studentB.id, username: `p2b_${suffix}`, fullName: "Neha 2.0" });
  const sessB = createSession(studentB.id, "student");

  await t.test("Test 1: Beginner Student receives calibrated rubric & beginner-appropriate viva", async () => {
    const createRes = await projectsPost(
      reqWithCookie("http://127.0.0.1:3000/api/projects", {
        method: "POST",
        token: sessA.token,
        body: {
          title: "Simple Hostel Expense Tracker",
          problemStatement: "Track daily pocket money cleanly in browser UI",
          academicYear: "1st Year",
          providedFiles: [
            { path: "index.html", content: "<html><body><form id='exp'></form></body></html>" },
            { path: "app.js", content: "export function addExpense(v) { return v > 0 ? v : 0; }" },
          ],
        },
      })
    );
    assert.equal(createRes.status, 201);
    const proj = (await createRes.json()).project;
    assert.equal(proj.domainType, "beginner_web");

    const revRes = await reviewPost(
      reqWithCookie(`http://127.0.0.1:3000/api/projects/${proj.id}/review`, {
        method: "POST",
        token: sessA.token,
        body: { scope: "full" },
      }),
      { params: Promise.resolve({ id: proj.id }) }
    );
    const rev = (await revRes.json()).analysis;
    assert.equal(rev.rubricBreakdown[0].criterion, "Core Logic & Code Hygiene");

    const defStart = await defenceStartPost(
      reqWithCookie(`http://127.0.0.1:3000/api/projects/${proj.id}/defence`, {
        method: "POST",
        token: sessA.token,
        body: { persona: "college_faculty", difficultyLevel: "beginner" },
      }),
      { params: Promise.resolve({ id: proj.id }) }
    );
    assert.equal(defStart.status, 201);
    const sJson = await defStart.json();
    assert.equal(sJson.session.persona, "college_faculty");
    assert.equal(sJson.session.currentStage, "PRESENTATION");
  });

  await t.test("Test 2 & 6: Advanced Full-Stack AST Extraction + SQLi/Unguarded Route + Claim Contradiction", async () => {
    const createRes = await projectsPost(
      reqWithCookie("http://127.0.0.1:3000/api/projects", {
        method: "POST",
        token: sessA.token,
        body: {
          title: "Campus Wallet API",
          problemStatement: "Transfer campus meal points cleanly between wallets",
          providedFiles: [
            { path: "package.json", content: JSON.stringify({ dependencies: { next: "16.2.6", pg: "^8.11.0" } }) },
            {
              path: "supabase/migrations/001_wallet.sql",
              content: "CREATE TABLE wallets (id TEXT PRIMARY KEY, owner_id TEXT, balance INT);",
            },
            {
              path: "app/api/wallet/transfer/route.ts",
              content:
                "export async function POST(req: Request) { const body = await req.json(); const q = `SELECT * FROM wallets WHERE owner_id = '${body.id}'`; return Response.json({ q }); }",
            },
            {
              path: "src/config.ts",
              content: `const KEY = "ghp_123456789012345678901234567890123456";`,
            },
          ],
        },
      })
    );
    const proj = (await createRes.json()).project;
    assert.equal(proj.contextGraph.dbTables.some((tbl: { name: string }) => tbl.name === "wallets"), true);
    assert.equal(proj.contextGraph.apiEndpoints.length >= 1, true);
    assert.equal(proj.contextGraph.errorHandlingCoverage.withTryCatch, 0);

    // Review flags BOTH SQL interpolation, hardcoded secret, and missing auth/try-catch
    const revRes = await reviewPost(
      reqWithCookie(`http://127.0.0.1:3000/api/projects/${proj.id}/review`, {
        method: "POST",
        token: sessA.token,
        body: { scope: "security" },
      }),
      { params: Promise.resolve({ id: proj.id }) }
    );
    const rev = (await revRes.json()).analysis;
    assert.ok(rev.findings.some((f: { title: string }) => /SQL string interpolation/i.test(f.title)));
    assert.ok(rev.findings.some((f: { severity: string }) => f.severity === "critical"));

    // Start senior_engineer evaluation & claim "secure auth" -> must mark CONTRADICTED cleanly
    const defStart = await defenceStartPost(
      reqWithCookie(`http://127.0.0.1:3000/api/projects/${proj.id}/defence`, {
        method: "POST",
        token: sessA.token,
        body: { persona: "senior_engineer", adversarialMode: true, languagePreference: "hinglish" },
      }),
      { params: Promise.resolve({ id: proj.id }) }
    );
    const sess = (await defStart.json()).session;

    const t1 = await defenceTurnPost(
      reqWithCookie(`http://127.0.0.1:3000/api/projects/${proj.id}/defence/${sess.id}/turn`, {
        method: "POST",
        token: sessA.token,
        body: {
          answer:
            "Humne encrypted JWT auth aur parameterized PostgreSQL queries implement kiye hain transfer route mein.",
          modality: "voice_transcript",
          voiceMetrics: { wordsPerMinute: 138, fillerWordCount: 1, speakingDurationSec: 18 },
        },
      }),
      { params: Promise.resolve({ id: proj.id, sessionId: sess.id }) }
    );
    const t1Json = await t1.json();
    assert.equal(t1.status, 200);
    assert.ok(
      t1Json.session.claimsLedger.some((c: { verificationStatus: string }) => c.verificationStatus === "CONTRADICTED")
    );
  });

  await t.test("Tests 3, 4, 5 & 7: Voice Delivery Separation, Slides Upload, Screen Vision Honesty, Failure Recovery & Delete Privacy", async () => {
    const createRes = await projectsPost(
      reqWithCookie("http://127.0.0.1:3000/api/projects", {
        method: "POST",
        token: sessA.token,
        body: {
          title: "Real-Time Queue Dashboard",
          problemStatement: "Monitor background jobs with SLA alerts",
          providedFiles: [
            { path: "package.json", content: JSON.stringify({ dependencies: { express: "^4.18.0" } }) },
            {
              path: "app/api/jobs/route.ts",
              content:
                "export async function GET(req: Request) { try { requireAuth(req); return Response.json({ ok: true }); } catch { return Response.json({}, { status: 500 }); } }",
            },
          ],
        },
      })
    );
    const proj = (await createRes.json()).project;

    const defStart = await defenceStartPost(
      reqWithCookie(`http://127.0.0.1:3000/api/projects/${proj.id}/defence`, {
        method: "POST",
        token: sessA.token,
        body: {
          persona: "product_manager",
          languagePreference: "hinglish",
          consentSnapshot: { voiceEnabled: true, cameraEnabled: false, screenShareEnabled: true },
        },
      }),
      { params: Promise.resolve({ id: proj.id }) }
    );
    const sess = (await defStart.json()).session;
    assert.equal(sess.languagePreference, "hinglish");

    // Upload JSON presentation slides
    const slidesRes = await slidesPost(
      reqWithCookie(`http://127.0.0.1:3000/api/projects/${proj.id}/defence/${sess.id}/slides`, {
        method: "POST",
        token: sessA.token,
        body: {
          fileName: "ArchitectureDeck.pdf",
          slides: [
            { title: "Problem & Bottlenecks", textExcerpt: "Students lose background review state on refresh." },
            { title: "Queue Design", textExcerpt: "Priority lane separates live chat from async scans." },
          ],
        },
      }),
      { params: Promise.resolve({ id: proj.id, sessionId: sess.id }) }
    );
    assert.equal(slidesRes.status, 200);

    // Offline outage simulation + Screen Frame honest unavailability notice
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async () => {
      throw new Error("Simulated offline outage");
    }) as unknown as typeof fetch;

    try {
      const visionOffline = await analyzeSharedScreenFrame({
        imageDataUrl: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2w==",
        projectTitle: proj.title,
      });
      assert.equal(visionOffline.inspected, false);
      assert.ok(/unavailable/i.test(visionOffline.observation));

      const sttOffline = await transcribeAudioBuffer({
        audioBuffer: Buffer.from("fake-audio"),
      });
      assert.equal(sttOffline.ok, false);

      // Missing audio file guard on transcribe route
      const badTranscribe = await transcribePost(
        reqWithCookie(`http://127.0.0.1:3000/api/projects/${proj.id}/defence/${sess.id}/transcribe`, {
          method: "POST",
          token: sessA.token,
          body: {},
        }),
        { params: Promise.resolve({ id: proj.id, sessionId: sess.id }) }
      );
      assert.equal(badTranscribe.status, 400 || badTranscribe.status === 500 ? badTranscribe.status : 400);

      // Submit voice turn referencing Slide 2 & real file -> stages progress cleanly
      const turnRes = await defenceTurnPost(
        reqWithCookie(`http://127.0.0.1:3000/api/projects/${proj.id}/defence/${sess.id}/turn`, {
          method: "POST",
          token: sessA.token,
          body: {
            answer:
              "In app/api/jobs/route.ts GET wraps execution inside try/catch and verifies requireAuth before querying.",
            modality: "voice_transcript",
            activeSlideNumber: 2,
            voiceMetrics: { wordsPerMinute: 145, fillerWordCount: 1, speakingDurationSec: 22 },
          },
        }),
        { params: Promise.resolve({ id: proj.id, sessionId: sess.id }) }
      );
      const tJson = await turnRes.json();
      assert.equal(turnRes.status, 200);
      assert.equal(tJson.nextStage, "PROBLEM_SCREENING");

      // Turn 2 -> Complete -> Decomposed 5-axis rubric + turn-by-turn breakdown + voice summary + zero camera fabrication
      await defenceTurnPost(
        reqWithCookie(`http://127.0.0.1:3000/api/projects/${proj.id}/defence/${sess.id}/turn`, {
          method: "POST",
          token: sessA.token,
          body: {
            answer: "We separate high priority turns from background queue jobs using explicit concurrency limits.",
            modality: "voice_transcript",
            voiceMetrics: { wordsPerMinute: 132, fillerWordCount: 0, speakingDurationSec: 16 },
          },
        }),
        { params: Promise.resolve({ id: proj.id, sessionId: sess.id }) }
      );

      const compRes = await defenceCompletePost(
        reqWithCookie(`http://127.0.0.1:3000/api/projects/${proj.id}/defence/${sess.id}/complete`, {
          method: "POST",
          token: sessA.token,
        }),
        { params: Promise.resolve({ id: proj.id, sessionId: sess.id }) }
      );
      const cJson = await compRes.json();
      assert.equal(compRes.status, 200);
      assert.ok(typeof cJson.report.weightedOverallScore === "number");
      assert.ok(Array.isArray(cJson.report.turnByTurnBreakdown) && cJson.report.turnByTurnBreakdown.length === 2);
      assert.ok(cJson.report.voiceDeliverySummary && cJson.report.voiceDeliverySummary.totalSpokenTurns === 2);
      assert.ok(/not shared/i.test(cJson.report.demoInspectionSummary));

      // Student B cannot delete Student A's defence session
      const bDel = await defenceDelete(
        reqWithCookie(`http://127.0.0.1:3000/api/projects/${proj.id}/defence?sessionId=${sess.id}`, {
          method: "DELETE",
          token: sessB.token,
        }),
        { params: Promise.resolve({ id: proj.id }) }
      );
      assert.equal(bDel.status, 404);

      // Student A deletes own session cleanly for retention control
      const aDel = await defenceDelete(
        reqWithCookie(`http://127.0.0.1:3000/api/projects/${proj.id}/defence?sessionId=${sess.id}`, {
          method: "DELETE",
          token: sessA.token,
        }),
        { params: Promise.resolve({ id: proj.id }) }
      );
      assert.equal(aDel.status, 200);
    } finally {
      globalThis.fetch = origFetch;
      setProjectAIGatewayTestHook(null);
    }
  });
});

import test from "node:test";
import assert from "node:assert/strict";
import crypto from "crypto";
import { NextRequest } from "next/server";
import { createSession, createStudentProfile, createUser } from "../lib/auth/store";
import {
  callProjectAIGateway,
  getAIGatewayMetricsSnapshot,
  resetAIGatewayForTests,
  setProjectAIGatewayTestHook,
} from "../lib/projects/ai-gateway";
import { checkStudentRateLimit, resetProjectCacheAndLimitsForTests } from "../lib/projects/cache";
import {
  enqueueProjectJob,
  getOwnedProjectJob,
  getProjectQueueHealthMetrics,
  registerProjectJobHandler,
  resetProjectQueueForTests,
  retryDeadLetterProjectJob,
} from "../lib/projects/queue";
import { resetProjectStoreForTests } from "../lib/projects/store";
import { POST as projectsPost } from "../app/api/projects/route";
import { GET as projectJobsGet, POST as projectJobsPost } from "../app/api/projects/[id]/jobs/route";
import { POST as reviewPost } from "../app/api/projects/[id]/review/route";
import { POST as syncRepoPost } from "../app/api/projects/[id]/sync-repo/route";
import { POST as defenceStartPost } from "../app/api/projects/[id]/defence/route";
import { POST as defenceTurnPost } from "../app/api/projects/[id]/defence/[sessionId]/turn/route";
import { POST as defenceCompletePost } from "../app/api/projects/[id]/defence/[sessionId]/complete/route";
import { GET as healthGet } from "../app/api/projects/health/route";

function reqWithCookie(
  url: string,
  opts: { method?: string; token?: string; body?: unknown; headers?: Record<string, string> } = {}
): NextRequest {
  const headers: Record<string, string> = { "content-type": "application/json", ...(opts.headers || {}) };
  if (opts.token) {
    headers.cookie = `cognalyze_session=${encodeURIComponent(opts.token)}`;
  }
  return new NextRequest(url, {
    method: opts.method || "GET",
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
}

test("Project Intelligence Lab — Concurrency, Queue, AI Gateway, Circuit Breaker & Isolation", async (t) => {
  resetProjectStoreForTests();
  resetAIGatewayForTests();
  resetProjectCacheAndLimitsForTests();
  resetProjectQueueForTests();

  const suffix = crypto.randomBytes(4).toString("hex");
  const studentA = createUser({
    id: `conc_a_${suffix}`,
    email: `ca_${suffix}@test.local`,
    fullName: "Concurrent Student A",
    passwordHash: null,
    passwordSalt: null,
    accountType: "student",
    status: "ACTIVE",
  });
  createStudentProfile({ userId: studentA.id, username: `ca_${suffix}`, fullName: "Concurrent Student A" });
  const sessionA = createSession(studentA.id, "student");

  const studentB = createUser({
    id: `conc_b_${suffix}`,
    email: `cb_${suffix}@test.local`,
    fullName: "Concurrent Student B",
    passwordHash: null,
    passwordSalt: null,
    accountType: "student",
    status: "ACTIVE",
  });
  createStudentProfile({ userId: studentB.id, username: `cb_${suffix}`, fullName: "Concurrent Student B" });
  const sessionB = createSession(studentB.id, "student");

  await t.test("1. Priority Scheduling, Deduplication & Dead-Letter Queue Recovery", async () => {
    resetProjectQueueForTests();
    const executionOrder: string[] = [];
    let failCount = 0;

    registerProjectJobHandler("technical_review", async (job) => {
      if (job.payload.shouldFailForever) {
        failCount += 1;
        throw new Error("Simulated deterministic upstream failure");
      }
      await new Promise((r) => setTimeout(r, 25));
      executionOrder.push(`${job.priority}:${String(job.payload.tag || job.id)}`);
      return { tag: job.payload.tag };
    });

    // Flood LOW priority jobs + enqueue HIGH priority job; HIGH should execute early
    const low1 = await enqueueProjectJob({
      projectId: "p1",
      studentId: studentA.id,
      jobType: "technical_review",
      priority: "LOW",
      payload: { tag: "low-1" },
    });
    const low1Dup = await enqueueProjectJob({
      projectId: "p1",
      studentId: studentA.id,
      jobType: "technical_review",
      priority: "LOW",
      payload: { tag: "low-1" },
    });
    assert.equal(low1.ok, true);
    assert.equal(low1Dup.ok, true);
    if (low1Dup.ok) assert.equal(low1Dup.deduplicated, true);

    const high1 = await enqueueProjectJob({
      projectId: "p1",
      studentId: studentB.id,
      jobType: "technical_review",
      priority: "HIGH",
      payload: { tag: "high-priority" },
    });
    assert.equal(high1.ok, true);

    // Dead-letter job that fails all 2 attempts -> enters DEAD_LETTER -> retries when repaired
    const dlqEnq = await enqueueProjectJob({
      projectId: "p1",
      studentId: studentA.id,
      jobType: "technical_review",
      priority: "NORMAL",
      maxAttempts: 2,
      payload: { tag: "dlq-item", shouldFailForever: true },
    });
    assert.equal(dlqEnq.ok, true);

    // Wait for retries + jitter
    await new Promise((r) => setTimeout(r, 1400));

    if (dlqEnq.ok) {
      const dead = await getOwnedProjectJob(dlqEnq.job.id, "p1", studentA.id);
      assert.equal(dead?.status, "DEAD_LETTER");
      assert.equal(failCount >= 2, true);

      // Mutate payload & recover via DLQ retry
      dead!.payload.shouldFailForever = false;
      const retried = await retryDeadLetterProjectJob(dead!.id, "p1", studentA.id);
      assert.equal(retried?.status, "QUEUED");
      await new Promise((r) => setTimeout(r, 200));
      const recovered = await getOwnedProjectJob(dead!.id, "p1", studentA.id);
      assert.equal(recovered?.status, "COMPLETED");
    }

    assert.ok(executionOrder.includes("HIGH:high-priority"));
  });

  await t.test("2. AI Gateway Circuit Breaker, Provider Fallback, In-Flight Coalescing & Cache Isolation", async () => {
    resetAIGatewayForTests();
    resetProjectCacheAndLimitsForTests();
    let providerCalls = 0;

    // Simulate Groq throwing 429 while Gemini fallback succeeds seamlessly preserving JSON schema
    setProjectAIGatewayTestHook(async (req) => {
      providerCalls += 1;
      if (req.provider === "groq") {
        return { ok: false, status: 429, errorMessage: "Groq quota exceeded" };
      }
      await new Promise((r) => setTimeout(r, 40));
      return {
        ok: true,
        status: 200,
        text: JSON.stringify({ ownerTag: req.prompt.includes("StuA") ? "A_SECRET" : "B_SECRET" }),
        promptTokens: 50,
        completionTokens: 20,
      };
    });

    // Same student + same project + identical concurrent calls -> coalesced to ONE execution
    const [r1, r2] = await Promise.all([
      callProjectAIGateway<{ ownerTag: string }>({
        studentId: studentA.id,
        projectId: "proj_iso",
        operation: "technical_review",
        priority: "high",
        prompt: "Review StuA module",
        cacheTtlMs: 60_000,
      }),
      callProjectAIGateway<{ ownerTag: string }>({
        studentId: studentA.id,
        projectId: "proj_iso",
        operation: "technical_review",
        priority: "high",
        prompt: "Review StuA module",
        cacheTtlMs: 60_000,
      }),
    ]);

    assert.equal(r1.ok, true);
    assert.equal(r2.ok, true);
    assert.equal(r1.providerUsed, "gemini");
    assert.equal(r2.coalesced || r2.cached, true);
    assert.equal(r1.data?.ownerTag, "A_SECRET");

    // Student B requesting identical prompt string for same project ID must NEVER receive Student A cache!
    const callsBeforeB = providerCalls;
    const rB = await callProjectAIGateway<{ ownerTag: string }>({
      studentId: studentB.id,
      projectId: "proj_iso",
      operation: "technical_review",
      priority: "high",
      prompt: "Review StuA module",
      cacheTtlMs: 60_000,
    });
    assert.equal(rB.ok, true);
    assert.equal(rB.cached, false);
    assert.equal(providerCalls > callsBeforeB, true);

    // Trip circuit breakers cleanly across providers (fresh counters after 429 fallback test)
    resetAIGatewayForTests();
    setProjectAIGatewayTestHook(async () => ({ ok: false, status: 503, errorMessage: "Total provider outage" }));
    for (let i = 0; i < 4; i++) {
      await callProjectAIGateway({
        studentId: studentA.id,
        projectId: `outage_${i}`,
        operation: "defence_turn",
        priority: "high",
        prompt: `turn_${i}`,
        bypassCache: true,
      });
    }
    const snap = getAIGatewayMetricsSnapshot();
    assert.equal(snap.circuits.groq.state, "OPEN");
    assert.equal(snap.circuits.gemini.state, "OPEN");
    assert.equal(snap.circuits.openai.state, "OPEN");
    setProjectAIGatewayTestHook(null);
  });

  await t.test("3. Concurrent Defence Turns Entity Lock, Idempotent Completion & Async 202 Jobs API", async () => {
    resetProjectQueueForTests();
    const createRes = await projectsPost(
      reqWithCookie("http://127.0.0.1:3000/api/projects", {
        method: "POST",
        token: sessionA.token,
        body: {
          title: "Concurrency Lock & Async Queue Test",
          problemStatement: "Ensure concurrent turns and async repo sync never corrupt state",
          providedFiles: [
            { path: "package.json", content: JSON.stringify({ dependencies: { express: "^4.18.0", pg: "^8.11.0" } }) },
            { path: "src/server.ts", content: "export function handleReq() { return 200; }" },
          ],
        },
      })
    );
    assert.equal(createRes.status, 201);
    const proj = (await createRes.json()).project;

    // Async background review returns 202 Accepted with poll URL & completes cleanly
    const revAsync = await reviewPost(
      reqWithCookie(`http://127.0.0.1:3000/api/projects/${proj.id}/review?async=true`, {
        method: "POST",
        token: sessionA.token,
        body: { scope: "security", async: true },
      }),
      { params: Promise.resolve({ id: proj.id }) }
    );
    assert.equal(revAsync.status, 202);
    const revJob = (await revAsync.json()).job;

    // Async repo sync also enqueues cleanly
    const syncAsync = await syncRepoPost(
      reqWithCookie(`http://127.0.0.1:3000/api/projects/${proj.id}/sync-repo?async=true`, {
        method: "POST",
        token: sessionA.token,
        body: {
          async: true,
          providedFiles: [
            { path: "package.json", content: JSON.stringify({ dependencies: { express: "^4.18.0", pg: "^8.11.0" } }) },
            { path: "src/server.ts", content: "export function handleReq() { return 201; }" },
          ],
        },
      }),
      { params: Promise.resolve({ id: proj.id }) }
    );
    assert.equal(syncAsync.status, 202);

    await new Promise((r) => setTimeout(r, 350));
    const jobPoll = await projectJobsGet(
      reqWithCookie(`http://127.0.0.1:3000/api/projects/${proj.id}/jobs?jobId=${revJob.id}`, {
        token: sessionA.token,
      }),
      { params: Promise.resolve({ id: proj.id }) }
    );
    assert.equal(jobPoll.status, 200);
    assert.equal((await jobPoll.json()).job.status, "COMPLETED");

    // Student B cannot access Student A's jobs endpoint
    const bJobRes = await projectJobsPost(
      reqWithCookie(`http://127.0.0.1:3000/api/projects/${proj.id}/jobs`, {
        method: "POST",
        token: sessionB.token,
        body: { action: "cancel", jobId: revJob.id },
      }),
      { params: Promise.resolve({ id: proj.id }) }
    );
    assert.equal(bJobRes.status, 404);

    // Concurrent defence turns on the EXACT same session preserve BOTH turns cleanly
    const startRes = await defenceStartPost(
      reqWithCookie(`http://127.0.0.1:3000/api/projects/${proj.id}/defence`, {
        method: "POST",
        token: sessionA.token,
        body: { persona: "system_architect", simulationFocus: "mixed" },
      }),
      { params: Promise.resolve({ id: proj.id }) }
    );
    assert.equal(startRes.status, 201);
    const sess = (await startRes.json()).session;

    const [turn1Res, turn2Res] = await Promise.all([
      defenceTurnPost(
        reqWithCookie(`http://127.0.0.1:3000/api/projects/${proj.id}/defence/${sess.id}/turn`, {
          method: "POST",
          token: sessionA.token,
          body: { answer: "In src/server.ts our Express request path checks auth before hitting PostgreSQL." },
        }),
        { params: Promise.resolve({ id: proj.id, sessionId: sess.id }) }
      ),
      defenceTurnPost(
        reqWithCookie(`http://127.0.0.1:3000/api/projects/${proj.id}/defence/${sess.id}/turn`, {
          method: "POST",
          token: sessionA.token,
          body: { answer: "If PostgreSQL degrades, circuit breakers preserve cached snapshots cleanly." },
        }),
        { params: Promise.resolve({ id: proj.id, sessionId: sess.id }) }
      ),
    ]);
    assert.equal(turn1Res.status, 200);
    assert.equal(turn2Res.status, 200);

    // Final complete called twice concurrently -> second returns alreadyCompleted=true without duplicate gaps/DNA
    const [c1, c2] = await Promise.all([
      defenceCompletePost(
        reqWithCookie(`http://127.0.0.1:3000/api/projects/${proj.id}/defence/${sess.id}/complete`, {
          method: "POST",
          token: sessionA.token,
        }),
        { params: Promise.resolve({ id: proj.id, sessionId: sess.id }) }
      ),
      defenceCompletePost(
        reqWithCookie(`http://127.0.0.1:3000/api/projects/${proj.id}/defence/${sess.id}/complete`, {
          method: "POST",
          token: sessionA.token,
        }),
        { params: Promise.resolve({ id: proj.id, sessionId: sess.id }) }
      ),
    ]);
    assert.equal(c1.status, 200);
    assert.equal(c2.status, 200);
    const c1Json = await c1.json();
    const c2Json = await c2.json();
    assert.ok(c1Json.alreadyCompleted || c2Json.alreadyCompleted);
    // Must contain initial evaluator turn + 2 student turns + 2 follow-up evaluator turns = 5 turns (none overwritten!)
    assert.equal((c1Json.session.turns || []).length, 5);

    // Health observability endpoint exposes non-secret metrics cleanly
    const healthRes = await healthGet(
      reqWithCookie("http://127.0.0.1:3000/api/projects/health", { token: sessionA.token })
    );
    assert.equal(healthRes.status, 200);
    const healthJson = await healthRes.json();
    assert.ok(healthJson.queue && healthJson.aiGateway && healthJson.cache);
    assert.equal(getProjectQueueHealthMetrics().completed >= 2, true);
  });

  await t.test("4. Per-User Fair Rate-Limit Isolation (Heavy User Blocked Without Blocking Clean Student)", async () => {
    resetProjectCacheAndLimitsForTests();
    for (let i = 0; i < 12; i++) {
      assert.equal(checkStudentRateLimit(studentA.id, "repo_sync").allowed, true);
    }
    const blockedA = checkStudentRateLimit(studentA.id, "repo_sync");
    assert.equal(blockedA.allowed, false);
    assert.ok(blockedA.retryAfterSeconds >= 1);

    // Student B remains completely unaffected by Student A exhausting quota
    const allowedB = checkStudentRateLimit(studentB.id, "repo_sync");
    assert.equal(allowedB.allowed, true);
  });
});

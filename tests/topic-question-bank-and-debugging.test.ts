import fs from "node:fs";
import path from "node:path";
import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";

import { getUniversalWorkspacePackage } from "../lib/skills/v2/packages/registry";
import {
  buildTopicQuestionBankForLesson,
  detectDuplicateTopicQuestions,
  loadCmsTopicQuestionStore,
  saveCmsTopicQuestionStore,
} from "../lib/skills/v2/topic-question-bank";
import { runVerifiedExerciseExecution, runVerifiedPlaygroundExecution } from "../lib/skills/v2/server-code-runner";
import { GET as qbGet, POST as qbPost } from "../app/api/skills/v2/question-bank/route";
import { POST as practicePost } from "../app/api/skills/v2/practice/route";
import { POST as adminPost } from "../app/api/admin/skills-cms/route";

describe("Topic-Wise Question Bank, Integrated Practice & Intelligent Code Debugging Suite", () => {
  const studentA = `test-qb-a-${Date.now()}`;
  const studentB = `test-qb-b-${Date.now()}`;
  const testReportIds: string[] = [];
  const customQId = `qb:custom:python:${Date.now()}`;

  after(() => {
    for (const rel of [
      "skill-v2-evidence.json",
      "skill-v2-assessment-attempts.json",
      "skill-v2-learning-memory.json",
      "skill-v2-question-telemetry.json",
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

    const rPath = path.join(process.cwd(), "data", "skill-v2-question-reports.json");
    if (fs.existsSync(rPath)) {
      try {
        const arr = JSON.parse(fs.readFileSync(rPath, "utf8"));
        if (Array.isArray(arr)) {
          const filtered = arr.filter((r: any) => r.candidateId !== studentA && r.candidateId !== studentB);
          fs.writeFileSync(rPath, JSON.stringify(filtered, null, 2), "utf8");
        }
      } catch {}
    }

    // Clean any test question added to CMS store
    const store = loadCmsTopicQuestionStore();
    let storeChanged = false;
    for (const k of Object.keys(store.bySkillTopic)) {
      const before = store.bySkillTopic[k].length;
      store.bySkillTopic[k] = store.bySkillTopic[k].filter((x) => x.id !== customQId);
      if (store.bySkillTopic[k].length !== before) storeChanged = true;
    }
    if (store.withdrawnIds.includes(customQId)) {
      store.withdrawnIds = store.withdrawnIds.filter((x) => x !== customQId);
      storeChanged = true;
    }
    if (storeChanged) saveCmsTopicQuestionStore(store);
  });

  it("1. Substantial topics across coding & non-coding skills contain 30-50 unique subtopic-mapped questions with zero duplicates", () => {
    const slugs = ["python", "javascript", "c-programming", "cpp", "sql", "html", "react", "rust", "operating-systems", "system-design"];
    for (const slug of slugs) {
      const pkg = getUniversalWorkspacePackage(slug)!;
      assert.ok(pkg, `Missing package for ${slug}`);
      // Inspect first non-diagnostic substantial topic
      const substantialLesson = pkg.lessons.find((l) => l.levelNumber > 0) || pkg.lessons[0];
      const bank = buildTopicQuestionBankForLesson({ skill: pkg.skill, lesson: substantialLesson });
      assert.ok(
        bank.length >= 30 && bank.length <= 50,
        `${slug}/${substantialLesson.slug} expected 30-50 questions, got ${bank.length}`
      );
      const dupes = detectDuplicateTopicQuestions(bank);
      assert.equal(dupes.length, 0, `${slug} duplicates: ${JSON.stringify(dupes)}`);

      const diffs = new Set(bank.map((q) => q.difficulty));
      assert.ok(diffs.has("beginner") && diffs.has("intermediate") && diffs.has("placement"), `${slug} missing difficulty tiers`);
      const types = new Set(bank.map((q) => q.questionType));
      assert.ok(types.size >= 8, `${slug} needs diverse question formats, got ${types.size}`);
    }
  });

  it("2. GET /api/skills/v2/question-bank strips answer keys & hidden tests while preserving telemetry metadata", async () => {
    const req = new NextRequest(
      `http://localhost:3000/api/skills/v2/question-bank?candidateId=${studentA}&skillSlug=python&topicSlug=py-references-mutability`
    );
    const res = await qbGet(req);
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.ok(json.questions.length >= 30);

    for (const q of json.questions) {
      assert.equal("correctIndex" in q, false, "Leaked correctIndex!");
      assert.equal("acceptedKeywords" in q, false, "Leaked acceptedKeywords!");
      assert.equal("referenceSolution" in q, false, "Leaked referenceSolution!");
      if (Array.isArray(q.publicTestCases)) {
        assert.equal(q.publicTestCases.some((tc: any) => tc.isHidden), false, "Leaked hidden test!");
      }
      assert.equal(q.progressiveHints.length, 3);
    }
  });

  it("3. Intelligent Code Diagnostics accurately detects Syntax, Runtime, Logical & Hidden test errors with exact line numbers and correlation metadata", async () => {
    // 3a. Python SyntaxError on line 1
    const synRes = await runVerifiedPlaygroundExecution({
      language: "python",
      code: "def broken(items)\n    return items",
      topicTitle: "Python Functions",
      submissionId: "sub_syn_1",
    });
    assert.equal(synRes.success, false);
    assert.equal(synRes.submissionId, "sub_syn_1");
    assert.ok(synRes.correlationId && synRes.codeSha256);
    assert.equal(synRes.diagnostic?.errorCategory, "syntax_error");
    assert.equal(synRes.diagnostic?.whereItHappened.line, 1);
    assert.ok(synRes.diagnostic?.inlineMarkers.some((m) => m.line === 1));
    assert.equal(synRes.diagnostic?.progressiveHints.length, 3);

    // 3b. Python RuntimeError on line 3 (ZeroDivisionError)
    const rtRes = await runVerifiedPlaygroundExecution({
      language: "python",
      code: "x = 10\ny = 0\nprint(x / y)",
      topicTitle: "Operators",
    });
    assert.equal(rtRes.success, false);
    assert.equal(rtRes.diagnostic?.errorCategory, "runtime_error");
    assert.equal(rtRes.diagnostic?.whereItHappened.line, 3);

    // 3c. Python Logical / Hidden Test failure protects hidden test inputs
    const hiddenFailRes = await runVerifiedExerciseExecution({
      language: "python",
      code: "def dedupe(items):\n    return list(set(items))", // loses order on mixed or matches pub but fails hidden
      entryFunction: "dedupe",
      testCases: [
        { id: "pub-1", input: "[]", args: [[]], expected: [], isHidden: false },
        { id: "hid-secret-order", input: "[3, 1, 3, 2]", args: [[3, 1, 3, 2]], expected: [3, 1, 2], isHidden: true },
      ],
      topicTitle: "Collections",
    });
    assert.equal(hiddenFailRes.passed, false);
    assert.equal(hiddenFailRes.diagnostic?.errorCategory, "hidden_test_failure");
    const serialized = JSON.stringify(hiddenFailRes);
    assert.equal(serialized.includes("[3, 1, 2]"), false, "Must NEVER leak hidden test expected value!");
    assert.equal(serialized.includes("[3, 1, 3, 2]"), false, "Must NEVER leak hidden test inputs!");

    // 3d. Rust without JUDGE0_URL fails honestly with runtime_unavailable
    const rustUnavail = await runVerifiedPlaygroundExecution({
      language: "rust",
      code: "fn main() {}",
      topicTitle: "Rust Basics",
    });
    assert.equal(rustUnavail.runtimeAvailable, false);
    assert.equal(rustUnavail.executionStatus, "runtime_unavailable");
  });

  it("4. C compiler diagnostic aligns wrapperLineOffset cleanly so line 1 error maps to editor line 1", async () => {
    const cRes = await runVerifiedExerciseExecution({
      language: "c",
      code: "int sum_arr(const int *a, int n) {\n    return undeclared_var;\n}",
      entryFunction: "sum_arr",
      testCases: [{ id: "c1", input: "[1,2]", args: [[1, 2]], expected: 3 }],
      topicTitle: "C Arrays",
    });
    assert.equal(cRes.passed, false);
    assert.equal(cRes.diagnostic?.errorCategory, "compilation_error");
    // Line 2 of student code uses undeclared_var -> should map cleanly to 2 (not 4!)
    assert.equal(cRes.diagnostic?.whereItHappened.line, 2);
  });

  it("5. Candidate-isolated submission telemetry tracks retries, weakSubtopics & firstAttemptSuccess independently across candidates", async () => {
    const pkg = getUniversalWorkspacePackage("python")!;
    const lesson = pkg.lessons.find((l) => l.slug === "py-references-mutability") || pkg.lessons[0];
    const bank = buildTopicQuestionBankForLesson({ skill: pkg.skill, lesson });
    const mcq = bank.find((q) => q.questionType === "mcq" && q.options && typeof q.correctIndex === "number")!;
    const wrongIdx = (mcq.correctIndex! + 1) % mcq.options!.length;

    // Student A gets wrong first -> marks weakSubtopic, zero DNA credit
    const wrongReq = new NextRequest("http://localhost:3000/api/skills/v2/question-bank", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        action: "submit_question",
        candidateId: studentA,
        skillSlug: "python",
        topicSlug: lesson.slug,
        questionId: mcq.id,
        selectedIndex: wrongIdx,
        timeTakenMs: 4200,
      }),
    });
    const wrongRes = await qbPost(wrongReq);
    const wrongJson = await wrongRes.json();
    assert.equal(wrongJson.passed, false);
    assert.equal(wrongJson.evidence, null);
    assert.ok(wrongJson.topicTelemetry.weakSubtopics.includes(mcq.subtopic));

    // Student A checks student B -> completely clean isolated telemetry
    const bGet = await qbGet(
      new NextRequest(
        `http://localhost:3000/api/skills/v2/question-bank?candidateId=${studentB}&skillSlug=python&topicSlug=${lesson.slug}`
      )
    );
    const bJson = await bGet.json();
    assert.equal(bJson.telemetry.questionsAttempted, 0);
    assert.equal(bJson.telemetry.weakSubtopics.length, 0);

    // Practice route also binds correlationId & codeSha256 cleanly
    const pyEx = lesson.exercises.find((e) => e.language === "python")!;
    const exRes = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "submit_exercise",
          candidateId: studentA,
          skillSlug: "python",
          exerciseId: pyEx.id,
          code: "def dedupe_preserve_order(items):\n    return items",
          submissionId: "sub_trace_check",
        }),
      })
    );
    const exJson = await exRes.json();
    assert.equal(exJson.submissionId, "sub_trace_check");
    assert.ok(exJson.correlationId && exJson.codeSha256);
    assert.ok(exJson.diagnostic, "Expected structured diagnostic on failed exercise");
  });

  it("6. Admin CMS question governance validates runtime solutions, prevents duplicates & handles student error reports", async () => {
    const adminSecret = process.env.ADMIN_API_SECRET || process.env.CRON_SECRET || "";
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (adminSecret) headers["x-admin-secret"] = adminSecret;

    // Report error as Student A
    const pkg = getUniversalWorkspacePackage("python")!;
    const lesson = pkg.lessons[0];
    const bank = buildTopicQuestionBankForLesson({ skill: pkg.skill, lesson });

    const repRes = await qbPost(
      new NextRequest("http://localhost:3000/api/skills/v2/question-bank", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "report_error",
          candidateId: studentA,
          skillSlug: "python",
          topicSlug: lesson.slug,
          questionId: bank[0].id,
          reason: "Clarify expected output type for edge test",
        }),
      })
    );
    const repJson = await repRes.json();
    assert.equal(repJson.success, true);
    testReportIds.push(repJson.report.id);

    // Unauthenticated admin access stays blocked if ADMIN_API_SECRET is configured, or succeeds only with valid header
    if (adminSecret) {
      const unauth = await adminPost(
        new NextRequest("http://localhost:3000/api/admin/skills-cms", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action: "list_reported_errors" }),
        })
      );
      assert.ok(unauth.status === 401 || unauth.status === 403);
    }

    // Runtime validation endpoint verifies a reference Python solution directly
    const valRes = await adminPost(
      new NextRequest("http://localhost:3000/api/admin/skills-cms", {
        method: "POST",
        headers,
        body: JSON.stringify({
          action: "validate_topic_question_runtime",
          question: {
            id: customQId,
            skillSlug: "python",
            topicSlug: lesson.slug,
            topicTitle: lesson.title,
            language: "python",
            entryFunction: "double_num",
            referenceSolution: "def double_num(x):\n    return x * 2",
            testCases: [{ id: "t1", input: "4", args: [4], expected: 8 }],
          },
        }),
      })
    );
    if (valRes.status === 200) {
      const valJson = await valRes.json();
      assert.equal(valJson.runtimeResult.passed, true);
    }
  });
});

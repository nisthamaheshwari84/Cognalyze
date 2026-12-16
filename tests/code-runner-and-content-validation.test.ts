import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";

import { V2_SKILL_PACKAGES } from "../lib/skills/v2/packages/registry";
import { validateSkillPackageQuality } from "../lib/skills/v2/publishing-service";
import { getRuntimeSpecForLanguage } from "../lib/skills/v2/sandbox-executor";
import { purgeV2SkillEvidenceForUser } from "../lib/skills/v2/evidence-ledger";
import { purgeUserStudentDNA } from "../lib/dna/store";
import { POST as practicePost } from "../app/api/skills/v2/practice/route";

const TEST_CID = "test-cr-reliability-user";

async function invokePractice(body: Record<string, unknown>) {
  const req = new NextRequest("http://localhost:3000/api/skills/v2/practice", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ candidateId: TEST_CID, ...body }),
  });
  const res = await practicePost(req);
  return { status: res.status, json: await res.json() };
}

describe("Critical Content Accuracy, Multi-Layer Validation & Code Runner Reliability", () => {
  after(async () => {
    purgeV2SkillEvidenceForUser(TEST_CID);
    await purgeUserStudentDNA(TEST_CID);
  });

  it("1. Multi-layer validator executes worked examples live & passes all 12 authored Skill Packages cleanly", () => {
    for (const [slug, pkg] of Object.entries(V2_SKILL_PACKAGES)) {
      const report = validateSkillPackageQuality(pkg, { verifyRunnableExamples: true });
      assert.equal(
        report.passed,
        true,
        `Multi-layer validation failed for ${slug}: ${JSON.stringify(report.issues)}`
      );
      assert.equal(report.checks?.sourcesValid, true, `sourcesValid failed for ${slug}`);
      assert.equal(report.checks?.executionVerified, true, `executionVerified failed for ${slug}`);
      assert.equal(report.checks?.quizVerified, true, `quizVerified failed for ${slug}`);
      assert.equal(report.checks?.bilingualParity, true, `bilingualParity failed for ${slug}`);
    }
  });

  it("2. Rejects duplicate quiz options, out-of-bounds answer indices, missing explanations, unattributed lessons & example output mismatches", () => {
    const sample = structuredClone(V2_SKILL_PACKAGES.python);
    sample.lessons[0].sourceIds = [];
    sample.lessons[0].en.stepByStepExamples[0].code = "print('actual-output')";
    sample.lessons[0].en.stepByStepExamples[0].expectedOutput = "wrong-expected-output";

    const mcq = sample.lessons[0].exercises.find((e) => e.kind === "assessment_mcq");
    assert.ok(mcq && mcq.options && mcq.options.length >= 3);
    mcq.options[1] = mcq.options[0];
    mcq.correctIndex = 99;
    mcq.explanationHinglish = "";

    const report = validateSkillPackageQuality(sample, { verifyRunnableExamples: true });
    assert.equal(report.passed, false);
    const codes = new Set(report.issues.map((i) => i.code));
    assert.ok(codes.has("LESSON_UNATTRIBUTED"));
    assert.ok(codes.has("EXAMPLE_EXECUTION_MISMATCH"));
    assert.ok(codes.has("MCQ_DUPLICATE_OPTIONS"));
    assert.ok(codes.has("MCQ_INDEX_OUT_OF_BOUNDS"));
    assert.ok(codes.has("MCQ_MISSING_EXPLANATION"));
  });

  it("3. Code runner distinguishes passed vs executed_incorrect, bool-vs-int edge cases, hidden tests, syntax errors, runtime exceptions, timeouts & security bypasses", async () => {
    const pyPkg = V2_SKILL_PACKAGES.python;
    const pyEx = pyPkg.lessons[0].exercises.find((e) => e.kind === "guided_coding");
    assert.ok(pyEx);

    // A. Correct solution -> executed_passed + 100
    const good = await invokePractice({
      action: "submit_exercise",
      skillSlug: "python",
      exerciseId: pyEx.id,
      code: `def ${pyEx.entryFunction}(items):
    seen = set()
    out = []
    for x in items:
        if x not in seen:
            seen.add(x)
            out.append(x)
    return out`,
    });
    assert.equal(good.status, 200);
    assert.equal(good.json.passed, true);
    assert.equal(good.json.score, 100);
    assert.equal(good.json.executionStatus, "executed_passed");
    assert.equal(good.json.runtimeSpec?.language, "python");

    // B. Executes cleanly with zero errors, WRONG output -> executed_incorrect + passed=false
    const wrong = await invokePractice({
      action: "submit_exercise",
      skillSlug: "python",
      exerciseId: pyEx.id,
      code: `def ${pyEx.entryFunction}(items):\n    return []`,
    });
    assert.equal(wrong.json.passed, false);
    assert.equal(wrong.json.executionStatus, "executed_incorrect");
    assert.ok(wrong.json.score < 100);

    // C. Python True == 1 edge case MUST fail when expecting int/list
    const boolTrap = await invokePractice({
      action: "submit_exercise",
      skillSlug: "python",
      exerciseId: pyEx.id,
      code: `def ${pyEx.entryFunction}(items):\n    return True`,
    });
    assert.equal(boolTrap.json.passed, false);
    assert.equal(boolTrap.json.executionStatus, "executed_incorrect");

    // D. Syntax error -> syntax_error
    const synErr = await invokePractice({
      action: "run_playground",
      skillSlug: "python",
      language: "python",
      code: "def broken(:\n    pass",
    });
    assert.equal(synErr.json.success, false);
    assert.equal(synErr.json.executionStatus, "syntax_error");

    // E. Runtime exception -> runtime_error
    const rtErr = await invokePractice({
      action: "run_playground",
      skillSlug: "python",
      language: "python",
      code: "print(1 / 0)",
    });
    assert.equal(rtErr.json.success, false);
    assert.equal(rtErr.json.executionStatus, "runtime_error");

    // F. Infinite loop -> timeout
    const loop = await invokePractice({
      action: "run_playground",
      skillSlug: "python",
      language: "python",
      code: "while True:\n    pass",
    });
    assert.equal(loop.json.success, false);
    assert.equal(loop.json.executionStatus, "timeout");
    assert.equal(loop.json.timedOut, true);

    // G. Security bypass -> security_blocked
    const attack = await invokePractice({
      action: "run_playground",
      skillSlug: "python",
      language: "python",
      code: "__import__('os').system('id')",
    });
    assert.equal(attack.json.success, false);
    assert.equal(attack.json.executionStatus, "security_blocked");
  });

  it("4. Validates C/JS compilation errors, empty inputs, SQL wrong-output distinction & documented runtime specs", async () => {
    // Documented runtime metadata
    for (const lang of ["python", "javascript", "typescript", "c", "cpp", "java", "sql", "go", "rust"]) {
      const spec = getRuntimeSpecForLanguage(lang);
      assert.ok(spec.version.length > 0 && spec.timeoutMs >= 2000 && spec.isolated);
    }

    // C compilation error
    const cErr = await invokePractice({
      action: "run_playground",
      skillSlug: "c-programming",
      language: "c",
      code: "int main() { return undeclared_var; }",
    });
    assert.equal(cErr.json.success, false);
    assert.equal(cErr.json.executionStatus, "compilation_error");

    // C empty/boundary execution
    const cOk = await invokePractice({
      action: "run_playground",
      skillSlug: "c-programming",
      language: "c",
      code: '#include <stdio.h>\nint main(){ printf("ok"); return 0; }',
      stdin: "",
    });
    assert.equal(cOk.json.success, true);
    assert.equal(cOk.json.executionStatus, "executed_passed");
    assert.equal(cOk.json.stdout, "ok");

    // JavaScript runtime exception
    const jsErr = await invokePractice({
      action: "run_playground",
      skillSlug: "javascript",
      language: "javascript",
      code: 'throw new Error("boom");',
    });
    assert.equal(jsErr.json.success, false);
    assert.equal(jsErr.json.executionStatus, "runtime_error");

    // SQL executed cleanly but incorrect rows -> executed_incorrect, passed=false
    const sqlPkg = V2_SKILL_PACKAGES.sql;
    const sqlEx = sqlPkg.lessons[0].exercises.find((e) => e.language === "sql");
    assert.ok(sqlEx);
    const sqlWrong = await invokePractice({
      action: "submit_exercise",
      skillSlug: "sql",
      exerciseId: sqlEx.id,
      code: "SELECT 1 AS wrong_col;",
    });
    assert.equal(sqlWrong.json.passed, false);
    assert.equal(sqlWrong.json.executionStatus, "executed_incorrect");
  });
});

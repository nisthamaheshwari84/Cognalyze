import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";

import {
  V2_SKILL_PACKAGES,
  auditAllV2SkillPackages,
  sanitizePackageForClient,
} from "../lib/skills/v2/packages/registry";
import { POST as practicePost } from "../app/api/skills/v2/practice/route";
import { getCandidateAllSkillMasterySnapshots } from "../lib/skills/v2/evidence-ledger";

describe("Skill Practice v2 Phase 4 Batch 1 — Python, Java & React.js", () => {
  it("1. All Batch 1 skill packages pass Automated Content Validation with zero errors", () => {
    const audits = auditAllV2SkillPackages();
    assert.ok(audits.length >= 3);
    for (const slug of ["python", "java", "react"]) {
      const a = audits.find((entry) => entry.slug === slug);
      assert.ok(a, `Missing Batch 1 audit for ${slug}`);
      assert.equal(
        a.report.passed,
        true,
        `Package ${a.slug} failed validation: ${JSON.stringify(a.report.issues)}`
      );
      assert.equal(a.report.errorsCount, 0);
    }
  });

  it("2. Client package sanitization strips MCQ correctIndex and hidden test cases", () => {
    const cleanPy = sanitizePackageForClient(V2_SKILL_PACKAGES.python);
    for (const lesson of cleanPy.lessons) {
      for (const ex of lesson.exercises) {
        assert.equal((ex as any).correctIndex, undefined);
        if (ex.testCases) {
          assert.equal(ex.testCases.some((tc) => tc.isHidden), false);
        }
      }
    }
  });

  it("3. Executes Python coding exercise & project rubric honestly and awards verified tiers", async () => {
    const cid = `batch1-py-${Date.now()}`;

    // Wrong implementation must fail cleanly
    const failRes = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_exercise",
          candidateId: cid,
          skillSlug: "python",
          exerciseId: "py-v2-ex-dedupe",
          code: "def dedupe_preserve_order(items):\n    return []",
        }),
      })
    );
    const failJson = await failRes.json();
    assert.equal(failJson.passed, false);

    // Valid implementation must pass public + hidden tests
    const passRes = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_exercise",
          candidateId: cid,
          skillSlug: "python",
          exerciseId: "py-v2-ex-dedupe",
          code: `def dedupe_preserve_order(items):
    seen = set()
    out = []
    for x in items:
        if x not in seen:
            seen.add(x)
            out.append(x)
    return out`,
        }),
      })
    );
    const passJson = await passRes.json();
    assert.equal(passJson.passed, true);
    assert.equal(passJson.score, 100);
    assert.equal(passJson.evidence.evidenceTier, 3);

    // Project rubric submission
    const projRes = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_project",
          candidateId: cid,
          skillSlug: "python",
          projectId: "proj-python-log-aggregator",
          code: `def summarize_service_logs(lines):
    total_valid = 0
    error_count = 0
    lat_sum = 0.0
    by_service = {}
    for line in lines:
        if not isinstance(line, str) or not line.strip():
            continue
        parts = line.split("|")
        if len(parts) != 3:
            continue
        lvl, svc, lat_s = parts[0].strip(), parts[1].strip(), parts[2].strip()
        try:
            lat = float(lat_s)
        except ValueError:
            continue
        if lat < 0 or not svc:
            continue
        total_valid += 1
        if lvl == "ERROR":
            error_count += 1
        lat_sum += lat
        by_service[svc] = by_service.get(svc, 0) + 1
    avg = round(lat_sum / total_valid, 2) if total_valid else 0.0
    return {"total_valid": total_valid, "error_count": error_count, "avg_latency_ms": avg, "by_service": by_service}`,
        }),
      })
    );
    const projJson = await projRes.json();
    assert.equal(projJson.passed, true);
    assert.equal(projJson.evidence.evidenceTier, 7);

    const snaps = await getCandidateAllSkillMasterySnapshots(cid);
    assert.equal(snaps.python.highestTier, 7);
    assert.equal(snaps.python.readinessLabel, "Verified Mastery");
  });

  it("4. Compiles live React JSX safely & verifies interactive React component labs", async () => {
    const cid = `batch1-react-${Date.now()}`;
    const jsxRes = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "transpile_jsx",
          code: `function App() { const [n, setN] = React.useState(0); return <button onClick={() => setN(c => c + 1)}>{n}</button>; }`,
        }),
      })
    );
    const jsxJson = await jsxRes.json();
    assert.equal(jsxJson.success, true);
    assert.ok(jsxJson.compiledJs.includes("React.createElement"));

    const labRes = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_exercise",
          candidateId: cid,
          skillSlug: "react",
          exerciseId: "react-v2-ex-counter-lab",
          code: `function App() {
  const [c, setC] = React.useState(0);
  return <button onClick={() => setC((x) => x + 1)}>{c}</button>;
}`,
        }),
      })
    );
    const labJson = await labRes.json();
    assert.equal(labJson.passed, true);
    assert.equal(labJson.evidence.evidenceTier, 3);
  });

  it("5. Evaluates Java & MCQs on server without leaking answers or faking passes", async () => {
    const cid = `batch1-java-${Date.now()}`;

    // Wrong Java answer must never pass
    const javaFailRes = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_exercise",
          candidateId: cid,
          skillSlug: "java",
          exerciseId: "java-v2-ex-code-1",
          code: `public class Solution { public static int countUniqueWords(String text) { return -99; } }`,
        }),
      })
    );
    const javaFailJson = await javaFailRes.json();
    assert.equal(javaFailJson.passed, false);

    // Server-side MCQ grading
    const mcqWrong = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_mcq",
          candidateId: cid,
          skillSlug: "java",
          exerciseId: "java-v2-ex-mcq-1",
          selectedIndex: 0,
        }),
      })
    );
    const mcqWrongJson = await mcqWrong.json();
    assert.equal(mcqWrongJson.isCorrect, false);

    const mcqRight = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_mcq",
          candidateId: cid,
          skillSlug: "java",
          exerciseId: "java-v2-ex-mcq-1",
          selectedIndex: 1,
        }),
      })
    );
    const mcqRightJson = await mcqRight.json();
    assert.equal(mcqRightJson.isCorrect, true);
    assert.equal(mcqRightJson.evidence.evidenceTier, 2);
  });
});

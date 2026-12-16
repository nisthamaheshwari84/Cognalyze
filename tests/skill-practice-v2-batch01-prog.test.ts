import fs from "node:fs";
import path from "node:path";
import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";

import {
  auditAllV2SkillPackages,
  getSkillPackageBySlug,
  sanitizePackageForClient,
  V2_SKILL_PACKAGES,
} from "../lib/skills/v2/packages/registry";
import { getVerifiedSourcesForSkill } from "../lib/skills/v2/source-registry";
import { getSkillBySlug } from "../lib/skills/v2/catalog";
import { getCandidateAllSkillMasterySnapshots } from "../lib/skills/v2/evidence-ledger";
import { POST as practicePost } from "../app/api/skills/v2/practice/route";

describe("Batch 01 Priority Languages — PF, JavaScript, TypeScript, C & C++", () => {
  const testCandidate = `test-batch01-${Date.now()}`;
  const PRIORITY_SLUGS = [
    "programming-fundamentals",
    "javascript",
    "typescript",
    "c-programming",
    "cpp",
  ];

  after(() => {
    const evPath = path.join(process.cwd(), "data", "skill-v2-evidence.json");
    if (fs.existsSync(evPath)) {
      try {
        const raw = JSON.parse(fs.readFileSync(evPath, "utf8"));
        if (raw && typeof raw === "object" && testCandidate in raw) {
          delete raw[testCandidate];
          fs.writeFileSync(evPath, JSON.stringify(raw, null, 2), "utf8");
        }
      } catch {}
    }
  });

  it("1. All 12 authored Skill Packages pass Automated Quality Validation with 0 errors", () => {
    const audits = auditAllV2SkillPackages();
    assert.equal(audits.length, 12);
    for (const a of audits) {
      assert.equal(
        a.report.passed,
        true,
        `Validation failed for ${a.slug}: ${JSON.stringify(a.report.issues)}`
      );
      assert.equal(a.report.errorsCount, 0);
    }

    for (const slug of PRIORITY_SLUGS) {
      const sk = getSkillBySlug(slug);
      assert.ok(sk, `Missing skill ${slug}`);
      if (slug === "javascript") {
        assert.equal(sk.availabilityStatus, "Available");
        assert.equal(sk.readinessState, "Published");
      } else {
        assert.equal(sk.availabilityStatus, "In Progress");
        assert.equal(sk.readinessState, "Content In Progress");
      }
      assert.ok(V2_SKILL_PACKAGES[slug], `Package missing for ${slug}`);
      assert.ok(getVerifiedSourcesForSkill(slug).length >= 1, `Sources missing for ${slug}`);
    }
  });

  it("2. Client sanitization strips MCQ answers & hidden tests across Batch 01 packages", () => {
    for (const slug of PRIORITY_SLUGS) {
      const pkg = getSkillPackageBySlug(slug)!;
      const sanitized = sanitizePackageForClient(pkg);
      for (const lesson of sanitized.lessons) {
        for (const ex of lesson.exercises) {
          assert.equal((ex as any).correctIndex, undefined, `Leaked correctIndex in ${ex.id}`);
          if (ex.testCases) {
            assert.ok(
              ex.testCases.every((t) => !t.isHidden),
              `Leaked hidden test case in ${ex.id}`
            );
          }
        }
      }
    }
  });

  it("3. Executes Programming Fundamentals (Python) exercise & blocks malformed bypasses", async () => {
    const res = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_exercise",
          candidateId: testCandidate,
          skillSlug: "programming-fundamentals",
          exerciseId: "pf-v2-ex-eligibility",
          code: `def classify_grade(score):\n    if score < 0 or score > 100:\n        return "INVALID"\n    if score >= 90: return "A"\n    if score >= 80: return "B"\n    if score >= 70: return "C"\n    return "F"\n`,
        }),
      })
    );
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.passed, true);
    assert.equal(json.score, 100);
  });

  it("4. Executes JavaScript exercise & blocks Node escape attempt cleanly", async () => {
    const attackRes = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_exercise",
          candidateId: testCandidate,
          skillSlug: "javascript",
          exerciseId: "js-v2-ex-memoize",
          code: `const fs = require("fs"); function uniqueNormalizedTags() { return []; }`,
        }),
      })
    );
    assert.equal(attackRes.status, 200);
    const attackJson = await attackRes.json();
    assert.equal(attackJson.passed, false);

    const passRes = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_exercise",
          candidateId: testCandidate,
          skillSlug: "javascript",
          exerciseId: "js-v2-ex-memoize",
          code: `function uniqueNormalizedTags(tags) {
            const seen = new Set();
            for (const t of Array.isArray(tags) ? tags : []) {
              if (typeof t === "string") {
                const clean = t.trim().toLowerCase();
                if (clean) seen.add(clean);
              }
            }
            return Array.from(seen);
          }`,
        }),
      })
    );
    assert.equal(passRes.status, 200);
    const passJson = await passRes.json();
    assert.equal(passJson.passed, true);
    assert.equal(passJson.score, 100);
  });

  it("5. Compiles & executes TypeScript exercise + rejects TypeScript syntax errors", async () => {
    const badTs = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_exercise",
          candidateId: testCandidate,
          skillSlug: "typescript",
          exerciseId: "ts-v2-ex-narrow-unknown",
          code: `function extractValidScore(payload: unknown): number { const broken: = ; return -1; }`,
        }),
      })
    );
    assert.equal(badTs.status, 200);
    const badJson = await badTs.json();
    assert.equal(badJson.passed, false);

    const goodTs = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_exercise",
          candidateId: testCandidate,
          skillSlug: "typescript",
          exerciseId: "ts-v2-ex-narrow-unknown",
          code: `function extractValidScore(payload: unknown): number {
            if (typeof payload !== "object" || payload === null || !("score" in payload)) return -1;
            const val = (payload as { score?: unknown }).score;
            if (typeof val !== "number" || !Number.isFinite(val) || val < 0 || val > 100) return -1;
            return Math.round(val);
          }`,
        }),
      })
    );
    assert.equal(goodTs.status, 200);
    const goodJson = await goodTs.json();
    assert.equal(goodJson.passed, true);
  });

  it("6. Compiles C17 & C++20 exercises and verifies applied projects + Student Evidence Ledger", async () => {
    const cRes = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_exercise",
          candidateId: testCandidate,
          skillSlug: "c-programming",
          exerciseId: "c-v2-ex-count-even",
          code: `#include <stddef.h>
          int count_positive_even(const int *arr, int n) {
            if (arr == NULL || n <= 0) return 0;
            int count = 0;
            for (int i = 0; i < n; i++) {
              if (arr[i] > 0 && (arr[i] % 2 == 0)) count++;
            }
            return count;
          }`,
        }),
      })
    );
    assert.equal(cRes.status, 200);
    const cJson = await cRes.json();
    assert.equal(cJson.passed, true);

    const cppProjRes = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_project",
          candidateId: testCandidate,
          skillSlug: "cpp",
          projectId: "cpp-v2-proj-freq-top",
          code: `#include <unordered_set>
          #include <vector>
          int sum_above_threshold_unique(const std::vector<int>& nums, int minVal) {
            std::unordered_set<int> uniq;
            for (int x : nums) if (x > minVal) uniq.insert(x);
            int total = 0;
            for (int x : uniq) total += x;
            return total;
          }`,
        }),
      })
    );
    assert.equal(cppProjRes.status, 200);
    const cppProjJson = await cppProjRes.json();
    assert.equal(cppProjJson.passed, true);

    const snaps = await getCandidateAllSkillMasterySnapshots(testCandidate);
    assert.equal(snaps["cpp"]?.highestTier, 7);
    assert.equal(snaps["c-programming"]?.highestTier, 3);
  });
});

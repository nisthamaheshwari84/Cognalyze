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

describe("Skill Practice v2 Phase 4 Batch 2 — SQL, NumPy & Pandas", () => {
  it("1. All 6 published Skill Packages (Batch 1 + Batch 2) pass Automated Quality Validation cleanly", () => {
    const audits = auditAllV2SkillPackages();
    assert.ok(audits.length >= 6);
    for (const a of audits) {
      assert.equal(
        a.report.passed,
        true,
        `Package ${a.slug} failed validation: ${JSON.stringify(a.report.issues)}`
      );
      assert.equal(a.report.errorsCount, 0);
    }

    for (const slug of ["sql", "numpy", "pandas"]) {
      const clean = sanitizePackageForClient(V2_SKILL_PACKAGES[slug]);
      for (const lesson of clean.lessons) {
        for (const ex of lesson.exercises) {
          assert.equal((ex as any).correctIndex, undefined);
          if (ex.testCases) {
            assert.equal(ex.testCases.some((tc) => tc.isHidden), false);
          }
        }
      }
    }
  });

  it("2. Executes SQL queries & SQL project inside real in-memory SQLite and updates Evidence Ledger", async () => {
    const cid = `batch2-sql-${Date.now()}`;

    // Broken SQL must fail cleanly
    const badSql = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_exercise",
          candidateId: cid,
          skillSlug: "sql",
          exerciseId: "sql-v2-ex-country-rev",
          code: "SELECT country FROM users;",
        }),
      })
    );
    const badJson = await badSql.json();
    assert.equal(badJson.passed, false);

    // Correct JOIN + filter SQL passes parity
    const goodSql = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_exercise",
          candidateId: cid,
          skillSlug: "sql",
          exerciseId: "sql-v2-ex-country-rev",
          code: `SELECT u.country, COUNT(o.order_id) AS completed_count, SUM(o.amount_cents) AS total_cents
FROM users u
JOIN orders o ON u.user_id = o.user_id
WHERE o.status = 'completed'
GROUP BY u.country
ORDER BY total_cents DESC;`,
        }),
      })
    );
    const goodJson = await goodSql.json();
    assert.equal(goodJson.passed, true);
    assert.equal(goodJson.evidence.evidenceTier, 3);

    // SQL project with LEFT JOIN ON filter
    const projRes = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_project",
          candidateId: cid,
          skillSlug: "sql",
          projectId: "proj-sql-channel-cohort",
          code: `SELECT u.acquisition_channel,
       COUNT(DISTINCT u.user_id) AS total_users,
       COUNT(DISTINCT o.user_id) AS purchasing_users,
       COALESCE(SUM(o.amount_cents), 0) AS completed_revenue_cents
FROM users u
LEFT JOIN orders o
  ON u.user_id = o.user_id AND o.status = 'completed'
GROUP BY u.acquisition_channel
ORDER BY completed_revenue_cents DESC, u.acquisition_channel ASC;`,
        }),
      })
    );
    const projJson = await projRes.json();
    assert.equal(projJson.passed, true);
    assert.equal(projJson.evidence.evidenceTier, 7);

    const snaps = await getCandidateAllSkillMasterySnapshots(cid);
    assert.equal(snaps.sql.highestTier, 7);
    assert.equal(snaps.sql.readinessLabel, "Verified Mastery");
  });

  it("3. Executes NumPy vectorization/similarity labs & project via python3 -I", async () => {
    const cid = `batch2-np-${Date.now()}`;

    const labRes = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_exercise",
          candidateId: cid,
          skillSlug: "numpy",
          exerciseId: "np-v2-ex-cosine",
          code: `import math
def cosine_similarity(a, b):
    if len(a) != len(b):
        raise ValueError("Mismatched dimensions")
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    if na == 0 or nb == 0:
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    return round(dot / (na * nb), 4)`,
        }),
      })
    );
    const labJson = await labRes.json();
    assert.equal(labJson.passed, true);
    assert.equal(labJson.evidence.evidenceTier, 4);

    const projRes = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_project",
          candidateId: cid,
          skillSlug: "numpy",
          projectId: "proj-numpy-ranker",
          code: `import math
def normalize_and_score_candidates(vectors, query):
    nq = math.sqrt(sum(x * x for x in query))
    scores = []
    for row in vectors:
        if len(row) != len(query):
            raise ValueError("Shape mismatch")
        nr = math.sqrt(sum(x * x for x in row))
        if nr == 0 or nq == 0:
            scores.append(0.0)
        else:
            scores.append(round(sum(a * b for a, b in zip(row, query)) / (nr * nq), 4))
    return scores`,
        }),
      })
    );
    const projJson = await projRes.json();
    assert.equal(projJson.passed, true);
    assert.equal(projJson.evidence.evidenceTier, 7);
  });

  it("4. Executes Pandas tabular cleaning/groupby labs, project & server-only MCQs", async () => {
    const cid = `batch2-pd-${Date.now()}`;

    const cleanRes = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_exercise",
          candidateId: cid,
          skillSlug: "pandas",
          exerciseId: "pd-v2-ex-clean",
          code: `def clean_and_normalize_records(rows):
    out = []
    for r in rows:
        amt = r.get("amount")
        if isinstance(amt, (int, float)) and not isinstance(amt, bool) and amt >= 0:
            cat = (r.get("category") or "unknown").strip().lower()
            out.append({"category": cat, "amount": float(amt)})
    return out`,
        }),
      })
    );
    const cleanJson = await cleanRes.json();
    assert.equal(cleanJson.passed, true);
    assert.equal(cleanJson.evidence.evidenceTier, 3);

    const projRes = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_project",
          candidateId: cid,
          skillSlug: "pandas",
          projectId: "proj-pandas-churn-prep",
          code: `def build_customer_revenue_table(users, orders):
    dedup = {}
    for u in users:
        uid = u["user_id"]
        if uid not in dedup:
            dedup[uid] = u.get("country", "")
    counts = {}
    totals = {}
    for o in orders:
        if o.get("status") == "completed":
            amt = o.get("amount_cents")
            if isinstance(amt, (int, float)) and not isinstance(amt, bool) and amt >= 0:
                uid = o["user_id"]
                counts[uid] = counts.get(uid, 0) + 1
                totals[uid] = totals.get(uid, 0.0) + float(amt)
    rows = [
        {"user_id": uid, "country": country, "completed_orders": counts.get(uid, 0), "total_spend": round(totals.get(uid, 0.0), 2)}
        for uid, country in dedup.items()
    ]
    rows.sort(key=lambda r: (-r["total_spend"], r["user_id"]))
    return rows`,
        }),
      })
    );
    const projJson = await projRes.json();
    assert.equal(projJson.passed, true);
    assert.equal(projJson.evidence.evidenceTier, 7);

    // Server-side MCQ grading on Pandas
    const mcqWrong = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_mcq",
          candidateId: cid,
          skillSlug: "pandas",
          exerciseId: "pd-v2-ex-mcq-3",
          selectedIndex: 0,
        }),
      })
    );
    assert.equal((await mcqWrong.json()).isCorrect, false);

    const mcqRight = await practicePost(
      new NextRequest("http://localhost:3000/api/skills/v2/practice", {
        method: "POST",
        body: JSON.stringify({
          action: "submit_mcq",
          candidateId: cid,
          skillSlug: "pandas",
          exerciseId: "pd-v2-ex-mcq-3",
          selectedIndex: 2,
        }),
      })
    );
    assert.equal((await mcqRight.json()).isCorrect, true);
  });
});

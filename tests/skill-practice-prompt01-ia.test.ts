import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";

import {
  V2_DOMAINS,
  V2_SKILLS,
  getSkillBySlug,
  searchSkillsAndDomains,
  validateSkillDagNoCycles,
} from "../lib/skills/v2/catalog";
import {
  CAREER_PATHWAY_CLUSTERS,
  V2_CAREER_PATHWAYS,
  getPathwayBySlug,
  searchPathways,
} from "../lib/skills/v2/pathways";
import { GET as catalogGet } from "../app/api/skills/v2/catalog/route";
import { GET as prefsGet, POST as prefsPost } from "../app/api/skills/v2/preferences/route";

describe("PROMPT 01 — Skill Practice Global UI, IA, 20 Domains & 54 Pathways", () => {
  const testCandidateA = `test-p01-a-${Date.now()}`;
  const testCandidateB = `test-p01-b-${Date.now()}`;

  after(() => {
    // Clean up test candidate entries if file exists without disturbing existing data
    const prefsPath = path.join(process.cwd(), "data", "skill-v2-preferences.json");
    if (fs.existsSync(prefsPath)) {
      try {
        const raw = JSON.parse(fs.readFileSync(prefsPath, "utf8"));
        delete raw[testCandidateA];
        delete raw[testCandidateB];
        if (Object.keys(raw).length === 0) {
          fs.unlinkSync(prefsPath);
        } else {
          fs.writeFileSync(prefsPath, JSON.stringify(raw, null, 2), "utf8");
        }
      } catch {}
    }
  });

  it("1. Exposes all 20 domains (DOMAIN A–T) and 54 career pathways across 6 clusters", () => {
    assert.equal(V2_DOMAINS.length, 20);
    for (let i = 0; i < 20; i++) {
      const code = `DOMAIN ${String.fromCharCode(65 + i)}`;
      assert.ok(
        V2_DOMAINS.some((d) => d.code === code),
        `Missing canonical domain code ${code}`
      );
    }

    assert.equal(V2_CAREER_PATHWAYS.length, 54);
    assert.equal(CAREER_PATHWAY_CLUSTERS.length, 6);

    for (const pw of V2_CAREER_PATHWAYS) {
      for (const sk of [...pw.orderedSkillSlugs, ...(pw.optionalSkillSlugs || [])]) {
        assert.ok(
          getSkillBySlug(sk),
          `Pathway '${pw.slug}' references unknown skill '${sk}'`
        );
      }
    }

    const dag = validateSkillDagNoCycles();
    assert.equal(dag.valid, true, `Cycle detected: ${dag.cycle?.join(" -> ")}`);
  });

  it("2. Treats React.js, Next.js, and Gatsby cleanly as independent skill destinations + preserves core arenas", () => {
    const reactSkill = getSkillBySlug("react");
    const nextSkill = getSkillBySlug("nextjs");
    const gatsbySkill = getSkillBySlug("gatsby");

    assert.ok(reactSkill && reactSkill.slug === "react");
    assert.ok(nextSkill && nextSkill.slug === "nextjs");
    assert.ok(gatsbySkill && gatsbySkill.slug === "gatsby");
    assert.notEqual(reactSkill.slug, nextSkill.slug);
    assert.notEqual(nextSkill.slug, gatsbySkill.slug);

    assert.equal(reactSkill.availabilityStatus, "In Progress");
    assert.equal(reactSkill.readinessState, "Content In Progress");
    assert.equal(gatsbySkill.availabilityStatus, "Planned");
    assert.equal(gatsbySkill.readinessState, "Not Authored");

    for (const preservedSlug of [
      "dsa",
      "dsa-455-sheet",
      "cs-fundamentals",
      "system-design",
      "code-comprehension",
      "behavioral-hr",
      "aptitude-reasoning",
      "spoken-english",
    ]) {
      const sk = getSkillBySlug(preservedSlug);
      assert.ok(sk, `Missing preserved skill '${preservedSlug}'`);
      assert.equal(sk.availabilityStatus, "In Progress");
      assert.equal(sk.readinessState, "Curriculum Draft");
      assert.ok(sk.legacyRoute, `Expected legacyRoute on preserved skill '${preservedSlug}'`);
    }
  });

  it("3. Resolves natural search queries, aliases & pathway abbreviations cleanly", () => {
    const reactRes = searchSkillsAndDomains("React");
    assert.ok(reactRes.skills.some((s) => s.slug === "react"));

    const genaiRes = searchSkillsAndDomains("GenAI");
    assert.ok(genaiRes.skills.length > 0 || genaiRes.domains.some((d) => d.slug === "genai-ai-engineering"));

    const mlRes = searchSkillsAndDomains("ML");
    assert.ok(mlRes.skills.some((s) => s.slug === "machine-learning"));

    const osRes = searchSkillsAndDomains("OS");
    assert.ok(osRes.skills.some((s) => s.slug === "operating-systems"));

    const gatsbyRes = searchSkillsAndDomains("Gatsby");
    assert.ok(gatsbyRes.skills.some((s) => s.slug === "gatsby"));

    const sdePathways = searchPathways("SDE");
    assert.ok(sdePathways.some((p) => p.slug === "software-development-engineer"));

    assert.ok(getPathwayBySlug("ml-engineer")?.slug === "machine-learning-engineer");
  });

  it("4. Supports multi-filtered /api/skills/v2/catalog & pathway deep lookup", async () => {
    const resFiltered = await catalogGet(
      new NextRequest(
        "http://localhost:3000/api/skills/v2/catalog?domainFilter=dom-d-webdev&availability=In%20Progress"
      )
    );
    assert.equal(resFiltered.status, 200);
    const jsonFiltered = await resFiltered.json();
    assert.equal(jsonFiltered.totalDomains, 20);
    assert.equal(jsonFiltered.totalPathways, 54);
    assert.ok(jsonFiltered.skills.every((s: any) => s.availabilityStatus === "In Progress"));
    assert.ok(jsonFiltered.skills.some((s: any) => s.slug === "react"));

    const resPw = await catalogGet(
      new NextRequest("http://localhost:3000/api/skills/v2/catalog?pathway=frontend-engineer")
    );
    assert.equal(resPw.status, 200);
    const jsonPw = await resPw.json();
    assert.equal(jsonPw.pathway.slug, "frontend-engineer");
    assert.equal(jsonPw.progress.readinessPercent, 0);
  });

  it("5. Persists per-student target pathway & Saved Learning bookmarks with strict student isolation", async () => {
    // Save target pathway + bookmark for student A
    const setRes = await prefsPost(
      new NextRequest("http://localhost:3000/api/skills/v2/preferences", {
        method: "POST",
        body: JSON.stringify({
          candidateId: testCandidateA,
          selectedPathwaySlug: "frontend-engineer",
          toggleSaveSkillSlug: "gatsby",
        }),
      })
    );
    assert.equal(setRes.status, 200);
    const setJson = await setRes.json();
    assert.equal(setJson.preferences.selectedPathwaySlug, "frontend-engineer");
    assert.deepEqual(setJson.preferences.savedSkillSlugs, ["gatsby"]);

    // Verify isolation for student B
    const getB = await prefsGet(
      new NextRequest(
        `http://localhost:3000/api/skills/v2/preferences?candidateId=${testCandidateB}`
      )
    );
    assert.equal(getB.status, 200);
    const jsonB = await getB.json();
    assert.equal(jsonB.preferences.selectedPathwaySlug, null);
    assert.deepEqual(jsonB.preferences.savedSkillSlugs, []);

    // Reject unknown skill / pathway safely
    const badRes = await prefsPost(
      new NextRequest("http://localhost:3000/api/skills/v2/preferences", {
        method: "POST",
        body: JSON.stringify({
          candidateId: testCandidateA,
          selectedPathwaySlug: "nonexistent-role-xyz",
        }),
      })
    );
    assert.equal(badRes.status, 400);
  });
});

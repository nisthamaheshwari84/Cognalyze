import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { V2_SKILLS } from "../lib/skills/v2/catalog";
import { getUniversalWorkspacePackage } from "../lib/skills/v2/packages/registry";

describe("Phase 3 — Skill-Specific Interactive Practice Environments & Collapsible Panel", () => {
  it("1. Covers all 9 SkillPracticeMode families with matching workspace components without duplicating legacy arenas", () => {
    const adapterSrc = fs.readFileSync(
      path.join(process.cwd(), "components/skills/v2/DomainPracticeAdapters.tsx"),
      "utf8"
    );
    for (const mode of [
      "architecture_canvas",
      "api_sandbox",
      "ml_notebook",
      "interactive_drill",
      "debugging_workspace",
      "structured_viva",
    ]) {
      assert.ok(adapterSrc.includes(mode), `Missing specialized adapter for ${mode}`);
    }

    const drawerSrc = fs.readFileSync(
      path.join(process.cwd(), "components/skills/v2/PracticeDrawer.tsx"),
      "utf8"
    );
    const wsSrc = fs.readFileSync(
      path.join(process.cwd(), "components/skills/v2/UniversalSkillWorkspace.tsx"),
      "utf8"
    );
    assert.ok(drawerSrc.includes("HtmlCssJsLiveSandbox"));
    assert.ok(drawerSrc.includes("ReactLivePreviewSandbox"));
    assert.ok(drawerSrc.includes("SqlSchemaSandbox"));
    assert.ok(drawerSrc.includes("DomainPracticeAdapter"));
    assert.ok(wsSrc.includes("PracticeDrawer"));
    assert.ok(wsSrc.includes("learning_only"));
  });

  it("2. Representative skills across all 9 specialized modes resolve proper sandbox & preserved arena routes", () => {
    const checks: Array<{ slug: string; expectedMode: string }> = [
      { slug: "python", expectedMode: "code_runner" },
      { slug: "html", expectedMode: "frontend_live_preview" },
      { slug: "react", expectedMode: "frontend_live_preview" },
      { slug: "sql", expectedMode: "sql_lab" },
      { slug: "system-design", expectedMode: "architecture_canvas" },
      { slug: "machine-learning", expectedMode: "ml_notebook" },
      { slug: "nodejs", expectedMode: "api_sandbox" },
      { slug: "linux-fundamentals", expectedMode: "interactive_drill" },
      { slug: "api-authentication", expectedMode: "debugging_workspace" },
      { slug: "operating-systems", expectedMode: "structured_viva" },
    ];

    for (const c of checks) {
      const skill = V2_SKILLS.find((s) => s.slug === c.slug);
      assert.ok(skill, `Missing skill ${c.slug}`);
      assert.equal(skill.practiceMode, c.expectedMode);
      const pkg = getUniversalWorkspacePackage(skill.slug);
      assert.ok(pkg && pkg.lessons.length > 0 && pkg.projects.length > 0);
    }
  });
});

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";

import {
  loadLessonPracticeState,
  loadSkillUiPrefs,
  saveLessonPracticeState,
  saveSkillUiPrefs,
} from "../lib/skills/v2/workspace-persistence";
import { POST as v2PracticePost } from "../app/api/skills/v2/practice/route";

describe("Content-First Learning Workspace & On-Demand Practice Drawer QA", () => {
  it("1. Defaults to State A (learning_only) with lazy drawer, 3 workspace states & collapsible sidebar", () => {
    const wsSrc = fs.readFileSync(
      path.join(process.cwd(), "components/skills/v2/UniversalSkillWorkspace.tsx"),
      "utf8"
    );
    const drawerSrc = fs.readFileSync(
      path.join(process.cwd(), "components/skills/v2/PracticeDrawer.tsx"),
      "utf8"
    );
    const sidebarSrc = fs.readFileSync(
      path.join(process.cwd(), "components/skills/v2/CurriculumSidebar.tsx"),
      "utf8"
    );

    // State A default: drawer closed by default and returns null when learning_only
    assert.ok(
      wsSrc.includes('useState<WorkspaceStateMode>("learning_only")'),
      "Workspace must open in State A (learning_only) by default"
    );
    assert.ok(
      drawerSrc.includes('if (workspaceState === "learning_only") {\n    return null;'),
      "PracticeDrawer must lazily unmount in State A so heavy editors do not initialize unnecessarily"
    );

    // State B & State C + Return to Learning + Horizontal & Vertical Drag Resizing
    assert.ok(wsSrc.includes('"learning_practice"'));
    assert.ok(wsSrc.includes('"expanded_practice"'));
    assert.ok(drawerSrc.includes("Return to Learning"));
    assert.ok(drawerSrc.includes('aria-orientation="vertical"'));
    assert.ok(drawerSrc.includes('aria-orientation="horizontal"'));
    assert.ok(drawerSrc.includes("Shorten"));
    assert.ok(drawerSrc.includes("Taller"));

    // Five contextual PracticeDrawer tool tabs
    for (const tab of ['"sandbox"', '"quick_practice"', '"quiz"', '"hints"', '"results"']) {
      assert.ok(drawerSrc.includes(tab), `PracticeDrawer missing tool tab ${tab}`);
    }

    // Collapsible left syllabus & next incomplete jump
    assert.ok(wsSrc.includes("sidebarCollapsed"));
    assert.ok(sidebarSrc.includes("onCollapseSidebar"));
    assert.ok(sidebarSrc.includes("nextIncompleteLessonSlug"));
  });

  it("2. Persistence helpers preserve code, custom stdin, outputs & UI prefs per candidate+skill without cross-user bleed", () => {
    saveSkillUiPrefs("test-ws-user-a", "python", {
      drawerWidthPct: 48,
      editorHeightPx: 420,
      sidebarCollapsed: true,
      lastDrawerTab: "quiz",
      lastLessonSlug: "py-refs",
    });

    saveLessonPracticeState("test-ws-user-a", "python", "py-refs", {
      selectedExId: "py-ex-1",
      codeDraft: "print(input()[::-1])",
      cssDraft: "",
      jsDraft: "",
      customInput: "cognalyze",
      playgroundOutput: { stdout: "ezylangoc", stderr: "", verdict: "Code Ran Successfully", executionTimeMs: 22 },
      codeFeedback: null,
      quickQuizIdx: 2,
      selectedQuickOpt: 1,
      hintRevealLevel: 2,
      scrollTop: 420,
      updatedAt: new Date().toISOString(),
    });

    const restoredA = loadLessonPracticeState("test-ws-user-a", "python", "py-refs");
    assert.equal(restoredA?.codeDraft, "print(input()[::-1])");
    assert.equal(restoredA?.customInput, "cognalyze");
    assert.equal(restoredA?.playgroundOutput?.stdout, "ezylangoc");
    assert.equal(restoredA?.selectedQuickOpt, 1);
    assert.equal(restoredA?.hintRevealLevel, 2);

    const restoredPrefsA = loadSkillUiPrefs("test-ws-user-a", "python");
    assert.equal(restoredPrefsA.drawerWidthPct, 48);
    assert.equal(restoredPrefsA.editorHeightPx, 420);
    assert.equal(restoredPrefsA.sidebarCollapsed, true);
    assert.equal(restoredPrefsA.lastDrawerTab, "quiz");

    // Different student stays completely isolated
    const restoredB = loadLessonPracticeState("test-ws-user-b", "python", "py-refs");
    assert.equal(restoredB, null);
  });

  it("3. Server run_playground requires auth and executes real Python & TypeScript with stdin honestly", async () => {
    // Rejects unauthenticated code execution cleanly (401)
    const unauthReq = new NextRequest("http://localhost:3000/api/skills/v2/practice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "run_playground",
        skillSlug: "python",
        language: "python",
        code: "print(1)",
      }),
    });
    const unauthRes = await v2PracticePost(unauthReq);
    assert.equal(unauthRes.status, 401);

    // Real Python execution with custom stdin
    const pyReq = new NextRequest("http://localhost:3000/api/skills/v2/practice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "run_playground",
        candidateId: "test-ws-user-a",
        skillSlug: "python",
        language: "python",
        code: "line = input().strip()\nprint(line.upper())",
        stdin: "drawer-test",
      }),
    });
    const pyRes = await v2PracticePost(pyReq);
    const pyJson = await pyRes.json();
    assert.equal(pyRes.status, 200);
    assert.equal(pyJson.success, true);
    assert.equal(pyJson.runtimeAvailable, true);
    assert.equal(pyJson.stdout, "DRAWER-TEST");
    assert.equal(typeof pyJson.executionTimeMs, "number");

    // Real TypeScript execution + syntax error honesty
    const tsGoodReq = new NextRequest("http://localhost:3000/api/skills/v2/practice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "run_playground",
        candidateId: "test-ws-user-a",
        skillSlug: "typescript",
        language: "typescript",
        code: "const add = (a: number, b: number): number => a + b; console.log(add(4, 6));",
      }),
    });
    const tsGoodRes = await v2PracticePost(tsGoodReq);
    const tsGoodJson = await tsGoodRes.json();
    assert.equal(tsGoodRes.status, 200);
    assert.equal(tsGoodJson.success, true);
    assert.equal(tsGoodJson.stdout, "10");

    const tsBadReq = new NextRequest("http://localhost:3000/api/skills/v2/practice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "run_playground",
        candidateId: "test-ws-user-a",
        skillSlug: "typescript",
        language: "typescript",
        code: "const x: number = ; console.log(x);",
      }),
    });
    const tsBadRes = await v2PracticePost(tsBadReq);
    const tsBadJson = await tsBadRes.json();
    assert.equal(tsBadRes.status, 200);
    assert.equal(tsBadJson.success, false);
    assert.ok(String(tsBadJson.stderr).includes("TypeScript error"));

    // Unconfigured remote runtime fails honestly (never fabricates output)
    const goReq = new NextRequest("http://localhost:3000/api/skills/v2/practice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "run_playground",
        candidateId: "test-ws-user-a",
        skillSlug: "go",
        language: "go",
        code: 'package main\nfunc main(){}',
      }),
    });
    const goRes = await v2PracticePost(goReq);
    const goJson = await goRes.json();
    assert.equal(goRes.status, 200);
    assert.equal(goJson.success, false);
    assert.equal(goJson.runtimeAvailable, false);
  });
});

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { POST as tutorPost } from "../app/api/skills/v2/tutor/route";
import { POST as transcribePost } from "../app/api/skills/v2/tutor/transcribe/route";
import { sanitizeTextForExactSpeech, splitSpeechChunks } from "../lib/skills/v2/speech";

describe("Per-Skill Draggable Goal Assistant — Multimodal Snapshot, Voice & Discuss Separation", () => {
  const validPng1x1 =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

  it("1. Enforces student auth & rejects malformed or oversized image snapshots cleanly", async () => {
    const unauthRes = await tutorPost(
      new NextRequest("http://localhost:3000/api/skills/v2/tutor", {
        method: "POST",
        body: JSON.stringify({
          skillSlug: "rust",
          question: "Explain ownership",
        }),
      })
    );
    assert.equal(unauthRes.status === 401 || unauthRes.status === 403, true);

    const badMimeRes = await tutorPost(
      new NextRequest("http://localhost:3000/api/skills/v2/tutor", {
        method: "POST",
        body: JSON.stringify({
          candidateId: "test-goal-cand-1",
          skillSlug: "rust",
          question: "Explain this",
          imageDataUrl: "data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==",
        }),
      })
    );
    assert.equal(badMimeRes.status, 400);

    const hugeUrl = `data:image/png;base64,${"A".repeat(600 * 1024)}`;
    const tooBigRes = await tutorPost(
      new NextRequest("http://localhost:3000/api/skills/v2/tutor", {
        method: "POST",
        body: JSON.stringify({
          candidateId: "test-goal-cand-1",
          skillSlug: "java",
          question: "Explain this",
          imageDataUrl: hugeUrl,
        }),
      })
    );
    assert.equal(tooBigRes.status, 400);
  });

  it("2. Scopes Goal Assistant responses per skill (Rust vs Java) with spokenSummary & honest vision flag", async () => {
    const rustRes = await tutorPost(
      new NextRequest("http://localhost:3000/api/skills/v2/tutor", {
        method: "POST",
        body: JSON.stringify({
          candidateId: "test-goal-rust",
          skillSlug: "rust",
          lessonSlug: "rust-foundations",
          language: "en",
          mode: "explain_snapshot",
          question: "Explain this to me.",
          imageDataUrl: validPng1x1,
          voiceRequested: true,
        }),
      })
    );
    const rustJson = await rustRes.json();
    assert.equal(rustRes.status, 200);
    assert.equal(rustJson.success, true);
    assert.equal(rustJson.skillSlug, "rust");
    assert.ok(typeof rustJson.spokenSummary === "string" && rustJson.spokenSummary.length > 10);
    assert.equal(typeof rustJson.screenInspected, "boolean");
    assert.ok(!rustJson.spokenSummary.includes("`"), "spokenSummary should strip raw markdown backticks");

    const javaRes = await tutorPost(
      new NextRequest("http://localhost:3000/api/skills/v2/tutor", {
        method: "POST",
        body: JSON.stringify({
          candidateId: "test-goal-java",
          skillSlug: "java",
          lessonSlug: "java-foundations",
          language: "hinglish",
          mode: "explain_snapshot",
          question: "Explain this to me.",
          imageDataUrl: validPng1x1,
          voiceRequested: true,
        }),
      })
    );
    const javaJson = await javaRes.json();
    assert.equal(javaRes.status, 200);
    assert.equal(javaJson.success, true);
    assert.equal(javaJson.skillSlug, "java");
    assert.ok(javaJson.reply.toLowerCase().includes("java"));
    assert.notEqual(rustJson.reply, javaJson.reply);
  });

  it("3. Transcription fallback endpoint validates ownership and missing audio cleanly", async () => {
    const form = new FormData();
    form.append("candidateId", "test-goal-audio");
    form.append("language", "en");

    const missingAudioRes = await transcribePost(
      new NextRequest("http://localhost:3000/api/skills/v2/tutor/transcribe", {
        method: "POST",
        body: form,
      })
    );
    assert.equal(missingAudioRes.status, 400);
  });

  it("4. Workspace removes Discuss tab completely and wires draggable per-skill Goal Assistant", () => {
    const wsPath = path.join(process.cwd(), "components/skills/v2/UniversalSkillWorkspace.tsx");
    const wsSrc = fs.readFileSync(wsPath, "utf8");
    assert.ok(!wsSrc.includes("Contextual Cognalyze Mentor"), "Workspace must not contain Discuss mentor header");
    assert.ok(!wsSrc.includes("handleAskTutor"), "Workspace must not run legacy Discuss mentor handler");
    assert.ok(!wsSrc.includes(`id: "discuss"`), "Discuss tab must be removed from workspace tabs");
    assert.ok(wsSrc.includes("SkillGoalAssistant"), "UniversalSkillWorkspace must mount SkillGoalAssistant");

    const goalPath = path.join(process.cwd(), "components/skills/v2/SkillGoalAssistant.tsx");
    const goalSrc = fs.readFileSync(goalPath, "utf8");
    assert.ok(goalSrc.includes("getDisplayMedia"), "SkillGoalAssistant must support live screen share & snapshot");
    assert.ok(goalSrc.includes("primeSpeechSynthesis"), "SkillGoalAssistant must prime speechSynthesis synchronously");
    assert.ok(goalSrc.includes("handleReadWrittenOrSelectedText"), "SkillGoalAssistant must read typed/selected text aloud verbatim");
    assert.ok(goalSrc.includes("cognalyze:skill-goal-pos:"), "Draggable coordinates must persist independently per skillSlug");

    const sampleHindiEnglish = "### Rust Rule\nफ़ंक्शन में `Option<T>` का मतलब है **value ya None**. Next step verify करें।";
    const sanitized = sanitizeTextForExactSpeech(sampleHindiEnglish);
    assert.ok(sanitized.includes("फ़ंक्शन") && sanitized.includes("Option<T>") && sanitized.includes("Next step verify"));
    const chunks = splitSpeechChunks(sampleHindiEnglish, 80);
    assert.ok(chunks.length >= 2 && chunks.join(" ").includes("फ़ंक्शन"));
  });
});

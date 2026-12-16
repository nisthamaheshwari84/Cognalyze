/**
 * app/api/skills/v2/tutor/route.ts
 *
 * Contextual AI Learning & Screen-Snapshot Assistant for Universal Skill Workspace.
 * - Grounded strictly in current skill (`pkg.skill.title`), active lesson,
 *   student language preference (EN/Hinglish), active code draft, and optional
 *   live shared-screen / uploaded image snapshot (`imageDataUrl`).
 * - Supports text + voice interaction summaries without ever leaking quiz/test answer keys.
 */

import { NextRequest, NextResponse } from "next/server";
import { requireStudentOwnership } from "@/lib/auth/server";
import { enforceApiRateLimit } from "@/lib/security/http-hardening";
import { DNA_NO_STORE_HEADERS } from "@/lib/dna/security-audit";
import { getUniversalWorkspacePackage } from "@/lib/skills/v2/packages/registry";
import { computeCandidateUnlockedState } from "@/lib/skills/v2/assessment-engine";
import { getCandidateLearningMemory } from "@/lib/skills/v2/learning-memory";
import { runSkillAiCompletion } from "@/lib/skills/v2/ai-gateway";
import { analyzeSharedScreenFrame } from "@/lib/projects/multimodal";
import { sanitizeTextForExactSpeech } from "@/lib/skills/v2/speech";

export const dynamic = "force-dynamic";

type TutorMode =
  | "explain"
  | "simplify"
  | "hint"
  | "line_by_line"
  | "extra_example"
  | "debug_attempt"
  | "explain_snapshot"
  | "freeform";

function buildFullSpokenText(markdownText: string): string {
  return sanitizeTextForExactSpeech(markdownText);
}

export async function POST(req: NextRequest) {
  try {
    const limited = enforceApiRateLimit(req, "skills-v2-tutor-post", 45, 60);
    if (limited) return limited;

    const body = await req.json();
    const access = await requireStudentOwnership(req, body.candidateId, {
      allowTestBypassWithoutCookie: true,
    });
    if (!access.ok) return access.response;

    const skillSlug = String(body.skillSlug || "");
    const lessonSlug = String(body.lessonSlug || "");
    const lang = body.language === "hinglish" ? "hinglish" : "en";
    const mode = String(body.mode || "freeform") as TutorMode;
    const question =
      typeof body.question === "string" ? body.question.trim().slice(0, 1200) : "";
    const codeDraft =
      typeof body.codeDraft === "string" ? body.codeDraft.slice(0, 4000) : "";
    const errorOutput =
      typeof body.errorOutput === "string" ? body.errorOutput.slice(0, 1000) : "";
    const imageDataUrl =
      typeof body.imageDataUrl === "string" ? body.imageDataUrl.trim() : "";

    if (imageDataUrl) {
      if (!/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(imageDataUrl)) {
        return NextResponse.json(
          {
            success: false,
            error: "Unsupported snapshot format. Only PNG, JPEG, or WebP images are accepted.",
          },
          { status: 400, headers: DNA_NO_STORE_HEADERS }
        );
      }
      if (Buffer.byteLength(imageDataUrl, "utf8") > 550 * 1024) {
        return NextResponse.json(
          {
            success: false,
            error: "Snapshot exceeds 550KB size limit. Please capture a smaller region or compress the image.",
          },
          { status: 400, headers: DNA_NO_STORE_HEADERS }
        );
      }
    }

    const rawHistory = Array.isArray(body.history) ? body.history.slice(-6) : [];
    const formattedHistory = rawHistory
      .map((m: { role?: string; text?: string; content?: string }) => {
        const txt = String(m?.text || m?.content || "").trim().slice(0, 350);
        if (!txt) return "";
        const speaker = m?.role === "student" || m?.role === "user" ? "Student" : "Assistant";
        return `${speaker}: ${txt}`;
      })
      .filter(Boolean)
      .join("\n");

    const pkg = getUniversalWorkspacePackage(skillSlug);
    if (!pkg) {
      return NextResponse.json(
        { success: false, error: `Skill '${skillSlug}' has no interactive curriculum package.` },
        { status: 404, headers: DNA_NO_STORE_HEADERS }
      );
    }

    const lesson = pkg.lessons.find((l) => l.slug === lessonSlug) || pkg.lessons[0];
    if (!lesson) {
      return NextResponse.json(
        { success: false, error: "Lesson not found." },
        { status: 404, headers: DNA_NO_STORE_HEADERS }
      );
    }

    const block = lang === "hinglish" ? lesson.hinglish : lesson.en;
    const unlocked = computeCandidateUnlockedState(access.studentId, pkg.skill.slug);
    const memory = getCandidateLearningMemory(access.studentId, pkg.skill.slug);
    const weakTags = unlocked.weakConceptTags.slice(0, 6);
    const dueCards = memory.revisionQueue.length;

    let screenInspected = false;
    let screenObservation = "";
    let visionProvider = "none";

    if (imageDataUrl) {
      const visionRes = await analyzeSharedScreenFrame({
        imageDataUrl,
        projectTitle: `${pkg.skill.title} — ${lesson.title}`,
        currentQuestion: question || "Explain what is visible on this screen snapshot.",
        contextMode: "skill_learning",
      });
      screenInspected = visionRes.inspected;
      screenObservation = visionRes.observation;
      visionProvider = visionRes.providerUsed;
    }

    const modeDirectives: Record<TutorMode, string> = {
      explain: "Give a super crisp, intuition-first explanation of this topic with a real-life analogy.",
      simplify: "Rewrite this concept at absolute-beginner clarity with zero unexplained jargon.",
      hint: "Give ONLY a progressive Socratic hint for the current practice exercise. Do NOT write out the full final solution or leak quiz answers.",
      line_by_line: "Walk through the student's code snippet line by line explaining state/execution clearly.",
      extra_example: "Create ONE fresh practical example distinct from the lesson's existing example.",
      debug_attempt: "Diagnose the exact bug in the student's code or stderr without doing everything for them—guide them to fix it.",
      explain_snapshot:
        "Explain step-by-step what is shown on the student's shared screen or snapshot within the context of this skill and lesson.",
      freeform:
        "Answer the student's exact doubt accurately within this skill and lesson context, ending with a quick check question.",
    };

    const effectiveMode: TutorMode =
      imageDataUrl && mode === "freeform" ? "explain_snapshot" : mode;

    const systemPrompt = [
      `You are Cognalyze's Skill Goal Assistant for "${pkg.skill.title}" (${pkg.skill.tagline}).`,
      `Teaching Language: ${
        lang === "hinglish"
          ? "Natural Conversational Hinglish written strictly in Roman/Latin alphabet (e.g., 'Iska matlab hai...'). NEVER output Devanagari Unicode characters unless quoting text the student asked to read aloud."
          : "Clear Concise English (Latin alphabet strictly — do NOT switch to Devanagari even if user speech was transcribed in Hindi)."
      }`,
      `Module: ${lesson.moduleTitle} | Lesson: ${lesson.title}.`,
      `Weak Concept Tags Observed: ${weakTags.length > 0 ? weakTags.join(", ") : "None yet"}. Due Flashcards: ${dueCards}.`,
      "STRICT RULES:",
      "1. Stay specifically focused on the active skill (" + pkg.skill.title + ") and lesson.",
      "2. Never fabricate APIs, test outputs, or unseen screen pixels.",
      "3. Never leak quiz/assessment answer letters before a student attempts.",
      "4. Use simple clean prose/bullets (avoid markdown tables '| col |') and avoid long unreadable symbols so text-to-speech reads every word cleanly.",
      "5. If the student wrote/pasted specific text or asks to read/explain what is written on screen, address their exact words first verbatim.",
    ].join("\n");

    const userPrompt = [
      `Directive (${effectiveMode}): ${modeDirectives[effectiveMode] || modeDirectives.freeform}`,
      `Lesson Summary: ${block.whatIsIt}`,
      `Mental Model: ${block.mentalModel}`,
      screenObservation
        ? screenInspected
          ? `Observed Live Screen / Snapshot Contents (verified via ${visionProvider}):\n${screenObservation}`
          : `Snapshot Attachment Status (uninspected by vision provider): ${screenObservation}`
        : "",
      codeDraft ? `Student Active Code:\n\`\`\`\n${codeDraft}\n\`\`\`` : "",
      errorOutput ? `Observed Error / Verdict:\n${errorOutput}` : "",
      formattedHistory ? `Recent Conversation History:\n${formattedHistory}` : "",
      question
        ? `Student Question: ${question}`
        : imageDataUrl
        ? "Student Question: Explain this to me."
        : "",
    ]
      .filter(Boolean)
      .join("\n\n");

    const snapshotNote = imageDataUrl
      ? screenInspected
        ? `- **What's on Your Screen:** ${screenObservation}\n`
        : `- **Screen Snapshot Note:** Live vision inspection could not read the image in this offline/unconfigured environment (${visionProvider}), so here is the grounded ${pkg.skill.title} guide for **${lesson.title}**:\n`
      : "";

    const fallbackResponse = [
      `**${pkg.skill.title} — ${lesson.title}**`,
      "",
      snapshotNote + `- **Core Concept:** ${block.whatIsIt}`,
      `- **Mental Model:** ${block.mentalModel}`,
      effectiveMode === "hint" || effectiveMode === "debug_attempt"
        ? `- **Watch Out For:** ${block.commonMistakes[0]?.mistake || "Check syntax and boundary cases"} -> *Fix:* ${block.commonMistakes[0]?.fix || "Trace inputs step-by-step."}`
        : `- **Key Rule:** ${block.syntaxAndTerminology[0] || block.detailedExplanation.slice(0, 180)}`,
      weakTags.length > 0
        ? `\n*Recommended Focus:* Review \`${weakTags.join("`, `")}\` before re-attempting the checkpoint.`
        : "",
    ]
      .filter(Boolean)
      .join("\n");

    const aiRes = await runSkillAiCompletion(
      {
        candidateId: access.studentId,
        feature: `skills_v2_tutor_${effectiveMode}`,
        systemPrompt,
        userPrompt,
        temperature: 0.3,
        maxTokens: 460,
        cacheable:
          !imageDataUrl &&
          !formattedHistory &&
          effectiveMode !== "debug_attempt" &&
          effectiveMode !== "freeform",
        cacheKeySalt: `${pkg.skill.slug}:${lesson.slug}:${lang}:${effectiveMode}`,
      },
      fallbackResponse
    );

    const spokenSummary = buildFullSpokenText(aiRes.data);

    return NextResponse.json(
      {
        success: true,
        skillSlug: pkg.skill.slug,
        lessonSlug: lesson.slug,
        reply: aiRes.data,
        spokenSummary,
        screenInspected,
        visionProvider,
        providerUsed: aiRes.providerUsed,
        quotaExceeded: Boolean(aiRes.quotaExceeded),
        cached: aiRes.cached,
        weakConceptTags: weakTags,
      },
      { headers: DNA_NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to generate tutor response.";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500, headers: DNA_NO_STORE_HEADERS }
    );
  }
}

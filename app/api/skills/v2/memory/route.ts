/**
 * app/api/skills/v2/memory/route.ts
 *
 * Student-isolated endpoint for Active Recall Flashcard scheduling & Lesson Notes.
 * Prevents cross-student access strictly via requireStudentOwnership.
 */

import { NextRequest, NextResponse } from "next/server";
import { requireStudentOwnership } from "@/lib/auth/server";
import { DNA_NO_STORE_HEADERS } from "@/lib/dna/security-audit";
import { enforceApiRateLimit } from "@/lib/security/http-hardening";
import {
  FlashcardStatus,
  getCandidateLearningMemory,
  recordFlashcardReview,
  saveStudentLessonNote,
} from "@/lib/skills/v2/learning-memory";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const limited = enforceApiRateLimit(req, "skills-v2-memory-get", 90, 60);
    if (limited) return limited;

    const { searchParams } = new URL(req.url);
    const skillSlug = searchParams.get("skillSlug") || undefined;
    const access = await requireStudentOwnership(req, searchParams.get("candidateId"), {
      allowTestBypassWithoutCookie: true,
    });
    if (!access.ok) return access.response;

    const data = getCandidateLearningMemory(access.studentId, skillSlug);
    return NextResponse.json(
      { success: true, ...data },
      { headers: DNA_NO_STORE_HEADERS }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to load learning memory." },
      { status: 500, headers: DNA_NO_STORE_HEADERS }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const limited = enforceApiRateLimit(req, "skills-v2-memory-post", 90, 60);
    if (limited) return limited;

    const body = await req.json();
    const access = await requireStudentOwnership(req, body.candidateId, {
      allowTestBypassWithoutCookie: true,
    });
    if (!access.ok) return access.response;

    const action = String(body.action || "");
    const skillSlug = String(body.skillSlug || "");
    const lessonSlug = String(body.lessonSlug || "");

    if (!skillSlug || !lessonSlug) {
      return NextResponse.json(
        { success: false, error: "skillSlug and lessonSlug are required." },
        { status: 400, headers: DNA_NO_STORE_HEADERS }
      );
    }

    if (action === "rate_flashcard") {
      const cardId = String(body.cardId || "");
      const status = String(body.status || "") as FlashcardStatus;
      if (!cardId || !["know", "revise", "difficult"].includes(status)) {
        return NextResponse.json(
          { success: false, error: "Valid cardId and status ('know'|'revise'|'difficult') are required." },
          { status: 400, headers: DNA_NO_STORE_HEADERS }
        );
      }

      const record = await recordFlashcardReview({
        candidateId: access.studentId,
        skillSlug,
        lessonSlug,
        cardId,
        status,
      });
      const summary = getCandidateLearningMemory(access.studentId, skillSlug);
      return NextResponse.json(
        { success: true, record, ...summary },
        { headers: DNA_NO_STORE_HEADERS }
      );
    }

    if (action === "save_note") {
      const noteText = typeof body.noteText === "string" ? body.noteText : "";
      const note = await saveStudentLessonNote({
        candidateId: access.studentId,
        skillSlug,
        lessonSlug,
        noteText,
      });
      return NextResponse.json(
        { success: true, note },
        { headers: DNA_NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      { success: false, error: `Unsupported action '${action}'.` },
      { status: 400, headers: DNA_NO_STORE_HEADERS }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to persist learning memory." },
      { status: 500, headers: DNA_NO_STORE_HEADERS }
    );
  }
}

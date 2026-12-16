/**
 * app/api/skills/v2/tutor/transcribe/route.ts
 *
 * Server-side speech-to-text fallback for Skill Goal Assistant when browser
 * Web Speech API (`SpeechRecognition`) is unavailable. Reuses Groq Whisper
 * `transcribeAudioBuffer` cleanly under student ownership + rate limit guards.
 */

import { NextRequest, NextResponse } from "next/server";
import { requireStudentOwnership } from "@/lib/auth/server";
import { enforceApiRateLimit } from "@/lib/security/http-hardening";
import { DNA_NO_STORE_HEADERS } from "@/lib/dna/security-audit";
import { transcribeAudioBuffer } from "@/lib/projects/multimodal";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const limited = enforceApiRateLimit(req, "skills-v2-tutor-transcribe", 25, 60);
    if (limited) return limited;

    const form = await req.formData();
    const candidateId = String(form.get("candidateId") || "");
    const language = form.get("language") === "hinglish" ? "hinglish" : "en";
    const file = form.get("audio");

    const access = await requireStudentOwnership(req, candidateId, {
      allowTestBypassWithoutCookie: true,
    });
    if (!access.ok) return access.response;

    if (!(file instanceof Blob)) {
      return NextResponse.json(
        { success: false, error: "Audio recording is required." },
        { status: 400, headers: DNA_NO_STORE_HEADERS }
      );
    }

    const buf = Buffer.from(await file.arrayBuffer());
    const result = await transcribeAudioBuffer({
      audioBuffer: buf,
      mimeType: file.type || "audio/webm",
      language,
    });

    if (!result.ok) {
      return NextResponse.json(
        {
          success: false,
          transcript: "",
          providerUsed: result.providerUsed,
          error: result.error || "Audio transcription unavailable.",
        },
        { status: 200, headers: DNA_NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        success: true,
        transcript: result.transcript,
        providerUsed: result.providerUsed,
      },
      { headers: DNA_NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to transcribe audio.";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500, headers: DNA_NO_STORE_HEADERS }
    );
  }
}

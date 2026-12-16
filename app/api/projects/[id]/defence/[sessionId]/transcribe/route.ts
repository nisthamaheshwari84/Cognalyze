import { NextRequest, NextResponse } from "next/server";
import {
  buildPilHeaders,
  enforceStudentFairRateLimit,
  requireOwnedProject,
} from "@/lib/projects/auth";
import { transcribeAudioBuffer } from "@/lib/projects/multimodal";
import { getDefenceSessionById } from "@/lib/projects/store";
import { validateUploadedFile } from "@/lib/security/upload-guard";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  props: { params: Promise<{ id: string; sessionId: string }> }
) {
  const { id, sessionId } = await props.params;
  const check = await requireOwnedProject(req, id);
  if (!check.ok) return check.response;

  const studentId = check.auth.user.id;
  const corr = check.correlationId;
  const limited = enforceStudentFairRateLimit(studentId, "mutation", corr);
  if (limited) return limited;

  const session = await getDefenceSessionById(sessionId, id, studentId);
  if (!session) {
    return NextResponse.json(
      { success: false, error: "Defence session not found.", correlationId: corr },
      { status: 404, headers: buildPilHeaders(corr) }
    );
  }

  try {
    const form = await req.formData();
    const audioFile = form.get("audio");
    const langRaw = String(form.get("language") || session.languagePreference || "en");
    const language = langRaw === "hinglish" ? "hinglish" : "en";

    if (!(audioFile instanceof Blob)) {
      return NextResponse.json(
        { success: false, error: "Missing audio recording file.", correlationId: corr },
        { status: 400, headers: buildPilHeaders(corr) }
      );
    }

    if (audioFile.size <= 0 || audioFile.size > 8 * 1024 * 1024) {
      return NextResponse.json(
        { success: false, error: "Audio file must be between 1 byte and 8 MB.", correlationId: corr },
        { status: 413, headers: buildPilHeaders(corr) }
      );
    }

    let buf: Buffer;
    if (audioFile instanceof File) {
      const validated = await validateUploadedFile(audioFile, {
        maxBytes: 8 * 1024 * 1024,
        allowedKinds: ["audio"],
      });
      if (!validated.ok || !validated.buffer) {
        return NextResponse.json(
          { success: false, error: validated.error || "Invalid audio file content.", correlationId: corr },
          { status: validated.status || 400, headers: buildPilHeaders(corr) }
        );
      }
      buf = validated.buffer;
    } else {
      buf = Buffer.from(await (audioFile as Blob).arrayBuffer());
    }
    const result = await transcribeAudioBuffer({
      audioBuffer: buf,
      mimeType: audioFile.type || "audio/webm",
      language,
    });

    if (!result.ok) {
      return NextResponse.json(
        { success: false, error: result.error, providerUsed: result.providerUsed, correlationId: corr },
        { status: 503, headers: buildPilHeaders(corr) }
      );
    }

    return NextResponse.json(
      {
        success: true,
        transcript: result.transcript,
        providerUsed: result.providerUsed,
        correlationId: corr,
      },
      { headers: buildPilHeaders(corr) }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Audio upload error.", correlationId: corr },
      { status: 500, headers: buildPilHeaders(corr) }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import {
  buildPilHeaders,
  enforceStudentFairRateLimit,
  requireOwnedProject,
} from "@/lib/projects/auth";
import { extractSlidesFromPdf } from "@/lib/projects/multimodal";
import { sanitizeUntrustedCodeText } from "@/lib/projects/sanitizer";
import { getDefenceSessionById, saveDefenceSession, withProjectEntityLock } from "@/lib/projects/store";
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

  try {
    const contentType = req.headers.get("content-type") || "";
    let slideDeck: { fileName: string; totalSlides: number; slides: Array<{ slideNumber: number; title: string; textExcerpt: string }> } | null = null;

    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("file");
      if (!(file instanceof File)) {
        return NextResponse.json(
          { success: false, error: "PDF presentation file is required.", correlationId: corr },
          { status: 400, headers: buildPilHeaders(corr) }
        );
      }
      const validated = await validateUploadedFile(file, {
        maxBytes: 8 * 1024 * 1024,
        allowedKinds: ["pdf"],
      });
      if (!validated.ok || !validated.buffer) {
        return NextResponse.json(
          { success: false, error: validated.error || "Invalid PDF presentation deck.", correlationId: corr },
          { status: validated.status || 400, headers: buildPilHeaders(corr) }
        );
      }
      const parsed = await extractSlidesFromPdf(validated.buffer, validated.safeFilename || "slides.pdf");
      if (!parsed.ok) {
        return NextResponse.json(
          { success: false, error: parsed.error || "Failed to parse presentation PDF.", correlationId: corr },
          { status: 400, headers: buildPilHeaders(corr) }
        );
      }
      slideDeck = {
        fileName: parsed.fileName,
        totalSlides: parsed.totalSlides,
        slides: parsed.slides,
      };
    } else {
      const body = await req.json().catch(() => ({}));
      const rawSlides = Array.isArray(body.slides) ? body.slides : [];
      if (rawSlides.length === 0) {
        return NextResponse.json(
          { success: false, error: "Upload a PDF deck or supply non-empty slide notes.", correlationId: corr },
          { status: 400, headers: buildPilHeaders(corr) }
        );
      }
      const cleanSlides = rawSlides.slice(0, 20).map((s: { title?: string; textExcerpt?: string; text?: string }, i: number) => ({
        slideNumber: i + 1,
        title: sanitizeUntrustedCodeText(String(s.title || `Slide ${i + 1}`), 90),
        textExcerpt: sanitizeUntrustedCodeText(String(s.textExcerpt || s.text || ""), 1200),
      }));
      slideDeck = {
        fileName: String(body.fileName || "Presentation Notes").slice(0, 120),
        totalSlides: cleanSlides.length,
        slides: cleanSlides,
      };
    }

    const lockRes = await withProjectEntityLock(`defence:${studentId}:${sessionId}`, async () => {
      const session = await getDefenceSessionById(sessionId, id, studentId);
      if (!session) return null;
      return await saveDefenceSession({ ...session, slideDeck });
    });

    if (!lockRes) {
      return NextResponse.json(
        { success: false, error: "Defence session not found.", correlationId: corr },
        { status: 404, headers: buildPilHeaders(corr) }
      );
    }

    return NextResponse.json(
      { success: true, slideDeck: lockRes.slideDeck, session: lockRes, correlationId: corr },
      { headers: buildPilHeaders(corr) }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Failed to process slide deck.", correlationId: corr },
      { status: 500, headers: buildPilHeaders(corr) }
    );
  }
}
